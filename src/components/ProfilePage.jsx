import { useEffect, useMemo, useRef, useState } from 'react';
import { readFriendPlanning, readFriendRanking, readProfileSummary } from '../api/social';
import { rankEntries, summarizeEntries } from '../lib/listStats';
import { filterCommunityRanking } from '../lib/communityRanking';
import Avatar from './Avatar';
import Statistics from './Statistics';
import ProfileSettings from './ProfileSettings';
import RankingList from './RankingList';
import TierList from './TierList';
import CommunityControls from './CommunityControls';
import EntryDetails from './EntryDetails';
import DismissibleDialog from './DismissibleDialog';
import NotificationCount from './NotificationCount';
import WatchlistCard from './WatchlistCard';

const defaultFilters = { title: '', category: 'all', status: 'all', inMyList: false };
const defaultPlanningFilters = { title: '', category: 'all', inMyList: false };

export default function ProfilePage({ user, profile, entries, friends, incomingCount, onProfileChange, targetId, profileError, onToast, onSignOut, onDeleteAccount }) {
  const own = !targetId || targetId === user.id;
  const [summary, setSummary] = useState(null);
  const [friendEntries, setFriendEntries] = useState(null);
  const [friendPlanning, setFriendPlanning] = useState(null);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [loadingPlanning, setLoadingPlanning] = useState(false);
  const [view, setView] = useState('profile');
  const [filters, setFilters] = useState(defaultFilters);
  const [planningFilters, setPlanningFilters] = useState(defaultPlanningFilters);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(false);
  const [detailsId, setDetailsId] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (own) return;
    let active = true;
    readProfileSummary(targetId).then(
      (result) => {
        if (active) setSummary(result);
      },
      () => { if (active) setError('Could not load this profile.'); },
    );
    return () => { active = false; };
  }, [own, targetId]);

  useEffect(() => {
    if (detailsId !== null) dialogRef.current?.showModal();
  }, [detailsId]);

  const actualProfile = own ? profile : summary;
  const relationship = friends?.find((friend) => friend.user_id === targetId)?.relationship ?? null;
  const ownRanking = useMemo(() => entries ? rankEntries(entries) : [], [entries]);
  const top = own ? ownRanking.slice(0, 10).map((entry, index) => ({
    ...entry, rating: entry.myRating, position: index + 1,
  })) : summary?.top ?? [];
  const stats = own ? (entries ? summarizeEntries(entries) : null) : summary?.stats;
  const rankedEntries = useMemo(() =>
    filterCommunityRanking(rankEntries(friendEntries ?? []), filters, entries)
      .map((entry, index) => ({ ...entry, rating: entry.myRating, position: index + 1 })),
  [friendEntries, filters, entries]);
  const planningEntries = useMemo(() =>
    filterCommunityRanking(friendPlanning ?? [], planningFilters, entries)
      .sort((a, b) => a.title.localeCompare(b.title)), [friendPlanning, planningFilters, entries]);
  const detailsEntry = (view === 'profile' ? top : view === 'planning' ? planningEntries : rankedEntries)
    .find((entry) => entry.id === detailsId);
  useEffect(() => {
    if (view !== 'profile' && relationship !== 'friend') dialogRef.current?.close();
  }, [view, relationship]);

  async function openPlanning() {
    setView('planning');
    if (friendPlanning !== null || loadingPlanning) return;
    setLoadingPlanning(true);
    setError('');
    try {
      setFriendPlanning(await readFriendPlanning(targetId));
    } catch {
      setError('Could not load this planning list.');
      setView((previous) => previous === 'planning' ? 'profile' : previous);
    } finally {
      setLoadingPlanning(false);
    }
  }

  async function openRanking(nextView) {
    setView(nextView);
    if (friendEntries !== null) return;
    if (loadingRanking) return;
    setLoadingRanking(true);
    setError('');
    try {
      setFriendEntries(await readFriendRanking(targetId));
    } catch {
      setError('Could not load this ranking.');
      setView((previous) => previous === 'planning' ? previous : 'profile');
    } finally {
      setLoadingRanking(false);
    }
  }

  if (!actualProfile) {
    const message = own ? profileError : error;
    return <><p role={message ? 'alert' : 'status'}>{message || 'Loading profile…'}</p>
      {own && message && <button type="button" onClick={onSignOut}>Sign out</button>}</>;
  }

  return (
    <section className="profile-page">
      <div className="profile-banner panel">
        <Avatar profile={actualProfile} className="avatar-large" />
        <div className="profile-identity">
          <h1>{actualProfile.username}</h1>
          <span className="muted">{own ? 'My profile' : relationship === 'friend' ? 'Friend' : 'Member'}</span>
        </div>
        {own && <div className="member-actions">
            <a className="button-link" href="#friends">Friends <NotificationCount count={incomingCount} /></a>
            <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)}>Settings</button>
        </div>}
      </div>
      {own && settings && <ProfileSettings profile={profile} user={user} onChange={onProfileChange}
        onToast={onToast} onSignOut={onSignOut} onDeleteAccount={onDeleteAccount} />}
      {error && <p className="form-error" role="alert">{error}</p>}
      {relationship === 'friend' && <div className="toggle-group profile-views">
        <button type="button" aria-pressed={view === 'profile'} onClick={() => setView('profile')}>Overview</button>
        <button type="button" aria-pressed={view === 'ranking'} onClick={() => openRanking('ranking')}>Ranking</button>
        <button type="button" aria-pressed={view === 'tier-list'} onClick={() => openRanking('tier-list')}>Tier List</button>
        <button type="button" aria-pressed={view === 'planning'} onClick={openPlanning}>Planning</button>
      </div>}
      {view === 'profile' ? <>
        <h2>Statistics</h2>
        {stats ? <Statistics stats={stats} /> : <p role="status">Loading statistics…</p>}
        <h2>Top 10</h2>
        {top.length ? <RankingList entries={top} onDetails={setDetailsId} /> : <p className="empty-state">No rated titles yet.</p>}
      </> : relationship !== 'friend' ? <p className="empty-state">This list is available to friends.</p> : view === 'planning' ? <>
        <h2>Planning</h2>
        <div className="community-toolbar">
          <CommunityControls id="friend-planning-filters" filters={planningFilters}
            onChange={(changes) => setPlanningFilters((previous) => ({ ...previous, ...changes }))}
            onReset={() => setPlanningFilters(defaultPlanningFilters)} hasList={entries != null} />
        </div>
        {friendPlanning === null ? <p role="status">Loading planning list…</p>
          : !planningEntries.length ? <p className="empty-state">No matching planned titles.</p>
            : <ul className="card-list">
              {planningEntries.map((entry) => <li key={entry.id}><WatchlistCard entry={entry} onDetails={setDetailsId} /></li>)}
            </ul>}
      </> : <>
        <h2>{view === 'ranking' ? 'Ranking' : 'Tier List'}</h2>
        <div className="community-toolbar">
          <CommunityControls
            id="friend-ranking-filters"
            filters={filters}
            onChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))}
            onReset={() => setFilters(defaultFilters)}
            hasList={entries != null}
          />
        </div>
        {friendEntries === null ? <p role="status">Loading ranking…</p> : !rankedEntries.length ? <p className="empty-state">No matching rated titles.</p> :
          view === 'ranking' ? <RankingList entries={rankedEntries} onDetails={setDetailsId} /> :
            <TierList entries={rankedEntries} onDetails={setDetailsId} />}
      </>}
      <DismissibleDialog ref={dialogRef} className="details-dialog" aria-labelledby="entry-details-title" onClose={() => setDetailsId(null)}>
        {detailsEntry && (view === 'profile' || relationship === 'friend') && <EntryDetails entry={detailsEntry}
          showHistory={own || relationship === 'friend'} onCancel={() => dialogRef.current?.close()} />}
      </DismissibleDialog>
    </section>
  );
}

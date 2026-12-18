import { useEffect, useMemo, useRef, useState } from 'react';
import { readFriendRanking, readFriends, readProfileSummary } from '../api/social';
import { rankEntries, summarizeEntries } from '../lib/listStats';
import Avatar from './Avatar';
import { Statistics } from './Home';
import ProfileSettings from './ProfileSettings';
import RankingList from './RankingList';
import TierList from './TierList';
import EntryFilters from './EntryFilters';
import EntryDetails from './EntryDetails';
import DismissibleDialog from './DismissibleDialog';

export default function ProfilePage({ user, profile, entries, onProfileChange, targetId, profileError, onToast, onSignOut, onDeleteAccount }) {
  const own = !targetId || targetId === user.id;
  const [summary, setSummary] = useState(null);
  const [relationship, setRelationship] = useState(null);
  const [friendEntries, setFriendEntries] = useState(null);
  const [loadingRanking, setLoadingRanking] = useState(false);
  const [view, setView] = useState('profile');
  const [filters, setFilters] = useState({ category: 'all', status: 'all' });
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(false);
  const [detailsId, setDetailsId] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (own) return;
    let active = true;
    Promise.all([readProfileSummary(targetId), readFriends()]).then(
      ([result, friends]) => {
        if (active) {
          setSummary(result);
          setRelationship(friends.find((friend) => friend.user_id === targetId)?.relationship ?? null);
        }
      },
      () => { if (active) setError('Could not load this profile.'); },
    );
    return () => { active = false; };
  }, [own, targetId]);

  useEffect(() => {
    if (detailsId !== null) dialogRef.current?.showModal();
  }, [detailsId]);

  const actualProfile = own ? profile : summary;
  const ownRanking = useMemo(() => entries ? rankEntries(entries) : [], [entries]);
  const top = own ? ownRanking.slice(0, 10).map((entry, index) => ({
    ...entry, rating: entry.myRating, position: index + 1,
  })) : summary?.top ?? [];
  const stats = own ? (entries ? summarizeEntries(entries) : null) : summary?.stats;
  const rankedEntries = useMemo(() => rankEntries(friendEntries ?? []).filter((entry) =>
    (filters.category === 'all' || filters.category === entry.category) &&
    (filters.status === 'all' || filters.status === entry.myStatus)
  ).map((entry, index) => ({ ...entry, rating: entry.myRating, position: index + 1 })),
  [friendEntries, filters]);
  const detailsEntry = (view === 'profile' ? top : rankedEntries).find((entry) => entry.id === detailsId);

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
      setView('profile');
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
        <div className="member-actions">
          {own ? <>
            <a className="button-link" href="#friends">Friends</a>
            <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)}>Settings</button>
          </> : <a className="button-link" href="#friends">Friends</a>}
        </div>
      </div>
      {own && settings && <ProfileSettings profile={profile} user={user} onChange={onProfileChange}
        onToast={onToast} onSignOut={onSignOut} onDeleteAccount={onDeleteAccount} />}
      {error && <p className="form-error" role="alert">{error}</p>}
      {relationship === 'friend' && <div className="toggle-group profile-views">
        <button type="button" aria-pressed={view === 'profile'} onClick={() => setView('profile')}>Overview</button>
        <button type="button" aria-pressed={view === 'ranking'} onClick={() => openRanking('ranking')}>Ranking</button>
        <button type="button" aria-pressed={view === 'tier-list'} onClick={() => openRanking('tier-list')}>Tier List</button>
      </div>}
      {view === 'profile' ? <>
        <h2>Statistics</h2>
        {stats ? <Statistics stats={stats} /> : <p role="status">Loading statistics…</p>}
        <h2>Top 10</h2>
        {top.length ? <RankingList entries={top} onDetails={setDetailsId} /> : <p className="empty-state">No rated titles yet.</p>}
      </> : <>
        <h2>{view === 'ranking' ? 'Ranking' : 'Tier List'}</h2>
        <EntryFilters category={filters.category} status={filters.status} onChange={(changes) => setFilters((previous) => ({ ...previous, ...changes }))} />
        {friendEntries === null ? <p role="status">Loading ranking…</p> : !rankedEntries.length ? <p className="empty-state">No matching rated titles.</p> :
          view === 'ranking' ? <RankingList entries={rankedEntries} onDetails={setDetailsId} /> :
            <TierList entries={rankedEntries} onDetails={setDetailsId} />}
      </>}
      <DismissibleDialog ref={dialogRef} className="details-dialog" aria-labelledby="entry-details-title" onClose={() => setDetailsId(null)}>
        {detailsEntry && <EntryDetails entry={detailsEntry} onCancel={() => dialogRef.current?.close()} />}
      </DismissibleDialog>
    </section>
  );
}

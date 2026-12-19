import { useEffect, useMemo, useRef, useState } from 'react';

import { communityCheckInterval, getCachedRanking, readCommunityRanking } from '../api/community.js';
import {
  defaultCommunityFilters,
  filterCommunityRanking,
} from '../lib/communityRanking.js';
import { categoryLabels } from '../lib/entryLabels';
import DialogCloseButton from './DialogCloseButton';
import DismissibleDialog from './DismissibleDialog';
import CommunityControls from './CommunityControls';
import RankingList from './RankingList';
import TierList from './TierList';
import MediaSourceLink from './MediaSourceLink';

const pageSize = 60;

function CommunityEntryDetails({ entry, personalEntry, signedIn, onClose }) {
  return (
    <section className="entry-details">
      <DialogCloseButton onClose={onClose} />
      <div className="detail-summary">
        <div className="detail-cover">
          {entry.image && <img className="dialog-cover" src={entry.image} alt="" />}
          <MediaSourceLink entry={entry} />
        </div>
        <dl className="detail-info">
          <div>
            <dt>Global rank</dt>
            <dd>#{entry.position}</dd>
          </div>
          <div>
            <dt>Average rating</dt>
            <dd>⭐ {entry.rating.toFixed(2)}</dd>
          </div>
          {signedIn && (
            <div>
              <dt>My rating</dt>
              <dd>{personalEntry?.myRating == null ? 'Unrated' : <>⭐ {personalEntry.myRating.toFixed(2)}</>}</dd>
            </div>
          )}
          <div><dt>Votes</dt><dd>{entry.voteCount}</dd></div>
          <div className="detail-divider">
            <dt>Category</dt>
            <dd>{categoryLabels[entry.category]}</dd>
          </div>
          <div><dt>Year</dt><dd>{entry.year ?? 'Unknown'}</dd></div>
        </dl>
      </div>
      <h2 id="community-details-title">{entry.title}</h2>
    </section>
  );
}

export default function Community({ view, filters, setFilters, myList }) {
  const [ranking, setRanking] = useState(getCachedRanking);
  const [error, setError] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [detailsId, setDetailsId] = useState(null);
  const detailsRef = useRef(null);
  const tierView = view === 'global-tier-list';
  const detailsEntry = ranking?.entries.find((entry) => entry.id === detailsId);
  const personalEntry = myList?.find((entry) => entry.id === detailsId);

  useEffect(() => {
    let active = true;
    function syncRanking() {
      readCommunityRanking().then(
        (result) => {
          if (active) {
            setRanking(result);
            setError('');
            setDetailsId((previous) => result.entries.some((entry) => entry.id === previous) ? previous : null);
          }
        },
        () => {
          if (active) setError('Could not update the community ranking. Retrying automatically.');
        },
      );
    }
    function syncWhenVisible() {
      if (document.visibilityState === 'visible') syncRanking();
    }
    syncRanking();
    const timer = setInterval(syncWhenVisible, communityCheckInterval);
    document.addEventListener('visibilitychange', syncWhenVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', syncWhenVisible);
    };
  }, []);

  useEffect(() => {
    const dialog = detailsRef.current;
    if (detailsId === null) {
      if (dialog?.open) dialog.close();
    } else if (detailsEntry && !dialog?.open) dialog?.showModal();
  }, [detailsId, detailsEntry]);

  const entries = useMemo(
    () =>
      ranking
        ? filterCommunityRanking(
            ranking.entries,
            tierView ? { ...filters, sort: 'rating' } : filters,
            myList,
          )
        : [],
    [ranking, filters, myList, tierView],
  );

  function changeFilters(changes) {
    setFilters((previous) => ({ ...previous, ...changes }));
    setLimit(pageSize);
  }

  function resetFilters() {
    setFilters(defaultCommunityFilters);
    setLimit(pageSize);
  }

  return (
    <section className="community">
      <h1>{tierView ? 'Global Tier List' : 'Global Ranking'}</h1>
      {ranking && (
        <p className="community-hint">
          {ranking.minimumVotes > 1
            ? `Titles with at least ${ranking.minimumVotes} ratings.`
            : 'All rated titles.'}
        </p>
      )}
      <div className="community-toolbar">
        <CommunityControls
          filters={filters}
          onChange={changeFilters}
          onReset={resetFilters}
          showSort={!tierView}
          hasList={myList != null}
        />
      </div>
      {error && ranking && <p className="form-error" role="alert">{error}</p>}
      {error && !ranking ? (
        <p className="empty-state" role="alert">
          {error}
        </p>
      ) : !ranking ? (
        <p className="empty-state" role="status">Loading community ratings…</p>
      ) : ranking.entries.length === 0 ? (
        <p className="empty-state">
          {ranking.minimumVotes > 1
            ? 'No titles have enough ratings yet.'
            : 'No rated titles yet.'}
        </p>
      ) : entries.length === 0 ? (
        <p className="empty-state">No titles match these filters.</p>
      ) : (
        <>
          {tierView ? (
            <TierList
              entries={entries.slice(0, limit)}
              onDetails={setDetailsId}
            />
          ) : (
            <RankingList
              entries={entries.slice(0, limit)}
              onDetails={setDetailsId}
            />
          )}
          {entries.length > limit && (
            <button
              type="button"
              className="community-more"
              onClick={() => setLimit((previous) => previous + pageSize)}
            >
              Show more ({Math.min(limit, entries.length)} of {entries.length})
            </button>
          )}
        </>
      )}
      <DismissibleDialog
        ref={detailsRef}
        className="details-dialog"
        aria-labelledby="community-details-title"
        onClose={() => setDetailsId(null)}
      >
        {detailsEntry && (
          <CommunityEntryDetails
            entry={detailsEntry}
            personalEntry={personalEntry}
            signedIn={myList != null}
            onClose={() => detailsRef.current?.close()}
          />
        )}
      </DismissibleDialog>
    </section>
  );
}

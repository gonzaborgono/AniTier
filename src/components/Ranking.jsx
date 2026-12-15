import { rankEntries } from '../lib/listStats';
import EntryFilters from './EntryFilters';
import { useRef } from 'react';
import TierList from './TierList';
import DialogCloseButton from './DialogCloseButton';

export default function Ranking({
  entries,
  onReorderTens,
  onDetails,
  rankingFilters,
  setRankingFilters,
  view,
  setView,
}) {
  const tenOrderDialogRef = useRef(null);

  const rankedEntries = rankEntries(entries);

  const ranked10Entries = rankedEntries.filter(
    (entry) => entry.myRating === 10,
  );

  const visibleEntries = rankedEntries.filter(
    (entry) =>
      (rankingFilters.status === 'all' ||
        entry.myStatus === rankingFilters.status) &&
      (rankingFilters.category === 'all' ||
        entry.category === rankingFilters.category),
  );

  function moveTen(index, direction) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= ranked10Entries.length) return;

    const ids = ranked10Entries.map((entry) => entry.id);
    const movedId = ids[index];
    ids[index] = ids[nextIndex];
    ids[nextIndex] = movedId;

    onReorderTens(ids);
  }

  return (
    <section>
      <h2>My Ranking</h2>
      <EntryFilters
        category={rankingFilters.category}
        status={rankingFilters.status}
        onChange={(changes) => {
          setRankingFilters((previous) => ({ ...previous, ...changes }));
        }}
      />
      <button
        type="button"
        onClick={() => setView('list')}
        className="ranking-view-button"
        aria-pressed={view === 'list'}
      >
        List
      </button>
      <button
        type="button"
        onClick={() => setView('tier-list')}
        className="ranking-view-button"
        aria-pressed={view === 'tier-list'}
      >
        Tier List
      </button>
      {ranked10Entries.length >= 2 && (
        <button
          type="button"
          onClick={() => tenOrderDialogRef.current?.showModal()}
        >
          Order my 10s
        </button>
      )}

      <dialog
        ref={tenOrderDialogRef}
        className="details-dialog"
        aria-labelledby="ten-order-title"
        closedby="any"
      >
        <h3 id="ten-order-title">Order my 10s</h3>
        <ol>
          {ranked10Entries.map((entry, index) => (
            <li key={entry.id}>
              <img src={entry.image} alt="" />
              <span>{entry.title}</span>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => moveTen(index, -1)}
                aria-label={`Move ${entry.title} up`}
              >
                Up
              </button>
              <button
                type="button"
                disabled={index === ranked10Entries.length - 1}
                onClick={() => moveTen(index, 1)}
                aria-label={`Move ${entry.title} down`}
              >
                Down
              </button>
            </li>
          ))}
        </ol>
        <DialogCloseButton onClose={() => tenOrderDialogRef.current?.close()} />
      </dialog>

      {rankedEntries.length === 0 ? (
        <p>No rated titles yet.</p>
      ) : visibleEntries.length === 0 ? (
        <p>No titles match these filters.</p>
      ) : view === 'list' ? (
        <ol>
          {visibleEntries.map((entry) => (
            <li key={entry.id}>
              <button type="button" onClick={() => onDetails(entry.id)}>
                {entry.image && <img src={entry.image} alt="" />}
                <span>{entry.title}</span>
              </button>
              <p>{entry.myRating}</p>
            </li>
          ))}
        </ol>
      ) : (
        <TierList entries={visibleEntries} onDetails={onDetails} />
      )}
    </section>
  );
}

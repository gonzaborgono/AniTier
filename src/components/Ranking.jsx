import { rankEntries } from '../lib/listStats';
import EntryFilters from './EntryFilters';
import { useMemo, useRef, useState } from 'react';
import TierList from './TierList';
import DialogCloseButton from './DialogCloseButton';
import DismissibleDialog from './DismissibleDialog';
import { categoryLabels, statusLabels } from '../lib/entryLabels';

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
  const [orderOpen, setOrderOpen] = useState(false);
  const [tenDrag, setTenDrag] = useState(null);

  const rankedEntries = useMemo(() => rankEntries(entries), [entries]);

  const ranked10Entries = rankedEntries.filter(
    (entry) => entry.myRating === 10,
  );
  const draggedTenIndex = tenDrag
    ? ranked10Entries.findIndex((entry) => entry.id === tenDrag.id)
    : -1;

  const visibleEntries = useMemo(
    () =>
      rankedEntries.filter(
        (entry) =>
          (rankingFilters.status === 'all' ||
            entry.myStatus === rankingFilters.status) &&
          (rankingFilters.category === 'all' ||
            entry.category === rankingFilters.category),
      ),
    [rankedEntries, rankingFilters],
  );

  function moveTen(index, nextIndex) {
    if (
      index < 0 ||
      index === nextIndex ||
      nextIndex < 0 ||
      nextIndex >= ranked10Entries.length
    )
      return;

    const ids = ranked10Entries.map((entry) => entry.id);
    const [movedId] = ids.splice(index, 1);
    ids.splice(nextIndex, 0, movedId);

    onReorderTens(ids);
  }

  return (
    <section className="ranking">
      <h1>Ranking</h1>
      <div className="ranking-controls">
        <EntryFilters
          category={rankingFilters.category}
          status={rankingFilters.status}
          onChange={(changes) => {
            setRankingFilters((previous) => ({ ...previous, ...changes }));
          }}
        />
        <fieldset className="entry-filter-group">
          <legend>View</legend>
          <div className="toggle-group">
            <button
              type="button"
              onClick={() => setView('list')}
              aria-pressed={view === 'list'}
            >
              List
            </button>
            <button
              type="button"
              onClick={() => setView('tier-list')}
              aria-pressed={view === 'tier-list'}
            >
              Tier List
            </button>
          </div>
        </fieldset>
        {ranked10Entries.length >= 2 && (
          <button
            type="button"
            className="order-trigger"
            onClick={() => {
              tenOrderDialogRef.current?.showModal();
              setOrderOpen(true);
            }}
          >
            <span aria-hidden="true">⭐ </span>Order my 10s
          </button>
        )}
      </div>

      <DismissibleDialog
        ref={tenOrderDialogRef}
        onClose={() => {
          setOrderOpen(false);
          setTenDrag(null);
        }}
        className="details-dialog order-dialog"
        aria-labelledby="ten-order-title"
        aria-describedby="ten-order-hint"
      >
        <DialogCloseButton onClose={() => tenOrderDialogRef.current?.close()} />
        <h2 id="ten-order-title">
          Order my 10s <span aria-hidden="true">⭐</span>
        </h2>
        <p className="order-hint" id="ten-order-hint">
          The first title here ranks highest among your 10s.
        </p>
        {orderOpen && (
          <ol className="order-list">
            {ranked10Entries.map((entry, index) => (
              <li
                key={entry.id}
                draggable
                data-dragging={draggedTenIndex === index || undefined}
                data-drop-before={
                  (tenDrag?.target === index && index < draggedTenIndex) ||
                  undefined
                }
                data-drop-after={
                  (tenDrag?.target === index && index > draggedTenIndex) ||
                  undefined
                }
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', String(entry.id));
                  setTenDrag({ id: entry.id, target: index });
                }}
                onDragOver={(event) => {
                  if (draggedTenIndex < 0) return;

                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  if (tenDrag.target !== index) {
                    setTenDrag({ ...tenDrag, target: index });
                  }
                }}
                onDrop={(event) => {
                  if (draggedTenIndex < 0) return;

                  event.preventDefault();
                  moveTen(draggedTenIndex, index);
                  setTenDrag(null);
                }}
                onDragEnd={() => setTenDrag(null)}
              >
                <span className="order-position">{index + 1}</span>
                {entry.image ? (
                  <img
                    className="order-cover"
                    src={entry.image}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                ) : (
                  <span
                    className="order-cover cover-missing"
                    aria-hidden="true"
                  />
                )}
                <span className="order-title">{entry.title}</span>
                <div className="order-actions">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveTen(index, index - 1)}
                    aria-label={`Move ${entry.title} up`}
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    disabled={index === ranked10Entries.length - 1}
                    onClick={() => moveTen(index, index + 1)}
                    aria-label={`Move ${entry.title} down`}
                  >
                    ▼
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </DismissibleDialog>

      {rankedEntries.length === 0 ? (
        <p className="empty-state">No rated titles yet.</p>
      ) : visibleEntries.length === 0 ? (
        <p className="empty-state">No titles match these filters.</p>
      ) : view === 'list' ? (
        <ol className="ranking-list">
          {visibleEntries.map((entry, index) => (
            <li className="ranking-row" key={entry.id}>
              <span className="ranking-position" aria-hidden="true">
                {index + 1}
              </span>
              <div className="ranking-main">
                {entry.image ? (
                  <img
                    className="ranking-cover"
                    src={entry.image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span
                    className="ranking-cover cover-missing"
                    aria-hidden="true"
                  />
                )}
                <button
                  className="ranking-entry"
                  type="button"
                  aria-label={`View details for ${entry.title}`}
                  onClick={() => onDetails(entry.id)}
                >
                  <span className="ranking-title">{entry.title}</span>
                </button>
                <span className="ranking-meta">
                  {[
                    categoryLabels[entry.category],
                    statusLabels[entry.myStatus],
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  {entry.year != null && (
                    <span className="ranking-meta-year"> · {entry.year}</span>
                  )}
                </span>
              </div>
              <span className="ranking-year">Year: {entry.year ?? '—'}</span>
              <p className="ranking-rating">
                <span aria-hidden="true">⭐</span>
                {entry.myRating.toFixed(2)}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <TierList entries={visibleEntries} onDetails={onDetails} />
      )}
    </section>
  );
}

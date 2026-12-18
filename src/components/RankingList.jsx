import { categoryLabels, statusLabels } from '../lib/entryLabels';

export default function RankingList({ entries, onDetails }) {
  return (
    <ol className="ranking-list">
      {entries.map((entry) => (
        <li className="ranking-row" key={entry.id}>
          <span className="ranking-position">
            <span className="sr-only">Rank </span>
            {entry.position}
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
              <span className="ranking-cover cover-missing" aria-hidden="true" />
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
                entry.voteCount !== undefined
                  ? `${entry.voteCount} votes`
                  : null,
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
            {entry.rating.toFixed(2)}
          </p>
        </li>
      ))}
    </ol>
  );
}

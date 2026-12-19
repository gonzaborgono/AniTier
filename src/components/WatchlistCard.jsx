import { categoryLabels, statusLabels } from '../lib/entryLabels';

export default function WatchlistCard({ entry, onEdit, onRemove, onDetails }) {
  const meta = [categoryLabels[entry.category], statusLabels[entry.myStatus]]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="card">
      {entry.image ? (
        <img
          className="card-cover"
          src={entry.image}
          alt=""
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span className="card-cover cover-missing" aria-hidden="true" />
      )}
      <h2 className="card-title">
        <button
          type="button"
          className="card-details-button"
          aria-label={`View details for ${entry.title}`}
          onClick={() => onDetails(entry.id)}
        >
          <span>{entry.title}</span>
        </button>
      </h2>
      {entry.myStatus !== 'planning' && <p className="card-rating">
        {entry.myRating == null ? (
          'Unrated'
        ) : (
          <>
            <span aria-hidden="true">⭐</span>
            {entry.myRating.toFixed(2)}
          </>
        )}
      </p>}
      <p className="card-year">{entry.year ?? 'Year unknown'}</p>
      <p className="card-meta">{meta}</p>
      {(onEdit || onRemove) && <div className="card-actions">
        {onEdit && <button
          type="button"
          className="card-action"
          aria-label={`Edit ${entry.title}`}
          onClick={() => onEdit(entry.id)}
        >
          Edit
        </button>}
        {onRemove && <button
          type="button"
          className="card-action text-danger"
          aria-label={`Remove ${entry.title}`}
          onClick={() => onRemove(entry.id)}
        >
          Remove
        </button>}
      </div>}
    </article>
  );
}

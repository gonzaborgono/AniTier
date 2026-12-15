export default function WatchlistCard({ entry, onEdit, onRemove, onDetails }) {
  return (
    <article className="card">
      {entry.image && <img src={entry.image} alt="" />}
      <h3>
        <button
          type="button"
          className="card-details-button"
          aria-label={`View details for ${entry.title}`}
          onClick={() => onDetails(entry.id)}
        >
          {entry.title}
        </button>
      </h3>
      <p>Year: {entry.year}</p>
      <p>{entry.myRating ?? 'Unrated'}</p>
      <p>{entry.myStatus}</p>
      <p>{entry.category}</p>
      <button
        type="button"
        className="card-action"
        onClick={() => onEdit(entry.id)}
      >
        Edit
      </button>
      <button
        type="button"
        className="card-action"
        onClick={() => onRemove(entry.id)}
      >
        Remove
      </button>
    </article>
  );
}

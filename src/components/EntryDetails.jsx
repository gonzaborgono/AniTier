export default function EntryDetails({ entry, onEdit, onRemove, onCancel }) {
  return (
    <section>
      <img src={entry.image} />
      <h3>{entry.title}</h3>
      <p>Year: {entry.year}</p>
      <p>My rating: {entry.myRating ?? 'Unrated'}</p>
      <p>Status: {entry.myStatus}</p>
      <h4>Synopsis</h4>
      <p>{entry.synopsis || 'No synopsis available.'}</p>
      <button type="button" onClick={onEdit}>
        Edit
      </button>
      <button type="button" onClick={onRemove}>
        Remove
      </button>
      <button type="button" onClick={onCancel}>
        Close
      </button>
    </section>
  );
}

import DialogCloseButton from './DialogCloseButton';

export default function EntryDetails({ entry, onEdit, onRemove, onCancel }) {
  return (
    <section>
      {entry.image && <img src={entry.image} alt="" />}
      <h3 id="entry-details-title">{entry.title}</h3>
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
      <DialogCloseButton onClose={onCancel} />
    </section>
  );
}

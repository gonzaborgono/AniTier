import { useId, useState } from 'react';
import DialogCloseButton from './DialogCloseButton';

export default function EntryEditor({ entry, isAdding, onCancel, onSave }) {
  const [rating, setRating] = useState(entry.myRating ?? '');
  const [status, setStatus] = useState(entry.myStatus ?? 'in_progress');
  const fieldId = useId();

  function handleSubmit(event) {
    event.preventDefault();

    const score = rating === '' ? null : Number(rating);

    if (
      score !== null &&
      (!Number.isFinite(score) || score < 1 || score > 10)
    ) {
      alert('Rating must be between 1 and 10.');
      return;
    }

    onSave(score, status);
  }

  return (
    <form className="entry-editor" onSubmit={handleSubmit}>
      {entry.image && <img className="dialog-cover" src={entry.image} alt="" />}
      <h2 id={isAdding ? undefined : 'entry-editor-title'}>
        {isAdding ? entry.title : `Editing ${entry.title}`}
      </h2>
      <label htmlFor={`${fieldId}-rating`}>Rating</label>
      <input
        id={`${fieldId}-rating`}
        name="Rating"
        type="number"
        step="0.01"
        min="1"
        max="10"
        autoFocus={isAdding}
        value={rating}
        onChange={(event) => setRating(event.target.value)}
      />
      <label htmlFor={`${fieldId}-status`}>Status</label>
      <select
        id={`${fieldId}-status`}
        name="Status"
        value={status}
        onChange={(event) => setStatus(event.target.value)}
      >
        <option value="in_progress">In progress</option>
        <option value="finished">Finished</option>
      </select>
      <button type="submit" className="primary-button">
        {isAdding ? 'Add' : 'Save'}
      </button>
      {onCancel && <DialogCloseButton onClose={onCancel} />}
    </form>
  );
}

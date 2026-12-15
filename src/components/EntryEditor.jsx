import { useState } from 'react';
import DialogCloseButton from './DialogCloseButton';

export default function EntryEditor({ entry, isAdding, onCancel, onSave }) {
  const [rating, setRating] = useState(entry.myRating ?? '');
  const [status, setStatus] = useState(entry.myStatus);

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

    onSave(entry.id, score, status);
  }

  return (
    <form onSubmit={handleSubmit}>
      {entry.image && <img src={entry.image} alt="" />}
      <h3 id="entry-editor-title">
        {isAdding ? 'Adding' : 'Editing'} {entry.title}
      </h3>
      <input
        name="Rating"
        aria-label="Rating"
        type="number"
        step="0.01"
        min="1"
        max="10"
        value={rating}
        onChange={(event) => setRating(event.target.value)}
      />
      <select
        name="Status"
        aria-label="Status"
        value={status}
        onChange={(event) => setStatus(event.target.value)}
      >
        <option value="in_progress">In progress</option>
        <option value="finished">Finished</option>
      </select>
      <button type="submit">{isAdding ? 'Add' : 'Save'}</button>
      <DialogCloseButton onClose={onCancel} />
    </form>
  );
}

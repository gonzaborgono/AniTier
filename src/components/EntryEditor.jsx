import { useId, useState } from 'react';
import DialogCloseButton from './DialogCloseButton';
import { statusLabels } from '../lib/entryLabels';

export default function EntryEditor({
  entry,
  titleId,
  isAdding,
  initialStatus = 'in_progress',
  saving = false,
  error,
  onCancel,
  onSave,
}) {
  const [rating, setRating] = useState(entry.myRating ?? '');
  const [status, setStatus] = useState(entry.myStatus ?? initialStatus);
  const [startedOn, setStartedOn] = useState(entry.startedOn ?? '');
  const [finishedOn, setFinishedOn] = useState(entry.finishedOn ?? '');
  const [rewatches, setRewatches] = useState(entry.rewatches > 0 ? entry.rewatches : '');
  const fieldId = useId();

  function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    const score = status === 'planning' || rating === '' ? null : Number(rating);

    if (
      score !== null &&
      (!Number.isFinite(score) || score < 1 || score > 10)
    ) {
      alert('Rating must be between 1 and 10.');
      return;
    }
    if (status === 'finished' && score === null) return;

    const history = {
      startedOn: startedOn || null,
      finishedOn: finishedOn || null,
      rewatches: rewatches === '' ? 0 : Number(rewatches),
    };
    if (history.finishedOn && (!history.startedOn || history.finishedOn < history.startedOn)) return;
    if (!Number.isInteger(history.rewatches) || history.rewatches < 0) return;
    onSave(score, status, history);
  }

  return (
    <form className="entry-editor" onSubmit={handleSubmit}>
      {entry.image && <img className="dialog-cover" src={entry.image} alt="" />}
      <h2 id={titleId}>{isAdding ? entry.title : `Editing ${entry.title}`}</h2>
      <label htmlFor={`${fieldId}-rating`}>Rating</label>
      <input
        id={`${fieldId}-rating`}
        name="Rating"
        type="number"
        step="0.01"
        min="1"
        max="10"
        autoFocus={isAdding}
        disabled={saving || status === 'planning'}
        required={status === 'finished'}
        value={rating}
        onChange={(event) => setRating(event.target.value)}
      />
      <label htmlFor={`${fieldId}-status`}>Status</label>
      <select
        id={`${fieldId}-status`}
        name="Status"
        disabled={saving}
        value={status}
        onChange={(event) => {
          const nextStatus = event.target.value;
          setStatus(nextStatus);
          if (nextStatus === 'planning') setRating('');
        }}
      >
        {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <details className="entry-history-fields" open={Boolean(entry.startedOn || entry.finishedOn || entry.rewatches > 0)}>
        <summary>Viewing history (optional)</summary>
        <div className="entry-history-dates">
          <label htmlFor={`${fieldId}-started`}>Start date
            <input id={`${fieldId}-started`} name="StartedOn" type="date" value={startedOn}
              disabled={saving} onChange={(event) => {
                setStartedOn(event.target.value);
                if (!event.target.value) setFinishedOn('');
              }} />
          </label>
          <label htmlFor={`${fieldId}-finished`}>Finish date
            <input id={`${fieldId}-finished`} name="FinishedOn" type="date" value={finishedOn}
              min={startedOn || undefined} disabled={saving || !startedOn}
              onChange={(event) => setFinishedOn(event.target.value)} />
          </label>
        </div>
        <label htmlFor={`${fieldId}-rewatches`}>Rewatches</label>
        <input id={`${fieldId}-rewatches`} name="Rewatches" type="number" min="0" max="2147483647"
          step="1" placeholder="0" value={rewatches} disabled={saving}
          onChange={(event) => setRewatches(event.target.value)} />
      </details>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="primary-button" disabled={saving}>
        {saving ? 'Saving…' : isAdding ? 'Add' : 'Save'}
      </button>
      {onCancel && <DialogCloseButton onClose={onCancel} disabled={saving} />}
    </form>
  );
}

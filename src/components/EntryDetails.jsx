import DialogCloseButton from './DialogCloseButton';
import { categoryLabels, statusLabels } from '../lib/entryLabels';
import MediaSourceLink from './MediaSourceLink';

export default function EntryDetails({ entry, onEdit, onRemove, onCancel, showHistory = true }) {
  return (
    <section className="entry-details">
      <DialogCloseButton onClose={onCancel} />
      <div className="detail-summary">
        <div className="detail-cover">
          {entry.image && <img className="dialog-cover" src={entry.image} alt="" />}
          <MediaSourceLink entry={entry} />
        </div>
        <dl className="detail-info">
          {entry.myStatus !== 'planning' && <div>
            <dt>My rating</dt>
            <dd>{entry.myRating?.toFixed(2) ?? 'Unrated'}</dd>
          </div>}
          <div>
            <dt>Status</dt>
            <dd>{statusLabels[entry.myStatus] ?? 'Unknown'}</dd>
          </div>
          <div>
            <dt>Year</dt>
            <dd>{entry.year ?? 'Unknown'}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{categoryLabels[entry.category] ?? 'Unknown'}</dd>
          </div>
          {entry.addedAt && <div><dt>Added</dt><dd>{new Date(entry.addedAt).toLocaleDateString()}</dd></div>}
          {showHistory && entry.startedOn && <div className="detail-divider">
            <dt>Started</dt><dd>{new Date(`${entry.startedOn}T00:00:00`).toLocaleDateString()}</dd>
          </div>}
          {showHistory && entry.finishedOn && <div>
            <dt>Finished</dt><dd>{new Date(`${entry.finishedOn}T00:00:00`).toLocaleDateString()}</dd>
          </div>}
          {showHistory && entry.rewatches > 0 && <div className={!entry.startedOn && !entry.finishedOn ? 'detail-divider' : undefined}>
            <dt>Rewatches</dt><dd>{entry.rewatches}</dd>
          </div>}
        </dl>
      </div>
      <h2 id="entry-details-title">{entry.title}</h2>
      {(onEdit || onRemove) && <div className="dialog-actions">
        {onEdit && <button type="button" onClick={onEdit}>
          Edit
        </button>}
        {onRemove && <button type="button" className="text-danger" onClick={onRemove}>
          Remove
        </button>}
      </div>}
    </section>
  );
}

import DialogCloseButton from './DialogCloseButton';
import { categoryLabels, statusLabels } from '../lib/entryLabels';
import MediaSourceLink from './MediaSourceLink';

export default function EntryDetails({ entry, onEdit, onRemove, onCancel }) {
  return (
    <section className="entry-details">
      <DialogCloseButton onClose={onCancel} />
      <div className="detail-summary">
        <div className="detail-cover">
          {entry.image && <img className="dialog-cover" src={entry.image} alt="" />}
          <MediaSourceLink entry={entry} />
        </div>
        <dl className="detail-info">
          <div>
            <dt>My rating</dt>
            <dd>{entry.myRating?.toFixed(2) ?? 'Unrated'}</dd>
          </div>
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

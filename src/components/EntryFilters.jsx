import { categoryLabels } from '../lib/entryLabels';

const categoryOptions = [
  { value: 'all', label: 'All' },
  ...Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
];

const statusOptions = [
  { value: 'all', label: 'All' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'finished', label: 'Finished' },
];

export default function EntryFilters({ category, status, onChange }) {
  return (
    <>
      <fieldset className="entry-filter-group">
        <legend>Category</legend>
        <div className="toggle-group category-toggle-group">
          {categoryOptions.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={category === value}
              onClick={() => onChange({ category: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      {status !== undefined && (
        <fieldset className="entry-filter-group">
          <legend>Status</legend>
          <div className="toggle-group">
            {statusOptions.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() => onChange({ status: value })}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

const categoryOptions = [
  { value: 'all', label: 'All' },
  { value: 'anime', label: 'Anime' },
  { value: 'manga', label: 'Manga' },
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
      </fieldset>
      <fieldset className="entry-filter-group">
        <legend>Status</legend>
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
      </fieldset>
    </>
  );
}

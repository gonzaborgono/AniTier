import EntryFilters from './EntryFilters';

export default function WatchListControls({
  filters,
  setFilters,
  years,
  onReset,
}) {
  const { oldestYear, currentYear, selectedMinYear, selectedMaxYear } = years;
  return (
    <>
      <input
        type="text"
        name="listFilter"
        aria-label="Filter my list by title"
        placeholder="Search on my list..."
        value={filters.title}
        onChange={(event) =>
          setFilters((previous) => ({
            ...previous,
            title: event.target.value,
          }))
        }
      />
      <EntryFilters
        category={filters.category}
        status={filters.status}
        onChange={(changes) =>
          setFilters((previous) => ({ ...previous, ...changes }))
        }
      />
      <input
        type="range"
        name="MinYear"
        aria-label="MinYear"
        min={oldestYear}
        max={currentYear}
        step={1}
        value={selectedMinYear}
        onChange={(event) => {
          const year = Number(event.target.value);
          setFilters((previous) => ({
            ...previous,
            yearRange: {
              ...previous.yearRange,
              min: year === oldestYear ? null : Math.min(year, selectedMaxYear),
            },
          }));
        }}
      />
      <input
        type="range"
        name="MaxYear"
        aria-label="MaxYear"
        min={oldestYear}
        max={currentYear}
        step={1}
        value={selectedMaxYear}
        onChange={(event) => {
          const year = Number(event.target.value);
          setFilters((previous) => ({
            ...previous,
            yearRange: {
              ...previous.yearRange,
              max:
                year === currentYear ? null : Math.max(year, selectedMinYear),
            },
          }));
        }}
      />
      <select
        name="SortOrder"
        aria-label="SortOrder"
        value={filters.sortOrder}
        onChange={(event) => {
          setFilters((previous) => ({
            ...previous,
            sortOrder: event.target.value,
          }));
        }}
      >
        <option value="newest_added">Date added (newest first)</option>
        <option value="oldest_added">Date added (oldest first)</option>
        <option value="title-az">A-Z</option>
        <option value="title-za">Z-A</option>
        <option value="rating-desc">Rating (descending)</option>
        <option value="rating-asc">Rating (ascending)</option>
        <option value="newest_year">Release year (newest first)</option>
        <option value="oldest_year">Release year (oldest first)</option>
      </select>
      <button type="button" onClick={onReset}>
        Reset filters
      </button>
      <p>
        {selectedMinYear} - {selectedMaxYear}
      </p>
    </>
  );
}

import EntryFilters from './EntryFilters';
import { useState, useEffect, useRef } from 'react';

export default function WatchListControls({
  filters,
  setFilters,
  years,
  onReset,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersRef = useRef(null);
  const { oldestYear, currentYear, selectedMinYear, selectedMaxYear } = years;

  useEffect(() => {
    if (!filtersOpen) return;

    function handleOutsidePointerDown(event) {
      const filtersContainer = filtersRef.current;

      if (filtersContainer && !filtersContainer.contains(event.target)) {
        setFiltersOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
    };
  }, [filtersOpen]);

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
      <div ref={filtersRef}>
        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="watchlist-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filters
        </button>
        <div id="watchlist-filters" hidden={!filtersOpen}>
          <EntryFilters
            category={filters.category}
            status={filters.status}
            onChange={(changes) =>
              setFilters((previous) => ({ ...previous, ...changes }))
            }
          />
          <label htmlFor="watchlist-min-year">From year</label>
          <input
            id="watchlist-min-year"
            type="range"
            name="MinYear"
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
                  min:
                    year === oldestYear
                      ? null
                      : Math.min(year, selectedMaxYear),
                },
              }));
            }}
          />
          <label htmlFor="watchlist-max-year">To year</label>
          <input
            id="watchlist-max-year"
            type="range"
            name="MaxYear"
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
                    year === currentYear
                      ? null
                      : Math.max(year, selectedMinYear),
                },
              }));
            }}
          />
          <label htmlFor="watchlist-sort-order">Sort by</label>
          <select
            id="watchlist-sort-order"
            name="SortOrder"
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
        </div>
      </div>
    </>
  );
}

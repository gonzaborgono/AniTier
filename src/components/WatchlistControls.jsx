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
  const filtersButtonRef = useRef(null);
  const { oldestYear, currentYear, selectedMinYear, selectedMaxYear } = years;
  const yearSpan = currentYear - oldestYear;
  const startPercent = yearSpan
    ? ((selectedMinYear - oldestYear) / yearSpan) * 100
    : 0;
  const endPercent = yearSpan
    ? ((selectedMaxYear - oldestYear) / yearSpan) * 100
    : 100;
  const prioritizeMin =
    selectedMinYear === selectedMaxYear && startPercent >= 50;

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
    <div className="watchlist-filter-bar">
      <input
        type="text"
        name="listFilter"
        aria-label="Filter my list by title"
        placeholder="Search my list..."
        value={filters.title}
        onChange={(event) =>
          setFilters((previous) => ({
            ...previous,
            title: event.target.value,
          }))
        }
      />
      <div
        className="filter-anchor"
        ref={filtersRef}
        onKeyDown={(event) => {
          if (!filtersOpen || event.key !== 'Escape') return;

          event.preventDefault();
          setFiltersOpen(false);
          filtersButtonRef.current?.focus();
        }}
      >
        <button
          ref={filtersButtonRef}
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="watchlist-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filters
        </button>
        <div
          className="filter-panel"
          id="watchlist-filters"
          hidden={!filtersOpen}
        >
          <EntryFilters
            category={filters.category}
            status={filters.status}
            onChange={(changes) =>
              setFilters((previous) => ({ ...previous, ...changes }))
            }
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
          <fieldset className="year-filter">
            <legend>Release year</legend>
            <div
              className="year-slider"
              style={{
                '--year-start': `${startPercent}%`,
                '--year-end': `${endPercent}%`,
              }}
            >
              <input
                id="watchlist-min-year"
                className={prioritizeMin ? 'year-thumb-priority' : undefined}
                type="range"
                name="MinYear"
                min={oldestYear}
                max={currentYear}
                step={1}
                disabled={!yearSpan}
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
              <input
                id="watchlist-max-year"
                type="range"
                name="MaxYear"
                min={oldestYear}
                max={currentYear}
                step={1}
                disabled={!yearSpan}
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
            </div>
            <div className="year-labels">
              <label htmlFor="watchlist-min-year">
                From <span aria-hidden="true">{selectedMinYear}</span>
                <span className="sr-only"> year</span>
              </label>
              <label htmlFor="watchlist-max-year">
                To <span aria-hidden="true">{selectedMaxYear}</span>
                <span className="sr-only"> year</span>
              </label>
            </div>
          </fieldset>
          <button type="button" className="reset-filters" onClick={onReset}>
            Reset filters
          </button>
        </div>
      </div>
    </div>
  );
}

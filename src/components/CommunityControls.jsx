import EntryFilters from './EntryFilters';
import FilterPopover from './FilterPopover';

export default function CommunityControls({
  filters,
  onChange,
  onReset,
  showSort = false,
  hasList,
  id = 'community-filters',
}) {
  const hasActiveFilters =
    filters.title.trim() !== '' ||
    filters.category !== 'all' ||
    (filters.status !== undefined && filters.status !== 'all') ||
    (hasList && filters.inMyList) ||
    (showSort && filters.sort !== 'rating');

  return (
    <>
      <input
        className="community-search"
        type="search"
        name="community-search"
        aria-label="Search titles by name"
        placeholder="Search titles…"
        value={filters.title}
        onChange={(event) => onChange({ title: event.target.value })}
      />
      <FilterPopover id={id} active={hasActiveFilters}>
        <EntryFilters category={filters.category} status={filters.status} onChange={onChange} />
        {showSort && (
          <>
            <label htmlFor="community-sort">Sort by</label>
            <select
              id="community-sort"
              name="community-sort"
              value={filters.sort}
              onChange={(event) => onChange({ sort: event.target.value })}
            >
              <option value="rating">Average rating</option>
              <option value="votes">Most votes</option>
            </select>
          </>
        )}
        {hasList && (
          <label className="community-list-check">
            <input type="checkbox" checked={filters.inMyList}
              onChange={(event) => onChange({ inMyList: event.target.checked })} />
            In my list
          </label>
        )}
        <button type="button" className="reset-filters" onClick={onReset}>Reset filters</button>
      </FilterPopover>
    </>
  );
}

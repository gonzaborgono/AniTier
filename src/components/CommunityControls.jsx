import EntryFilters from './EntryFilters';
import FilterPopover from './FilterPopover';

export default function CommunityControls({
  filters,
  onChange,
  onReset,
  tierView,
  hasList,
}) {
  const hasActiveFilters =
    filters.title.trim() !== '' ||
    filters.category !== 'all' ||
    (hasList && filters.inMyList) ||
    (!tierView && filters.sort !== 'rating');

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
      <FilterPopover id="community-filters" active={hasActiveFilters}>
        <EntryFilters category={filters.category} onChange={onChange} />
        {!tierView && (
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

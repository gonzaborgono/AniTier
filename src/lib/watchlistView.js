function sortWatchlist(entries, sortOrder) {
  const sortedEntries = [...entries];

  if (sortOrder === 'title-az') {
    sortedEntries.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortOrder === 'title-za') {
    sortedEntries.sort((a, b) => b.title.localeCompare(a.title));
  } else if (sortOrder === 'rating-desc') {
    sortedEntries.sort((a, b) => (b.myRating ?? 0) - (a.myRating ?? 0));
  } else if (sortOrder === 'rating-asc') {
    sortedEntries.sort((a, b) => (a.myRating ?? 11) - (b.myRating ?? 11));
  } else if (sortOrder === 'newest_year') {
    sortedEntries.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  } else if (sortOrder === 'oldest_year') {
    sortedEntries.sort(
      (a, b) =>
        (a.year ?? Number.MAX_SAFE_INTEGER) - (b.year ?? Number.MAX_SAFE_INTEGER),
    );
  }

  return sortedEntries;
}

export function getWatchlistView(entries, filters, currentYear) {
  const oldestYear = entries.reduce(
    (oldest, { year }) =>
      Number.isInteger(year) ? Math.min(oldest, year) : oldest,
    currentYear,
  );
  const selectedMinYear = Math.max(
    oldestYear,
    filters.yearRange.min ?? oldestYear,
  );
  const selectedMaxYear = Math.max(
    selectedMinYear,
    filters.yearRange.max ?? currentYear,
  );
  const fullYearRange =
    selectedMinYear === oldestYear && selectedMaxYear === currentYear;
  const title = filters.title.trim().toLowerCase();

  const visibleEntries = entries.filter(
    (entry) =>
      entry.title.toLowerCase().includes(title) &&
      (filters.status === 'all' || entry.myStatus === filters.status) &&
      (filters.category === 'all' || entry.category === filters.category) &&
      (fullYearRange ||
        (Number.isInteger(entry.year) &&
          entry.year >= selectedMinYear &&
          entry.year <= selectedMaxYear)),
  );

  return {
    years: { oldestYear, currentYear, selectedMinYear, selectedMaxYear },
    sortedEntries: sortWatchlist(visibleEntries, filters.sortOrder),
  };
}

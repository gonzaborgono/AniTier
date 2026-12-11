export default function sortWatchlist(entries, sortOrder) {
  const sortedEntries = [...entries];

  if (sortOrder === 'newest_added') {
    sortedEntries.reverse();
  } else if (sortOrder === 'title-az') {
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
    sortedEntries.sort((a, b) => {
      if (a.year === null && b.year === null) return 0;
      if (a.year === null) return 1;
      if (b.year === null) return -1;
      return a.year - b.year;
    });
  }

  return sortedEntries;
}

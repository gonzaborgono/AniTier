export const defaultCommunityFilters = {
  category: 'all',
  title: '',
  inMyList: false,
  sort: 'rating',
};

export function filterCommunityRanking(entries, filters, myList) {
  const title = filters.title.trim().toLowerCase();
  const savedIds = new Set(myList?.map((entry) => entry.id));

  const filtered = entries.filter(
    (entry) =>
      (filters.category === 'all' || filters.category === entry.category) &&
      (filters.status === undefined || filters.status === 'all' || filters.status === entry.myStatus) &&
      (!title ||
        [entry.title, ...(entry.alternativeTitles ?? [])].some((name) =>
          name.toLowerCase().includes(title),
        )) &&
      (!filters.inMyList || !myList || savedIds.has(entry.id)),
  );

  if (filters.sort === 'votes') {
    return filtered.sort(
      (a, b) => b.voteCount - a.voteCount || a.position - b.position,
    );
  }

  return filtered;
}

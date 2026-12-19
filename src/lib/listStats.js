export const tiers = [
  { label: 'SS', minRating: 9.5 },
  { label: 'S', minRating: 9 },
  { label: 'A', minRating: 8 },
  { label: 'B', minRating: 7 },
  { label: 'C', minRating: 6 },
  { label: 'D', minRating: 4 },
  { label: 'F', minRating: 1 },
];

export function rankEntries(entries) {
  const ratedEntries = entries.filter(
    (entry) =>
      entry.myStatus !== 'planning' && Number.isFinite(entry.myRating) &&
      entry.myRating >= 1 &&
      entry.myRating <= 10,
  );

  return ratedEntries.sort((a, b) => {
    const diff = b.myRating - a.myRating;
    if (diff !== 0) return diff;

    if (a.myRating === 10) {
      const aOrder = Number.isInteger(a.tiebreakerOrder)
        ? a.tiebreakerOrder
        : Infinity;
      const bOrder = Number.isInteger(b.tiebreakerOrder)
        ? b.tiebreakerOrder
        : Infinity;

      if (aOrder !== bOrder) return aOrder - bOrder;
    }

    return a.title.localeCompare(b.title);
  });
}

export function tierFor(rating) {
  return tiers.find((tier) => rating >= tier.minRating).label;
}

export function summarizeEntries(entries) {
  const rated = entries.filter((entry) => entry.myStatus !== 'planning' && Number.isFinite(entry.myRating) && entry.myRating >= 1 && entry.myRating <= 10);
  return {
    total: entries.length,
    anime: entries.filter((entry) => entry.category === 'anime').length,
    manga: entries.filter((entry) => entry.category === 'manga').length,
    manhwa: entries.filter((entry) => entry.category === 'manhwa').length,
    lightNovel: entries.filter((entry) => entry.category === 'light_novel').length,
    average: rated.length ? rated.reduce((sum, entry) => sum + entry.myRating, 0) / rated.length : null,
    finished: entries.filter((entry) => entry.myStatus === 'finished').length,
    inProgress: entries.filter((entry) => entry.myStatus === 'in_progress').length,
    planning: entries.filter((entry) => entry.myStatus === 'planning').length,
  };
}

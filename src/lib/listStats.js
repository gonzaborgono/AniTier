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
      Number.isFinite(entry.myRating) &&
      entry.myRating >= 1 &&
      entry.myRating <= 10,
  );

  return ratedEntries.sort((a, b) => {
    let diff = b.myRating - a.myRating;
    if (diff === 0) diff = a.title.localeCompare(b.title);
    return diff;
  });
}

export function tierFor(rating) {
  return tiers.find((tier) => rating >= tier.minRating).label;
}

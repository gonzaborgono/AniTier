const listName = 'storagedList';

export function parseList(raw) {
  const entries = JSON.parse(raw);

  if (!Array.isArray(entries)) {
    throw new Error('The saved watchlist must be an array.');
  }

  if (
    !entries.every(
      (entry) =>
        Number.isSafeInteger(entry?.id) &&
        typeof entry.title === 'string' &&
        entry.title.trim().length > 0,
    )
  ) {
    throw new Error('Each entry must have an integer ID and a non-empty title');
  }

  if (new Set(entries.map((entry) => entry.id)).size !== entries.length) {
    throw new Error('Duplicate entry IDs');
  }

  return entries.map((entry) => ({
    ...entry,
    title: entry.title.trim(),
    category:
      entry.category === 'anime' || entry.category === 'manga'
        ? entry.category
        : null,
    myStatus: entry.myStatus === 'finished' ? 'finished' : 'in_progress',
    myRating:
      Number.isFinite(entry.myRating) &&
      entry.myRating >= 1 &&
      entry.myRating <= 10
        ? Number(entry.myRating.toFixed(2))
        : null,
    image: typeof entry.image === 'string' ? entry.image.trim() || null : null,
    year: Number.isInteger(entry.year) ? entry.year : null,
    synopsis:
      typeof entry.synopsis === 'string' ? entry.synopsis.trim() || null : null,
  }));
}

export function readMyList() {
  try {
    const raw = localStorage.getItem(listName);
    return { entries: raw === null ? [] : parseList(raw), error: '' };
  } catch (error) {
    return {
      entries: [],
      error: `Could not read the saved list. (${error.message})`,
    };
  }
}

export function writeMyList(entries) {
  localStorage.setItem(listName, JSON.stringify(entries));
}

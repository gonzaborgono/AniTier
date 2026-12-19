import { categoryLabels } from './entryLabels.js';
import { normalizeMediaSource } from './mediaSource.js';
import { parseViewingHistory } from './viewingHistory.js';

export function parseWatchlistBackup(raw) {
  const entries = JSON.parse(raw);

  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('The backup must contain a non-empty list of titles.');
  }

  return entries.map((entry) => {
    if (typeof entry?.title !== 'string' || !entry.title.trim()) {
      throw new Error('Each entry in the backup must have a title.');
    }

    const { myRating, category, year, tiebreakerOrder } = entry;
    const rating = entry.myStatus !== 'planning' && Number.isFinite(myRating) && myRating >= 1 && myRating <= 10
      ? Number(myRating.toFixed(2))
      : null;

    return {
      title: entry.title.trim(),
      category: Object.hasOwn(categoryLabels, category) ? category : null,
      year: Number.isInteger(year) ? year : null,
      sourceUrl: typeof entry.sourceUrl === 'string' ? normalizeMediaSource(entry.sourceUrl) : null,
      addedAt: typeof entry.addedAt === 'string' && Number.isFinite(Date.parse(entry.addedAt))
        ? new Date(entry.addedAt).toISOString() : null,
      myRating: rating,
      myStatus: entry.myStatus === 'planning' ? 'planning'
        : entry.myStatus === 'finished' && rating !== null ? 'finished' : 'in_progress',
      missingFinishedRating: entry.myStatus === 'finished' && rating === null,
      ...parseViewingHistory(entry),
      tiebreakerOrder:
        rating === 10 && Number.isInteger(tiebreakerOrder) &&
        tiebreakerOrder > 0 && tiebreakerOrder <= 2147483647
          ? tiebreakerOrder
          : null,
    };
  });
}

export function matchWatchlistBackup(backup, catalog) {
  const titles = new Map();
  const sources = new Map();
  for (const media of catalog) {
    for (const title of new Set([media.title, ...(media.alternative_titles ?? [])].map((name) => name.trim().toLowerCase()))) {
      const matches = titles.get(title) ?? [];
      matches.push(media);
      titles.set(title, matches);
    }
    const source = media.source_url && normalizeMediaSource(media.source_url);
    if (source) sources.set(source, [...(sources.get(source) ?? []), media]);
  }

  const entries = new Map();
  const skipped = [];

  for (const entry of backup) {
    const bySource = entry.sourceUrl ? sources.get(entry.sourceUrl) ?? [] : [];
    const byTitle = titles.get(entry.title.toLowerCase()) ?? [];
    let candidates = (bySource.length ? bySource : byTitle).filter(
      (media) => entry.category === null || media.category === entry.category,
    );
    if (!candidates.length && entry.category === 'manga') {
      candidates = (bySource.length ? bySource : byTitle).filter((media) =>
        media.category === 'manhwa' || media.category === 'light_novel',
      );
    }
    const matchingYears = candidates.filter((media) => media.year === entry.year);
    const matches = entry.year === null
      ? candidates
      : matchingYears.length > 0
        ? matchingYears
        : candidates.filter((media) => media.year == null);

    if (matches.length !== 1) {
      skipped.push(entry.title);
      continue;
    }

    const { id, title, year, category, img, source_url, alternative_titles } = matches[0];
    if (entries.has(id)) {
      throw new Error(`The backup contains more than one entry for “${title}”.`);
    }

    const { missingFinishedRating: _missingFinishedRating, ...rest } = entry;
    entries.set(id, { ...rest, id, title, year: year ?? null, category, image: img ?? null,
      sourceUrl: source_url ?? null, alternativeTitles: alternative_titles ?? [] });
  }

  return { entries: [...entries.values()], skipped };
}

export function mergeWatchlistBackup(previous, imported) {
  const entries = new Map(previous.map((entry) => [entry.id, entry]));

  for (const entry of imported) {
    entries.set(entry.id, { ...entries.get(entry.id), ...entry });
  }

  return [...entries.values()];
}

export function downloadWatchlist(entries) {
  const blob = new Blob([JSON.stringify(entries, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'anitier-list.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

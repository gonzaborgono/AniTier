import { normalizeMediaSource } from '../lib/mediaSource';

export default function MediaSourceLink({ entry }) {
  const source = normalizeMediaSource(entry.sourceUrl ?? '');
  const href = source ?? `https://myanimelist.net/${entry.category === 'manga' ? 'manga' : 'anime'}.php?q=${encodeURIComponent(entry.title)}`;
  return (
    <a className="media-source-link" href={href} target="_blank" rel="noopener noreferrer">
      {source?.includes('anilist.co') ? 'AniList' : 'MyAnimeList'} <span aria-hidden="true">↗</span>
    </a>
  );
}

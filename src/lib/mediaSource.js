export function normalizeMediaSource(value) {
  try {
    const url = new URL(value.trim());
    const match = url.pathname.match(/^\/(anime|manga)\/([1-9][0-9]*)(?:\/[^?#]*)?$/);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !['myanimelist.net', 'anilist.co'].includes(url.hostname) || !match) return null;
    return `${url.origin}/${match[1]}/${match[2]}`;
  } catch {
    return null;
  }
}

const query = `
  query ($title: String!, $type: MediaType!) {
    Page(page: 1, perPage: 10) {
      media(search: $title, type: $type, isAdult: false) {
        id
        title {romaji}
        startDate {year}
        description(asHtml: false)
        coverImage {medium}
      }
    }
  }
`;

export async function searchAniList(title, type, signal) {
  const response = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { title, type } }),
    signal,
  });

  if (!response.ok) throw new Error(`AniList returned HTTP ${response.status}`);

  const payload = await response.json();

  if (payload.errors?.length) throw new Error(payload.errors[0].message);

  return payload.data.Page.media.map((media) => ({
    id: media.id,
    category: type.toLowerCase(),
    title: media.title.romaji,
    year: media.startDate?.year ?? null,
    image: media.coverImage?.medium ?? null,
    synopsis: media.description?.trim() || null,
  }));
}

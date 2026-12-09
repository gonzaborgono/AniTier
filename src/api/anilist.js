const query = `
  query ($title: String!, $type: MediaType!) {
    Page(page: 1, perPage: 10) {
      media(search: $title, type: $type, isAdult: false) {
        id
        title {romaji}
        startDate {year}
        coverImage {medium}
      }
    }
  }
`;

export async function searchAniList(title, type) {
  const response = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { title, type } }),
  });

  if (!response.ok) throw new Error(`AniList returned HTTP ${response.status}`);

  const payload = await response.json();

  if (payload.errors?.length) throw new Error(payload.errors[0].message);

  return payload.data.Page.media.map((item) => ({
    id: item.id,
    category: type.toLowerCase(),
    title: item.title.romaji,
    year: item.startDate?.year ?? null,
    image: item.coverImage?.medium ?? null,
  }));
}

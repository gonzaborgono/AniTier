export default function Home({ entries }) {
  const ratings = entries
    .map((entry) => entry.myRating)
    .filter((rating) => Number.isFinite(rating) && rating >= 1 && rating <= 10);

  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  const averageRating = ratings.length === 0 ? null : total / ratings.length;
  const stats = [
    ['Total', entries.length],
    ['Anime', entries.filter((entry) => entry.category === 'anime').length],
    ['Manga', entries.filter((entry) => entry.category === 'manga').length],
    ['Average rating', averageRating?.toFixed(2) ?? '—'],
    [
      'Finished',
      entries.filter((entry) => entry.myStatus === 'finished').length,
    ],
    [
      'In progress',
      entries.filter((entry) => entry.myStatus === 'in_progress').length,
    ],
  ];

  return (
    <section className="home">
      <div className="home-hero">
        <h1>Welcome to AniTier</h1>
        <p>
          Build your personal anime and manga list, give each title a rating,
          and see where it ranks.
        </p>
      </div>
      <h2>Statistics</h2>
      {entries.length === 0 ? (
        <p className="empty-state">
          Add your first title from <a href="#list">My List</a> to see your
          stats here.
        </p>
      ) : (
        <dl className="stats-grid">
          {stats.map(([label, value]) => (
            <div className="stat-card" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="home-guide" aria-labelledby="home-guide-title">
        <h2 id="home-guide-title">How it works</h2>
        <ul className="home-guide-grid">
          <li>
            <h3>
              <a href="#list">My List</a>
            </h3>
            <p>
              Search AniList for anime and manga. Add a title with a status and
              an optional rating.
            </p>
          </li>
          <li>
            <h3>
              <a href="#ranking">Ranking</a>
            </h3>
            <p>
              Switch between a ranked list and a Tier List. Filter by category
              or status to find what you want to compare.
            </p>
          </li>
          <li>
            <h3>Your ratings</h3>
            <p>
              Edit a score in My List and both ranking views update
              automatically. Only rated titles appear in the rankings.
            </p>
          </li>
        </ul>
      </section>
    </section>
  );
}

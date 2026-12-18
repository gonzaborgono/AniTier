import { summarizeEntries } from '../lib/listStats';

export function Statistics({ stats }) {
  const values = [
    ['Total', stats.total], ['Anime', stats.anime], ['Manga', stats.manga],
    ['Average rating', stats.average == null ? '—' : Number(stats.average).toFixed(2)],
    ['Finished', stats.finished], ['In progress', stats.inProgress],
  ];
  return (
    <dl className="stats-grid">
      {values.map(([label, value]) => (
        <div className="stat-card" key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

export default function Home({ entries }) {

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
        <Statistics stats={summarizeEntries(entries)} />
      )}
      <section className="home-guide" aria-labelledby="home-guide-title">
        <h2 id="home-guide-title">How it works</h2>
        <ul className="home-guide-grid">
          <li>
            <h3>
              <a href="#list">My List</a>
            </h3>
            <p>
              Search the catalog for anime and manga. Add a title with a status and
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

export default function Statistics({ stats }) {
  return (
    <div className="profile-statistics panel">
      <dl className="profile-statistics-grid">
        <div><dt>Total titles</dt><dd>{stats.total}</dd></div>
        <div><dt>Anime</dt><dd>{stats.anime}</dd></div>
        <div><dt>Manga</dt><dd>{stats.manga}</dd></div>
        <div><dt>Manhwa</dt><dd>{stats.manhwa ?? 0}</dd></div>
        <div><dt>Light Novel</dt><dd>{stats.lightNovel ?? 0}</dd></div>
        <div><dt>Average rating</dt><dd>{stats.average == null ? '—' : Number(stats.average).toFixed(2)}</dd></div>
      </dl>
      <dl className="profile-statistics-status">
        <div><dt>Finished</dt><dd>{stats.finished}</dd></div>
        <div><dt>In progress</dt><dd>{stats.inProgress}</dd></div>
        <div><dt>Planning</dt><dd>{stats.planning ?? 0}</dd></div>
      </dl>
    </div>
  );
}

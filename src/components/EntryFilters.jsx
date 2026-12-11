export default function EntryFilters({ category, status, onChange }) {
  return (
    <>
      <select
        name="Status"
        aria-label="Status"
        value={status}
        onChange={(event) => onChange({ status: event.target.value })}
      >
        <option value="all">All</option>
        <option value="in_progress">In progress</option>
        <option value="finished">Finished</option>
      </select>
      <select
        name="Category"
        aria-label="Category"
        value={category}
        onChange={(event) => onChange({ category: event.target.value })}
      >
        <option value="all">All</option>
        <option value="anime">Anime</option>
        <option value="manga">Manga</option>
      </select>
    </>
  );
}

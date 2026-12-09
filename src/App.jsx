import { useState } from 'react';
import AnimeCard from './components/AnimeCard';
import SearchPanel from './components/SearchPanel';
import EntryEditor from './components/EntryEditor';

const currentYear = new Date().getFullYear();

export default function App() {
  const title = 'AniTier';
  const [myList, setMyList] = useState([]);
  const [filters, setFilters] = useState({
    title: '',
    status: 'all',
    category: 'all',
    yearRange: { min: null, max: null },
  });
  const [editingId, setEditingId] = useState(null);

  function handleAdd(anime) {
    setMyList((previousList) => {
      if (previousList.some((item) => item.id === anime.id)) {
        return previousList;
      } else {
        const entry = {
          ...anime,
          myStatus: 'in_progress',
          myRating: null,
        };
        return [...previousList, entry];
      }
    });
  }

  function handleRemove(id) {
    setMyList((previousList) => previousList.filter((item) => item.id !== id));
  }

  function handleSave(id, rating, status) {
    setMyList((previousList) =>
      previousList.map((item) => {
        if (id === item.id) {
          return { ...item, myRating: rating, myStatus: status };
        }
        return item;
      }),
    );
    setEditingId(null);
  }

  const editingEntry = myList.find((item) => item.id === editingId);

  const oldestYear = Math.min(
    currentYear,
    ...myList.map((item) => item.year).filter(Number.isInteger),
  );

  const selectedMinYear = Math.max(
    oldestYear,
    filters.yearRange.min ?? oldestYear,
  );
  const selectedMaxYear = Math.max(
    selectedMinYear,
    filters.yearRange.max ?? currentYear,
  );

  const fullYearRange =
    selectedMinYear === oldestYear && selectedMaxYear === currentYear;

  const visibleEntries = myList.filter(
    (item) =>
      item.title.toLowerCase().includes(filters.title.trim().toLowerCase()) &&
      (filters.status === 'all' || item.myStatus === filters.status) &&
      (filters.category === 'all' || item.category === filters.category) &&
      (fullYearRange ||
        (Number.isInteger(item.year) &&
          item.year >= selectedMinYear &&
          item.year <= selectedMaxYear)),
  );

  return (
    <main>
      <h1>{title}</h1>
      <p>My Anime Catalog</p>
      <SearchPanel onAdd={handleAdd} />
      <section>
        <h2>My list</h2>
        <input
          type="text"
          name="listFilter"
          aria-label="Filter my list by title"
          placeholder="Search on my list..."
          value={filters.title}
          onChange={(event) =>
            setFilters((previous) => ({
              ...previous,
              title: event.target.value,
            }))
          }
        />
        <select
          name="Status"
          aria-label="Status"
          value={filters.status}
          onChange={(event) =>
            setFilters((previous) => ({
              ...previous,
              status: event.target.value,
            }))
          }
        >
          <option value="all">All</option>
          <option value="in_progress">In progress</option>
          <option value="finished">Finished</option>
        </select>
        <select
          name="Category"
          aria-label="Category"
          value={filters.category}
          onChange={(event) =>
            setFilters((previous) => ({
              ...previous,
              category: event.target.value,
            }))
          }
        >
          <option value="all">All</option>
          <option value="anime">Anime</option>
          <option value="manga">Manga</option>
        </select>
        <input
          type="range"
          name="MinYear"
          aria-label="MinYear"
          min={oldestYear}
          max={currentYear}
          step={1}
          value={selectedMinYear}
          onChange={(event) => {
            const year = Number(event.target.value);
            setFilters((previous) => ({
              ...previous,
              yearRange: {
                ...previous.yearRange,
                min:
                  year === oldestYear ? null : Math.min(year, selectedMaxYear),
              },
            }));
          }}
        />
        <input
          type="range"
          name="MaxYear"
          aria-label="MaxYear"
          min={oldestYear}
          max={currentYear}
          step={1}
          value={selectedMaxYear}
          onChange={(event) => {
            const year = Number(event.target.value);
            setFilters((previous) => ({
              ...previous,
              yearRange: {
                ...previous.yearRange,
                max:
                  year === currentYear ? null : Math.max(year, selectedMinYear),
              },
            }));
          }}
        />
        <p>
          {selectedMinYear} – {selectedMaxYear}
        </p>
        {myList.length === 0 ? (
          <p>Your list is empty</p>
        ) : visibleEntries.length === 0 ? (
          <p>No results for the applied filters</p>
        ) : (
          <ul>
            {visibleEntries.map((elem) => (
              <li key={elem.id}>
                <AnimeCard
                  anime={elem}
                  onEdit={setEditingId}
                  onRemove={handleRemove}
                />
              </li>
            ))}
          </ul>
        )}
        {editingEntry && (
          <EntryEditor
            key={editingId}
            entry={editingEntry}
            onCancel={() => setEditingId(null)}
            onSave={handleSave}
          />
        )}
      </section>
    </main>
  );
}

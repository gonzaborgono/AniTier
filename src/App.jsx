import { useState } from 'react';
import AnimeCard from './components/AnimeCard';
import SearchPanel from './components/SearchPanel';
import EntryEditor from './components/EntryEditor';
import EntryDetails from './components/EntryDetails';

const currentYear = new Date().getFullYear();

const defaultFilters = {
  title: '',
  status: 'all',
  category: 'all',
  yearRange: { min: null, max: null },
  sortOrder: 'newest_added',
};

export default function App() {
  const title = 'AniTier';
  const [myList, setMyList] = useState([]);
  const [filters, setFilters] = useState(defaultFilters);
  const [editingId, setEditingId] = useState(null);
  const [detailsId, setDetailsId] = useState(null);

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
  const detailsEntry = myList.find((item) => item.id === detailsId);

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

  const sortedEntries = [...visibleEntries];

  if (filters.sortOrder === 'newest_added') {
    sortedEntries.reverse();
  } else if (filters.sortOrder === 'title-az') {
    sortedEntries.sort((a, b) => a.title.localeCompare(b.title));
  } else if (filters.sortOrder === 'title-za') {
    sortedEntries.sort((a, b) => b.title.localeCompare(a.title));
  } else if (filters.sortOrder === 'rating-desc') {
    sortedEntries.sort((a, b) => (b.myRating ?? 0) - (a.myRating ?? 0));
  } else if (filters.sortOrder === 'rating-asc') {
    sortedEntries.sort((a, b) => (a.myRating ?? 11) - (b.myRating ?? 11));
  } else if (filters.sortOrder === 'newest_year') {
    sortedEntries.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  } else if (filters.sortOrder === 'oldest_year') {
    sortedEntries.sort((a, b) => {
      if (a.year === null && b.year === null) return 0;
      if (a.year === null) return 1;
      if (b.year === null) return -1;
      return a.year - b.year;
    });
  }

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
        <select
          name="SortOrder"
          aria-label="SortOrder"
          value={filters.sortOrder}
          onChange={(event) => {
            setFilters((previous) => ({
              ...previous,
              sortOrder: event.target.value,
            }));
          }}
        >
          <option value="newest_added">Date added (newest first)</option>
          <option value="oldest_added">Date added (oldest first)</option>
          <option value="title-az">A-Z</option>
          <option value="title-za">Z-A</option>
          <option value="rating-desc">Rating (descending)</option>
          <option value="rating-asc">Rating (ascending)</option>
          <option value="newest_year">Release year (newest first)</option>
          <option value="oldest_year">Release year (oldest first)</option>
        </select>
        <button type="button" onClick={() => setFilters(defaultFilters)}>
          Reset filters
        </button>
        <p>
          {selectedMinYear} – {selectedMaxYear}
        </p>
        {myList.length === 0 ? (
          <p>Your list is empty</p>
        ) : visibleEntries.length === 0 ? (
          <p>No results for the applied filters</p>
        ) : (
          <ul>
            {sortedEntries.map((elem) => (
              <li key={elem.id}>
                <AnimeCard
                  anime={elem}
                  onEdit={setEditingId}
                  onRemove={handleRemove}
                  onDetails={setDetailsId}
                />
              </li>
            ))}
          </ul>
        )}
        {detailsEntry && (
          <EntryDetails
            entry={detailsEntry}
            onEdit={() => setEditingId(detailsId)}
            onRemove={() => handleRemove(detailsId)}
            onCancel={() => setDetailsId(null)}
          />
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

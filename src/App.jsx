import { useState, useEffect, useRef } from 'react';
import AnimeCard from './components/AnimeCard';
import SearchPanel from './components/SearchPanel';
import EntryEditor from './components/EntryEditor';
import EntryDetails from './components/EntryDetails';
import { readMyList, writeMyList, parseList } from './storage/myList';
import WatchListControls from './components/WatchlistControls';
import sortWatchlist from './lib/sortWatchlist';
import Ranking from './components/Ranking';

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
  const [initial] = useState(readMyList);
  const [myList, setMyList] = useState(initial.entries);
  const [filters, setFilters] = useState(defaultFilters);
  const [editingId, setEditingId] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [saveError, setSaveError] = useState('');
  const importInputRef = useRef(null);
  useEffect(() => {
    if (initial.error || myList === initial.entries) return;

    try {
      writeMyList(myList);
      queueMicrotask(() => setSaveError(''));
    } catch (error) {
      console.error(error);
      queueMicrotask(() => setSaveError('Could not save your latest changes.'));
    }
  }, [myList, initial]);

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

  function handleExport() {
    const json = JSON.stringify(myList, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'anitier-list.json';
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  async function handleImport(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    if (!file) return;

    input.value = '';

    try {
      const raw = await file.text();
      const entries = parseList(raw);

      const confirmed = window.confirm(
        `Replace your current watchlist with ${entries.length} entries?`,
      );

      if (!confirmed) return;

      setMyList(entries);
      setEditingId(null);
      setDetailsId(null);
    } catch (error) {
      window.alert(`Could not import the watchlist. ${error.message}`);
    }
  }

  function handleClearList() {
    if (window.confirm('Want to clear your entire watchlist?')) {
      setMyList([]);
      setEditingId(null);
      setDetailsId(null);
    }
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

  const sortedEntries = sortWatchlist(visibleEntries, filters.sortOrder);

  return (
    <main>
      <h1>{title}</h1>
      <p>My Anime Catalog</p>
      <SearchPanel onAdd={handleAdd} />
      <section>
        <h2>My list</h2>
        <button type="button" onClick={handleExport}>
          Export
        </button>
        <button type="button" onClick={() => importInputRef.current?.click()}>
          Import
        </button>
        <input
          ref={importInputRef}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={handleImport}
        />
        <button type="button" onClick={handleClearList}>
          Clear list
        </button>
        <WatchListControls
          filters={filters}
          setFilters={setFilters}
          years={{ oldestYear, currentYear, selectedMinYear, selectedMaxYear }}
          onReset={() => setFilters(defaultFilters)}
        />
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
        {initial.error && <p role="alert">{initial.error}</p>}
        {saveError && <p role="alert">{saveError}</p>}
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
      <Ranking entries={myList} />
    </main>
  );
}

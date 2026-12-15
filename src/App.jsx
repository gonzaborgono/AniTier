import { useState, useEffect, useRef } from 'react';
import WatchlistCard from './components/WatchlistCard';
import SearchPanel from './components/SearchPanel';
import EntryEditor from './components/EntryEditor';
import EntryDetails from './components/EntryDetails';
import { readMyList, writeMyList, parseList } from './storage/myList';
import WatchListControls from './components/WatchlistControls';
import sortWatchlist from './lib/sortWatchlist';
import Ranking from './components/Ranking';
import Home from './components/Home';
import DialogCloseButton from './components/DialogCloseButton';

const currentYear = new Date().getFullYear();

const defaultFilters = {
  title: '',
  status: 'all',
  category: 'all',
  yearRange: { min: null, max: null },
  sortOrder: 'newest_added',
};

function readViewFromHash() {
  const view = window.location.hash.slice(1);

  return ['home', 'list', 'ranking'].includes(view) ? view : 'list';
}

export default function App() {
  const title = 'AniTier';
  const [initial] = useState(readMyList);
  const [storageError, setStorageError] = useState(initial.error);
  const [myList, setMyList] = useState(initial.entries);
  const [filters, setFilters] = useState(defaultFilters);
  const [rankingFilters, setRankingFilters] = useState({
    category: 'all',
    status: 'all',
  });
  const [rankingView, setRankingView] = useState('list');
  const [activeView, setActiveView] = useState(readViewFromHash);
  const [editingId, setEditingId] = useState(null);
  const [addingEntry, setAddingEntry] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [toast, setToast] = useState(null);
  const [searchVersion, setSearchVersion] = useState(0);
  const [searchMediaType, setSearchMediaType] = useState('ANIME');

  const importInputRef = useRef(null);
  const detailsDialogRef = useRef(null);
  const editDialogRef = useRef(null);
  const confirmDialogRef = useRef(null);
  const addSearchDialogRef = useRef(null);

  useEffect(() => {
    if (myList === initial.entries) return;

    try {
      writeMyList(myList);
      queueMicrotask(() => setStorageError(''));
    } catch (error) {
      console.error(error);
      queueMicrotask(() =>
        setStorageError('Could not save your latest changes.'),
      );
    }
  }, [myList, initial.entries]);

  useEffect(() => {
    function handleHashChange() {
      setActiveView(readViewFromHash());
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!confirmation) return;

    confirmDialogRef.current?.showModal();
  }, [confirmation]);

  useEffect(() => {
    if (detailsId === null) return;

    detailsDialogRef.current?.showModal();
  }, [detailsId]);

  useEffect(() => {
    if (editingId === null && addingEntry === null) return;

    editDialogRef.current?.showModal();
  }, [editingId, addingEntry]);

  function handleAdd(anime) {
    if (myList.some((entry) => entry.id === anime.id)) {
      return `"${anime.title}" is already in your list.`;
    }

    const entry = {
      ...anime,
      myStatus: 'in_progress',
      myRating: null,
    };

    setAddingEntry(entry);
  }

  function handleConfirmAdd(id, rating, status) {
    if (addingEntry?.id !== id) return;

    const entry = { ...addingEntry, myRating: rating, myStatus: status };

    setMyList((previousList) => [...previousList, entry]);
    setSearchVersion((previousVersion) => previousVersion + 1);
    setToast({ message: `Added "${entry.title}" to your list.` });
    editDialogRef.current?.close();
    addSearchDialogRef.current?.close();
  }

  function handleEdit(id) {
    setEditingId(id);
    detailsDialogRef.current?.close();
  }

  function handleSave(id, rating, status) {
    setMyList((previousList) =>
      previousList.map((entry) => {
        if (id === entry.id) {
          const updated = { ...entry, myRating: rating, myStatus: status };

          if (rating !== 10) delete updated.tiebreakerOrder;

          return updated;
        }
        return entry;
      }),
    );

    setToast({ message: 'Changes saved.' });

    editDialogRef.current?.close();
  }

  function handleConfirmAction() {
    if (!confirmation) return;

    confirmDialogRef.current?.close();
    confirmation.onConfirm();
  }

  function openRemoveDialog(id) {
    const entry = myList.find((entry) => entry.id === id);
    if (!entry) return;

    setConfirmation({
      title: 'Remove from your list?',
      message: entry.title,
      confirmLabel: 'Remove',
      onConfirm: () => {
        if (detailsId === id) detailsDialogRef.current?.close();

        setMyList((previousList) =>
          previousList.filter((entry) => entry.id !== id),
        );

        setToast({ message: `Removed "${entry.title}" from your list.` });
      },
    });
  }

  function handleReorderTens(orderedIds) {
    const positions = new Map(orderedIds.map((id, index) => [id, index + 1]));

    setMyList((previousList) =>
      previousList.map((entry) => {
        const position = positions.get(entry.id);

        if (entry.myRating !== 10 || position === undefined) return entry;

        return { ...entry, tiebreakerOrder: position };
      }),
    );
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

      setConfirmation({
        title: 'Replace your watchlist?',
        message: `Your current list will be replaced with ${entries.length} entries.`,
        confirmLabel: 'Import',
        onConfirm: () => {
          setMyList(entries);
          setEditingId(null);
          setDetailsId(null);
        },
      });
    } catch (error) {
      window.alert(`Could not import the watchlist. ${error.message}`);
    }
  }

  function handleClearList() {
    setConfirmation({
      title: 'Clear your watchlist?',
      message: 'This will remove every title from your list.',
      confirmLabel: 'Clear list',
      onConfirm: () => {
        setMyList([]);
        setEditingId(null);
        setDetailsId(null);
        setToast({ message: 'Watchlist cleared.' });
      },
    });
  }

  const editingEntry = myList.find((entry) => entry.id === editingId);
  const formEntry = addingEntry ?? editingEntry;
  const detailsEntry = myList.find((entry) => entry.id === detailsId);

  const oldestYear = Math.min(
    currentYear,
    ...myList.map((entry) => entry.year).filter(Number.isInteger),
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
    (entry) =>
      entry.title.toLowerCase().includes(filters.title.trim().toLowerCase()) &&
      (filters.status === 'all' || entry.myStatus === filters.status) &&
      (filters.category === 'all' || entry.category === filters.category) &&
      (fullYearRange ||
        (Number.isInteger(entry.year) &&
          entry.year >= selectedMinYear &&
          entry.year <= selectedMaxYear)),
  );

  const sortedEntries = sortWatchlist(visibleEntries, filters.sortOrder);

  return (
    <main>
      <h1>{title}</h1>
      <p>My Anime Catalog</p>
      <nav aria-label="My Library">
        <a href="#home">Home</a>
        <a href="#list">My List</a>
        <a href="#ranking">Ranking</a>
      </nav>
      {activeView === 'list' && (
        <>
          <section>
            <h2>My list</h2>
            <WatchListControls
              filters={filters}
              setFilters={setFilters}
              years={{
                oldestYear,
                currentYear,
                selectedMinYear,
                selectedMaxYear,
              }}
              onReset={() => setFilters(defaultFilters)}
            />
            <button type="button" onClick={handleExport}>
              Export
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
            >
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
            <button
              type="button"
              onClick={() => addSearchDialogRef.current?.showModal()}
            >
              +Add to my list
            </button>
            {myList.length === 0 ? (
              <p>Your list is empty</p>
            ) : visibleEntries.length === 0 ? (
              <p>No results for the applied filters</p>
            ) : (
              <ul>
                {sortedEntries.map((entry) => (
                  <li key={entry.id}>
                    <WatchlistCard
                      entry={entry}
                      onEdit={handleEdit}
                      onRemove={openRemoveDialog}
                      onDetails={setDetailsId}
                    />
                  </li>
                ))}
              </ul>
            )}
            {storageError && <p role="alert">{storageError}</p>}
          </section>
        </>
      )}
      {activeView === 'ranking' && (
        <Ranking
          entries={myList}
          onReorderTens={handleReorderTens}
          onDetails={setDetailsId}
          rankingFilters={rankingFilters}
          setRankingFilters={setRankingFilters}
          view={rankingView}
          setView={setRankingView}
        />
      )}
      {activeView === 'home' && <Home entries={myList} />}
      <dialog
        ref={addSearchDialogRef}
        className="details-dialog"
        aria-labelledby="add-search-title"
      >
        <h2 id="add-search-title">Add to my list</h2>
        <SearchPanel
          key={searchVersion}
          onAdd={handleAdd}
          mediaType={searchMediaType}
          setMediaType={setSearchMediaType}
        />
        <DialogCloseButton
          onClose={() => addSearchDialogRef.current?.close()}
        />
      </dialog>
      <dialog
        ref={detailsDialogRef}
        onClose={() => setDetailsId(null)}
        className="details-dialog"
        aria-labelledby="entry-details-title"
      >
        {detailsEntry && (
          <EntryDetails
            entry={detailsEntry}
            onEdit={() => handleEdit(detailsEntry.id)}
            onRemove={() => openRemoveDialog(detailsEntry.id)}
            onCancel={() => detailsDialogRef.current?.close()}
          />
        )}
      </dialog>
      <dialog
        ref={editDialogRef}
        onClose={() => {
          setAddingEntry(null);
          setEditingId(null);
        }}
        className="details-dialog"
        aria-labelledby="entry-editor-title"
      >
        {formEntry && (
          <EntryEditor
            key={formEntry.id}
            entry={formEntry}
            isAdding={addingEntry !== null}
            onCancel={() => editDialogRef.current?.close()}
            onSave={addingEntry ? handleConfirmAdd : handleSave}
          />
        )}
      </dialog>
      <dialog
        ref={confirmDialogRef}
        onClose={() => setConfirmation(null)}
        className="details-dialog"
        aria-labelledby="confirmation-title"
      >
        {confirmation && (
          <>
            <h3 id="confirmation-title">{confirmation.title}</h3>
            <p>{confirmation.message}</p>
            <button
              type="button"
              onClick={() => confirmDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button type="button" onClick={handleConfirmAction}>
              {confirmation.confirmLabel}
            </button>
          </>
        )}
      </dialog>
      <div role="status">
        {toast && <p className="toast">{toast.message}</p>}
      </div>
    </main>
  );
}

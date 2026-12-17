import { useState, useEffect, useMemo, useRef } from 'react';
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
import DismissibleDialog from './components/DismissibleDialog';
import SignInForm from './components/SignInForm';
import { supabase } from './api/supabase';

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

function getWatchlistView(entries, filters) {
  const oldestYear = entries.reduce(
    (oldest, { year }) =>
      Number.isInteger(year) ? Math.min(oldest, year) : oldest,
    currentYear,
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
  const title = filters.title.trim().toLowerCase();

  const visibleEntries = entries.filter(
    (entry) =>
      entry.title.toLowerCase().includes(title) &&
      (filters.status === 'all' || entry.myStatus === filters.status) &&
      (filters.category === 'all' || entry.category === filters.category) &&
      (fullYearRange ||
        (Number.isInteger(entry.year) &&
          entry.year >= selectedMinYear &&
          entry.year <= selectedMaxYear)),
  );

  return {
    years: { oldestYear, currentYear, selectedMinYear, selectedMaxYear },
    sortedEntries: sortWatchlist(visibleEntries, filters.sortOrder),
  };
}

export default function App() {
  const [listState, setListState] = useState(() => ({
    ...readMyList(),
    dirty: false,
  }));
  const [storageError, setStorageError] = useState(listState.error);
  const { entries: myList, dirty } = listState;
  const [filters, setFilters] = useState(defaultFilters);
  const [rankingFilters, setRankingFilters] = useState({
    category: 'all',
    status: 'all',
  });
  const [rankingView, setRankingView] = useState('list');
  const [activeView, setActiveView] = useState(readViewFromHash);
  const [editingId, setEditingId] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [toast, setToast] = useState(null);
  const [searchMediaType, setSearchMediaType] = useState('ANIME');
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const importInputRef = useRef(null);
  const detailsDialogRef = useRef(null);
  const editDialogRef = useRef(null);
  const confirmDialogRef = useRef(null);
  const addSearchDialogRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (!dirty) return;

    try {
      writeMyList(myList);
      queueMicrotask(() => setStorageError(''));
    } catch (error) {
      console.error(error);
      queueMicrotask(() =>
        setStorageError('Could not save your latest changes.'),
      );
    }
  }, [myList, dirty]);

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

    const dialog = detailsDialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    dialog.scrollTop = 0;
  }, [detailsId]);

  useEffect(() => {
    if (editingId === null) return;

    editDialogRef.current?.showModal();
  }, [editingId]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  function updateMyList(update) {
    setListState((previous) => {
      const entries = update(previous.entries);
      return entries === previous.entries
        ? previous
        : { ...previous, entries, dirty: true };
    });
  }

  function handleAdd(result, rating, status) {
    const entry = { ...result, myRating: rating, myStatus: status };

    updateMyList((previousList) =>
      previousList.some((savedEntry) => savedEntry.id === entry.id)
        ? previousList
        : [...previousList, entry],
    );
  }

  function openAddSearch() {
    addSearchDialogRef.current?.showModal();
    searchInputRef.current?.focus();
  }

  function handleEdit(id) {
    setEditingId(id);
    detailsDialogRef.current?.close();
  }

  function handleSave(id, rating, status) {
    updateMyList((previousList) =>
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

        updateMyList((previousList) =>
          previousList.filter((entry) => entry.id !== id),
        );

        setToast({ message: `Removed "${entry.title}" from your list.` });
      },
    });
  }

  function handleReorderTens(orderedIds) {
    const positions = new Map(orderedIds.map((id, index) => [id, index + 1]));

    updateMyList((previousList) =>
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
          updateMyList(() => entries);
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
        updateMyList(() => []);
        setEditingId(null);
        setDetailsId(null);
        setToast({ message: 'Watchlist cleared.' });
      },
    });
  }

  const editingEntry = myList.find((entry) => entry.id === editingId);
  const detailsEntry = myList.find((entry) => entry.id === detailsId);

  const watchlist = useMemo(
    () => (activeView === 'list' ? getWatchlistView(myList, filters) : null),
    [activeView, myList, filters],
  );

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut({ scope: 'local' });

    if (error) {
      setToast({ message: 'Could not confirm sign-out with Supabase.' });
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a href="#home" className="site-logo">
            AniTier
          </a>
          <nav className="site-nav" aria-label="My Library">
            <a
              href="#home"
              aria-current={activeView === 'home' ? 'page' : undefined}
            >
              Home
            </a>
            <a
              href="#ranking"
              aria-current={activeView === 'ranking' ? 'page' : undefined}
            >
              Ranking
            </a>
            <a
              href="#list"
              aria-current={activeView === 'list' ? 'page' : undefined}
            >
              My List
            </a>
          </nav>
        </div>
      </header>
      <main className="site-main">
        {authReady &&
          (session ? (
            <div>
              <p>Signed in as {session.user.email}</p>
              <button type="button" onClick={handleSignOut}>
                Sign out
              </button>
            </div>
          ) : (
            <SignInForm />
          ))}
        {watchlist && (
          <section className="watchlist">
            <h1>My List</h1>
            <div className="watchlist-toolbar">
              <WatchListControls
                filters={filters}
                setFilters={setFilters}
                years={watchlist.years}
                onReset={() => setFilters(defaultFilters)}
              />
              <div className="watchlist-actions">
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                >
                  Import
                </button>
                <button type="button" onClick={handleExport}>
                  Export
                </button>
                <input
                  ref={importInputRef}
                  hidden
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImport}
                />
                <button
                  type="button"
                  className="text-danger"
                  onClick={handleClearList}
                >
                  Clear list
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={openAddSearch}
                >
                  + Add to my list
                </button>
              </div>
            </div>
            {myList.length === 0 ? (
              <p className="empty-state">Your list is empty.</p>
            ) : watchlist.sortedEntries.length === 0 ? (
              <p className="empty-state">No titles match these filters.</p>
            ) : (
              <ul className="card-list">
                {watchlist.sortedEntries.map((entry) => (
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
            {storageError && (
              <p className="form-error" role="alert">
                {storageError}
              </p>
            )}
          </section>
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
      </main>
      <footer className="site-footer">© {currentYear} AniTier</footer>
      <DismissibleDialog
        ref={addSearchDialogRef}
        className="details-dialog search-dialog"
        aria-labelledby="add-search-title"
      >
        <h2 id="add-search-title">Add to my list</h2>
        <SearchPanel
          dialogRef={addSearchDialogRef}
          inputRef={searchInputRef}
          savedEntries={myList}
          onAdd={handleAdd}
          mediaType={searchMediaType}
          setMediaType={setSearchMediaType}
        />
        <DialogCloseButton
          onClose={() => addSearchDialogRef.current?.close()}
        />
      </DismissibleDialog>
      <DismissibleDialog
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
      </DismissibleDialog>
      <DismissibleDialog
        ref={editDialogRef}
        onClose={() => setEditingId(null)}
        className="details-dialog"
        aria-labelledby="entry-editor-title"
      >
        {editingEntry && (
          <EntryEditor
            key={editingEntry.id}
            entry={editingEntry}
            onCancel={() => editDialogRef.current?.close()}
            onSave={(rating, status) =>
              handleSave(editingEntry.id, rating, status)
            }
          />
        )}
      </DismissibleDialog>
      <DismissibleDialog
        ref={confirmDialogRef}
        onClose={() => setConfirmation(null)}
        className="details-dialog confirmation-dialog"
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-message"
      >
        {confirmation && (
          <>
            <h3 id="confirmation-title">{confirmation.title}</h3>
            <p id="confirmation-message">{confirmation.message}</p>
            <div className="dialog-actions">
              <button
                type="button"
                onClick={() => confirmDialogRef.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={handleConfirmAction}
              >
                {confirmation.confirmLabel}
              </button>
            </div>
          </>
        )}
      </DismissibleDialog>
      <div role="status">
        {toast && <p className="toast">{toast.message}</p>}
      </div>
    </>
  );
}

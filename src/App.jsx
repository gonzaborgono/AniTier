import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';

import {
  addAccountEntry,
  clearAccountList,
  importAccountEntries,
  readAccountList,
  readBackupCatalog,
  removeAccountEntry,
  saveAccountEntry,
  saveAccountTenOrder,
} from './api/accountList.js';
import { invalidateCommunityRanking } from './api/community.js';
import { supabase } from './api/supabase.js';
import { deleteOwnAccount, readProfile } from './api/social.js';
import AuthForm from './components/AuthForm';
import Avatar from './components/Avatar';
import Community from './components/Community';
import DialogCloseButton from './components/DialogCloseButton';
import DismissibleDialog from './components/DismissibleDialog';
import EntryDetails from './components/EntryDetails';
import EntryEditor from './components/EntryEditor';
import NotificationCount from './components/NotificationCount';
import SearchPanel from './components/SearchPanel';
import SiteHeader from './components/SiteHeader';
import WatchlistCard from './components/WatchlistCard';
import WatchListControls from './components/WatchlistControls';
import { defaultCommunityFilters } from './lib/communityRanking.js';
import {
  initialNavigation,
  isCommunityView,
  isProfileView,
  readViewFromHash,
  rememberView,
} from './lib/siteViews.js';
import {
  downloadWatchlist,
  matchWatchlistBackup,
  mergeWatchlistBackup,
  parseWatchlistBackup,
} from './lib/watchlistBackup.js';
import { getWatchlistView } from './lib/watchlistView.js';
import { isRecoveryRedirect } from './lib/auth.js';
import { useFriends } from './lib/useFriends';

const currentYear = new Date().getFullYear();
const ProfilePage = lazy(() => import('./components/ProfilePage'));
const PasswordRecovery = lazy(() => import('./components/PasswordRecovery'));
const CatalogRequests = lazy(() => import('./components/CatalogRequests'));
const Friends = lazy(() => import('./components/Friends'));
const Ranking = lazy(() => import('./components/Ranking'));
const defaultFilters = {
  title: '',
  status: 'all',
  category: 'all',
  yearRange: { min: null, max: null },
  sortOrder: 'newest_added',
};

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [recovering, setRecovering] = useState(isRecoveryRedirect);
  const [recoveryUserId, setRecoveryUserId] = useState(() => sessionStorage.getItem('anitier-recovery-user'));
  const [navigation, setNavigation] = useState(initialNavigation);
  const [communityFilters, setCommunityFilters] = useState(defaultCommunityFilters);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY' && nextSession) {
        setRecovering(true);
        setRecoveryUserId(nextSession.user.id);
        sessionStorage.setItem('anitier-recovery-user', nextSession.user.id);
        const url = new URL(window.location.href);
        url.searchParams.set('recovery', '1');
        window.history.replaceState(null, '', url);
      } else if (event === 'SIGNED_OUT') {
        setRecoveryUserId(null);
        sessionStorage.removeItem('anitier-recovery-user');
      }
      setAuthReady(true);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function handleHashChange() {
      const view = readViewFromHash();
      setNavigation((previous) => rememberView(previous, view));
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!authReady) return <p role="status">Checking your session…</p>;

  const recoverySession = session?.user.id === recoveryUserId ? session : null;

  async function finishRecovery(success) {
    if (recoverySession) {
      await supabase.auth.signOut({ scope: 'local' });
      setSession(null);
    }
    setRecoveryUserId(null);
    sessionStorage.removeItem('anitier-recovery-user');
    const url = new URL(window.location.href);
    url.searchParams.delete('recovery');
    url.hash = '';
    window.history.replaceState(null, '', url);
    setRecovering(false);
    if (success) setToast({ message: 'Password updated. Log in with your new password.' });
  }

  return (
    <>
      {recovering ? <Suspense fallback={<p role="status">Loading password reset…</p>}>
        <PasswordRecovery session={recoverySession} onSuccess={() => finishRecovery(true)} onCancel={() => finishRecovery(false)} />
      </Suspense> : !session ? <SignedOut
        navigation={navigation}
        communityFilters={communityFilters}
        setCommunityFilters={setCommunityFilters}
      /> : <Library
        key={session.user.id}
        user={session.user}
        navigation={navigation}
        communityFilters={communityFilters}
        setCommunityFilters={setCommunityFilters}
        setToast={setToast}
        onSessionEnded={() => setSession(null)}
      />}
      <div role="status">{toast && <p className="toast">{toast.message}</p>}</div>
    </>
  );
}

function SignedOut({ navigation, communityFilters, setCommunityFilters }) {
  const activeView = navigation.activeView === 'requests' || isCommunityView(navigation.activeView)
    ? navigation.activeView
    : navigation.communityView;
  const [authOpen, setAuthOpen] = useState(false);
  const authDialogRef = useRef(null);

  useEffect(() => {
    if (authOpen && !authDialogRef.current.open) {
      authDialogRef.current.showModal();
    }
  }, [authOpen]);

  return (
    <>
      <SiteHeader navigation={{ ...navigation, activeView }} signedIn={false}>
        <button
          type="button"
          className="primary-button"
          onClick={() => setAuthOpen(true)}
        >
          Log in
        </button>
      </SiteHeader>
      {isCommunityView(activeView) ? (
        <main className="site-main">
          <Community
            view={activeView}
            filters={communityFilters}
            setFilters={setCommunityFilters}
          />
        </main>
      ) : (
        <main className="site-main signed-out">
          <h1>Requests</h1>
          <p>Log in to request new titles.</p>
          <button className="primary-button" type="button" onClick={() => setAuthOpen(true)}>Log in</button>
        </main>
      )}
      <footer className="site-footer">© {currentYear} AniTier</footer>
      {authOpen && (
        <DismissibleDialog
          ref={authDialogRef}
          className="details-dialog auth-dialog"
          aria-labelledby="auth-title"
          onClose={() => setAuthOpen(false)}
        >
          <AuthForm />
          <DialogCloseButton onClose={() => authDialogRef.current.close()} />
        </DismissibleDialog>
      )}
    </>
  );
}

function Library({ user, navigation, communityFilters, setCommunityFilters, setToast, onSessionEnded }) {
  const { activeView } = navigation;
  const userId = user.id;
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [myList, setMyList] = useState(null);
  const [listError, setListError] = useState('');
  const [filters, setFilters] = useState(defaultFilters);
  const [planningFilters, setPlanningFilters] = useState(defaultFilters);
  const [rankingFilters, setRankingFilters] = useState({
    category: 'all',
    status: 'all',
  });
  const [rankingView, setRankingView] = useState('list');
  const [editingId, setEditingId] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [confirmationText, setConfirmationText] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');
  const [preparingImport, setPreparingImport] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmationError, setConfirmationError] = useState('');
  const { friends, error: friendsError, refresh: refreshFriends, incomingCount } = useFriends(setToast);
  const planningView = activeView === 'planning';
  const listFilters = planningView ? planningFilters : filters;
  const setListFilters = planningView ? setPlanningFilters : setFilters;

  const importInputRef = useRef(null);
  const detailsDialogRef = useRef(null);
  const editDialogRef = useRef(null);
  const confirmDialogRef = useRef(null);
  const addSearchDialogRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadEntries() {
      try {
        const entries = await readAccountList(userId, controller.signal);
        if (!controller.signal.aborted) setMyList(entries);
      } catch {
        if (!controller.signal.aborted) {
          setListError('Could not load your watchlist. Reload the page to try again.');
        }
      }
    }

    loadEntries();
    readProfile(userId, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setProfile(result);
      },
      () => {
        if (!controller.signal.aborted) setProfileError('Could not load your profile. Reload the page to try again.');
      },
    );
    return () => controller.abort();
  }, [userId]);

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

  async function handleAdd(result, rating, status, history) {
    setSavingAdd(true);
    try {
      const entry = await addAccountEntry(userId, result.id, rating, status, history);
      setMyList((entries) => [...entries, entry]);
      invalidateCommunityRanking();
    } finally {
      setSavingAdd(false);
    }
  }

  function openAddSearch() {
    addSearchDialogRef.current?.showModal();
    searchInputRef.current?.focus();
  }

  function handleEdit(id) {
    if (preparingImport) return;
    setEditError('');
    setEditingId(id);
    detailsDialogRef.current?.close();
  }

  async function handleSave(id, rating, status, history) {
    if (savingEdit) return;
    setSavingEdit(true);
    setEditError('');

    try {
      const changes = await saveAccountEntry(userId, id, rating, status, history);
      invalidateCommunityRanking();
      setMyList((entries) =>
        entries.map((entry) =>
          entry.id === id ? { ...entry, ...changes } : entry,
        ),
      );
      setToast({ message: 'Changes saved.' });
      editDialogRef.current?.close();
    } catch {
      setEditError('Could not save your changes. Please try again.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleReorderTens(ids) {
    await saveAccountTenOrder(ids);

    const positions = new Map(ids.map((id, index) => [id, index + 1]));
    setMyList((entries) => entries.map((entry) => {
      const position = positions.get(entry.id);
      return entry.myRating === 10 && position !== undefined
        ? { ...entry, tiebreakerOrder: position }
        : entry;
    }));
  }

  async function handleConfirmAction() {
    if (!confirmation || confirming ||
      (confirmation.requiredText && confirmationText !== confirmation.requiredText)) return;
    setConfirming(true);
    setConfirmationError('');

    try {
      await confirmation.onConfirm(confirmationText);
      confirmDialogRef.current?.close();
    } catch {
      setConfirmationError('Could not save your changes. Please try again.');
    } finally {
      setConfirming(false);
    }
  }

  function openRemoveDialog(id) {
    if (preparingImport) return;
    const entry = myList.find((entry) => entry.id === id);
    if (!entry) return;

    setConfirmation({
      title: 'Remove from your list?',
      message: entry.title,
      confirmLabel: 'Remove',
      onConfirm: async () => {
        await removeAccountEntry(userId, id);
        invalidateCommunityRanking();
        setMyList((entries) => entries.filter((entry) => entry.id !== id));
        if (detailsId === id) detailsDialogRef.current?.close();
        setToast({ message: `Removed "${entry.title}" from your list.` });
      },
    });
  }

  async function handleImport(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    input.value = '';
    if (!file || preparingImport) return;

    setPreparingImport(true);

    try {
      const backup = parseWatchlistBackup(await file.text());
      const catalog = await readBackupCatalog();
      const { entries, skipped } = matchWatchlistBackup(backup, catalog);

      if (entries.length === 0) {
        setToast({ message: 'No titles in this backup could be matched to the catalog.' });
        return;
      }

      const skippedMessage = skipped.length
        ? ` Skipped titles (${skipped.length}): ${skipped.slice(0, 3).join(', ')}${skipped.length > 3 ? ', …' : ''}.`
        : '';
      const unratedFinished = backup.filter((entry) => entry.missingFinishedRating).length;
      const statusMessage = unratedFinished ? ' Finished titles without ratings will be imported as In progress.' : '';

      setConfirmation({
        title: 'Import watchlist backup?',
        message: `${entries.length} titles will be added or updated. Your other titles will be kept.${skippedMessage}${statusMessage}`,
        confirmLabel: 'Import',
        onConfirm: async () => {
          const imported = await importAccountEntries(entries);
          invalidateCommunityRanking();
          setMyList((previous) => mergeWatchlistBackup(previous, imported));
          setToast({ message: `Imported ${entries.length} titles.${skippedMessage}` });
        },
      });
    } catch (error) {
      setToast({ message: `Could not read the backup. ${error.message}` });
    } finally {
      setPreparingImport(false);
    }
  }

  function handleClearList() {
    setConfirmation({
      title: 'Clear your library?',
      message: 'This will remove every title from My List and Planning.',
      confirmLabel: 'Clear library',
      onConfirm: async () => {
        await clearAccountList(userId);
        invalidateCommunityRanking();
        setMyList([]);
        setToast({ message: 'Watchlist cleared.' });
      },
    });
  }

  const editingEntry = myList?.find((entry) => entry.id === editingId);
  const detailsEntry = myList?.find((entry) => entry.id === detailsId);

  const currentEntries = useMemo(() =>
    myList?.filter((entry) => (entry.myStatus === 'planning') === planningView) ?? [],
  [myList, planningView]);
  const watchlist = useMemo(
    () =>
      myList && (activeView === 'list' || planningView)
        ? getWatchlistView(currentEntries, listFilters, currentYear)
        : null,
    [activeView, myList, planningView, currentEntries, listFilters],
  );

  function openSignOutDialog() {
    setConfirmation({
      title: 'Sign out?',
      message: 'You can sign in again to access your library.',
      confirmLabel: 'Sign out',
      primary: true,
      onConfirm: async () => {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
        onSessionEnded();
        setToast({ message: 'Signed out.' });
      },
    });
  }

  function openDeleteAccountDialog() {
    setConfirmation({
      title: 'Delete your account?',
      message: 'Your profile, avatar, library, ratings, requests and friendships will be permanently deleted.',
      confirmLabel: 'Delete account',
      requiredText: 'DELETE',
      onConfirm: async (text) => {
        await deleteOwnAccount(userId, text);
        invalidateCommunityRanking();
        await supabase.auth.signOut({ scope: 'local' });
        onSessionEnded();
        setToast({ message: 'Account deleted.' });
      },
    });
  }

  return (
    <>
      <SiteHeader navigation={navigation} signedIn incomingCount={incomingCount}>
        <a href="#profile" className="account-profile" aria-label={incomingCount ? `My profile, ${incomingCount} pending friend requests` : 'My profile'} aria-current={isProfileView(activeView) ? 'location' : undefined}>
          <Avatar profile={profile} />
          <NotificationCount count={incomingCount} />
          <span className="account-name" title={profile?.username}>{profile?.username ?? 'Profile'}</span>
        </a>
      </SiteHeader>
      <main className="site-main">
        {['list', 'ranking', 'planning'].includes(activeView) && (
          <>
            {listError && <p role="alert">{listError}</p>}
            {myList === null && !listError && <p role="status">Loading your list…</p>}
          </>
        )}
        {isCommunityView(activeView) && (
          <Community
            view={activeView}
            filters={communityFilters}
            setFilters={setCommunityFilters}
            myList={myList}
          />
        )}
        {watchlist && (
          <section className="watchlist">
            <h1>{planningView ? 'Planning' : 'My List'}</h1>
            <div className="watchlist-toolbar">
              <WatchListControls
                filters={listFilters}
                setFilters={setListFilters}
                years={watchlist.years}
                onReset={() => setListFilters(defaultFilters)}
                planning={planningView}
              />
              <div className="watchlist-actions">
                {!planningView && <><button
                  type="button"
                  disabled={preparingImport}
                  onClick={() => importInputRef.current?.click()}
                >
                  {preparingImport ? 'Reading backup…' : 'Import'}
                </button>
                <button type="button" onClick={() => downloadWatchlist(myList)}>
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
                  disabled={myList.length === 0 || preparingImport}
                  onClick={handleClearList}
                >
                  Clear library
                </button></>}
                <button
                  type="button"
                  className="primary-button"
                  disabled={preparingImport}
                  onClick={openAddSearch}
                >
                  {planningView ? '+ Add to planning' : '+ Add to my list'}
                </button>
              </div>
            </div>
            {currentEntries.length === 0 ? (
              <p className="empty-state">{planningView ? 'No planned titles yet.' : 'Your list is empty.'}</p>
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
          </section>
        )}
        {myList && activeView === 'ranking' && (
          <Suspense fallback={<p role="status">Loading ranking…</p>}>
            <Ranking
              entries={myList}
              onReorderTens={handleReorderTens}
              onDetails={setDetailsId}
              rankingFilters={rankingFilters}
              setRankingFilters={setRankingFilters}
              view={rankingView}
              setView={setRankingView}
            />
          </Suspense>
        )}
        {activeView === 'requests' && (
          <Suspense fallback={<p role="status">Loading requests…</p>}>
            <CatalogRequests />
          </Suspense>
        )}
        {activeView === 'friends' && (
          <Suspense fallback={<p role="status">Loading friends…</p>}>
            <Friends friends={friends} friendsError={friendsError} onRefresh={refreshFriends} />
          </Suspense>
        )}
        {isProfileView(activeView) && activeView !== 'friends' && (
          <Suspense fallback={<p role="status">Loading profile…</p>}><ProfilePage key={activeView}
            user={user} profile={profile} entries={myList} friends={friends} incomingCount={incomingCount}
            profileError={profileError}
            onProfileChange={setProfile}
            onToast={setToast}
            onSignOut={openSignOutDialog}
            onDeleteAccount={openDeleteAccountDialog}
            targetId={activeView.startsWith('member/') ? activeView.slice(7) : null} /></Suspense>
        )}
      </main>
      <footer className="site-footer">© {currentYear} AniTier</footer>
      <DismissibleDialog
        ref={addSearchDialogRef}
        dismissible={!savingAdd}
        className="details-dialog search-dialog"
        aria-labelledby="add-search-title"
      >
        <h2 id="add-search-title">{planningView ? 'Add to planning' : 'Add to my list'}</h2>
        {myList && (
          <SearchPanel
            dialogRef={addSearchDialogRef}
            inputRef={searchInputRef}
            savedEntries={myList}
            onAdd={handleAdd}
            saving={savingAdd}
            initialStatus={planningView ? 'planning' : 'in_progress'}
          />
        )}
        <DialogCloseButton
          disabled={savingAdd}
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
        dismissible={!savingEdit}
        onClose={() => setEditingId(null)}
        className="details-dialog"
        aria-labelledby="entry-editor-title"
      >
        {editingEntry && (
          <EntryEditor
            key={editingEntry.id}
            entry={editingEntry}
            titleId="entry-editor-title"
            saving={savingEdit}
            error={editError}
            onCancel={() => editDialogRef.current?.close()}
            onSave={(rating, status, history) =>
              handleSave(editingEntry.id, rating, status, history)
            }
          />
        )}
      </DismissibleDialog>
      <DismissibleDialog
        ref={confirmDialogRef}
        dismissible={!confirming}
        onClose={() => {
          setConfirmation(null);
          setConfirmationError('');
          setConfirmationText('');
        }}
        className="details-dialog confirmation-dialog"
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-message"
      >
        {confirmation && (
          <>
            <h3 id="confirmation-title">{confirmation.title}</h3>
            <p id="confirmation-message">{confirmation.message}</p>
            {confirmation.requiredText && <label className="confirmation-input">
              Type {confirmation.requiredText} to confirm
              <input value={confirmationText} autoComplete="off" disabled={confirming}
                onChange={(event) => setConfirmationText(event.target.value)} />
            </label>}
            {confirmationError && <p role="alert">{confirmationError}</p>}
            <div className="dialog-actions">
              <button
                type="button"
                disabled={confirming}
                onClick={() => confirmDialogRef.current?.close()}
              >
                Cancel
              </button>
              <button
                type="button"
                className={confirmation.primary ? 'primary-button' : 'danger-button'}
                disabled={confirming || Boolean(confirmation.requiredText && confirmationText !== confirmation.requiredText)}
                onClick={handleConfirmAction}
              >
                {confirming ? 'Working…' : confirmation.confirmLabel}
              </button>
            </div>
          </>
        )}
      </DismissibleDialog>
    </>
  );
}

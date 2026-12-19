import { useEffect, useMemo, useState } from 'react';

import { searchAccountCatalog } from '../api/accountList.js';
import EntryEditor from './EntryEditor';
import SearchResult from './SearchResult';
import { categoryLabels } from '../lib/entryLabels';

export default function SearchPanel({
  dialogRef,
  inputRef,
  savedEntries,
  onAdd,
  saving,
  initialStatus,
}) {
  const [mediaType, setMediaType] = useState('anime');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedResult, setSelectedResult] = useState(null);
  const [addedTitle, setAddedTitle] = useState(null);
  const [addError, setAddError] = useState('');

  const savedIds = useMemo(
    () => new Set(savedEntries.map((entry) => entry.id)),
    [savedEntries],
  );
  const selection =
    selectedResult && !savedIds.has(selectedResult.id) ? selectedResult : null;
  const resultsVisible = dropdownOpen && results !== null;
  const resultCount = results?.length ?? 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function resetEditor() {
      setSelectedResult(null);
      setAddedTitle(null);
      setAddError('');
    }

    dialog.addEventListener('close', resetEditor);
    return () => dialog.removeEventListener('close', resetEditor);
  }, [dialogRef]);

  useEffect(() => {
    const text = query.trim();

    if (text === '') return;

    const controller = new AbortController();

    async function runSearch() {
      setSearchError('');

      try {
        const rows = await searchAccountCatalog(text, mediaType, controller.signal);
        if (!controller.signal.aborted) setResults(rows);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setSearchError(`Couldn't search. Please try again.`);
        setResults(null);
      }
    }

    const timer = setTimeout(runSearch, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, mediaType]);

  useEffect(() => {
    if (addedTitle && !saving && dialogRef.current?.open) inputRef.current?.focus();
  }, [addedTitle, saving, dialogRef, inputRef]);

  async function handleSave(rating, status, history) {
    if (!selection || saving) return;

    setAddError('');

    try {
      await onAdd(selection, rating, status, history);
    } catch {
      setAddError('Could not add this title. Please try again.');
      return;
    }
    setAddedTitle(selection.title);
    setSelectedResult(null);
    setQuery('');
    setResults(null);
    setSearchError('');
    setDropdownOpen(false);
  }

  return (
    <div className="search-panel">
      <div
        className="search-fields"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setDropdownOpen(false);
          }
        }}
      >
        <select
          name="mediaType"
          aria-label="Media type"
          value={mediaType}
          disabled={saving}
          onChange={(event) => {
            setMediaType(event.target.value);
            setResults(null);
            setSearchError('');
            setSelectedResult(null);
            setAddedTitle(null);
            setDropdownOpen(true);
          }}
        >
          {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <div className="search-input-wrap">
          <input
            ref={inputRef}
            name="Title"
            aria-label="Title"
            placeholder="Search by title..."
            type="text"
            autoComplete="off"
            value={query}
            disabled={saving}
            onFocus={() => setDropdownOpen(true)}
            onClick={() => setDropdownOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setResults(null);
              setSearchError('');
              setAddedTitle(null);
              setDropdownOpen(true);
            }}
          />
          {dropdownOpen && (results !== null || searchError) && (
            <div className="search-dropdown">
              {searchError ? (
                <p className="search-message form-error" role="alert">
                  {searchError}
                </p>
              ) : results.length === 0 ? (
                <p className="search-message">Nothing found.</p>
              ) : (
                <ul className="search-results">
                  {results.map((result) => {
                    const alreadySaved = savedIds.has(result.id);

                    return (
                      <li
                        key={result.id}
                        onPointerDown={
                          alreadySaved
                            ? (event) => event.preventDefault()
                            : undefined
                        }
                      >
                        <SearchResult
                          result={result}
                          alreadySaved={alreadySaved}
                          onSelect={() => {
                            setSelectedResult(result);
                            setAddError('');
                            setDropdownOpen(false);
                          }}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
      <p className="sr-only" role="status">
        {resultsVisible &&
          `${resultCount} ${resultCount === 1 ? 'result' : 'results'} found.`}
      </p>
      <div role="status">
        {addedTitle !== null && (
          <p className="search-placeholder">
            Added “{addedTitle}” to your list.
          </p>
        )}
      </div>
      {selection ? (
        <EntryEditor
          key={selection.id}
          entry={selection}
          isAdding
          initialStatus={initialStatus}
          saving={saving}
          error={addError}
          onSave={handleSave}
        />
      ) : (
        addedTitle === null && (
          <p className="search-placeholder">
            Search and select a title to add it to your list.
          </p>
        )
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { searchAniList } from '../api/anilist';
import SearchResult from './SearchResult';

export default function SearchPanel({ onAdd, mediaType, setMediaType }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searchError, setSearchError] = useState('');
  useEffect(() => {
    const text = query.trim();

    if (text === '') return;

    const controller = new AbortController();

    async function runSearch() {
      setSearchError('');

      try {
        const rows = await searchAniList(text, mediaType, controller.signal);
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

  return (
    <section>
      <h2>Search Panel</h2>
      <div>
        <input
          name="Title"
          aria-label="Title"
          placeholder="Search by title..."
          type="text"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setResults(null);
            setSearchError('');
          }}
        />
        <select
          name="mediaType"
          aria-label="Media type"
          value={mediaType}
          onChange={(event) => {
            setMediaType(event.target.value);
            setResults(null);
            setSearchError('');
          }}
        >
          <option value="ANIME">Anime</option>
          <option value="MANGA">Manga</option>
        </select>
      </div>
      {searchError && <p role="alert">{searchError}</p>}

      {results !== null ? (
        results.length === 0 ? (
          <p>Nothing found</p>
        ) : (
          <ul>
            {results.map((anime) => (
              <li key={anime.id}>
                <SearchResult anime={anime} />
                <button type="button" onClick={() => onAdd(anime)}>
                  Add
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}

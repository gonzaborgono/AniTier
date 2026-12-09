import { useState } from 'react';
import { searchAniList } from '../api/anilist';
import SearchResult from './SearchResult';

export default function SearchPanel({ onAdd }) {
  const [query, setQuery] = useState('');
  const [mediaType, setMediaType] = useState('ANIME');
  const [results, setResults] = useState(null);
  const [searchError, setSearchError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setSearchError('');

    const text = query.trim();

    if (text === '') {
      setResults(null);
    } else {
      try {
        const rows = await searchAniList(text, mediaType);
        setResults(rows);
      } catch (error) {
        console.error(error);
        setSearchError(`Couldn't search. Please try again.`);
        setResults(null);
      }
    }
  }

  return (
    <section>
      <h2>Search Panel</h2>
      <form onSubmit={handleSubmit}>
        <input
          name="Title"
          aria-label="Title"
          placeholder="Search by title..."
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          name="mediaType"
          aria-label="Media type"
          value={mediaType}
          onChange={(event) => setMediaType(event.target.value)}
        >
          <option value="ANIME">Anime</option>
          <option value="MANGA">Manga</option>
        </select>
        <button type="submit">Search</button>
      </form>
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

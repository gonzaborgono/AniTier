export default function SearchResult({ result, alreadySaved, onSelect }) {
  return (
    <button
      type="button"
      className="search-result"
      disabled={alreadySaved}
      onClick={onSelect}
    >
      {result.image ? (
        <img className="search-result-cover" src={result.image} alt="" />
      ) : (
        <span
          className="search-result-cover cover-missing"
          aria-hidden="true"
        />
      )}
      <span className="search-result-text">
        <strong>{result.title}</strong>
        <span>{result.year ?? 'Year unknown'}</span>
      </span>
      {alreadySaved && (
        <span className="search-result-saved">In your list</span>
      )}
    </button>
  );
}

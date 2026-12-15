export default function SearchResult({ result, onSelect }) {
  return (
    <button type="button" className="search-result" onClick={onSelect}>
      {result.image ? <img src={result.image} alt="" /> : <span>No cover</span>}
      <span className="search-result-text">
        <strong>{result.title}</strong>
        <span>{result.year ?? 'Year unknown'}</span>
      </span>
    </button>
  );
}

export default function SearchResult({ anime }) {
  return (
    <div className="search-result">
      {anime.image ? <img src={anime.image} alt="" /> : <span>No cover</span>}
      <div>
        <h3>{anime.title}</h3>
        <p>({anime.year ?? 'Year unknown'})</p>
      </div>
    </div>
  );
}

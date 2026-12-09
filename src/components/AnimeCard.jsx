export default function AnimeCard({ anime, onEdit, onRemove, onDetails }) {
  return (
    <article className="card">
      <img src={anime.image} />
      <h3>{anime.title}</h3>
      <p>Year: {anime.year}</p>
      <p>{anime.myRating ?? 'Unrated'}</p>
      <p>{anime.myStatus}</p>
      <p>{anime.category}</p>
      <button type="button" onClick={() => onEdit(anime.id)}>
        Edit
      </button>
      <button type="button" onClick={() => onRemove(anime.id)}>
        Remove
      </button>
      <button type="button" onClick={() => onDetails(anime.id)}>
        Details
      </button>
    </article>
  );
}

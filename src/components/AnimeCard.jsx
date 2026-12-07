export default function AnimeCard({ anime }) {
  return (
    <article className="card">
      <h3>{anime.title}</h3>
      <p>Year: {anime.year}</p>
    </article>
  );
}

export default function Home({ entries }) {
  const ratings = entries
    .map((entry) => entry.myRating)
    .filter((rating) => Number.isFinite(rating) && rating >= 1 && rating <= 10);

  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  const averageRating = ratings.length === 0 ? null : total / ratings.length;

  return (
    <section>
      <h2>Home</h2>
      <p>Total: {entries.length}</p>
      <p>
        Anime: {entries.filter((entry) => entry.category === 'anime').length}
      </p>
      <p>
        Manga: {entries.filter((entry) => entry.category === 'manga').length}
      </p>

      <p>Average rating: {averageRating?.toFixed(2) ?? 'No ratings yet'}</p>
      <p>
        Finished:{' '}
        {entries.filter((entry) => entry.myStatus === 'finished').length}
      </p>
      <p>
        In progress:{' '}
        {entries.filter((entry) => entry.myStatus === 'in_progress').length}
      </p>
    </section>
  );
}

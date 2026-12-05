import { useState } from 'react';

const catalogue = [
  { id: 101, title: 'Cowboy Bebop', year: 1998 },
  { id: 102, title: 'Monster', year: 2004 },
  { id: 103, title: 'Mob Psycho 100', year: 2016 },
];

function AnimeCard({ anime }) {
  return (
    <article className="card">
      <h3>{anime.title}</h3>
      <p>Year: {anime.year}</p>
    </article>
  );
}

export default function App() {
  const [myList, setMyList] = useState([]);
  const title = 'AniTier';

  function handleAdd(anime) {
    setMyList((previousList) => {
      if (previousList.some((item) => item.id === anime.id)) {
        return previousList;
      } else {
        return [...previousList, anime];
      }
    });
  }

  function handleRemove(id) {
    setMyList((previousList) => previousList.filter((item) => item.id !== id));
  }

  return (
    <main>
      <h1>{title}</h1>
      <p>My Anime Catalogue</p>
      <section>
        <h2>Catalogue</h2>
        <ul>
          {catalogue.map((elem) => (
            <li key={elem.id}>
              <AnimeCard anime={elem} />
              <button type="button" onClick={() => handleAdd(elem)}>
                Add
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>My list</h2>
        {myList.length === 0 ? (
          <p>The list is empty</p>
        ) : (
          <ul>
            {myList.map((elem) => (
              <li key={elem.id}>
                <AnimeCard anime={elem} />
                <button type="button" onClick={() => handleRemove(elem.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

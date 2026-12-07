import { useState } from 'react';
import AnimeCard from './components/AnimeCard';
import SearchPanel from './components/SearchPanel';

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
      <p>My Anime Catalog</p>
      <SearchPanel onAdd={handleAdd} />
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

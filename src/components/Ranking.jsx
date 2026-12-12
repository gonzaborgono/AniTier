import { rankEntries } from '../lib/listStats';
import EntryFilters from './EntryFilters';
import { useState } from 'react';
import TierList from './TierList';

export default function Ranking({ entries }) {
  const [rankingFilters, setRankingFilters] = useState({
    category: 'all',
    status: 'all',
  });
  const [view, setView] = useState('list');

  const rankedEntries = rankEntries(entries);

  const visibleEntries = rankedEntries.filter(
    (entry) =>
      (rankingFilters.status === 'all' ||
        entry.myStatus === rankingFilters.status) &&
      (rankingFilters.category === 'all' ||
        entry.category === rankingFilters.category),
  );

  return (
    <section>
      <h2>My Ranking</h2>
      <EntryFilters
        category={rankingFilters.category}
        status={rankingFilters.status}
        onChange={(changes) => {
          setRankingFilters((previous) => ({ ...previous, ...changes }));
        }}
      />
      <button type="button" onClick={() => setView('list')}>
        List
      </button>
      <button type="button" onClick={() => setView('tier-list')}>
        Tier List
      </button>

      {rankedEntries.length === 0 ? (
        <p>No rated titles yet.</p>
      ) : visibleEntries.length === 0 ? (
        <p>No titles match these filters.</p>
      ) : view === 'list' ? (
        <ol>
          {visibleEntries.map((entry) => (
            <li key={entry.id}>
              <p>{entry.title}</p>
              <p>{entry.myRating}</p>
            </li>
          ))}
        </ol>
      ) : (
        <TierList entries={visibleEntries} />
      )}
    </section>
  );
}

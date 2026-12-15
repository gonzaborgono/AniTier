import { tiers, tierFor } from '../lib/listStats';

export default function TierList({ entries, onDetails }) {
  const rows = tiers.map((tier, index) => {
    const maxRating =
      index === 0 ? 10 : (tiers[index - 1].minRating - 0.01).toFixed(2);
    const entriesInTier = entries.filter(
      (entry) => tierFor(entry.myRating) === tier.label,
    );

    return { tier, maxRating, entriesInTier };
  });

  const first = rows.findIndex((row) => row.entriesInTier.length > 0);
  const last = rows.findLastIndex((row) => row.entriesInTier.length > 0);
  const visibleRows = first === -1 ? [] : rows.slice(first, last + 1);

  return (
    <section>
      {visibleRows.map(({ tier, maxRating, entriesInTier }) => {
        return (
          <div key={tier.label}>
            <h3>
              {tier.label} ({tier.minRating.toFixed(1)} - {maxRating})
            </h3>
            <ul>
              {entriesInTier.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    aria-label={`View details for ${entry.title}`}
                    onClick={() => onDetails(entry.id)}
                  >
                    {entry.image ? (
                      <img src={entry.image} alt="" />
                    ) : (
                      entry.title
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

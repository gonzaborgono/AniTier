import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { tiers, tierFor } from '../lib/listStats';

export default function TierList({ entries, onDetails }) {
  const [preview, setPreview] = useState(null);
  const tooltipRef = useRef(null);
  const hasPreview = preview !== null;
  const visibleRows = useMemo(() => {
    const groups = new Map(tiers.map((tier) => [tier.label, []]));
    for (const entry of entries) {
      groups.get(tierFor(entry.rating)).push(entry);
    }

    const rows = tiers.map((tier, index) => ({
      tier,
      maxRating:
        index === 0 ? 10 : (tiers[index - 1].minRating - 0.01).toFixed(2),
      entriesInTier: groups.get(tier.label),
    }));
    const first = rows.findIndex((row) => row.entriesInTier.length > 0);
    const last = rows.findLastIndex((row) => row.entriesInTier.length > 0);
    return first === -1 ? [] : rows.slice(first, last + 1);
  }, [entries]);

  useEffect(() => {
    if (!hasPreview) return;

    function hidePreview() {
      setPreview(null);
    }

    window.addEventListener('scroll', hidePreview, true);
    window.addEventListener('resize', hidePreview);
    return () => {
      window.removeEventListener('scroll', hidePreview, true);
      window.removeEventListener('resize', hidePreview);
    };
  }, [hasPreview]);

  useLayoutEffect(() => {
    if (!preview) return;

    const tooltip = tooltipRef.current;
    const tooltipWidth = tooltip.offsetWidth;
    const left = Math.max(
      8,
      Math.min(
        preview.center - tooltipWidth / 2,
        window.innerWidth - tooltipWidth - 8,
      ),
    );
    tooltip.style.left = `${left}px`;
  }, [preview]);

  function showPreview(event, entry) {
    const { left, width, top, bottom } =
      event.currentTarget.getBoundingClientRect();
    const above = top >= 48;
    setPreview({
      title: entry.title,
      rating: entry.rating.toFixed(2),
      voteCount: entry.voteCount,
      center: left + width / 2,
      top: above ? top - 6 : bottom + 6,
      above,
    });
  }

  return (
    <section className="tier-list" aria-label="Tier List">
      {visibleRows.map(({ tier, maxRating, entriesInTier }) => {
        return (
          <div className="tier-row" key={tier.label}>
            <h2 className={`tier-label tier-${tier.label.toLowerCase()}`}>
              <span className="tier-name">{tier.label}</span>
              <span className="tier-range">
                {tier.minRating.toFixed(1)} – {maxRating}
              </span>
            </h2>
            <ul className="tier-items">
              {entriesInTier.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className="tier-item"
                    aria-label={`View details for ${entry.title}, rated ${entry.rating.toFixed(2)} out of 10${entry.voteCount === undefined ? '' : `, ${entry.voteCount} votes`}`}
                    onMouseEnter={(event) => showPreview(event, entry)}
                    onMouseLeave={(event) => {
                      if (!event.currentTarget.matches(':focus-visible'))
                        setPreview(null);
                    }}
                    onFocus={(event) => showPreview(event, entry)}
                    onBlur={() => setPreview(null)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setPreview(null);
                    }}
                    onClick={() => {
                      setPreview(null);
                      onDetails(entry.id);
                    }}
                  >
                    {entry.image ? (
                      <img
                        src={entry.image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="tier-item-title">{entry.title}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {preview && (
        <div
          ref={tooltipRef}
          className={`tier-tooltip${preview.above ? ' tier-tooltip-above' : ''}`}
          style={{ top: preview.top }}
          aria-hidden="true"
        >
          <span className="tier-tooltip-title">{preview.title}</span>
          <span>—</span>
          <strong>{preview.rating}</strong>
          {preview.voteCount !== undefined && (
            <span>({preview.voteCount} votes)</span>
          )}
        </div>
      )}
    </section>
  );
}

'use client';
import s from './DomainBar.module.css';

/**
 * DomainBar — a thin horizontal bar. Each segment is { value, label, color } and
 * fills its share of the sum, or of `total` (e.g. 100 for one accuracy bar).
 */
export function DomainBar({ segments, total: totalProp, height = 6, showLegend = true }) {
  const total = (totalProp ?? segments.reduce((a, seg) => a + seg.value, 0)) || 1;
  return (
    <span className={s.wrap}>
      <span className={s.track} style={{ height }}>
        {segments.filter((seg) => seg.value > 0).map((seg) => (
          <span
            key={seg.label}
            className={s.fill}
            style={{ width: `${Math.min(100, (seg.value / total) * 100)}%`, background: seg.color }}
          />
        ))}
      </span>
      {showLegend && (
        <span className={s.legend}>
          {segments.map((seg) => (
            <span key={seg.label} className={s.key}>
              <span className={s.dot} style={{ background: seg.color }} />
              {seg.label}
              <span className={s.share}>{Math.round((seg.value / total) * 100)}%</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

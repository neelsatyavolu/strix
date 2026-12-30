'use client';
import s from './Ring.module.css';

/** Ring — a gold arc over a quiet track. It opens from empty when it first appears. `pct` 0–100. */
export function Ring({ pct, size, stroke, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = Math.min(100, Math.max(0, pct || 0)) / 100;
  const mid = size / 2;
  return (
    <span className={s.ring} style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={mid} cy={mid} r={r} strokeWidth={stroke} className={s.track} />
        {share > 0 && (
          <circle
            cx={mid} cy={mid} r={r} strokeWidth={stroke} className={s.arc}
            strokeDasharray={c} strokeDashoffset={c * (1 - share)}
            style={{ '--closed': c }} transform={`rotate(-90 ${mid} ${mid})`}
          />
        )}
      </svg>
      {children && <span className={s.center}>{children}</span>}
    </span>
  );
}

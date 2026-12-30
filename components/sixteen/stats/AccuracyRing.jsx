'use client';
import { Ring } from './Ring';
import s from './Ring.module.css';

/** AccuracyRing — one percentage as a ring with the figure in the middle. `value` 0–100. */
export function AccuracyRing({ value, size = 72, stroke = 7 }) {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return (
    <Ring pct={safe} size={size} stroke={stroke}>
      <span style={{ fontSize: Math.round(size * 0.27) }}>
        {safe}<span className={s.unit}>%</span>
      </span>
    </Ring>
  );
}

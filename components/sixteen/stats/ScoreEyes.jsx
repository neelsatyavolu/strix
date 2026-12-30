'use client';
import { Ring } from './Ring';
import { cx } from '../core/cx';
import s from './Ring.module.css';

const SECTIONS = [{ id: 'rw', label: 'Reading & Writing' }, { id: 'math', label: 'Math' }];
const MIN = 200;
const MAX = 800;

const share = (score) => (score == null ? 0 : ((score - MIN) / (MAX - MIN)) * 100);

/**
 * ScoreEyes — the SAT's two halves as two rings, Reading & Writing on the left
 * and Math on the right, each on the 200–800 scale. A missing score is a closed eye.
 * @param {{ rw?: number | null, math?: number | null, trend?: { rw?: number, math?: number }, size?: number }} props
 */
export function ScoreEyes({ rw = null, math = null, trend = {}, size = 124 }) {
  const scores = { rw, math };
  return (
    <div className={s.eyes}>
      {SECTIONS.map(({ id, label }) => {
        const delta = scores[id] != null ? trend?.[id] : null;
        return (
          <figure key={id} className={s.eye} style={{ width: size }}>
            <Ring pct={share(scores[id])} size={size} stroke={Math.round(size * 0.08)}>
              <span className={scores[id] == null ? s.none : undefined} style={{ fontSize: Math.round(size * 0.23) }}>
                {scores[id] ?? '–'}
              </span>
            </Ring>
            <figcaption className={s.eyeLabel}>
              {label}
              {!!delta && <span className={cx(delta > 0 ? s.up : s.down, 'tnum')}>{delta > 0 ? `+${delta}` : delta}</span>}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

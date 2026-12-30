'use client';
import { Reveal } from '@/components/sixteen/motion';
import { MISS_REASONS, missReason } from '@/lib/study/misses.mjs';
import s from './MissPicker.module.css';

/** MissPicker — one tap on why a question was missed, and what to do about it. */
export function MissPicker({ value, onPick, onGuide = null }) {
  const picked = missReason(value);
  return (
    <div className={s.wrap}>
      <p className={s.label} id="miss-label">Why did you miss it?</p>
      <div className={s.chips} role="group" aria-labelledby="miss-label">
        {MISS_REASONS.map((r) => (
          <button key={r.value} type="button" className={s.chip} aria-pressed={value === r.value} onClick={() => onPick(value === r.value ? null : r.value)}>
            {r.label}
          </button>
        ))}
      </div>
      <Reveal open={!!picked}>
        <p className={s.tip} role="status">
          {picked?.tip}
          {onGuide && <>{' '}<button type="button" className={s.link} onClick={onGuide}>Open the guide</button></>}
        </p>
      </Reveal>
    </div>
  );
}

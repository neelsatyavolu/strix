'use client';
import { useGlide } from '../motion';
import s from './SegmentedControl.module.css';
import { cx } from './cx';

/** SegmentedControl — pick one of a few. The highlight glides. options: [{ value, label, icon?, count? }] */
export function SegmentedControl({ options, value, onChange, size = 'md', fullWidth = false, label, className, style }) {
  const ref = useGlide();
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className={cx('glide', s.group, s[size], fullWidth && s.full, className)} style={style}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={opt.value === value}
          data-on={opt.value === value || undefined}
          onClick={() => onChange?.(opt.value)}
          className={s.seg}
        >
          {opt.icon}
          {opt.label}
          {opt.count != null && <span className={s.count}>{opt.count}</span>}
        </button>
      ))}
    </div>
  );
}

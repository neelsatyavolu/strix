'use client';
import React from 'react';
import { useGlide } from '../motion';
import s from './Tabs.module.css';
import { cx } from './cx';

/** Tabs — page-level tab bar; the underline glides. tabs: [{ value, label, count? }] */
export function Tabs({ tabs, value, onChange, className, style }) {
  const ref = useGlide();
  // On phones the row scrolls sideways: keep the chosen tab in view.
  React.useEffect(() => {
    const bar = ref.current;
    const on = bar?.querySelector('[data-on]');
    if (!on || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({ left: on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [value, ref]);
  return (
    <div ref={ref} role="tablist" className={cx('glide glide-line', s.bar, className)} style={style}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          data-on={t.value === value || undefined}
          onClick={() => onChange?.(t.value)}
          className={s.tab}
        >
          {t.label}
          {t.count != null && <span className={s.count}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

'use client';
import s from './Badge.module.css';
import { cx } from './cx';

/** Badge — a short word on a quiet chip. variant: neutral | success | error | rw | math | solid. */
export function Badge({ variant = 'neutral', icon = null, children, className, style, ...rest }) {
  return (
    <span className={cx(s.badge, s[variant], className)} style={style} {...rest}>
      {(variant === 'rw' || variant === 'math') && <span className={s.dot} />}
      {icon}
      {children}
    </span>
  );
}

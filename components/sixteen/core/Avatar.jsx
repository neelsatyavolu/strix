'use client';
import s from './Avatar.module.css';
import { cx } from './cx';

/** Avatar — round initials or photo. size: sm | md | lg. presence: online | idle | offline */
export function Avatar({ name = '', src, size = 'md', presence, className, style }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  return (
    <span className={cx(s.wrap, s[size], className)} style={style}>
      <span className={s.face}>
        {src
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt={name} className={s.photo} />
          : initials}
      </span>
      {presence && <span className={cx(s.presence, presence === 'online' && s.online)} />}
    </span>
  );
}

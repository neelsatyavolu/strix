'use client';
import s from './Kbd.module.css';

/** Kbd — keyboard shortcut hint. */
export function Kbd({ children }) {
  return <kbd className={s.kbd}>{children}</kbd>;
}

'use client';
import React from 'react';
import s from './Shell.module.css';
import { cx } from '../core/cx';

const PHONE = '(max-width: 720px)';
const watchPhone = (onChange) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const isPhone = () => window.matchMedia(PHONE).matches;

/**
 * AppShell — window frame: full-height sidebar on the left, then a column with
 * the unified toolbar (`titlebar`) over the main pane and optional right-hand
 * `tutorPane`. variant 'test' swaps the background to the test paper.
 *
 * On phones the sidebar is a slide-out menu: `navOpen` shows it over the page
 * and `onCloseNav` runs on Escape, a tap outside, or when the window widens.
 * The tutor pane covers the whole screen there, so the page behind it is inert.
 */
export function AppShell({
  titlebar,
  sidebar,
  tutorPane = null,
  children,
  variant = 'app',
  navOpen = false,
  onCloseNav,
  style,
}) {
  const shellRef = React.useRef(null);
  const paneRef = React.useRef(null);
  const phone = React.useSyncExternalStore(watchPhone, isPhone, () => false);
  const paneCovers = phone && !!tutorPane;
  React.useEffect(() => {
    if (!navOpen) return undefined;
    const opener = document.activeElement;
    const nav = shellRef.current?.querySelector('nav');
    (nav?.querySelector('[aria-current]') || nav?.querySelector('button'))?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onCloseNav(); };
    document.addEventListener('keydown', onKey);
    const stopWatching = watchPhone(() => { if (!isPhone()) onCloseNav(); });
    return () => {
      document.removeEventListener('keydown', onKey);
      stopWatching();
      opener?.focus?.();
    };
  }, [navOpen, onCloseNav]);

  React.useEffect(() => {
    if (!paneCovers) return undefined;
    const opener = document.activeElement;
    paneRef.current?.focus();
    return () => opener?.focus?.();
  }, [paneCovers]);

  return (
    <div ref={shellRef} className={cx(s.shell, variant === 'test' && s.test, navOpen && s.navOpen)} style={style}>
      {sidebar}
      {navOpen && <div className={s.navScrim} onClick={onCloseNav} />}
      <div className={s.column} inert={navOpen}>
        <div style={{ display: 'contents' }} inert={paneCovers}>{titlebar}</div>
        <div className={s.body}>
          <main className={s.main} inert={paneCovers}>{children}</main>
          {tutorPane && <aside ref={paneRef} tabIndex={-1} className={s.pane}>{tutorPane}</aside>}
        </div>
      </div>
    </div>
  );
}

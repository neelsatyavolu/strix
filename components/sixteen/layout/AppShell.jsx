'use client';
import React from 'react';
import { SPRING_MS, useLast, usePresence, useReflow } from '../motion';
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
  screenId,
  style,
}) {
  const shellRef = React.useRef(null);
  const mainRef = React.useRef(null);
  // Every screen starts at its top.
  React.useLayoutEffect(() => { mainRef.current?.scrollTo(0, 0); }, [screenId]);
  useReflow(mainRef, `${screenId}:${!!tutorPane}`);
  // The pane keeps its content while it slides shut.
  const paneShown = usePresence(!!tutorPane, SPRING_MS);
  const pane = useLast(tutorPane);
  const [paneIn, setPaneIn] = React.useState(!!tutorPane);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setPaneIn(!!tutorPane));
    return () => cancelAnimationFrame(frame);
  }, [tutorPane]);
  // The toolbar names the page once its own title has scrolled away.
  const [scrolled, setScrolled] = React.useState(false);
  const onScroll = (e) => setScrolled(e.currentTarget.scrollTop > 56);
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
    <div ref={shellRef} className={cx(s.shell, variant === 'test' && s.test, navOpen && s.navOpen)} data-scrolled={scrolled || undefined} style={style}>
      {sidebar}
      <div className={s.navScrim} onClick={onCloseNav} />
      <div className={s.column} inert={navOpen}>
        <div style={{ display: 'contents' }} inert={paneCovers}>{titlebar}</div>
        <div className={s.body}>
          <main ref={mainRef} className={s.main} inert={paneCovers} onScroll={onScroll}>{children}</main>
          {paneShown && (
            <aside ref={paneRef} tabIndex={-1} className={s.pane} data-in={paneIn || undefined} inert={!tutorPane}>
              <div className={s.paneInner}>{pane}</div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

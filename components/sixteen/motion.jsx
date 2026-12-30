'use client';
import React from 'react';

// Movement for the whole app (DESIGN.md, Motion). Everything here does nothing
// under Reduce Motion, and the plain render is always the end state, so a
// skipped animation never hides or misplaces anything.

/** --spring from motion.css, for the Web Animations API (it can't read custom properties). */
const LINEAR_SPRING =
  'linear(0, 0.0503, 0.1665, 0.3098, 0.4554, 0.5889, 0.7032, 0.796, 0.868, 0.9213, 0.9591, 0.9846, 1.0005, 1.0096, 1.014, 1.0152, 1.0145, 1.0127, 1.0105, 1.0083, 1.0063, 1.0046, 1.0031, 1.002, 1.0012, 1.0006, 1.0002, 1, 1)';
// Browsers without linear() would throw on it.
export const SPRING = typeof CSS !== 'undefined' && !CSS.supports('animation-timing-function', LINEAR_SPRING)
  ? 'cubic-bezier(0.2, 0.9, 0.25, 1)' : LINEAR_SPRING;
export const SPRING_MS = 420;
export const LEAVE_MS = 160;
const CASCADE_STEP_MS = 28;
const CASCADE_MAX = 12;

export function canAnimate() {
  return typeof Element !== 'undefined'
    && typeof Element.prototype.animate === 'function'
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** One highlight that travels: the `[data-on]` child's ::before starts where the last one's was. Use with the `glide` class. */
export function useGlide(selector = ':scope > [data-on]') {
  const ref = React.useRef(null);
  const last = React.useRef(null);
  // Every render: which child is on is only known from the DOM, and one query is cheap.
  React.useLayoutEffect(() => {
    const on = ref.current?.querySelector(selector) ?? null;
    const from = last.current;
    last.current = on;
    if (!on || !from || on === from || !from.isConnected || !canAnimate()) return;
    const a = from.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (!a.width || !b.width) return;
    on.animate(
      [
        { translate: `${a.left - b.left}px ${a.top - b.top}px`, width: `${a.width}px` },
        { translate: '0px 0px', width: `${b.width}px` },
      ],
      { duration: SPRING_MS, easing: SPRING, pseudoElement: '::before' },
    );
  });
  return ref;
}

/** Slides a list's children (each with a `data-key`) to their new places when rows are added, removed or re-sorted. */
export function useShuffle(order) {
  const ref = React.useRef(null);
  const tops = React.useRef(new Map());
  React.useLayoutEffect(() => {
    const children = [...(ref.current?.children ?? [])];
    const had = tops.current;
    tops.current = new Map(children.map((el) => [el.dataset.key ?? '', el.offsetTop]));
    if (!had.size || !canAnimate()) return;
    children.forEach((el) => {
      const was = had.get(el.dataset.key ?? '');
      if (was === undefined) {
        el.animate([{ opacity: 0, translate: '0 12px' }, { opacity: 1, offset: 0.5 }, { opacity: 1, translate: '0 0' }], { duration: SPRING_MS, easing: SPRING });
        return;
      }
      const shift = Math.max(-window.innerHeight, Math.min(window.innerHeight, was - el.offsetTop));
      if (shift) el.animate([{ translate: `0 ${shift}px` }, { translate: '0 0' }], { duration: SPRING_MS, easing: SPRING });
    });
  }, [order]);
  return ref;
}

/**
 * Glides the children of `[data-reflow]` grids inside `ref` when a width change
 * moves them to another row. Reads their places again whenever `key` changes.
 */
export function useReflow(ref, key) {
  React.useLayoutEffect(() => {
    if (!ref.current) return undefined;
    const place = (el) => {
      const first = el.parentElement.firstElementChild;
      return { x: el.offsetLeft - first.offsetLeft, y: el.offsetTop - first.offsetTop };
    };
    const places = new Map([...ref.current.querySelectorAll('[data-reflow] > :not(:first-child)')].map((el) => [el, place(el)]));
    const observer = new ResizeObserver(() => places.forEach((was, el) => {
      if (!el.isConnected) return;
      const now = place(el);
      places.set(el, now);
      if ((was.y > 0) === (now.y > 0) || !canAnimate()) return;
      el.animate([{ translate: `${was.x - now.x}px ${was.y - now.y}px` }, { translate: '0 0' }], { duration: SPRING_MS, easing: SPRING });
    }));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, key]);
}

/** Brings a container's children in one after another, once per `key`. */
export function useCascade(key) {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    if (!ref.current || !canAnimate()) return;
    [...ref.current.children].slice(0, CASCADE_MAX).forEach((el, i) => el.animate(
      [{ opacity: 0, translate: '0 10px' }, { opacity: 1, offset: 0.5 }, { opacity: 1, translate: '0 0' }],
      { duration: SPRING_MS, delay: i * CASCADE_STEP_MS, easing: SPRING, fill: 'backwards' },
    ));
  }, [key]);
  return ref;
}

/** A block whose children cascade in when it first appears. */
export function Cascade({ as: Tag = 'div', children, ...rest }) {
  const ref = useCascade(0);
  return <Tag ref={ref} {...rest}>{children}</Tag>;
}

const OFFSET = { right: '28px 0', left: '-28px 0', down: '0 20px', up: '0 -20px' };

/**
 * Content that arrives from where it is. Whenever `id` changes, the new content
 * slides in from `from` ('left' | 'right' | 'up' | 'down').
 */
export function Slide({ id, from = 'right', children, className, style }) {
  const ref = React.useRef(null);
  const last = React.useRef(id);
  React.useLayoutEffect(() => {
    if (last.current === id) return;
    last.current = id;
    if (!canAnimate()) return;
    ref.current?.animate(
      [{ opacity: 0, translate: OFFSET[from] }, { opacity: 1, offset: 0.4 }, { opacity: 1, translate: '0 0' }],
      { duration: SPRING_MS, easing: SPRING },
    );
  }, [id, from]);
  return <div ref={ref} className={className} style={style}>{children}</div>;
}

/** Tab content: slides in from the side the new tab is on. `index` is the tab's place in its row. */
export function TabSlide({ index, children, className }) {
  const [seen, setSeen] = React.useState({ index, from: 'right' });
  if (seen.index !== index) setSeen({ index, from: index > seen.index ? 'right' : 'left' });
  return <Slide id={index} from={seen.from} className={className}>{children}</Slide>;
}

/** True while `open`, and for `ms` after it closes, so an exit can play. */
export function usePresence(open, ms = LEAVE_MS) {
  const [held, setHeld] = React.useState(open);
  if (open && !held) setHeld(true);
  React.useEffect(() => {
    if (open || !held) return undefined;
    const t = setTimeout(() => setHeld(false), canAnimate() ? ms : 0);
    return () => clearTimeout(t);
  }, [open, held, ms]);
  return open || held;
}

/** The last non-null `value`, so a closing panel keeps its content while it leaves. */
export function useLast(value) {
  const [last, setLast] = React.useState(value);
  if (value != null && value !== last) setLast(value);
  return value ?? last;
}

/** Unfolds and folds its children. They stay mounted until the fold ends, and are out of reach while closed. */
export function Reveal({ open, children, className, id }) {
  const mounted = usePresence(open, SPRING_MS);
  const [settled, setSettled] = React.useState(open);
  // Opens a frame after mounting, so there is a closed state to unfold from.
  const [shown, setShown] = React.useState(open);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setShown(open);
      if (!open) setSettled(false);
    });
    const done = open ? setTimeout(() => setSettled(true), SPRING_MS + 40) : undefined;
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(done);
    };
  }, [open]);
  if (!mounted) return null;
  return (
    <div id={id} className="reveal" data-open={(shown && open) || undefined} data-settled={(settled && open) || undefined} inert={!open}>
      <div className={className}>{children}</div>
    </div>
  );
}

/** A figure that rolls up or down when it changes, in the direction it changed. */
export function Tick({ value, children, className }) {
  const ref = React.useRef(null);
  const last = React.useRef(value);
  React.useLayoutEffect(() => {
    const up = value > last.current;
    const changed = value !== last.current;
    last.current = value;
    if (!changed || !canAnimate()) return;
    ref.current?.animate(
      [{ opacity: 0, translate: `0 ${up ? 10 : -10}px` }, { opacity: 1, translate: '0 0' }],
      { duration: 320, easing: SPRING },
    );
  }, [value]);
  return <span ref={ref} className={className} style={{ display: 'inline-block', fontVariantNumeric: 'tabular-nums' }}>{children ?? value}</span>;
}

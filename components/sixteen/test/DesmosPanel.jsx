'use client';
import React from 'react';
import { Icon } from '../Icon';
import { IconButton } from '../core/IconButton';
import s from './dialogs.module.css';

// Desmos API key. The public demo key works for development; set
// NEXT_PUBLIC_DESMOS_API_KEY to your own (free for education) for production.
const DESMOS_KEY = process.env.NEXT_PUBLIC_DESMOS_API_KEY || 'dcb31709b452b1cf9dc26972add0fda6';

function loadDesmos() {
  if (window.Desmos) return Promise.resolve(window.Desmos);
  if (window.__desmosPromise) return window.__desmosPromise;
  window.__desmosPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://www.desmos.com/api/v1.11/calculator.js?apiKey=${DESMOS_KEY}`;
    script.async = true;
    script.onload = () => resolve(window.Desmos);
    script.onerror = () => reject(new Error('Desmos failed to load'));
    document.head.appendChild(script);
  });
  return window.__desmosPromise;
}

const CALC_MIN_W = 320;
const CALC_MIN_H = 280;

// onClose: close handler. readOnly: tutor mirror (no input, state pushed in via
// `state`). onStateChange(stateJson): student-side change callback. onGeometry:
// reports {pos,size} so the tutor mirror can match position/size.
export default function DesmosPanel({ onClose, leaving = false, readOnly = false, state = null, onStateChange, onGeometry, pos: posProp, size: sizeProp }) {
  const ref = React.useRef(null);
  const calcRef = React.useRef(null);
  const [failed, setFailed] = React.useState(false);
  const [sizeState, setSizeState] = React.useState(sizeProp || { w: 460, h: 360 });
  const [posState, setPosState] = React.useState(posProp || { x: 16, y: 76 });
  // The read-only tutor mirror follows the student's broadcast position until the
  // tutor drags the panel; after that the tutor controls position locally so they
  // can move it aside to see behind it while the student's work keeps streaming in.
  const [tutorMoved, setTutorMoved] = React.useState(false);
  const pos = readOnly && posProp && !tutorMoved ? posProp : posState;
  const size = readOnly && sizeProp ? sizeProp : sizeState;

  // Resize the embedded calculator when the mirrored size changes.
  React.useEffect(() => {
    if (readOnly && calcRef.current) calcRef.current.resize();
  }, [readOnly, sizeProp?.w, sizeProp?.h]);

  React.useEffect(() => {
    let alive = true;
    loadDesmos()
      .then((Desmos) => {
        if (!alive || !ref.current) return;
        const calc = Desmos.GraphingCalculator(ref.current, { keypad: !readOnly, expressions: true, settingsMenu: false });
        calcRef.current = calc;
        if (readOnly && state) { try { calc.setState(state, { allowUndo: false }); } catch { /* ignore */ } }
        if (!readOnly && onStateChange) {
          calc.observeEvent('change', () => { try { onStateChange(calc.getState()); } catch { /* ignore */ } });
          try { onStateChange(calc.getState()); } catch { /* ignore */ }
        }
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (calcRef.current) calcRef.current.destroy();
      calcRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply incoming state on the tutor side as it streams in.
  React.useEffect(() => {
    if (readOnly && calcRef.current && state) {
      try { calcRef.current.setState(state, { allowUndo: false }); } catch { /* ignore */ }
    }
  }, [readOnly, state]);

  const reportGeometry = () => { if (onGeometry) onGeometry({ pos, size }); };

  const onHeaderDown = (e) => {
    if (e.target.closest('button')) return; // let the close button work
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY, orig = pos;
    // Tutor mirror: hand position control to the tutor from the current spot so
    // dragging starts where the panel sits and stops following the broadcast.
    if (readOnly) { setPosState(orig); setTutorMoved(true); }
    const move = (ev) => setPosState({ x: orig.x + (ev.clientX - startX), y: orig.y + (ev.clientY - startY) });
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); reportGeometry(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  const onResizeDown = (e) => {
    if (readOnly) return;
    e.preventDefault();
    const startX = e.clientX, startY = e.clientY, orig = size;
    const move = (ev) => {
      setSizeState({ w: Math.max(CALC_MIN_W, orig.w + (ev.clientX - startX)), h: Math.max(CALC_MIN_H, orig.h + (ev.clientY - startY)) });
      if (calcRef.current) calcRef.current.resize();
    };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); reportGeometry(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  return (
    <div className={`pop ${s.calc}`} data-leaving={leaving || undefined} style={{ left: pos.x, top: pos.y, width: size.w, height: size.h }}>
      <div onMouseDown={onHeaderDown} className={s.calcHead}>
        <span>Desmos graphing calculator{readOnly ? ' (view only)' : ''}</span>
        {!readOnly && <IconButton size="sm" label="Close calculator" onClick={onClose}><Icon name="x" size={16} /></IconButton>}
      </div>
      {failed ? (
        <div className={s.calcFailed}>Calculator couldn’t load. Check your connection.</div>
      ) : (
        <div className={s.calcBody}>
          <div ref={ref} className={s.calcCanvas} />
          {readOnly && <div className={s.calcShield} />}
        </div>
      )}
      {!readOnly && (
        <div onMouseDown={onResizeDown} title="Drag to resize" className={s.calcResize}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M9 1 1 9M9 5.5 5.5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </div>
  );
}

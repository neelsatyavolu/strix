'use client';
import React from 'react';
import { Icon } from '../Icon';
import { Reveal, usePresence } from '../motion';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import c from './chrome.module.css';
import { useModal } from '../core/useModal';
import s from './dialogs.module.css';

// Small pieces shared by the Reading & Writing and Math question screens.

/** EliminatorToggle — the struck-through "ABC" button that turns on cross-out mode. */
export function EliminatorToggle({ on, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Cross out answers"
      aria-label="Cross out answers"
      aria-pressed={on}
      className={cx(c.elimToggle, on && c.elimToggleOn)}
    >
      ABC
    </button>
  );
}

/**
 * DrillFeedback — general-practice inline feedback under the answer.
 * `answer` is set once the student gives up; `onShowAnswer` offers that after a miss.
 */
export function DrillFeedback({ solved, triedAny, rationaleHtml, answer = null, onShowAnswer = null }) {
  const [state, setState] = React.useState('idle'); // 'idle' | 'loading' | 'failed'
  const done = solved || answer != null;
  const message = solved ? 'Correct.' : answer != null ? `Answer: ${answer}` : 'Not quite. Try again.';
  const show = async () => {
    setState('loading');
    setState((await onShowAnswer()) ? 'idle' : 'failed');
  };
  const kind = solved ? 'ok' : answer != null ? null : 'bad';
  return (
    <Reveal open={solved || triedAny} className={c.feedback}>
      <p role="status" className={cx(c.feedbackMsg, solved ? c.feedbackOk : answer == null && c.feedbackBad)}>
        {kind && <Icon name={kind === 'ok' ? 'circle-check' : 'circle-x'} size={18} />}
        {message}
      </p>
      {!done && onShowAnswer && (
        <button type="button" onClick={show} disabled={state === 'loading'} className={cx(c.linkBtn, c.showAnswer)}>
          {state === 'failed' ? 'Couldn’t load the answer. Try again' : 'Show answer'}
        </button>
      )}
      <Reveal open={!!(done && rationaleHtml)}>
        <div
          className={cx('cb-stem', c.rationale)}
          // Inline so it beats the global .cb-stem size/color regardless of CSS order.
          style={{ fontSize: 15, color: 'var(--text-body)' }}
          dangerouslySetInnerHTML={{ __html: rationaleHtml }}
        />
      </Reveal>
    </Reveal>
  );
}

/** DoneAlreadyButton — swaps the current question for a similar one. */
export function DoneAlreadyButton({ busy, onClick }) {
  return (
    <div className={c.doneAlready}>
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        title="Hide this question permanently and get a similar one"
        className={c.linkBtn}
      >
        {busy ? 'Finding another question…' : "I've done this already"}
      </button>
    </div>
  );
}

/** DirectionsModal — section directions opened from the Directions bar. */
export function DirectionsModal({ open, onClose, title = 'Section directions', closeLabel = 'Close directions', children }) {
  const shown = usePresence(open);
  const ref = useModal(open, onClose);
  if (!shown) return null;
  return (
    <div className={`scrim ${s.scrim}`} data-leaving={!open || undefined} onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="test-directions-title" className={cx('rise', s.dialog, s.dialogWide)} onClick={(e) => e.stopPropagation()}>
        <div className={s.dialogHead}>
          <h2 id="test-directions-title" className={s.dialogTitle}>{title}</h2>
          <IconButton label={closeLabel} data-autofocus onClick={onClose}><Icon name="x" size={17} /></IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

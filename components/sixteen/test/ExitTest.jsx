'use client';
import React from 'react';
import { usePresence } from '../motion';
import { Button } from '../core/Button';
import { useModal } from '../core/useModal';
import { ToolButton } from './TestHeader';
import s from './dialogs.module.css';

// ExitTest — header "Exit" control for the in-test surface. Targeted/general
// practice ('drill') and spaced-repetition review keep their progress so the
// session can be resumed later; full modules, sections and exams discard
// everything, so we warn before leaving.
export function ExitTest({ mode, onConfirm }) {
  const [open, setOpen] = React.useState(false);
  const shown = usePresence(open);
  const isDrill = mode === 'drill' || mode === 'review';

  return (
    <>
      <ToolButton label="Exit" icon="log-out" title="Exit session" onClick={() => setOpen(true)} />

      {shown && (
        <ConfirmExit
          leaving={!open}
          isDrill={isDrill}
          onCancel={() => setOpen(false)}
          onConfirm={() => { setOpen(false); onConfirm(); }}
        />
      )}
    </>
  );
}

function ConfirmExit({ leaving, isDrill, onCancel, onConfirm }) {
  const ref = useModal(!leaving, onCancel);

  return (
    <div onClick={onCancel} className={`scrim ${s.scrim}`} data-leaving={leaving || undefined}>
      <div
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-test-title"
        aria-describedby="exit-test-body"
        className={`rise ${s.dialog}`}
      >
        <h2 id="exit-test-title" className={s.dialogTitle}>
          {isDrill ? 'Exit practice?' : 'Exit without saving?'}
        </h2>
        <p id="exit-test-body" className={s.dialogText}>
          {isDrill ? (
            <>Your progress is saved. You can pick this session back up from your dashboard.</>
          ) : (
            <><strong className={s.danger}>None of this attempt will be saved</strong>, including questions you&rsquo;ve already answered. This can&rsquo;t be undone.</>
          )}
        </p>
        <div className={s.dialogActions}>
          <Button variant="secondary" onClick={onCancel} data-autofocus>{isDrill ? 'Keep practicing' : 'Keep going'}</Button>
          <Button variant={isDrill ? 'primary' : 'destructive'} onClick={onConfirm}>{isDrill ? 'Exit' : 'Exit without saving'}</Button>
        </div>
      </div>
    </div>
  );
}

export default ExitTest;

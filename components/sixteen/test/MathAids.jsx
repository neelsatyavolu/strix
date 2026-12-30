'use client';
import React from 'react';
import { Icon } from '../Icon';
import { Button } from '../core/Button';
import { IconButton } from '../core/IconButton';
import { cx } from '../core/cx';
import s from './dialogs.module.css';

// Math-only pieces: the grid-in answer box and the reference sheet popover.

/**
 * GridIn — student-produced response input. With `onCheck` (drills), a Check
 * button grades the typed answer; `result` and `locked` show how it went.
 */
export function GridIn({ value, onChange, onCheck = null, result = null, locked = false }) {
  const id = React.useId();
  const [state, setState] = React.useState('idle'); // 'idle' | 'checking' | 'failed'
  const canCheck = !locked && state !== 'checking' && value.trim() !== '';
  const check = async () => {
    if (!canCheck) return;
    setState('checking');
    setState((await onCheck(value.trim())) ? 'idle' : 'failed');
  };
  return (
    <div className={s.gridIn}>
      <label htmlFor={id} className={s.fieldLabel}>Enter your answer</label>
      <div className={s.gridInRow}>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onCheck ? (e) => { if (e.key === 'Enter') check(); } : undefined}
          readOnly={locked || state === 'checking'}
          inputMode="text"
          placeholder="e.g. 3/4 or 0.75"
          autoComplete="off"
          className={cx(s.answerBox, result === 'correct' && s.answerBoxKey, result === 'wrong' && s.answerBoxWrong)}
        />
        {onCheck && !locked && (
          <Button size="lg" disabled={!canCheck} loading={state === 'checking'} onClick={check}>Check</Button>
        )}
      </div>
      {state === 'failed' && <p role="alert" className={s.fieldHint}>Couldn’t check that. Try again.</p>}
      <p className={s.fieldHint}>
        Student-produced response. Fractions and decimals are both accepted.
      </p>
    </div>
  );
}

const FORMULAS = [
  ['Area of a circle', 'A = πr²'],
  ['Circumference', 'C = 2πr'],
  ['Pythagorean theorem', 'a² + b² = c²'],
  ['Slope-intercept form', 'y = mx + b'],
  ['Quadratic formula', 'x = (−b ± √(b² − 4ac)) / 2a'],
  ['Distance', 'd = √((x₂−x₁)² + (y₂−y₁)²)'],
];

/** FormulaSheet — the Math reference sheet, pinned top-right under the header. */
export function FormulaSheet({ onClose, leaving = false }) {
  return (
    <div className={`pop ${s.sheet}`} data-leaving={leaving || undefined} role="dialog" aria-labelledby="reference-sheet-title">
      <div className={s.dialogHead}>
        <span id="reference-sheet-title" className={s.dialogTitle}>Reference sheet</span>
        <IconButton label="Close reference sheet" onClick={onClose}><Icon name="x" size={17} /></IconButton>
      </div>
      <div className={s.sheetBody}>
        {FORMULAS.map(([name, formula]) => (
          <div key={name} className={s.sheetRow}>
            <span className={s.sheetName}>{name}</span>
            <span className={s.sheetFormula}>{formula}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

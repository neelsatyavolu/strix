'use client';
import React from 'react';
import { Icon } from '../Icon';
import { cx } from '../core/cx';
import s from './dialogs.module.css';

/** The "Check your work" page. Back and Submit are in the test footer. */
export function ModuleReview({
  title,
  items,
  onSelect,
}) {
  const answered = items.filter((it) => it.answered).length;
  const marked = items.filter((it) => it.marked).length;

  return (
    <div className={s.review}>
      <div className={s.reviewInner}>
        <p className={s.reviewKicker}>{title}</p>
        <h1 className={s.reviewTitle}>Check your work</h1>
        <p className={s.reviewSummary}>
          {answered} of {items.length} answered{marked ? ` · ${marked} marked for review` : ''}
        </p>

        <div className={s.reviewGrid}>
          {items.map((it) => {
            const done = it.answered;
            return (
              <button
                key={it.n}
                type="button"
                onClick={() => onSelect?.(it.n)}
                className={s.reviewItem}
                aria-label={`Question ${it.n}, ${done ? 'answered' : 'unanswered'}${it.marked ? ', marked for review' : ''}`}
              >
                <span className={cx(s.reviewNum, done ? s.reviewNumDone : s.reviewNumOpen)}>{it.n}</span>
                <span className={s.reviewMeta}>
                  <span className={s.reviewStatus}>{done ? 'Answered' : 'Unanswered'}</span>
                  <span className={s.reviewMark}>
                    {it.marked && <Icon name="flag" size={13} fill="currentColor" />}
                    {it.marked ? 'For review' : 'Not marked'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ModuleReview;

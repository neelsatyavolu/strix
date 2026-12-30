'use client';
import React from 'react';
import s from './chrome.module.css';

/**
 * QuestionNumberBadge — the question's number, with its controls (cross-out,
 * mark for review) on the same row, passed as `flag`.
 */
export function QuestionNumberBadge({
  n,
  flag = null,
  style: styleProp,
}) {
  return (
    <div className={s.badgeRow} style={styleProp}>
      <span className={s.badge}>{n}</span>
      <div className={s.badgeRule}>{flag}</div>
    </div>
  );
}

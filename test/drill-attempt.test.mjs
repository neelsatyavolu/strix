import test from 'node:test';
import assert from 'node:assert/strict';
import { recordDrillAttempt, revealDrillAnswer } from '../lib/practice/drillAttempt.mjs';

test('a right first try solves the question and counts as correct', () => {
  const r = recordDrillAttempt({ draft: '3/4' }, '3/4', true);
  assert.equal(r.solved, true);
  assert.equal(r.value, '3/4');
  assert.equal(r.firstCorrect, true);
});

test('a miss still counts after the retry is right', () => {
  const missed = recordDrillAttempt({}, '2', false);
  assert.equal(missed.solved, undefined);
  assert.deepEqual(missed.tried, ['2']);
  const solved = recordDrillAttempt(missed, '3', true);
  assert.equal(solved.firstValue, '2');
  assert.equal(solved.firstCorrect, false);
  assert.equal(solved.solved, true);
});

test('showing the answer unlocks the question but keeps the miss', () => {
  const shown = revealDrillAnswer(recordDrillAttempt({}, '2', false));
  assert.equal(shown.revealed, true);
  assert.equal(shown.firstCorrect, false);
  assert.equal(shown.value, '2');
  assert.equal(shown.solved, undefined);
});

test('nothing changes once a question is solved or shown, and it cannot be shown before a try', () => {
  const solved = recordDrillAttempt({}, '3', true);
  assert.equal(recordDrillAttempt(solved, '4', false), solved);
  const shown = revealDrillAnswer(recordDrillAttempt({}, '2', false));
  assert.equal(recordDrillAttempt(shown, '3', true), shown);
  const untouched = {};
  assert.equal(revealDrillAnswer(untouched), untouched);
});

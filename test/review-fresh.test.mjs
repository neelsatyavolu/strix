import test from 'node:test';
import assert from 'node:assert/strict';
import { pickFreshStubs } from '../lib/review/pick.mjs';
import { planReviews } from '../lib/review/plan.mjs';

const stub = (externalId, skill, difficulty) => ({ externalId, skill, difficulty });
const first = () => 0;
const free = () => 0; // no stub belongs to a practice test

test('review picks an unseen question on the same skill, closest in difficulty', () => {
  const stubs = [stub('a', 'INF', 'H'), stub('b', 'INF', 'M'), stub('c', 'CID', 'M'), stub('d', 'INF', 'M')];
  const [pick] = pickFreshStubs([{ skill: 'INF', difficulty: 'M' }], stubs, new Set(['b']), free, first);
  assert.equal(pick.externalId, 'd');
  const [harder] = pickFreshStubs([{ skill: 'INF', difficulty: 'E' }], stubs, new Set(['b', 'd']), free, first);
  assert.equal(harder.externalId, 'a');
});

test('two due items on one skill get different questions; none left gives null', () => {
  const stubs = [stub('a', 'INF', 'M'), stub(null, 'INF', 'M')];
  const due = [{ skill: 'INF', difficulty: 'M' }, { skill: 'INF', difficulty: 'M' }];
  const picks = pickFreshStubs(due, stubs, new Set(), free, first);
  assert.deepEqual(picks.map((p) => p?.externalId ?? null), ['a', null]);
});

const answered = (external_id, is_correct, review_of = null) => ({ external_id, is_correct, review_of });

test('a fresh question moves the item it stands in for, not itself', () => {
  const existing = new Map([['old', { box: 2 }]]);
  const right = planReviews([answered('new', true, 'old')], existing);
  assert.deepEqual(right.save.map((s) => [s.id, s.box, s.correct]), [['old', 3, true]]);
  const wrong = planReviews([answered('new', false, 'old')], existing);
  assert.deepEqual(wrong.save.map((s) => [s.id, s.box, s.correct]), [['old', 1, false]]);
});

test('a fresh question can graduate the item it stands in for', () => {
  const plan = planReviews([answered('new', true, 'old')], new Map([['old', { box: 5 }]]));
  assert.deepEqual(plan, { save: [], graduate: ['old'] });
});

test('ordinary practice still enrolls misses and ignores clean first passes', () => {
  const plan = planReviews([answered('x', false), answered('y', true)], new Map());
  assert.deepEqual(plan.save.map((s) => [s.id, s.box]), [['x', 1]]);
  assert.deepEqual(plan.graduate, []);
});

test('if the original item is gone, a missed fresh question is enrolled itself', () => {
  const plan = planReviews([answered('new', false, 'gone')], new Map());
  assert.deepEqual(plan.save.map((s) => s.id), ['new']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { fillSlots } from '../lib/practice/moduleSlots.mjs';

const slot = (over = {}) => ({ skill: 'H.A.', domain: 'H', difficulty: 'M', band: 4, type: 'mcq', ...over });
const cand = (id, over = {}) => ({ id, ...slot(), ...over });

test('fillSlots prefers an exact skill, difficulty, type and band match', () => {
  const picked = fillSlots([slot()], [
    cand('wrong-band', { band: 5 }),
    cand('wrong-type', { type: 'spr' }),
    cand('wrong-diff', { difficulty: 'H' }),
    cand('exact'),
    cand('wrong-skill', { skill: 'H.B.' }),
  ]);
  assert.deepEqual(picked.map((c) => c.id), ['exact']);
});

test('fillSlots never repeats a question and keeps slot order', () => {
  const slots = [slot({ band: 5 }), slot(), slot()];
  const picked = fillSlots(slots, [cand('a'), cand('b'), cand('c', { band: 5 })]);
  assert.equal(picked[0].id, 'c');
  assert.equal(new Set(picked.map((c) => c.id)).size, 3);
});

test('fillSlots uses every unseen question in the domain before a seen one', () => {
  const seen = new Set(['seen-exact']);
  const pool = [cand('seen-exact'), cand('unseen-far', { skill: 'H.B.', difficulty: 'E', band: 1, type: 'spr' })];
  assert.deepEqual(fillSlots([slot()], pool, { seen }).map((c) => c.id), ['unseen-far']);
  assert.deepEqual(
    fillSlots([slot(), slot()], pool, { seen }).map((c) => c.id).sort(),
    ['seen-exact', 'unseen-far'],
  );
});

test('fillSlots keeps the domain mix even when that means a repeat', () => {
  const seen = new Set(['same-domain']);
  const pool = [cand('same-domain'), cand('other-domain', { domain: 'P', skill: 'P.A.' })];
  assert.deepEqual(fillSlots([slot()], pool, { seen }).map((c) => c.id), ['same-domain']);
});

test('fillSlots leaves a gap as null when the pool runs out', () => {
  assert.deepEqual(fillSlots([slot(), slot()], [cand('only')]).filter(Boolean).length, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawRank } from '../lib/cb/drawRank.mjs';
import { isUsable, olderAnswers } from '../lib/cb/olderQuestions.ts';
import { pickFreshStubs } from '../lib/review/pick.mjs';

const older = JSON.parse(readFileSync(new URL('../lib/cb/older-questions.json', import.meta.url), 'utf8'));
const tests = { official: new Set(['off']), strix: new Set(['str']) };
const sharp = (id, difficulty = 'M') => ({ questionId: id, externalId: `x-${id}`, ibn: null, skill: 'H.A.', difficulty });
const old = (id, difficulty = 'M') => ({ questionId: id, externalId: null, ibn: `${id}-DC`, skill: 'H.A.', difficulty });

test('drills use older questions after free ones and before practice-test ones', () => {
  const order = [sharp('off'), sharp('str'), old('b'), sharp('a')]
    .sort((x, y) => drawRank(x, tests) - drawRank(y, tests)).map((s) => s.questionId);
  assert.deepEqual(order, ['a', 'b', 'str', 'off']);
  assert.ok(drawRank(old('b'), tests, new Set(['b-DC'])) > drawRank(sharp('str'), tests));
});

test('review can use an older question, once, when no newer one fits as well', () => {
  const due = [{ skill: 'H.A.', difficulty: 'M' }];
  const pick = (stubs, blocked = new Set()) =>
    pickFreshStubs(due, stubs, blocked, () => 0, () => 0)[0]?.questionId ?? null;
  assert.equal(pick([old('b'), sharp('a')]), 'a');
  assert.equal(pick([old('b'), sharp('a', 'H')]), 'b');
  assert.equal(pick([old('b')], new Set(['b-DC'])), null);
  const two = pickFreshStubs([...due, ...due], [old('b')], new Set(), () => 0, () => 0);
  assert.deepEqual(two.map((s) => s?.questionId ?? null), ['b', null]);
});

test('skipped questions are never served; newer ones always can be', () => {
  for (const ibn of older.skip) assert.equal(isUsable({ externalId: null, ibn }), false);
  assert.equal(isUsable({ externalId: 'x', ibn: null }), true);
  assert.equal(isUsable({ externalId: null, ibn: null }), false);
});

test('every filled-in key is a choice letter or a number a student can type', () => {
  const entries = Object.entries(older.answers);
  assert.ok(entries.length > 0);
  for (const [ibn, answers] of entries) {
    assert.ok(answers.length > 0, ibn);
    for (const a of answers) assert.match(a, /^([A-D]|-?(\d+(\.\d+)?|\.\d+|\d+\/\d+))$/, `${ibn}: ${a}`);
    assert.deepEqual(olderAnswers(ibn), answers);
  }
  assert.deepEqual(olderAnswers('unknown'), []);
  assert.deepEqual(olderAnswers(null), []);
});

test('swapping a question inside a practice test never brings in an older one', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  assert.match(read('../components/sixteen/session/SessionContext.jsx'), /drill: s\.mode === 'drill'/);
  assert.match(read('../app/api/questions/dismiss/route.ts'), /newerOnly: !drill/);
});

test('questions without an answer key are neither served nor read from the cache', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  assert.match(read('../lib/cb/client.ts'), /!q\.correct\.length\) return null/);
  assert.match(read('../lib/cb/questionCache.ts'), /!payload\.correct\?\.length\) return null/);
});

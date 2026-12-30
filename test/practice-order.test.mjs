import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEST_QUESTION_IDS } from '../lib/cb/testQuestionIds.ts';
import { drawRank, testTier } from '../lib/cb/drawRank.mjs';
import { pickFreshStubs } from '../lib/review/pick.mjs';

const stub = (id, difficulty = 'M') => ({ questionId: id, externalId: `x-${id}`, skill: 'INF', difficulty });
const tests = { official: new Set(['off', 'x-off2']), strix: new Set(['str']) };

test('drills use free questions, then Strix tests, then repeats, then official tests', () => {
  const seen = new Set(['x-old']);
  const order = ['off', 'old', 'str', 'free'].map((id) => stub(id))
    .sort((a, b) => drawRank(a, tests, seen) - drawRank(b, tests, seen))
    .map((s) => s.questionId);
  assert.deepEqual(order, ['free', 'str', 'old', 'off']);
});

test('a test question the student has already met counts as a repeat', () => {
  assert.equal(drawRank(stub('off'), tests, new Set(['x-off'])), drawRank(stub('old'), tests, new Set(['x-old'])));
});

test('test questions are recognised by either id', () => {
  assert.equal(testTier(stub('off2'), tests), 2);
  assert.equal(testTier(stub('str'), tests), 1);
  assert.equal(testTier(stub('free'), tests), 0);
});

test('review never takes official questions and prefers free ones at the same difficulty', () => {
  const pick = (stubs) => pickFreshStubs([{ skill: 'INF', difficulty: 'M' }], stubs, new Set(), (s) => testTier(s, tests), () => 0)[0];
  assert.equal(pick([stub('off'), stub('str'), stub('free')]).questionId, 'free');
  assert.equal(pick([stub('str'), stub('free', 'E')]).questionId, 'str');
  assert.equal(pick([stub('off')]), null);
});

const readJson = (name) => JSON.parse(readFileSync(new URL(`../lib/cb/${name}.json`, import.meta.url), 'utf8'));
const retired = readJson('strix-retired').map(String);

test('every question in the tests on offer is reserved, whichever id its entry uses', () => {
  for (const kind of ['official', 'strix']) {
    const refs = Object.entries(readJson(`${kind}-forms`))
      .filter(([num]) => kind === 'official' || !retired.includes(num)).map(([, sections]) => sections)
      .flatMap((sections) => Object.values(sections)).flatMap((modules) => Object.values(modules)).flat();
    const missed = refs.filter((ref) => !TEST_QUESTION_IDS[kind].has(typeof ref === 'string' ? ref : ref.externalId));
    assert.ok(refs.length > 800);
    assert.deepEqual(missed, []);
  }
});

test('questions from retired Strix tests are free to practice, and those tests still load', () => {
  const forms = readJson('strix-forms');
  assert.equal(retired.length, 6);
  for (const num of retired) {
    const ids = Object.values(forms[num]).flatMap((modules) => Object.values(modules)).flat();
    assert.equal(ids.length, 147);
    assert.deepEqual(ids.filter((id) => TEST_QUESTION_IDS.strix.has(id) || TEST_QUESTION_IDS.official.has(id)), []);
  }
});

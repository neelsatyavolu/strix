import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const route = readFileSync(new URL('../app/api/sessions/route.ts', import.meta.url), 'utf8');

test('missed questions reach Review from every practice mode, drills included', () => {
  assert.match(route, /await enrollReviews\(supabase, user\.id, questions,/);
  assert.doesNotMatch(route, /p\.mode !== "drill"/);
});

test('Review gives right-or-wrong feedback like a drill on both question screens', () => {
  for (const screen of ['QuestionMath', 'QuestionRW']) {
    const source = readFileSync(new URL(`../components/sixteen/screens/${screen}.jsx`, import.meta.url), 'utf8');
    assert.match(source, /isDrill = session\.mode === 'drill' \|\| session\.mode === 'review'/);
  }
});

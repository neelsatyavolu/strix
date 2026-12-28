import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(
  new URL('../components/sixteen/screens/ExamBreak.jsx', import.meta.url),
  'utf8',
);

test('ExamBreak labels the completed section without referencing undefined state', () => {
  assert.equal(source.includes('justDone'), false);
  assert.match(source, /previousSection/);
  assert.match(source, /exam\.results/);
});

test('a failed load between modules can be retried without losing finished work', () => {
  const session = fs.readFileSync(
    new URL('../components/sixteen/session/SessionContext.jsx', import.meta.url),
    'utf8',
  );
  assert.match(source, /await session\.startExamNextSection\(go\);\s*setStarting\(false\)/);
  assert.match(session, /s\.phase === 'm1' \|\| retryingM2/);
  for (const screen of ['QuestionRW', 'QuestionMath']) {
    const text = fs.readFileSync(new URL(`../components/sixteen/screens/${screen}.jsx`, import.meta.url), 'utf8');
    assert.match(text, /session\.canRetryModule2 \? \(\) => session\.finishModule\(go\)/);
  }
});

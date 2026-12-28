import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const readJson = (path) => JSON.parse(read(path));

const forms = readJson('../lib/cb/strix-forms.json');
const mirrors = readJson('../lib/cb/strix-mirrors.json');
const official = readJson('../lib/cb/official-forms.json');
const blueprints = readJson('../lib/cb/module-blueprints.json');

const SECTIONS = ['rw', 'math'];
const MODULE_KEYS = ['m1', 'easy', 'hard'];
const EXPECTED_COUNTS = { rw: 27, math: 22 };
const TESTS = Object.keys(forms);

const formIds = (form) =>
  SECTIONS.flatMap((section) =>
    MODULE_KEYS.flatMap((key) =>
      form[section][key].flatMap((ref) =>
        typeof ref === 'string' ? [ref] : [ref.questionId, ref.externalId].filter(Boolean))));

test('every Strix test is a complete full SAT', () => {
  assert.ok(TESTS.length >= 7);
  for (const num of TESTS) {
    for (const section of SECTIONS) {
      for (const key of MODULE_KEYS) {
        assert.equal(forms[num][section][key].length, EXPECTED_COUNTS[section], `test ${num} ${section} ${key}`);
      }
    }
  }
});

test('no question repeats within, across, or from official Bluebook tests', () => {
  const officialIds = new Set(Object.values(official).flatMap(formIds));
  const seen = new Map();
  for (const num of TESTS) {
    for (const id of formIds(forms[num])) {
      assert.match(id, /^[0-9a-f]{8}$/, `test ${num} has a non-bank id ${id}`);
      assert.equal(officialIds.has(id), false, `test ${num} reuses official question ${id}`);
      assert.equal(seen.has(id), false, `test ${num} reuses ${id} from test ${seen.get(id)}`);
      seen.set(id, num);
    }
  }
});

test('every Strix test mirrors an available Bluebook form and has an audit', () => {
  assert.deepEqual(Object.keys(mirrors), TESTS);
  for (const num of TESTS) {
    assert.ok(official[mirrors[num]], `test ${num} mirrors unknown Bluebook ${mirrors[num]}`);
    assert.match(read(`../docs/strix-test-${num}-audit.md`), new RegExp(`Bluebook ${mirrors[num]}`));
  }
});

test('blueprints cover every official form in published order', () => {
  const profiles = { mixed: 'm1', easy: 'easy', hard: 'hard' };
  for (const section of SECTIONS) {
    for (const [profile, key] of Object.entries(profiles)) {
      const templates = blueprints[section][profile];
      assert.equal(templates.length, Object.keys(official).length);
      for (const slots of templates) {
        assert.equal(slots.length, EXPECTED_COUNTS[section], `${section} ${key}`);
        for (const [skill, domain, difficulty, band, type] of slots) {
          assert.ok(skill && domain);
          assert.match(difficulty, /^[EMH]$/);
          assert.ok(band === null || (band >= 1 && band <= 7));
          assert.match(type, section === 'rw' ? /^mcq$/ : /^(mcq|spr)$/);
        }
      }
    }
  }
});

test('Strix tests are wired through the API, session and picker', () => {
  const picker = read('../components/sixteen/screens/practice/TestSourcePicker.jsx');
  assert.match(read('../app/api/questions/route.ts'), /getStrixModule/);
  assert.match(read('../components/sixteen/session/SessionContext.jsx'), /fetchStrixModule/);
  assert.match(picker, /STRIX_TEST_OPTIONS\.map/);
  assert.match(picker, /Like Bluebook/);
  assert.match(picker, /completedStrix/);
});

test('fixed test modules load completely or fail', () => {
  assert.match(read('../lib/cb/officialForms.ts'), /return getModuleQuestions\(/);
  assert.match(read('../lib/cb/strixForms.ts'), /return getModuleQuestions\(/);
});

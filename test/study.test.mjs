import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKILL_SHARE, rankSkills, difficultyFor } from '../lib/study/skills.mjs';
import { CHECK_QUESTIONS, checkSlots, interleave, pickSkills, questionCount, reviewCount } from '../lib/study/compose.mjs';
import { combineEstimates, estimateSection } from '../lib/study/estimate.mjs';
import { addDays, daysBetween, daysPracticed, practiceTestDays, practiceTestDue, reviewStretch, roadToTest, SAT_DATES, upcomingSatDates } from '../lib/study/pacing.mjs';
import { needsSetup, nextStudyDay, reminderIcs, suggestTarget, dayList } from '../lib/study/profile.mjs';
import { tallyMisses } from '../lib/study/misses.mjs';
import { guideFor } from '../lib/study/guides.mjs';
import { SKILLS } from '../lib/cb/skills.ts';
import { dueAt } from '../lib/review/schedule.ts';
import { planReviews } from '../lib/review/plan.mjs';

const DAY = 86_400_000;
const ans = (section, skill, results, at = '2027-01-01T00:00:00Z') => results.map((isCorrect) => ({ section, skill, isCorrect, at }));

test('skill shares match the real Bluebook modules', () => {
  const forms = JSON.parse(readFileSync(new URL('../lib/cb/module-blueprints.json', import.meta.url)));
  for (const section of ['rw', 'math']) {
    const all = Object.values(forms[section]).flat(2);
    for (const [skill, share] of Object.entries(SKILL_SHARE[section])) {
      const real = (all.filter((q) => q[0] === skill).length / all.length) * 100;
      assert.ok(Math.abs(real - share) < 0.06, `${skill}: ${share} vs ${real}`);
    }
  }
});

test('every skill has a complete guide', () => {
  for (const { code } of Object.values(SKILLS).flat()) {
    const g = guideFor(code);
    assert.ok(g?.asks && g.steps.length >= 3 && g.trap && g.example.q && g.example.a, code);
  }
});

test('a common half-known skill outranks a rare weak one', () => {
  const ranks = rankSkills([...ans('math', 'P.C.', [true, false, true, false, true, false]), ...ans('math', 'Q.F.', [false, false, false])]);
  const at = (s) => ranks.findIndex((r) => r.skill === s);
  assert.ok(at('P.C.') < at('Q.F.'));
  assert.equal(ranks.length, 28);
});

test('mastery starts from the known score and follows recent answers', () => {
  const of = (answers, scores) => rankSkills(answers, scores).find((r) => r.skill === 'WIC').mastery;
  assert.ok(of([], { rw: 750 }) > of([], { rw: 400 }));
  assert.ok(of(ans('rw', 'WIC', [true, true, true, false, false, false])) > of(ans('rw', 'WIC', [false, false, false, true, true, true])));
});

test('a session has the right size, both sections and no skill more than three times', () => {
  for (const minutes of [10, 20, 30, 45]) {
    for (const scores of [{}, { rw: 780, math: 320 }, { rw: 300, math: 790 }]) {
      const n = questionCount(minutes);
      const slots = pickSkills(rankSkills([], scores), n);
      assert.equal(slots.length, n);
      for (const s of ['rw', 'math']) assert.ok(slots.filter((x) => x.section === s).length >= Math.floor(n * 0.3), `${minutes} ${s}`);
      const counts = Object.groupBy(slots, (x) => x.skill);
      assert.ok(Object.values(counts).every((g) => g.length <= 3));
    }
  }
});

test('reviews count toward section balance and never fill the session', () => {
  assert.equal(reviewCount(20, 50), 4);
  assert.equal(reviewCount(20, 2), 2);
  const slots = pickSkills(rankSkills([], {}), 7, { have: { rw: 4, math: 0 } });
  assert.ok(slots.filter((s) => s.section === 'math').length >= 3);
});

test('strong students get hard questions, new ones easy', () => {
  assert.equal(difficultyFor(0.9), 'H');
  assert.equal(difficultyFor(0.3), 'E');
  assert.ok(checkSlots('math', 720).every((s) => s.difficulty !== 'E'));
  assert.ok(checkSlots('math', 380).every((s) => s.difficulty !== 'H' || s.skill));
  assert.equal(CHECK_QUESTIONS, 16);
});

test('interleave keeps every item and separates repeats', () => {
  const items = ['a', 'a', 'a', 'b', 'b', 'c'].map((skill, i) => ({ skill, i }));
  const out = interleave(items);
  assert.deepEqual(out.map((x) => x.i).sort(), [0, 1, 2, 3, 4, 5]);
  out.slice(1).forEach((x, i) => assert.notEqual(x.skill, out[i].skill));
  assert.equal(interleave([{ skill: 'a' }, { skill: 'a' }]).length, 2);
});

test('the rough score rises with correct answers and stays on the scale', () => {
  const items = (right) => checkSlots('math').map((s, i) => ({ ...s, isCorrect: i < right }));
  const mids = [0, 2, 4, 6, 8].map((n) => estimateSection(items(n)).mid);
  mids.slice(1).forEach((m, i) => assert.ok(m > mids[i], mids.join()));
  const top = estimateSection(items(8), 780);
  assert.ok(top.high <= 800 && estimateSection(items(0), 250).low >= 200);
  assert.ok(estimateSection(items(4), 700).mid > estimateSection(items(4), 400).mid);
  assert.equal(estimateSection([]), null);
  const both = combineEstimates({ mid: 500, low: 440, high: 560 }, { mid: 500, low: 440, high: 560 });
  assert.equal(both.mid, 1000);
  assert.ok(both.high - both.low < 240);
});

test('practice tests count back from the test and leave a week at the end', () => {
  const days = practiceTestDays('2027-01-04', '2027-03-06');
  assert.equal(days.at(-1), '2027-02-27');
  days.slice(1).forEach((d, i) => assert.equal(daysBetween(days[i], d), 14));
  assert.deepEqual(practiceTestDays('2027-03-04', '2027-03-06'), []);
  assert.deepEqual(practiceTestDays('2027-01-04', null), ['2027-01-11']);
  assert.equal(practiceTestDue('2027-02-27', '2027-03-06'), true);
  assert.equal(practiceTestDue('2027-02-27', '2027-03-06', '2027-02-26'), false);
});

test('a missed practice-test day is not lost near the test', () => {
  assert.ok(practiceTestDays('2027-02-28', '2027-03-06').length === 1);
  assert.deepEqual(practiceTestDays('2027-02-28', '2027-03-06', '2027-02-27'), []);
});

test('without a test date, the first practice test comes a week after starting', () => {
  assert.equal(practiceTestDue('2027-01-10', null, null, '2027-01-04'), false);
  assert.equal(practiceTestDue('2027-01-11', null, null, '2027-01-04'), true);
  assert.equal(practiceTestDue('2027-01-20', null, null, '2027-01-04'), true);
});

test('the week counts days practiced, never more than seven', () => {
  const days = Array.from({ length: 10 }, (_, i) => addDays('2027-01-10', -i));
  assert.equal(daysPracticed([...days, ...days], '2027-01-10'), 7);
  assert.equal(daysPracticed(['2027-01-10', '2027-01-10', '2027-01-03'], '2027-01-10'), 1);
});

test('the road is in order and ends on test day', () => {
  const road = roadToTest('2027-01-04', '2027-03-06');
  assert.equal(road.at(-1).id, 'sat');
  assert.deepEqual(road.map((r) => r.date), road.map((r) => r.date).toSorted());
  assert.deepEqual(roadToTest('2027-03-06', '2027-03-06'), []);
  assert.ok(upcomingSatDates('2027-03-06').every((d) => d.date > '2027-03-06'));
  assert.ok(SAT_DATES.every((d) => new Date(`${d.date}T12:00:00`).getDay() === 6));
  assert.equal(addDays('2027-03-13', 2), '2027-03-15'); // across the clock change
});

test('review gaps squeeze before a near test and spread for a far one', () => {
  const now = new Date('2027-01-01T12:00:00Z');
  const gap = (box, days) => (dueAt(box, now, days == null ? null : new Date(now.getTime() + days * DAY)).getTime() - now.getTime()) / DAY;
  assert.equal(gap(1, null), 0.5);
  assert.equal(gap(5, null), 16);
  assert.ok(gap(5, 14) < 14 && gap(5, 14) < 16);
  assert.ok(gap(5, 200) > 16);
  assert.ok(gap(4, 3) <= 3);
  assert.equal(reviewStretch(-3, 27.5), 1);
});

test('a guessed right answer goes into review without moving up', () => {
  const q = { external_id: 'x', is_correct: true, guessed: true };
  assert.equal(planReviews([q], new Map()).save[0].box, 2);
  assert.equal(planReviews([q], new Map([['x', { box: 4 }]])).save[0].box, 4);
  assert.deepEqual(planReviews([{ ...q, guessed: false }], new Map()).save, []);
});

test('setup is asked once, and only of students with nothing to plan from', () => {
  assert.equal(needsSetup({ role: 'student', target_score: null, test_date: null, defaults: {} }), true);
  assert.equal(needsSetup({ role: 'student', target_score: null, test_date: null, defaults: { study: { setupAt: 'x' } } }), false);
  assert.equal(needsSetup({ role: 'student', target_score: 1400, test_date: null, defaults: {} }), false);
  assert.equal(needsSetup({ role: 'tutor', target_score: null, test_date: null }), false);
  assert.equal(needsSetup(null), false);
});

test('plan wording and reminder', () => {
  assert.equal(dayList([4, 1, 2]), 'Mon, Tue and Thu');
  const monday = new Date(2027, 0, 4, 12);
  assert.equal(nextStudyDay([2], monday), 'tomorrow');
  assert.equal(nextStudyDay([1], monday), 'on Monday');
  assert.equal(suggestTarget(1580), 1600);
  const ics = reminderIcs({ days: [1, 3], time: 'evening', minutes: 20 }, '2027-03-06', monday);
  assert.match(ics, /DTSTART:20270104T190000/);
  assert.match(ics, /BYDAY=MO,WE;UNTIL=20270306T000000/);
  assert.deepEqual(tallyMisses(['misread', null, 'unknown', 'misread']).map((r) => [r.value, r.count]), [['misread', 2], ['unknown', 1]]);
});

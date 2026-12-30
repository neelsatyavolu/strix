// What each skill is worth on test day, how well the student knows it, and
// where the next question is likely to gain the most points.

/** Percent of a section's questions on each skill, counted from the real Bluebook
 * forms in lib/cb/module-blueprints.json (test/study.test.mjs keeps it in step). */
export const SKILL_SHARE = {
  rw: {
    'WIC': 16, 'COE': 14.5, 'FSS': 12.3, 'SYN': 12, 'TRA': 11.3, 'BOU': 10.8, 'TSP': 8.2, 'CID': 6.5, 'INF': 6.3, 'CTC': 2,
  },
  math: {
    'P.C.': 15.9, 'H.B.': 9.8, 'P.B.': 9.3, 'H.C.': 8.1, 'H.D.': 7.6, 'H.A.': 5.9, 'S.B.': 5.3, 'P.A.': 5.1, 'H.E.': 4.5, 'Q.C.': 4.2, 'S.A.': 4, 'Q.A.': 3.8, 'Q.B.': 3.6, 'S.C.': 3.4, 'Q.D.': 3.4, 'S.D.': 3.2, 'Q.E.': 1.9, 'Q.F.': 0.9,
  },
};

/** Questions scored per section on a full SAT. */
export const SECTION_QUESTIONS = { rw: 54, math: 44 };

/** @param {'rw' | 'math'} section @param {string} skill */
export const questionsPerTest = (section, skill) =>
  Math.max(1, Math.round(((SKILL_SHARE[section][skill] ?? 0) / 100) * SECTION_QUESTIONS[section]));

const RECENCY = 0.97; // same half-life as adaptive drills
const PRIOR_WEIGHT = 4; // a skill needs about this many answers to speak for itself
const DEFAULT_MASTERY = 0.55;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** Rough share of questions a student at this section score gets right. */
export const masteryFromScore = (score) =>
  (score == null ? DEFAULT_MASTERY : clamp((score - 200) / 600, 0.25, 0.93));

/**
 * @typedef {{ section: 'rw' | 'math', skill: string, isCorrect: boolean, at?: string | null }} Answer
 * @typedef {{ section: 'rw' | 'math', skill: string, done: number, correct: number, mastery: number, perTest: number, value: number, lastAt: string | null }} SkillRank
 */

/**
 * Every skill, most valuable first. Value is its share of the section times how
 * often the student still misses it, so a common half-known skill beats a rare
 * weak one.
 * @param {Answer[]} answers newest first
 * @param {{ rw?: number | null, math?: number | null }} [scores] section scores, for skills with few answers
 * @returns {SkillRank[]}
 */
export function rankSkills(answers, scores = {}) {
  const tally = new Map();
  for (const a of answers) {
    const key = `${a.section}:${a.skill}`;
    const t = tally.get(key) ?? { n: 0, right: 0, w: 0, wRight: 0, lastAt: a.at ?? null };
    const w = RECENCY ** t.n;
    tally.set(key, {
      n: t.n + 1,
      right: t.right + (a.isCorrect ? 1 : 0),
      w: t.w + w,
      wRight: t.wRight + (a.isCorrect ? w : 0),
      lastAt: t.lastAt,
    });
  }
  return ['rw', 'math'].flatMap((section) => Object.keys(SKILL_SHARE[section]).map((skill) => {
    const t = tally.get(`${section}:${skill}`) ?? { n: 0, right: 0, w: 0, wRight: 0, lastAt: null };
    const mastery = (t.wRight + PRIOR_WEIGHT * masteryFromScore(scores[section])) / (t.w + PRIOR_WEIGHT);
    return {
      section,
      skill,
      done: t.n,
      correct: t.right,
      mastery,
      perTest: questionsPerTest(section, skill),
      value: SKILL_SHARE[section][skill] * (1 - mastery),
      lastAt: t.lastAt,
    };
  })).sort((a, b) => b.value - a.value);
}

/** Difficulty of the nth question on a skill: hard enough to teach, easy enough to finish. */
export function difficultyFor(mastery, nth = 0) {
  const ladder = mastery < 0.5 ? ['E', 'E', 'M']
    : mastery < 0.7 ? ['E', 'M', 'M']
      : mastery < 0.85 ? ['M', 'H', 'M']
        : ['H', 'H', 'M'];
  return ladder[nth % ladder.length];
}

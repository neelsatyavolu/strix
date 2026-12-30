// Builds the mix for one study session: due reviews first in line, then new
// questions on the skills worth the most points, shuffled so that no two
// neighbours test the same thing.

import { difficultyFor } from './skills.mjs';

const SECONDS_PER_QUESTION = 105; // answering at test pace, plus reading the explanation
const REVIEW_SHARE = 0.4;
const MIN_SECTION_SHARE = 0.3;
const MAX_PER_SKILL = 3;
const REPEAT_VALUE = 0.55; // each further question on a skill is worth a bit less
const RECENT_VALUE = 0.7;
const RECENT_MS = 20 * 3_600_000;

export const SESSION_MINUTES = [10, 20, 30, 45];

export const questionCount = (minutes) => Math.max(4, Math.round((minutes * 60) / SECONDS_PER_QUESTION));

export const reviewCount = (minutes, due) => Math.min(due, Math.round(questionCount(minutes) * REVIEW_SHARE));

/**
 * New questions to ask, as skill + difficulty.
 * @param {import('./skills.mjs').SkillRank[]} ranks
 * @param {number} count
 * @param {{ now?: number, have?: { rw: number, math: number } }} [opts] `have`: reviews already in each section
 * @returns {{ section: 'rw' | 'math', skill: string, difficulty: 'E' | 'M' | 'H', teach: boolean }[]}
 */
export function pickSkills(ranks, count, { now = Date.now(), have = { rw: 0, math: 0 } } = {}) {
  const total = count + have.rw + have.math;
  const least = Math.floor(total * MIN_SECTION_SHARE);
  const taken = new Map();
  const size = { ...have };
  const slots = [];
  const worth = (r) => {
    const n = taken.get(r.skill) ?? 0;
    if (n >= MAX_PER_SKILL) return -1;
    const recent = r.lastAt && now - new Date(r.lastAt).getTime() < RECENT_MS ? RECENT_VALUE : 1;
    return r.value * recent * REPEAT_VALUE ** n;
  };
  for (let i = 0; i < count; i++) {
    // Keep both halves of the test alive: fill a short section before it's too late.
    const left = count - i;
    const short = ['rw', 'math'].filter((s) => size[s] < least);
    const owed = short.reduce((sum, s) => sum + least - size[s], 0);
    const pool = owed >= left && short.length ? ranks.filter((r) => short.includes(r.section)) : ranks;
    const best = pool.reduce((a, r) => (worth(r) > worth(a) ? r : a), pool[0]);
    const nth = taken.get(best.skill) ?? 0;
    slots.push({
      section: best.section,
      skill: best.skill,
      difficulty: difficultyFor(best.mastery, nth),
      teach: nth === 0 && (best.done === 0 || best.mastery < 0.5),
    });
    taken.set(best.skill, nth + 1);
    size[best.section] += 1;
  }
  return slots;
}

/**
 * Reorder so the same skill doesn't come up twice in a row when it can be
 * avoided. Items keep their relative order within a skill.
 * @template {{ skill?: string | null }} T
 * @param {T[]} items
 * @returns {T[]}
 */
export function interleave(items) {
  const groups = new Map();
  for (const it of items) groups.set(it.skill, [...(groups.get(it.skill) ?? []), it]);
  const queues = [...groups.values()].map((g) => [...g]);
  const out = [];
  while (out.length < items.length) {
    const last = out[out.length - 1]?.skill;
    const open = queues.filter((q) => q.length);
    const fresh = open.filter((q) => q[0].skill !== last);
    const next = (fresh.length ? fresh : open).reduce((a, q) => (q.length > a.length ? q : a));
    out.push(next.shift());
  }
  return out;
}

/** Starting check: 8 questions a section, across every domain, easy to hard. */
const CHECK = {
  rw: [['BOU', 'E'], ['CID', 'E'], ['WIC', 'M'], ['TRA', 'M'], ['FSS', 'M'], ['COE', 'M'], ['TSP', 'H'], ['INF', 'H']],
  math: [['H.B.', 'E'], ['Q.B.', 'E'], ['H.D.', 'M'], ['P.A.', 'M'], ['S.B.', 'M'], ['P.C.', 'M'], ['P.B.', 'H'], ['P.C.', 'H']],
};
const HARDER = { E: 'M', M: 'H', H: 'H' };
const EASIER = { E: 'E', M: 'E', H: 'M' };

/** @param {'rw' | 'math'} section @param {number | null} [score] a known section score, to aim the check */
export function checkSlots(section, score = null) {
  const shift = score == null ? null : score >= 650 ? HARDER : score < 430 ? EASIER : null;
  return CHECK[section].map(([skill, d]) => ({ section, skill, difficulty: shift ? shift[d] : d }));
}

export const CHECK_QUESTIONS = CHECK.rw.length + CHECK.math.length;
export const CHECK_MINUTES = 20;

// Chooses a new question for each due review item, so review tests the skill
// rather than the student's memory of one answer.

import { isOlder } from '../cb/drawRank.mjs';

const LEVEL = { E: 0, M: 1, H: 2 };
const gap = (a, b) => Math.abs((LEVEL[a] ?? 1) - (LEVEL[b] ?? 1));

/**
 * One unused stub per item: same skill, closest difficulty, then outside the
 * practice tests if possible, then the newer format. Official-test questions
 * (tier 2) are never used.
 * @template {{ questionId: string, externalId: string | null, ibn?: string | null, skill: string, difficulty: string }} S
 * @param {{ skill: string | null, difficulty: string | null }[]} items
 * @param {S[]} stubs
 * @param {Set<string>} blocked ids the student must not be given
 * @param {(stub: S) => number} tierOf see testTier in lib/cb/drawRank.mjs
 * @param {() => number} [random]
 * @returns {(S | null)[]} aligned with items; null when the skill has none left
 */
export function pickFreshStubs(items, stubs, blocked, tierOf, random = Math.random) {
  const used = new Set(blocked);
  const idOf = (s) => s.externalId ?? s.ibn ?? s.questionId;
  const usable = stubs.filter((s) => tierOf(s) < 2);
  return items.map((item) => {
    const open = usable.filter((s) => s.skill === item.skill && !used.has(idOf(s)));
    if (!open.length) return null;
    const cost = (s) => gap(s.difficulty, item.difficulty) * 2 + tierOf(s) + (isOlder(s) ? 0.5 : 0);
    const best = Math.min(...open.map(cost));
    const closest = open.filter((s) => cost(s) === best);
    const pick = closest[Math.floor(random() * closest.length)];
    used.add(idOf(pick));
    return pick;
  });
}

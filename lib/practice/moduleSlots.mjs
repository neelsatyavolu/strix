// Fill the slots of a real Bluebook module with other questions of the same
// shape. Each slot is { skill, domain, difficulty, band, type }; candidates add
// an `id` and a `tier` (see testTier in lib/cb/drawRank.mjs). Order is preserved, so a filled module keeps the real form's ramp.

const DIFF_RANK = { E: 0, M: 1, H: 2 };

// Tiers are spaced so a lower-priority mismatch can never outweigh a higher one:
// domain mix > not from an official test > unseen > skill > difficulty > answer
// type > not from a Strix test > score band.
const COST = { domain: 100_000, official: 20_000, seen: 10_000, skill: 2_000, difficulty: 500, type: 200, strix: 100, band: 10 };

// A question the student has already met can't be spoiled, only repeated.
function reuseCost(cand, seen) {
  if (seen?.has(cand.id)) return COST.seen;
  return [0, COST.strix, COST.official][cand.tier ?? 0];
}

function slotCost(slot, cand, seen) {
  const bandGap = slot.band == null || cand.band == null ? 0 : Math.abs(slot.band - cand.band);
  return (
    (cand.domain === slot.domain ? 0 : COST.domain) +
    reuseCost(cand, seen) +
    (cand.skill === slot.skill ? 0 : COST.skill) +
    Math.abs(DIFF_RANK[cand.difficulty] - DIFF_RANK[slot.difficulty]) * COST.difficulty +
    (cand.type === slot.type ? 0 : COST.type) +
    bandGap * COST.band
  );
}

/**
 * Pick one distinct candidate per slot, closest match first, random among ties.
 * Slots with an exact match available are not raided by looser slots: every pass
 * commits the cheapest (slot, candidate) pair still open.
 * @param {object[]} slots
 * @param {object[]} candidates
 * @param {{ seen?: Set<string>, random?: () => number }} [options]
 * @returns {Array<object | null>} one entry per slot, null if the pool ran out
 */
export function fillSlots(slots, candidates, { seen, random = Math.random } = {}) {
  const pairs = slots.flatMap((slot, i) =>
    candidates.map((cand) => ({ i, cand, cost: slotCost(slot, cand, seen), tie: random() })),
  );
  pairs.sort((a, b) => a.cost - b.cost || a.tie - b.tie);

  const picked = slots.map(() => null);
  const used = new Set();
  let open = slots.length;
  for (const { i, cand } of pairs) {
    if (open === 0) break;
    if (picked[i] || used.has(cand.id)) continue;
    picked[i] = cand;
    used.add(cand.id);
    open -= 1;
  }
  return picked;
}

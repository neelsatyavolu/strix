// A rough section score from a handful of questions. It weighs how hard each
// question was and allows for lucky guesses, starting from what the student told
// us. With 8 questions the range is wide on purpose: only a full section, scored
// by lib/scoring/curve.ts, is shown as an estimate without one.

const DIFFICULTY = { E: -1.1, M: 0, H: 1.2 };
const SLOPE = 1.2;
const GUESS = 0.2; // four choices, a little under 1 in 4
const POINTS_PER_UNIT = 110;
const MEAN_SCORE = 500;

const GRID = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1);
const round10 = (n) => Math.round(n / 10) * 10;
const toScore = (theta) => Math.min(800, Math.max(200, MEAN_SCORE + POINTS_PER_UNIT * theta));

const chance = (theta, { difficulty, type }) => {
  const guess = type === 'spr' ? 0 : GUESS;
  return guess + (1 - guess) / (1 + Math.exp(-SLOPE * 1.7 * (theta - (DIFFICULTY[difficulty] ?? 0))));
};

/**
 * @param {{ difficulty: string, type?: string, isCorrect: boolean }[]} items blanks count as wrong
 * @param {number | null} [known] a section score the student already has
 * @returns {{ mid: number, low: number, high: number } | null}
 */
export function estimateSection(items, known = null) {
  if (!items.length) return null;
  const mean = known == null ? 0 : (known - MEAN_SCORE) / POINTS_PER_UNIT;
  const sd = known == null ? 1.1 : 0.7;
  const weights = GRID.map((theta) => items.reduce(
    (p, it) => p * (it.isCorrect ? chance(theta, it) : 1 - chance(theta, it)),
    Math.exp(-((theta - mean) ** 2) / (2 * sd * sd)),
  ));
  const sum = weights.reduce((a, b) => a + b, 0);
  const theta = GRID.reduce((a, t, i) => a + t * weights[i], 0) / sum;
  const spread = Math.sqrt(GRID.reduce((a, t, i) => a + (t - theta) ** 2 * weights[i], 0) / sum);
  return {
    mid: round10(toScore(theta)),
    low: round10(toScore(theta - spread)),
    high: round10(toScore(theta + spread)),
  };
}

/** Total range from two section ranges; independent errors partly cancel out. */
export function combineEstimates(rw, math) {
  if (!rw || !math) return null;
  const half = Math.hypot(rw.high - rw.low, math.high - math.low) / 2;
  const mid = rw.mid + math.mid;
  return { mid, low: Math.max(400, round10(mid - half)), high: Math.min(1600, round10(mid + half)) };
}

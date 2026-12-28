// How one checked answer changes a drill/review response. The first try is what
// counts toward stats and Review; later tries only decide when it unlocks.

const isDone = (r) => !!(r.solved || r.revealed);

/**
 * @param {object} prev response so far
 * @param {string} value the checked answer (mcq letter or typed grid-in)
 * @param {boolean} isCorrect
 */
export function recordDrillAttempt(prev, value, isCorrect) {
  if (isDone(prev)) return prev;
  const first = prev.firstValue == null
    ? { firstValue: value, firstCorrect: isCorrect }
    : { firstValue: prev.firstValue, firstCorrect: prev.firstCorrect };
  return isCorrect
    ? { ...prev, ...first, value, solved: true }
    : { ...prev, ...first, tried: [...new Set([...(prev.tried || []), value])] };
}

/** Give up on a missed question: unlocks it without crediting the student. */
export function revealDrillAnswer(prev) {
  if (isDone(prev) || prev.firstValue == null) return prev;
  return { ...prev, value: prev.firstValue, revealed: true };
}

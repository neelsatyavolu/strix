/** @deprecated All module items are scored; always returns []. */
export function modulePretestIds(questions, limit = 2) {
  void questions;
  void limit;
  return [];
}

/** Module-2 routing uses every item in the module (all scored). */
export function moduleRoutingStats(questions, responses, pretestIds = [], isCorrect) {
  void pretestIds;
  return {
    correct: questions.filter((q) => isCorrect(q, responses[q.id])).length,
    total: questions.length,
  };
}

export function moduleSubmitDisabled({ isDrill, blocked }) {
  return !!isDrill && !!blocked;
}

export function moduleReviewAction({ isDrill, blocked }) {
  return moduleSubmitDisabled({ isDrill, blocked }) ? 'blocked' : 'review';
}

export function questionViewForSection(section) {
  return section === 'math' ? 'math-question' : 'rw-question';
}

export function moduleTimerSeconds(section) {
  return section === 'math' ? 35 * 60 : 32 * 60;
}

export function moduleTimerIsRunning({ status, timing, hasQuestion }) {
  return timing !== 'untimed' && status === 'active' && !!hasQuestion;
}

export function moduleTimerResetKey({ section, moduleKey }) {
  return `${section || 'unknown'}:${moduleKey || 'none'}`;
}

export function examBreakCanBegin({ seconds, status, starting }) {
  return seconds <= 0 && status !== 'loading' && !starting;
}

export function isSectionEstimateMode(mode) {
  return mode === 'mock-full' || mode === 'mock-exam';
}

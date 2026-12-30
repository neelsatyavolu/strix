// Why a question was missed, in the student's words. The reason decides what to do next.

export const MISS_REASONS = [
  { value: 'unknown', label: 'Didn’t know how', tip: 'Read the guide for this skill, then try the next one with it in mind.', fix: 'Learn the method first. Open the guide for a skill before you drill it.' },
  { value: 'misread', label: 'Misread it', tip: 'Before you answer, say what the question asks for in your own words.', fix: 'Slow down on the last line of the question. It says exactly what to find.' },
  { value: 'careless', label: 'Careless slip', tip: 'Check the step where it went wrong. Slips tend to repeat in the same place.', fix: 'Leave ten seconds to check: plug the answer back in, or reread the sentence with it.' },
  { value: 'between', label: 'Stuck between two', tip: 'Find the one word that makes the other choice wrong.', fix: 'Don’t ask which choice sounds better. Ask which one has a word you can prove wrong.' },
];

export const MISS_VALUES = MISS_REASONS.map((r) => r.value);
export const missReason = (value) => MISS_REASONS.find((r) => r.value === value) ?? null;

/** Counts per reason, most common first; reasons never picked are left out. @param {(string | null | undefined)[]} reasons */
export function tallyMisses(reasons) {
  return MISS_REASONS
    .map((r) => ({ ...r, count: reasons.filter((v) => v === r.value).length }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
}

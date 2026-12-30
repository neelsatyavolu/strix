import { MAX_BOX, nextBox } from './schedule.ts';

// Decides what a submitted session does to the review queue. A fresh question
// served in review carries `review_of`: its result belongs to that original item.

/**
 * @template {{ external_id?: string | null, review_of?: string | null, is_correct: boolean, guessed?: boolean }} Q
 * @param {Q[]} questions
 * @param {Map<string, { box: number }>} existing the student's enrolled items by id
 * @returns {{ save: { id: string, question: Q, box: number, correct: boolean }[], graduate: string[] }}
 */
export function planReviews(questions, existing) {
  // Last attempt wins per item within one submit.
  const latest = new Map();
  for (const q of questions) {
    if (!q.external_id) continue;
    latest.set(q.review_of && existing.has(q.review_of) ? q.review_of : q.external_id, q);
  }

  const save = [];
  const graduate = [];
  for (const [id, question] of latest) {
    const prev = existing.get(id);
    if (!question.is_correct) {
      save.push({ id, question, box: 1, correct: false }); // wrong → (re)enter box 1
    } else if (question.guessed) {
      // A lucky guess isn't known yet: see it again tomorrow, without moving up.
      save.push({ id, question, box: Math.max(prev?.box ?? 2, 2), correct: true });
    } else if (prev) {
      const box = nextBox(prev.box, true);
      if (box > MAX_BOX) graduate.push(id); // mastered, stop resurfacing
      else save.push({ id, question, box, correct: true });
    } // right and never enrolled → a clean first pass, nothing to do
  }
  return { save, graduate };
}

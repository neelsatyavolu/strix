import "server-only";
import type { Question } from "./types";
import { clean } from "./normalize";
import storedJson from "./stored-questions.json";

// Questions College Board's API can't serve: two items still on Bluebook 8 and
// 10 that were deleted from the bank, and a Strix-written item that older
// sessions still need for grading and review.
const STORED = storedJson as unknown as Record<string, Question>;

export function storedQuestion(id: string): Question | null {
  const raw = Object.hasOwn(STORED, id) ? STORED[id] : null;
  if (!raw) return null;
  return {
    id: raw.id,
    source: raw.source,
    section: raw.section,
    domain: raw.domain,
    domainLabel: raw.domainLabel,
    skill: raw.skill,
    skillLabel: raw.skillLabel,
    difficulty: raw.difficulty,
    type: raw.type,
    stemHtml: clean(raw.stemHtml),
    stimulusHtml: raw.stimulusHtml ? clean(raw.stimulusHtml) : null,
    choices: raw.choices.map((choice) => ({
      id: choice.id,
      letter: choice.letter,
      html: clean(choice.html),
    })),
    correct: raw.correct,
    correctIds: raw.correctIds,
    rationaleHtml: clean(raw.rationaleHtml),
  };
}

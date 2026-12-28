import older from "./older-questions.json" with { type: "json" };
import type { QuestionStub } from "./types";

// Older College Board math questions have an `ibn` but no external_id, and show
// their math as images. College Board gives no answer key for the grid-ins and a
// few multiple-choice ones, so `answers` holds keys taken from each explanation;
// `skip` lists questions that can't be shown or graded reliably.
const ANSWERS: Record<string, string[]> = older.answers;
const SKIP = new Set<string>(older.skip);

/** Key for an older question whose College Board data has none: typed answers or a letter. */
export const olderAnswers = (ibn: string | null): string[] => ANSWERS[ibn ?? ""] ?? [];

/** True when drills and Review may serve this question. */
export const isUsable = (stub: Pick<QuestionStub, "externalId" | "ibn">): boolean =>
  !!stub.externalId || (!!stub.ibn && !SKIP.has(stub.ibn));

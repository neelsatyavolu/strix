import type { SupabaseClient } from "@supabase/supabase-js";
import { getQuestion, listStubs } from "@/lib/cb/client";
import { loadDismissed } from "@/lib/cb/dismissed";
import { testTier } from "@/lib/cb/drawRank.mjs";
import { isUsable } from "@/lib/cb/olderQuestions";
import { sanitizeQuestion } from "@/lib/cb/sanitize";
import { loadSeen } from "@/lib/cb/seen";
import { TEST_QUESTION_IDS } from "@/lib/cb/testQuestionIds";
import type { Section } from "@/lib/cb/types";
import { pickFreshStubs } from "./pick.mjs";

export interface DueItem {
  external_id: string;
  skill: string | null;
  difficulty: string | null;
  snapshot: unknown;
}

/**
 * Questions for one review round: an unseen question on each due item's skill,
 * tagged with `reviewOf` so its result updates that item. Falls back to the
 * question they missed when the skill has none left or the bank is unreachable.
 */
export async function freshReviewQuestions(
  supabase: SupabaseClient,
  userId: string,
  section: Section,
  due: DueItem[],
): Promise<unknown[]> {
  const skills = [...new Set(due.map((d) => d.skill).filter((s): s is string => !!s))];
  const originals = due.map((d) => d.snapshot);
  if (!skills.length) return originals;

  try {
    const [stubs, seen, dismissed, enrolled] = await Promise.all([
      listStubs(section),
      loadSeen(section, skills),
      loadDismissed(section),
      supabase.from("review_items").select("external_id").eq("user_id", userId).in("skill", skills),
    ]);
    const blocked = new Set<string>([
      ...seen,
      ...dismissed,
      ...(enrolled.data ?? []).map((r) => r.external_id as string),
    ]);
    const picks = pickFreshStubs(due, stubs.filter(isUsable), blocked, (s) => testTier(s, TEST_QUESTION_IDS));
    return await Promise.all(
      picks.map(async (stub, i) => {
        const question = stub ? await getQuestion(stub) : null;
        return question
          ? { ...sanitizeQuestion(question), reviewOf: due[i].external_id }
          : originals[i];
      }),
    );
  } catch (err) {
    console.error("review: serving original questions", err);
    return originals;
  }
}

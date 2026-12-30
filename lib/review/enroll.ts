import type { SupabaseClient } from "@supabase/supabase-js";
import { dueAt } from "./schedule";
import { planReviews } from "./plan.mjs";

// Update a student's spaced-repetition queue from a just-submitted session.
// Runs for every session (not just review sessions): a miss in any practice
// enrolls/ resets the question to box 1, and a correct answer on an already-
// enrolled question advances it (or graduates it). Questions answered correctly
// that were never enrolled are left alone, unless the student says they guessed.
// A fresh question served in review (`review_of`) updates the item it stood in for.

type GradedQuestion = {
  external_id?: string | null;
  review_of?: string | null;
  section: "rw" | "math";
  domain?: string;
  skill?: string;
  difficulty?: string;
  snapshot: Record<string, unknown>;
  is_correct: boolean;
  guessed?: boolean;
};

export async function enrollReviews(
  supabase: SupabaseClient,
  userId: string,
  questions: GradedQuestion[],
  testDate: string | null,
): Promise<void> {
  // Any answered item with a stable CB id can enter the review queue.
  const ids = [...new Set(questions.flatMap((q) => [q.external_id, q.review_of]))].filter(
    (id): id is string => !!id,
  );
  if (!ids.length) return;

  const { data: existingRows, error } = await supabase
    .from("review_items")
    .select("external_id, section, domain, skill, difficulty, snapshot, box, times_seen")
    .eq("user_id", userId)
    .in("external_id", ids);
  // Without the current boxes a miss or pass would land on the wrong item.
  if (error) throw error;
  const existing = new Map((existingRows ?? []).map((r) => [r.external_id as string, r]));

  const now = new Date();
  const test = testDate ? new Date(testDate) : null;
  const { save, graduate } = planReviews(questions, existing);

  const toUpsert = save.map(({ id, question, box, correct }) => {
    const prev = existing.get(id);
    // A stand-in's result must not overwrite the question that was missed.
    const source = prev && id !== question.external_id ? prev : question;
    return {
      user_id: userId,
      external_id: id,
      section: source.section,
      domain: source.domain ?? null,
      skill: source.skill ?? null,
      difficulty: source.difficulty ?? null,
      snapshot: source.snapshot,
      box,
      due_at: dueAt(box, now, test).toISOString(),
      last_result: correct,
      times_seen: (prev?.times_seen ?? 0) + 1,
      updated_at: now.toISOString(),
    };
  });

  if (toUpsert.length) {
    await supabase.from("review_items").upsert(toUpsert, { onConflict: "user_id,external_id" });
  }
  if (graduate.length) {
    await supabase.from("review_items").delete().eq("user_id", userId).in("external_id", graduate);
  }
}

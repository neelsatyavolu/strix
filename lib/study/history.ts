import type { SupabaseClient } from "@supabase/supabase-js";
import type { Section } from "@/lib/cb/types";
import type { Answer } from "./skills.mjs";

const HISTORY_LIMIT = 1500;

type Row = {
  is_correct: boolean | null;
  value: string | null;
  created_at: string;
  session_questions: { section: Section; skill: string | null } | { section: Section; skill: string | null }[] | null;
};

/** The student's answered questions, newest first, ready for rankSkills. */
export async function loadAnswers(supabase: SupabaseClient, userId: string): Promise<Answer[]> {
  const { data, error } = await supabase
    .from("answers")
    .select("is_correct, value, created_at, session_questions!inner(section, skill)")
    .eq("user_id", userId)
    .not("value", "is", null)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).flatMap((r) => {
    const q = Array.isArray(r.session_questions) ? r.session_questions[0] : r.session_questions;
    if (!q?.skill || !String(r.value ?? "").trim()) return [];
    return [{ section: q.section, skill: q.skill, isCorrect: !!r.is_correct, at: r.created_at }];
  });
}

export type SectionScores = { rw: number | null; math: number | null };

interface ScoredSession {
  section: Section;
  mode: string;
  scaled_score: number | null;
  config: Record<string, unknown> | null;
}

/**
 * Best known score per section: the latest full section, else the starting
 * check, else what the student told us in setup.
 */
export function knownScores(sessions: ScoredSession[], profileDefaults: unknown): SectionScores {
  const told = (profileDefaults as { study?: { lastScore?: Partial<SectionScores> | null } } | null)?.study?.lastScore;
  const of = (section: Section) => {
    const mine = sessions.filter((s) => s.section === section);
    const full = mine.find((s) => s.mode === "mock-full" && s.scaled_score != null)?.scaled_score;
    const check = mine
      .map((s) => (s.config?.estimate as { mid?: unknown } | undefined)?.mid)
      .find((n): n is number => typeof n === "number");
    return full ?? check ?? told?.[section] ?? null;
  };
  return { rw: of("rw"), math: of("math") };
}

/** knownScores for one student, read from the database. */
export async function loadScores(supabase: SupabaseClient, userId: string): Promise<SectionScores> {
  const [sessions, profile] = await Promise.all([
    supabase
      .from("practice_sessions")
      .select("section, mode, scaled_score, config")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("profiles").select("defaults").eq("id", userId).single(),
  ]);
  return knownScores((sessions.data ?? []) as ScoredSession[], profile.data?.defaults);
}

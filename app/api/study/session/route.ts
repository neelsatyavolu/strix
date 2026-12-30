import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { drawQuestions, getQuestion, listStubs, stubId } from "@/lib/cb/client";
import { loadDismissed } from "@/lib/cb/dismissed";
import { testTier } from "@/lib/cb/drawRank.mjs";
import { isUsable } from "@/lib/cb/olderQuestions";
import { sanitizeQuestion } from "@/lib/cb/sanitize";
import { loadSeen } from "@/lib/cb/seen";
import { TEST_QUESTION_IDS } from "@/lib/cb/testQuestionIds";
import type { Section } from "@/lib/cb/types";
import { freshReviewQuestions, type DueItem } from "@/lib/review/fresh";
import { pickFreshStubs } from "@/lib/review/pick.mjs";
import { checkSlots, interleave, pickSkills, questionCount, reviewCount } from "@/lib/study/compose.mjs";
import { loadAnswers, loadScores } from "@/lib/study/history";
import { rankSkills } from "@/lib/study/skills.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Query = z.object({
  kind: z.enum(["today", "check"]),
  minutes: z.coerce.number().int().min(5).max(60).default(20),
});

const SECTIONS: Section[] = ["rw", "math"];

interface Slot {
  section: Section;
  skill: string;
  difficulty: string;
  teach?: boolean;
}

type Served = { id?: string; skill?: string | null } & Record<string, unknown>;

/** One question per slot, unseen where possible; `used` ids are never repeated. */
async function fillSlots(section: Section, slots: Slot[], used: Set<string>): Promise<Served[]> {
  if (!slots.length) return [];
  const [stubs, seen, dismissed] = await Promise.all([listStubs(section), loadSeen(section), loadDismissed(section)]);
  const usable = stubs.filter(isUsable);
  const tierOf = (s: (typeof usable)[number]) => testTier(s, TEST_QUESTION_IDS);
  const picks = pickFreshStubs(slots, usable, new Set([...seen, ...dismissed, ...used]), tierOf);
  const taken = new Set([...dismissed, ...used, ...picks.flatMap((p) => (p ? [stubId(p)] : []))]);
  const filled = await Promise.all(slots.map(async (slot, i) => {
    const stub = picks[i];
    const question = stub ? await getQuestion(stub) : null;
    if (question) return { ...sanitizeQuestion(question), ...(slot.teach ? { teach: true } : {}) } as Served;
    // Nothing new on this skill, or it didn't load: any other question on it.
    const [other] = await drawQuestions({ section, skill: slot.skill, limit: 1, exclude: taken, seen });
    return other ? (sanitizeQuestion(other) as unknown as Served) : null;
  }));
  const ids = new Set<string>();
  return filled.filter((q): q is Served => {
    if (!q?.id || ids.has(q.id)) return false;
    ids.add(q.id);
    return true;
  });
}

// GET /api/study/session?kind=today|check: one mixed set across both sections,
// Reading & Writing first, like the test. "today" is due reviews plus the skills
// worth the most points; "check" is the fixed starting check.
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ success: false, error: "Not signed in" }, { status: 401 });

  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? "Invalid query" }, { status: 400 });
  }
  const { kind, minutes } = parsed.data;

  try {
    const scores = await loadScores(supabase, user.id);
    if (kind === "check") {
      const blocks = await Promise.all(SECTIONS.map((s) => fillSlots(s, checkSlots(s, scores[s]), new Set())));
      return NextResponse.json({ success: true, data: { questions: blocks.flat() } });
    }

    const [answers, due] = await Promise.all([
      loadAnswers(supabase, user.id),
      supabase
        .from("review_items")
        .select("external_id, section, skill, difficulty, snapshot")
        .eq("user_id", user.id)
        .lte("due_at", new Date().toISOString())
        .order("due_at", { ascending: true })
        .limit(60),
    ]);
    if (due.error) throw new Error(due.error.message);

    const reviews = (due.data ?? []).slice(0, reviewCount(minutes, due.data?.length ?? 0)) as (DueItem & { section: Section })[];
    const have = {
      rw: reviews.filter((r) => r.section === "rw").length,
      math: reviews.filter((r) => r.section === "math").length,
    };
    const slots = pickSkills(rankSkills(answers, scores), questionCount(minutes) - reviews.length, { have });

    const blocks = await Promise.all(SECTIONS.map(async (section) => {
      const mine = reviews.filter((r) => r.section === section);
      const again = (mine.length ? await freshReviewQuestions(supabase, user.id, section, mine) : []) as Served[];
      const used = new Set(again.flatMap((q) => (q.id ? [q.id] : [])));
      const fresh = await fillSlots(section, slots.filter((s) => s.section === section), used);
      return interleave([...again, ...fresh]);
    }));
    return NextResponse.json({ success: true, data: { questions: blocks.flat() } });
  } catch (err) {
    console.error("study session", err);
    return NextResponse.json({ success: false, error: "Couldn't load your questions. Try again in a minute." }, { status: 502 });
  }
}

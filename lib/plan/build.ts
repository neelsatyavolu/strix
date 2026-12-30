import type { Section } from "@/lib/cb/types";
import { CHECK_QUESTIONS } from "@/lib/study/compose.mjs";
import { daysPracticed, isoDay, practiceTestDue } from "@/lib/study/pacing.mjs";
import { studyOf } from "@/lib/study/profile.mjs";

// Derive a "this week" study plan from data the app already has: the student's
// goal (target score + test date), their weakest domains (from /api/stats), how
// much they've practiced lately, and how many spaced-repetition reviews are due.
// Nothing is persisted — the plan is recomputed each time so it always reflects
// current performance.

const TOP_SKILLS = 3;

export interface PlanTask {
  id: string;
  kind: "check" | "test" | "today" | "skill";
  section?: Section;
  skill?: string;
  title: string;
  reason: string;
}

export interface WeakDomain {
  section: Section;
  code: string;
  label: string;
  accuracy: number | null;
}

export interface StudyPlan {
  target: number | null;
  currentEstimate: number | null;
  gap: number | null;
  daysUntilTest: number | null;
  testDate: string | null;
  weakDomains: WeakDomain[];
  dueReviewCount: number;
  weekProgress: { done: number; goal: number };
  lastTest: string | null;
  tasks: PlanTask[];
}

interface FocusEntry {
  section: Section;
  id: string;
  code: string;
  label: string;
  accuracy: number | null;
  attempts: number;
}

interface StatsInput {
  scores?: { rw: number | null; math: number | null; total: number | null } | null;
  focus?: FocusEntry[] | null;
  check?: { total: { mid: number } | null } | null;
  priorities?: { section: Section; skill: string; label: string; accuracy: number | null; perTest: number }[] | null;
}

interface ProfileInput {
  target_score?: number | null;
  test_date?: string | null;
  defaults?: unknown;
}

interface SessionInput {
  created_at?: string | null;
  mode?: string;
}

const sessionDay = (s: SessionInput) => isoDay(new Date(s.created_at as string));

/** Day of the latest full section or practice test; sessions come newest first. */
function lastTestDay(sessions: SessionInput[]): string | null {
  const last = sessions.find((s) => s.mode === "mock-full" && s.created_at);
  return last ? sessionDay(last) : null;
}

function daysBetween(from: Date, to: Date): number {
  return Math.ceil((to.getTime() - from.getTime()) / 86_400_000);
}

export function buildPlan(input: {
  profile: ProfileInput | null;
  stats: StatsInput | null;
  sessions: SessionInput[];
  dueReviewCount: number;
  now: Date;
}): StudyPlan {
  const { profile, stats, sessions, dueReviewCount, now } = input;

  const target = profile?.target_score ?? null;
  const currentEstimate = stats?.scores?.total ?? stats?.check?.total?.mid ?? null;
  const study = studyOf(profile as Record<string, unknown> | null);
  const gap = target != null && currentEstimate != null ? target - currentEstimate : null;

  const testDate = profile?.test_date ?? null;
  const daysUntilTest = testDate ? Math.max(0, daysBetween(now, new Date(testDate))) : null;

  const focus = stats?.focus ?? [];
  const weakDomains: WeakDomain[] = focus.map((f) => ({
    section: f.section,
    code: f.code,
    label: f.label,
    accuracy: f.accuracy,
  }));

  // Days, not sessions: a mixed set is saved as one session per section.
  const done = daysPracticed(sessions.filter((s) => s.created_at).map(sessionDay), isoDay(now));

  const tasks: PlanTask[] = [];
  const isNew = !sessions.length;
  const lastTest = lastTestDay(sessions);
  const oldest = sessions[sessions.length - 1];
  const firstDay = oldest?.created_at ? sessionDay(oldest) : null;

  if (isNew) {
    tasks.push({ id: "check", kind: "check", title: "Take the starting check", reason: `${CHECK_QUESTIONS} mixed questions for a rough score range.` });
  }
  if (!isNew && practiceTestDue(isoDay(now), testDate, lastTest, firstDay)) {
    tasks.push({ id: "test", kind: "test", title: "Take a full practice test", reason: "The best check on what still needs work." });
  }
  tasks.push({
    id: "today",
    kind: "today",
    title: "Today’s session",
    reason: dueReviewCount > 0
      ? `${study.minutes} minutes: reviews that are due and the skills worth the most points.`
      : `${study.minutes} minutes on the skills worth the most points.`,
  });
  for (const p of (stats?.priorities ?? []).slice(0, TOP_SKILLS)) {
    tasks.push({
      id: `skill-${p.skill}`,
      kind: "skill",
      section: p.section,
      skill: p.skill,
      title: p.label,
      reason: [
        `About ${p.perTest} question${p.perTest === 1 ? "" : "s"} per test`,
        p.accuracy != null ? `${p.accuracy}% right so far` : "not practiced yet",
      ].join(", "),
    });
  }

  return {
    target,
    currentEstimate,
    gap,
    daysUntilTest,
    testDate,
    weakDomains,
    dueReviewCount,
    weekProgress: { done, goal: study.days.length },
    lastTest,
    tasks,
  };
}

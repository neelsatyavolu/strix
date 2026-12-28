import { NextResponse } from "next/server";
import { OFFICIAL_TESTS } from "@/lib/cb/officialForms";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PlayedConfig = { bluebookTest?: unknown; strixTest?: unknown } | null;

function playedTests(rows: { config: unknown }[], key: "bluebookTest" | "strixTest"): number[] {
  const numbers = rows
    .map((row) => (row.config as PlayedConfig)?.[key])
    .filter((n): n is number => Number.isInteger(n));
  return [...new Set(numbers)].sort((a, b) => b - a);
}

// Which Bluebook forms exist, and which Bluebook and Strix tests the signed-in
// user has already played. Drives the exam picker's default (highest
// not-yet-taken). Best-effort: an anonymous user (or any failure) just gets
// empty completed lists.
export async function GET() {
  let completed: number[] = [];
  let completedStrix: number[] = [];
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data } = await supabase
        .from("practice_sessions")
        .select("config")
        .eq("user_id", user.id)
        .in("mode", ["mock-m1", "mock-full"]);
      completed = playedTests(data ?? [], "bluebookTest");
      completedStrix = playedTests(data ?? [], "strixTest");
    }
  } catch {
    completed = [];
    completedStrix = [];
  }
  return NextResponse.json({
    success: true,
    data: { available: OFFICIAL_TESTS, completed, completedStrix },
    error: null,
  });
}

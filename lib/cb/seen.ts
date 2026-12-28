import { createClient } from "@/lib/supabase/server";
import type { Section } from "@/lib/cb/types";

// Cap on how many historical ids we load — large enough to cover a full bank,
// bounded so a power user's history can't blow up the query.
const SEEN_LIMIT = 5000;

/**
 * Ids the signed-in user has already been served in this section (optionally
 * only certain skills), so we can avoid repeating a question until the whole
 * bank has been worked through.
 * Best-effort: anonymous users (or any failure) get an empty set, which simply
 * disables cross-session dedup rather than breaking question loading.
 */
export async function loadSeen(section: Section, skills?: string[]): Promise<Set<string>> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Set();
    let query = supabase
      .from("session_questions")
      .select("external_id")
      .eq("user_id", user.id)
      .eq("section", section)
      .not("external_id", "is", null)
      .limit(SEEN_LIMIT);
    if (skills) query = query.in("skill", skills);
    const { data } = await query;
    return new Set((data ?? []).map((r) => r.external_id as string).filter(Boolean));
  } catch {
    return new Set();
  }
}

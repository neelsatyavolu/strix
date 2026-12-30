"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { z } from "zod";

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  role?: "student" | "tutor";
  targetScore?: number | null;
  testDate?: string | null;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
}

// Create a confirmed account (no email round-trip) and establish a session.
export async function signUp(input: SignUpInput): Promise<AuthResult> {
  const { email, password, fullName, role = "student", targetScore, testDate } = input;
  try {
    const admin = createAdminClient();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createErr || !created?.user) {
      return { ok: false, error: createErr?.message || "Could not create account." };
    }

    const supabase = await createClient();
    const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
    if (signInErr) return { ok: false, error: signInErr.message };

    // The auth trigger creates the profile row; enrich it with onboarding data.
    await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        email,
        role,
        target_score: targetScore ?? null,
        test_date: testDate ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", created.user.id);

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign up failed." };
  }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign in failed." };
  }
}

export async function signOut(): Promise<AuthResult> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign out failed." };
  }
}

// Update the signed-in user's target score. Pass null to clear it.
export async function updateTargetScore(score: number | null): Promise<AuthResult> {
  try {
    if (score !== null && (!Number.isInteger(score) || score < 400 || score > 1600)) {
      return { ok: false, error: "Target score must be a whole number between 400 and 1600." };
    }
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not signed in." };
    const { error } = await supabase
      .from("profiles")
      .update({ target_score: score, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save target score." };
  }
}

const score = z.number().int().min(200).max(800).nullable();

const StudySetup = z.object({
  role: z.enum(["student", "tutor"]).optional(),
  targetScore: z.number().int().min(400).max(1600).nullable().optional(),
  testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  study: z.object({
    level: z.enum(["new", "some", "scored"]).nullable(),
    lastScore: z.object({ rw: score, math: score }).nullable(),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    minutes: z.number().int().min(10).max(45),
    time: z.enum(["morning", "afternoon", "evening", "night"]),
    obstacle: z.enum(["forget", "phone", "busy", "tired", "stuck"]).nullable(),
  }).partial(),
});

export type StudySetupInput = z.input<typeof StudySetup>;

// Save the study plan answers. Fields that are left out keep their value.
export async function saveStudySetup(input: StudySetupInput): Promise<AuthResult> {
  const parsed = StudySetup.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Something in the plan doesn't look right. Check it and try again." };
  const { role, targetScore, testDate, study } = parsed.data;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Not signed in." };
    const { data: row, error: readError } = await supabase.from("profiles").select("defaults").eq("id", user.id).single();
    // Saving without the current value would wipe whatever else is in there.
    if (readError) return { ok: false, error: readError.message };
    const defaults = (row?.defaults ?? {}) as Record<string, unknown>;
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("profiles")
      .update({
        ...(role ? { role } : {}),
        ...(targetScore !== undefined ? { target_score: targetScore } : {}),
        ...(testDate !== undefined ? { test_date: testDate } : {}),
        defaults: { ...defaults, study: { ...((defaults.study as object) ?? {}), ...study, setupAt: now } },
        updated_at: now,
      })
      .eq("id", user.id);
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save your plan." };
  }
}

export interface SessionProfile {
  user: { id: string; email: string | null };
  profile: {
    full_name: string | null;
    email: string | null;
    role: string;
    target_score: number | null;
    test_date: string | null;
    avatar_url: string | null;
    defaults: Record<string, unknown>;
  } | null;
}

export async function getSessionProfile(): Promise<SessionProfile | null> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email, role, target_score, test_date, avatar_url, defaults")
      .eq("id", user.id)
      .single();
    return { user: { id: user.id, email: user.email ?? null }, profile: profile ?? null };
  } catch {
    return null;
  }
}

import "server-only";
import type { Difficulty, Question, QuestionStub, Section } from "./types";
import {
  SAT_ASMT_EVENT_ID,
  TEST_CODE,
  allDomainCodes,
} from "./domains";
import { normalizeQbank, normalizeDisclosed, stubFrom } from "./normalize";
import { drawRank } from "./drawRank.mjs";
import { isUsable } from "./olderQuestions";
import { storedQuestion } from "./storedQuestions";
import { TEST_QUESTION_IDS } from "./testQuestionIds";
import { readCachedQuestion, writeCachedQuestion } from "./questionCache";

const BASE =
  "https://qbank-api.collegeboard.org/msreportingquestionbank-prod/questionbank/digital";
const LIST_URL = `${BASE}/get-questions`;
const DETAIL_URL = `${BASE}/get-question`;
const DISCLOSED_URL = (ibn: string) =>
  `https://saic.collegeboard.org/disclosed/${ibn}.json`;

const REQUEST_TIMEOUT_MS = 12_000;

// ---- in-memory caches (per warm server instance) ---------------------------
const LIST_TTL = 60 * 60 * 1000; // 1h
const Q_TTL = 24 * 60 * 60 * 1000; // 24h
const listCache = new Map<string, { at: number; data: QuestionStub[] }>();
const qCache = new Map<string, { at: number; data: Question }>();

function fresh<T>(entry: { at: number; data: T } | undefined, ttl: number): T | null {
  if (!entry) return null;
  return Date.now() - entry.at < ttl ? entry.data : null;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`CB API ${res.status} for ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

async function getJson<T>(url: string): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`CB API ${res.status} for ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

/** List question stubs for a section, optionally filtered to specific domains. */
export async function listStubs(
  section: Section,
  domainCodes?: string[],
): Promise<QuestionStub[]> {
  const codes = domainCodes?.length ? domainCodes : allDomainCodes(section);
  const key = `${section}:${[...codes].sort().join(",")}`;
  const cached = fresh(listCache.get(key), LIST_TTL);
  if (cached) return cached;

  const raw = await postJson<Array<Record<string, unknown>>>(LIST_URL, {
    asmtEventId: SAT_ASMT_EVENT_ID,
    test: TEST_CODE[section],
    domain: codes.join(","),
  });
  const stubs = (Array.isArray(raw) ? raw : []).map((it) => stubFrom(it, section));
  listCache.set(key, { at: Date.now(), data: stubs });
  return stubs;
}

/** Fetch + normalize a single question by its stub. */
export async function getQuestion(stub: QuestionStub): Promise<Question | null> {
  const id = stub.externalId ?? stub.ibn ?? stub.questionId;
  const stored = storedQuestion(id);
  if (stored) return stored;
  const cached = fresh(qCache.get(id), Q_TTL);
  if (cached) return cached;

  // Durable cache next, so serving and grading survive CB rate-limits/outages.
  // A stale row is still used below if the live fetch fails.
  const db = await readCachedQuestion(id);
  if (db?.fresh) {
    qCache.set(id, { at: Date.now(), data: db.question });
    return db.question;
  }

  try {
    let q: Question;
    if (stub.externalId) {
      const raw = await postJson<Record<string, unknown>>(DETAIL_URL, {
        external_id: stub.externalId,
      });
      q = normalizeQbank(raw, stub);
    } else if (stub.ibn) {
      // saic returns a one-element array: [{ item_id, prompt, answer }, ...]
      const raw = await getJson<unknown>(DISCLOSED_URL(stub.ibn));
      const item = unwrapDisclosed(raw, stub.ibn);
      if (!item) return null;
      q = normalizeDisclosed(item, stub, stub.section);
    } else {
      return null;
    }
    if (!q.stemHtml || !q.correct.length) return null; // can't be shown or graded
    qCache.set(id, { at: Date.now(), data: q });
    await writeCachedQuestion(q);
    return q;
  } catch {
    if (db) {
      qCache.set(id, { at: Date.now(), data: db.question });
      return db.question;
    }
    return null;
  }
}

/**
 * Fetch every stub of a fixed test module, in order. A real module is never
 * short, so items that fail the first pass are retried one at a time, and a
 * module that still has a gap throws instead of silently dropping questions.
 */
export async function getModuleQuestions(
  stubs: QuestionStub[],
  label: string,
): Promise<Question[]> {
  const loaded = await Promise.all(stubs.map((stub) => getQuestion(stub)));
  const out: Question[] = [];
  for (const [i, first] of loaded.entries()) {
    const question = first ?? (await getQuestion(stubs[i]));
    if (!question) throw new Error(`${label}: question ${i + 1} failed to load. Try again.`);
    out.push(question);
  }
  return out;
}

/** saic.collegeboard.org/disclosed/{ibn}.json is an array of item objects. */
function unwrapDisclosed(
  raw: unknown,
  ibn: string,
): Record<string, unknown> | null {
  if (Array.isArray(raw)) {
    const match =
      raw.find(
        (it) =>
          it &&
          typeof it === "object" &&
          String((it as { item_id?: unknown }).item_id ?? "") === ibn,
      ) ?? raw[0];
    return match && typeof match === "object"
      ? (match as Record<string, unknown>)
      : null;
  }
  if (raw && typeof raw === "object") return raw as Record<string, unknown>;
  return null;
}

/** Local lookup only (stored questions, memory, then DB) — never calls College Board. */
export async function getQuestionIfCached(id: string): Promise<Question | null> {
  const stored = storedQuestion(id);
  if (stored) return stored;
  const mem = fresh(qCache.get(id), Q_TTL);
  if (mem) return mem;
  const db = await readCachedQuestion(id);
  return db?.question ?? null;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Stable id used for dedup across stubs (matches Question.id). */
export function stubId(s: QuestionStub): string {
  return s.externalId ?? s.ibn ?? s.questionId;
}

export interface DrawOptions {
  section: Section;
  /** CB domain codes; omit for all domains in the section. */
  domains?: string[];
  /** CB skill code; omit for every skill in those domains. */
  skill?: string;
  difficulty?: Difficulty | null;
  /**
   * Target difficulty distribution (relative weights per E/M/H) used when
   * `difficulty` is null. Produces a deliberate spread instead of a flat shuffle
   * that can clump onto one difficulty. Ignored when `difficulty` is set.
   */
  mix?: Partial<Record<Difficulty, number>>;
  limit: number;
  /** Hard exclusion — these ids are never drawn (e.g. items already in this test). */
  exclude?: Set<string>;
  /** Soft exclusion — repeats, drawn only after new items outside the official tests run out. */
  seen?: Set<string>;
  /** Leave out older questions (math as images), e.g. inside a practice test. */
  newerOnly?: boolean;
}

// Random order within each draw rank: new questions before repeats, and the
// practice tests' own questions saved for last (see drawRank.mjs).
function practiceOrder(stubs: QuestionStub[], seen?: Set<string>): QuestionStub[] {
  const rank = (s: QuestionStub) => drawRank(s, TEST_QUESTION_IDS, seen);
  return shuffle(stubs).sort((a, b) => rank(a) - rank(b));
}

// Order stubs so the first `limit` hit the target E/M/H distribution, with the
// remaining stubs appended as backfill (covers fetch failures and difficulties
// the bank is short on). Each bucket is in practice order before being apportioned.
function mixedOrder(
  stubs: QuestionStub[],
  mix: Partial<Record<Difficulty, number>>,
  limit: number,
  seen?: Set<string>,
): QuestionStub[] {
  const total = (mix.E ?? 0) + (mix.M ?? 0) + (mix.H ?? 0);
  if (total <= 0) return practiceOrder(stubs, seen);

  const picked: QuestionStub[] = [];
  const rest: QuestionStub[] = [];
  for (const d of ["E", "M", "H"] as const) {
    const bucket = practiceOrder(stubs.filter((s) => s.difficulty === d), seen);
    const target = Math.round((limit * (mix[d] ?? 0)) / total);
    picked.push(...bucket.slice(0, target));
    rest.push(...bucket.slice(target));
  }
  // Randomize within the test so difficulties aren't grouped; `rest` backfills
  // any shortfall (e.g. a bucket too small to meet its target).
  return [...shuffle(picked), ...practiceOrder(rest, seen)];
}

/** Draw a normalized set of questions matching the given filters. */
export async function drawQuestions(opts: DrawOptions): Promise<Question[]> {
  const { section, domains, skill, difficulty, mix, limit, exclude, seen, newerOnly } = opts;
  let stubs = (await listStubs(section, domains)).filter(isUsable);
  if (newerOnly) stubs = stubs.filter((s) => s.externalId);
  if (skill) stubs = stubs.filter((s) => s.skill === skill);
  if (difficulty) stubs = stubs.filter((s) => s.difficulty === difficulty);
  if (exclude?.size) stubs = stubs.filter((s) => !exclude.has(stubId(s)));

  const ordered =
    !difficulty && mix ? mixedOrder(stubs, mix, limit, seen) : practiceOrder(stubs, seen);

  // Overdraw a buffer to tolerate the odd failed detail fetch, then fetch
  // details concurrently (much faster for full 22–27 question modules).
  const picked = ordered.slice(0, Math.max(0, limit) + 6);
  const fetched = await Promise.all(picked.map((stub) => getQuestion(stub)));
  return fetched.filter((q): q is Question => !!q && !!q.stemHtml).slice(0, limit);
}

/** Fetch a single question by external_id (used for resume / direct lookup). */
export async function getQuestionByExternalId(
  externalId: string,
  section: Section,
): Promise<Question | null> {
  return getQuestion({
    questionId: externalId,
    externalId,
    ibn: null,
    section,
    domain: "",
    domainLabel: "",
    skill: "",
    skillLabel: "",
    difficulty: "M",
  });
}

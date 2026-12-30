'use client';

import React from 'react';
import { scaledSectionScore, sectionScoreRange, routeModule2, compositeScore } from '@/lib/scoring/curve';
import { isSectionEstimateMode, modulePretestIds, moduleRoutingStats, questionViewForSection } from '@/lib/practice/sessionLogic.mjs';
import { isValueCorrect, questionHasKey } from '@/lib/practice/grading.mjs';
import { recordDrillAttempt, revealDrillAnswer } from '@/lib/practice/drillAttempt.mjs';
import { estimateSection } from '@/lib/study/estimate.mjs';
import { enqueuePendingSession, flushPendingSessions } from '@/lib/practice/persistQueue.mjs';

// Client-side practice session. Shapes:
//  - drill / mock-m1: a single fixed set of real CB questions, scored on submit.
//  - mock-full: adaptive Module 1 -> (route) -> Module 2A/2B, scaled on the curve.
//  - study sets (config.study 'today' | 'check'): one mixed set across both
//    sections. 'today' is a drill; 'check' has no feedback until the end.
//  - mock-exam: a full SAT — R&W (full) -> 10-min break -> Math (full) -> composite.

const SessionContext = React.createContext(null);

export function usePracticeSession() {
  const ctx = React.useContext(SessionContext);
  if (!ctx) throw new Error('usePracticeSession must be used within PracticeSessionProvider');
  return ctx;
}

const EXAM_SECTIONS = ['rw', 'math'];

function isFullSection(mode) {
  return mode === 'mock-full' || mode === 'mock-exam';
}

// General practice ('drill') and spaced-repetition review ('review') share the
// same shape: a single set of questions with retry-until-correct answers where the
// first attempt is what counts toward stats and review scheduling.
function usesDrillSemantics(mode) {
  return mode === 'drill' || mode === 'review';
}

// Resumable in-progress session. Only drill-semantics sessions (targeted drills,
// tutor assignments and spaced-repetition review) are snapshotted to localStorage
// so a student who leaves mid-set can pick up exactly where they left off. Full
// modules / sections / exams are never resumable.
const SNAPSHOT_KEY = 'strix-active-session';

function loadSnapshot() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isResponseCorrect(question, response) {
  return isValueCorrect(question, response?.value);
}

// General practice ('drill') lets students retry until correct, but only the
// FIRST attempt counts. Unanswered items fall back to the stored value.
function drillResponseCorrect(question, response) {
  if (response?.firstValue != null) return !!response.firstCorrect;
  return isResponseCorrect(question, response);
}

function responseCorrect(mode, question, response) {
  return usesDrillSemantics(mode) ? drillResponseCorrect(question, response) : isResponseCorrect(question, response);
}

async function requestQuestions(params) {
  const res = await fetch(`/api/questions?${params.toString()}`);
  const json = await res.json();
  if (!json.success || !json.data?.questions?.length) {
    throw new Error(json.error || 'No questions were returned. Try a different filter.');
  }
  return json.data.questions;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Server-side grading: question payloads carry no answer key, so committed
// answers are checked (and, once committed for good, revealed) via
// POST /api/questions/grade. Retries transient failures before giving up.
async function gradeAttempts(attempts, reveal) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch('/api/questions/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attempts, reveal }),
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.error || 'Grading failed');
      return new Map((json.data?.results || []).map((r) => [r.id, r]));
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await sleep(700 * (attempt + 1));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Grading failed');
}

function mergeKeyIntoModules(modules, qid, key) {
  return modules.map((m) => ({
    ...m,
    questions: m.questions.map((q) => (q.id === qid ? { ...q, ...key } : q)),
  }));
}

// Grade + reveal every question that still lacks its key (used when a module /
// section is committed), returning modules whose questions carry correct /
// correctIds / rationaleHtml again — so the existing synchronous scoring,
// routing and report logic works unchanged downstream.
async function withAnswerKeys(modules, responses, mode, section) {
  const missing = modules.flatMap((m) => m.questions.filter((q) => !questionHasKey(q)));
  if (!missing.length) return modules;
  const attempts = missing.map((q) => ({
    id: q.id,
    section: q.section || section,
    value: storedValue(mode, responses[q.id]),
  }));
  const graded = await gradeAttempts(attempts, true);
  return modules.map((m) => ({
    ...m,
    questions: m.questions.map((q) => {
      const r = graded.get(q.id);
      return r?.key ? { ...q, ...r.key } : q;
    }),
  }));
}

// Drill: a flat, filtered set (category or single skill + difficulty).
async function fetchQuestions({ section, category, skill, difficulty, limit }) {
  const params = new URLSearchParams({ section, difficulty: difficulty ?? 'all', limit: String(limit) });
  if (category) params.set('category', category);
  if (skill) params.set('skill', skill);
  return requestQuestions(params);
}

// Review: spaced-repetition items due now for one section, each served as a new
// question on the same skill (or the original when none is left).
async function fetchReviewQuestions({ section }) {
  const res = await fetch(`/api/review/queue?section=${section}`);
  const json = await res.json();
  if (!json.success || !json.data?.questions?.length) {
    throw new Error(json.error || 'Nothing is due for review right now.');
  }
  return json.data.questions;
}

// A mixed study set across both sections: today's session or the starting check.
async function fetchStudySet({ study, minutes }) {
  const res = await fetch(`/api/study/session?kind=${study}&minutes=${minutes ?? 20}`);
  const json = await res.json();
  if (!json.success || !json.data?.questions?.length) {
    throw new Error(json.error || 'No questions were returned. Try again in a minute.');
  }
  return json.data.questions;
}

// Mock: a blueprinted full SAT module (domain-ordered, difficulty-ramped).
async function fetchModule({ section, profile = 'mixed', exclude }) {
  const params = new URLSearchParams({ section, mode: 'module', profile });
  if (exclude?.length) params.set('exclude', exclude.join(','));
  return requestQuestions(params);
}

// Official Bluebook form: the exact real-form module in published order.
async function fetchOfficialModule({ test, section, moduleKey }) {
  const params = new URLSearchParams({ section, mode: 'official', test: String(test), moduleKey });
  return requestQuestions(params);
}

// Strix Test: a fixed alternative full-SAT module, in Bluebook-like order.
async function fetchStrixModule({ test, section, moduleKey }) {
  const params = new URLSearchParams({ section, mode: 'strix', strixTest: String(test), moduleKey });
  return requestQuestions(params);
}

// Module 1 for a full section/exam: a fixed Strix test or real Bluebook form
// when one was picked, otherwise the calibrated synthetic question-bank module.
async function fetchModule1({ section, bluebookTest, strixTest }) {
  if (strixTest) return fetchStrixModule({ test: strixTest, section, moduleKey: 'm1' });
  if (bluebookTest) return fetchOfficialModule({ test: bluebookTest, section, moduleKey: 'm1' });
  return fetchModule({ section, profile: 'mixed' });
}

function buildReview(questions, responses, pretestIds = [], mode = null) {
  void pretestIds; // kept for call-site compatibility; all items are scored
  const review = questions.map((q) => {
    const r = responses[q.id];
    // In drill mode, surface the FIRST answer (and its correctness) so the review
    // reflects what counted toward stats, not the eventually-correct retry.
    const response = usesDrillSemantics(mode) && r ? { ...r, value: r.firstValue ?? r.value ?? null } : (r || null);
    // All items are scored (legacy pretest/unscored carve-out removed).
    return { question: q, response, isCorrect: responseCorrect(mode, q, r), isPretest: false };
  });
  const correct = review.filter((x) => x.isCorrect).length;
  const total = review.length;
  const byDomainMap = new Map();
  for (const x of review) {
    const e = byDomainMap.get(x.question.domain) || { domain: x.question.domain, label: x.question.domainLabel, correct: 0, total: 0 };
    e.total += 1;
    if (x.isCorrect) e.correct += 1;
    byDomainMap.set(x.question.domain, e);
  }
  return { correct, total, accuracy: total ? Math.round((correct / total) * 100) : 0, byDomain: [...byDomainMap.values()], review };
}

// Tag each review item with its source module (key + display label) so reports
// can group the question list by module. Single-module sessions (drills) stay
// one group and render without headers.
function withModuleLabels(review, modules) {
  const byQid = new Map();
  for (const m of modules) for (const q of m.questions) byQid.set(q.id, { module: m.key, moduleLabel: m.label });
  return review.map((item) => ({ ...item, ...(byQid.get(item.question.id) || {}) }));
}

function moduleScoreStats(state) {
  return state.modules.map((m) => {
    const result = buildReview(m.questions, state.responses, state.pretestIds, state.mode);
    return { correct: result.correct, total: result.total };
  });
}

// Snapshot a finished section (used for the full-exam composite report).
function sectionSnapshot(state) {
  const allQs = state.modules.flatMap((m) => m.questions);
  const base = buildReview(allQs, state.responses, state.pretestIds, state.mode);
  const modules = moduleScoreStats(state);
  const scaledRange = sectionScoreRange(base.correct, base.total, {
    section: state.section,
    routedEasy: state.m2Variant === 'easy',
    test: state.config?.bluebookTest ?? null,
    modules,
  });
  return { ...base, review: withModuleLabels(base.review, state.modules), section: state.section, scaled: scaledRange.estimate, scaledRange, m2Variant: state.m2Variant };
}

// Effective stored value for a question (drill records the first attempt).
function storedValue(mode, response) {
  return (usesDrillSemantics(mode) ? (response?.firstValue ?? response?.value) : response?.value) ?? null;
}
function hasAnswer(mode, response) {
  const v = storedValue(mode, response);
  return v != null && String(v).trim() !== '';
}

// Persist a finalized section to the Vercel server (non-blocking).
// `times` maps question id -> milliseconds on screen (see timingRef).
// Skipped (unanswered) questions are excluded from the score, accuracy and the
// persisted per-question rows so they never count toward stats. The scaled score
// (mocks only) is still computed over the whole section, since an unanswered SAT
// question loses points.
/** Saves a finished session. Resolves to its saved id per section (null if it's queued). */
async function persistSession(state, times = {}) {
  const sections = [...new Set(state.modules.flatMap((m) => m.questions.map((q) => q.section)))];
  if (!state.config?.study) return { [state.section]: await persistSection(state, times) };
  // A mixed set is saved as one session per section, which is how history,
  // scores and Review are kept.
  const ids = await Promise.all(sections.map((section) => persistSection({
    ...state,
    section,
    modules: state.modules.map((m) => ({ ...m, questions: m.questions.filter((q) => q.section === section) })),
  }, times)));
  return Object.fromEntries(sections.map((section, i) => [section, ids[i]]));
}

const checkItems = (state, section) => state.modules
  .flatMap((m) => m.questions)
  .filter((q) => q.section === section)
  .map((q) => ({ difficulty: q.difficulty, type: q.type, isCorrect: isResponseCorrect(q, state.responses[q.id]) }));

/** The starting check's rough range for one section; null for any other session, or a section left blank. */
const checkEstimate = (state, section) => (state.config?.study === 'check'
  && state.modules.some((m) => m.questions.some((q) => q.section === section && state.responses[q.id]?.value))
  ? estimateSection(checkItems(state, section), state.config.known?.[section] ?? null)
  : null);

async function persistSection(state, times) {
  try {
    const all = state.modules.flatMap((m) => m.questions.map((q) => ({ q, moduleKey: m.key })));
    if (!all.length) return;
    // Whole section (skipped items count as wrong) — drives the scaled score.
    const full = buildReview(all.map((x) => x.q), state.responses, state.pretestIds, state.mode);
    const moduleScores = moduleScoreStats(state);
    const scaled = isSectionEstimateMode(state.mode)
      ? scaledSectionScore(full.correct, full.total, state.m2Variant === 'easy', state.section, state.config?.bluebookTest ?? null, moduleScores)
      : null;
    // Answered questions only — drives score / accuracy and what we store.
    const answered = all.filter(({ q }) => hasAnswer(state.mode, state.responses[q.id]));
    if (!answered.length) return;
    const base = buildReview(answered.map((x) => x.q), state.responses, state.pretestIds, state.mode);
    const questions = answered.map(({ q, moduleKey }, i) => {
      const r = state.responses[q.id];
      return {
        external_id: q.id,
        review_of: q.reviewOf ?? null,
        section: q.section,
        domain: q.domain,
        skill: q.skill,
        difficulty: q.difficulty,
        ordinal: i,
        module: moduleKey,
        // Strip any legacy pretest flag so persisted reviews never show Unscored.
        snapshot: { ...q, pretest: false, reviewOf: undefined, teach: undefined, missReason: r?.missReason ?? undefined },
        guessed: r?.guessed || undefined,
        value: storedValue(state.mode, r),
        is_correct: responseCorrect(state.mode, q, r),
        time_ms: times[q.id] != null ? Math.round(times[q.id]) : null,
        flagged: !!r?.flagged,
      };
    });
    const isExam = state.mode === 'mock-exam';
    // A full SAT completes once, via PATCH /api/assignments after both halves are
    // saved — so its halves must NOT carry assignmentId (which would auto-complete
    // the assignment here, twice and without the composite). Single sessions keep
    // it. assignmentId: undefined is dropped by JSON.stringify.
    const persistConfig = { ...(state.config || {}), ...(isExam ? { exam: true, assignmentId: undefined } : {}) };
    const estimate = checkEstimate(state, state.section);
    const payload = {
      // 'mock-exam' isn't a DB mode; each section persists as a full section.
      // Neither is 'check': it is saved as a drill, marked by config.study.
      mode: isExam ? 'mock-full' : state.mode === 'check' ? 'drill' : state.mode,
      section: state.section,
      config: { ...persistConfig, ...(state.config?.study ? { section: state.section } : {}), ...(estimate ? { estimate } : {}) },
      score_correct: base.correct,
      score_total: base.total,
      accuracy: base.accuracy,
      scaled_score: scaled,
      questions,
    };
    // Durable submit: retry transient failures here, then queue the payload for
    // a later flush — a finished test must never be lost to a network drop.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch('/api/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (json?.success) return json.data?.id ?? null;
        if (res.status === 400) return null; // invalid payload — retrying can't help
      } catch {
        /* network error — retry below */
      }
      if (attempt < 2) await sleep(1200 * (attempt + 1));
    }
    enqueuePendingSession(payload);
    return null;
  } catch {
    /* building the payload failed; nothing recoverable to queue */
    return null;
  }
}

// A full SAT that fulfilled a tutor assignment completes once, after both halves
// are saved — linking both half-sessions and the composite 400–1600. Best-effort:
// a hiccup here never blocks the exam report.
async function completeExamAssignment(state, results) {
  const assignmentId = state.config?.assignmentId;
  if (!assignmentId) return;
  const rw = results.find((r) => r.section === 'rw');
  const math = results.find((r) => r.section === 'math');
  if (!rw?.sessionId || !math?.sessionId) return;
  try {
    await fetch('/api/assignments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: assignmentId,
        rwSessionId: rw.sessionId,
        mathSessionId: math.sessionId,
        scaled: compositeScore(rw.scaled, math.scaled),
      }),
    });
  } catch { /* best-effort */ }
}

const EMPTY = {
  status: 'idle', // idle | loading | active | submitted | error
  phase: 'drill', // drill | m1 | review | m2 | done
  mode: null,
  section: null,
  config: null,
  modules: [], // [{ key, label, variant, questions }]
  activeModuleIndex: 0,
  responses: {}, // questionId -> { value, flagged, firstValue?, firstCorrect?, tried?, solved? }
  pretestIds: [], // unscored question ids for the current section
  index: 0,
  error: null,
  startedAt: null,
  m2Variant: null, // 'easy' | 'hard'
  exam: null, // { sections, index, results: [sectionSnapshot] } for a full SAT
};

/** Module 1 is done but Module 2 didn't load. */
function canRetryModule2(s) {
  return s.status === 'error' && s.phase === 'm2' && s.modules.length === 1;
}

export function PracticeSessionProvider({ children }) {
  const [state, setState] = React.useState(EMPTY);
  // Always-fresh snapshot of state for use inside event handlers.
  const stateRef = React.useRef(state);
  stateRef.current = state;

  // Per-question time on screen. Mock modes accumulate total dwell across
  // revisits; general practice (drill) freezes at the first answer click, so the
  // stored value is time-to-first-answer.
  const timingRef = React.useRef({ currentId: null, shownAt: null, byId: {}, frozen: new Set() });
  const resetTiming = () => { timingRef.current = { currentId: null, shownAt: null, byId: {}, frozen: new Set() }; };
  const flushTiming = (now) => {
    const t = timingRef.current;
    if (t.currentId && t.shownAt != null && !t.frozen.has(t.currentId)) {
      t.byId[t.currentId] = (t.byId[t.currentId] || 0) + (now - t.shownAt);
    }
    t.shownAt = null;
  };
  // Drill: close out time-to-first-answer and stop counting further retry time.
  const freezeTiming = (qid) => {
    const t = timingRef.current;
    if (t.currentId === qid && t.shownAt != null && !t.frozen.has(qid)) {
      t.byId[qid] = (t.byId[qid] || 0) + (Date.now() - t.shownAt);
    }
    t.frozen.add(qid);
  };
  const finalizeTimes = () => { flushTiming(Date.now()); return { ...timingRef.current.byId }; };

  const start = React.useCallback(async (config) => {
    const mode = config.mode ?? 'drill';
    const isExam = mode === 'mock-exam';
    const section = isExam ? EXAM_SECTIONS[0] : config.section;
    // Tag a full SAT's two persisted halves with one id so "Practice Tests"
    // can pair them back into a single test (composite 400–1600).
    const examId = isExam ? (globalThis.crypto?.randomUUID?.() ?? `exam-${Date.now()}`) : null;
    const sessionConfig = isExam ? { ...config, examId } : config;
    resetTiming();
    setState({
      ...EMPTY,
      status: 'loading',
      mode,
      section,
      config: sessionConfig,
      exam: isExam ? { sections: EXAM_SECTIONS, index: 0, results: [], examId } : null,
    });
    try {
      const isDrill = mode === 'drill';
      const isReview = mode === 'review';
      let questions;
      if (config.study) {
        questions = await fetchStudySet(config);
      } else if (isReview) {
        questions = await fetchReviewQuestions({ section });
      } else if (isDrill) {
        questions = await fetchQuestions({
          section,
          category: config.category,
          skill: config.skill,
          difficulty: config.difficulty,
          limit: config.count ?? 10,
        });
      } else if (mode === 'mock-m1' && (config.moduleKey === 'easy' || config.moduleKey === 'hard') && config.bluebookTest) {
        // A single Module 2A/2B is only defined by an official Bluebook form.
        questions = await fetchOfficialModule({ test: config.bluebookTest, section, moduleKey: config.moduleKey });
      } else {
        questions = await fetchModule1({ section, bluebookTest: config.bluebookTest, strixTest: config.strixTest });
      }
      const moduleLabel = config.study === 'check' ? 'Starting check'
        : config.study === 'today' ? 'Today’s session'
        : isDrill ? 'Drill' : isReview ? 'Review'
        : mode === 'mock-m1' && config.moduleKey === 'easy' ? 'Module 2A'
        : mode === 'mock-m1' && config.moduleKey === 'hard' ? 'Module 2B'
        : 'Module 1';
      setState((s) => ({
        ...s,
        status: 'active',
        phase: isFullSection(mode) ? 'm1' : 'drill',
        modules: [{ key: 'm1', label: moduleLabel, variant: null, questions }],
        pretestIds: usesDrillSemantics(mode) ? [] : modulePretestIds(questions),
        activeModuleIndex: 0,
        index: 0,
        responses: {},
        startedAt: Date.now(),
      }));
    } catch (err) {
      setState((s) => ({ ...s, status: 'error', error: err instanceof Error ? err.message : 'Failed to load questions' }));
    }
  }, []);

  // The student's own note on an answer: why they missed it, or that they guessed.
  const noteAnswer = React.useCallback((patch) => updateResponse(patch), []);

  const updateResponse = (patch) =>
    setState((s) => {
      const q = s.modules[s.activeModuleIndex]?.questions[s.index];
      if (!q) return s;
      const prev = s.responses[q.id] || {};
      return { ...s, responses: { ...s.responses, [q.id]: { ...prev, ...patch } } };
    });

  const setValue = React.useCallback((value) => updateResponse({ value }), []);
  // Drill grid-in: typed but not checked yet, so it isn't an answer.
  const setDraft = React.useCallback((draft) => updateResponse({ draft }), []);

  // Drill answers: immediate-check, retry-until-correct. Records the first attempt's
  // correctness (stats), tracks wrong picks so they lock out, and only sets
  // `solved` (which ungates Next) when the answer is right. Served
  // questions carry no answer key, so correctness comes from the grading API;
  // review snapshots still carry their key and check locally.
  const checkingRef = React.useRef(new Set());

  const patchDrillResponse = React.useCallback((qid, change, key) => {
    setState((s) => ({
      ...s,
      // Solving or revealing discloses the key (rationale) — fold it into the question.
      modules: key ? mergeKeyIntoModules(s.modules, qid, key) : s.modules,
      responses: { ...s.responses, [qid]: change(s.responses[qid] || {}) },
    }));
  }, []);

  // Grade one drill value. `change(isCorrect)` returns the response update.
  // Resolves false when the server couldn't grade, so the student can retry.
  const gradeDrill = React.useCallback(async (q, value, reveal, change) => {
    if (questionHasKey(q)) {
      patchDrillResponse(q.id, change(isValueCorrect(q, value)), null);
      return true;
    }
    if (checkingRef.current.has(q.id)) return true;
    checkingRef.current.add(q.id);
    try {
      const section = q.section || stateRef.current.section;
      const res = (await gradeAttempts([{ id: q.id, section, value }], reveal)).get(q.id);
      if (res?.correct == null || (reveal && !res.key)) return false;
      patchDrillResponse(q.id, change(!!res.correct), res.key || null);
      return true;
    } catch {
      return false;
    } finally {
      checkingRef.current.delete(q.id);
    }
  }, [patchDrillResponse]);

  const answerDrill = React.useCallback(async (value) => {
    const cur = stateRef.current;
    const q = cur.modules[cur.activeModuleIndex]?.questions[cur.index];
    const r = cur.responses[q?.id] || {};
    if (!q || r.solved || r.revealed) return true;
    // Freeze time-to-first-answer on the first try.
    if (r.firstValue == null) freezeTiming(q.id);
    return gradeDrill(q, value, false, (isCorrect) => (prev) => recordDrillAttempt(prev, value, isCorrect));
  }, [gradeDrill]);

  // Grid-ins can't be solved by elimination, so a missed one can be given up on.
  const showDrillAnswer = React.useCallback(async () => {
    const cur = stateRef.current;
    const q = cur.modules[cur.activeModuleIndex]?.questions[cur.index];
    const r = cur.responses[q?.id] || {};
    if (!q || r.firstValue == null) return true;
    return gradeDrill(q, r.firstValue, true, () => revealDrillAnswer);
  }, [gradeDrill]);

  const toggleFlag = React.useCallback(() =>
    setState((s) => {
      const q = s.modules[s.activeModuleIndex]?.questions[s.index];
      if (!q) return s;
      const prev = s.responses[q.id] || {};
      return { ...s, responses: { ...s.responses, [q.id]: { ...prev, flagged: !prev.flagged } } };
    }), []);

  // "I've done this already": permanently ban the current question and swap in a
  // fitting replacement at the same index. Review sessions are not eligible
  // (those items are deliberately re-shown for spaced repetition).
  const dismissAndReplace = React.useCallback(async () => {
    const s = stateRef.current;
    if (s.status !== 'active' || s.mode === 'review') {
      return { ok: false, error: 'This question can’t be replaced right now.' };
    }
    const mod = s.modules[s.activeModuleIndex];
    const q = mod?.questions[s.index];
    if (!q) return { ok: false, error: 'No active question.' };

    const sessionIds = s.modules.flatMap((m) => m.questions.map((x) => x.id));
    const wasPretest = !!q.pretest || (s.pretestIds || []).includes(q.id);

    try {
      const res = await fetch('/api/questions/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: q.id,
          section: q.section || s.section,
          domain: q.domain || undefined,
          skill: s.config?.skill || undefined,
          difficulty: q.difficulty || undefined,
          type: q.type || undefined,
          exclude: sessionIds,
          pretest: wasPretest,
          drill: s.mode === 'drill',
        }),
      });
      const json = await res.json().catch(() => null);
      if (!json?.success || !json.data?.question) {
        return { ok: false, error: json?.error || 'No similar question left to swap in.' };
      }
      const nextQ = json.data.question;

      setState((prev) => {
        const m = prev.modules[prev.activeModuleIndex];
        if (!m || m.questions[prev.index]?.id !== q.id) return prev;
        const questions = m.questions.map((qq, i) => (i === prev.index ? nextQ : qq));
        const modules = prev.modules.map((mm, mi) =>
          mi === prev.activeModuleIndex ? { ...mm, questions } : mm,
        );
        const responses = { ...prev.responses };
        delete responses[q.id];
        let pretestIds = prev.pretestIds || [];
        if (pretestIds.includes(q.id)) {
          pretestIds = pretestIds.map((id) => (id === q.id ? nextQ.id : id));
        } else if (nextQ.pretest) {
          pretestIds = [...pretestIds, nextQ.id];
        }
        return { ...prev, modules, responses, pretestIds };
      });

      // Reset dwell timing for the new question in this slot.
      const t = timingRef.current;
      t.frozen.delete(q.id);
      delete t.byId[q.id];
      if (t.currentId === q.id) {
        t.currentId = nextQ.id;
        t.shownAt = Date.now();
      }
      checkingRef.current.delete(q.id);

      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to replace question' };
    }
  }, []);

  const goTo = React.useCallback((i) =>
    setState((s) => {
      const len = s.modules[s.activeModuleIndex]?.questions.length ?? 0;
      return { ...s, index: Math.max(0, Math.min(len - 1, i)) };
    }), []);
  const next = React.useCallback(() =>
    setState((s) => {
      const len = s.modules[s.activeModuleIndex]?.questions.length ?? 0;
      return { ...s, index: Math.min(len - 1, s.index + 1) };
    }), []);
  const prev = React.useCallback(() => setState((s) => ({ ...s, index: Math.max(0, s.index - 1) })), []);

  const submit = React.useCallback(() => {
    setState((s) => ({ ...s, status: 'submitted', phase: 'done' }));
  }, []);
  const reset = React.useCallback(() => { resetTiming(); setState(EMPTY); }, []);

  // ---- resumable snapshot (drill / review / assignment sessions only) ----
  // `resumable` is a lightweight summary of the saved snapshot for the dashboard
  // banner; the full snapshot lives in localStorage and is read on resume.
  const [resumable, setResumable] = React.useState(null);

  const writeSnapshot = React.useCallback((s) => {
    if (!usesDrillSemantics(s.mode) || s.status !== 'active') return;
    const questions = s.modules?.[0]?.questions || [];
    if (!questions.length) return;
    const snap = {
      mode: s.mode,
      section: s.section,
      config: s.config || null,
      label: s.modules[0]?.label || null,
      questions,
      responses: s.responses,
      pretestIds: s.pretestIds || [],
      index: s.index,
      startedAt: s.startedAt,
    };
    try { window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap)); } catch { /* quota / unavailable */ }
    const answered = questions.filter((q) => hasAnswer(s.mode, s.responses[q.id])).length;
    setResumable({ mode: s.mode, section: s.section, category: s.config?.category ?? null, skill: s.config?.skill ?? null, study: s.config?.study ?? null, label: snap.label, answered, total: questions.length });
  }, []);

  const clearSnapshot = React.useCallback(() => {
    try { window.localStorage.removeItem(SNAPSHOT_KEY); } catch { /* unavailable */ }
    setResumable(null);
  }, []);

  // Deliver any sessions whose submit failed earlier (offline finish, crash):
  // flush the pending queue on load and whenever connectivity returns.
  React.useEffect(() => {
    const flush = () => { flushPendingSessions().catch(() => {}); };
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, []);

  // Surface any snapshot left over from a previous visit (tab close / reload) so
  // the dashboard can offer to resume it.
  React.useEffect(() => {
    const snap = loadSnapshot();
    if (!snap?.questions?.length) return;
    const answered = snap.questions.filter((q) => hasAnswer(snap.mode, snap.responses?.[q.id])).length;
    setResumable({ mode: snap.mode, section: snap.section, category: snap.config?.category ?? null, skill: snap.config?.skill ?? null, study: snap.config?.study ?? null, label: snap.label, answered, total: snap.questions.length });
  }, []);

  // Keep the snapshot current while an eligible session is in progress, so it's
  // saved even if the student closes the tab without using Exit.
  React.useEffect(() => {
    if (state.status === 'active' && usesDrillSemantics(state.mode)) writeSnapshot(stateRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status, state.mode, state.responses, state.index]);

  // Restore a saved session into active state. Returns the snapshot (so the caller
  // can navigate to the right question screen) or null if none is resumable.
  const resume = React.useCallback(() => {
    const snap = loadSnapshot();
    if (!snap?.questions?.length) { clearSnapshot(); return null; }
    resetTiming();
    setState({
      ...EMPTY,
      status: 'active',
      phase: 'drill',
      mode: snap.mode,
      section: snap.section,
      config: snap.config,
      modules: [{ key: 'm1', label: snap.label || (snap.mode === 'review' ? 'Review' : 'Drill'), variant: null, questions: snap.questions }],
      pretestIds: snap.pretestIds || [],
      activeModuleIndex: 0,
      index: Math.min(snap.index || 0, snap.questions.length - 1),
      responses: snap.responses || {},
      startedAt: snap.startedAt || Date.now(),
    });
    return snap;
  }, [clearSnapshot]);

  // Leave a session early. Drill / review / assignment sessions keep their saved
  // snapshot so they can be resumed from the dashboard; full modules / sections /
  // exams save nothing at all. Then return home.
  const exitSession = React.useCallback((go) => {
    const s = stateRef.current;
    if (usesDrillSemantics(s.mode)) writeSnapshot(s);
    reset();
    if (go) go('dashboard');
  }, [reset, writeSnapshot]);

  // End the active module. Committed answers are graded server-side first and
  // the answer key hydrated into state (served questions carry none), so the
  // synchronous scoring/routing below works unchanged. Full-section M1 ->
  // route + load M2 immediately. Otherwise the section is done: advance the
  // exam, or finalize the report.
  const finishModule = React.useCallback(async (go) => {
    const s = stateRef.current;
    // Module 2 failed to load earlier: Module 1 is still here, so load it again.
    const retryingM2 = canRetryModule2(s);
    // Grading failed after retries: keep the student's work answerable — never
    // abandon a module to a transient network failure. Submitting retries.
    const revertToActive = () => {
      setState((prev) => ({ ...prev, status: 'active', phase: retryingM2 ? 'm1' : s.phase }));
      window.alert("We couldn't submit right now. Check your connection and try again.");
    };

    if (isFullSection(s.mode) && (s.phase === 'm1' || retryingM2)) {
      flushTiming(Date.now()); // stop counting M1's last question while Module 2 loads
      setState((prev) => ({ ...prev, status: 'loading', phase: 'm2' }));
      let hydratedModules;
      try {
        hydratedModules = await withAnswerKeys(s.modules, s.responses, s.mode, s.section);
      } catch {
        revertToActive();
        return;
      }
      const m1 = hydratedModules[0];
      const routing = moduleRoutingStats(m1.questions, s.responses, s.pretestIds, isResponseCorrect);
      const variant = routeModule2(routing.correct, routing.total);
      setState((prev) => ({ ...prev, status: 'loading', phase: 'm2', modules: hydratedModules, m2Variant: variant }));
      try {
        const bluebookTest = s.config?.bluebookTest;
        const strixTest = s.config?.strixTest;
        const moduleKey = variant === 'hard' ? 'hard' : 'easy';
        let all;
        if (strixTest) {
          all = await fetchStrixModule({ test: strixTest, section: s.section, moduleKey });
        } else if (bluebookTest) {
          all = await fetchOfficialModule({ test: bluebookTest, section: s.section, moduleKey });
        } else {
          all = await fetchModule({
            section: s.section,
            profile: variant === 'hard' ? 'hard' : 'easy',
            exclude: m1.questions.map((q) => q.id),
          });
        }
        // Belt-and-suspenders: drop any id already in Module 1 (server already excludes).
        const m1Ids = new Set(m1.questions.map((q) => q.id));
        const questions = (all || []).filter((q) => !m1Ids.has(q.id));
        setState((prev) => ({
          ...prev,
          status: 'active',
          phase: 'm2',
          modules: [...prev.modules.slice(0, 1), { key: 'm2', label: 'Module 2', variant, questions }],
          pretestIds: [...prev.pretestIds, ...modulePretestIds(questions)],
          activeModuleIndex: 1,
          index: 0,
        }));
        go(questionViewForSection(s.section), { kind: 'module' });
      } catch (err) {
        setState((prev) => ({ ...prev, status: 'error', error: err instanceof Error ? err.message : 'Failed to load Module 2' }));
      }
      return;
    }

    // Section complete: reveal the key for everything, then score locally.
    setState((prev) => ({ ...prev, status: 'loading' }));
    let modules;
    try {
      modules = await withAnswerKeys(s.modules, s.responses, s.mode, s.section);
    } catch {
      revertToActive();
      return;
    }
    const hydrated = { ...s, modules };

    if (s.exam) {
      const { [s.section]: sessionId } = await persistSession(hydrated, finalizeTimes());
      const snapshot = { ...sectionSnapshot(hydrated), sessionId };
      const nextIndex = s.exam.index + 1;
      const results = [...s.exam.results, snapshot];
      if (nextIndex < s.exam.sections.length) {
        setState((prev) => ({ ...prev, status: 'submitted', phase: 'done', modules, exam: { ...prev.exam, index: nextIndex, results } }));
        go('exam-break');
      } else {
        setState((prev) => ({ ...prev, status: 'submitted', phase: 'done', modules, exam: { ...prev.exam, results } }));
        completeExamAssignment(s, results); // best-effort; full SAT completes once, here
        go('exam-report');
      }
      return;
    }

    // The report can tag misses once it knows where they were saved.
    persistSession(hydrated, finalizeTimes()).then((savedIds) => {
      setState((prev) => (prev.status === 'submitted' && prev.startedAt === s.startedAt ? { ...prev, savedIds } : prev));
    });
    if (usesDrillSemantics(s.mode)) clearSnapshot();
    setState((prev) => ({ ...prev, status: 'submitted', phase: 'done', modules }));
    go('score-report');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Full SAT: after the break, load Module 1 of the next section.
  const startExamNextSection = React.useCallback(async (go) => {
    const s = stateRef.current;
    if (!s.exam) return;
    const section = s.exam.sections[s.exam.index];
    setState((prev) => ({ ...prev, status: 'loading', section }));
    try {
      const questions = await fetchModule1({
        section,
        bluebookTest: s.config?.bluebookTest,
        strixTest: s.config?.strixTest,
      });
      setState((prev) => ({
        ...prev,
        status: 'active',
        phase: 'm1',
        section,
        modules: [{ key: 'm1', label: 'Module 1', variant: null, questions }],
        pretestIds: modulePretestIds(questions),
        activeModuleIndex: 0,
        index: 0,
        responses: {},
        m2Variant: null,
        startedAt: Date.now(),
      }));
      go(section === 'math' ? 'math-question' : 'rw-question', { kind: 'module' });
    } catch (err) {
      setState((prev) => ({ ...prev, status: 'error', error: err instanceof Error ? err.message : 'Failed to load the next section' }));
    }
  }, []);

  // ---- derived ----
  const activeModule = state.modules[state.activeModuleIndex] || null;
  const questions = activeModule?.questions || [];
  const current = questions[state.index] || null;
  const answeredCount = questions.filter((q) => state.responses[q.id]?.value).length;

  // Track which question screen is showing; flush the previous one's dwell time
  // and start the clock on the new one. (Drill freezes separately at first answer.)
  React.useEffect(() => {
    const id = current?.id ?? null;
    const t = timingRef.current;
    if (t.currentId !== id) {
      flushTiming(Date.now());
      t.currentId = id;
      t.shownAt = id ? Date.now() : null;
    }
  }, [current?.id]);

  const buildResult = (qs) => buildReview(qs, state.responses, state.pretestIds, state.mode);

  const moduleResult = React.useCallback((i) => {
    const m = state.modules[i];
    return m ? buildResult(m.questions) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.modules, state.responses, state.pretestIds]);

  const result = React.useMemo(() => {
    const allQs = state.modules.flatMap((m) => m.questions);
    if (!allQs.length) return null;
    const base = buildResult(allQs);
    const routedEasy = state.m2Variant === 'easy';
    const modules = moduleScoreStats(state);
    const scaledRange = isSectionEstimateMode(state.mode)
      ? sectionScoreRange(base.correct, base.total, { section: state.section, routedEasy, test: state.config?.bluebookTest ?? null, modules })
      : null;
    return {
      ...base,
      review: withModuleLabels(base.review, state.modules),
      section: state.section,
      mode: state.mode,
      scaled: scaledRange?.estimate ?? null,
      scaledRange,
      routedEasy,
      m2Variant: state.m2Variant,
      savedIds: state.savedIds ?? {},
      estimates: state.config?.study === 'check'
        ? { rw: checkEstimate(state, 'rw'), math: checkEstimate(state, 'math') }
        : null,
      elapsedMs: state.startedAt ? Date.now() - state.startedAt : 0,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.modules, state.responses, state.pretestIds, state.mode, state.section, state.m2Variant, state.startedAt, state.savedIds]);

  const value = {
    status: state.status,
    phase: state.phase,
    mode: state.mode,
    section: state.section,
    config: state.config,
    error: state.error,
    index: state.index,
    m2Variant: state.m2Variant,
    exam: state.exam,
    activeModule,
    questions,
    responses: state.responses,
    current,
    answeredCount,
    result,
    moduleResult,
    start,
    setValue,
    setDraft,
    noteAnswer,
    answerDrill,
    showDrillAnswer,
    toggleFlag,
    dismissAndReplace,
    goTo,
    next,
    prev,
    submit,
    finishModule,
    canRetryModule2: canRetryModule2(state),
    startExamNextSection,
    reset,
    exitSession,
    resumable,
    resume,
    discardResumable: clearSnapshot,
    isResponseCorrect,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export default PracticeSessionProvider;

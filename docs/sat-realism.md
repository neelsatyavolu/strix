# Digital SAT realism — spec, implementation audit & roadmap

**Audience:** any engineer/agent working on practice-test generation, scoring, or a
future full-SAT mode. This is the single source of truth for *how the real digital
SAT is built* and *how faithfully this app reproduces it*.

> **Rule for anyone editing test logic: do not assume how the SAT works — verify
> against the cited sources below (or re-research).** Every factual claim here is
> tagged ✅ **CB-stated** (officially published by College Board) or ⚠️ **observed**
> (community/prep-derived, consistent but not officially documented). Treat ⚠️ items
> as conventions, not guarantees.

Last verified: **2026-12** against the sources in [§6](#6-sources). Structure and timing are unchanged for
2026-27. Bluebook currently carries SAT Practice Tests 4–11; there is no Test 12 (the fall 2026 additions were
PSAT/NMSQT, PSAT 10 and PSAT 8/9 tests).

---

## 1. The real digital SAT (verified spec)

Administered in College Board's **Bluebook** app. Two sections, each section is
**two-stage module-adaptive**.

### Structure & timing — ✅ CB-stated
| Section | Questions | Modules | Time/module | Total |
|---|---|---|---|---|
| Reading & Writing (R&W) | 54 | 2 × 27 | 32 min | 64 min |
| Math | 44 | 2 × 22 | 35 min | 70 min |

- **One 10-minute break** between the R&W section and the Math section. **No break
  between the two modules** within a section. ✅
- **Adaptivity is at the module level, not per question.** Module 1 is a broad mix of
  easy/medium/hard; performance on Module 1 routes the student to an easier or harder
  Module 2. Routing happens **independently per section** (R&W stage-1 → R&W stage-2;
  Math stage-1 → Math stage-2). ✅
- **Embedded pretest (unscored) questions:** "a small number" per module, scattered and
  indistinguishable from scored items. ✅ The specific **2-per-module** split (R&W
  25 scored + 2; Math 20 scored + 2) is ⚠️ observed, not CB-published — CB publishes only
  the 54/44 totals and the phrase "small number."

### Scoring — ✅ CB-stated
- **Total 400–1600** = R&W section score (**200–800**) + Math section score (**200–800**).
- CB uses unpublished per-form **IRT equating**; exact raw→scaled tables are not public.

### R&W content & ordering — ✅ CB-stated (order is published verbatim)
- Four domains. Within a module they appear in this **fixed order**, with the CB
  `skill_cd` codes (verified against the live qbank API) the app sorts on:
  1. **Craft and Structure** `CAS` (≈28%) — Words in Context `WIC` → Text Structure & Purpose `TSP` → Cross-Text Connections `CTC`
  2. **Information and Ideas** `INI` (≈26%) — Central Ideas & Details `CID` → Command of Evidence `COE` → Inferences `INF`
  3. **Standard English Conventions** `SEC` (≈26%) — Boundaries `BOU`, Form/Structure/Sense `FSS`
  4. **Expression of Ideas** `EOI` (≈20%) — Transitions `TRA` → Rhetorical Synthesis `SYN`
  - ⚠️ Command of Evidence is a **single** `COE` code — Textual vs Quantitative is a
    framework sub-distinction not exposed by the API (infer from a table/graph in the stimulus).
- Within Craft, Information, and Expression: questions are **grouped by skill and arranged
  easiest → hardest**. **Standard English Conventions is ordered by difficulty only**
  (not skill-grouped). The ramp **resets at each domain boundary**.
- **One short passage per question** (25–150 words). Cross-Text Connections uses a paired
  passage but still one question. There are **no** long multi-question shared passages
  (that was the paper SAT). ✅
- Per-domain **counts vary test-to-test** within the published % ranges; the percentage is
  the stable target, the exact count is not fixed. ✅ (per-module split below is ⚠️ derived)

#### Module difficulty mix — ✅ measured from 7 real Bluebook forms per section (no official % published)
CB never publishes an E/M/H *percentage* for any module — only "broad mix of easy, medium, and
hard." We measured it directly from the per-question difficulty tags of **7 official Bluebook
forms (Tests 4–10)**, both sections: R&W 27×3×7 = 567 items, Math 22×3×7 = 462 items. The pattern
is **consistent across all 7 forms** (Module 1 is medium-heavy on every one).

| Module | Reading & Writing (E/M/H) | Math (E/M/H) |
|---|---|---|
| **1 — baseline (`mixed`)** | 24.3 / **58.2** / 17.5 | 27.3 / **44.8** / 27.9 |
| **2A — easy (`easy`)** | **64.0** / 28.6 / 7.4 | **64.9** / 27.9 / 7.1 |
| **2B — hard (`hard`)** | 4.8 / 21.2 / **74.1** | 10.4 / 24.7 / **64.9** |

Key correction: the **raw question bank** is near-uniform (R&W 35/33/32 by `listStubs.difficulty`),
but **real operational forms are NOT** — Module 1 is deliberately built medium-heavy and the
adaptive modules skew sharply. The bank distribution is a red herring for module assembly; trust
the form-measured numbers. R&W and Math differ enough (Math M1 carries ~10pts more Hard; Math's
hard module is less extreme than R&W's) that `PROFILE_WEIGHTS` is **keyed by section**, rounded to:
`rw` 24/58/18 · 64/29/7 · 5/21/74 and `math` 27/45/28 · 65/28/7 · 10/25/65. To re-measure: parse a
Bluebook "test questions with difficulty" export (cols: Domain, Skill, Difficulty 1=E/2=M/3=H,
`SAT{n} {RW|M} {module}.{q}`) and pool by the module index.

### Math content & ordering — ✅ CB-stated
- Four domains, each appears in every module: **Algebra (≈35%)**, **Advanced Math (≈35%)**,
  **Problem-Solving & Data Analysis (≈15%)**, **Geometry & Trigonometry (≈15%)**.
- **Ordered easiest → hardest across the module, domains interleaved** (NOT domain-grouped). ✅
- ~75% multiple-choice, ~25% **student-produced response (SPR / grid-in)**, **mixed through the
  difficulty ramp**, not clustered at the end — ✅ measured on Bluebook 4–11 (e.g. Test 11 Math
  Module 1 has grid-ins at Q3, 4, 7, 15 and 21).
- **Desmos graphing calculator** embedded and available for the **entire** math section
  (both modules); **reference/formula sheet** on every math question; BYO approved
  calculator also allowed. No calculator on R&W. ✅

### Bluebook behavior & tools — ✅ CB-stated (except where noted)
- **Navigation:** free movement back/forward within the active module, change answers,
  "Mark for Review," jump via Question Menu — **until the timer expires**. ✅
- **Once you move on from a module you cannot return to it.** ✅
- **Timer hits 0:** Bluebook auto-advances. ⚠️ observed — CB only states you can't return
  after moving on.
- Tools: countdown **timer** (hideable until 5 min left), **Mark for Review**, **answer
  eliminator**, **highlighter + notes**, **Desmos**, **reference sheet**, line reader, zoom. ✅

### Per-module domain counts — ✅ measured from Bluebook 4–11
| | R&W CAS | INI | SEC | EOI | | Math H | P | Q | S |
|---|---|---|---|---|---|---|---|---|---|
| Module 1 | 6–8 | 7–8 | 5–6 | 6–7 | | 4–7 | 8–9 | 3–5 | 3–4 |
| Module 2 easy | 6–8 | 7–8 | 6–7 | 6–7 | | 7–11 | 4–7 | 3–5 | 2–5 |
| Module 2 hard | 6–8 | 7–8 | 6–7 | 6–7 | | 7–11 | 5–6 | 2–5 | 2–5 |

Math is **not** the same split in every module: Module 1 leans Advanced Math, both second modules lean
Algebra. The app doesn't use these ranges directly — it copies whole forms (§2) — they're here for review.

---

## 2. How this app builds a module

Questions are proxied live from the College Board question bank; we never store a
question pool of our own. Flow:

```
PracticeSetup → SessionContext.start()
  drill      → GET /api/questions?mode=drill   → drawQuestions()   (flat filtered set)
  mock-m1    → GET /api/questions?mode=module&profile=mixed → drawModule()  (one blueprinted module)
  mock-full  → M1 as above → routeModule2() → GET ...&profile=easy|hard&exclude=<M1 ids> → drawModule()
```

| Concern | Location |
|---|---|
| Random module built on a real form's slots | `lib/cb/blueprint.ts`, `lib/practice/moduleSlots.mjs` |
| CB bank fetch, normalize, draw, dedup primitives | `lib/cb/client.ts`, `lib/cb/normalize.ts` |
| Domain codes ↔ labels ↔ design categories | `lib/cb/domains.ts` |
| API entry (drill vs module, seen-loading) | `app/api/questions/route.ts` |
| Session state, adaptive routing, M1→M2 exclude | `components/sixteen/session/SessionContext.jsx` |
| Score scaling + routing threshold | `lib/scoring/curve.ts` |
| Per-module timer (32/35 min) | `components/sixteen/screens/QuestionRW.jsx`, `QuestionMath.jsx` |
| Persistence (used for cross-session dedup) | `app/api/sessions/route.ts`, `supabase/migrations/0001_init.sql` |

**`drawModule(section, profile, exclude?, seen?)`** — picks one real Bluebook module (Tests 4–11) as the
template and fills each slot with another bank question of the same skill, E/M/H level, 1–7 score band and
answer type (`fillSlots` in `lib/practice/moduleSlots.mjs`). Counts, ramp and grid-in placement are therefore
the real form's. A question that fails to load is replaced; a module is never served short.
Templates live in `lib/cb/module-blueprints.json`, known grid-ins in `lib/cb/math-spr-ids.json`.

**Fixed forms** (`officialForms.ts`, `strixForms.ts`) load all-or-nothing through `getModuleQuestions`.

**Building Strix tests:** `node scripts/fetch-qbank.mjs <dir>` then
`node scripts/build-strix-tests.mjs <dir> 7:9 ... --write`. College Board's `lookup` endpoint lists the
questions used in current Bluebook app tests (SAT and PSAT); new Strix tests avoid them so students are
unlikely to have seen a question before.

**Retired Strix tests** are listed in `lib/cb/strix-retired.json`. They leave the picker and their questions
go to drills, Review and daily sessions, but they still load so a paused one can be finished.

**Full SAT** (`mock-exam`): `SessionContext` runs R&W (M1→M2) → `exam-break` (10 min) →
Math (M1→M2), snapshots each section, and `ExamReport` sums the two section scores via
`compositeScore` (400–1600). Each section keeps independent routing and dedup.

---

## 3. Fidelity audit (current state)

### ✅ Faithful
- Module sizes (27 / 22), 2 modules/section, per-module timers (32 / 35 min) that
  **auto-advance at 0** (you can't return — Bluebook behavior, ⚠️ observed).
- R&W fixed domain order + **exact published skill order within domain** (`RW_SKILL_ORDER`),
  ramped; SEC by difficulty only.
- Math ramp, domain mix and grid-in positions copied from real Bluebook modules, as are R&W skill counts
  and difficulty bands.
- Module-adaptive routing (M1 mixed → easier/harder M2), per section.
- **Full SAT** (`mock-exam`): R&W → 10-min break → Math, composite **400–1600**.
- One-passage-per-question R&W model (matches digital SAT; no shared long passages).
- Scoring 200–800/section on a calibrated public-data estimate; Desmos + formula
  sheet (Math); **working highlighter** (R&W + Math).
- Tools: timer (hideable), Mark for Review, answer eliminator, **Annotate/highlighter**.

### ⚠️ Approximated (inherent — CB does not publish the exact data)
- **Score scaling:** there is **no official adaptive raw→scaled table** (CB scores the
  adaptive forms by per-item IRT). We blend Albert.io's public module-aware SAT
  calculator curve with the previous CB-derived aggregate practice-test scaling.
  The blend is calibrated to the user's real SAT anchor (27/27 + 0/27 R&W → 510;
  22/22 + 0/22 Math → 530), while preserving 200/800 section endpoints. `curve.ts` maps each module by percent-correct onto Albert's 27-question R&W
  or 22-question Math raw axis. `sectionScoreRange()` returns the calibrated
  estimate **± College Board's official per-route measurement error** (Technical
  Manual scale-score RMSE: R&W 2A 21.1 / 2B 17.7, Math 2A 21.8 / 2B 19.6) as an
  honest confidence range, shown in the score reports; `compositeRange()` combines
  the two sections' margins in quadrature for the 400–1600 band. The only real way
  to tighten the *number* further is more calibration data (student response
  pattern + route + their actual official score). ⚠️ a pseudo-IRT model with
  invented item params would not provably beat this; deferred until calibration
  data exists.
- **Routing threshold** `MODULE2_HARD_THRESHOLD = 2/3`: prep estimate, not CB-published.

### ❌ Remaining gaps
- None of the previously-listed structural gaps remain. The items under "Approximated"
  above are inherent limits of public CB data, not implementation gaps — do **not** try to
  "fix" them with invented tables; keep them labeled as estimates.

---

## 4. Duplicate-question policy (implemented)

**Requirement:** a student must never see the same question twice **within one
test/practice**; across separate tests, avoid repeats **until the entire bank is
exhausted**, after which repeats are allowed.

Two distinct mechanisms (`lib/cb/client.ts`, `lib/cb/blueprint.ts`):
- **`exclude: Set<string>` — HARD.** Ids removed from the pool entirely. Used so Module 2
  can never reuse a Module 1 item (`SessionContext.finishModule` passes M1 ids).
- **`seen: Set<string>` — SOFT.** The user's previously-served ids (this section), loaded
  from `session_questions` via `loadSeen()` in `app/api/questions/route.ts` (RLS-scoped to
  the user; anonymous → empty set → feature simply off). Selection is **unseen-first**:
  all unseen items are exhausted before any seen item is reused, and the per-domain trim
  preserves that order so a trim never drops an unseen item for a seen one.

Guarantees (verified by the synthetic checks described in [§4.1](#41-verification)):
1. No duplicate id within a single module.
2. Zero M1/M2 overlap in a full mock.
3. With unseen available, **no** seen item is drawn.
4. Near-exhaustion: the few remaining unseen are used before any repeat.
5. Full exhaustion: a complete module is still returned (repeats allowed), still unique within the test.

Index supporting the lookup: `idx_sq_user_section_ext` (`supabase/migrations/0002_seen_index.sql`).

**Note:** in-progress (unpersisted) Module 1 items aren't in `session_questions` yet — that's
why M1→M2 dedup uses the explicit `exclude`, not `seen`.

### 4.1 Verification
Slot filling is pure and covered by `test/module-slots.test.mjs` (exact match first, no repeats, unseen before
seen, domain mix kept).

---

### 4.2 Where the Bluebook forms come from
`official-forms.json` (Tests 4–11) was checked slot by slot in 2026-12 against Settele Tutoring's
YouTube walkthroughs, whose titles carry each question's bank id. Seven wrong math slots (near-twins
with other numbers) were corrected. Test 4's answers also match its published key on every slot.
College Board has no SAT Test 12 as of 2026-12. Bluebook 8 R&W hard Q13 and Bluebook 10 R&W hard Q24 were
deleted from College Board's API, so their text lives in `lib/cb/stored-questions.json`; the
explanations there are ours, not College Board's.

---

## 5. Full SAT (implemented)

A full SAT is **R&W (M1→M2) → 10-min break → Math (M1→M2)**, scored **400–1600**. Mode
`mock-exam`, started from `PracticeSetup`:

1. **Orchestration** — `SessionContext` runs each section as a full mock-full flow.
   `state.exam = { sections: ['rw','math'], index, results: [sectionSnapshot] }`. On a
   section's final module, `finishModule` snapshots it and either routes to `exam-break`
   (more sections) or `exam-report` (done). `startExamNextSection` loads the next section's
   Module 1 after the break. Routing and dedup are independent per section.
2. **Break** — `ExamBreak.jsx`: a standalone 10-minute timer; section time does not run.
3. **Composite** — `ExamReport.jsx` sums the two section scores via `compositeScore` (curve.ts).
4. **Persistence** — each section persists as its own `mock-full` row with `config.exam = true`
   (avoids a DB enum change; `'mock-exam'` is mapped in `persistSession`).

`drawModule` is unchanged — full SAT is composition + scoring + UI over the same generator.

**Possible future work** (not gaps, just extras): a single linked "exam" row in the schema;
a desk/scratch-paper affordance; per-question timing capture; Bluebook's line-reader/zoom tools.

---

## 6. Sources

College Board (primary):
- Structure / timing / break / adaptivity: <https://satsuite.collegeboard.org/sat/whats-on-the-test/structure>
- R&W (domain order, passage length 25–150): <https://satsuite.collegeboard.org/sat/whats-on-the-test/reading-writing>
- Test spec overview (domain weights, ordering rules): <https://satsuite.collegeboard.org/media/pdf/digital-sat-test-spec-overview.pdf>
- Assessment framework (embedded pretest): <https://satsuite.collegeboard.org/media/pdf/assessment-framework-for-digital-sat-suite.pdf>
- Bluebook timing/navigation: <https://bluebook.collegeboard.org/help-center/how-does-timing-work-bluebook>
- Bluebook tools: <https://bluebook.collegeboard.org/students/tools>
- Calculator policy: <https://satsuite.collegeboard.org/sat/what-to-bring-do/calculator-policy>

⚠️ observed/derived (corroborated by PrepScholar, Princeton Review, Test Innovators, Khan
Academy): per-module 25/20 scored split, timer auto-advance at 0.

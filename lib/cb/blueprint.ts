import "server-only";
import type { Difficulty, Question, QuestionStub, QuestionType, Section } from "./types";
import { getQuestion, listStubs, stubId } from "./client";
import { testTier } from "./drawRank.mjs";
import { TEST_QUESTION_IDS } from "./testQuestionIds";
import { fillSlots } from "../practice/moduleSlots.mjs";
import blueprintsJson from "./module-blueprints.json";
import mathSprIds from "./math-spr-ids.json";

// Builds a fresh SAT module in the exact shape of a real one. Rather than
// approximating domain ranges and difficulty percentages, each draw copies the
// slot list of one official Bluebook module (Tests 4–11): the same skill,
// E/M/H level, 1–7 score band and answer type in the same position, filled with
// other bank questions. Counts, ramp and grid-in placement are therefore real by
// construction. Regenerate the data with scripts/build-strix-tests.mjs.
//
// >>> Before changing any SAT structure/ordering/scoring here, read
// >>> docs/sat-realism.md — it has the verified spec (with sources + confidence
// >>> flags), this app's fidelity audit and the dedup policy.
// >>> Do not assume how the SAT works; verify against those sources.

export type DifficultyProfile = "mixed" | "easy" | "hard";

type SlotTuple = [skill: string, domain: string, difficulty: Difficulty, band: number | null, type: QuestionType];

interface Slot {
  skill: string;
  domain: string;
  difficulty: Difficulty;
  band: number | null;
  type: QuestionType;
}

interface Candidate extends Slot {
  id: string;
  tier: number;
  stub: QuestionStub;
}

const BLUEPRINTS = blueprintsJson as unknown as Record<
  Section,
  Record<DifficultyProfile, SlotTuple[][]>
>;

// Answer type isn't in CB's list response, so known grid-ins are indexed here.
// Math questions newer than the index are treated as multiple choice.
const SPR_IDS = new Set(mathSprIds as string[]);

// Refill rounds for questions that fail to load before giving up on the module.
const FILL_ROUNDS = 4;

function toSlot([skill, domain, difficulty, band, type]: SlotTuple): Slot {
  return { skill, domain, difficulty, band, type };
}

function toCandidate(stub: QuestionStub): Candidate {
  const id = stubId(stub);
  return {
    id,
    tier: testTier(stub, TEST_QUESTION_IDS),
    stub,
    skill: stub.skill,
    domain: stub.domain,
    difficulty: stub.difficulty,
    band: stub.band ?? null,
    type: SPR_IDS.has(id) ? "spr" : "mcq",
  };
}

export interface ModuleDrawOptions {
  section: Section;
  /** Module 1 = "mixed"; adaptive Module 2A = "easy", 2B = "hard". */
  profile?: DifficultyProfile;
  /** Hard exclusion — ids never drawn (e.g. items already in this test/module). */
  exclude?: Set<string>;
  /** Soft exclusion — ids drawn only once unseen items run out (cross-session history). */
  seen?: Set<string>;
}

/** Draw one full, test-ordered SAT module of real CB questions. */
export async function drawModule(opts: ModuleDrawOptions): Promise<Question[]> {
  const { section, profile = "mixed", exclude, seen } = opts;
  const forms = BLUEPRINTS[section][profile];
  const slots = forms[Math.floor(Math.random() * forms.length)].map(toSlot);

  const pool = (await listStubs(section))
    .filter((s) => s.externalId) // qbank items render math inline
    .map(toCandidate)
    .filter((c) => !exclude?.has(c.id));

  const tried = new Set<string>();
  const filled: (Question | null)[] = slots.map(() => null);
  for (let round = 0; round < FILL_ROUNDS; round++) {
    const open = filled.flatMap((q, i) => (q ? [] : [i]));
    if (!open.length) break;
    const picks = fillSlots(
      open.map((i) => slots[i]),
      pool.filter((c) => !tried.has(c.id)),
      { seen },
    ) as (Candidate | null)[];
    const loaded = await Promise.all(picks.map((c) => (c ? getQuestion(c.stub) : null)));
    picks.forEach((c) => c && tried.add(c.id));
    loaded.forEach((q, k) => { filled[open[k]] = q; });
  }

  const questions = filled.filter((q): q is Question => !!q);
  if (questions.length < slots.length) {
    throw new Error("Couldn't load a full module from the question bank. Try again.");
  }
  return questions;
}

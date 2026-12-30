import officialForms from "./official-forms.json" with { type: "json" };
import strixForms from "./strix-forms.json" with { type: "json" };
import retired from "./strix-retired.json" with { type: "json" };

// Most entries are a CB questionId; some official ones are refs by externalId.
type Ref = string | { externalId: string };
type Forms = Record<string, Record<string, Record<string, Ref[]>>>;

const idsIn = (forms: Forms): Set<string> =>
  new Set(
    Object.values(forms)
      .flatMap((sections) => Object.values(sections))
      .flatMap((modules) => Object.values(modules).flat())
      .map((ref) => (typeof ref === "string" ? ref : ref.externalId)),
  );

// Retired Strix tests are no longer offered, so drills and Review may use their
// questions. They stay in strix-forms.json so a paused one can still be finished.
const activeStrix = Object.fromEntries(
  Object.entries(strixForms as Forms).filter(([test]) => !retired.includes(Number(test))),
);

/** Every question id used by a practice test students can pick. */
export const TEST_QUESTION_IDS = {
  official: idsIn(officialForms as Forms),
  strix: idsIn(activeStrix),
};

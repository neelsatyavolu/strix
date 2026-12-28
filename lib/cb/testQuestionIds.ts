import officialForms from "./official-forms.json" with { type: "json" };
import strixForms from "./strix-forms.json" with { type: "json" };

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

/** Every question id used by a fixed practice test. */
export const TEST_QUESTION_IDS = {
  official: idsIn(officialForms as Forms),
  strix: idsIn(strixForms as Forms),
};

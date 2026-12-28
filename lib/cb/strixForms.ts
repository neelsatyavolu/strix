import "server-only";
import type { Question, Section } from "./types";
import { getModuleQuestions, listStubs } from "./client";
import strixFormsJson from "./strix-forms.json";

export type StrixModuleKey = "m1" | "easy" | "hard";

type StrixFormManifest = Record<
  string,
  Record<Section, Record<StrixModuleKey, string[]>>
>;

const FORMS = strixFormsJson as StrixFormManifest;

export const STRIX_TESTS: number[] = Object.keys(FORMS)
  .map(Number)
  .sort((a, b) => a - b);

export function isStrixTest(test: number): boolean {
  return Boolean(FORMS[String(test)]);
}

export async function getStrixModule(
  test: number,
  section: Section,
  moduleKey: StrixModuleKey,
): Promise<Question[]> {
  const ids = FORMS[String(test)]?.[section]?.[moduleKey];
  if (!ids?.length) {
    throw new Error(`No Strix test for ${test} ${section} ${moduleKey}`);
  }

  const index = new Map((await listStubs(section)).map((stub) => [stub.questionId, stub]));
  const label = `Strix ${test} ${section} ${moduleKey}`;
  const stubs = ids.map((id) => {
    const stub = index.get(id);
    if (!stub) throw new Error(`${label}: question ${id} is no longer in the bank`);
    return stub;
  });
  return getModuleQuestions(stubs, label);
}

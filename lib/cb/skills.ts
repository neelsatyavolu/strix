// College Board skills inside each content domain, keyed by CB skill_cd.

export interface Skill {
  code: string;
  label: string;
}

export const SKILLS: Record<string, Skill[]> = {
  INI: [
    { code: "CID", label: "Central Ideas and Details" },
    { code: "COE", label: "Command of Evidence" },
    { code: "INF", label: "Inferences" },
  ],
  CAS: [
    { code: "WIC", label: "Words in Context" },
    { code: "TSP", label: "Text Structure and Purpose" },
    { code: "CTC", label: "Cross-Text Connections" },
  ],
  EOI: [
    { code: "SYN", label: "Rhetorical Synthesis" },
    { code: "TRA", label: "Transitions" },
  ],
  SEC: [
    { code: "BOU", label: "Boundaries" },
    { code: "FSS", label: "Form, Structure, and Sense" },
  ],
  H: [
    { code: "H.A.", label: "Linear equations in one variable" },
    { code: "H.B.", label: "Linear functions" },
    { code: "H.C.", label: "Linear equations in two variables" },
    { code: "H.D.", label: "Systems of two linear equations in two variables" },
    { code: "H.E.", label: "Linear inequalities in one or two variables" },
  ],
  P: [
    { code: "P.A.", label: "Equivalent expressions" },
    { code: "P.B.", label: "Nonlinear equations in one variable and systems of equations in two variables" },
    { code: "P.C.", label: "Nonlinear functions" },
  ],
  Q: [
    { code: "Q.A.", label: "Ratios, rates, proportional relationships, and units" },
    { code: "Q.B.", label: "Percentages" },
    { code: "Q.C.", label: "One-variable data: Distributions and measures of center and spread" },
    { code: "Q.D.", label: "Two-variable data: Models and scatterplots" },
    { code: "Q.E.", label: "Probability and conditional probability" },
    { code: "Q.F.", label: "Inference from sample statistics and margin of error" },
    { code: "Q.G.", label: "Evaluating statistical claims: Observational studies and experiments" },
  ],
  S: [
    { code: "S.A.", label: "Area and volume" },
    { code: "S.B.", label: "Lines, angles, and triangles" },
    { code: "S.C.", label: "Right triangles and trigonometry" },
    { code: "S.D.", label: "Circles" },
  ],
};

/** CB domain code a skill belongs to, or null for an unknown skill. */
export function domainForSkill(code: string): string | null {
  return Object.keys(SKILLS).find((d) => SKILLS[d].some((s) => s.code === code)) ?? null;
}

export function skillLabel(code: string | null | undefined): string | null {
  return Object.values(SKILLS).flat().find((s) => s.code === code)?.label ?? null;
}

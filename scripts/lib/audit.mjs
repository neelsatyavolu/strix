import fs from "node:fs";
import path from "node:path";
import { MODULES, SECTIONS } from "./bank.mjs";

const TITLE = { rw: "Reading & Writing", math: "Math", m1: "Module 1", easy: "Module 2 — easy", hard: "Module 2 — hard" };
const visual = (q) => (q.figure ? "figure" : q.table ? "table" : "none");

function differences(want, got) {
  return [
    want.difficulty !== got.difficulty && `difficulty ${want.difficulty} → ${got.difficulty}`,
    want.type !== got.type && `answer type ${want.type} → ${got.type}`,
    want.band != null && want.band !== got.band && `band ${want.band} → ${got.band}`,
    visual(want) !== visual(got) && `visual ${visual(want)} → ${visual(got)}`,
  ].filter(Boolean);
}

/** Write docs/strix-test-N-audit.md: how each slot compares with the real form. */
export function writeAudit({ test, mirror, rows }) {
  const count = (fn) => rows.filter(({ source, item }) => fn(source, item)).length;
  const total = rows.length;
  const lines = [
    `# Strix Test ${test} — matching audit`,
    "",
    `Mirrors Bluebook ${mirror} slot for slot. Built by \`scripts/build-strix-tests.mjs\`; every question is a College Board bank item used in no other Strix test and no Bluebook SAT form in this app (4–11).`,
    "",
    `- ${total} questions: R&W 27 / 27 / 27, Math 22 / 22 / 22 (Module 1 / easy / hard).`,
    `- Same skill: ${count((a, b) => a.skill === b.skill)} / ${total}. Same difficulty: ${count((a, b) => a.difficulty === b.difficulty)} / ${total}. Same answer type: ${count((a, b) => a.type === b.type)} / ${total}.`,
    `- Same score band: ${count((a, b) => a.band == null || a.band === b.band)} / ${total}; within one band: ${count((a, b) => a.band == null || Math.abs(a.band - b.band) <= 1)} / ${total}.`,
    `- On College Board's list of questions used in Bluebook app tests: ${count((_, b) => b.live)} / ${total}.`,
    "",
  ];
  for (const section of SECTIONS) {
    for (const moduleKey of MODULES) {
      lines.push(`## ${TITLE[section]} · ${TITLE[moduleKey]}`, "", `| # | Skill | Diff | Bluebook ${mirror} | Strix ${test} | Differs |`, "|--:|---|:--:|---|---|---|");
      for (const { i, source, item } of rows.filter((r) => r.section === section && r.module === moduleKey)) {
        lines.push(`| ${i + 1} | ${source.skill} | ${source.difficulty} | \`${source.questionId}\` | \`${item.questionId}\` | ${differences(source, item).join("; ") || "—"} |`);
      }
      lines.push("");
    }
  }
  fs.writeFileSync(path.resolve(import.meta.dirname, `../../docs/strix-test-${test}-audit.md`), lines.join("\n"));
}

#!/usr/bin/env node
/**
 * Build Strix tests as slot-for-slot mirrors of official Bluebook forms, plus
 * the module blueprints the random-test generator copies.
 *
 *   node scripts/fetch-qbank.mjs <dataDir>
 *   node scripts/build-strix-tests.mjs <dataDir> 7:9 8:7 [--write]
 *
 * "7:9" = Strix Test 7 mirrors Bluebook 9. All listed tests are solved together
 * (minimum-cost assignment per skill) so the last one isn't built from scraps.
 * Slots in earlier tests are also refilled when their question now belongs to a
 * Bluebook form, misses the real slot's difficulty or answer type, or isn't a
 * bank question.
 * Without --write it only prints the quality summary.
 */
import fs from "node:fs";
import path from "node:path";
import { assign } from "./lib/assign.mjs";
import { loadBank, MODULES, SECTIONS } from "./lib/bank.mjs";
import { writeAudit } from "./lib/audit.mjs";

const args = process.argv.slice(2);
const write = args.includes("--write");
const [dataDir, ...plan] = args.filter((a) => a !== "--write");
const targets = plan.map((p) => p.split(":").map(Number));
if (!dataDir || !targets.length || targets.flat().some((n) => !Number.isInteger(n))) {
  throw new Error("usage: build-strix-tests.mjs <dataDir> <test>:<bluebook>... [--write]");
}

const CB = path.resolve(import.meta.dirname, "../lib/cb");
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(CB, name), "utf8"));
const official = readJson("official-forms.json");
const current = readJson("strix-forms.json");
const mirrors = readJson("strix-mirrors.json");
const targetNums = new Set(targets.map(([t]) => String(t)));
const kept = Object.fromEntries(Object.entries(current).filter(([t]) => !targetNums.has(t)));

const bank = loadBank(dataDir);

// Costs: a bigger number is a worse match. Difficulty and answer type matter
// most, then whether the student has met the item (or the same problem with new
// numbers) in a Bluebook app test.
const COST = { difficulty: 2500, type: 1000, twin: 800, live: 300, band: 120, figure: 100, table: 60 };
const DIFF = { E: 0, M: 1, H: 2 };
const FORBIDDEN = 1e7;
const DUPLICATE = 0.6;
const TWIN = 0.9;

function cost(slot, item) {
  const want = slot.source;
  const bandGap = want.band == null ? 0 : Math.abs(want.band - item.band);
  return (
    Math.abs(DIFF[want.difficulty] - DIFF[item.difficulty]) * COST.difficulty +
    (want.type === item.type ? 0 : COST.type) +
    (isOfficialTwin(item) ? COST.twin : 0) +
    (item.live ? COST.live : 0) +
    bandGap * COST.band +
    (want.figure === item.figure ? 0 : COST.figure) +
    (want.table === item.table ? 0 : COST.table) +
    Math.min(40, Math.abs(want.length - item.length) / 20)
  );
}

function slotsOf(test, mirror) {
  return SECTIONS.flatMap((section) =>
    MODULES.flatMap((module) =>
      official[mirror][section][module].map((ref, i) => ({
        test: String(test), section, module, i, source: bank.resolve(section, ref),
      })),
    ),
  );
}

const itemsIn = (forms) => forms.flatMap((form) =>
  SECTIONS.flatMap((section) => MODULES.flatMap((module) => form[section][module].map(bank.find).filter(Boolean))));
const officialItems = itemsIn(Object.values(official));
const officialIds = new Set(officialItems.map((it) => it.questionId));
const usedIds = new Set([...officialIds, ...itemsIn(Object.values(kept)).map((it) => it.questionId)]);

const twinCache = new Map();
function isOfficialTwin(item) {
  if (!twinCache.has(item)) {
    twinCache.set(item, officialItems.some((o) => o.skill === item.skill && bank.similarity(o, item) >= TWIN));
  }
  return twinCache.get(item);
}

const upgradeSlots = Object.keys(kept).flatMap((t) =>
  slotsOf(t, mirrors[t]).flatMap((slot) => {
    const item = bank.find(kept[t][slot.section][slot.module][slot.i]) ?? null;
    if (!item || officialIds.has(item.questionId)) return [{ ...slot, currentItem: null }];
    const want = slot.source;
    const farBand = want.band != null && Math.abs(want.band - item.band) > 1;
    const mismatched = item.type !== want.type || item.difficulty !== want.difficulty || farBand;
    return mismatched ? [{ ...slot, currentItem: item }] : [];
  }),
);
const newSlots = targets.flatMap(([t, mirror]) => slotsOf(t, mirror));
const allSlots = [...newSlots, ...upgradeSlots];
const pool = bank.items.filter((it) => !usedIds.has(it.questionId));

function solve(banned) {
  const picks = new Map();
  for (const skill of new Set(allSlots.map((s) => s.source.skill))) {
    const slots = allSlots.filter((s) => s.source.skill === skill);
    const own = slots.map((s) => s.currentItem).filter(Boolean);
    const items = [...pool.filter((it) => it.skill === skill), ...own];
    const matrix = slots.map((slot) =>
      items.map((item, k) => {
        const isOwn = k >= items.length - own.length;
        if (isOwn && item !== slot.currentItem) return FORBIDDEN;
        if (banned.has(`${slot.test}|${item.questionId}`)) return FORBIDDEN;
        return cost(slot, item);
      }),
    );
    assign(matrix).forEach((k, i) => {
      if (k < 0 || matrix[i][k] >= FORBIDDEN) throw new Error(`no question left for ${skill}`);
      picks.set(slots[i], items[k]);
    });
  }
  return picks;
}

function testRows(picks) {
  const picked = new Map(allSlots.map((s) => [`${s.test}|${s.section}|${s.module}|${s.i}`, { item: picks.get(s), changed: picks.get(s) !== s.currentItem }]));
  const plans = [...targets, ...Object.keys(kept).map((t) => [t, mirrors[t]])];
  return plans.map(([t, mirror]) => [String(t), slotsOf(t, mirror).map((slot) => ({
    slot,
    ...(picked.get(`${t}|${slot.section}|${slot.module}|${slot.i}`)
      ?? { item: bank.find(kept[t][slot.section][slot.module][slot.i]), changed: false }),
  }))]);
}

// The two Module 2 routes are never seen together, so only M1 pairs with each.
function duplicatePairs(picks) {
  const out = [];
  for (const [test, rows] of testRows(picks)) {
    rows.forEach((a, i) => rows.slice(i + 1).forEach((b) => {
      if (!a.changed && !b.changed) return;
      if (a.slot.section !== b.slot.section) return;
      if (new Set([a.slot.module, b.slot.module, "easy", "hard"]).size === 2) return;
      if (bank.similarity(a.item, b.item) >= DUPLICATE) out.push([test, b.changed ? b.item : a.item]);
    }));
  }
  return out;
}

const banned = new Set();
let picks = solve(banned);
for (let round = 0; round < 25; round++) {
  const dups = duplicatePairs(picks);
  if (!dups.length) break;
  for (const [test, item] of dups) banned.add(`${test}|${item.questionId}`);
  picks = solve(banned);
}
const leftoverDuplicates = duplicatePairs(picks);

function summarize([test, all]) {
  const rows = all.map(({ slot, item }) => [slot.source, item]);
  const count = (fn) => rows.filter(([a, b]) => fn(a, b)).length;
  return {
    test,
    difficulty: count((a, b) => a.difficulty === b.difficulty),
    type: count((a, b) => a.type === b.type),
    band: count((a, b) => a.band == null || a.band === b.band),
    bandWithin1: count((a, b) => a.band == null || Math.abs(a.band - b.band) <= 1),
    figure: count((a, b) => a.figure === b.figure && a.table === b.table),
    inBluebookApp: count((_, b) => b.live),
    twins: count((_, b) => isOfficialTwin(b)),
    changed: all.filter((r) => r.changed).length,
  };
}
console.table(testRows(picks).map(summarize).sort((a, b) => a.test - b.test));
const upgrades = upgradeSlots.filter((s) => picks.get(s) !== s.currentItem);
console.log(`refilled slots in earlier tests: ${upgrades.length} of ${upgradeSlots.length} flagged; near-duplicates left: ${leftoverDuplicates.length}`);
for (const [test, item] of leftoverDuplicates) console.log(`  Test ${test}: ${item.questionId} (${item.skill})`);

if (write) {
  const forms = structuredClone(kept);
  for (const [t] of targets) {
    forms[t] = Object.fromEntries(SECTIONS.map((s) => [s, Object.fromEntries(MODULES.map((m) => [m, []]))]));
  }
  for (const slot of [...newSlots, ...upgrades]) {
    forms[slot.test][slot.section][slot.module][slot.i] = picks.get(slot).questionId;
  }
  const allMirrors = { ...mirrors, ...Object.fromEntries(targets) };
  const save = (name, value, indent) => fs.writeFileSync(path.join(CB, name), `${JSON.stringify(value, null, indent)}\n`);
  save("strix-forms.json", forms);
  save("strix-mirrors.json", allMirrors, 2);

  const profiles = { m1: "mixed", easy: "easy", hard: "hard" };
  save("module-blueprints.json", Object.fromEntries(SECTIONS.map((section) => [
    section,
    Object.fromEntries(MODULES.map((module) => [
      profiles[module],
      Object.values(official).map((form) => form[section][module].map((ref) => {
        const q = bank.resolve(section, ref);
        return [q.skill, q.domain, q.difficulty, q.band, q.type];
      })),
    ])),
  ])));
  save("math-spr-ids.json", bank.items.filter((it) => it.section === "math" && it.type === "spr").map((it) => it.externalId).sort());

  for (const [t, rows] of testRows(picks)) {
    writeAudit({ test: t, mirror: allMirrors[t], rows: rows.map(({ slot, item }) => ({ ...slot, item })) });
  }
  for (const slot of upgrades) {
    console.log(`Test ${slot.test} ${slot.section} ${slot.module} Q${slot.i + 1}: ${slot.currentItem?.questionId ?? "replaced"} -> ${picks.get(slot).questionId}`);
  }
}

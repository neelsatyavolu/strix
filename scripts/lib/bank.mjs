import fs from "node:fs";
import path from "node:path";

export const SECTIONS = ["rw", "math"];
export const MODULES = ["m1", "easy", "hard"];
const MIN_SHINGLES = 12;

const plain = (html) =>
  String(html || "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

// Word pairs with numbers and single letters removed, so a question and its
// "same problem, new numbers" sibling count as near-duplicates.
function shingles(text) {
  const words = text.toLowerCase().replace(/[^a-z]+/g, " ").split(" ").filter((w) => w.length > 2);
  return new Set(words.slice(1).map((w, i) => `${words[i]} ${w}`));
}

/** Load the files fetch-qbank.mjs saved and describe every usable question. */
export function loadBank(dataDir) {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), "utf8"));
  const lookup = read("lookup.json");
  const live = new Set([...lookup.mathLiveItems, ...lookup.readingLiveItems]);
  const stored = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../lib/cb/stored-questions.json"), "utf8"));
  const cache = new Map();

  function rawDetail(externalId) {
    const kept = stored[externalId];
    if (kept) return { type: kept.type, stimulus: kept.stimulusHtml, stem: kept.stemHtml };
    const file = path.join(dataDir, "details", `${externalId}.json`);
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  }

  function describe(meta) {
    if (cache.has(meta.externalId)) return cache.get(meta.externalId);
    const raw = rawDetail(meta.externalId);
    if (!raw) return null;
    const html = `${raw.stimulus || ""}\n${raw.stem || ""}`;
    const text = plain(html);
    const item = {
      ...meta,
      type: raw.type === "spr" ? "spr" : "mcq",
      figure: /<svg|<img/i.test(html),
      table: /<table/i.test(html),
      length: text.length,
      shingles: shingles(text),
      live: live.has(meta.externalId),
    };
    cache.set(meta.externalId, item);
    return item;
  }

  const byId = new Map();
  const items = [];
  for (const section of SECTIONS) {
    for (const q of read(`${section}.json`)) {
      if (!q.external_id) continue;
      const item = describe({
        questionId: q.questionId, externalId: q.external_id, section, skill: q.skill_cd,
        domain: q.primary_class_cd, difficulty: q.difficulty, band: q.score_band_range_cd,
      });
      if (!item) continue;
      items.push(item);
      byId.set(item.questionId, item);
      byId.set(item.externalId, item);
    }
  }

  const find = (ref) => byId.get(typeof ref === "string" ? ref : ref.externalId);

  /** An official-form entry; a few were retired from the bank list. */
  function resolve(section, ref) {
    const item = find(ref) ?? (typeof ref === "object" && describe({
      questionId: ref.externalId, externalId: ref.externalId, section, skill: ref.skill,
      domain: ref.domain, difficulty: ref.difficulty, band: null,
    }));
    if (!item) throw new Error(`official question not available: ${JSON.stringify(ref)}`);
    return item;
  }

  // Stock prompts ("Which expression is equivalent to ...") differ only in their
  // math, so wording can't tell whether two of them are the same problem.
  function similarity(a, b) {
    if (Math.min(a.shingles.size, b.shingles.size) < MIN_SHINGLES) return 0;
    let shared = 0;
    for (const s of a.shingles) if (b.shingles.has(s)) shared += 1;
    return shared / (a.shingles.size + b.shingles.size - shared);
  }

  return { items, find, resolve, similarity };
}

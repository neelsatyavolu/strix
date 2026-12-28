#!/usr/bin/env node
/**
 * Save the public SAT question bank (lists, in-use list and question details)
 * to <dataDir> for build-strix-tests.mjs. Resumable: saved questions are skipped.
 *
 *   node scripts/fetch-qbank.mjs <dataDir>
 *
 * Deliberately slow (~4 questions a second). College Board's firewall blocks
 * bursts for several minutes, so on a 403/429 it waits before trying again.
 */
import fs from "node:fs";
import path from "node:path";

const dataDir = process.argv[2];
if (!dataDir) throw new Error("usage: fetch-qbank.mjs <dataDir>");
const BASE = "https://qbank-api.collegeboard.org/msreportingquestionbank-prod/questionbank";
const DETAILS = path.join(dataDir, "details");
const WORKERS = 2;
const PAUSE_MS = 350;
const BLOCK_WAIT_MS = 7 * 60_000;
const MAX_TRIES = 5;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const request = (route, body) =>
  fetch(`${BASE}/${route}`, {
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(20_000),
  });
async function getJson(route, body) {
  const res = await request(route, body);
  if (!res.ok) throw new Error(`${route}: ${res.status}`);
  return res.json();
}

fs.mkdirSync(DETAILS, { recursive: true });
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value));
const rw = await getJson("digital/get-questions", { asmtEventId: 99, test: 1, domain: "INI,CAS,EOI,SEC" });
const math = await getJson("digital/get-questions", { asmtEventId: 99, test: 2, domain: "H,P,Q,S" });
save(path.join(dataDir, "rw.json"), rw);
save(path.join(dataDir, "math.json"), math);
save(path.join(dataDir, "lookup.json"), await getJson("lookup"));

const official = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../lib/cb/official-forms.json"), "utf8"));
const retired = Object.values(official)
  .flatMap((form) => Object.values(form).flatMap((section) => Object.values(section).flat()))
  .flatMap((ref) => (typeof ref === "object" ? [ref.externalId] : []));
const ids = [...new Set([...retired, ...[...rw, ...math].map((q) => q.external_id).filter(Boolean)])];
const fileFor = (id) => path.join(DETAILS, `${id}.json`);
const queue = ids.filter((id) => !fs.existsSync(fileFor(id)));
console.log(`${ids.length} questions, ${queue.length} to fetch`);

let blockedUntil = 0;
let done = 0;
const failed = [];
async function fetchOne(id) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    while (Date.now() < blockedUntil) await sleep(1000);
    try {
      const res = await request("digital/get-question", { external_id: id });
      if (res.status === 403 || res.status === 429) {
        blockedUntil = Date.now() + BLOCK_WAIT_MS;
        console.log("blocked, waiting 7 minutes");
        continue;
      }
      const detail = res.ok ? await res.json() : null;
      if (detail?.stem) return save(fileFor(id), detail);
    } catch (err) {
      if (attempt === MAX_TRIES - 1) console.warn(id, err.message);
    }
    await sleep(1500);
  }
  failed.push(id);
}
async function worker() {
  while (queue.length) {
    await fetchOne(queue.shift());
    done += 1;
    if (done % 250 === 0) console.log(`${done} done`);
    await sleep(PAUSE_MS);
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
console.log(`finished; ${failed.length} failed`, failed);

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKILLS, domainForSkill, skillLabel } from '../lib/cb/skills.ts';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('all 29 College Board skills are listed once, under their domain', () => {
  const codes = Object.values(SKILLS).flat().map((s) => s.code);
  assert.equal(codes.length, 29);
  assert.equal(new Set(codes).size, 29);
  assert.equal(domainForSkill('INF'), 'INI');
  assert.equal(domainForSkill('Q.B.'), 'Q');
  assert.equal(domainForSkill('nope'), null);
  assert.equal(skillLabel('Q.B.'), 'Percentages');
});

test('a skill picked for a drill reaches the question draw', () => {
  assert.match(read('../components/sixteen/session/SessionContext.jsx'), /params\.set\('skill', skill\)/);
  assert.match(read('../app/api/questions/route.ts'), /domainForSkill/);
  assert.match(read('../lib/cb/client.ts'), /s\.skill === skill/);
});

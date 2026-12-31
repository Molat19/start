import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { CAST, SAY, ACOUSTIC, band, packs, lenders } from './klaenge.js';
import { GENRES } from './genres.js';
import { LAB, recipe, render } from './klang.js';
import { Sound } from './sound.js';

const list = JSON.parse(readFileSync(new URL('./klang/index.json', import.meta.url))), by = new Map(list.map(e => [e.id, e]));
const real = id => ['lab', '808', '-'].includes(id) || by.has(id);

test('Jeder Klang in Besetzung und Wortliste liegt wirklich in der Bibliothek', () => {
  assert.deepEqual(Object.keys(CAST).sort(), Object.keys(GENRES).sort());
  for (const [g, c] of Object.entries(CAST)) for (const [slot, l] of Object.entries(c)) for (const id of l) assert.ok(real(id), `${g}.${slot}: ${id}`);
  for (const s of SAY) for (const id of s.ids) assert.ok(real(id), `${s.name}: ${id}`); for (const id of ACOUSTIC) assert.ok(by.has(id), id);
});
test('Alle Pakete sind da und das Verzeichnis passt zu den Dateien', () => {
  let n = 0; for (const e of list) { const size = statSync(new URL(`./klang/${e.id}.mp3`, import.meta.url)).size, end = Math.max(...e.s.map(s => s[0] + s[1])); assert.ok(end <= size, e.id); assert.ok(e.n && e.s.length); n += e.s.length; }
  assert.ok(n > 2900, String(n)); assert.ok(list.filter(e => e.a === 'inst').length > 200);
});
test('Jedes Set bekommt alle wichtigen Trommeln zusammen, notfalls geliehen', () => {
  for (const [g, c] of Object.entries(CAST)) for (const k of new Set(c.drums)) if (k !== 'lab') { const have = new Set([k, ...lenders(k, g)].flatMap(x => by.get(x).s.map(s => s[2]))); for (const r of ['kick', 'snare', 'hat', 'open', 'crash', 'tom', 'clap', 'rim']) assert.ok(have.has(r), `${g} ${k}: ${r}`); }
});
test('Gleiche Zahlen, gleiche Band. Wünsche gewinnen, Verbote auch', () => {
  assert.deepEqual(band('trap', 5, 6), band('trap', 5, 6)); assert.equal(band('trap', 5, 6, { lead: 'sitar' }).lead, 'sitar');
  const seen = new Set(); for (let i = 0; i < 300; i++) { const b = band('trap', i, i, {}, ['steinway']); seen.add(b.lead); assert.notEqual(b.lead, 'steinway'); for (const p of packs(b)) assert.ok(by.has(p), p); } assert.ok(seen.size > 25, String(seen.size));
});
test('Klanglabor: hörbar, begrenzt, gleich bei gleichem Startwert und sonst verschieden', () => {
  for (const role of LAB) { const a = render(role, recipe(role, 7, 'trap'), 22050, 1), b = render(role, recipe(role, 7, 'trap'), 22050, 1), c = render(role, recipe(role, 8, 'trap'), 22050, 1); assert.deepEqual(a, b); assert.ok(a.length !== c.length || a.some((x, i) => Math.abs(x - c[i]) > .01), role); let top = 0; for (const x of a) { assert.ok(Number.isFinite(x)); top = Math.max(top, Math.abs(x)); } assert.ok(top > .15 && top <= .96, `${role} ${top}`); }
});
test('Ein langsames Gerät verschiebt den Beat nicht: verpasste Schläge fallen aus, der Takt bleibt stehen', () => {
  const played = [], s = Object.assign(Object.create(Sound.prototype), { ctx: { currentTime: 0 }, st: { bpm: 120 }, i: 0, next: .06, margin: .14, step(i, t) { played.push([i, t]); } });
  const stall = { 40: 1.1, 90: .7, 200: 2.3 }; for (let k = 0; k < 400; k++) { s.tick(); s.ctx.currentTime += stall[k] || .025; }
  for (const [i, t] of played) { const soll = .06 + i * .125; assert.ok(t >= soll - 1e-9 && (t - soll < .1 || i % 16 === 0), `${i} ${t - soll}`); } assert.equal(new Set(played.map(p => p[0])).size, played.length); assert.ok(s.i * .125 > s.ctx.currentTime - .1 && s.margin < .9); assert.ok(played.length > 90);
});

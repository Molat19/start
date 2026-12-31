import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { understand, fromAI, fromEntry, addSound, nextWorld, goTo, learn, layer, edit, step, reroll, resound, drop, suggest, START, MAX, MENU, KNOWN, spoken } from './words.js';
import { pattern, cells, gridOf, songOf, ROLES, DRUMS } from './loop.js';
import { partsOf, partName, stuffOf, EXTRA } from './teile.js';
import { label } from './atoms.js';
import { WORLDS, WORLD_IDS, GROUPS } from './worlds.js';
import { PLACES } from './places.js';
import { GENRES } from './genres.js';

const say = (...l) => l.reduce((r, t) => understand(t, r.next), { next: structuredClone(START) }), base = l => l.map(x => x.base), five = say('tiefe Kick', 'Snare mit Hall', 'schnelle Hi-Hats', 'dunkle 808', 'Geige').next;

test('Ein Wort, ein Sound: Jeder wird genau eine Spur', () => {
  for (const [t, role] of [['tiefe Kick', 'kick'], ['Bass Drum', 'kick'], ['Snare', 'snare'], ['klatschen', 'clap'], ['Hi-Hats', 'hat'], ['offene Hi-Hat', 'open'], ['808', 'bass'], ['Kontrabass', 'bass'], ['Synthbass', 'bass'], ['Geige', 'lead'], ['ein Klavier bitte', 'lead'],
    ['Spieldose', 'lead'], ['Harfe', 'arp'], ['Akkorde', 'chords'], ['Chor', 'pad'], ['warme Fläche', 'pad'], ['verzerrte Gitarre', 'riff'], ['Congas', 'perc'], ['tiefe Toms', 'tom'], ['Regen', 'amb'], ['Vinyl-Knistern', 'amb'], ['Herzschlag', 'shot'], ['Donner', 'shot']]) {
    const r = say(t); assert.equal(r.next.layers.length, 1, t); assert.equal(r.next.layers[0].role, role, t); assert.ok(r.next.playing); assert.equal(r.added.length, 1, t); assert.ok(r.sign, t);
  }
});
test('Nichts kommt von allein: Der Loop hat immer nur, was genannt wurde', () => {
  assert.deepEqual(base(five.layers), ['Kick', 'Snare', 'Hi-Hats', '808', 'Geige']); assert.deepEqual(five.layers.map(l => l.name), ['Tiefe Kick', 'Snare mit Hall', 'Schnelle Hi-Hats', 'Dunkle 808', 'Geige']);
  for (const t of ['schneller', 'härter', 'Drop', 'Tokio', 'Pause', 'Weiter', 'Techno']) assert.deepEqual(base(understand(t, five).next.layers), base(five.layers), t);
});
test('Ganze Songs und Unbekanntes bauen nichts, sondern erklären, wie es geht', () => {
  for (const t of ['mach mir einen fetten Song über Liebe', 'bau mir einen Beat', 'Schlumpfhausen', 'äh']) { const r = understand(t, five); assert.ok(r.unknown, t); assert.equal(r.next.layers.length, 5, t); assert.match(r.hint, /„.+“/, t); }
  assert.match(understand('mach mir einen ganzen Song', five).hint, /einzelne Sounds/);
});
test('Mehrere Sounds in einem Satz', () => {
  assert.deepEqual(base(say('Kick, Snare und Hi-Hats').next.layers), ['Kick', 'Snare', 'Hi-Hats']); assert.deepEqual(base(say('Klavier im Regen').next.layers), ['Klavier', 'Regen']); assert.equal(say('Schlagzeug').next.layers.length, 3);
});
test('Eigenschaften gehören zu dem Sound, bei dem sie stehen', () => {
  const l = say('tiefe Kick und helle Snare mit Hall').next.layers; assert.ok(l[0].feel.pitch < 0); assert.ok(!l[0].feel.room); assert.ok(l[1].feel.dark < 0 && l[1].feel.room > 0); assert.ok(say('leise Geige').next.layers[0].vol < 1);
});
test('Spuren ändern, stumm schalten, rausnehmen', () => {
  const id = five.layers[4].id, at = (r, i) => r.next.layers.find(l => l.id === five.layers[i].id);
  assert.ok(!understand('Geige raus', five).next.layers.some(l => l.id === id)); assert.ok(at(understand('Geige stumm', five), 4).mute); assert.ok(!at(understand('Geige wieder rein', understand('Geige stumm', five).next), 4).mute); assert.ok(at(understand('Geige lauter', five), 4).vol > 1); assert.ok(at(understand('Kick tiefer', five), 0).feel.pitch < five.layers[0].feel.pitch);
  assert.deepEqual(understand('nur Geige', five).next.layers.map(l => l.mute), [true, true, true, true, false]); assert.notEqual(at(understand('andere Geige', five), 4).snd, five.layers[4].snd); assert.equal(at(understand('anderes Muster für die Geige', five), 4).snd, five.layers[4].snd); assert.notEqual(at(understand('anderes Muster für die Geige', five), 4).seed, five.layers[4].seed);
  const none = understand('alles weg', five).next; assert.equal(none.layers.length, 0); assert.equal(none.playing, false); assert.equal(understand('letzten Sound weg', five).next.layers.length, 4); assert.ok(understand('Drop', five).drop); assert.ok(!understand('Drop', START).drop);
});
test('Tempo, Stil und Stimmung', () => {
  assert.equal(understand('schneller', five).next.bpm, 148); assert.equal(understand('125 bpm', five).next.bpm, 125); const t = understand('Techno', five).next; assert.equal(t.style, 'techno'); assert.equal(t.bpm, GENRES.techno.bpm);
  const k = say('Techno-Kick').next; assert.equal(k.layers.length, 1); assert.deepEqual(pattern(k.layers[0], k).bars[0].map(e => e.s), [0, 4, 8, 12]); assert.ok(understand('härter', five).next.hard > five.hard); assert.ok(understand('dunkler', five).next.dark > five.dark);
});
test('Zwölf Sounds sind das Ende', () => {
  let s = structuredClone(START); for (const t of ['Kick', 'Snare', 'Hi-Hats', '808', 'Geige', 'Chor', 'Regen', 'Harfe', 'Congas', 'Vinyl', 'Shaker', 'Flöte', 'Orgel', 'Sitar']) s = understand(t, s).next; assert.equal(s.layers.length, MAX); assert.match(understand('Trompete', s).hint, /Nimm erst einen raus/);
});
test('Überrasch mich nimmt einen echten Sound', () => { const r = understand('überrasch mich', five); assert.equal(r.added.length, 1); assert.ok(!r.unknown); });

test('Jedes Muster ist spielbar: vier Takte, gültige Schritte, hörbare Töne', () => {
  for (const style of [null, ...Object.keys(GENRES)]) for (const role of ROLES) for (let i = 0; i < 6; i++) {
    const st = { ...START, style, seed: i * 77 + 1 }, l = { ...layer(st, { name: role, role, inst: ['lab'] }), seed: i * 991, nth: i % 2, feel: { speed: i % 3 - 1 } }, p = pattern(l, st); assert.equal(p.bars.length, 4); if (role === 'amb') { assert.ok(p.hold); continue; }
    for (const [b, bar] of p.bars.entries()) { for (const e of bar) { assert.ok(e.s >= 0 && e.s < 16 && e.v > 0 && e.len > 0, `${style} ${role}`); if (['bass', 'lead', 'arp', 'chords', 'pad', 'riff'].includes(role)) for (const n of e.n) assert.ok(n >= 21 && n <= 108, `${role} ${n}`); } assert.equal(cells(p, b).length, 16); }
    assert.ok(p.bars.flat().length, `${style} ${role}`); assert.deepEqual(pattern(l, st), p);
  }
});
test('Alle Spuren teilen sich eine Tonart', () => {
  const st = say('Bass', 'Geige', 'Harfe', 'Akkorde', 'Chor').next, { root, scale } = songOf(st), ok = new Set(scale.map(x => (x + root) % 12)); let n = 0, all = 0; for (const l of st.layers) for (const e of pattern(l, st).bars.flat()) for (const x of e.n) { all++; n += ok.has(x % 12); } assert.ok(n / all > .97, `${n}/${all}`);
});
test('Schritte antippen: Das Raster gilt dann in allen vier Takten', () => {
  const id = five.layers[1].id, was = gridOf(five.layers[1], pattern(five.layers[1], five)), i = was.indexOf(0), n = step(five, id, i), g = n.layers[1].grid; assert.equal(g[i], 1); for (const b of pattern(n.layers[1], n).bars) assert.deepEqual(b.map(e => e.s), g.flatMap((v, k) => v ? [k] : []));
  assert.equal(edit(n, id, reroll).layers[1].grid, null); assert.equal(pattern({ ...five.layers[0], grid: Array(16).fill(0) }, five).bars.flat().length, 0);
});

test('Jeder Ort besteht aus mindestens vier Teilen, der Boden zuerst', () => { for (const w of WORLD_IDS) { const p = partsOf(w); assert.ok(p.length >= 4, w); assert.equal(p[0].id, 'boden'); assert.equal(new Set(p.map(x => x.id)).size, p.length); for (const x of p) assert.ok(x.name && x.c.length, `${w} ${x.id}`); } });
test('Jeder Sound bringt genau einen neuen Teil der Welt, und keiner nimmt einem anderen etwas weg', () => {
  for (const w of WORLD_IDS) { let s = goTo(structuredClone(START), w), seen = new Set(); for (const t of ['Kick', 'Snare', 'Hi-Hats', '808', 'Geige', 'Chor', 'Regen', 'Harfe', 'Congas', 'Meeresrauschen', 'Shaker', 'Flöte']) { s = understand(t, s).next; const now = new Set(s.layers.map(l => l.part)); assert.equal(now.size, s.layers.length, `${w} ${t}`); assert.ok([...seen].every(x => now.has(x)), `${w} ${t}`); assert.ok(now.has('boden')); seen = now; } for (const l of s.layers) assert.ok(partName(w, l.part), `${w} ${l.part}`); }
});
test('Wer Regen sagt, bekommt Regen', () => { for (const w of WORLD_IDS) if (w !== 'studiokeller') { const s = understand('Regen', understand('Kick, Hi-Hats, Shaker, offene Hi-Hat', goTo(structuredClone(START), w)).next).next; assert.equal(s.layers.at(-1).part, 'wetter', w); } });
test('Raus heißt: Der Teil geht, der Rest bleibt stehen', () => { const s = understand('Geige raus', five).next, p = l => Object.fromEntries(l.map(x => [x.id, x.part])); const a = p(five.layers), b = p(s.layers); for (const id in b) assert.equal(b[id], a[id]); assert.ok(drop(five, [five.layers[0].id]).layers.some(l => l.part === 'boden')); });
test('Zu jedem Sound gibt es einen Stoff, aus dem seine Atome sind', () => { for (const d of Object.values(MENU).flat()) { const l = layer(START, d); assert.ok(label(stuffOf(l)), d.name); } });

test('Orte: jeder Name führt hin, der Loop bleibt', () => {
  for (const w of WORLD_IDS) { const r = understand(WORLDS[w].name, { ...five, world: w === 'regen' ? 'mond' : 'regen' }); assert.equal(r.next.world, w, WORLDS[w].name); assert.deepEqual(base(r.next.layers), base(five.layers)); assert.ok(GROUPS[WORLDS[w].group] && PLACES[w], w); }
  for (const [t, w] of [['nach Tokio', 'tokio'], ['auf dem Schiff', 'schiff'], ['auf die Autobahn', 'autobahn'], ['in den Plattenladen', 'plattenladen']]) assert.equal(understand(t, five).next.world, w, t); assert.notEqual(understand('anderer Ort', five).next.world, five.world);
});
test('Anderer Ort: Erst wenn alle dran waren, wiederholt sich einer', () => { let s = { ...five }; const seen = new Set([s.world]); for (let i = 0; i < WORLD_IDS.length - 1; i++) { s = goTo(s, nextWorld(s)); assert.ok(!seen.has(s.world), s.world); seen.add(s.world); } assert.equal(seen.size, WORLD_IDS.length); });
test('Vorschläge versteht das Gerät selbst', () => { let s = structuredClone(START); for (let i = 0; i < 8; i++) { const l = [...suggest(s).matchAll(/„([^“]+)“/g)].map(m => m[1]); for (const t of l) assert.equal(understand(t, s).added.length, 1, t); if (!l.length) break; s = understand(l[0], s).next; } });
test('Alles aus der Klangliste lässt sich dazu nehmen und beim Namen nennen', () => {
  const list = JSON.parse(readFileSync(new URL('./klang/index.json', import.meta.url))); learn(list); for (const e of list.filter(e => ['inst', 'kit', 'perc'].includes(e.a))) { const d = fromEntry(e), s = addSound(START, d, { text: e.n }); assert.ok(s.layers.length >= 1, e.n); assert.ok(ROLES.includes(s.layers[0].role), e.n); if (e.a === 'inst') { const r = understand(e.n, START); assert.ok(r.added.length, e.n); } } learn([]);
  for (const d of Object.values(MENU).flat()) assert.ok(addSound(START, d).layers.length === 1, d.name); assert.ok(KNOWN.length > 60);
});
test('Claude liefert nur Wörter, die durch denselben Parser gehen', () => {
  assert.deepEqual(base(fromAI({ sounds: ['dunkle Kirchenorgel mit Hall'] }, five).next.layers).slice(5), ['Kirchenorgel']); for (const a of [null, {}, { sounds: [] }, { sounds: 'x' }, { sounds: ['Quatschophon'] }, { sounds: [5, {}] }, { sounds: ['Geige raus'] }]) assert.equal(fromAI(a, five), null);
});
test('Gleicher Start, gleicher Loop. Anderes Salz, anderer Loop', () => { assert.deepEqual(say('Kick', 'Geige').next, say('Kick', 'Geige').next); assert.notEqual(understand('Geige', { ...START, salt: 9 }).next.layers[0].seed, understand('Geige', START).next.layers[0].seed); const l = five.layers[4]; assert.ok(resound(five, l).inst); });
test('Gesprochen oder getippt', () => { assert.ok(spoken('', 'tiefe Kick und Snare')); assert.ok(!spoken('tief', 'tiefe')); assert.ok(!spoken('', 'tiefe Kick und', 'insertFromPaste')); });

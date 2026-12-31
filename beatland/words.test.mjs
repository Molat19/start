import test from 'node:test';
import assert from 'node:assert/strict';
import { understand, fromAI, nextWorld, goTo, learn, START, spoken } from './words.js';
import { SAY } from './klaenge.js';
import { WORLDS, WORLD_IDS, GROUPS } from './worlds.js';
import { PLACES } from './places.js';
import { compose } from './sound.js';
import { GENRES } from './genres.js';

const on = { ...START, genre: 'trap', bpm: 140, playing: true, seed: 5, melody: 5 };
const u = (t, s = on) => understand(t, s);

test('Genres, auch falsch verstandene', () => {
  for (const [t, g] of [['mach mir einen Trap Beat', 'trap'], ['dunklen Trap bitte', 'darktrap'], ['Dark Trap', 'darktrap'],
    ['UK Drill', 'drill'], ['Haus Musik', 'house'], ['so richtig Techno', 'techno'], ['Trapp', 'trap']])
    assert.equal(u(t).next.genre, g, t);
});
test('Alles in einem Satz', () => {
  const r = u('Mach mir dunklen Drill mit 145 und viel Regen', START);
  assert.equal(r.next.genre, 'drill'); assert.equal(r.next.bpm, 145);
  assert.ok(r.next.rain > .9); assert.ok(r.next.dark > .6); assert.ok(r.fresh && r.next.playing);
});
test('Kleine Änderungen lassen den Beat stehen', () => {
  for (const t of ['schneller', 'mehr Bass', 'härter', 'ohne Hi-Hats', 'mehr Regen', 'Drop']) {
    const r = u(t); assert.equal(r.fresh, false, t); assert.equal(r.next.seed, 5, t); assert.equal(r.next.genre, 'trap', t); assert.equal(r.travel, false, t); assert.equal(r.next.world, 'regen', t);
  }
  assert.equal(u('schneller').next.bpm, 148);
  assert.equal(u('ein bisschen langsamer').next.bpm, 136);
  assert.ok(u('mehr Bass').next.bass > on.bass);
  assert.ok(u('nicht so hart').next.hard < on.hard);
  assert.ok(u('nicht so dunkel').next.dark < on.dark);
  assert.equal(u('kein Regen').next.rain, 0);
  assert.ok(u('Drop').drop);
});
test('Spuren', () => {
  assert.ok(u('ohne Drums').next.mute.drums);
  assert.ok(u('Melodie weg').next.mute.melody);
  assert.deepEqual(u('nur Drums').next.mute, { hats: true, bass: true, melody: true });
  assert.ok(!u('Bass wieder rein', { ...on, mute: { bass: true } }).next.mute.bass);
  const r = u('neue Melodie'); assert.notEqual(r.next.melody, 5); assert.equal(r.next.seed, 5); assert.equal(r.fresh, false);
});
test('Neu würfeln', () => {
  for (const t of ['mach was Neues', 'überrasch mich', 'nochmal anders']) {
    const r = u(t); assert.ok(r.fresh, t); assert.notEqual(r.next.seed, 5, t); assert.equal(r.next.genre, 'trap', t);
    assert.notEqual(u(t, r.next).next.seed, r.next.seed, t);
  }
});
test('Pause und weiter', () => {
  assert.equal(u('Stopp').next.playing, false);
  assert.equal(u('weiter', { ...on, playing: false }).next.playing, true);
});
test('Freier Satz baut immer etwas, und immer dasselbe', () => {
  const a = u('nachts um drei auf der Autobahn', START), b = u('nachts um drei auf der Autobahn', START);
  assert.ok(a.next.genre && a.fresh); assert.deepEqual(a.next, b.next); assert.ok(a.vague); assert.equal(a.next.world, 'autobahn');
});
test('Welten per Stimme, der Beat läuft weiter', () => {
  for (const [t, w] of [['ab in die Wüste', 'wueste'], ['Unterwasser', 'tiefsee'], ['auf den Mond', 'mond'], ['Eis', 'eis'], ['Dschungel', 'riesenwald'], ['Lava', 'vulkan'], ['nach Ägypten', 'kairo'], ['auf die Überholspur', 'autobahn'],
    ['auf dem Schiff', 'schiff'], ['im Auto', 'cockpit'], ['auf dem Auto', 'aussicht'], ['neben einem Auto', 'aussicht'], ['auf der Straße', 'landstrasse'], ['Autobahn', 'autobahn'], ['in einem Laden', 'plattenladen'], ['am Fluss', 'herbstfluss'], ['am Meer', 'ozean'], ['Studio über der Stadt', 'studiostadt'], ['Tokio', 'tokio']]) {
    const r = u(t); assert.equal(r.next.world, w, t); assert.ok(r.travel, t); assert.equal(r.fresh, false, t); assert.equal(r.next.seed, 5, t);
  }
  const d = u('Drill unter Wasser', START); assert.equal(d.next.genre, 'drill'); assert.equal(d.next.world, 'tiefsee'); assert.ok(d.fresh);
  for (const t of ['andere Welt', 'nächste Welt', 'woanders hin']) { const r = u(t); assert.notEqual(r.next.world, 'regen', t); assert.ok(r.travel && !r.fresh, t); }
  assert.equal(u('bleib hier').next.journey, false); assert.equal(u('bleib hier').travel, false);
  assert.equal(u('mehr Regen', { ...on, world: 'eis' }).sign, 'MEHR SCHNEE');
});
test('Allgemeine Wörter führen jedes Mal woanders hin', () => {
  for (const [t, g] of [['ich will in die Stadt', 'stadt'], ['andere Stadt', 'stadt'], ['auf einen Berg', 'berge'], ['in den Wald', 'wald'], ['anderes Studio', 'innen']]) {
    let st = on; const got = new Set(); for (let i = 0; i < 3; i++) { const r = u(t, st); assert.equal(WORLDS[r.next.world].group, g, t); assert.equal(r.fresh, false, t); got.add(r.next.world); st = r.next; } assert.equal(got.size, 3, t);
  }
});
test('Jeder Ort ist vollständig und über seinen Namen erreichbar', () => {
  assert.deepEqual(Object.keys(PLACES).sort(), [...WORLD_IDS].sort());
  for (const id of WORLD_IDS) { const w = WORLDS[id]; assert.ok(GROUPS[w.group], id); assert.equal(u(w.name, { ...on, world: id === 'mond' ? 'regen' : 'mond' }).next.world, id, w.name); }
  for (const g in GENRES) for (const id of GENRES[g].worlds) assert.ok(WORLDS[id], id);
});
test('Die Reise wechselt die Art der Orte', () => {
  let st = { ...START, genre: 'trap', seed: 3 }; for (let i = 0; i < 30; i++) { const n = nextWorld(st); assert.notEqual(WORLDS[n].group, WORLDS[st.world].group); st = goTo(st, n); }
});
test('Jeder neue Beat zeigt eine andere Welt', () => {
  let st = on; for (const t of ['Drill', 'House', 'Trap', 'Techno', 'Dark Trap', 'Trap', 'was Neues']) { const r = u(t, st); assert.notEqual(r.next.world, st.world, t); st = r.next; }
});
test('Die Reise zeigt alle Welten, bevor sich eine wiederholt', () => {
  for (let seed = 0; seed < 50; seed++) for (const genre in GENRES) {
    let st = { ...START, genre, seed }; const got = [st.world];
    for (let i = 1; i < WORLD_IDS.length; i++) { st = goTo(st, nextWorld(st)); got.push(st.world); }
    assert.equal(new Set(got).size, WORLD_IDS.length, got.join());
    const n = nextWorld(st); assert.ok(WORLDS[n] && n !== st.world);
  }
});
test('Gesang wird ehrlich abgelehnt und ändert nichts', () => {
  const r = u('sing mir was mit Gesang'); assert.equal(r.next.genre, 'trap'); assert.equal(r.next.seed, 5); assert.ok(r.hint);
});
test('KI-Antwort wird begrenzt', () => {
  assert.equal(fromAI({ genre: 'polka' }, START, 'x'), null);
  const r = fromAI({ genre: 'house', bpm: 900, rain: 'viel', hard: 7, sign: '<b>nacht</b> fahrt durch berlin', mute: ['bass', 'x'] }, START, 'x');
  assert.equal(r.next.bpm, 200); assert.equal(r.next.hard, 1); assert.equal(r.next.rain, GENRES.house.look.rain);
  assert.ok(!/[<>]/.test(r.sign)); assert.deepEqual(r.next.mute, { bass: true });
});
test('Beats sind spielbar', () => {
  for (const g in GENRES) for (let seed = 0; seed < 200; seed++) {
    const c = compose(g, seed, seed + 1);
    assert.equal(c.bars.length, 4);
    for (const b of c.bars) {
      assert.ok(b.kick.length && b.bass.length, g);
      for (const n of b.bass) assert.ok(n.n >= 26 && n.n <= 50 && n.len > 0, `${g} bass ${n.n}`);
      for (const n of b.mel) assert.ok(n.n >= 45 && n.n <= 96 && n.s >= 0 && n.s < 16, `${g} mel ${n.n}`);
    }
  }
});
test('Rock und seine Verwandten', () => {
  for (const t of ['mach mir einen Rock Beat', 'Punkrock', 'Heavy Metal', 'Hardrock', 'Punk', 'Grunge']) { const r = u(t, START); assert.equal(r.next.genre, 'rock', t); assert.ok(r.fresh, t); }
  assert.ok(u('Punk', START).next.bpm > 150); assert.ok(u('Heavy Metal', START).next.hard > .8);
  for (let i = 1; i < 60; i++) { const s = compose('rock', i, i); for (const b of s.bars) { assert.deepEqual(b.snare, [4, 12]); for (const n of [...b.gtr.riff, ...b.gtr.open]) { assert.ok(n.n[0] >= 36 && n.n[0] <= 52); assert.equal(n.n[1] - n.n[0], 7); } } }
});
test('Instrumente per Stimme, der Beat bleibt', () => {
  for (const [t, slot, ids] of [['mit Geige', 'lead', ['geige', 'geigelangsam', 'geigen']], ['Klavier', 'lead', null], ['mach die Sitar rein', 'lead', ['sitar']], ['ich will ein Cello', 'lead', null], ['mit Bongos', 'perc', ['bongo']], ['echtes Schlagzeug', 'drums', null], ['Drumcomputer', 'drums', ['lab']], ['Slapbass', 'bass', ['slapbass']], ['Kirchenorgel', 'lead', null], ['E-Gitarre', 'lead', null], ['Chor', 'lead', null], ['Spieldose', 'lead', ['spieldose']]]) {
    const r = u(t); assert.ok(r.next.pick[slot], t); if (ids) assert.ok(ids.includes(r.next.pick[slot]), t + ': ' + r.next.pick[slot]); assert.equal(r.fresh, false, t); assert.equal(r.next.seed, 5, t); assert.equal(r.travel, false, t); assert.equal(r.next.world, 'regen', t);
  }
  const k = u('mit Klavier'), n = u('ohne Klavier', k.next); assert.ok(!n.next.pick.lead); assert.ok(n.next.no.includes('steinway')); assert.ok(!u('Klavier', n.next).next.no.includes('steinway'));
  const z = u('Klavier und Geige'); assert.ok(z.next.pick.lead && /geige/.test(z.next.pick.second)); const o = u('nur Harfe'); assert.ok(o.next.mute.drums && o.next.mute.bass && !o.next.mute.melody);
  assert.notEqual(u('andere Drums').next.drumset, on.drumset); assert.equal(u('andere Drums').fresh, false); assert.equal(u('andere Drums').next.sound, on.sound);
  const a = u('andere Klänge', k.next); assert.notEqual(a.next.sound, on.sound); assert.deepEqual(a.next.pick, {}); assert.equal(a.fresh, false); assert.ok(u('anderer Bass').next.pick.bass);
  const d = u('Dark Trap mit Cello und Regen', START); assert.equal(d.next.genre, 'darktrap'); assert.ok(d.fresh && /cell/.test(d.next.pick.lead)); assert.equal(u('Trap mit 808').next.pick.drums, undefined);
  const f = u('House', d.next); assert.deepEqual(f.next.pick, {}); assert.equal(f.next.sound, f.next.seed);
});
test('Namen aus dem Verzeichnis und kein Instrument klaut einen Ort', () => {
  learn([{ id: 'xy', n: 'Gestrichenes Glas', a: 'inst', g: 'Flächen' }]); assert.equal(u('gestrichenes Glas').next.pick.pad, 'xy'); learn([]);
  for (const s of SAY) { const t = s.name.toLowerCase(); assert.ok(u(t).next.pick[s.slot], t); assert.equal(u(t).next.world, 'regen', t); }
  for (const w of WORLD_IDS) assert.deepEqual(u(WORLDS[w].name).next.pick, {}, WORLDS[w].name);
});
test('KI darf ein Instrument vorschlagen', () => {
  assert.equal(fromAI({ genre: 'rock', instrument: 'Hammondorgel' }, START, 'x').next.genre, 'rock'); assert.ok(fromAI({ genre: 'trap', instrument: 'Sitar' }, START, 'x').next.pick.lead === 'sitar'); assert.deepEqual(fromAI({ genre: 'trap', instrument: 42 }, START, 'x').next.pick, {});
});
test('Kein Feld überschreibt eine Methode mit demselben Namen (das hat schon einmal das Bild angehalten)', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['world.js', 'sound.js', 'klang.js', 'places.js']) for (const body of readFileSync(new URL('./' + f, import.meta.url), 'utf8').split(/\nexport class |\nclass /).slice(1)) {
    const methods = new Set([...body.matchAll(/^  (?:async )?(\w+)\([^\n]*?\) \{/gm)].map(m => m[1])), fields = new Set([...body.matchAll(/this\.(\w+)\s*(?:\|\||\?\?|[-+*/])?=[^=>]/g)].map(m => m[1])); for (const o of body.matchAll(/Object\.assign\(this, \{([\s\S]*?)\}\);/g)) for (const m of o[1].matchAll(/(?:^|[,{ ])(\w+):/g)) fields.add(m[1]);
    assert.deepEqual([...methods].filter(m => fields.has(m)), [], f);
  }
});
test('Diktat über die Tastatur wird erkannt, Tippen und Einfügen nicht', () => {
  assert.ok(spoken('', 'Trap am Meer', 'insertText')); assert.ok(spoken('Trap', 'Trap am Meer bei Nacht', 'insertCompositionText')); assert.ok(spoken('', 'Trap', 'insertDictationResult'));
  assert.ok(!spoken('Tra', 'Trap', 'insertText')); assert.ok(!spoken('dunkler ', 'dunkler Schlagzeug', 'insertText')); assert.ok(!spoken('', 'Trap am Meer', 'insertFromPaste')); assert.ok(!spoken('Trap am Meer', 'Trap am Mee', 'deleteContentBackward'));
});
test('Auflösung: langsame Geräte werden in Sekunden flüssig, gedrosselte bleiben scharf', async () => {
  globalThis.document ??= {}; const { World } = await import('./world.js'); const run = (cost, sec) => { const w = Object.assign(Object.create(World.prototype), { fixed: 0, ms: [], scale: 1, main: { w: 9 } }); for (let t = 0; t < sec * 1000;) { const d = cost(w.scale); w.pace(d); t += d; } return w; };
  assert.equal(run(() => 16.7, 20).scale, 1); assert.equal(run(() => 33.3, 20).scale, 1);                    // schnell genug, oder vom Stromsparmodus gebremst
  const slow = run(s => 40 + 800 * s * s, 6); assert.ok(slow.scale <= .3 && slow.lean); const mid = run(s => 8 + 30 * s * s, 20); assert.ok(mid.scale >= .5 && mid.scale < 1 && !mid.lean);
});

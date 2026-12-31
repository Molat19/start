import test from 'node:test';
import assert from 'node:assert/strict';
import { understand, paintNote, START, MAX } from './words.js';
import { clean, Shelf, title, freshId } from './merken.js';
import { midi, wav, zip, crc, plan, seam, easy, fileName } from './mitnehmen.js';
import { pattern } from './loop.js';

const say = (...l) => l.reduce((r, t) => understand(t, r.next), { next: structuredClone(START) }).next, five = say('tiefe Kick', 'Snare', 'schnelle Hi-Hats', 'dunkle 808', 'Geige', 'Regen');
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
// ein falsches Konto: antwortet wie die echte Datenbank, mit Verzögerung
const cloud = (docs = {}) => { const m = new Map(Object.entries(docs)), subs = [], snap = () => ({ docs: [...m].map(([id, v]) => ({ id, exists: true, data: () => v })), metadata: { fromCache: false, hasPendingWrites: false } }), tell = () => subs.forEach(f => f(snap())); return { m, tell, n: 0, doc(id) { return { set: async v => { this.n++; await null; m.set(id, v); tell(); }, delete: async () => { await null; m.delete(id); tell(); } }; }, onSnapshot(f) { subs.push(f); queueMicrotask(tell); return () => {}; } }; }, rest = () => new Promise(r => setTimeout(r, 20));

test('Gespeichert und geladen ist derselbe Loop', () => {
  const s = paintNote(five, 5, 3, 2), c = clean(JSON.parse(JSON.stringify(s))); assert.equal(c.layers.length, 6); for (let i = 0; i < 6; i++) assert.deepEqual(pattern(c.layers[i], c), pattern(s.layers[i], s)); assert.equal(c.world, s.world); assert.deepEqual(clean(c), c); assert.ok(c.next > 6); assert.deepEqual(c.layers[4].notes, s.layers[4].notes);
});
test('Kaputte Daten machen nichts kaputt', () => {
  for (const x of [null, 5, 'x', {}, { layers: [] }, { layers: five.layers, world: 'gibtsnicht' }, { layers: [{ role: 'quatsch', id: 1 }], world: 'regen' }]) assert.equal(clean(x), null);
  const c = clean({ world: 'regen', bpm: 1e9, hard: 'laut', style: 'polka', layers: [...five.layers, ...five.layers, { ...five.layers[0], id: 99, vol: NaN, grid: [1], notes: Array(16).fill('a'), feel: { pitch: 1e6, evil: 1 } }] }); assert.equal(c.bpm, 200); assert.equal(c.hard, START.hard); assert.equal(c.style, null); assert.equal(c.layers.length, 7); assert.deepEqual(c.layers[6].feel, { pitch: 2 }); assert.equal(c.layers[6].grid, null); assert.equal(c.layers[6].notes, null); assert.ok(c.layers.length <= MAX); c.layers.forEach(l => pattern(l, c));
});
test('Das Regal merkt sich alles über den Besuch hinaus', () => {
  const box = memory(), a = new Shelf(box), id = freshId(); a.put(id, { st: clean(five) }, 10); a.put('zweiter', { st: clean(say('Kick', 'Klavier')) }, 20); a.put(id, { name: 'Nachts' }, 30); a.put(id, { pic: 'data:image/jpeg;base64,AAAA' }, 99);
  const b = new Shelf(box); assert.deepEqual(b.list().map(title), ['Nachts', title(b.get('zweiter'))]); assert.equal(b.get(id).at, 30, 'ein Bild macht den Loop nicht neuer'); assert.ok(b.get(id).pic); b.remove(id); assert.equal(new Shelf(box).list().length, 1); assert.equal(a.put('böse/../id', { st: clean(five) }), null); assert.equal(a.put(id, { st: clean(five), pic: 'javascript:alert(1)' }).pic, '');
  box.setItem('beatland-loops', '{kaputt'); assert.equal(new Shelf(box).list().length, 0); const full = { getItem: () => null, setItem() { throw new Error('voll'); } }; assert.ok(new Shelf(full).put(id, { st: clean(five) }));
});
test('Mit dem Konto: Neues geht hoch, Fremdes kommt dazu, Gelöschtes bleibt gelöscht', async () => {
  const far = { name: 'Vom Handy', at: 500, st: clean(say('Kick', 'Harfe')), pic: '' }, col = cloud({ handy: far }), box = memory(), a = new Shelf(box); a.put('hier', { st: clean(five) }, 100); a.connect(col); await rest(); assert.deepEqual([...col.m.keys()].sort(), ['handy', 'hier']); assert.deepEqual(a.list().map(i => i.id), ['handy', 'hier']);
  a.put('hier', { name: 'eins' }, 600); a.put('hier', { name: 'zwei' }, 601); a.put('hier', { name: 'drei' }, 602); await rest(); assert.equal(col.m.get('hier').name, 'drei'); const n = col.n; col.tell(); await rest(); assert.equal(col.n, n, 'ohne Änderung wird nichts geschrieben');
  col.m.delete('hier'); col.tell(); await rest(); assert.equal(a.get('hier'), null, 'woanders gelöscht'); a.remove('handy'); await rest(); assert.equal(col.m.size, 0); assert.equal(a.list().length, 0);
  const off = new Shelf(memory()); off.put('altes', { st: clean(five) }, 5); off.items.get('altes').up = true; off.remove('altes'); const later = cloud({ altes: { name: '', at: 5, st: clean(five), pic: '' } }); off.connect(later); await rest(); assert.equal(later.m.size, 0, 'ohne Netz gelöscht, beim Verbinden nachgeholt');
});
test('MIDI: gültige Datei, jede Spur mit Namen, jede Note geht auch wieder aus', () => {
  for (const st of [five, say('House', 'Kick', 'Akkorde', 'Synthbass'), say('Drill', 'schnelle Hi-Hats', '808', 'Flöte'), say('Rock', 'Gitarrenriff', 'tiefe Toms', 'Congas')]) {
    const b = midi(st), d = new DataView(b.buffer), str = (o, n) => new TextDecoder().decode(b.subarray(o, o + n)); assert.equal(str(0, 4), 'MThd'); assert.equal(d.getUint16(12), 480); const n = d.getUint16(10); let o = 14; const names = [];
    for (let i = 0; i < n; i++) { assert.equal(str(o, 4), 'MTrk'); const end = o + 8 + d.getUint32(o + 4); o += 8; let t = 0, run = 0; const on = new Map(), vlq = () => { let v = 0, x; do { x = b[o++]; v = v << 7 | x & 127; } while (x & 128); return v; };
      while (o < end) { t += vlq(); const s = b[o++]; if (s === 255) { const k = b[o++], len = vlq(); if (k === 3) names.push(str(o, len)); if (k === 81) assert.equal(Math.round(6e7 / (b[o] << 16 | b[o + 1] << 8 | b[o + 2])), st.bpm); o += len; if (k === 47) assert.equal(o, end); } else { const key = b[o++], v = b[o++]; assert.ok(key < 128 && v < 128); if (s >> 4 === 9) { on.set(key, (on.get(key) || 0) + 1); run++; } else { assert.equal(s >> 4, 8); on.set(key, on.get(key) - 1); } } }
      assert.equal(o, end); assert.equal(t, 64 * 120, 'genau vier Takte'); assert.ok([...on.values()].every(v => v === 0)); if (i) assert.ok(run > 0, names.at(-1)); }
    assert.equal(o, b.length); assert.deepEqual(names.slice(1), st.layers.filter(l => l.role !== 'amb').map(l => l.name));
  }
  assert.equal(new DataView(midi({ ...five, layers: five.layers.map(l => ({ ...l, mute: l.id !== 1 })) }).buffer).getUint16(10), 2, 'was aus ist, kommt nicht mit');
});
test('WAV und ZIP: richtige Köpfe, richtige Prüfsumme', async () => {
  const w = wav([new Float32Array([0, 1, -1, 2]), new Float32Array(4)], 44100), d = new DataView(w.buffer); assert.equal(w.length, 60); assert.equal(d.getUint32(4, true), 52); assert.equal(d.getInt16(48, true), 32767); assert.equal(d.getInt16(52, true), -32767); assert.equal(d.getInt16(56, true), 32767, 'zu laut wird gekappt'); assert.equal(crc(new TextEncoder().encode('123456789')), 0xCBF43926);
  const z = new Uint8Array(await zip([['Felstürme/a.txt', new TextEncoder().encode('hallo')], ['b.wav', w]]).arrayBuffer()), e = new DataView(z.buffer, z.length - 22); assert.equal(e.getUint32(0, true), 0x06054b50); assert.equal(e.getUint16(10, true), 2); assert.equal(e.getUint32(12, true) + e.getUint32(16, true) + 22, z.length); assert.equal(fileName('Fels/türme: "a" 140 BPM'), 'Fels türme a 140 BPM');
});
test('Video: jeder Sound steigt ein, dann Drop auf einem neuen Viertakter, nie endlos', () => { for (let n = 1; n <= MAX; n++) for (const bpm of [60, 90, 140, 200]) { const p = plan(n, bpm); assert.equal(p.enter.length, n); assert.ok(p.enter.every((x, i) => !i || x > p.enter[i - 1])); assert.ok(p.gap > p.enter.at(-1)); assert.equal((p.gap + 1) % 4, 0); assert.equal(p.end, p.gap + 5); assert.ok(p.end * 240 / bpm < 90, `${n} ${bpm}`); } });
test('Die Naht vom Loop: das Ende trifft auf den Anfang, ab 10 ms ist alles unverändert', () => { const n = 5000, a = Float32Array.from({ length: 2 * n + 2048 }, (_, i) => Math.sin(i * .013) * .5), o = seam(a, n); assert.equal(o.length, n); assert.ok(Math.abs(o[0] - a[2 * n]) < 1e-6); assert.ok(Math.abs(o[0] - o[n - 1]) < .01); assert.equal(o[441], a[n + 441]); assert.equal(o[n - 1], a[2 * n - 1]); });
test('Video: das Format wird aus der Datei gelesen', async () => { assert.equal(await easy(new Blob(['....ftypisom....avc1..avcC..mp4a'])), true); assert.equal(await easy(new Blob(['....ftypisomavc1....vp09....mp4a'])), false); assert.equal(await easy(new Blob(['....ftypisom..avcC..Opus'])), false); });

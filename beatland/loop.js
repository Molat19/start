// Der Loop: Jeder Sound ist eine Spur mit eigenem Muster über 16 Schritte. Vier Takte laufen im Kreis, damit die Akkorde wandern können.
// Alle Spuren teilen sich Tonart und Akkordfolge, darum passt jeder neue Sound zu dem, was schon läuft. Hier wird nur gerechnet, gespielt wird in sound.js.
import { GENRES, rng, hash, clamp } from './genres.js';

export const SCALES = { moll: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], phryg: [0, 1, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10] };
const KEYS = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
export const DRUMS = ['kick', 'snare', 'clap', 'rim', 'hat', 'open', 'ride', 'crash', 'shaker', 'tom', 'perc'];
export const TUNES = ['lead', 'arp', 'chords', 'pad', 'riff'];
export const TONAL = ['bass', ...TUNES];                           // Spuren, denen man eine eigene Melodie malen kann
export const ROLES = [...DRUMS, ...TONAL, 'amb', 'shot'];

const KICKS = {
  trap: [[0, 6, 10], [0, 7, 10], [0, 3, 10], [0, 6, 7, 13]], darktrap: [[0, 10], [0, 7], [0, 3, 11]], drill: [[0, 6, 11], [0, 3, 10], [0, 7, 10, 14]],
  rock: [[0, 8], [0, 7, 8], [0, 6, 8, 10], [0, 2, 8, 10], [0, 8, 10], [0, 3, 8, 11]],
};
// Riffs: [Schritt, Länge, gedämpft?]
const RIFF = [
  [[0, 2, 0], [2, 2, 1], [4, 2, 1], [6, 2, 0], [8, 2, 1], [10, 2, 1], [12, 2, 0], [14, 2, 1]], [[0, 3, 0], [3, 3, 0], [6, 2, 0], [8, 2, 1], [10, 2, 1], [12, 4, 0]],
  [[0, 2, 1], [2, 1, 1], [3, 1, 1], [4, 2, 0], [6, 2, 1], [8, 2, 1], [10, 1, 1], [11, 1, 1], [12, 4, 0]], [[0, 6, 0], [6, 2, 1], [8, 2, 1], [10, 6, 0]],
];
const OPEN = [[[0, 6, 0], [6, 2, 0], [8, 4, 0], [12, 4, 0]], [[0, 8, 0], [8, 8, 0]], [[0, 3, 0], [3, 3, 0], [6, 4, 0], [10, 2, 0], [12, 4, 0]]];
const RHYTHM = {
  trap: [[0, 3, 6, 8, 11, 14], [0, 2, 3, 6, 8, 11], [0, 3, 6, 10, 12], [0, 4, 6, 8, 12, 14]], darktrap: [[0, 6, 12], [0, 3, 6, 12], [0, 8, 11], [0, 5, 10]], drill: [[0, 3, 6, 8, 11, 14], [0, 3, 6, 9, 12], [2, 3, 6, 8, 11]],
  house: [[0, 3, 6, 10, 13], [2, 5, 8, 11, 14], [0, 3, 7, 10, 14]], techno: [[3, 6, 11], [2, 5, 8, 11, 14], [6, 14], [3, 11, 14]], rock: [[0, 3, 6, 8, 12], [0, 4, 6, 8, 14], [0, 6, 8, 12, 14], [0, 2, 4, 8, 11]],
};
const LONG = [[0, 8], [0, 6, 12], [0, 10], [0, 12]], ANSWER = [[10, 12, 14], [6, 14], [2, 7, 10], [7, 11, 14]], HOUSEBASS = [[2, 6, 10, 14], [0, 3, 6, 10, 14], [2, 3, 6, 10, 11, 14]];
const EVEN = [0, 2, 4, 6, 8, 10, 12, 14], ALL = [...Array(16).keys()], FOUR = [0, 4, 8, 12];
export const styleOf = (l, st) => l?.style || st.style || 'trap';

// Was alle Spuren gemeinsam haben
export function songOf(st) {
  const S = st.style || 'trap', g = GENRES[S], k = rng(hash(st.seed + '|ton')), r = rng(hash(`${st.seed}|${S}`)), pick = a => a[Math.floor(r() * a.length)], four = S === 'house' || S === 'techno';
  const root = 29 + (((Math.floor(k() * 8) + (st.tone || 0)) % 12) + 12) % 12, scale = SCALES[pick(g.scales)], prog = pick(g.prog);   // F1 bis C2: tief, aber auf kleinen Boxen noch da
  return { root, scale, prog, key: KEYS[root % 12] + '-Moll', kick: four ? [FOUR, FOUR] : [pick(KICKS[S]), pick(KICKS[S])], top: 60 + (root % 12) - (root % 12 > 6 ? 12 : 0) };
}

// Muster einer Spur: vier Takte mit Ereignissen { s: Schritt, v: Stärke, len: Länge in Schritten, n: Töne, sub: Unterteilung, k: welcher Schlag, slide }
export function pattern(l, st) {
  const S = styleOf(l, st), song = songOf(st), r = rng(hash(`${l.seed}|muster`)), pick = a => a[Math.floor(r() * a.length)], F = l.feel || {}, sp = F.speed || 0, nth = l.nth || 0, four = S === 'house' || S === 'techno', { root, scale, prog, top } = song;
  const note = (deg, base) => base + scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7), gap = (d, b) => note(prog[b] + d, 0) - note(prog[b], 0), low = deg => { let n = note(deg, root); while (n > root + 7) n -= 12; while (n < 28) n += 12; return n; }, near = deg => deg > 3 ? deg - 7 : deg, fold = n => { while (n > 96) n -= 12; while (n < 40) n += 12; return n; };
  const up = 12 * (F.pitch || 0), same = m => [m, m, m, m], swap = (a, b) => [a, b, a, b];
  let m = same([]), ev = () => ({ v: 1 }), at = null, hold = false;  // m: Schritte je Takt, ev: was auf einem Schritt passiert, at: Töne einer Stufe über dem Akkord des Taktes

  if (l.role === 'kick') {
    m = nth ? same(pick([[6, 14], [3, 11], [10], [7, 15]])) : l.roll && !four ? swap(pick(KICKS[S]), pick(KICKS[S])) : swap(...song.kick);
    if (sp > 0) { const x = pick([[3, 11], [6, 14], [7, 15], [2, 10]]); m = m.map(a => [...a, ...x]); } if (sp < 0) m = same(four ? [0, 8] : [0]); ev = s => ({ v: s % 4 === 0 || !four ? 1 : .8 });
  } else if (l.role === 'snare' || l.role === 'clap') {
    const back = S === 'rock' || four ? same([4, 12]) : S === 'drill' ? swap([8], [12]) : same([8]), ghost = pick(l.role === 'clap' ? [[15], [7], [3, 12]] : [[7, 15], [3, 10], [6, 9, 15], [2, 7, 11]]);
    m = nth ? same(ghost) : l.roll ? back.map((a, b) => b % 2 ? [...a, ...ghost] : a) : back; if (sp > 0) m = m.map((a, b) => [...a, b % 2 ? 14 : 10, 15]); if (sp < 0) m = same([8]); const main = back.flat(); ev = s => ({ v: main.includes(s) && !nth ? 1 : .5, sub: sp > 0 && s === 14 ? 3 : 1 });
  } else if (l.role === 'rim') { m = same(sp < 0 ? [6] : sp > 0 ? pick([[0, 3, 6, 9, 11, 14], [1, 3, 6, 9, 11, 14]]) : pick([[3, 6, 11], [2, 5, 10, 13], [6, 9, 14], [0, 3, 6, 10, 12]])); ev = s => ({ v: s % 4 ? .85 : 1 }); }
  else if (l.role === 'hat') {
    const rolls = [pick([6, 7, 14]), pick([3, 10, 15])], base = S === 'drill' ? pick([[0, 3, 6, 8, 11, 14], [0, 2, 3, 6, 8, 10, 11, 14]]) : S === 'house' ? pick([[2, 6, 10, 14], ALL.filter(s => s % 4 !== 2)]) : S === 'techno' ? pick([ALL, [2, 6, 10, 14]]) : EVEN;
    m = nth ? same(pick([[1, 5, 9, 13], [3, 7, 11, 15], [7, 15]])) : [0, 1, 2, 3].map(b => { const a = sp > 0 ? ALL : sp < 0 ? FOUR : base, x = rolls[b % 2]; return four || S === 'rock' || sp < 0 || a.includes(x) ? a : [...a, x]; });
    ev = (s, b) => { const roll = !four && S !== 'rock' && sp >= 0 && !nth && (s === rolls[b % 2] || (b === 3 && s === 14) || (sp > 0 && s === rolls[(b + 1) % 2])); return { v: s % 4 === 0 ? .9 : s % 2 ? .5 : S === 'techno' ? .95 : .7, sub: roll ? [3, 4, 6, 3][(b + (l.seed & 3)) % 4] : 1 }; };
  } else if (l.role === 'open') { m = four ? same(sp < 0 ? [6, 14] : [2, 6, 10, 14]) : S === 'rock' ? same(pick([[6], [14], [6, 14]])) : swap(pick([[14], [6], [10]]), pick([[6], [14], [6, 14]])); if (sp > 0) m = m.map(a => [...a, 3, 11]); }
  else if (l.role === 'ride') { m = same(sp > 0 ? EVEN : sp < 0 ? [0, 8] : pick([FOUR, [2, 6, 10, 14], [0, 4, 7, 8, 12, 15]])); ev = s => ({ v: s % 8 ? .7 : 1 }); }
  else if (l.role === 'crash') { m = [[0], [], sp > 0 ? [0] : [], []]; }
  else if (l.role === 'shaker') { m = same(sp < 0 ? [2, 6, 10, 14] : sp > 0 || four ? ALL : EVEN); ev = s => ({ v: s % 4 === 2 ? 1 : s % 2 ? .45 : .7, k: s % 4 ? 1 : 0 }); }
  else if (l.role === 'tom') { const a = pick([[0, 3, 6], [10, 12, 14], [3, 6, 11, 14], [0, 6, 12], [7, 10, 13]]); m = [a, a, a, sp < 0 ? a : [...a, 13, 15]]; if (sp > 0) m = m.map(x => [...x, 2, 5, 9]); ev = (s, b) => ({ v: .7 + .3 * (s % 4 === 0), k: s >> 2 }); }
  else if (l.role === 'perc') { const n = clamp(({ house: 6, techno: 4, trap: 4, drill: 4, darktrap: 3, rock: 4 })[S] + sp * 3, 2, 11), o = ALL.map(s => [r() + (s % 4 ? 0 : .5), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]), k = ALL.map(() => Math.floor(r() * 9)), v = ALL.map(() => .55 + r() * .45); m = same(o.slice(0, n)); ev = s => ({ v: v[s], k: k[s] }); }

  else if (l.role === 'bass') {
    const own = l.roll || nth, sub = !four && S !== 'rock', slides = ALL.map(() => r() < .3 || S === 'drill' ? pick([12, 7, -5]) : 0), jump = ALL.map(() => r() < .35 ? pick([7, 12, -2]) : 0);
    m = sp < 0 ? same([0]) : sub ? (own ? swap(pick(KICKS[S]), pick(KICKS[S])) : swap(...song.kick)) : S === 'house' ? same(pick(HOUSEBASS)) : S === 'techno' ? same(own ? pick([[2, 6, 10, 14], [2, 3, 6, 7, 10, 11, 14, 15]]) : ALL.filter(s => s % 4)) : same(pick(RIFF).map(x => x[0]));
    if (sp > 0) m = m.map(a => [...a, ...(sub ? [3, 8, 12, 14] : EVEN)]);
    at = (d, b) => { let n = low(prog[b]) + gap(d, b) + up; while (n > 55) n -= 12; while (n < 24) n += 12; return [n]; };
    ev = (s, b, i, a) => { const end = a[i + 1] ?? 16, last = i === a.length - 1; let n = low(prog[b]), d = 0; if (sub) { n += last && i ? jump[s] : 0; d = last && i ? { 7: 4, 12: 7, [-2]: -1 }[jump[s]] || 0 : 0; n = n > 48 ? n - 12 : Math.max(28, n); } else if (S === 'house' && i % 3 === 2 && n < 38) { n += 12; d = 7; } const gap = end - s; return { v: S === 'techno' ? (s % 4 === 2 ? 1 : .75) : 1, len: sub ? Math.min(gap, S === 'darktrap' ? 9 : 6) : S === 'house' ? Math.min(gap, 1.7) : Math.min(gap, 2), n: [n + up], d, slide: sub && last ? slides[s] : 0 }; };
  } else if (l.role === 'lead') {
    const base = sp < 0 || nth % 3 === 1 ? pick(LONG) : nth % 3 === 2 ? pick(ANSWER) : sp > 0 ? EVEN.filter((s, i) => !i || r() < .85) : pick(RHYTHM[S]), hop = [-2, -1, -1, 0, 1, 1, 2, 3], deg = [];
    let d = pick([0, 2, 4]) + (nth % 3 === 1 ? 2 : 0); for (const s of ALL) { if (base.includes(s)) { deg[s] = d; d = clamp(d + pick(hop), -3, 8); } else deg[s] = null; } let near_ = deg[base[0]]; for (const s of ALL) if (deg[s] === null) deg[s] = clamp(near_ + pick([0, 1, 2, -1]), -3, 9); else near_ = deg[s];
    const bend = ALL.map(() => pick([-2, 1, 2, 4])), high = top + (S === 'darktrap' ? 0 : 12) - (nth % 3 === 1 ? 12 : 0) + up; m = same(base); at = (d, b) => [fold(note(d + (four ? prog[b] : near(prog[b])), high))];
    ev = (s, b, i, a) => { const x = b === 3 && i >= a.length / 2 ? clamp(deg[s] + bend[s], -3, 9) : deg[s]; return { v: s % 4 ? .75 : 1, len: Math.min(8, ((a[i + 1] ?? 16) - s) * (F.len < 0 ? .4 : 1)), d: x, n: at(x, b) }; };
  } else if (l.role === 'arp') {
    const shape = pick([[0, 2, 4, 7], [0, 4, 2, 7], [7, 4, 2, 0], [0, 2, 4, 2], [0, 4, 7, 9], [0, 2, 4, 7, 4, 2]]), base = sp > 0 ? ALL : sp < 0 ? FOUR : nth ? pick([[0, 3, 6, 9, 12, 15], [2, 6, 10, 14]]) : four ? pick([[0, 3, 6, 8, 11, 14], EVEN]) : pick([EVEN, [0, 2, 3, 6, 8, 10, 11, 14], [0, 3, 6, 8, 11, 14]]); m = same(base); at = (d, b) => [fold(note(d + near(prog[b]), top + (nth ? 12 : 0) + up))];
    ev = (s, b, i, a) => ({ v: s % 4 ? .7 : 1, len: Math.min(4, (a[i + 1] ?? 16) - s), d: shape[i % shape.length], n: at(shape[i % shape.length], b) });
  } else if (l.role === 'chords') {
    const base = sp < 0 ? [0] : sp > 0 ? EVEN : four ? pick(RHYTHM[S].filter(a => a.length > 2)) : pick([[0, 8], [0, 10], [0, 6, 12], [0, 3, 8]]), ns = S === 'house' ? [0, 2, 4, 6] : [0, 2, 4]; m = same(base); at = (d, b) => ns.map(k => note(near(prog[b]) + d + k, top + up));
    ev = (s, b, i, a) => ({ v: s % 4 ? .85 : 1, len: F.len < 0 ? 1 : four ? Math.min(1.5 + (F.len > 0 ? 4 : 0), (a[i + 1] ?? 16) - s) : (a[i + 1] ?? 16) - s, d: 0, n: at(0, b) });
  } else if (l.role === 'pad') { m = same(sp > 0 ? FOUR : [0]); at = (d, b) => [0, 2, 4].map(k => note(near(prog[b]) + d + k, top - (nth ? 0 : 12) + up + (nth ? 12 : 0))); ev = (s, b, i, a) => ({ v: 1, len: (a[i + 1] ?? 16) - s, d: 0, n: at(0, b) }); }
  else if (l.role === 'riff') { const a = sp < 0 ? pick(OPEN) : pick(RIFF), of = new Map(a.map(x => [x[0], x])); m = same(a.map(x => x[0])); at = (d, b) => { const n = low(prog[b]), p = (n + 12 > 51 ? n : n + 12) + gap(d, b) + Math.max(0, up); return [p, p + 7, p + 12]; };
    ev = (s, b, i, q) => { const x = of.get(s); return { v: 1, len: Math.min(x ? x[1] : 2, (q[i + 1] ?? 16) - s), mute: x ? x[2] : 1, d: 0, n: at(0, b) }; }; }
  else if (l.role === 'shot') { const a = { herz: same([0, 3]), uhr: same(FOUR), voegel: [[pick([2, 3, 5])], [pick([9, 11, 13])], [], [pick([4, 6, 10])]], wusch: [[], [], [], [0]] }[l.inst] || (sp > 0 ? swap([0], []) : [[0], [], [], []]); m = a; ev = (s, b) => ({ v: 1, k: b }); }
  else if (l.role === 'amb') hold = true;

  const own = at && l.notes; if (own) m = same(ALL.filter(s => own[s] !== null)); else if (l.grid && !hold) m = same(ALL.filter(s => l.grid[s]));   // selbst Gemaltes gilt in allen vier Takten, die Melodie wandert dabei mit den Akkorden
  const bars = m.map((a, b) => { a = [...new Set(a)].sort((x, y) => x - y); return a.map((s, i) => { const e = { s, len: 1, sub: 1, k: 0, ...ev(s, b, i, a) }; return own ? { ...e, d: own[s], n: at(own[s], b), slide: 0, mute: own[s] ? 0 : e.mute } : e; }); });
  return { bars, hold };
}
// Für die Anzeige: wie stark jeder der 16 Schritte in einem Takt ist
export const cells = (p, bar) => { const c = new Float32Array(16); if (p.hold) return c.fill(.35); for (const e of p.bars[((bar % 4) + 4) % 4]) c[e.s] = e.v; return c; };
// Was man beim Tippen auf das Raster als Ausgang sieht
// Die Melodie einer Spur als Stufen über dem Akkord, je Schritt eine oder keine
const shown = p => p.bars.find(b => b.length) || [];
export const notesOf = (l, p) => l.notes || ALL.map(s => { const e = shown(p).find(e => e.s === s); return e ? e.d ?? 0 : null; });
export const gridOf = (l, p) => l.grid || ALL.map(s => +shown(p).some(e => e.s === s));

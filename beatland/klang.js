// Zwei Klangquellen. Library: echte Aufnahmen aus klang/, geladen erst, wenn ein Beat sie braucht.
// Klanglabor: Schlagzeug, das aus Zahlen entsteht. Jeder Startwert ergibt ein anderes Set, ohne eine einzige Datei.
import { rng, hash, clamp } from './genres.js';

const KEEP = 44, DIR = 'klang/';                                 // so viele Pakete bleiben höchstens im Speicher

export class Library {
  constructor(ctx, dir = DIR) { this.ctx = ctx; this.dir = dir; this.by = new Map(); this.packs = new Map(); this.busy = new Map(); this.list = null; }
  load() { return this.list ||= fetch(this.dir + 'index.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(a => { for (const e of a) this.by.set(e.id, e); return this.by; }).catch(e => { this.list = null; throw e; }); }
  // Schon da? Dann sofort. Sonst wird geladen, und bis dahin spielt der berechnete Klang.
  get(id) { const p = this.packs.get(id); if (p) { this.packs.delete(id); this.packs.set(id, p); return p; } this.need(id).catch(() => {}); return null; }
  need(id) {
    if (this.packs.has(id)) return Promise.resolve(this.packs.get(id)); if (this.busy.has(id)) return this.busy.get(id);
    const last = this.failed?.get(id); if (last && Date.now() - last < 8000) return Promise.reject(new Error('gerade nicht erreichbar'));
    const job = this.fetch(id).then(p => { this.packs.set(id, p); for (const k of this.packs.keys()) { if (this.packs.size <= KEEP) break; this.packs.delete(k); } return p; })
      .catch(e => { (this.failed ||= new Map()).set(id, Date.now()); throw e; }).finally(() => this.busy.delete(id));
    this.busy.set(id, job); return job;
  }
  async fetch(id) {
    await this.load(); const e = this.by.get(id); if (!e) throw new Error('unbekannt: ' + id);
    const r = await fetch(`${this.dir}${id}.mp3`); if (!r.ok) throw new Error(r.status); const all = await r.arrayBuffer(), inst = e.a === 'inst';
    const s = await Promise.all(e.s.map(async ([at, len, key, v = 1]) => { const buf = await this.ctx.decodeAudioData(all.slice(at, at + len)), o = { buf, at: head(buf), v }; if (inst) { o.m = key; if (e.h) o.loop = seam(buf); } else o.role = key; return o; }));
    const p = { id, e, hold: !!e.h, s }; if (inst) { p.lo = Math.min(...s.map(q => q.m)); p.hi = Math.max(...s.map(q => q.m)); } else { p.roles = {}; const g = even(s); for (const q of s) { q.g = g; (p.roles[q.role] ||= []).push(q); } } return p;
  }
}
// MP3 stellt jeder Aufnahme ein paar Hundertstel Stille voran. Die müssen weg, sonst eiert der Beat.
function head(b) { const a = b.getChannelData(0); let top = 0; const n = Math.min(a.length, b.sampleRate * .3 | 0); for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(a[i])); const th = Math.max(.004, top * .03); let i = 0; while (i < n && Math.abs(a[i]) < th) i++; return i >= n ? 0 : Math.max(0, i / b.sampleRate - .0015); }
// Sets sind verschieden laut aufgenommen. Gemessen wird das lauteste Viertel der Schläge.
function even(s) { const l = s.map(q => { const a = q.buf.getChannelData(0), o = q.at * q.buf.sampleRate | 0, n = Math.min(a.length - o, q.buf.sampleRate * .1 | 0); let e = 0; for (let i = 0; i < n; i++) e += a[o + i] ** 2; return Math.sqrt(e / Math.max(1, n)); }).sort((a, b) => b - a); return clamp(.24 / (l[l.length >> 2] || .24), .6, 2); }
// Gehaltene Töne laufen in einer Schleife. Das Ende wird in den Anfang geblendet, damit man die Naht nicht hört.
function seam(b) { const sr = b.sampleRate, L = b.length, a = Math.floor(L * .38), e = Math.floor(L * .80), x = Math.min(Math.floor(sr * .35), a - 1, e - a >> 1); if (x < 400) return null;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < x; i++) { const t = i / x * Math.PI / 2; d[e - x + i] = d[e - x + i] * Math.cos(t) + d[a - x + i] * Math.sin(t); } } return [a / sr, e / sr]; }

// ---- Klanglabor ----
const TAU = Math.PI * 2, sq = x => (x - Math.floor(x)) < .5 ? 1 : -1;
export const LAB = ['kick', 'snare', 'clap', 'rim', 'hat', 'open', 'tom', 'perc', 'shaker', 'crash', 'ride'];
const FAMILY = { hat: 'metall', open: 'metall', crash: 'metall', ride: 'metall' };   // aus demselben Blech geschmiedet
// Zustandsfilter: liefert Tief, Band und Hoch gleichzeitig
const svf = (f, q, sr) => { const g = Math.tan(Math.PI * Math.min(f, sr * .45) / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k)); let s1 = 0, s2 = 0; return x => { const v3 = x - s2, v1 = a1 * s1 + a1 * g * v3, v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; return [v2, v1, x - k * v1 - v2]; }; };

export function recipe(role, seed, genre = 'trap') {
  const r = rng(hash(`${seed}/${FAMILY[role] || role}/${genre}`)), R = (a, b) => a + (b - a) * r(), X = (a, b) => a * (b / a) ** r(), hard = genre === 'techno' ? 1 : genre === 'house' ? .35 : genre === 'rock' ? .4 : .6, four = genre === 'techno' || genre === 'house';
  switch (FAMILY[role] || role) {
    case 'kick': return { f0: X(120, 330), f1: R(43, 58), sweep: X(.012, four ? .05 : .034), dec: four ? X(.20, .46) : X(.13, .30), click: R(.1, .9), cf: X(1200, 6500), drive: X(1, 1.4 + hard * 4), noise: r() < .4 ? R(.05, .3) : 0, two: r() < .3 ? R(.1, .4) : 0 };
    case 'snare': return { f: R(150, 265), dec: X(.05, .15), nf: X(1500, 6800), nq: X(.5, 1.6), nd: X(.07, genre === 'darktrap' ? .34 : .24), mix: R(.45, .92), ring: r() < .45 ? R(.08, .4) : 0, rf: R(1.6, 3.4), drive: X(1, 3.2), snap: R(0, .7) };
    case 'clap': return { n: 2 + Math.floor(r() * 4), gap: X(.007, .015), f: X(850, 2500), q: X(.7, 2.6), tail: X(.07, .34), low: r() < .3 ? R(.1, .4) : 0, drive: X(1, 2.4) };
    case 'rim': return { f: X(380, 2600), k: R(1.4, 2.9), dec: X(.012, .06), n: R(0, .5), drive: X(1, 3) };
    case 'metall': { const base = X(190, 560); return { p: Array.from({ length: 6 }, (_, i) => base * (1 + i * R(.32, .58)) * R(.94, 1.09)), mix: R(.15, .95), hp: X(4800, 9200), q: X(.6, 1.8), dec: X(.018, .06), od: X(.13, .42), cd: X(.9, 1.8), rd: X(.7, 1.4), ping: X(2400, 5200), at: r() < .2 ? R(.001, .006) : .0004 }; }
    case 'tom': return { f: X(72, 190), k: R(1.3, 2.2), sweep: X(.02, .09), dec: X(.14, .5), n: R(0, .3), drive: X(1, 2.4) };
    case 'perc': return { kind: Math.floor(r() * 6), f: X(260, 1300), k: X(1.2, 4.2), dec: X(.03, .26), i: R(.5, 5), n: R(0, .35), drive: X(1, 2.5) };
    default: return { f: X(4200, 9800), q: X(.8, 3.4), up: X(.004, .05), dec: X(.02, .08) };      // shaker
  }
}
export function render(role, p, sr, seed = 1) {
  const r = rng(seed * 31 + role.length), N = () => r() * 2 - 1, fam = FAMILY[role] || role, sat = (x, k) => Math.tanh(x * k) / Math.tanh(k);
  const sec = role === 'kick' ? p.dec * 3.2 : role === 'snare' ? Math.max(p.dec, p.nd) * 5 : role === 'clap' ? p.n * p.gap + p.tail * 5 : role === 'hat' ? p.dec * 6 : role === 'open' ? p.od * 5 : role === 'crash' ? p.cd * 1.9 : role === 'ride' ? p.rd * 1.9 : role === 'shaker' ? p.up + p.dec * 5 : p.dec * 5.5;
  const n = Math.ceil(Math.max(.03, sec) * sr), a = new Float32Array(n); let ph = 0, ph2 = 0;
  if (fam === 'kick') { const nf = svf(p.cf, .8, sr); for (let i = 0; i < n; i++) { const t = i / sr, f = p.f1 + (p.f0 - p.f1) * Math.exp(-t / p.sweep) + p.cf * .35 * Math.exp(-t / .0016) * p.click; ph += f / sr; ph2 += f * 2 / sr; const e = Math.exp(-t / p.dec * 1.25) * Math.min(1, t * 3000); a[i] = sat((Math.sin(TAU * ph) + p.two * Math.sin(TAU * ph2) * Math.exp(-t * 18)) * e + p.noise * nf(N())[1] * Math.exp(-t * 90), p.drive); } }
  else if (fam === 'snare') { const nf = svf(p.nf, p.nq, sr), hp = svf(420, .7, sr); for (let i = 0; i < n; i++) { const t = i / sr, f = p.f * (1 + .7 * Math.exp(-t * 90)); ph += f / sr; ph2 += f * p.rf / sr; const v = nf(N()), ns = hp(v[1] * 1.3 + v[2] * .5)[2]; a[i] = sat((1 - p.mix) * 1.5 * Math.sin(TAU * ph) * Math.exp(-t / p.dec) + p.ring * Math.sin(TAU * ph2) * Math.exp(-t / p.dec * .7) + p.mix * ns * (Math.exp(-t / p.nd) + p.snap * Math.exp(-t * 220)), p.drive); } }
  else if (fam === 'clap') { const bf = svf(p.f, p.q, sr), hp = svf(500, .7, sr); for (let i = 0; i < n; i++) { const t = i / sr; let e = 0; for (let k = 0; k < p.n; k++) { const d = t - k * p.gap; if (d >= 0) e = Math.max(e, Math.exp(-d * (k === p.n - 1 ? 1 / p.tail : 160))); } a[i] = sat(hp(bf(N())[1])[2] * e * 1.8 + p.low * Math.sin(TAU * 190 * t) * Math.exp(-t * 45), p.drive); } }
  else if (fam === 'rim') { for (let i = 0; i < n; i++) { const t = i / sr; a[i] = sat((Math.sin(TAU * p.f * t) + .6 * Math.sin(TAU * p.f * p.k * t) + p.n * N()) * Math.exp(-t / p.dec), p.drive); } }
  else if (fam === 'metall') { const long = role === 'crash' || role === 'ride', f1 = svf(long ? p.hp * .5 : p.hp, p.q, sr), f2 = svf(long ? p.hp * .4 : p.hp * .8, .7, sr), d = role === 'hat' ? p.dec : role === 'open' ? p.od : role === 'crash' ? p.cd : p.rd, mix = role === 'crash' ? p.mix * .4 : p.mix; for (let i = 0; i < n; i++) { const t = i / sr; let m = 0; for (const f of p.p) m += sq(f * t * (long ? 1.7 : 1)); let x = f2(f1(m / 6 * mix * 1.6 + N() * (1 - mix))[2])[2] * (Math.exp(-t / d) + (role === 'crash' ? .5 * Math.exp(-t * 9) : 0)) * Math.min(1, t / p.at); if (role === 'ride') x = x * .4 + .5 * Math.sin(TAU * p.ping * t) * Math.exp(-t * 11) + .25 * Math.sin(TAU * p.ping * 1.51 * t) * Math.exp(-t * 16); a[i] = x; } }
  else if (fam === 'tom') { for (let i = 0; i < n; i++) { const t = i / sr; ph += p.f * (1 + (p.k - 1) * Math.exp(-t / p.sweep)) / sr; a[i] = sat(Math.sin(TAU * ph) * Math.exp(-t / p.dec) * Math.min(1, t * 1500) + p.n * N() * Math.exp(-t * 70), p.drive); } }
  else if (fam === 'perc') { const bf = svf(p.f * 1.6, 2.4, sr), rs = [svf(p.f, 22, sr), svf(p.f * p.k, 26, sr)]; for (let i = 0; i < n; i++) { const t = i / sr, e = Math.exp(-t / p.dec); let x; // Kuhglocke, FM, Conga, Holz, Zapp, Blech
    if (p.kind === 0) x = bf(sq(p.f * t) + sq(p.f * 1.504 * t))[1] * (e + .6 * Math.exp(-t * 60)) * .5; else if (p.kind === 1) x = Math.sin(TAU * p.f * t + p.i * Math.sin(TAU * p.f * p.k * t) * e) * e; else if (p.kind === 2) { ph += p.f * .6 * (1 + .35 * Math.exp(-t * 55)) / sr; x = Math.sin(TAU * ph) * e + p.n * N() * Math.exp(-t * 200); }
    else if (p.kind === 3) { const im = i < 40 ? N() : 0; x = (rs[0](im)[1] + rs[1](im)[1] * .6) * 9 * e; } else if (p.kind === 4) { ph += p.f * (.5 + 5 * Math.exp(-t / p.dec * 3)) / sr; x = Math.sin(TAU * ph) * e; } else x = (Math.sin(TAU * p.f * t) + Math.sin(TAU * p.f * 2.76 * t) * .7 + Math.sin(TAU * p.f * 5.4 * t) * .4) * e * .6; a[i] = sat(x, p.drive); } }
  else { const bf = svf(p.f, p.q, sr); for (let i = 0; i < n; i++) { const t = i / sr; a[i] = bf(N())[1] * (t < p.up ? (t / p.up) ** 2 : Math.exp(-(t - p.up) / p.dec)); } }
  // gleiche Lautheit für alle Varianten, weiches Ende
  let e = 0, top = 1e-6, run = 0; const w = Math.floor(sr * .03); for (let i = 0; i < n; i++) { run += a[i] * a[i] - (i >= w ? a[i - w] * a[i - w] : 0); e = Math.max(e, run); top = Math.max(top, Math.abs(a[i])); }
  const k = Math.min(.95 / top, .30 / Math.sqrt(e / w)), out = Math.min(n, Math.floor(sr * .012)); for (let i = 0; i < n; i++) a[i] *= k * (i > n - out ? (n - i) / out : 1); return a;
}
// Ein ganzes Set, Trommel für Trommel mit Atempause, damit die Musik auf kleinen Rechnern nicht stockt
export class Lab {
  constructor(ctx) { this.ctx = ctx; this.sets = new Map(); this.queue = []; }
  get(seed, genre, role) { const id = `${seed}/${genre}`; let s = this.sets.get(id); if (!s) { this.sets.set(id, s = {}); if (this.sets.size > 6) this.sets.delete(this.sets.keys().next().value); for (const r of LAB) this.queue.push([s, seed, genre, r]); this.pump(); } return s[role] || null; }
  make(s, seed, genre, role) { if (s[role]) return s[role]; const sr = this.ctx.sampleRate, a = render(role, recipe(role, seed, genre), sr, seed % 9973), b = this.ctx.createBuffer(1, a.length, sr); b.copyToChannel(a, 0); return s[role] = { buf: b, at: 0, v: 1 }; }
  now(seed, genre) { for (const role of LAB) this.get(seed, genre, role); const s = this.sets.get(`${seed}/${genre}`); for (const role of LAB) this.make(s, seed, genre, role); this.queue = this.queue.filter(q => q[0] !== s); return s; }
  pump() { if (this.on) return; this.on = true; const go = () => { const q = this.queue.shift(); if (!q) { this.on = false; return; } this.make(...q); setTimeout(go, 6); }; setTimeout(go, 0); }
}

// Beat-Engine: komponiert Muster und spielt sie mit der Klangbibliothek, dem Klanglabor und eigenen Synths. Keine Cloud.
import { GENRES, rng, clamp } from './genres.js';
import { Library, Lab } from './klang.js';
import { band, packs, lenders } from './klaenge.js';
import { WORLDS } from './worlds.js';

const SCALES = { moll: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], phryg: [0, 1, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10] };
const KEYS = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
const hz = m => 440 * 2 ** ((m - 69) / 12);

const KICKS = {
  trap: [[0, 6, 10], [0, 7, 10], [0, 3, 10], [0, 6, 7, 13]],
  darktrap: [[0, 10], [0, 7], [0, 3, 11]],
  drill: [[0, 6, 11], [0, 3, 10], [0, 7, 10, 14]],
  rock: [[0, 8], [0, 7, 8], [0, 6, 8, 10], [0, 2, 8, 10], [0, 8, 10], [0, 3, 8, 11]],
};
// Riffs: [Schritt, Länge, gedämpft?]
const RIFF = [
  [[0, 2, 0], [2, 2, 1], [4, 2, 1], [6, 2, 0], [8, 2, 1], [10, 2, 1], [12, 2, 0], [14, 2, 1]],
  [[0, 3, 0], [3, 3, 0], [6, 2, 0], [8, 2, 1], [10, 2, 1], [12, 4, 0]],
  [[0, 2, 1], [2, 1, 1], [3, 1, 1], [4, 2, 0], [6, 2, 1], [8, 2, 1], [10, 1, 1], [11, 1, 1], [12, 4, 0]],
  [[0, 6, 0], [6, 2, 1], [8, 2, 1], [10, 6, 0]],
];
const OPEN = [[[0, 6, 0], [6, 2, 0], [8, 4, 0], [12, 4, 0]], [[0, 8, 0], [8, 8, 0]], [[0, 3, 0], [3, 3, 0], [6, 4, 0], [10, 2, 0], [12, 4, 0]]];
const RHYTHM = {
  trap: [[0, 3, 6, 8, 11, 14], [0, 2, 3, 6, 8, 11], [0, 3, 6, 10, 12], [0, 4, 6, 8, 12, 14]],
  darktrap: [[0, 6, 12], [0, 3, 6, 12], [0, 8, 11], [0, 5, 10]],
  drill: [[0, 3, 6, 8, 11, 14], [0, 3, 6, 9, 12], [2, 3, 6, 8, 11]],
  house: [[0, 3, 6, 10, 13], [2, 5, 8, 11, 14], [0, 3, 7, 10, 14]],
  techno: [[3, 6, 11], [2, 5, 8, 11, 14], [6, 14], [3, 11, 14]],
  rock: [[0, 3, 6, 8, 12], [0, 4, 6, 8, 14], [0, 6, 8, 12, 14], [0, 2, 4, 8, 11]],
};

export function compose(genre, seed, melSeed) {
  const g = GENRES[genre], r = rng(seed), m = rng(melSeed ^ 0x5bd1e995);
  const pick = (a, f = r) => a[Math.floor(f() * a.length)];
  const scaleName = pick(g.scales), scale = SCALES[scaleName], prog = pick(g.prog);
  const root = 29 + Math.floor(r() * 8);                       // F1 bis C2: tief, aber auf kleinen Boxen noch da
  const note = (deg, base) => base + scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
  const low = deg => { let n = note(deg, root); while (n > root + 7) n -= 12; while (n < 28) n += 12; return n; };
  const four = genre === 'house' || genre === 'techno';
  const kickA = four ? [0, 4, 8, 12] : pick(KICKS[genre]), kickB = four ? kickA : pick(KICKS[genre]);
  const rhy = pick(RHYTHM[genre], m);

  // Ein Motiv über einen Takt, das sich über vier Takte wiederholt und am Ende abbiegt
  const top = 60 + (root % 12) - (root % 12 > 6 ? 12 : 0);
  let d = pick([0, 2, 4], m);
  const motif = rhy.map(s => { const o = { s, d, v: s % 4 ? .7 : 1 }; d = clamp(d + pick([-2, -1, -1, 0, 1, 1, 2, 3], m), -3, 8); return o; });
  const turn = motif.map((o, i) => i < motif.length / 2 ? o : { ...o, d: clamp(o.d + pick([-2, 1, 2, 4], m), -3, 9) });

  const bassHouse = pick([[2, 6, 10, 14], [0, 3, 6, 10, 14], [2, 3, 6, 10, 11, 14]]);
  const acid = Array.from({ length: 16 }, () => m() < .62 ? pick([0, 0, 0, 1, 2, 4, 7], m) : null);
  const rolls = [pick([6, 7, 14]), pick([3, 10, 15])], riff = pick(RIFF), open = pick(OPEN);

  const bars = prog.map((deg, b) => {
    const kick = b % 2 ? kickB : kickA, last = b === 3;
    const bar = { deg, kick, snare: [], clap: [], hat: [], open: [], perc: [], bass: [], mel: [], chord: [], acid: [], gtr: null };
    if (genre === 'rock') bar.snare = [4, 12]; else if (genre === 'drill') { bar.snare = [b % 2 ? 12 : 8]; bar.perc = b % 2 ? [3, 7] : [14]; }
    else if (four) { bar.clap = genre === 'house' ? [4, 12] : last ? [4, 12, 15] : [12]; }
    else { bar.snare = [8]; bar.perc = genre === 'darktrap' ? [pick([5, 13, 14])] : last ? [13, 15] : []; }

    // Hats: [Schritt, Lautstärke, Unterteilung]
    if (genre === 'rock') for (let s = 0; s < 16; s += 2) bar.hat.push([s, s % 4 ? .62 : .9, 1]); else if (genre === 'drill') for (const s of [0, 3, 6, 8, 11, 14]) bar.hat.push([s, s % 8 ? .6 : .9, s === rolls[0] || (last && s === 11) ? 3 : 1]);
    else if (genre === 'house') { for (let s = 0; s < 16; s++) bar.hat.push([s, s % 4 === 2 ? 0 : s % 2 ? .35 : .55, 1]); bar.open = [2, 6, 10, 14]; }
    else if (genre === 'techno') { for (let s = 0; s < 16; s++) bar.hat.push([s, s % 4 === 2 ? .9 : .28, 1]); bar.open = [2, 6, 10, 14]; }
    else {
      for (let s = 0; s < 16; s += 2) bar.hat.push([s, s % 4 ? .6 : .9, s === rolls[b % 2] || (last && s === 14) ? pick([3, 4, 6]) : 1]);
      if (b % 2) bar.open = [pick([6, 14])];
    }

    // Bass
    if (genre === 'rock') { const n = low(deg), p = n + 12 > 51 ? n : n + 12; bar.bass = riff.map(([s, len]) => ({ s, len, n })); bar.gtr = { riff: riff.map(([s, len, mute]) => ({ s, len, mute, n: [p, p + 7, p + 12] })), open: open.map(([s, len, mute]) => ({ s, len, mute, n: [p, p + 7, p + 12] })) }; }
    else if (genre === 'house') bar.bass = bassHouse.map((s, i) => ({ s, len: 1.6, n: low(deg) + (i % 3 === 2 && low(deg) < 38 ? 12 : 0) }));
    else if (genre === 'techno') for (let s = 0; s < 16; s++) { if (s % 4) bar.bass.push({ s, len: .9, n: low(deg), v: s % 4 === 2 ? 1 : .7 }); }
    else kick.forEach((s, i) => {
      const end = kick[i + 1] ?? 16, slide = i === kick.length - 1 && (genre === 'drill' || r() < .3);
      const n = low(deg) + (i === kick.length - 1 && r() < .35 ? pick([7, 12, -2]) : 0);
      bar.bass.push({ s, len: Math.min(end - s, genre === 'darktrap' ? 9 : 6), n: n > 48 ? n - 12 : Math.max(28, n), slide: slide ? pick([12, 7, -5]) : 0 });
    });

    // Melodie und Akkorde
    const mo = last ? turn : motif, shift = four ? deg : deg > 3 ? deg - 7 : deg;
    if (genre === 'house') bar.chord = rhy.map(s => ({ s, len: 1.4, n: [0, 2, 4, 6].map(k => note(deg + k, top - (deg > 3 ? 12 : 0))) }));
    if (genre === 'techno') { bar.chord = rhy.map(s => ({ s, len: 1, n: [0, 2, 4].map(k => note(deg + k, top)) })); bar.acid = acid.map((a, s) => a === null ? null : { s, n: note(deg + a, top - 24) }).filter(Boolean); }
    bar.mel = (genre === 'techno' ? mo.slice(0, 3) : genre === 'house' ? (b % 2 ? mo.slice(0, 3) : []) : mo)
      .map(o => ({ s: o.s, n: clamp(note(o.d + shift, top + (genre === 'darktrap' ? 0 : 12)), 46, 95), v: o.v }))
      .map((o, i, a) => ({ ...o, len: Math.min(8, (a[i + 1]?.s ?? 16) - o.s) }));
    bar.pad = [0, 2, 4].map(k => note(deg + k, top - 12));
    return bar;
  });
  return { bars, key: `${KEYS[root % 12]}-Moll` };
}

const loudest = b => { const a = b.getChannelData(0), w = b.sampleRate * .05 | 0; let best = 0, at = 0; for (let i = 0; i + w < a.length; i += w) { let e = 0; for (let k = 0; k < w; k += 4) e += a[i + k] ** 2; if (e > best) { best = e; at = i; } } return at / b.sampleRate; };
// Lautheit je Trommel: aufgenommen und aus dem Labor
const REAL = { kick: 1.5, snare: 1.4, clap: 1.05, rim: .9, hat: .85, open: .8, tom: 1.25, perc: .8, shaker: .6, crash: .8, ride: .7 };
const MADE = { kick: 2.1, snare: 1.25, clap: 1.05, rim: .8, hat: .62, open: .5, tom: 1.6, perc: 1.0, shaker: .5, crash: .55, ride: .5 };
const curve = k => { const c = new Float32Array(1025), n = Math.tanh(k); for (let i = 0; i < 1025; i++) c[i] = Math.tanh(k * (i / 512 - 1)) / n; return c; };

export class Sound {
  constructor(ctx) {
    this.ctx = ctx; this.events = []; this.i = 0; this.next = 0; this.dropBar = 2; this.start = 0; this.st = null; this.timer = null; this.margin = .14;
    const G = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    this.out = G(.9, ctx.destination);
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .11;
    const soft = ctx.createWaveShaper(); soft.curve = curve(1.15);
    lim.connect(soft); soft.connect(this.out);
    this.talk = G(1, lim);                                     // wird leiser, solange jemand spricht
    this.drums = G(.9, this.talk);
    this.duckBass = G(1, this.talk); this.duckMusic = G(1, this.talk);
    // Verzerrung gibt dem 808 Obertöne, damit man ihn auch auf kleinen Lautsprechern hört
    const bhp = ctx.createBiquadFilter(); bhp.type = 'highpass'; bhp.frequency.value = 34; bhp.connect(this.duckBass);
    this.bassOut = G(.3, bhp);
    const bsh = ctx.createWaveShaper(); bsh.curve = curve(2.6).map(v => v + .22 * v * v); bsh.oversample = '2x'; bsh.connect(this.bassOut);
    this.bassIn = G(1, bsh); this.bassRaw = G(.7, bhp);         // aufgenommene Bässe brauchen keine Verzerrung
    this.musicLP = ctx.createBiquadFilter(); this.musicLP.type = 'lowpass'; this.musicLP.frequency.value = 4000; this.musicLP.connect(this.duckMusic);
    this.music = G(.8, this.musicLP);
    this.weather = G(0, this.out);

    const verb = ctx.createConvolver(); verb.buffer = this.make(2.6, (t, i, r) => (r() * 2 - 1) * Math.exp(-t * 2.4) * Math.min(1, t * 60), 2);
    verb.connect(this.verbOut = G(.55, this.duckMusic)); this.verb = G(1, verb);
    this.delay = ctx.createDelay(2); this.fb = G(.38, this.delay);
    const dl = ctx.createBiquadFilter(); dl.type = 'bandpass'; dl.frequency.value = 1700; dl.Q.value = .5;
    this.delay.connect(dl); dl.connect(this.fb); dl.connect(this.echoOut = G(.5, this.musicLP)); dl.connect(G(.2, this.verb));

    // Schlagzeug einmal ausrechnen, danach nur noch abspielen: schont kleine Rechner
    const metal = t => { let s = 0; for (const f of [2.0, 3.01, 4.16, 5.43, 6.79, 8.21]) s += Math.sign(Math.sin(t * f * 6283 * .53)); return s / 6; };
    const hp = f => { let y = 0, px = 0; return x => { y = .5 * (y + x - px) * f; px = x; return y; }; };
    const h1 = hp(1.25), h2 = hp(1.25), h3 = hp(1.1), h4 = hp(1.2);
    this.buf = {
      hat: this.make(.07, (t, i, r) => h1(metal(t) * .6 + (r() * 2 - 1) * .7) * Math.exp(-t * 75)),
      open: this.make(.34, (t, i, r) => h2(metal(t) * .6 + (r() * 2 - 1) * .7) * Math.exp(-t * 11)),
      snare: this.make(.26, (t, i, r) => (r() * 2 - 1) * Math.exp(-t * 19) * .72 + Math.sin(6.283 * (185 * t + 9 * (1 - Math.exp(-t * 40)) / 6)) * Math.exp(-t * 26) * .7),
      clap: this.make(.3, (t, i, r) => { let e = 0; for (const o of [0, .011, .023]) if (t >= o) e = Math.max(e, Math.exp(-(t - o) * 130)); if (t > .03) e = Math.max(e, Math.exp(-(t - .03) * 17) * .8); return h3(r() * 2 - 1) * e * 1.25; }),
      rim: this.make(.06, t => (Math.sin(6.283 * 1720 * t) * .6 + Math.sin(6.283 * 830 * t)) * Math.exp(-t * 95) * .7),
      crash: this.make(2.2, (t, i, r) => h4(metal(t) * .5 + (r() * 2 - 1)) * Math.exp(-t * 2.1) * .8),
      noise: this.make(2, (t, i, r) => r() * 2 - 1),
      // Regen: Rauschen plus einzelne Tropfen
      rain: this.make(4, (() => { let lp = 0, drop = 0; return (t, i, r) => { lp += ((r() * 2 - 1) - lp) * .35; if (r() < .0011) drop = r() * .8; drop *= .985; return lp * .5 + drop * (r() * 2 - 1); }; })(), 2),
    };
    const rs = ctx.createBufferSource(); rs.buffer = this.buf.rain; rs.loop = true;
    const rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 420; rs.connect(rf); rf.connect(this.weather); rs.start();
    this.rainF = rf;
    // Wind, Brummen und Grillen für die Welten ohne Regen
    const air = (buf, type, f, Q, rate) => { const b = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = G(0, this.out); b.buffer = buf; b.loop = true; b.playbackRate.value = rate; q.type = type; q.frequency.value = f; q.Q.value = Q; b.connect(q); q.connect(g); b.start(); return { g, q }; };
    this.wind = air(this.buf.noise, 'bandpass', 460, 1.1, .8); this.rumble = air(this.buf.noise, 'lowpass', 95, .7, .5);
    const lfo = ctx.createOscillator(), lg = G(170, this.wind.q.frequency); lfo.frequency.value = .11; lfo.connect(lg); lfo.start();
    this.night = air(this.make(3, t => { const a = t % .75 < .16 ? Math.max(0, Math.sin(t * 6.283 * 32)) : 0, b = (t + .4) % 1.5 < .2 ? Math.max(0, Math.sin(t * 6.283 * 27)) : 0; return Math.sin(t * 6.283 * 4300) * a * .5 + Math.sin(t * 6.283 * 3720) * b * .35; }), 'highpass', 1800, .5, 1);
    // Brandung: tiefes Rauschen, das alle paar Sekunden an- und abschwillt
    this.sea = air(this.buf.noise, 'lowpass', 520, .4, .7); this.swell = G(0, this.sea.g.gain); for (const [f, v] of [[.083, .6], [.057, .4]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(G(v, this.swell)); o.start(); }
    this.G = G; this.lib = new Library(ctx); this.lab = new Lab(ctx); this.turn = {}; this.lib.load().catch(() => {});
  }
  make(sec, fn, ch = 1) {
    const sr = this.ctx.sampleRate, n = Math.ceil(sec * sr), b = this.ctx.createBuffer(ch, n, sr);
    for (let c = 0; c < ch; c++) { const a = b.getChannelData(c), r = rng(77 + c * 991); for (let i = 0; i < n; i++) a[i] = fn(i / sr, i, r); }
    return b;
  }
  hit(t, k, v = 1) { this.events.push({ t, k, v }); }
  // ---- Bibliothek: ein Ton eines Instruments. Liefert false, solange die Aufnahme noch lädt. ----
  note(id, t, n, dur, v, { to = this.music, send = .3, echo = 0, pan = 0, det = 0, rel = .12, a = .003 } = {}) {
    const p = id && id !== 'lab' && id !== '-' && this.lib.get(id); if (!p || !p.s[0].m) return false;
    while (n > p.hi + 5) n -= 12; while (n < p.lo - 5) n += 12; let q = p.s[0]; for (const s of p.s) if (Math.abs(s.m - n) < Math.abs(q.m - n)) q = s;
    const src = this.ctx.createBufferSource(), g = this.G(0), rate = 2 ** ((n - q.m) / 12), len = (q.buf.duration - q.at) / rate, hold = p.hold && q.loop; src.buffer = q.buf; src.playbackRate.value = rate; src.detune.value = det;
    if (hold) { src.loop = true; [src.loopStart, src.loopEnd] = q.loop; } const L = hold ? dur : Math.min(len, dur), R = hold ? rel : Math.max(rel, .09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a + .001, L)); g.gain.linearRampToValueAtTime(0, t + L + R); src.connect(g);
    let o = g; if (pan) { o = this.ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(to); if (send) o.connect(this.G(send, this.verb)); if (echo) o.connect(this.G(echo, this.delay)); src.start(t, q.at); src.stop(t + L + R + .02); return true;
  }
  // Eine Trommel: aus dem gewählten Set, sonst geliehen, sonst aus dem Klanglabor
  drum(role, t, v, { rate = 1, send = 0, pan = 0, k = null, to = this.drums } = {}) {
    const b = this.band, c = role + '|' + b.drums + '|' + b.lab; let q = null; if (b.drums !== 'lab') for (const id of [b.drums, ...this.lend]) { const l = this.lib.packs.get(id)?.roles?.[role]; if (l) { const best = Math.min(...l.map(s => Math.abs(s.v - Math.min(1, v * 1.25)))), near = l.filter(s => Math.abs(s.v - Math.min(1, v * 1.25)) < best + .16); this.turn[c] = (this.turn[c] || 0) + 1; q = near[(k ?? this.turn[c]) % near.length]; break; } }
    const real = !!q; q ||= this.lab.get(b.lab, this.st.genre, role); if (!q) { this.play({ kick: 'rim', tom: 'rim', perc: 'rim', shaker: 'hat', ride: 'hat' }[role] || role, t, v, { rate, send, pan }); return false; }
    this.shot(q, t, v * (real ? REAL : MADE)[role] * (real && this.st.genre === 'rock' ? 1.45 : 1), { rate, send, pan, to }); return true;
  }
  // Etwas aus einem Percussion- oder Effektpaket; k wählt fest, damit das Muster erkennbar bleibt
  extra(id, role, t, v, k, o = {}) { const p = this.lib.get(id), l = p?.roles?.[role] || (p?.roles && Object.values(p.roles)[0]); if (!l) return false; this.shot(l[Math.abs(k) % l.length], t, v, o); return true; }
  shot(q, t, v, { rate = 1, send = 0, pan = 0, to = this.drums, end = 0 } = {}) {
    const s = this.ctx.createBufferSource(), g = this.G(v * (q.g || 1)); s.buffer = q.buf; s.playbackRate.value = rate; s.connect(g); let o = g; if (pan) { o = this.ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); }
    o.connect(to); if (send) o.connect(this.G(send, this.verb)); if (!end) { s.start(t, q.at); return; }
    const lead = (q.top ??= loudest(q.buf)) - q.at, at = end - lead / rate; s.start(Math.max(t, at), at < t ? q.at + (t - at) * rate : q.at);   // Beckenwelle: die lauteste Stelle trifft genau den Drop
  }
  // Zwei Gitarrenverstärker, links und rechts, erst gebaut, wenn jemand Rock will
  amps() {
    if (this.amp) return this.amp; const F = (type, f, Q, gain, to) => { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; n.gain.value = gain; n.connect(to); return n; }, out = this.gtr = this.G(.125, this.duckMusic); out.connect(this.G(.12, this.verb));
    const one = (pan, k, mid) => { const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(out); const cab = F('highpass', 95, .7, 0, F('peaking', mid, .9, 4, F('lowpass', 4300, .8, 0, F('lowpass', 5200, .6, 0, p)))), sh = this.ctx.createWaveShaper(); sh.curve = curve(k).map((v, i) => v * .9 + .08 * v * v); sh.oversample = '4x'; sh.connect(cab); return this.G(1, F('highpass', 130, .7, 0, F('peaking', 750, .8, 5, sh))); };
    return this.amp = [one(-.72, 7, 2300), one(.72, 8.5, 1800), one(.08, 12, 1500)];
  }
  guitar(i, t, n, dur, v, mute) {                                 // trockene Saite in den Verstärker; beide Töne zusammen ergeben den Powerchord
    const id = [['hofner', 'hofnerkurz'], ['gretsch', 'gretschkurz'], [/^(emily|hofner|gretsch)$/.test(this.band.lead) ? this.band.lead : 'emily']][i], to = this.amps()[i], src = mute && id[1] || id[0]; to.gain.setValueAtTime(1.2 + this.st.hard * 4.5, t);
    for (const m of n) if (!this.note(src, t + (i === 1 ? .009 : 0), m, dur, v * (mute ? .8 : 1), { to, send: 0, rel: mute ? .03 : .06, det: i === 1 ? 5 : 0 })) this.tone('sawtooth', hz(m), t, mute ? Math.min(.12, dur) : dur, .16 * v, { to, curveDown: mute, det: i ? 5 : -4 });
  }
  play(name, t, v, { rate = 1, to = this.drums, send = 0, pan = 0 } = {}) {
    const s = this.ctx.createBufferSource(), g = this.G(v); s.buffer = this.buf[name]; s.playbackRate.value = rate; s.connect(g);
    let o = g; if (pan) { o = this.ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); }
    o.connect(to); if (send) o.connect(this.G(send, this.verb)); s.start(t);
  }
  tone(type, f, t, dur, peak, { a = .003, to, det = 0, curveDown = true } = {}) {
    const o = this.ctx.createOscillator(), g = this.G(0); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    if (curveDown) g.gain.exponentialRampToValueAtTime(.0008, t + dur); else { g.gain.setValueAtTime(peak, t + dur * .6); g.gain.linearRampToValueAtTime(0, t + dur); }
    o.connect(g); if (to) g.connect(to); o.start(t); o.stop(t + dur + .02); return { o, g };
  }

  kick(t, four, hard) {
    const rock = this.st.genre === 'rock'; if (!this.drum('kick', t, 1)) { const { o } = this.tone('sine', four ? 170 : 150, t, four ? .36 : .26, .95, { a: .001, to: this.drums }); o.frequency.exponentialRampToValueAtTime(four ? 47 : 52, t + (four ? .075 : .055)); }
    const c = this.tone('triangle', 1100 + hard * 1400, t, .018, .12 + hard * .3, { a: .0005, to: this.drums }); c.o.frequency.exponentialRampToValueAtTime(160, t + .016);
    const dip = rock ? .82 : four ? .3 : .55, rel = four ? .2 : .11;
    for (const [d, x] of [[this.duckBass, rock ? .7 : four ? .18 : .6], [this.duckMusic, dip]]) { d.gain.cancelScheduledValues(t); d.gain.setValueAtTime(x, t); d.gain.linearRampToValueAtTime(1, t + rel); }
    this.hit(t, 'kick', 1);
  }
  sub(t, n, dur, slide, v = 1) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = this.G(0, this.bassIn), f = hz(n);
    if (this.lastSub && this.lastSub.end > t) { const p = this.lastSub.g.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0, t, .006); }
    o.frequency.setValueAtTime(f * this.low.from, t); o.frequency.exponentialRampToValueAtTime(f, t + .028);
    if (slide) { o.frequency.setValueAtTime(f, t + dur * .55); o.frequency.exponentialRampToValueAtTime(hz(n + slide), t + dur * .75); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95 * v, t + .004); g.gain.exponentialRampToValueAtTime(this.low.tail * v, t + dur * .85); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + .05); this.lastSub = { g, end: t + dur }; this.hit(t, 'bass', v);
  }
  pluckBass(t, n, dur, v, cut) {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(110, t + dur * .9);
    f.connect(this.bassIn); this.tone(this.low.wave, hz(n), t, dur, .34 * v, { to: f }); this.tone('sine', hz(n), t, dur, .5 * v, { to: this.bassIn }); this.hit(t, 'bass', v * .6);
  }
  // FM-Glocke: je nach Genre heller Pluck oder dunkle Glocke
  bell(t, n, v, { ratio, index, dur, det = 0, send = .4, echo = .3 }) {
    const f = hz(n), c = this.ctx.createOscillator(), mo = this.ctx.createOscillator(), mg = this.G(0), g = this.G(0, this.music);
    c.frequency.value = f; c.detune.value = det; mo.frequency.value = f * ratio; mo.connect(mg); mg.connect(c.frequency);
    mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + dur * .5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    c.connect(g); g.connect(this.G(send, this.verb)); g.connect(this.G(echo, this.delay));
    c.start(t); mo.start(t); c.stop(t + dur); mo.stop(t + dur); this.hit(t, 'mel', v);
  }
  chord(t, ns, dur, v, cut, type = 'sawtooth') {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * .3, t + dur);
    f.connect(this.music); f.connect(this.G(.45, this.verb)); f.connect(this.G(.35, this.delay));
    for (const n of ns) for (const d of [-8, 8]) this.tone(type, hz(n), t, dur, .1 * v, { to: f, det: d });
    this.hit(t, 'mel', v);
  }
  pad(t, ns, dur, v, cut) {
    const f = this.ctx.createBiquadFilter(), g = this.G(0, this.music); f.type = 'lowpass'; f.frequency.value = cut; f.connect(g); g.connect(this.G(.6, this.verb));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .3); g.gain.setValueAtTime(v, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur * 1.15);
    for (const n of ns) for (const d of [-11, 9]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur * 1.2); }
  }
  acid(t, n, dur, hard) {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 9 + hard * 6; const top = 500 + hard * 2200;
    f.frequency.setValueAtTime(top, t); f.frequency.exponentialRampToValueAtTime(180, t + dur); f.connect(this.music); f.connect(this.G(.25, this.delay));
    this.tone('sawtooth', hz(n), t, dur, .2, { to: f });
  }
  riser(t, dur) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.G(0, this.talk); s.buffer = this.buf.noise; s.loop = true;
    f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.3, t + dur * .97); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(f); f.connect(g); g.connect(this.G(.4, this.verb)); s.start(t); s.stop(t + dur + .02); this.hit(t, 'riser', dur);
  }
  impact(t) {
    const { o } = this.tone('sine', 95, t, 1.3, .7, { to: this.drums }); o.frequency.exponentialRampToValueAtTime(30, t + .9);
    this.drum('crash', t, .62, { send: .3 }); this.hit(t, 'impact', 1);
  }
  thunder(t, v = 1) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.G(0, this.out); s.buffer = this.buf.noise; s.loop = true; s.playbackRate.value = .5;
    f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(60, t + 3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 * v, t + .06); g.gain.setTargetAtTime(.2 * v, t + .1, .15); g.gain.setTargetAtTime(0, t + .9, .8);
    s.connect(f); f.connect(g); s.start(t); s.stop(t + 5);
  }

  // Neuer Zustand. fresh: Der Beat baut sich von einzelnen Tönen bis zum Drop auf, so lange wie die Welt draußen wächst.
  // Liefert die Sekunden bis zum Drop, wenn einer kommt.
  set(st, fresh, travel) {
    const now = this.ctx.currentTime, p = this.st, ease = (a, v, s = .15) => a.setTargetAtTime(v, now, s);
    if (st.genre && (!p || p.genre !== st.genre || p.seed !== st.seed || p.melody !== st.melody)) this.song = compose(st.genre, st.seed, st.melody);
    this.st = st; if (st.genre) this.cast(st, p);
    ease(this.out.gain, st.vol);
    const wo = WORLDS[st.world] || WORLDS.regen, A = wo.air, w = .35 + st.rain * .65, four = st.genre === 'house' || st.genre === 'techno';
    ease(this.weather.gain, st.rain * .16 * A.rain, .5); ease(this.rainF.frequency, A.freq, .5); ease(this.wind.g.gain, .34 * A.wind * w, .8); ease(this.wind.q.frequency, A.freq, .8); ease(this.rumble.g.gain, .20 * A.rumble, .8); ease(this.night.g.gain, .07 * A.night, .8); ease(this.sea.g.gain, .085 * A.sea, .8); ease(this.swell.gain, .062 * A.sea, .8);
    ease(this.verbOut.gain, .55 * wo.space.verb, .5); ease(this.echoOut.gain, .5 * wo.space.echo, .5);
    ease(this.bassIn.gain, .55 + st.bass * .7 + st.hard * .8); ease(this.bassOut.gain, (four ? .24 : .10) + st.bass * (four ? .4 : .2)); ease(this.bassRaw.gain, .25 + st.bass * .75);
    ease(this.musicLP.frequency, 700 * wo.space.lp * 2 ** (clamp(1.15 - st.dark * .9 + st.hard * .5) * 3.6));
    if (st.genre) ease(this.delay.delayTime, 60 / st.bpm * .75, .05);
    const bar = 240 / st.bpm; let wait = 0;
    if (fresh) { this.i = 0; this.start = 0; this.away = false; this.dropBar = clamp(2 * Math.round(13.5 / bar / 2), 4, 8); this.peak = false; this.next = now + .06; wait = this.dropBar * bar + .06; if (this.lastSub) this.lastSub.g.gain.setTargetAtTime(0, now, .02); }
    else if (travel && st.playing && st.genre) wait = this.breakdown();
    if (st.playing && st.genre && !this.timer) { this.next = Math.max(this.next, now + .06); this.timer = setInterval(() => this.tick(), 25); this.tick(); }
    if (!st.playing && this.timer) { clearInterval(this.timer); this.timer = null; if (this.lastSub) this.lastSub.g.gain.setTargetAtTime(0, now, .04); }
    return wait;
  }
  // Die Band aufstellen und laden, was sie braucht
  cast(st, p) {
    const same = p && this.band && ['genre', 'sound', 'drumset'].every(k => p[k] === st[k]) && JSON.stringify([p.pick, p.no]) === JSON.stringify([st.pick, st.no]); if (same) return;
    const b = this.band = band(st.genre, st.sound ?? st.seed, st.drumset ?? st.seed, st.pick, st.no), r = rng(b.tone), q = rng(b.lab), pick = (a, f = r) => a[Math.floor(f() * a.length)];
    this.lend = b.drums === 'lab' ? [] : lenders(b.drums, st.genre); for (const id of [...packs(b), ...this.lend, ...(st.genre === 'rock' ? ['hofner', 'hofnerkurz', 'gretsch', 'gretschkurz'] : [])]) this.lib.need(id).catch(() => {}); this.lab.get(b.lab, st.genre, 'kick');
    const dark = st.genre === 'darktrap', house = st.genre === 'house';     // der berechnete Synth hat auch jedes Mal einen anderen Charakter
    this.synth = { ratio: dark ? pick([3.52, 2.76, 1.41, 5.4, 7.07]) : pick([1, 2, 2, 3, 4, 5, .5]), index: .5 + r() * 2.4, dur: dark ? 1.6 + r() * 1.2 : .45 + r() * .8, twin: r() < .4 ? (dark ? -22 : 7) : 0, up: r() < .25 ? 12 : 0, send: .25 + r() * .45, echo: house ? .5 : .15 + r() * .3 };
    this.low = { from: 1.5 + q() * 2, tail: .2 + q() * .4, cut: .7 + q() * .9, wave: pick(['sawtooth', 'sawtooth', 'square', 'triangle'], q) }; this.stab = { wave: pick(['sawtooth', 'sawtooth', 'square']), open: .6 + r() * .9 };
    // Percussion: ein festes Muster über einen Takt, je Genre dichter oder luftiger
    const n = { house: 6, techno: 4, trap: 3, drill: 3, darktrap: 2, rock: 2 }[st.genre], steps = [...Array(16).keys()].filter(s => s % 4).sort(() => q() - .5).slice(0, n);
    this.pat = b.perc === 'rasseln' ? [...Array(st.genre === 'house' || st.genre === 'techno' ? 16 : 8).keys()].map((s, i, a) => ({ s: s * 16 / a.length, k: i % 4 ? 1 : 0, v: s % 2 ? .45 : .8 })) : steps.map(s => ({ s, k: Math.floor(q() * 9), v: .5 + q() * .5, pan: q() * 1.2 - .6 })); this.hue = Math.floor(q() * 40);
  }
  // Umziehen: Schlagzeug und Bass gehen raus, die Melodie trägt, dann kommt am neuen Ort der Drop
  breakdown() { const bar = 240 / this.st.bpm, n = clamp(Math.round(6.2 / bar), 3, 4), at = Math.floor((this.i + 15) / 16); this.start = at; this.away = true; this.dropBar = at + n; return this.untilDrop(); }
  untilDrop() { return Math.max(0, this.next + (this.dropBar * 16 - this.i) * 15 / this.st.bpm - this.ctx.currentTime); }
  duck(on) { this.talk.gain.setTargetAtTime(on ? .16 : 1, this.ctx.currentTime, on ? .06 : .25); }
  drop() { this.dropBar = Math.floor((this.i + 15) / 16) + 1; this.peak = true; return this.untilDrop(); }
  // Der Takt steht fest. Kommt das Gerät nicht nach, plant es weiter voraus und lässt verpasste Sechzehntel aus, statt den Beat zu verschieben.
  tick() {
    const now = this.ctx.currentTime, d = 15 / this.st.bpm, late = now - this.next; this.margin = late > 0 ? Math.min(.9, Math.max(this.margin, late + .15)) : Math.max(.14, this.margin * .996);
    const ahead = typeof document !== 'undefined' && document.hidden ? 1.6 : this.margin;
    if (late > 6) this.next = now + .05;                          // war länger weg: einfach weitermachen
    while (this.next < now + ahead) { if (this.next > now - .09 || this.i % 16 === 0) this.step(this.i, Math.max(this.next, now + .004)); this.next += d; this.i++; }
  }
  // Ein Melodieton: das Instrument der Band, sonst der berechnete Synth
  voice(id, t, n, dur, v, { send = .35, echo = .25, to } = {}) {
    const e = this.lib.by.get(id); this.hit(t, 'mel', v); if (/^(overdrive|zerrgitarre|rueckkopplung)$/.test(id)) v *= .6;
    if (e && this.note(id, t, n, e.h ? Math.max(.12, dur) : Math.max(dur, 1.5), .74 * v, { send, echo, to, rel: e.h ? .14 : .3 })) return;
    const y = this.synth; this.bell(t, n + y.up - (n + y.up > 94 ? 12 : 0), v * 1.15, { ratio: y.ratio, index: y.index, dur: y.dur, send: Math.max(send, y.send), echo: y.echo }); if (y.twin) this.bell(t, n, v * .35, { ratio: 1, index: .4, dur: y.dur, det: y.twin });
  }
  step(i, t0) {
    const st = this.st, g = st.genre, bar = Math.floor(i / 16), s = i % 16, d = 15 / st.bpm, b = this.song.bars[((bar % 4) + 4) % 4], B = this.band, rock = g === 'rock';
    const four = g === 'house' || g === 'techno', t = t0 + (s % 2 ? GENRES[g].swing * d * 2 * .5 : 0), mute = st.mute, hard = st.hard, since = bar - this.dropBar, sec = since < 0 ? -1 : since % 16, trip = clamp(Math.round(25 * st.bpm / 960), 3, 4);
    const leave = since >= 0 && st.journey && since % 64 >= 64 - trip;   // alle 64 Takte zieht die Welt weiter
    const build = since < 0 || sec >= 14 || leave, lastBuild = since === -1 || sec === 15, full = !build, late = sec >= 8 || (this.peak && since < 8 && since >= 0);
    // Wie weit der Aufbau ist: erst einzelne Töne, dann Melodie, dann Hats, zuletzt der Wirbel
    const q = since < 0 ? (bar - this.start) / Math.max(1, this.dropBar - this.start) * (this.away ? .55 : 1) + (this.away ? .45 : 0) : 1, lone = q < .25, bars16 = d * 16;
    if (s === 0 && lastBuild) { this.riser(t, bars16); this.extra(B.swell, 'swell', t, .34, this.hue, { end: t + bars16, send: .2 }); }
    if (s === 0 && leave && since % 64 === 64 - trip) this.hit(t, 'travel', trip * bars16);
    if (s === 0 && since >= 0 && sec === 0 && !mute.drums) { this.impact(t); this.away = false; }
    if (s === 0) this.hit(t, 'bar', bar);
    if (s === 0 && B.color !== '-' && (sec === 0 || sec === 8 || (since < 0 && bar === this.start))) this.extra(B.color, 'fx', t, sec === 0 ? .26 : .17, this.hue + sec, { send: .5 });

    if (!mute.drums) {
      const fill = rock && full && (sec === 7 || sec === 13) && s >= 8;
      if (full && b.kick.includes(s) && !(fill && s > 8)) this.kick(t, four, hard);
      if (four && since < 0 && !this.away && q >= .5 && since < -1 && s % 4 === 0) this.drum('kick', t, .07 + q * .13);   // die Bassdrum klopft schon von draußen
      if (full && b.snare.includes(s) && !fill) { this.drum('snare', t, .62 + hard * .2, { send: rock ? .12 : .16 }); if (!rock) this.drum('clap', t, .36, { send: .1 }); this.hit(t, 'snare'); }
      if (full && b.clap.includes(s)) { this.drum('clap', t, .55, { send: .2 }); if (g === 'house') this.drum('snare', t, .22); this.hit(t, 'snare', .7); }
      if (full && b.perc.includes(s)) this.drum(this.hue % 2 ? 'perc' : 'rim', t, .4, { send: .25, pan: s % 4 ? .35 : -.35, k: 0 });
      if (fill && (s % 2 === 0 || s > 11)) { if (s === 8 || s > 13) this.drum('snare', t, .5 + (s - 8) * .05); this.drum('tom', t, .75, { k: (s - 8) >> 1, pan: .5 - (s - 8) * .14, send: .15 }); if (s % 4 === 0) this.hit(t, 'snare', .6); }
      if (full && sec >= 0 && B.perc !== '-') { if (B.perc === 'klatschen') { if ((b.snare.includes(s) || b.clap.includes(s)) && late) this.extra('klatschen', 'clap', t + .004, .30, this.hue + bar, { send: .2 }); } else if (since >= 4 || four) for (const p of this.pat) if (p.s === s) this.extra(B.perc, 'perc', t, .34 * p.v * (late ? 1 : .7), p.k + this.hue, { pan: p.pan || .25, send: .12 }); }
      if (rock && lastBuild && s % 4 === 0) this.drum('rim', t, .7, { send: .1 });          // Einzählen mit den Stöcken
      else if (!rock && lastBuild && s >= 8) this.drum('snare', t, .10 + (s - 8) * .04, { rate: 1 + (s - 8) * .05, send: .2, k: 0 }); // Wirbel vor dem Drop
    }
    if (!mute.hats && (full || (since < 0 && q >= .5) || sec === 14)) {
      const low = since < 0 ? .3 + q * .5 : 1, ride = rock && late;
      for (const [hs, v, sub] of b.hat) if (hs === s && v > 0) {
        const n = sub > 1 && st.hats < .2 ? 1 : late && sub > 1 ? sub * (st.hats > .7 ? 2 : 1) : sub, span = g === 'drill' ? 3 : 2;
        for (let k = 0; k < n; k++) this.drum(ride ? 'ride' : 'hat', t + k * d * span / n, (four ? .42 : rock ? .5 : .56) * v * low * (n > 1 ? .55 + .45 * k / n : 1), { rate: 1 + (n > 1 ? k * .012 : 0), pan: .18, k: n > 1 ? 0 : null });
        this.hit(t, 'hat', v * low);
      }
      if (!four && !rock && st.hats > .72 && s % 2) this.drum('hat', t, .16, { pan: -.2 }); if (rock && st.hats > .72 && s % 2 && full) this.drum('hat', t, .2, { pan: .18 });
      if (full && b.open.includes(s)) this.drum('open', t, four ? .32 : .24, { pan: -.12 }); if (rock && s === 0 && (sec === 4 || sec === 8 || sec === 12)) this.drum('crash', t, .6, { send: .1, pan: -.3 });
    }
    if (!mute.bass && full) for (const n of b.bass) if (n.s === s) {
      const len = n.len * d; if (!['lab', '808', '-'].includes(B.bass) && this.note(B.bass, t, n.n, Math.max(.1, len * .95), (rock ? 1.15 : .95) * (n.v ?? 1), { to: this.bassRaw, send: 0, rel: .05 })) { this.hit(t, 'bass', four ? .6 * (n.v ?? 1) : .8); continue; }
      if (g === 'house' || rock) this.pluckBass(t, n.n, len, .9, (380 + hard * 900) * this.low.cut); else if (g === 'techno') this.pluckBass(t, n.n, len, .62 * n.v, (170 + hard * 260) * this.low.cut); else this.sub(t, n.n, len, n.slide);
    }
    if (mute.melody) return;
    const soft = since < 0 ? 1.15 : 1;
    if (rock && !lone) { const open = late || sec >= 14, l = open ? b.gtr.open : b.gtr.riff; for (const n of l) if (n.s === s) { const two = n.n.slice(0, open ? 3 : 2), quiet = since < 0 && q < .75; this.guitar(0, t, two, n.len * d * .96, quiet ? .4 : .62, n.mute || quiet); if (!quiet) this.guitar(1, t, two, n.len * d * .96, .62, n.mute); if (!n.mute) this.hit(t, 'mel', .7); } }
    const wants = !!st.pick?.lead, sings = g === 'techno' ? wants || late || since < 0 : rock ? wants || late || lone : true;
    if (sings) for (const n of b.mel) if (n.s === s && (!lone || n.v === 1)) {
      const len = n.len * d; if (rock && !lone && /^(emily|hofner|gretsch)$/.test(B.lead)) { this.guitar(2, t, [n.n > 79 ? n.n - 12 : n.n], len, .55, false); this.hit(t, 'mel', n.v); }
      else this.voice(B.lead, t, n.n, lone ? len * 1.5 : len, n.v * soft * (g === 'techno' ? .9 : 1), lone ? { send: .8, echo: .5 } : { send: g === 'darktrap' ? .55 : .3, echo: g === 'house' ? .4 : .22 });
    }
    if (!lone && (since >= 0 || q >= .25)) for (const c of b.chord) if (c.s === s && (since >= 0 || q >= .6 || c === b.chord[0])) {
      const len = c.len * d, v = g === 'techno' ? .7 : 1, e = this.lib.by.get(B.keys); let ok = !!e; if (e) c.n.forEach((n, k) => { if (ok && (k < 3 || g === 'house')) ok = this.note(B.keys, t, n, e.h ? len * 1.6 : Math.max(.35, len * 2), .48 * v, { send: .28, echo: .2, rel: .12 }); });
      if (ok) this.hit(t, 'mel', v); else this.chord(t, c.n, len * (g === 'techno' ? 1.3 : 1.8), v, ((g === 'techno' ? 900 : 1500) + hard * 1800) * this.stab.open, this.stab.wave);
    }
    if (late || (since === -1 && !this.away)) for (const a of b.acid) if (a.s === s) this.acid(t, a.n, d * .95, hard);
    // Zweite Stimme: lange Töne über der Melodie, erst in der zweiten Hälfte
    if ((late || st.pick?.second) && full && s % 8 === 0) { const e = this.lib.by.get(B.second), n = b.pad[(bar + (s ? 1 : 0)) % 3] + 12; if (e) this.note(B.second, t, n, e.h ? d * 7.6 : 2, .32, { a: e.h ? .06 : .003, send: .6, echo: .25, rel: .3, pan: -.25 }); }
    if (s === 0 && g !== 'house' && B.pad !== '-') { const v = g === 'darktrap' ? 1 : .62, e = this.lib.by.get(B.pad); let ok = !!e; for (const n of b.pad) if (ok) ok = this.note(B.pad, t, n, bars16, .17 * v, { a: bars16 * .25, send: .5, rel: bars16 * .3 }); if (!ok) this.pad(t, b.pad, bars16, .075 * v, 420 + (1 - st.dark) * 900); }
    else if (s === 0 && B.pad !== '-' && (late || since < 0)) { const e = this.lib.by.get(B.pad); if (e) for (const n of b.pad) this.note(B.pad, t, n, bars16, .11, { a: bars16 * .25, send: .5, rel: bars16 * .3 }); }
  }
  // Kurz reinhören, für die Klangliste
  async taste(id) {
    const e = (await this.lib.load()).get(id), p = await this.lib.need(id), t = this.ctx.currentTime + .03; if (!e) return; const to = this.talk; clearTimeout(this.tasting);
    if (e.a === 'inst') { const mid = e.g === 'Bass' ? 36 : clamp(Math.round((p.lo + p.hi) / 2), 55, 72), o = this.st?.genre ? this.song.bars[0].pad : [0, 3, 7], k = o[0] % 12, n = [0, 1, 2].map(j => mid - (mid % 12) + k + o[j] - o[0]); [n[0], n[1], n[2], n[0] + 12].forEach((m, j) => this.note(id, t + j * .19, m, e.h ? (j === 3 ? .9 : .2) : 1.4, .55, { to, send: .25 })); }
    else if (p.roles.kick && p.roles.snare) for (const [r, k] of [['kick', 0], ['hat', 2], ['snare', 4], ['hat', 6], ['kick', 7], ['kick', 8], ['tom', 10], ['snare', 12], ['crash', 16]]) { const l = p.roles[r]; if (l) this.shot(l.at(-1), t + k * .11, .7, { to }); } else p.s.slice(0, 4).forEach((q, j) => this.shot(p.s[Math.floor(j * p.s.length / 4)], t + j * .24, .7, { to }));
  }
  poll(t) { const a = []; while (this.events.length && this.events[0].t <= t) a.push(this.events.shift()); return a; }
}

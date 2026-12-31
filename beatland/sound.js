// Beat-Engine: komponiert Muster und spielt sie mit eigenen, berechneten Klängen. Keine Samples, keine Cloud.
import { GENRES, rng, clamp } from './genres.js';
import { WORLDS } from './worlds.js';

const SCALES = { moll: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], phryg: [0, 1, 3, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10] };
const KEYS = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
const hz = m => 440 * 2 ** ((m - 69) / 12);

const KICKS = {
  trap: [[0, 6, 10], [0, 7, 10], [0, 3, 10], [0, 6, 7, 13]],
  darktrap: [[0, 10], [0, 7], [0, 3, 11]],
  drill: [[0, 6, 11], [0, 3, 10], [0, 7, 10, 14]],
};
const RHYTHM = {
  trap: [[0, 3, 6, 8, 11, 14], [0, 2, 3, 6, 8, 11], [0, 3, 6, 10, 12], [0, 4, 6, 8, 12, 14]],
  darktrap: [[0, 6, 12], [0, 3, 6, 12], [0, 8, 11], [0, 5, 10]],
  drill: [[0, 3, 6, 8, 11, 14], [0, 3, 6, 9, 12], [2, 3, 6, 8, 11]],
  house: [[0, 3, 6, 10, 13], [2, 5, 8, 11, 14], [0, 3, 7, 10, 14]],
  techno: [[3, 6, 11], [2, 5, 8, 11, 14], [6, 14], [3, 11, 14]],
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
  const rolls = [pick([6, 7, 14]), pick([3, 10, 15])];

  const bars = prog.map((deg, b) => {
    const kick = b % 2 ? kickB : kickA, last = b === 3;
    const bar = { deg, kick, snare: [], clap: [], hat: [], open: [], perc: [], bass: [], mel: [], chord: [], acid: [] };
    if (genre === 'drill') { bar.snare = [b % 2 ? 12 : 8]; bar.perc = b % 2 ? [3, 7] : [14]; }
    else if (four) { bar.clap = genre === 'house' ? [4, 12] : last ? [4, 12, 15] : [12]; }
    else { bar.snare = [8]; bar.perc = genre === 'darktrap' ? [pick([5, 13, 14])] : last ? [13, 15] : []; }

    // Hats: [Schritt, Lautstärke, Unterteilung]
    if (genre === 'drill') for (const s of [0, 3, 6, 8, 11, 14]) bar.hat.push([s, s % 8 ? .6 : .9, s === rolls[0] || (last && s === 11) ? 3 : 1]);
    else if (genre === 'house') { for (let s = 0; s < 16; s++) bar.hat.push([s, s % 4 === 2 ? 0 : s % 2 ? .35 : .55, 1]); bar.open = [2, 6, 10, 14]; }
    else if (genre === 'techno') { for (let s = 0; s < 16; s++) bar.hat.push([s, s % 4 === 2 ? .9 : .28, 1]); bar.open = [2, 6, 10, 14]; }
    else {
      for (let s = 0; s < 16; s += 2) bar.hat.push([s, s % 4 ? .6 : .9, s === rolls[b % 2] || (last && s === 14) ? pick([3, 4, 6]) : 1]);
      if (b % 2) bar.open = [pick([6, 14])];
    }

    // Bass
    if (genre === 'house') bar.bass = bassHouse.map((s, i) => ({ s, len: 1.6, n: low(deg) + (i % 3 === 2 && low(deg) < 38 ? 12 : 0) }));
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
    bar.mel = (genre === 'techno' ? [] : genre === 'house' ? (b % 2 ? mo.slice(0, 3) : []) : mo)
      .map(o => ({ s: o.s, n: clamp(note(o.d + shift, top + (genre === 'darktrap' ? 0 : 12)), 46, 95), v: o.v }));
    bar.pad = [0, 2, 4].map(k => note(deg + k, top - 12));
    return bar;
  });
  return { bars, key: `${KEYS[root % 12]}-Moll` };
}

const curve = k => { const c = new Float32Array(1025), n = Math.tanh(k); for (let i = 0; i < 1025; i++) c[i] = Math.tanh(k * (i / 512 - 1)) / n; return c; };

export class Sound {
  constructor(ctx) {
    this.ctx = ctx; this.events = []; this.i = 0; this.next = 0; this.dropBar = 2; this.st = null; this.timer = null;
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
    this.bassIn = G(1, bsh);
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
    this.G = G;
  }
  make(sec, fn, ch = 1) {
    const sr = this.ctx.sampleRate, n = Math.ceil(sec * sr), b = this.ctx.createBuffer(ch, n, sr);
    for (let c = 0; c < ch; c++) { const a = b.getChannelData(c), r = rng(77 + c * 991); for (let i = 0; i < n; i++) a[i] = fn(i / sr, i, r); }
    return b;
  }
  hit(t, k, v = 1) { this.events.push({ t, k, v }); }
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
    const { o } = this.tone('sine', four ? 170 : 150, t, four ? .36 : .26, .95, { a: .001, to: this.drums });
    o.frequency.exponentialRampToValueAtTime(four ? 47 : 52, t + (four ? .075 : .055));
    const c = this.tone('triangle', 1100 + hard * 1400, t, .018, .3 + hard * .3, { a: .0005, to: this.drums }); c.o.frequency.exponentialRampToValueAtTime(160, t + .016);
    const dip = four ? .3 : .55, rel = four ? .2 : .11;
    for (const [d, x] of [[this.duckBass, four ? .18 : .6], [this.duckMusic, dip]]) { d.gain.cancelScheduledValues(t); d.gain.setValueAtTime(x, t); d.gain.linearRampToValueAtTime(1, t + rel); }
    this.hit(t, 'kick', 1);
  }
  sub(t, n, dur, slide, v = 1) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = this.G(0, this.bassIn), f = hz(n);
    if (this.lastSub && this.lastSub.end > t) { const p = this.lastSub.g.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0, t, .006); }
    o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + .028);
    if (slide) { o.frequency.setValueAtTime(f, t + dur * .55); o.frequency.exponentialRampToValueAtTime(hz(n + slide), t + dur * .75); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95 * v, t + .004); g.gain.exponentialRampToValueAtTime(.42 * v, t + dur * .85); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + .05); this.lastSub = { g, end: t + dur }; this.hit(t, 'bass', v);
  }
  pluckBass(t, n, dur, v, cut) {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(110, t + dur * .9);
    f.connect(this.bassIn); this.tone('sawtooth', hz(n), t, dur, .34 * v, { to: f }); this.tone('sine', hz(n), t, dur, .5 * v, { to: this.bassIn }); this.hit(t, 'bass', v * .6);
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
    this.play('crash', t, .32, { send: .3 }); this.hit(t, 'impact', 1);
  }
  thunder(t, v = 1) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.G(0, this.out); s.buffer = this.buf.noise; s.loop = true; s.playbackRate.value = .5;
    f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(60, t + 3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 * v, t + .06); g.gain.setTargetAtTime(.2 * v, t + .1, .15); g.gain.setTargetAtTime(0, t + .9, .8);
    s.connect(f); f.connect(g); s.start(t); s.stop(t + 5);
  }

  // Neuer Zustand. fresh: Beat beginnt von vorn, mit zwei Takten Aufbau bis zum Drop.
  set(st, fresh) {
    const now = this.ctx.currentTime, p = this.st, ease = (a, v, s = .15) => a.setTargetAtTime(v, now, s);
    if (st.genre && (!p || p.genre !== st.genre || p.seed !== st.seed || p.melody !== st.melody)) this.song = compose(st.genre, st.seed, st.melody);
    this.st = st;
    ease(this.out.gain, st.vol); 
    const wo = WORLDS[st.world] || WORLDS.regen, A = wo.air, w = .35 + st.rain * .65;
    ease(this.weather.gain, st.rain * .16 * A.rain, .5); ease(this.rainF.frequency, A.freq, .5); ease(this.wind.g.gain, .34 * A.wind * w, .8); ease(this.wind.q.frequency, A.freq, .8); ease(this.rumble.g.gain, .20 * A.rumble, .8); ease(this.night.g.gain, .07 * A.night, .8); ease(this.sea.g.gain, .085 * A.sea, .8); ease(this.swell.gain, .062 * A.sea, .8);
    ease(this.verbOut.gain, .55 * wo.space.verb, .5); ease(this.echoOut.gain, .5 * wo.space.echo, .5);
    ease(this.bassIn.gain, .55 + st.bass * .7 + st.hard * .8); ease(this.bassOut.gain, (st.genre === 'house' || st.genre === 'techno' ? .24 : .10) + st.bass * (st.genre === 'house' || st.genre === 'techno' ? .4 : .2));
    ease(this.musicLP.frequency, 700 * wo.space.lp * 2 ** (clamp(1.15 - st.dark * .9 + st.hard * .5) * 3.6));
    if (st.genre) ease(this.delay.delayTime, 60 / st.bpm * .75, .05);
    if (fresh) { this.i = 0; this.dropBar = 2; this.peak = false; this.next = now + .06; if (this.lastSub) this.lastSub.g.gain.setTargetAtTime(0, now, .02); }
    if (st.playing && st.genre && !this.timer) { this.next = Math.max(this.next, now + .06); this.timer = setInterval(() => this.tick(), 25); this.tick(); }
    if (!st.playing && this.timer) { clearInterval(this.timer); this.timer = null; if (this.lastSub) this.lastSub.g.gain.setTargetAtTime(0, now, .04); }
  }
  duck(on) { this.talk.gain.setTargetAtTime(on ? .16 : 1, this.ctx.currentTime, on ? .06 : .25); }
  drop() { this.dropBar = Math.floor((this.i + 15) / 16) + 1; this.peak = true; }
  tick() {
    const ahead = typeof document !== 'undefined' && document.hidden ? 1.6 : .14, now = this.ctx.currentTime;
    if (this.next < now - .3) this.next = now + .05;
    while (this.next < now + ahead) { this.step(this.i, this.next); this.next += 15 / this.st.bpm; this.i++; }
  }
  step(i, t0) {
    const st = this.st, g = st.genre, bar = Math.floor(i / 16), s = i % 16, d = 15 / st.bpm, b = this.song.bars[((bar % 4) + 4) % 4];
    const four = g === 'house' || g === 'techno', t = t0 + (s % 2 ? GENRES[g].swing * d * 2 * .5 : 0), mute = st.mute, hard = st.hard;
    const since = bar - this.dropBar, sec = since < 0 ? -1 : since % 16;
    const build = since < 0 || sec >= 14, lastBuild = since === -1 || sec === 15, full = !build, late = sec >= 8 || (this.peak && since < 8 && since >= 0);
    if (s === 0 && lastBuild) this.riser(t, d * 16);
    if (s === 0 && since > 0 && since % 64 === 63) this.hit(t, 'travel', 1);
    if (s === 0 && since >= 0 && sec === 0 && !mute.drums) this.impact(t);
    if (s === 0) this.hit(t, 'bar', bar);

    if (!mute.drums) {
      if (full && b.kick.includes(s)) this.kick(t, four, hard);
      if (full || (since < 0 && this.peak)) {
        if (full && b.snare.includes(s)) { this.play('snare', t, .62 + hard * .15, { send: .16 }); this.play('clap', t, .42, { send: .1 }); this.hit(t, 'snare'); }
        if (full && b.clap.includes(s)) { this.play('clap', t, .48, { send: .2 }); this.hit(t, 'snare', .7); }
        if (full && b.perc.includes(s)) this.play('rim', t, .3, { send: .25, pan: s % 4 ? .35 : -.35 });
      }
      if (lastBuild && s >= 8) this.play('snare', t, .08 + (s - 8) * .035, { rate: 1 + (s - 8) * .05, send: .2 }); // Wirbel vor dem Drop
    }
    if (!mute.hats && (full || since === -1 || sec === 14)) {
      for (const [hs, v, sub] of b.hat) if (hs === s && v > 0) {
        const n = sub > 1 && st.hats < .2 ? 1 : late && sub > 1 ? sub * (st.hats > .7 ? 2 : 1) : sub, span = g === 'drill' ? 3 : 2;
        for (let k = 0; k < n; k++) this.play('hat', t + k * d * span / n, (four ? .3 : .42) * v * (n > 1 ? .55 + .45 * k / n : 1), { rate: 1 + (n > 1 ? k * .012 : 0), pan: .18 });
        this.hit(t, 'hat', v);
      }
      if (!four && st.hats > .72 && s % 2) this.play('hat', t, .12, { pan: -.2 });
      if (full && b.open.includes(s)) this.play('open', t, four ? .22 : .16, { pan: -.12 });
    }
    if (!mute.bass && full) for (const n of b.bass) if (n.s === s) {
      if (g === 'house') this.pluckBass(t, n.n, n.len * d, .9, 380 + hard * 900);
      else if (g === 'techno') this.pluckBass(t, n.n, n.len * d, .62 * n.v, 170 + hard * 260);
      else this.sub(t, n.n, n.len * d, n.slide);
    }
    if (!mute.melody) {
      const soft = build ? .8 : 1;
      for (const n of b.mel) if (n.s === s) {
        if (g === 'trap') this.bell(t, n.n, n.v * .8 * soft, { ratio: 2, index: 1.6, dur: .9 });
        if (g === 'darktrap') { this.bell(t, n.n, n.v * soft, { ratio: 3.52, index: 1.9, dur: 2.2, send: .7 }); this.bell(t, n.n, n.v * .4, { ratio: 1, index: .4, dur: 2, det: -22 }); }
        if (g === 'drill') this.bell(t, n.n, n.v * .85 * soft, { ratio: 1, index: 2.4, dur: .65, send: .35 });
        if (g === 'house') this.bell(t, n.n, n.v * .5, { ratio: 4, index: .7, dur: .5, echo: .5 });
        if (late && g !== 'house' && g !== 'darktrap' && n.v === 1) this.bell(t, n.n + 12, .3, { ratio: 2, index: 1, dur: .5, send: .6 });
      }
      for (const c of b.chord) if (c.s === s) this.chord(t, c.n, c.len * d * (g === 'techno' ? 1.3 : 1.8), g === 'techno' ? .7 : 1, (g === 'techno' ? 900 : 1500) + hard * 1800);
      if (late || since === -1) for (const a of b.acid) if (a.s === s) this.acid(t, a.n, d * .95, hard);
      if (s === 0 && g !== 'house') this.pad(t, b.pad, d * 16, g === 'darktrap' ? .055 : .03, 420 + (1 - st.dark) * 900);
    }
  }
  poll(t) { const a = []; while (this.events.length && this.events[0].t <= t) a.push(this.events.shift()); return a; }
}

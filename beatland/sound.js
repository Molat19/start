// Spielt den Loop: Jede Spur läuft in ihrem eigenen kleinen Mischpult, alle im selben Takt. Nichts kommt oder geht von allein. Keine Cloud.
import { rng, hash, clamp, GENRES } from './genres.js';
import { Library, Lab } from './klang.js';
import { lenders } from './klaenge.js';
import { WORLDS } from './worlds.js';
import { DRUMS, pattern, styleOf } from './loop.js';

const hz = m => 440 * 2 ** ((m - 69) / 12), quiet = { regen: 0, wind: 0, meer: 0, grillen: 0, vinyl: 0, feuer: 0 };
// Wie viel Hall und Echo ein Sound von sich aus hat, und wie dumpf „dunkel“ bei ihm ist
const ROOM = { snare: .16, clap: .20, rim: .24, hat: .02, open: .04, ride: .06, crash: .28, shaker: .06, tom: .16, perc: .14, lead: .34, arp: .34, chords: .30, pad: .5, shot: .45 }, ECHO = { rim: .08, lead: .22, arp: .24, chords: .20 }, DULL = { kick: 900, snare: 2000, clap: 1900, hat: 5200, open: 5200, ride: 4200, crash: 4200, shaker: 5200, bass: 260, pad: 900, lead: 1500 };
const loudest = b => { const a = b.getChannelData(0), w = b.sampleRate * .05 | 0; let best = 0, at = 0; for (let i = 0; i + w < a.length; i += w) { let e = 0; for (let k = 0; k < w; k += 4) e += a[i + k] ** 2; if (e > best) { best = e; at = i; } } return at / b.sampleRate; };
// Lautheit je Trommel: aufgenommen und aus dem Labor
const REAL = { kick: 1.05, snare: 1.4, clap: 1.05, rim: .9, hat: .85, open: .8, tom: 1.25, perc: .8, shaker: .6, crash: .8, ride: .7 };
const MADE = { kick: 1.25, snare: 1.25, clap: 1.05, rim: .8, hat: .62, open: .5, tom: 1.6, perc: 1.0, shaker: .5, crash: .55, ride: .5 };
const curve = k => { const c = new Float32Array(1025), n = Math.tanh(k); for (let i = 0; i < 1025; i++) c[i] = Math.tanh(k * (i / 512 - 1)) / n; return c; };

export class Sound {
  constructor(ctx, share = null) {                               // share: Aufnahmen und Labor eines anderen Mischpults mitbenutzen
    this.ctx = ctx; this.events = []; this.i = 0; this.next = 0; this.gap = -9; this.st = null; this.timer = null; this.margin = .14; this.tracks = new Map();
    const G = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    this.out = G(.9, ctx.destination);
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .11;
    const soft = ctx.createWaveShaper(); soft.curve = curve(1.15);
    lim.connect(soft); soft.connect(this.out);
    // Tiefbass frisst Lautstärke und kommt auf kleinen Lautsprechern gar nicht an: etwas weniger davon, dafür alles andere lauter
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 95; low.gain.value = -4; low.connect(lim); const pre = G(1.5, low);
    this.talk = G(1, pre);                                     // wird leiser, solange jemand spricht
    this.drums = G(.9, this.talk);
    this.duckBass = G(1, this.talk); this.duckMusic = G(1, this.talk);
    // Verzerrung gibt dem 808 Obertöne, damit man ihn auch auf kleinen Lautsprechern hört
    const bhp = ctx.createBiquadFilter(); bhp.type = 'highpass'; bhp.frequency.value = 34; bhp.connect(this.duckBass);
    this.bassOut = G(.3, bhp);
    const bsh = ctx.createWaveShaper(); bsh.curve = curve(2.6).map(v => v + .22 * v * v); bsh.oversample = '2x'; bsh.connect(this.bassOut);
    this.bassIn = G(1, bsh); this.bassRaw = G(.5, bhp);         // aufgenommene Bässe brauchen keine Verzerrung
    this.musicLP = ctx.createBiquadFilter(); this.musicLP.type = 'lowpass'; this.musicLP.frequency.value = 4000; this.musicLP.connect(this.duckMusic);
    this.music = G(.8, this.musicLP);
    this.weather = G(0, this.talk);

    const verb = ctx.createConvolver(); verb.buffer = this.make(2.6, (t, i, r) => (r() * 2 - 1) * Math.exp(-t * 2.4) * Math.min(1, t * 60), 2);
    verb.connect(this.verbOut = G(.55, this.duckMusic)); this.verb = G(1, verb);
    this.delay = ctx.createDelay(2); this.fb = G(.38, this.delay);
    const dl = ctx.createBiquadFilter(); dl.type = 'bandpass'; dl.frequency.value = 1700; dl.Q.value = .5;
    this.delay.connect(dl); dl.connect(this.fb); dl.connect(this.echoOut = G(.5, this.musicLP)); dl.connect(G(.2, this.verb));

    this.buf = {
      noise: this.make(2, (t, i, r) => r() * 2 - 1),
      // Regen: Rauschen plus einzelne Tropfen
      rain: this.make(4, (() => { let lp = 0, drop = 0; return (t, i, r) => { lp += ((r() * 2 - 1) - lp) * .35; if (r() < .0011) drop = r() * .8; drop *= .985; return lp * .5 + drop * (r() * 2 - 1); }; })(), 2),
      // Knistern: selten ein Knacks, davon jeder ein bisschen anders. Einmal wie Vinyl, einmal wie Feuer
      vinyl: this.make(5.3, (() => { let e = 0, k = 1, y = 0; return (t, i, r) => { if (r() < .00022) { e = .25 + r() * .75; k = .80 + r() * .17; } e *= k; y += ((r() * 2 - 1) - y) * .12; return e * (r() * 2 - 1) + y * .035; }; })(), 2),
      feuer: this.make(6.1, (() => { let e = 0, k = 1, y = 0, z = 0; return (t, i, r) => { if (r() < .00030) { e = r() ** 2; k = .970 + r() * .025; } e *= k; y += ((r() * 2 - 1) - y) * .02; z += (y - z) * .02; return e * (r() * 2 - 1) * .8 + z * 2.2 * (.8 + .2 * Math.sin(t * 6.283 / 6.1 * 5)); }; })(), 2),
    };
    const rs = ctx.createBufferSource(); rs.buffer = this.buf.rain; rs.loop = true;
    const rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 420; rs.connect(rf); rf.connect(this.weather); rs.start();
    this.rainF = rf;
    // Wind, Meer, Grillen, Knistern: laufen immer mit, aber stumm, bis jemand sie haben will
    const air = (buf, type, f, Q, rate) => { const b = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = G(0, this.talk); b.buffer = buf; b.loop = true; b.playbackRate.value = rate; q.type = type; q.frequency.value = f; q.Q.value = Q; b.connect(q); q.connect(g); b.start(); return { g, q }; };
    this.wind = air(this.buf.noise, 'bandpass', 460, 1.1, .8);
    const lfo = ctx.createOscillator(), lg = G(170, this.wind.q.frequency); lfo.frequency.value = .11; lfo.connect(lg); lfo.start();
    this.night = air(this.make(3, t => { const a = t % .75 < .16 ? Math.max(0, Math.sin(t * 6.283 * 32)) : 0, b = (t + .4) % 1.5 < .2 ? Math.max(0, Math.sin(t * 6.283 * 27)) : 0; return Math.sin(t * 6.283 * 4300) * a * .5 + Math.sin(t * 6.283 * 3720) * b * .35; }), 'highpass', 1800, .5, 1);
    // Brandung: tiefes Rauschen, das alle paar Sekunden an- und abschwillt
    this.sea = air(this.buf.noise, 'lowpass', 520, .4, .7); this.swell = G(0, this.sea.g.gain); for (const [f, v] of [[.083, .6], [.057, .4]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(G(v, this.swell)); o.start(); }
    this.crackle = air(this.buf.vinyl, 'highpass', 900, .5, 1); this.fire = air(this.buf.feuer, 'lowpass', 4200, .5, 1);
    this.G = G; this.lib = share?.lib || new Library(ctx); this.lab = share?.lab || new Lab(ctx); this.turn = {}; this.lib.load().catch(() => {});
  }
  make(sec, fn, ch = 1) {
    const sr = this.ctx.sampleRate, n = Math.ceil(sec * sr), b = this.ctx.createBuffer(ch, n, sr);
    for (let c = 0; c < ch; c++) { const a = b.getChannelData(c), r = rng(77 + c * 991); for (let i = 0; i < n; i++) a[i] = fn(i / sr, i, r); }
    return b;
  }
  hit(t, k, v = 1, id = 0) { this.events.push({ t, k, v, id }); }

  // ---- Jede Spur: Klang → Zerre → Filter → Lautstärke → Summe, dazu Hall und Echo ----
  track(l, st) {
    const { ctx, G } = this, F = (type, f, Q = .7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; return n; }, sh = ctx.createWaveShaper(), lp = F('lowpass', 20000, .5), hs = F('highshelf', 3200), out = G(0), real = !['lab', '808', 'acid'].includes(l.inst);
    const L = { l, on: false, ready: true, limit: ctx.currentTime + 6, in: G(1, sh), sh, lp, hs, out, room: G(0, this.verb), echo: G(0, this.delay) }; sh.connect(lp); lp.connect(hs); hs.connect(out); if (l.role === 'kick' || l.role === 'bass') this.body(L.in, lp, l.role === 'kick' ? .75 : real ? .3 : .75); out.connect(L.room); out.connect(L.echo);
    out.connect(DRUMS.includes(l.role) || l.role === 'shot' ? this.drums : l.role === 'bass' && l.inst !== 'acid' ? real ? this.bassRaw : this.bassIn : l.role === 'riff' ? this.duckMusic : this.music); if (real) this.fetch(L); this.tune(L, l, st); return L;
  }
  fetch(L) { const l = L.l, own = ['amb', 'riff'].includes(l.role) || ['herz', 'uhr', 'voegel', 'donner', 'wusch'].includes(l.inst) ? [] : [l.inst], ids = l.role === 'riff' ? ['hofner', 'hofnerkurz', 'gretsch', 'gretschkurz'] : own; L.need = l.inst; if (!ids.length) { L.ready = true; return; } L.ready = false; Promise.all(ids.map(id => this.lib.need(id))).catch(() => {}).finally(() => { L.ready = true; }); if (DRUMS.includes(l.role)) for (const id of lenders(l.inst, styleOf(l, this.st)).slice(0, 2)) if (id !== 'metall') this.lib.need(id).catch(() => {}); }
  // Regler einer Spur nach ihren Eigenschaften stellen und ihr Muster ausrechnen
  tune(L, l, st) {
    const f = l.feel || {}, now = this.ctx.currentTime, ease = (a, v, s = .04) => a.setTargetAtTime(v, now, s), hard = f.hard || 0, dark = f.dark || 0, room = ROOM[l.role] || 0, dull = DULL[l.role] || 1700, r = rng(l.snd), q = rng(hash(l.snd + 'q')), pick = (a, g = r) => a[Math.floor(g() * a.length)], S = styleOf(l, st), gloomy = S === 'darktrap' || dark > 0;
    if (L.l.inst !== l.inst && L.need !== l.inst && !['lab', '808', 'acid'].includes(l.inst)) { L.l = l; this.fetch(L); } L.l = l; L.pat = pattern(l, st); L.sh.curve = hard > 0 ? curve(1 + hard * 2.6) : null; const D = clamp(dark), H = clamp(-hard); ease(L.lp.frequency, 20000 * (dull / 20000) ** D * .55 ** clamp(dark - 1) * (dark > 0 ? 1 - .25 * H : .12 ** H)); L.hs.gain.value = dark < 0 ? -5 * dark : 0;
    ease(L.out.gain, l.mute ? 0 : (l.vol ?? 1) * (hard > 0 ? .8 : 1)); ease(L.room.gain, f.room > 0 ? room * (1 + .5 * clamp(f.room)) + .35 * f.room : room * (1 - clamp(-(f.room || 0)))); ease(L.echo.gain, clamp((ECHO[l.role] || 0) + (f.echo || 0) * .38));
    // der berechnete Synth hat für jede Spur einen anderen Charakter
    L.synth = { ratio: gloomy ? pick([3.52, 2.76, 1.41, 5.4, 7.07]) : pick([1, 2, 2, 3, 4, 5, .5]), index: .5 + r() * 2.4, dur: (gloomy ? 1.6 + r() * 1.2 : .45 + r() * .8) * (f.len < 0 ? .5 : f.len > 0 ? 1.8 : 1), twin: r() < .4 ? (gloomy ? -22 : 7) : 0, up: r() < .25 ? 12 : 0 };
    L.low = { from: 1.5 + q() * 2, tail: (.2 + q() * .4) * (f.len < 0 ? .3 : 1), cut: .7 + q() * .9, wave: pick(['sawtooth', 'sawtooth', 'square', 'triangle'], q) }; L.stab = { wave: pick(['sawtooth', 'sawtooth', 'square']), open: .6 + r() * .9 }; L.rate = f.pitch < 0 ? .82 ** -f.pitch : f.pitch > 0 ? 1.2 ** f.pitch : 1;
  }

  // ---- Bibliothek: ein Ton eines Instruments. Liefert false, solange die Aufnahme noch lädt. ----
  note(id, t, n, dur, v, { to = this.music, pan = 0, det = 0, rel = .12, a = .003 } = {}) {
    const p = id && id !== 'lab' && this.lib.get(id); if (!p || !p.s[0].m) return false;
    while (n > p.hi + 5) n -= 12; while (n < p.lo - 5) n += 12; let q = p.s[0]; for (const s of p.s) if (Math.abs(s.m - n) < Math.abs(q.m - n)) q = s;
    const src = this.ctx.createBufferSource(), g = this.G(0), rate = 2 ** ((n - q.m) / 12), len = (q.buf.duration - q.at) / rate, hold = p.hold && q.loop; src.buffer = q.buf; src.playbackRate.value = rate; src.detune.value = det;
    if (hold) { src.loop = true; [src.loopStart, src.loopEnd] = q.loop; } const M = hold ? dur : Math.min(len, dur), R = hold ? rel : Math.max(rel, .09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a + .001, M)); g.gain.linearRampToValueAtTime(0, t + M + R); src.connect(g);
    let o = g; if (pan) { o = this.ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(to); src.start(t, q.at); src.stop(t + M + R + .02); return true;
  }
  // Eine Trommel: aus dem aufgenommenen Set der Spur, sonst geliehen, sonst aus dem Klanglabor
  drum(role, t, v, L, { rate = L.rate || 1, pan = 0, k = null, to = L.in } = {}) {
    const l = L.l, S = styleOf(l, this.st), c = role + '|' + l.inst; let q = null; if (l.inst !== 'lab') for (const id of [l.inst, ...lenders(l.inst, S)]) { const a = this.lib.packs.get(id)?.roles?.[role]; if (a) { const far = s => Math.abs(s.v - Math.min(1, v * 1.25)), best = Math.min(...a.map(far)), near = a.filter(s => far(s) < best + .16); this.turn[c] = (this.turn[c] || 0) + 1; q = near[(k ?? this.turn[c]) % near.length]; break; } }
    const real = !!q; q ||= this.lab.get(role, l.snd + (role === 'tom' || role === 'perc' ? (k || 0) % 3 : 0), S); this.shot(q, t, v * (real ? REAL : MADE)[role] * (real && S === 'rock' ? 1.45 : 1), { rate, pan, to });
  }
  // Etwas aus einem Percussion- oder Geräuschpaket; k wählt fest, damit das Muster erkennbar bleibt
  extra(id, role, t, v, k, o = {}) { const p = this.lib.get(id), l = p?.roles?.[role] || (p?.roles && Object.values(p.roles)[0]); if (!l) return false; this.shot(l[Math.abs(k) % l.length], t, v, o); return true; }
  shot(q, t, v, { rate = 1, pan = 0, to = this.drums } = {}) { const s = this.ctx.createBufferSource(), g = this.G(v * (q.g || 1)); s.buffer = q.buf; s.playbackRate.value = rate; s.connect(g); let o = g; if (pan) { o = this.ctx.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(to); s.start(t, q.at); }
  // Zwei Gitarrenverstärker, links und rechts, erst gebaut, wenn jemand ein Riff will
  amps(L) {
    if (L.amp) return L.amp; const F = (type, f, Q, gain, to) => { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; n.gain.value = gain; n.connect(to); return n; }, out = this.G(.16, L.in);
    const one = (pan, k, mid) => { const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(out); const cab = F('highpass', 95, .7, 0, F('peaking', mid, .9, 4, F('lowpass', 4300, .8, 0, F('lowpass', 5200, .6, 0, p)))), sh = this.ctx.createWaveShaper(); sh.curve = curve(k).map((v, i) => v * .9 + .08 * v * v); sh.oversample = '4x'; sh.connect(cab); return this.G(1, F('highpass', 130, .7, 0, F('peaking', 750, .8, 5, sh))); };
    return L.amp = [one(-.72, 7, 2300), one(.72, 8.5, 1800)];
  }
  guitar(L, t, n, dur, v, mute) {                                 // trockene Saite in den Verstärker; beide Töne zusammen ergeben den Powerchord
    [['hofner', 'hofnerkurz'], ['gretsch', 'gretschkurz']].forEach((id, i) => { const to = this.amps(L)[i]; to.gain.setValueAtTime(1.6 + this.st.hard * 4 + (L.l.feel.hard || 0) * 1.5, t); for (const m of n) if (!this.note(id[mute ? 1 : 0], t + (i ? .009 : 0), m, dur, v * (mute ? .8 : 1), { to, rel: mute ? .03 : .06, det: i ? 5 : 0 })) this.tone('sawtooth', hz(m), t, mute ? Math.min(.12, dur) : dur, .16 * v, { to, curveDown: mute, det: i ? 5 : -4 }); });
  }
  tone(type, f, t, dur, peak, { a = .003, to, det = 0, curveDown = true } = {}) {
    const o = this.ctx.createOscillator(), g = this.G(0); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    if (curveDown) g.gain.exponentialRampToValueAtTime(.0008, t + dur); else { g.gain.setValueAtTime(peak, t + dur * .6); g.gain.linearRampToValueAtTime(0, t + dur); }
    o.connect(g); if (to) g.connect(to); o.start(t); o.stop(t + dur + .02); return { o, g };
  }
  // Obertöne für Kick und Bass: So hört man sie auch aus einem Handy, das unter 200 Hertz stumm ist
  body(from, to, amount) {
    const s = this.ctx.createWaveShaper(), h = this.ctx.createBiquadFilter(), l = this.ctx.createBiquadFilter(); s.curve = curve(6).map((v, i) => v + .35 * Math.abs(i / 512 - 1)); s.oversample = '2x'; h.type = 'highpass'; h.frequency.value = 190; l.type = 'lowpass'; l.frequency.value = 1500;
    from.connect(s); s.connect(h); h.connect(l); l.connect(this.G(amount, to));
  }
  kick(L, t, v) {
    const S = styleOf(L.l, this.st), rock = S === 'rock', four = S === 'house' || S === 'techno', hard = this.st.hard; this.drum('kick', t, v * (four ? .62 : .85), L);
    const c = this.tone('triangle', 1100 + hard * 1400, t, .018, (.10 + hard * .3) * v, { a: .0005, to: L.in }); c.o.frequency.exponentialRampToValueAtTime(160, t + .016); const rel = four ? .2 : .11;   // Bass und Melodie machen der Kick kurz Platz
    for (const [d, x] of [[this.duckBass, rock ? .7 : four ? .18 : .6], [this.duckMusic, rock ? .82 : four ? .3 : .55]]) { d.gain.cancelScheduledValues(t); d.gain.setValueAtTime(x, t); d.gain.linearRampToValueAtTime(1, t + rel); } this.hit(t, 'kick', v);
  }
  sub(L, t, n, dur, slide, v = 1) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = this.G(0, L.in), f = hz(n), last = L.last; if (last && last.end > t) { const p = last.g.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else p.cancelScheduledValues(t); p.setTargetAtTime(0, t, .006); }
    o.frequency.setValueAtTime(f * L.low.from, t); o.frequency.exponentialRampToValueAtTime(f, t + .028); if (slide) { o.frequency.setValueAtTime(f, t + dur * .55); o.frequency.exponentialRampToValueAtTime(hz(n + slide), t + dur * .75); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.95 * v, t + .004); g.gain.exponentialRampToValueAtTime(L.low.tail * v, t + dur * .85); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); o.start(t); o.stop(t + dur + .05); L.last = { g, end: t + dur };
  }
  pluckBass(L, t, n, dur, v, cut) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(110, t + dur * .9); f.connect(L.in); this.tone(L.low.wave, hz(n), t, dur, .34 * v, { to: f }); this.tone('sine', hz(n), t, dur, .5 * v, { to: L.in }); }
  // FM-Glocke: je nach Spur heller Pluck oder dunkle Glocke
  bell(L, t, n, v, { ratio, index, dur, det = 0 }) {
    const f = hz(n), c = this.ctx.createOscillator(), mo = this.ctx.createOscillator(), mg = this.G(0), g = this.G(0, L.in); c.frequency.value = f; c.detune.value = det; mo.frequency.value = f * ratio; mo.connect(mg); mg.connect(c.frequency);
    mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + dur * .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + dur); c.connect(g); c.start(t); mo.start(t); c.stop(t + dur); mo.stop(t + dur);
  }
  chord(L, t, ns, dur, v, cut, type = 'sawtooth') { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * .3, t + dur); f.connect(L.in); for (const n of ns) for (const d of [-8, 8]) this.tone(type, hz(n), t, dur, .1 * v, { to: f, det: d }); }
  pad(L, t, ns, dur, v, cut) {
    const f = this.ctx.createBiquadFilter(), g = this.G(0, L.in); f.type = 'lowpass'; f.frequency.value = cut; f.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .3); g.gain.setValueAtTime(v, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur * 1.15);
    for (const n of ns) for (const d of [-11, 9]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur * 1.2); }
  }
  acid(L, t, n, dur, v) { const f = this.ctx.createBiquadFilter(), h = this.st.hard + (L.l.feel.hard || 0) * .4; f.type = 'lowpass'; f.Q.value = 9 + h * 6; f.frequency.setValueAtTime((500 + h * 2200) * (.6 + v * .6), t); f.frequency.exponentialRampToValueAtTime(180, t + dur); f.connect(L.in); this.tone('sawtooth', hz(n), t, dur, .3, { to: f }); }
  noise(t, dur, f0, f1, v, to, up = true) { const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.G(0, to); s.buffer = this.buf.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * (up ? .97 : .2)); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(f); f.connect(g); s.start(t); s.stop(t + dur + .02); return g; }
  impact(t) { const { o } = this.tone('sine', 95, t, 1.3, .7, { to: this.drums }); o.frequency.exponentialRampToValueAtTime(30, t + .9); this.shot(this.lab.get('crash', hash(this.st.seed + '|metall'), this.st.style || 'trap'), t, .34, { to: this.drums }); this.hit(t, 'impact', 1); }
  thunder(t, v, to = this.talk) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.G(0, to); s.buffer = this.buf.noise; s.loop = true; s.playbackRate.value = .5; f.type = 'lowpass'; f.frequency.setValueAtTime(420, t); f.frequency.exponentialRampToValueAtTime(60, t + 3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9 * v, t + .06); g.gain.setTargetAtTime(.36 * v, t + .1, .15); g.gain.setTargetAtTime(0, t + .9, .8); s.connect(f); f.connect(g); s.start(t); s.stop(t + 5); this.hit(t, 'donner', v);
  }
  chirp(t, v, L, k) { const r = rng(L.l.snd + k * 17), f = 2300 + r() * 1700, n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { const { o } = this.tone('sine', f * (1 + r() * .3), t + i * (.09 + r() * .05), .07, .30 * v * (.6 + r() * .4), { to: L.in }); o.frequency.exponentialRampToValueAtTime(f * (.7 + r() * .9), t + i * .1 + .06); } }

  // ---- Ein Ereignis einer Spur spielen: e aus loop.js, t Zeit, d Länge eines Schritts ----
  play(L, e, t, d) {
    const l = L.l, v = e.v, S = styleOf(l, this.st), four = S === 'house' || S === 'techno', to = L.in, id = l.inst, len = (e.len || 1) * d, hard = this.st.hard, side = l.nth ? (l.nth % 2 ? -.3 : .3) : 0, held = this.lib.by.get(id)?.h; this.hit(t, 'lay', v, l.id);
    switch (l.role) {
      case 'kick': return this.kick(L, t, v);
      case 'snare': for (let k = 0; k < (e.sub || 1); k++) this.drum('snare', t + k * d / e.sub, (.66 + hard * .2) * v * (e.sub > 1 ? .6 + .3 * k / e.sub : 1), L, { pan: side }); return;
      case 'clap': if (id !== 'klatschen' || !this.extra(id, 'clap', t, 1.1 * v, l.snd % 40, { to, rate: L.rate })) this.drum('clap', t, .60 * v, L, { pan: side }); return;
      case 'hat': { const n = e.sub || 1; for (let k = 0; k < n; k++) this.drum('hat', t + k * d * (S === 'drill' ? 3 : 2) / n, (four ? .60 : .62) * v * (n > 1 ? .55 + .45 * k / n : 1), L, { rate: L.rate * (1 + (n > 1 ? k * .012 : 0)), pan: .18 + side * .8, k: n > 1 ? 0 : null }); return; }
      case 'open': return this.drum('open', t, .58 * v, L, { pan: -.12 }); case 'ride': return this.drum('ride', t, .5 * v, L, { pan: .25 }); case 'crash': return this.drum('crash', t, .62 * v, L, { pan: -.2 });
      case 'rim': return this.drum('rim', t, .52 * v, L, { pan: -.25, k: 0 }); case 'tom': if (id === 'taiko') { if (this.note(id, t, 43 - (e.k % 3) * 4, 1.6, 1.1 * v, { to })) return; } return this.drum('tom', t, .6 * v, L, { k: e.k, pan: .4 - e.k * .25, rate: L.rate * (id === 'lab' ? 1.12 - e.k * .09 : 1) });
      case 'shaker': if (id !== 'rasseln' || !this.extra(id, 'shaker', t, .26 * v, l.snd % 40 + e.k, { to, pan: .3 })) this.drum('shaker', t, .5 * v, L, { pan: .3 }); return;
      case 'perc': if (id === 'lab' || !this.extra(id, 'perc', t, .78 * v, l.snd % 40 + e.k, { to, pan: ((e.k * 37) % 11 / 11 - .5) * .9, rate: L.rate })) this.drum('perc', t, .5 * v, L, { k: e.k }); return;
      case 'bass': { const n = e.n[0]; this.hit(t, 'bass', .8 * v); if (id === '808') return this.sub(L, t, n, len, e.slide, v); if (id === 'acid') return this.acid(L, t, n + 12, Math.min(len, d * 1.6), v); if (id !== 'lab' && this.note(id, t, n, Math.max(.1, len * .95), 1.05 * v, { to, rel: .05 })) return; return four || S === 'rock' ? this.pluckBass(L, t, n, len, (S === 'techno' ? .66 : .9) * v, ((S === 'techno' ? 190 : 380) + hard * 700) * L.low.cut) : id === 'lab' ? this.pluckBass(L, t, n, len, .95 * v, (420 + hard * 900) * L.low.cut) : this.sub(L, t, n, len, e.slide, v); }
      case 'lead': case 'arp': { let w = v * (l.role === 'arp' ? .8 : 1); const n = e.n[0], long = l.feel.len > 0 ? 1.6 : 1; if (/^(overdrive|zerrgitarre|rueckkopplung)$/.test(id)) w *= .6; if (id !== 'lab' && this.note(id, t, n, held ? Math.max(.12, len * .96 * long) : l.feel.len < 0 ? len : Math.max(len, 1.5), .62 * w, { to, rel: held ? .14 : .3, pan: side })) return;
        const y = L.synth; this.bell(L, t, n + y.up - (n + y.up > 94 ? 12 : 0), w * 1.2, y); if (y.twin) this.bell(L, t, n, w * .35, { ratio: 1, index: .4, dur: y.dur, det: y.twin }); return; }
      case 'chords': { let ok = id !== 'lab'; e.n.forEach((n, k) => { if (ok) ok = this.note(id, t + (held || four ? 0 : k * .012), n, held ? Math.max(.16, len * .92) : Math.max(.35, len * 1.2), (held ? .34 : .5) * v, { to, rel: .12 }); }); if (!ok) this.chord(L, t, e.n, Math.max(.2, len * .9), v, ((S === 'techno' ? 900 : 1500) + hard * 1800) * L.stab.open, L.stab.wave); return; }
      case 'pad': { let ok = id !== 'lab'; const w = len >= d * 15 ? .24 : .40; for (const n of e.n) if (ok) ok = this.note(id, t, n, len, w * v, { to, a: held ? len * .2 : .003, rel: len * .3 }); if (!ok) this.pad(L, t, e.n, len, .10 * v, 1100); return; }
      case 'riff': return this.guitar(L, t, e.n.slice(0, e.mute ? 2 : 3), len * .96, .46 * v, !!e.mute);
      case 'shot': switch (id) {
        case 'herz': { const { o } = this.tone('sine', e.s ? 74 : 62, t, .2, .95 * v, { a: .008, to }); o.frequency.exponentialRampToValueAtTime(40, t + .16); return; } case 'uhr': { const q = this.lab.get('rim', l.snd, S); return this.shot(q, t, .34 * v, { to, rate: (e.s % 8 ? 1.5 : 1.8) * L.rate }); }
        case 'voegel': return this.chirp(t, v, L, e.k * 4 + e.s); case 'donner': return this.thunder(t, .9 * v, to); case 'wusch': return void this.noise(t, d * 16, 300, 7000, .34 * v, to);
        case 'gongs': return void this.extra(id, 'fx', t, .55 * v, l.snd % 40, { to, rate: L.rate }); default: return void this.extra(id, 'fx', t, (id === 'windspiel' ? .3 : .60) * v, l.snd % 40 + e.k, { to, rate: L.rate });
      }
    }
  }

  // Neuer Zustand: neue Spuren kommen auf der nächsten Eins dazu, entfernte gehen sofort
  set(st) {
    const now = this.ctx.currentTime, was = this.st, ease = (a, v, s = .15) => a.setTargetAtTime(v, now, s), song = `${st.seed}|${st.style}|${st.tone}`, moved = this.song !== song, empty = !this.tracks.size; this.st = st; this.song = song;
    const keep = new Set(st.layers.map(l => l.id)); for (const [id, L] of this.tracks) if (!keep.has(id)) this.off(id, L); for (const l of st.layers) { let L = this.tracks.get(l.id); if (L && L.l.role !== l.role) { this.off(l.id, L); L = null; } if (!L) this.tracks.set(l.id, this.track(l, st)); else if (L.l !== l || moved) this.tune(L, l, st); }
    ease(this.out.gain, st.vol); const wo = WORLDS[st.world] || WORLDS.regen, four = st.style === 'house' || st.style === 'techno'; this.ambient(st.layers.filter(l => l.role === 'amb' && !l.mute), st.playing);
    ease(this.verbOut.gain, .55 * wo.space.verb, .5); ease(this.echoOut.gain, .5 * wo.space.echo, .5); ease(this.bassIn.gain, .97 + st.hard * .8); ease(this.bassOut.gain, four ? .44 : .20); ease(this.musicLP.frequency, 700 * wo.space.lp * 2 ** (clamp(1.15 - st.dark * .9 + st.hard * .5) * 3.6)); ease(this.delay.delayTime, 60 / st.bpm * .75, .05);
    if (empty && this.tracks.size && !(was?.playing && this.timer)) { this.i = 0; this.gap = -9; this.wait = true; }
    if (st.playing && !this.timer) { this.next = Math.max(this.next, now + .06); this.timer = setInterval(() => this.tick(), 25); this.tick(); }
    if ((!st.playing || !this.tracks.size) && this.timer) { clearInterval(this.timer); this.timer = null; for (const L of this.tracks.values()) L.last?.g.gain.setTargetAtTime(0, now, .04); }
  }
  off(id, L, tail = 4) { const t = this.ctx.currentTime; this.tracks.delete(id); L.out.gain.cancelScheduledValues(t); L.out.gain.setTargetAtTime(0, t, .03); setTimeout(() => { for (const n of [L.in, L.sh, L.lp, L.hs, L.out, L.room, L.echo]) n.disconnect(); }, tail * 1000); }
  // Geräusche, die einfach durchlaufen
  ambient(l, on) {
    const now = this.ctx.currentTime, v = { ...quiet }, ease = (a, x) => a.setTargetAtTime(x, now, .5); for (const x of l) if (on) v[x.inst] = Math.min(2, (v[x.inst] || 0) + (x.vol ?? 1)); const f = l.find(x => x.inst === 'regen')?.feel || {};
    ease(this.weather.gain, .20 * v.regen); ease(this.rainF.frequency, f.dark > 0 ? 180 : f.dark < 0 ? 900 : 420); ease(this.wind.g.gain, .42 * v.wind); ease(this.sea.g.gain, .17 * v.meer); ease(this.swell.gain, .13 * v.meer); ease(this.night.g.gain, .11 * v.grillen); ease(this.crackle.g.gain, .6 * v.vinyl); ease(this.fire.g.gain, .55 * v.feuer);
  }
  duck(v) { this.talk.gain.setTargetAtTime(v, this.ctx.currentTime, v < 1 ? .06 : .25); }                  // 1 ist normal, kleiner ist leiser, solange jemand spricht
  // Eine Note oder einen Schlag sofort hören, während man malt
  tap(id, e) { const L = this.tracks.get(id); if (L?.ready && L.on !== undefined && e) { if (!L.on) L.out.gain.value = L.l.vol ?? 1; this.play({ ...L, l: { ...L.l, id: 0 } }, { ...e, sub: 1 }, this.ctx.currentTime + .01, 15 / this.st.bpm); } }
  // Drop auf Knopfdruck: einen Takt lang fallen Schlagzeug und Bass weg, dann kommt alles auf einmal zurück. Liefert die Sekunden bis dahin.
  drop() { const bar = Math.floor((this.i + 15) / 16); this.gap = bar; return Math.max(0, this.next + ((bar + 1) * 16 - this.i) * 15 / this.st.bpm - this.ctx.currentTime); }
  // Der Takt steht fest. Kommt das Gerät nicht nach, plant es weiter voraus und lässt verpasste Sechzehntel aus, statt den Beat zu verschieben.
  tick() {
    const now = this.ctx.currentTime, d = 15 / this.st.bpm; if (this.wait) { if (![...this.tracks.values()].some(L => L.ready || now > L.limit)) return; this.wait = false; this.next = now + .06; }   // der erste Sound wartet, bis seine Aufnahme da ist
    const late = now - this.next; this.margin = late > 0 ? Math.min(.9, Math.max(this.margin, late + .15)) : Math.max(.14, this.margin * .996); const ahead = typeof document !== 'undefined' && document.hidden ? 1.6 : this.margin;
    if (late > 6) this.next = now + .05;                          // war länger weg: einfach weitermachen
    while (this.next < now + ahead) { if (this.next > now - .09 || this.i % 16 === 0) this.step(this.i, Math.max(this.next, now + .004)); this.next += d; this.i++; }
  }
  step(i, t0) {
    const st = this.st, bar = Math.floor(i / 16), s = i % 16, d = 15 / st.bpm, gap = bar === this.gap; this.hit(t0, 'step', s + (bar % 4) * 16);
    if (!s) { for (const [id, L] of this.tracks) if (!L.on && (L.ready || t0 > L.limit)) { L.on = true; this.hit(t0, 'in', 1, id); } if (gap) { this.noise(t0, d * 16, 300, 7000, .3, this.talk); this.hit(t0, 'riser', d * 16); } if (bar === this.gap + 1) this.impact(t0); }
    for (const L of this.tracks.values()) { if (!L.on || L.l.mute || gap && (DRUMS.includes(L.l.role) || L.l.role === 'bass')) continue; const swing = (st.swing ?? GENRES[styleOf(L.l, st)]?.swing ?? 0) * (s % 2) * d; if (L.pat.hold) { if (s % 8 === 0) this.hit(t0, 'lay', .5, L.l.id); } else for (const e of L.pat.bars[bar % 4]) if (e.s === s) this.play(L, e, t0 + swing, d); }
  }
  // Kurz reinhören, für die Klangliste: genau so würde die Spur klingen, ein Takt lang
  async taste(l, st) {
    this.st ||= st; await this.lib.load().catch(() => {}); const L = this.track(l, st), my = this.tasting = {}; L.out.gain.value = 1; if (L.need) for (let i = 0; i < 60 && !L.ready; i++) await new Promise(r => setTimeout(r, 50)); if (my !== this.tasting) return this.off(0, L); const t = this.ctx.currentTime + .04, d = 15 / st.bpm;
    if (L.pat.hold) { this.ambient([l], true); setTimeout(() => my === this.tasting && this.ambient(this.st.layers.filter(x => x.role === 'amb' && !x.mute), this.st.playing), 2200); return this.off(0, L); } const bar = L.pat.bars.find(b => b.length) || []; for (const e of bar) this.play({ ...L, l: { ...l, id: 0 } }, e, t + (e.s - (bar[0].s > 7 ? bar[0].s : 0)) * d, d); setTimeout(() => this.off(0, L), 240 / st.bpm * 1000 + 1500);
  }
  poll(t) { const a = []; while (this.events.length && this.events[0].t <= t) a.push(this.events.shift()); return a; }
}

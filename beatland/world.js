// Zeichnet die Orte, Teil für Teil: Jeder Sound im Loop lässt genau einen wachsen. WebGL 2 ohne Bibliothek.
// Jeder Ort wird einmal als Höhenkarte mit Schatten berechnet, danach ist das Zeichnen billig genug für kleine Geräte.
import { hash, rng, clamp } from './genres.js';
import { WORLDS } from './worlds.js';
import { P, MX, MZ, path, GROUPS } from './shaders.js';
import { MESHES, PRIMS, CAP, rockMesh, norm, cross } from './meshes.js';
import { PLACES, MOMENT, Build, wordLight, slope } from './places.js';
import { N, WIDE, SHADERS, label, matter, adrift } from './atoms.js';
import { EXTRA, partsOf, partName, stuffOf } from './teile.js';

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ease = g => g * g * (3 - 2 * g), ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const RED = [1, .085, .055], GAP = 24, FULL = 620, STRIDE = 14, COLORS = ['hor', 'top', 'amb', 'sunC', 'low', 'flat', 'steep', 'high', 'water', 'tip'];
const PARTS = [1500, 1300, 420, 700, 1200, 60, 0, 110], NIL = { x: 0, y: 0, p: 0 }, LAMPS = [[1, .52, .20], [1, .84, .62], RED];
const SLOTS = ['back', 'reihen', 'still', 'gem', 'leben', 'lichter', 'huelle', 'ding1', 'ding2'], OUT = [0, 1, 2, 3, 4, 5], RIDE = [6, 7, 8];   // was einzeln wachsen und im Takt aufleuchten kann
// Lage eines Dings an der Kamera: Drehung um y, dann x, dann z, dann Verschiebung
const pose4 = (x, y, z, yaw, pitch, roll) => { const [a, b, c, d, e, f] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)]; return new Float32Array([a * e + b * d * f, c * f, -b * e + a * d * f, 0, -a * f + b * d * e, c * e, b * f + a * d * e, 0, b * c, -d, a * c, 0, x, y, z, 1]); };
const apply = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];

export class World {
  constructor(canvas, { fixed = 0, calm = false } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('webgl2');
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.canvas = canvas; this.fixed = fixed; this.calm = calm; this.scale = fixed || Math.min(devicePixelRatio || 1, 1.5); this.prog = {};
    gl.getExtension('KHR_parallel_shader_compile'); for (const [k, [v, f]] of Object.entries({ ...SHADERS, ...P })) this.prog[k] = this.start(v, f, k);   // alle anstoßen, erst beim ersten Gebrauch darauf warten
    Object.assign(this, { t: 0, z: 0, z0: 0, set0: [0, 0], front: 0, parts: new Map(), lvl: {}, earth: NIL, sky: 0, base: 0, busy: 1, lift: [9, 1], under: 0, key: '', goal: null, gen: null, live: false, free: 0, freeTo: 1, textY: -3.0, beat: [0, 0, 0, 0], swell: 0, scan: [0, 0], flash: 0, flashAt: [], gain: 1, rain: 0, hush: -1, textMin: 0, textLow: 0, light: 1, lightTo: 1,
      speed: .8, speedTo: .8, hard: .3, camY: 1.8, cam: [0, 1.8, 0], words: [], slots: new Map(), rows: new Map(), text: { on: 0, to: 0, s: '' }, ms: [], id: 'regen', world: WORLDS.regen, place: {}, still: null, back: null, ride: null, movers: [], gems: new Map(), moment: null, nextMoment: 1e9, t0: 0, seed: [3.1, 7.7], maps: [this.map(), this.map()] });
    this.geometry(); this.noise(); this.initText(); this.vao0 = gl.createVertexArray();
    this.atoms(); this.heights = new Float32Array(256 * 512 * 4);
  }
  start(vs, fs, name) { const gl = this.gl, p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return { p, sh, name, u: null }; }
  program(name) {
    const gl = this.gl, q = this.prog[name]; if (q.u) return q; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(name + ': ' + q.sh.map(h => gl.getShaderInfoLog(h)).join('') + gl.getProgramInfoLog(q.p));
    q.u = {}; for (let i = 0; i < gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(q.p, i).name.replace('[0]', ''); q.u[n] = gl.getUniformLocation(q.p, n); } return q;
  }
  buffer(data, type = this.gl.ARRAY_BUFFER, use = this.gl.STATIC_DRAW) { const b = this.gl.createBuffer(); this.gl.bindBuffer(type, b); this.gl.bufferData(type, data, use); return b; }

  // ---- Höhenkarte: erst Gelände, dann Normalen und Schatten, in Streifen über mehrere Bilder verteilt ----
  map(w = 1024, h = 2048, mip = true) {
    const gl = this.gl, m = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.texStorage2D(gl.TEXTURE_2D, mip ? 8 : 1, gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.tex, 0); return m;
  }
  startBake(world, seed) { this.raw ||= this.map(1024, 2048, false); this.baking = { world, seed, i: 0 }; }
  bakeStep(n = 1) {
    const gl = this.gl, S = 16, b = this.baking, wo = b.world, back = this.maps[1]; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao0 || null); gl.enable(gl.SCISSOR_TEST);
    for (; n > 0 && b.i < S * 2; n--, b.i++) { const one = b.i < S, t = one ? this.raw : back, { p, u } = this.program(one ? 'bake' : 'light'); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.scissor(0, (b.i % S) * t.h / S, t.w, t.h / S);
      if (one) { gl.uniform1i(u.uKind, wo.kind); gl.uniform1i(u.uSurf, wo.surface); gl.uniform2fv(u.uSeed, b.seed); gl.uniform2fv(u.uRoad, wo.road); gl.uniform1f(u.uWide, wo.wide); } else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.raw.tex); gl.uniform1i(u.uA, 0); gl.uniform3fv(u.uSun, this.sunDir(wo)); } gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.SCISSOR_TEST);
    if (b.i >= S * 2) { gl.bindTexture(gl.TEXTURE_2D, back.tex); gl.generateMipmap(gl.TEXTURE_2D); const f = this.small ||= this.map(256, 512, false); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, back.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f.fb); gl.blitFramebuffer(0, 0, back.w, back.h, 0, 0, 256, 512, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); const a = new Float32Array(256 * 512 * 4); gl.readPixels(0, 0, 256, 512, gl.RGBA, gl.FLOAT, a); this.nextHeights = a; this.baking = null; }
  }
  sunDir(w) { const [a, e] = w.sun; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  heightAt(x, z) { const u = (x / MX + .5) * 256 - .5, v = z / MZ * 512 - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = (a, b) => this.heights[((((j + b) % 512) + 512) % 512 * 256 + clamp(i + a, 0, 255)) * 4]; return (q(0, 0) * (1 - f) + q(1, 0) * f) * (1 - g) + (q(0, 1) * (1 - f) + q(1, 1) * f) * g; }
  grown(z) { return ease(clamp((this.front - (z - this.z)) / 70)); }
  rise(h, z) { const [q, k] = this.lift; h *= this.grown(z); return h > q ? q + (h - q) * k : h; }   // so hoch ist eine Stelle gerade

  geometry() {
    const gl = this.gl, v = [], ix = [], grid = (C, z0, z1, dz, half, pow) => { const o = v.length / 3, R = Math.round((z1 - z0) / dz); for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1; v.push(Math.sign(u) * Math.abs(u) ** pow * half, z0 + j * dz, dz); }
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = o + j * (C + 1) + i, b = a + C + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
    grid(190, -4, 100, .8, 150, 1.55); grid(190, 92, 640, 3.2, 480, 1.25);
    this.landVAO = gl.createVertexArray(); gl.bindVertexArray(this.landVAO); this.buffer(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); this.buffer(new Uint32Array(ix), gl.ELEMENT_ARRAY_BUFFER); this.landN = ix.length;
    // Baukasten: je Form ein Puffer, darin nacheinander Umgebung, Umgebung weich, Mitfahrendes, Mitfahrendes weich
    this.kit = PRIMS.map(k => { const m = MESHES[k], cap = CAP[k] || 160, vao = gl.createVertexArray(); gl.bindVertexArray(vao); this.buffer(new Float32Array(m)); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      const data = new Float32Array(cap * STRIDE), buf = this.buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const l of [2, 3, 4, 5]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } return { vao, data, buf, cap, verts: m.length / 6, n: 0, from: new Int32Array(2 * SLOTS.length * GROUPS.length + 1) }; });
    { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); this.buffer(new Float32Array(rockMesh)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); const cap = 420, data = new Float32Array(cap * 10), buf = this.buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const [l, n, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); } this.stones = { vao, data, buf, cap, n: 0, from: [], verts: rockMesh.length / 3 }; }
    this.glowVAO = gl.createVertexArray(); gl.bindVertexArray(this.glowVAO); this.glowCap = 520; this.glowData = new Float32Array(this.glowCap * 8); this.glowBuf = this.buffer(this.glowData.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
  }
  noise() {
    const gl = this.gl, S = 512, a = new Uint8Array(S * S * 4), r = rng(11);
    for (let c = 0; c < 4; c++) { const o = [16, 32, 64, 128].map(n => ({ n, g: Float32Array.from({ length: n * n }, r) }));   // kachelbar, vier Oktaven je Kanal
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0, w = .5333; for (const { n, g } of o) { const fx = x / S * n, fy = y / S * n, i = fx | 0, j = fy | 0; let u = fx - i, t = fy - j; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const q = (p, l) => g[(l % n) * n + p % n]; v += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - t) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * t); w *= .5; } a[(y * S + x) * 4 + c] = clamp((v - .5) * 1.5 + .5) * 255; } }
    this.noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) for (const t of [this.noiseTex, ...this.maps.map(m => m.tex)]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
  }
  initText() { this.tc = document.createElement('canvas'); this.tc.width = 2048; this.tc.height = 256; this.tx = this.tc.getContext('2d'); this.textTex = this.gl.createTexture(); this.drawText(' '); }
  drawText(s) {
    const gl = this.gl, x = this.tx; x.clearRect(0, 0, 2048, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '26px'; let px = 150; const font = () => { x.font = `300 ${px}px Saira, "Arial Narrow", sans-serif`; }; font(); const parts = s.split(/([₀-₉]+)/).filter(Boolean).map(q => /[₀-₉]/.test(q) ? [[...q].map(c => c.charCodeAt(0) - 0x2080).join(''), .58, .20] : [q, 1, 0]), wide = (q, k) => { const f = px; px *= k; font(); const w = x.measureText(q).width; px = f; font(); return w; }, total = () => parts.reduce((a, [q, k]) => a + wide(q, k), 0); let w = total(); if (w > 1880) { px *= 1880 / w; font(); }
    { let X = 1037 - total() / 2; x.textAlign = 'left'; for (const [q, k, d] of parts) { const L = wide(q, k), f = px; px *= k; font(); x.fillText(q, X, 138 + f * d); px = f; X += L; } font(); x.textAlign = 'center'; } this.textW = Math.min(1880, w) + 120; gl.bindTexture(gl.TEXTURE_2D, this.textTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.tc); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  target(w, h, ms) {
    const gl = this.gl, f = gl.RGBA16F, t = { w, h, tex: gl.createTexture(), fb: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); if (ms === undefined) return t;
    const rb = (fmt, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
    if (ms) { t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); t.rc = rb(f, gl.COLOR_ATTACHMENT0); } t.rd = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); return t;
  }
  release(t) { const gl = this.gl; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); if (t.ms) gl.deleteFramebuffer(t.ms); if (t.rc) gl.deleteRenderbuffer(t.rc); if (t.rd) gl.deleteRenderbuffer(t.rd); }
  resize() {
    const gl = this.gl, [w, h] = this.shot || [this.canvas.clientWidth, this.canvas.clientHeight].map(v => Math.max(2, Math.round(v * this.scale)));   // shot: feste Bildgröße während einer Aufnahme
    if (this.main && this.main.w === w && this.main.h === h) return;
    this.canvas.width = w; this.canvas.height = h; for (const t of [this.main, this.ref, ...(this.mips || [])]) if (t) this.release(t); const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), ms = s && s.length && !this.lean ? Math.min(4, s[0]) : 0;
    this.main = this.target(w, h, ms); this.ref = this.target(Math.max(2, w >> 1), Math.max(2, h >> 1), 0); this.mips = []; for (let i = 1; i <= 5; i++) { const a = w >> i, b = h >> i; if (Math.min(a, b) < 4) break; this.mips.push(this.target(a, b)); }
  }

  // ---- Atome: je Atom vier Bildpunkte (Start, Platz im Kristall, Ziel im Bild, Farbe) ----
  atoms() {
    const gl = this.gl, H = N * 4 / WIDE; this.atomData = new Float32Array(WIDE * H * 4); this.atomTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atomTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, WIDE, H); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.bondVAO = gl.createVertexArray(); gl.bindVertexArray(this.bondVAO); this.bondBuf = this.buffer(12 * 24000, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1); gl.bindVertexArray(null); this.bondN = 0;
    this.stuff = matter('wasser', N); this.fillAtoms(0, adrift); this.fillAtoms(1, this.stuff.pos); this.fillAtoms(3, this.stuff.col); this.sendAtoms(); this.late = 0;
  }
  fillAtoms(k, a) { const d = this.atomData; for (let i = 0, n = Math.min(N, a.length / 4); i < n; i++) for (let c = 0; c < 4; c++) d[(i * 4 + k) * 4 + c] = a[i * 4 + c]; }
  sendAtoms() { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.atomTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, N * 4 / WIDE, gl.RGBA, gl.FLOAT, this.atomData); }
  // Wohin jedes Atom gehört: Was einen Teil ausmacht, zieht die Atome an. Nachbarn im Kristall bleiben Nachbarn, so werden aus Verbindungen Strecken.
  targets(ids, z0, x0) {
    const s = this.stuff, T = new Float32Array(N * 4), wo = this.world, r = rng(hash(this.at + ids)), room = !!wo.room, wet = wo.surface !== 4 && !wo.road[1], floor = wo.floor || 0, fwd = this.look0 || [0, 0, 1], H = (x, z) => Math.max(this.heightAt(x, z), wet ? .02 : room ? floor : -99);
    const net = (a, d0, d1) => { const lx = s.pos[a] / s.R, ly = s.pos[a + 1] / s.R, lz = s.pos[a + 2] / s.R, d = d0 * Math.exp((lz + 1) / 2 * Math.log(d1 / d0)) * (1 + ly * .09), g = d < 16 ? 2 : d < 60 ? 4 : 16, x = Math.round((x0 + Math.tan(lx * 1.02 + ly * .03) * d + fwd[0] * d) / g) * g, z = Math.round((z0 + d) / g) * g; return [x, z, d]; };
    const free = (a, near, far, lo, hi) => { const d = near + r() * (far - near), u = (r() * 2 - 1) * .8; T.set([x0 + (u + fwd[0]) * d, lo + r() * (hi - lo) + (room ? floor : 0), z0 + d, 3], a); };
    const make = id => {
      const c = partsOf(this.at).find(p => p.id === id)?.c || [], things = []; const take = (b, slot, dx = 0, dy = 0, dz = 0) => { if (b) for (const p of b.parts) if (!p.soft && p.f[6] !== 2 && (!slot || p.s === slot)) { const f = p.f, z = f[2] + dz; if (z - z0 < 1.2 && !slot || z - z0 > 260) continue; const y = f[1] < -50 ? Math.max(this.heightAt(f[0], z), wet ? -.4 : -9) + f[1] + 99 : f[1], big = f[3] * f[4] + f[5] * f[4] + f[3] * f[5]; things.push([f[0] + dx, y + dy, z, f[3], f[4], f[5], f[6] >= 50 ? 0 : f[9], f[6] >= 50, Math.min(9, Math.sqrt(big)) / (6 + Math.hypot(f[0] + dx - x0, z - z0))]); } };
      for (const k of c) if (k === 'reihen') for (const o of this.rows.values()) take(o); else if (k === 'gem') for (const o of this.gems.values()) take(o.b); else if (k === 'still') take(this.still); else if (k === 'back') take(this.back, null, path(z0) * .5, 0, z0); else if (['huelle', 'ding1', 'ding2'].includes(k) || k === 'lichter' && room) take(this.ride, k, x0, floor, z0); else if (k === 'lichter') for (const o of this.slots.values()) take(o.b);
      let sum = 0; for (const t of things) t[8] = sum += t[8];
      const thing = a => { const q = r() * sum; let lo = 0, hi = things.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (things[m][8] < q) lo = m + 1; else hi = m; } const [x, y, z, w, h, d, yaw, flat] = things[lo]; let X = (r() - .5) * w, Y = r() * h, Z = flat ? 0 : (r() - .5) * d; if (!flat) { const f = Math.floor(r() * 4); if (f < 2) X = (f ? .5 : -.5) * w; else if (f === 2) Z = -.5 * d; else Y = h; } else X *= 1 - Y / h * .8; T.set([x + X * Math.cos(yaw) + Z * Math.sin(yaw), y + Y, z - X * Math.sin(yaw) + Z * Math.cos(yaw), 2], a); };
      const land = (d0, d1) => a => { const [x, z] = net(a, d0, d1); T.set([x, H(x, z) + .03, z, 1], a); }, dome = a => { const h = (r() * 2 - 1) * 1.0, e = .06 + r() ** 1.6 * .8, d = 170; T.set([x0 + (Math.sin(h) * Math.cos(e) + fwd[0]) * d, Math.sin(e) * d, z0 + Math.cos(h) * Math.cos(e) * d, 3], a); };
      const pool = a => { const [x, z] = net(a, 2.5, 160); T.set([x, Math.max(.02, this.heightAt(x, z)) + .02, z, 1], a); }, lawn = a => { const [x, z, d] = net(a, 1.6, 48); T.set([x + (r() - .5) * 1.6, H(x, z) + r() * .5, z + (r() - .5) * 1.6, 2], a); };
      if (things.length) return room || id !== 'boden' ? thing : a => r() < .85 ? thing(a) : free(a, 6, 40, 0, 8); if (id === 'boden') return land(1.6, 90); if (id === 'fern' || id === 'sicht') return land(room ? 6 : 34, 330); if (id === 'wasser') return pool; if (id === 'himmel') return dome; if (id === 'gras') return lawn; return a => free(a, room ? 6 : 5, 46, .5, room ? 6 : 13);
    };
    const f = ids.map(make); for (let i = 0; i < s.n; i++) f[Math.floor(i * .6180339 % 1 * f.length)](i * 4); return T;
  }

  // ---- Was die App ruft ----
  say(s, hold = 0) { if (s && s !== this.text.s) { this.text.s = s; this.drawText(s); this.text.on = Math.min(this.text.on, .2); } this.text.to = s ? 1 : 0; this.text.until = hold ? this.t + hold : 0; }
  word(w) {                                                      // ein Wort: ein paar Atome kommen dazu, und wo es Lichter gibt, geht irgendwo ein kleines an
    this.words.push({ h: hash(w.toLowerCase()), len: w.length }); if (this.words.length > 20) this.words.shift(); this.freeTo = this.live ? Math.min(22, this.freeTo + 3) : Math.min(150, this.freeTo + 7 + w.length); this.heard = this.t;
    if (!this.live || this.world.room || !this.lvl.lichter?.y) return; const first = Math.ceil((this.z + 20) / GAP); let k = first; while (this.slots.has(k) && k < first + 9) k++; this.slots.set(k, this.thing(k, this.words.at(-1)));
  }
  ripple(v) { this.beat[0] = Math.max(this.beat[0], v * .6); }
  // Ein Sound hat gespielt: Sein Teil der Welt leuchtet kurz auf
  pulse(part, v) { const p = this.parts.get(part); if (p) p.pulse = Math.max(p.pulse, v); }
  // Der ganze Loop: welcher Ort und welche Teile davon. Den Rest macht flow().
  set(st) {
    this.hard = st.hard; this.speedTo = st.playing ? 1 + st.hard * .8 : .3; this.lightTo = 1.24 - st.dark * .62; const want = st.layers.map(l => ({ id: l.part, stuff: stuffOf(l), mute: l.mute, name: partName(st.world, l.part) }));
    this.goal = { id: st.world, want, key: want.length ? `${st.world}|${st.seed}` : '' };
  }
  // Vor dem Drop fallen alle Flächen weg, es bleibt das Drahtgitter
  brace(secs) { this.hush = this.t + secs; }

  // ---- Wachsen und Vergehen ----
  // Jeder Teil hat seinen eigenen Stand u von 0 bis 1. Neue Teile entstehen aus Atomen, entfernte lösen sich einfach auf. Beim Ortswechsel geht erst alles, dann kommt alles neu.
  flow(dt) {
    const q = this.goal, P = this.parts, g = this.gen; if (this.baking) this.bakeStep(dt > .12 ? 5 : 2); if (!q) return; const here = q.key && q.key === this.key, want = new Map(here ? q.want.map(w => [w.id, w]) : []), E = 1 - Math.exp(-dt / .14);
    for (const [id, p] of P) { const w = want.get(id); if (w) p.mute = w.mute; p.u = clamp(p.u + (w ? dt / 2.4 : -dt / (q.key && !here ? .9 : 1.5))); p.ghost += (((p.mute || this.t < this.hush && id !== 'himmel') ? 1 : 0) - p.ghost) * E; p.pulse *= Math.exp(-dt / .20); if (!w && p.u <= 0) P.delete(id); }
    if (!q.key) { this.gen = null; if (!P.size && this.key) { this.key = ''; this.live = false; this.free = 0; this.freeTo = 1; this.scatter(); } return; }
    if (!here) { if (!g || g.key !== q.key) { const seed = hash(q.key), to = { id: q.id, wo: WORLDS[q.id], seed: [seed % 997 / 7, seed % 983 / 11] }; this.startBake(to.wo, to.seed); this.begin(q.want, q.key, to); } }
    else if (!g) { const l = q.want.filter(w => !P.has(w.id)); if (l.length) this.begin(l, q.key, null); } else if (g.key !== this.key) this.gen = null; else if (q.want.some(w => !P.has(w.id) && !g.want.some(x => x.id === w.id))) g.rate = 2;
    this.grow(dt, want);
  }
  begin(want, key, to) {
    const first = !this.key, n = want.length; this.stuff = matter(want[0].stuff, first ? N : 1500); this.gen = { want, key, to, first, T: Math.min(10, (first ? 7.4 : to ? 6 : 4.4) + .45 * (n - 1)), t: 0, u: 0, rate: 1, done: 0, told: 0, aim: !to }; if (to) this.live = false;
    this.scatter(false); const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.bondBuf); this.bondN = Math.min(24000, this.stuff.bonds.length / 3); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.stuff.bonds, 0, this.bondN * 3);
  }
  scatter(empty = true) { const d = this.atomData; this.fillAtoms(0, adrift); this.fillAtoms(1, this.stuff.pos); this.fillAtoms(3, this.stuff.col); for (let i = 0; i < N; i++) d[(i * 4 + 2) * 4 + 3] = 0; this.sendAtoms(); if (empty) this.atomU = null; }
  hurry(secs) { const g = this.gen; if (g) g.rate = Math.max(1, (g.T - g.t) / Math.max(.35, secs)); }
  // Atome sammeln sich, werden Kristall, der Kristall löst sich auf. Sobald sie fliegen, wächst dort der neue Teil.
  grow(dt, want) {
    const g = this.gen; if (!g) return; let t = g.t + dt * g.rate; if (g.to && t / g.T > .34) t = .34 * g.T;                      // nie schneller, als die Karte fertig wird
    g.t = Math.min(g.T, t); const u = g.u = g.t / g.T, G = this.atomU ||= [0, 0, 1, 0], big = .62, small = (g.first ? 1.15 : this.world.room ? .36 : .80) / this.stuff.R; if (g.to && u >= .30 && !this.baking && !this.parts.size) this.arriveAt(g);
    const zoom = g.first ? step(.13, .50, u) : 1; G[0] = clamp(u / (g.first ? .15 : .26)); G[2] = big * (small / big) ** zoom; G[1] = Math.min(this.stuff.R + 1, 1.08 / G[2]); if (!g.first) { G[1] = 99; G[2] = small * (1.25 - .25 * step(.1, .5, u)); } G[3] = clamp((u - .44) / .30);
    if (u > .10 && !g.told) { g.told = 1; this.say(label(g.want[0].stuff)); } if (u > .56 && g.told === 1) { g.told = 2; this.text.to = 0; }
    if (!g.to) while (g.done < g.want.length && u > .46 + .34 * g.done / g.want.length) { const w = g.want[g.done++]; if (want.has(w.id)) this.sprout(w); }
    if (g.t >= g.T) { this.gen = null; this.free = 0; this.freeTo = 0; const all = g.first || g.moved; this.live = true; this.textY = .95; this.say((all ? this.world.name : g.want.length > 1 ? '' : g.want[0].name).toUpperCase(), all ? 3.2 : 2.2); this.scatter(); }
  }
  // Ab jetzt wächst dieser Teil
  sprout(w) {
    const t = this.t; this.parts.set(w.id, { u: 0, ghost: 0, pulse: 0, mute: w.mute }); if (w.id === 'leben') { this.t0 = t; this.moment = null; this.nextMoment = t + 1; }
    if (w.id === 'lichter') for (const [k, o] of this.slots) { o.grow = 0; o.wait = t + .3 + ((k * 7) % 9) * .22; }
  }
  // Was einzelne Teile brauchen, bevor die Atome wissen können, wohin
  prepare(ids) {
    const pl = this.place; if (ids.includes('gem') && pl.gem) { this.gem0 = this.z; this.gems.clear(); this.fillGems(); } if (!ids.includes('lichter') || this.world.room) return; this.slots.clear();
    const f = Math.ceil((this.z + 20) / GAP), W = this.words.length ? this.words : [3, 5, 7, 4].map((len, i) => ({ h: hash(this.key + i), len })); for (let k = f; k < f + 9; k++) this.slots.set(k, this.thing(k, W[(k - f) % W.length]));
  }
  arriveAt(g) {                                                  // im Dunkeln wird der Ort getauscht
    this.maps.reverse(); this.heights = this.nextHeights; ({ id: this.at, wo: this.world, seed: this.seed } = g.to); this.id = this.at; const wo = this.world; this.place = PLACES[this.at]; this.z = wo.cam.still ? 40 : this.z % MZ; this.front = 24; this.key = g.key; g.moved = !g.first; g.to = null; g.aim = true; this.camJump = true; this.arrive();
  }
  // Wie weit ist welches Stück? x: Linien, y: Flächen, p: Puls. Boden und Ferne teilen sich das Gelände.
  measure() {
    const L = this.lvl = {}, P = this.parts; this.base = 0; for (const [id, s] of P) { this.base = Math.max(this.base, clamp(s.u * 2)); const v = { x: clamp(s.u / .55), y: clamp((s.u - .28) / .72) * (s.ghost < .01 ? 1 : s.ghost > .99 ? 0 : 1 - s.ghost), p: s.pulse * (this.calm ? .3 : 1), u: s.u }; if (id.startsWith(EXTRA) || id === 'wetter') L[id] = v; for (const c of partsOf(this.at).find(p => p.id === id)?.c || []) L[c] = v; }
    const b = L.land, f = L.fern || NIL, e = x => x * x * (3 - 2 * x); this.earth = b ? { x: .58 * b.x + .42 * f.x, y: .5 * b.y + .5 * f.y, p: b.p * .22 + f.p * .12 } : NIL; this.front = this.world.room ? (b ? 260 : 24) : b ? 24 * (130 / 24) ** e(b.u) * (FULL / 130) ** e(f.u || 0) : 24; this.sky = L.himmel ? L.himmel.y : 0;
    this.lift = [Math.max(0, this.under) + 1.2, this.world.room ? 1 : .07 + .93 * e(f.u || 0)]; this.busy += ((b && b.u >= 1 && !f.u ? 0 : 1) - this.busy) * .05;
  }
  hit(k, v) { if (k === 'kick') this.beat[0] = 1; if (k === 'bass') this.beat[3] = v; if (k === 'mel' && !this.live) this.beat[0] = Math.max(this.beat[0], v * .7); if (k === 'donner') this.lightning(v);
    if (k === 'impact') { this.hush = -1; this.gain = this.calm ? 1 : 1.10; if (this.live && !this.world.room) this.scan = [6, .9]; } }
  lightning(v = 1) { if (this.calm || !this.live || this.t - (this.lastFlash ?? -9) < 3) return false; this.lastFlash = this.t; this.flashAt = [[this.t, v * .6], [this.t + .5, v]]; return true; }

  build(seed, side = 1) { const b = new Build(this, rng(hash(`${this.seed[0]}|${this.world.kind}|${seed}`))); b.wide = this.world.wide; b.side = side; b.cloud = this.world.surface === 5; b.street = this.world.kind === 14; return b; }
  thing(k, w) { const r = rng(hash(w.h + ':' + (k % 5))), pl = this.place, side = pl.side || (r() < .5 ? -1 : 1), z = k * GAP + r() * 9, b = this.build(w.h + 'w' + k, side); wordLight(b, w, z, side, pl.word || 'mast', this.world.lamp, pl.wordX); return { b, z, grow: 0 }; }
  arrive() {                                                     // Alles aufstellen, was nur einmal da ist
    const pl = this.place, z = this.z, cx = path(z); this.set0 = [cx, z]; this.z0 = z; this.t0 = this.t; this.gem0 = z; this.slots.clear(); this.rows.clear(); this.moment = null; this.star = null; this.nextMoment = 1e9;
    this.still = null; if (pl.set) { const b = this.build('set'); pl.set(b, z, cx); this.still = b; } this.back = null; if (pl.back) { this.back = this.build('back'); pl.back(this.back); }
    this.ride = null; if (pl.ride) { this.ride = this.build('ride'); pl.ride(this.ride); } this.movers = (pl.traffic || []).map((m, i) => { const b = this.build('m' + i); m.make(b); return { b, pose: m.pose }; }); this.gems = new Map();
  }
  gemAt(i) {                                                     // das eine besondere Ding: bald nach der Ankunft und dann selten wieder
    const pl = this.place, z = this.gem0 + 34 + i * (pl.one ? 420 : 190) * Math.max(1, this.world.cam.v / 3), side = pl.side || (['strand', 'lagune'].includes(this.id) ? 1 : (hash(this.seed[0] + 'g' + i) & 1 ? 1 : -1)), b = this.build('gem' + i, side), x = path(z) + side * pl.gx;
    if (b.cloud) { b.at(path(z) + side * 7, z, 1.5, -side * .5); b.ball(0, -5.7, .3, [8.5, 5.8, 6.4], this.world.high, 0).ball(-2.4, -5.6, 1.6, [6, 5.0, 5], this.world.high, 0).ball(2.6, -5.8, 1.2, [5, 5.2, 4.4], this.world.high, 0); for (let i = 0; i < 11; i++) { const a = i * .571, q = 1.5 + b.r() * 2.2; b.rock(b.o.x + Math.cos(a) * 3.7, b.o.z + Math.sin(a) * 3.0, q, q * .8); b.rocks.at(-1)[1] = -1.1 - b.r() * .5; } } else b.at(x, z, null, -side * .42); pl.gem(b); return { b, z };
  }

  frame(dt) {
    const real = Math.min(dt, 2); dt = Math.min(dt, .1); this.t += dt; const t = this.t, E = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s)); let wo = this.world;
    this.beat = this.beat.map((v, i) => v * Math.exp(-dt / [.30, .2, .1, .7][i])); this.swell = E(this.swell, this.beat[3], .25); this.gain = E(this.gain, 1, .9); this.scan[0] += dt * 60; this.scan[1] *= Math.exp(-dt / 1.6);
    this.flash = 0; for (const [a, v] of this.flashAt) if (t > a) this.flash += v * Math.exp(-(t - a) / .28) * (1 - Math.exp(-(t - a) / .04));
    this.speed = E(this.speed, this.calm ? .35 : this.speedTo, 2); if (this.live) this.roll = E(this.roll ?? 0, 1, 1.4); else this.roll = E(this.roll ?? 0, 0, .5); this.z += this.speed * wo.cam.v * this.roll * dt; this.rain = E(this.rain, this.lvl.wetter ? this.lvl.wetter.y * .65 : 0, 1.2); this.light = E(this.light, this.lightTo, 2); 
    if (this.live && !this.gen && t - (this.heard ?? 0) > 5) this.freeTo = 0;
    this.free = E(this.free, this.freeTo, .5); this.textY = E(this.textY, this.live ? .95 : -3.0, .6); this.textLow = E(this.textLow, this.textMin, .4); this.flow(real); wo = this.world; this.measure();
    const lastK = Math.floor((this.z + 230) / GAP); if (this.live && !wo.room && this.lvl.lichter && this.words.length && !this.slots.has(lastK)) this.slots.set(lastK, this.thing(lastK, this.words[lastK % this.words.length]));
    for (const [k, o] of this.slots) { if (o.z < this.z - 6) this.slots.delete(k); else o.grow = t > (o.wait || 0) ? Math.min(1, o.grow + dt * .8) : 0; }
    if (this.moment && t - this.moment.t0 > this.moment.dur) { this.moment = null; this.star = null; this.nextMoment = t + 7 + Math.random() * 16; }
    if (!this.moment && t > this.nextMoment && this.lvl.leben?.y && this.place.moments?.length) this.startMoment(this.place.moments[Math.floor(Math.random() * this.place.moments.length)]);
    const T = this.text; if (T.until && t > T.until) T.to = 0; T.on = E(T.on, T.to, T.to ? .45 : .8);
    const c = wo.cam, x = path(this.z) * (wo.road[1] || c.still ? 1 : .92) + c.x, dry = wo.surface === 4 || c.still, under = wo.room ? wo.floor : wo.road[1] && wo.surface === 1 ? 0 : wo.surface === 5 && !c.still ? 0 : Math.max(this.heightAt(x, this.z + 1.5), this.heightAt(x, this.z + 4), dry ? -9 : 0);
    this.camY = this.camJump ? under + c.y : E(this.camY, under + c.y, 1.2); this.camJump = false; this.camX = x; this.under = under; this.resize(); this.drawn = !(this.lean && performance.now() < this.hold); if (this.drawn) this.draw();
    this.pace(real * 1000);
  }
  // Kleines Bild für die Liste, direkt nach dem Zeichnen, sonst ist die Leinwand schon wieder leer
  picture(w = 208, h = 124) { const c = document.createElement('canvas'), W = this.canvas.width, H = this.canvas.height, k = Math.min(W / w, H / h); c.width = w; c.height = h; c.getContext('2d').drawImage(this.canvas, (W - w * k) / 2, (H - h * k) * .46, w * k, h * k, 0, 0, w, h); return c.toDataURL('image/jpeg', .62); }
  typing() { this.hold = performance.now() + 450; }              // auf langsamen Geräten hat Tippen Vorrang vor dem Zeichnen
  // Auflösung ans Gerät anpassen. Je langsamer, desto schneller und weiter runter: Tippen und Reden müssen immer flüssig bleiben.
  pace(ms) {
    if (this.fixed || this.shot || ms >= 2000) return; const a = this.ms; a.push(ms); this.sum = (this.sum || 0) + ms; if (a.length < 5 || a.length < 50 && this.sum < 1200) return;
    const s = a.sort((x, y) => x - y)[a.length >> 1], was = this.was; this.ms = []; this.sum = 0; if (s <= 25 || this.enough) return;
    if (was && s < 45 && s > was.s * .93) { this.scale = was.scale; this.enough = true; return; }      // kleiner hilft nicht: Dann drosselt das Gerät selbst (Stromsparen), also wieder scharf
    const [low, f] = s > 120 ? [.25, .5] : s > 60 ? [.35, .68] : [.5, .82]; if (s > 60 && !this.lean) { this.lean = true; this.main.w = 0; } if (this.scale <= low) return; this.was = { s, scale: this.scale }; this.scale = Math.max(low, this.scale * f);
  }
  startMoment(name) { const b = this.build('mo' + this.t); b.at(0, 0, 0); this.z0m = this.z; const keep = this.z0; this.z0 = this.z; const m = MOMENT[name](b, this); this.moment = { ...m, b, t0: this.t, ref: this.z }; this.z0 = keep; return m; }

  // ---- Alles, was in diesem Bild zu sehen ist, in die Puffer schreiben ----
  fillRows() {
    const pl = this.place, Z = this.z, wo = this.world; if (!pl.S) return; const far = clamp(1.7 / (wo.fogK + wo.mist[0] * .4 + .0005), 90, 300), a = Math.floor((Z - 14) / pl.S), e = Math.floor((Z + far) / pl.S); for (const k of this.rows.keys()) if (k < a) this.rows.delete(k);
    for (let k = a; k <= e; k++) if (!this.rows.has(k)) { const z = k * pl.S, b = this.build(k); b.at(path(z), z); pl.row(b, k, z, path(z)); this.rows.set(k, b); }
  }
  fillGems() { const pl = this.place, Z = this.z, step = (pl.one ? 420 : 190) * Math.max(1, this.world.cam.v / 3), n = Math.max(0, Math.ceil((Z - 12 - this.gem0 - 34) / step)); for (const k of this.gems.keys()) if (k < n) this.gems.delete(k); for (let i = n; i <= n + 1; i++) { if (this.gem0 + 34 + i * step - Z > 260) break; if (!this.gems.has(i)) this.gems.set(i, this.gemAt(i)); } }
  collect(M, attached) {
    const t = this.t, Z = this.z, wo = this.world, pl = this.place, NG = GROUPS.length, lists = Array.from({ length: 2 * SLOTS.length * NG }, () => []), stones = SLOTS.map(() => []), lights = [], front = this.front, G = this.stones, C = this.kit, V = this.lvl; let ng = 0;
    const glow = (x, y, z, s, r, g, b, a) => { if (ng < this.glowCap) this.glowData.set([x, y, z, s, r, g, b, a], ng++ * 8); };
    // slot: zu welchem Teil es gehört (Räume und Fahrzeuge sagen es selbst)   g: Größe   mv: Lage, wenn es sich bewegt
    const put = (b, slot, g, dy = 0, mv = null) => { const ride = !slot; if (g <= 0 || !ride && !V[slot]) return; const cs = mv ? Math.cos(mv[3]) : 1, sn = mv ? Math.sin(mv[3]) : 0, lit = q => { const v = V[slot || q.s]; return v ? v.y * (q.word ? clamp(v.u * 18 - 3 - q.word) : 1) : 0; };
      const place = (x, y, z, land, by) => { if (by !== undefined && g < 1) y = by + (y - by) * g; if (mv) return [mv[0] + cs * x + sn * z, mv[1] + y, mv[2] - sn * x + cs * z]; return [x, (y > -50 ? y + dy : y) + (land > 0 ? this.rise(land, z) - land : 0), z]; };
      for (const p of b.parts) { const s = slot || p.s, v = V[s]; if (!v) continue; const e = p.word ? clamp(v.u * 18 - 3 - p.word) : g; if (e > 0) lists[(SLOTS.indexOf(s) * 2 + (p.soft ? 1 : 0)) * NG + p.g].push(p, e, place(p.f[0], p.f[1], p.f[2], p.land, p.by), mv ? mv[3] : 0); }
      for (const q of b.glows) { const on = lit(q); if (on <= 0) continue; let v = place(q.v[0], q.v[1], q.v[2], q.land, q.by); if (ride) v = apply(M, v); glow(v[0], v[1], v[2], q.v[3], q.v[4], q.v[5], q.v[6], q.v[7] * g * on * (1 + V[slot || q.s].p * .7) * (ride ? -1 : 1) * (b.blink ? .5 + .5 * Math.sign(Math.sin(t * 5)) : 1)); }
      for (const q of b.lights) { const on = lit(q); if (on <= 0) continue; let v = place(q.v[0], q.v[1], q.v[2], q.land, q.by); if (ride) v = apply(M, v); lights.push([...v, q.v[3] * g * on * (1 + V[slot || q.s].p * .35), q.v[4], q.v[5], q.v[6], ride ? -99 : 0]); }
      if (!mv && slot) for (const q of b.rocks) stones[SLOTS.indexOf(slot)].push(q, g); };
    if (this.back && V.back) { for (const p of this.back.parts) p.z0 ??= p.f[2]; put(this.back, 'back', ease(clamp((front - 150) / 200)), 0, [path(Z) * .5, 0, Z, 0]); }
    this.fillRows(); if (V.reihen) for (const [k, o] of this.rows) { const z = k * pl.S; put(o, 'reihen', ease(clamp((front - (z - Z)) / 60)), o.bob ? Math.sin(t * .35 + k) * o.bob * .6 : 0);
      if (o.beam && V.reihen.y > .8) { const v = o.beam; for (const s of [0, Math.PI]) lists[(SLOTS.indexOf('reihen') * 2 + 1) * NG + 14].push({ p: PRIMS.indexOf('beam'), f: Float32Array.of(0, 0, 0, 17, 17, 95, 43, 1, 0, 0, 1, .86, .64, .30) }, 1, [v[0], this.rise(v[1], v[2]) + 8.8, v[2]], t * .45 + s); } }
    if (this.still) put(this.still, 'still', ease(clamp((front - 40) / 80))); if (!wo.room) for (const [k, o] of this.slots) if (o.grow > 0) put(o.b, 'lichter', ease(o.grow), o.b.bob ? Math.sin(t * .6 + k) * o.b.bob * .5 : 0);
    if (pl.gem && V.gem) { this.fillGems(); for (const o of this.gems.values()) put(o.b, 'gem', ease(clamp((front - (o.z - Z)) / 60)), pl.gem.name === 'boje' || pl.gem.name === 'dschunke' ? Math.sin(t * .8) * .09 : 0); }
    if (V.leben) for (const m of this.movers) { const p = m.pose(t - this.t0, this); if (p && p[2] - Z < front) put(m.b, 'leben', ease(clamp((t - this.t0) / 3)), 0, p); }
    if (this.moment && V.leben) { const m = this.moment, q = t - m.t0; if (m.star) this.star = m.star(q); const keep = [this.z0]; this.z0 = m.ref; const p = m.pose(q); this.z0 = keep[0]; m.b.blink = m.blink; if (p) put(m.b, 'leben', clamp(Math.min(q, m.dur - q) / 1.5), 0, p); }
    if (this.ride) put(this.ride, null, 1);
    for (const id in V) if (id.startsWith(EXTRA)) { const v = V[id], r = rng(hash(this.key + id)), c = LAMPS[+id.slice(EXTRA.length) % 3]; for (let i = 0; i < 9; i++) { const a = r() * 6.28, B = 58, z = Z + 6 + (((r() * B + this.z0 - Z) % B) + B) % B, x = path(z) + (r() - .5) * 34 + Math.sin(t * .22 + a) * 1.5, k = clamp((z - Z - 5) / 6) * clamp((Z + 63 - z) / 8); glow(x, Math.max(wo.room ? wo.floor : 0, this.heightAt(x, z)) + 1 + r() * 7 + Math.sin(t * .3 + a * 2) * .5, z, .75, ...c, v.y * k * (.22 + .7 * v.p) * (.7 + .3 * Math.sin(t * .8 + a * 3))); } }   // kleine Zugaben, wenn schon alles da ist
    G.n = 0; stones.forEach((l, s) => { G.from[s] = G.n; for (let i = 0; i < l.length && G.n < G.cap; i += 2) { G.data.set(l[i], G.n * 10); G.data[G.n++ * 10 + 7] = l[i + 1]; } }); G.from[SLOTS.length] = G.n;
    const gl = this.gl; for (const q of C) q.n = 0;
    for (let L = 0; L < lists.length; L++) { for (const q of C) q.from[L] = q.n; const a = lists[L]; for (let i = 0; i < a.length; i += 4) { const p = a[i], q = C[p.p]; if (q.n >= q.cap) continue; const o = q.n++ * STRIDE, v = a[i + 2]; q.data.set(p.f, o); q.data[o] = v[0]; q.data[o + 1] = v[1]; q.data[o + 2] = v[2]; q.data[o + 7] = a[i + 1]; q.data[o + 9] += a[i + 3]; } } for (const q of C) q.from[lists.length] = q.n;
    gl.bindVertexArray(null); for (const q of C) if (q.n) { gl.bindBuffer(gl.ARRAY_BUFFER, q.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.data, 0, q.n * STRIDE); } if (G.n) { gl.bindBuffer(gl.ARRAY_BUFFER, G.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, G.data, 0, G.n * 10); } gl.bindBuffer(gl.ARRAY_BUFFER, this.glowBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.glowData, 0, ng * 8);
    const lp = new Float32Array(16), lc = new Float32Array(12), dist = l => Math.hypot(l[0] - this.cam[0], l[2] - Z); lights.filter(l => l[2] > Z - 5).sort((a, b) => a[7] + dist(a) - b[7] - dist(b)).slice(0, 4).forEach((l, i) => { const f = l[7] ? 1 : clamp((75 - dist(l)) / 25); lp.set([l[0], l[1], l[2], l[3] * f * (.9 + this.beat[0] * .16)], i * 4); lc.set(l.slice(4, 7), i * 3); });
    return { ng, lp, lc };
  }

  draw() {
    const gl = this.gl, { w, h } = this.main, t = this.t, asp = w / h, wo = this.world, C = wo.cam, tall = asp < .8, tan = Math.tan((tall ? C.fov + 14 : C.fov) * Math.PI / 360), Z = this.z, dry = wo.surface === 4, on = wo.room || this.id === 'schiff' && this.place === PLACES.schiff || this.place === PLACES.cockpit;
    let cam = [this.camX + (C.still ? Math.sin(t * .11) * (wo.room ? .30 : .5) : Math.sin(t * .13) * .18), this.camY + Math.sin(t * .19) * (wo.room ? .03 : .06), Z], roll = 0; const L_ = 40, lx = C.still ? cam[0] - Math.sin(t * .11) * (wo.room ? 1.6 : 2.2) : wo.road[1] ? path(Z + L_ * .6) * .6 + path(Z) * .4 + C.x : path(Z + L_) * .75 + cam[0] * .25 - (wo.kind === 2 || wo.kind === 22 ? 5 : 0);
    let look = [lx, cam[1] + C.up * (tall ? .85 : 1), Z + L_], M = ONE; const q = this.ride && this.place.pose ? this.place.pose(t, this) : {}; this.cam = cam;
    if (this.ride) { M = pose4(this.camX + (q.x || 0), (wo.room ? wo.floor : 0) + (q.y || 0), Z + (q.z || 0), q.yaw || 0, q.pitch || 0, q.roll || 0); if (on && !wo.room) { cam = apply(M, [this.place === PLACES.cockpit ? .10 : 0, C.y, 0]); const f0 = apply(M, [0, C.y + C.up - Math.sin(q.pitch || 0) * -22, 40]); look = f0; roll = (q.roll || 0) * .45; } }
    const f = norm(look.map((v, i) => v - cam[i])), r0 = norm(cross(f, [0, 1, 0])), u0 = cross(r0, f), r = r0.map((v, i) => v * Math.cos(roll) + u0[i] * Math.sin(roll)), u = cross(r, f), n = .16, fa = 1100, V = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, cam), -dot(u, cam), dot(f, cam), 1]);
    const VP = mul(new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]), V), { ng, lp, lc } = this.collect(M, on), K = this.kit, Y = this.stones;

    const V_ = this.lvl, lum0 = c => Math.max(...c, 1e-4), on3 = this.base > 0, sky = this.sky, night = (c, a, lo, hi) => { const d = clamp(a / lum0(c), lo, hi); return d + (1 - d) * sky; }, dim = { hor: night(wo.hor, .042, .12, .8), amb: night(wo.amb, .085, .34, .95), sunC: .26 + .74 * sky }, amb0 = wo.hor.map((c, i) => c * .55 + [.085, .10, .125][i]), lum = Math.max(...amb0), line = amb0.map(c => c / lum * .30), D = 16, size = Math.min(1.15, 2 * D * tan * asp * .84 / (this.textW / 256)), tp = [cam[0] + f[0] * D, cam[1] + Math.max((this.textY + (tall ? .2 * (this.textY > 0) : 0)) * (this.live ? 1 : tall ? 1.6 : 1) + (f[1] * D) * (this.live ? 0 : 1), ((2 * this.textLow - 1) * tan + f[1] / f[2]) * D), Z + D, size], sun = this.sunDir(wo), L = this.light, amb = .40 + .60 * L, win = apply(M, [0, 1.7, 5.2]);
    const use = (name, W, H, mir, inside = 0, lv = NIL, gain = .5) => { const p = this.program(name), s = p.u; gl.useProgram(p.p); const v = (k, fn, ...a) => s[k] && gl[fn](s[k], ...a);
      v('uVP', 'uniformMatrix4fv', false, VP); v('uObj', 'uniformMatrix4fv', false, inside ? M : ONE); v('uCam', 'uniform3fv', cam); v('uFwd', 'uniform3fv', f); v('uRight', 'uniform3fv', r); v('uSun', 'uniform3fv', sun); v('uRed', 'uniform3fv', RED); for (const k of COLORS) v('u' + k[0].toUpperCase() + k.slice(1), 'uniform3fv', wo[k].map(c => ('hor top amb'.includes(k) ? c * amb : k === 'sunC' ? c * L : c) * (name === 'sky' ? 1 : dim[k === 'top' ? 'hor' : k] ?? 1)));
      v('uL', 'uniform4fv', lp); v('uLC', 'uniform3fv', lc); v('uBeat', 'uniform4fv', this.beat); v('uRise', 'uniform2fv', this.lift); v('uGrow', 'uniform2f', name === 'land' ? this.busy : 1, name === 'land' ? this.base : 0); v('uGen', 'uniform4fv', name === 'sky' ? [this.base, 0, 0, sky] : [lv.x, lv.y, lv.y, lv.y]); v('uLine', 'uniform3fv', line); v('uClip', 'uniform2f', (fa + n) / (fa - n), -2 * fa * n / (fa - n)); v('uWin', 'uniform4fv', [...win, wo.win ?? 0]); v('uFill', 'uniform3fv', wo.fill || [0, 0, 0]); v('uStar', 'uniform4fv', this.star || [0, 1, 0, 0]); v('uRoad', 'uniform2fv', wo.road); v('uSnow', 'uniform2fv', wo.snow); v('uMist', 'uniform2fv', wo.mist); v('uGrass', 'uniform2fv', wo.grass); v('uScan', 'uniform2fv', this.scan); v('uRes', 'uniform2f', W, H); v('uKind', 'uniform1i', wo.kind); v('uSurf', 'uniform1i', wo.surface);
      for (const [k, x] of Object.entries({ uTime: t % 7200, uFront: this.front, uRank: wo.room ? 3 : 8.6, uMir: mir, uFogK: wo.fogK, uCloud: wo.cloud, uAurora: wo.aurora, uTan: tan, uPulse: lv.p * gain, uAir: dim.hor, uRain: kind ? 0 : this.rain, uStorm: this.rain, uFlash: this.flash, uFoam: wo.foam, uAsp: tall ? .5 : 1, uDry: dry || wo.kind === 27 ? 1 : 0, uSwell: this.swell, uWave: wo.wave, uIn: inside && wo.room ? 1 : 0, uFloor: wo.floor || 0, uNear: wo.room ? 5.4 : this.place === PLACES.cockpit ? 1.6 : 0 })) v(k, 'uniform1f', x);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); v('uNoise', 'uniform1i', 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.maps[0].tex); v('uMap', 'uniform1i', 2); return v; };
    const kind = V_.wetter && !partsOf(this.at).some(p => p.id === 'wetter') ? 0 : wo.part;   // „Regen“ bringt überall Regen
    const things = (W, H, mir, slot, soft) => { const lv = V_[SLOTS[slot]]; if (!lv || lv.x <= 0) return; for (let g = 0; g < GROUPS.length; g++) { const list = (slot * 2 + soft) * GROUPS.length + g; if (!K.some(k => k.from[list + 1] > k.from[list])) continue; use('kit' + g, W, H, mir, slot > 5 || slot === 5 && wo.room ? 1 : 0, lv); for (const k of K) { const a = k.from[list], c = k.from[list + 1] - a; if (!c) continue; gl.bindVertexArray(k.vao); gl.bindBuffer(gl.ARRAY_BUFFER, k.buf); for (const [l, s, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24], [5, 4, 40]]) gl.vertexAttribPointer(l, s, gl.FLOAT, false, STRIDE * 4, a * STRIDE * 4 + o); gl.drawArraysInstanced(gl.TRIANGLES, 0, k.verts, c); } } };
    const rocks = (W, H, mir) => { gl.bindVertexArray(Y.vao); SLOTS.forEach((id, i) => { const a = Y.from[i], n = Y.from[i + 1] - a; if (!n) return; use('rock', W, H, mir, 0, V_[id]); gl.bindBuffer(gl.ARRAY_BUFFER, Y.buf); for (const [l, k, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24]]) gl.vertexAttribPointer(l, k, gl.FLOAT, false, 40, a * 40 + o); gl.drawArraysInstanced(gl.TRIANGLES, 0, Y.verts, n); }); };
    const scene = (W, H, mir) => { gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clearColor(.0028, .0034, .0045, 1); gl.clear(gl.DEPTH_BUFFER_BIT | (on3 ? 0 : gl.COLOR_BUFFER_BIT)); if (!on3) { gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); return; } gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); use('sky', W, H, mir, 0, V_.himmel, .10); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      if (this.earth.x > 0) { use('land', W, H, mir, 0, this.earth, 1); gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); } if (Y.n) rocks(W, H, mir); for (const i of OUT) if (!(i === 5 && wo.room)) things(W, H, mir, i, 0); if (this.ride && (mir > 0 || !on)) for (const i of wo.room ? [...RIDE, 5] : RIDE) things(W, H, mir, i, 0); };
    const soft = (W, H, mir) => { gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const i of OUT) things(W, H, mir, i, 1); if (ng) { gl.blendFunc(gl.ONE, gl.ONE); use('glow', W, H, mir, 0, { x: 1, y: 1, p: 0 }); gl.bindVertexArray(this.glowVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ng); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } };
    const write = (W, H, mir) => { if (this.text.on < .01) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const v = use('text', W, H, mir); gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textTex); v('uTex', 'uniform1i', 1); v('uT', 'uniform4fv', tp); v('uOn', 'uniform1f', this.text.on); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); };
    const mirror = [0, 1, 2, 6].includes(wo.surface), sea = !dry && V_.wasser || NIL; this.odd = !this.odd; if (mirror && sea.y > 0 && !(this.lean && this.odd)) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.ref.fb); scene(this.ref.w, this.ref.h, -1); soft(this.ref.w, this.ref.h, -1); if (!wo.room) write(this.ref.w, this.ref.h, -1); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms || this.main.fb); scene(w, h, 1); this.drawAtoms(use, w, h, cam, f, tan, tall);
    if (wo.grass[0] && V_.gras?.y > 0) { use('grass', w, h, 1, 0, V_.gras); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 5, Math.round((wo.kind === 9 ? 34000 : 22000) * Math.min(1, this.scale + .25))); }
    if (sea.y > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(wo.surface !== 5); const v = use('water', w, h, 1, 0, sea, .4); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirror ? this.ref.tex : this.noiseTex); v('uRef', 'uniform1i', 1); if (wo.wave) { gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); } else { gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND); }
    if (on3) soft(w, h, 1); if (V_.wetter && PARTS[kind] && this.rain > .02) { const v = use('part', w, h, 1, 0, V_.wetter); v('uPart', 'uniform1i', kind); v('uWind', 'uniform1f', .06 + this.hard * .16 + Math.sin(t * .13) * .04); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor((.1 + this.rain * .9) * PARTS[kind])); }
    if (this.ride && on3) for (const i of RIDE) things(w, h, 1, i, 1); write(w, h, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    if (this.main.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); gl.activeTexture(gl.TEXTURE0); const B = this.mips; let src = this.main;
    { const { p, u: q } = this.program('down'); gl.useProgram(p); gl.uniform1i(q.uA, 0); B.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(q.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(q.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; }); }
    { const { p, u: q } = this.program('up'); gl.useProgram(p); gl.uniform1i(q.uA, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) { const d = B[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, B[i].tex); gl.uniform2f(q.uPx, 1 / B[i].w, 1 / B[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); }
    { const { p, u: q } = this.program('post'); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.uniform1i(q.uA, 0); gl.uniform1i(q.uB, 1); gl.uniform1f(q.uTime, t % 60); gl.uniform1f(q.uGain, this.gain); gl.bindTexture(gl.TEXTURE_2D, this.main.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].tex); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  drawAtoms(use, w, h, cam, f, tan, tall) {
    const g = this.gen; if (!g && this.free < .5) return; const gl = this.gl, t = this.t, F = (this.world.room && this.key ? 2.6 : 5.2) * (tall ? 1.35 : 1), O = [cam[0] + f[0] * F, cam[1] + f[1] * F + (!this.key || g?.first ? .42 : this.world.room ? .42 : 1.2), cam[2] + f[2] * F], U = this.atomU || [0, 0, 1, 0], a = this.calm ? .4 : t * .16, c = Math.cos(a), s = Math.sin(a), e = .38 + Math.sin(t * .11) * .12, ce = Math.cos(e), se = Math.sin(e);
    if (g?.aim) { g.aim = false; const ids = g.want.map(w => w.id); this.look0 = [f[0] / Math.max(.2, f[2]), 0, 1]; this.fillRows(); this.prepare(ids); this.fillAtoms(2, this.targets(ids, this.z, this.camX)); this.sendAtoms(); }
    const A = g ? U : [0, .5, .62, 0], ms = this.main.ms; if (ms) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    for (const name of ['atom', 'bond']) { if (name === 'bond' && (!g || !this.bondN)) continue; const k = clamp((A[3] - .3) / .7), v = use(name, w, h, 1, 0, { x: k, y: k, p: 0 }); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atomTex); v('uAt', 'uniform1i', 1); v('uA', 'uniform4fv', A); v('uO', 'uniform3fv', O); v('uBase', 'uniform3fv', cam); v('uSpin', 'uniformMatrix3fv', false, [c, s * se, -s * ce, 0, ce, se, s, -c * se, c * ce]); v('uFree', 'uniform1f', this.free); v('uLate', 'uniform1f', 0); v('uCalm', 'uniform1f', this.calm ? 1 : 0); v('uDot', 'uniform1f', tan * 2 / h * Math.max(1.5, h / 420)); v('uBack', 'uniform1f', 1.3); v('uFew', 'uniform1f', Math.min(.55, 3600 / (this.bondN || 1))); v('uPale', 'uniform1f', g ? step(.30, .06, A[2]) : 0);
      if (name === 'atom') { gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g ? this.stuff.n : Math.min(N, Math.ceil(this.free) + 1)); } else { gl.bindVertexArray(this.bondVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.bondN); } }
    if (ms) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }
}

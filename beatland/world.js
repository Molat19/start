// Zeichnet die Orte. WebGL 2 ohne Bibliothek.
// Jeder Ort wird einmal als Höhenkarte mit Schatten berechnet, danach ist das Zeichnen billig genug für kleine Geräte.
import { GENRES, hash, rng, clamp } from './genres.js';
import { WORLDS } from './worlds.js';
import { P, MX, MZ, path, GROUPS } from './shaders.js';
import { MESHES, PRIMS, CAP, rockMesh, norm, cross } from './meshes.js';
import { PLACES, MOMENT, Build, wordLight, slope } from './places.js';
import { N, WIDE, SHADERS, STUFF, label, matter, adrift } from './atoms.js';

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ease = g => g * g * (3 - 2 * g), ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const RED = [1, .085, .055], GAP = 24, FULL = 620, STRIDE = 14, COLORS = ['hor', 'top', 'amb', 'sunC', 'low', 'flat', 'steep', 'high', 'water', 'tip'];
const PARTS = [1500, 1300, 420, 700, 1200, 60, 0, 110];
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
    Object.assign(this, { t: 0, z: 0, z0: 0, set0: [0, 0], front: 0, made: [0, 0, 0, 0], gen: null, live: false, free: 0, freeTo: 1, textY: -3.0, sign: 0, signOn: .35, signTo: .35, beat: [0, 0, 0, 0], swell: 0, scan: [0, 0], flash: 0, flashAt: [], gain: 1, rain: .3, rainTo: .3, light: 1, lightTo: 1,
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

  geometry() {
    const gl = this.gl, v = [], ix = [], grid = (C, z0, z1, dz, half, pow) => { const o = v.length / 3, R = Math.round((z1 - z0) / dz); for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) { const u = i / C * 2 - 1; v.push(Math.sign(u) * Math.abs(u) ** pow * half, z0 + j * dz, dz); }
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = o + j * (C + 1) + i, b = a + C + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
    grid(190, -4, 100, .8, 150, 1.55); grid(190, 92, 640, 3.2, 480, 1.25);
    this.landVAO = gl.createVertexArray(); gl.bindVertexArray(this.landVAO); this.buffer(new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); this.buffer(new Uint32Array(ix), gl.ELEMENT_ARRAY_BUFFER); this.landN = ix.length;
    // Baukasten: je Form ein Puffer, darin nacheinander Umgebung, Umgebung weich, Mitfahrendes, Mitfahrendes weich
    this.kit = PRIMS.map(k => { const m = MESHES[k], cap = CAP[k] || 160, vao = gl.createVertexArray(); gl.bindVertexArray(vao); this.buffer(new Float32Array(m)); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      const data = new Float32Array(cap * STRIDE), buf = this.buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const l of [2, 3, 4, 5]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } return { vao, data, buf, cap, verts: m.length / 6, n: 0, from: new Int32Array(4 * GROUPS.length + 1) }; });
    { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); this.buffer(new Float32Array(rockMesh)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); const cap = 420, data = new Float32Array(cap * 10), buf = this.buffer(data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); for (const [l, n, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(l, 1); } this.stones = { vao, data, buf, cap, n: 0, verts: rockMesh.length / 3 }; }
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
    const gl = this.gl, w = Math.max(2, Math.round(this.canvas.clientWidth * this.scale)), h = Math.max(2, Math.round(this.canvas.clientHeight * this.scale)); if (this.main && this.main.w === w && this.main.h === h) return;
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
  // Wohin jedes Atom gehört: Die meisten spannen das Netz des Geländes auf, die anderen sitzen auf den Dingen, ein paar schweben in der Luft. Nachbarn im Kristall bleiben Nachbarn, so werden aus Verbindungen Strecken.
  targets(z0, x0) {
    const s = this.stuff, T = new Float32Array(N * 4), wo = this.world, r = rng(hash(this.at + '|ziel')), things = [], room = !!wo.room, wet = wo.surface !== 4 && !wo.road[1], floor = wo.floor || 0, fwd = this.look0 || [0, 0, 1];
    const take = (b, dx = 0, dy = 0, dz = 0) => { if (b) for (const p of b.parts) if (!p.soft && p.f[6] !== 2) { const f = p.f, z = f[2] + dz; if (z - z0 < 1.2 && !room || z - z0 > 230) continue; const y = f[1] < -50 ? Math.max(this.heightAt(f[0], z), wet ? -.4 : -9) + f[1] + 99 : f[1]; const big = f[3] * f[4] + f[5] * f[4] + f[3] * f[5]; things.push([f[0] + dx, y + dy, z, f[3], f[4], f[5], f[6] >= 50 ? 0 : f[9], f[6] >= 50, Math.min(9, Math.sqrt(big)) / (6 + Math.hypot(f[0] + dx - x0, z - z0))]); } };
    take(this.still); for (const o of this.rows.values()) take(o); for (const o of this.gems.values()) take(o.b); if (room) take(this.ride, x0, floor, z0); let sum = 0; for (const t of things) t[8] = sum += t[8]; const share = things.length ? room ? .86 : Math.min(.26, sum * .045) : 0;
    for (let i = 0; i < s.n; i++) { const v = r(), a = i * 4, lx = s.pos[a] / s.R, ly = s.pos[a + 1] / s.R, lz = s.pos[a + 2] / s.R; if (v < share) { const q = r() * sum; let lo = 0, hi = things.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (things[m][8] < q) lo = m + 1; else hi = m; } const [x, y, z, w, h, d, yaw, flat] = things[lo]; let X = (r() - .5) * w, Y = r() * h, Z = flat ? 0 : (r() - .5) * d; if (!flat) { const f = Math.floor(r() * 4); if (f < 2) X = (f ? .5 : -.5) * w; else if (f === 2) Z = -.5 * d; else Y = h; } else X *= 1 - Y / h * .8;
        T.set([x + X * Math.cos(yaw) + Z * Math.sin(yaw), y + Y, z - X * Math.sin(yaw) + Z * Math.cos(yaw), 2], a); }
      else if (v > .95) { const d = 12 + r() * 150, u = (r() * 2 - 1) * .8; T.set([x0 + u * d, 3 + r() * d * .30, z0 + d, 3], a); }
      else { const d = 1.6 * Math.exp((lz + 1) / 2 * 4.75) * (1 + ly * .09), g = d < 16 ? 2 : d < 60 ? 4 : 16, x = Math.round((x0 + Math.tan(lx * 1.02 + ly * .03) * d + fwd[0] * d) / g) * g, z = Math.round((z0 + d) / g) * g, y = Math.max(this.heightAt(x, z), wet ? .02 : room ? floor : -99); T.set([x, y + .03, z, 1], a); } }
    return T;
  }

  // ---- Was die App ruft ----
  say(s, hold = 0) { if (s && s !== this.text.s) { this.text.s = s; this.drawText(s); this.text.on = Math.min(this.text.on, .2); } this.text.to = s ? 1 : 0; this.text.until = hold ? this.t + hold : 0; }
  word(w) {                                                      // ein Wort: im Leeren kommen Atome dazu, an einem Ort geht irgendwo ein kleines Licht an
    this.words.push({ h: hash(w.toLowerCase()), len: w.length }); if (this.words.length > 20) this.words.shift(); this.freeTo = Math.min(150, this.freeTo + 7 + w.length);
    if (!this.live || this.gen) return; const first = Math.ceil((this.z + 20) / GAP); let k = first; while (this.slots.has(k) && k < first + 9) k++; this.slots.set(k, this.thing(k, this.words.at(-1)));
  }
  ripple(v) { this.beat[0] = Math.max(this.beat[0], v * .6); }
  // secs: so lange darf der Aufbau dauern, dann kommt der Drop
  set(st, { fresh = false, secs = 0 } = {}) {
    const g = GENRES[st.genre]; if (!g) return; const wo = WORLDS[st.world]; this.rainTo = st.rain; this.hard = st.hard; this.signTo = 0; this.speedTo = 1 + st.hard * .8; this.lightTo = 1.24 - st.dark * .62;
    if (fresh || st.world !== this.id || (!this.live && !this.gen)) { this.id = st.world; const s = hash(st.seed + st.world), seed = [s % 997 / 7, s % 983 / 11]; this.begin({ id: st.world, wo, seed, sign: g.look.sign }, secs || (this.live ? 7 : 12)); }
  }
  begin(to, T) {
    const old = this.live || this.gen?.late, B = old ? Math.min(2.1, T * .3) : 0; this.startBake(to.wo, to.seed); this.stuff = matter(STUFF[to.id][0], N);
    if (this.live) { this.fillAtoms(0, this.targets(this.z, this.camX).map((v, i) => i % 4 === 3 ? (i * .6180339) % 1 : v)); this.late = 1; } else if (!this.gen) { this.fillAtoms(0, adrift); this.late = 0; }
    // Ein Umzug, während noch gebaut wird: Das halbe Land löst sich einfach von dort aus wieder auf
    this.gen = { to, T, B, t: 0, rate: 1, late: this.late, from: this.made.slice(), deep: T > 9.5, swapped: false, told: 0 }; this.live = false; const d = this.atomData; for (let i = 0; i < N; i++) d[(i * 4 + 2) * 4 + 3] = 0;
    this.fillAtoms(1, this.stuff.pos); this.fillAtoms(3, this.stuff.col); this.sendAtoms(); const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.bondBuf); this.bondN = Math.min(24000, this.stuff.bonds.length / 3); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.stuff.bonds, 0, this.bondN * 3); this.signTo = 0;
  }
  hurry(secs) { const g = this.gen; if (g) g.rate = Math.max(1, (g.T - g.t) / Math.max(.35, secs)); }
  // Ein Schritt im Aufbau. u läuft von 0 (alles dunkel, Atome sammeln sich) bis 1 (der Ort steht)
  grow(dt) {
    const g = this.gen; if (this.baking) this.bakeStep(dt > .12 ? 5 : 2); if (!g) return; const off = g.B * .5, ready = g.swapped || !this.baking; let t = g.t + dt * g.rate; const u0 = (t - off) / (g.T - off); if (!ready && u0 > .34) t = off + .34 * (g.T - off);   // nie schneller als die Karte fertig wird
    g.t = Math.min(g.T, t); const b = g.B ? g.t / g.B : 1, u = clamp((g.t - off) / (g.T - off)), back = g.from, G = this.atomU ||= [0, 0, 1, 0]; g.u = u;
    if (g.t < g.B || !g.swapped) this.made = [back[0] * (1 - step(.55, 1, b)), back[1] * (1 - step(.2, .8, b)), back[2] * (1 - step(.1, .5, b)), back[3] * (1 - step(0, .4, b))];
    if (!g.swapped && b >= 1 && u >= .30 && !this.baking) this.arriveAt(g);
    if (g.swapped) this.made = [clamp((u - .44) / .30), clamp((u - .60) / .33), clamp((u - .74) / .23), clamp((u - .78) / .22)];
    const big = .62, small = 1.15 / this.stuff.R, zoom = g.late && !g.deep ? 1 : step(.13, .50, u); G[0] = clamp(u / (g.late ? .28 : .15)); G[2] = big * (small / big) ** zoom; G[1] = g.late && !g.deep ? 99 : Math.min(this.stuff.R + 1, 1.08 / G[2]); if (g.late && !g.deep) G[2] = small * (1.25 - .25 * step(.1, .5, u)); G[3] = clamp((u - .44) / .30);
    if (u > .14 && !g.told) { g.told = 1; this.say(label(g.to.id), 0); this.told = this.t; } if (u > .60 && g.told === 1) { g.told = 2; this.text.to = 0; }
    this.front = this.world.room ? 260 : g.swapped ? Math.min(FULL, 24 + 1.5 * 2 ** (this.made[0] * 12)) : this.front;
    if (g.t >= g.T) { this.gen = null; this.live = true; this.made = [1, 1, 1, 1]; this.front = FULL; this.nextMoment = this.t + 12 + Math.random() * 10; this.textY = .95; this.say(this.world.name.toUpperCase(), 3.2); }
  }
  arriveAt(g) {                                                  // im Dunkeln wird der Ort getauscht
    g.swapped = true; this.maps.reverse(); this.heights = this.nextHeights; ({ id: this.at, wo: this.world, seed: this.seed, sign: this.sign } = g.to); const wo = this.world; this.place = PLACES[this.at]; this.z = wo.cam.still ? 40 : this.z % MZ; this.front = wo.room ? 260 : 24; this.camJump = true; this.arrive();
    const f = Math.ceil((this.z + 22) / GAP); for (let k = f; k < f + 9 && this.words.length; k++) this.slots.set(k, this.thing(k, this.words[(k - f) % this.words.length])); for (const o of this.slots.values()) o.grow = 1; g.aim = true;
  }
  pause() { this.speedTo = .3; this.signTo = 0; }
  hit(k, v) { if (k === 'kick') this.beat[0] = 1; if (k === 'bass') this.beat[3] = v; if (k === 'mel' && !this.live) this.beat[0] = Math.max(this.beat[0], v * .7);
    if (k === 'impact') { this.gain = this.calm ? 1 : 1.10; this.hurry(.35); if (this.live && !this.world.room) this.scan = [6, .9]; this.signOn = .9; if (this.rain > .6) this.lightning(.6); } }
  lightning(v = 1) { if (this.calm || !this.world.storm || !this.live || this.t - (this.lastFlash ?? -9) < 9) return false; this.lastFlash = this.t; this.flashAt = [[this.t, v * .6], [this.t + .5, v]]; return true; }

  build(seed, side = 1) { const b = new Build(this, rng(hash(`${this.seed[0]}|${this.world.kind}|${seed}`))); b.wide = this.world.wide; b.side = side; b.cloud = this.world.surface === 5; b.street = this.world.kind === 14; return b; }
  thing(k, w) { const r = rng(hash(w.h + ':' + (k % 5))), pl = this.place, side = pl.side || (r() < .5 ? -1 : 1), z = k * GAP + r() * 9, b = this.build(w.h + 'w' + k, side); wordLight(b, w, z, side, pl.word || 'mast', this.world.lamp, pl.wordX); return { b, z, grow: 0 }; }
  arrive() {                                                     // Alles aufstellen, was nur einmal da ist
    const pl = this.place, z = this.z, cx = path(z); this.set0 = [cx, z]; this.z0 = z; this.t0 = this.t; this.slots.clear(); this.rows.clear(); this.moment = null; this.star = null; this.nextMoment = this.t + 14 + Math.random() * 10;
    this.still = null; if (pl.set) { const b = this.build('set'); pl.set(b, z, cx); this.still = b; } this.back = null; if (pl.back) { this.back = this.build('back'); pl.back(this.back); }
    this.ride = null; if (pl.ride) { this.ride = this.build('ride'); pl.ride(this.ride); } this.movers = (pl.traffic || []).map((m, i) => { const b = this.build('m' + i); m.make(b); return { b, pose: m.pose }; }); this.gems = new Map();
  }
  gemAt(i) {                                                     // das eine besondere Ding: bald nach der Ankunft und dann selten wieder
    const pl = this.place, z = this.z0 + 34 + i * (pl.one ? 420 : 190) * Math.max(1, this.world.cam.v / 3), side = pl.side || (['strand', 'lagune'].includes(this.id) ? 1 : (hash(this.seed[0] + 'g' + i) & 1 ? 1 : -1)), b = this.build('gem' + i, side), x = path(z) + side * pl.gx;
    if (b.cloud) { b.at(path(z) + side * 7, z, 1.5, -side * .5); b.ball(0, -5.7, .3, [8.5, 5.8, 6.4], this.world.high, 0).ball(-2.4, -5.6, 1.6, [6, 5.0, 5], this.world.high, 0).ball(2.6, -5.8, 1.2, [5, 5.2, 4.4], this.world.high, 0); for (let i = 0; i < 11; i++) { const a = i * .571, q = 1.5 + b.r() * 2.2; b.rock(b.o.x + Math.cos(a) * 3.7, b.o.z + Math.sin(a) * 3.0, q, q * .8); b.rocks.at(-1)[1] = -1.1 - b.r() * .5; } } else b.at(x, z, null, -side * .42); pl.gem(b); return { b, z };
  }

  frame(dt) {
    const real = Math.min(dt, 2); dt = Math.min(dt, .1); this.t += dt; const t = this.t, E = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s)); let wo = this.world;
    this.beat = this.beat.map((v, i) => v * Math.exp(-dt / [.30, .2, .1, .7][i])); this.swell = E(this.swell, this.beat[3], .25); this.gain = E(this.gain, 1, .9); this.scan[0] += dt * 60; this.scan[1] *= Math.exp(-dt / 1.6);
    this.flash = 0; for (const [a, v] of this.flashAt) if (t > a) this.flash += v * Math.exp(-(t - a) / .28) * (1 - Math.exp(-(t - a) / .04));
    this.speed = E(this.speed, this.calm ? .35 : this.speedTo, 2); if (this.live) this.roll = E(this.roll ?? 0, 1, 1.4); else this.roll = E(this.roll ?? 0, 0, .5); this.z += this.speed * wo.cam.v * this.roll * dt; this.rain = E(this.rain, this.rainTo, 1.5); this.light = E(this.light, this.lightTo, 2); this.signOn = E(this.signOn, this.live ? this.signTo : 0, this.live ? 2.6 : .4);
    this.free = E(this.free, this.freeTo, .5); this.textY = E(this.textY, this.live ? .95 : -3.0, .6); this.grow(real); wo = this.world;   // der Aufbau läuft nach echter Zeit, damit er mit dem Drop fertig ist
    const lastK = Math.floor((this.z + 230) / GAP); if (this.live && this.words.length && !this.slots.has(lastK)) this.slots.set(lastK, this.thing(lastK, this.words[lastK % this.words.length]));
    for (const [k, o] of this.slots) { if (o.z < this.z - 6) this.slots.delete(k); else o.grow = t > (o.wait || 0) ? Math.min(1, o.grow + dt * .8) : 0; }
    if (this.moment && t - this.moment.t0 > this.moment.dur) { this.moment = null; this.star = null; this.nextMoment = t + 32 + Math.random() * 40; }
    if (!this.moment && t > this.nextMoment && this.live && this.place.moments?.length) this.startMoment(this.place.moments[Math.floor(Math.random() * this.place.moments.length)]);
    const T = this.text; if (T.until && t > T.until) T.to = 0; T.on = E(T.on, T.to, T.to ? .45 : .8);
    const c = wo.cam, x = path(this.z) * (wo.road[1] || c.still ? 1 : .92) + c.x, dry = wo.surface === 4 || c.still, under = wo.room ? wo.floor : wo.road[1] && wo.surface === 1 ? 0 : wo.surface === 5 && !c.still ? 0 : Math.max(this.heightAt(x, this.z + 1.5), this.heightAt(x, this.z + 4), dry ? -9 : 0);
    this.camY = this.camJump ? under + c.y : E(this.camY, under + c.y, 1.2); this.camJump = false; this.camX = x; this.under = under; this.resize(); if (!(this.lean && performance.now() < this.hold)) this.draw();
    this.pace(real * 1000);
  }
  typing() { this.hold = performance.now() + 450; }              // auf langsamen Geräten hat Tippen Vorrang vor dem Zeichnen
  // Auflösung ans Gerät anpassen. Je langsamer, desto schneller und weiter runter: Tippen und Reden müssen immer flüssig bleiben.
  pace(ms) {
    if (this.fixed || ms >= 2000) return; const a = this.ms; a.push(ms); this.sum = (this.sum || 0) + ms; if (a.length < 5 || a.length < 50 && this.sum < 1200) return;
    const s = a.sort((x, y) => x - y)[a.length >> 1], was = this.was; this.ms = []; this.sum = 0; if (s <= 25 || this.enough) return;
    if (was && s < 45 && s > was.s * .93) { this.scale = was.scale; this.enough = true; return; }      // kleiner hilft nicht: Dann drosselt das Gerät selbst (Stromsparen), also wieder scharf
    const [low, f] = s > 120 ? [.25, .5] : s > 60 ? [.35, .68] : [.5, .82]; if (s > 60 && !this.lean) { this.lean = true; this.main.w = 0; } if (this.scale <= low) return; this.was = { s, scale: this.scale }; this.scale = Math.max(low, this.scale * f);
  }
  startMoment(name) { const b = this.build('mo' + this.t); b.at(0, 0, 0); this.z0m = this.z; const keep = this.z0; this.z0 = this.z; const m = MOMENT[name](b, this); this.moment = { ...m, b, t0: this.t, ref: this.z }; this.z0 = keep; return m; }

  // ---- Alles, was in diesem Bild zu sehen ist, in die Puffer schreiben ----
  collect(M, attached) {
    const t = this.t, Z = this.z, wo = this.world, pl = this.place, NG = GROUPS.length, lists = Array.from({ length: 4 * NG }, () => []), lights = [], front = this.front, G = this.stones, C = this.kit; let ng = 0; G.n = 0;
    const glow = (x, y, z, s, r, g, b, a) => { if (ng < this.glowCap) this.glowData.set([x, y, z, s, r, g, b, a], ng++ * 8); };
    const put = (b, g, dy = 0, mv = null, set = 0, order = 0) => { if (g <= 0) return; const cs = mv ? Math.cos(mv[3]) : 1, sn = mv ? Math.sin(mv[3]) : 0;
      const place = (x, y, z, land) => { if (mv) return [mv[0] + cs * x + sn * z, mv[1] + y, mv[2] - sn * x + cs * z]; return [x, (y > -50 ? y + dy : y) + (land ? land * (this.grown(z) - 1) : 0), z]; };
      let i = 0; for (const p of b.parts) { let e = g; i++; if (order) e = p.word ? (this.words.length >= p.word ? 1 : 0) : ease(clamp(order - i * .014)); if (e > 0) lists[(set + (p.soft ? 1 : 0)) * NG + p.g].push(p, e, place(p.f[0], p.f[1], p.f[2], p.land), mv ? mv[3] : 0); }
      for (const q of b.glows) { if (order && q.word && this.words.length < q.word) continue; let v = place(q.v[0], q.v[1], q.v[2], q.land); if (set) v = apply(M, v); glow(v[0], v[1], v[2], q.v[3], q.v[4], q.v[5], q.v[6], q.v[7] * g * (order ? -1 : 1) * (b.blink ? .5 + .5 * Math.sign(Math.sin(t * 5)) : 1)); }
      for (const q of b.lights) { let v = place(q.v[0], q.v[1], q.v[2], q.land); if (set) v = apply(M, v); lights.push([...v, q.v[3] * g, q.v[4], q.v[5], q.v[6], set ? -99 : 0]); }
      if (!mv) for (const q of b.rocks) if (G.n < G.cap) { G.data.set(q, G.n * 10); G.data[G.n++ * 10 + 7] = g; } };
    if (this.back) { const d = Z; for (const p of this.back.parts) p.z0 ??= p.f[2]; const mv = [path(Z) * .5 + 0, 0, d, 0]; put(this.back, ease(clamp((front - 150) / 200)), 0, mv); }
    if (pl.S) { const far = clamp(1.7 / (wo.fogK + wo.mist[0] * .4 + .0005), 90, 300), a = Math.floor((Z - 14) / pl.S), e = Math.floor((Z + far) / pl.S); for (const k of this.rows.keys()) if (k < a) this.rows.delete(k);
      for (let k = a; k <= e; k++) { let o = this.rows.get(k); const z = k * pl.S; if (!o) { const b = this.build(k); b.at(path(z), z); pl.row(b, k, z, path(z)); this.rows.set(k, o = b); } put(o, ease(clamp((front - (z - Z)) / 60)), o.bob ? Math.sin(t * .35 + k) * o.bob * .6 : 0);
        if (o.beam && front > 200) { const v = o.beam; for (const s of [0, Math.PI]) lists[NG + 14].push({ p: PRIMS.indexOf('beam'), f: Float32Array.of(0, 0, 0, 17, 17, 95, 43, 1, 0, 0, 1, .86, .64, .30) }, 1, [v[0], v[1] - 8.5, v[2]], t * .45 + s); } } }
    if (this.still) put(this.still, ease(clamp((front - 40) / 120))); for (const [k, o] of this.slots) if (o.grow > 0) put(o.b, ease(o.grow), o.b.bob ? Math.sin(t * .6 + k) * o.b.bob * .5 : 0);
    if (pl.gem) { const step = (pl.one ? 420 : 190) * Math.max(1, wo.cam.v / 3), n = Math.max(0, Math.ceil((Z - 12 - this.z0 - 34) / step)); for (const k of this.gems.keys()) if (k < n) this.gems.delete(k); for (let i = n; i <= n + 1; i++) { const z = this.z0 + 34 + i * step; if (z - Z > 260) break; let o = this.gems.get(i); if (!o) this.gems.set(i, o = this.gemAt(i)); put(o.b, ease(clamp((front - (z - Z)) / 60)), pl.gem.name === 'boje' || pl.gem.name === 'dschunke' ? Math.sin(t * .8) * .09 : 0); } }
    for (const m of this.movers) { const p = m.pose(t - this.t0, this); if (p && p[2] - Z < front) put(m.b, ease(clamp((t - this.t0) / 3)), 0, p); }
    if (this.moment) { const m = this.moment, q = t - m.t0; if (m.star) this.star = m.star(q); const keep = [this.z0]; this.z0 = m.ref; const p = m.pose(q); this.z0 = keep[0]; m.b.blink = m.blink; if (p) put(m.b, clamp(Math.min(q, m.dur - q) / 1.5), 0, p); }
    if (this.ride) put(this.ride, 1, 0, null, 2, (t - this.t0) * 1.5);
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

    const X = this.made, on3 = X[0] > 0, amb0 = wo.hor.map((c, i) => c * .55 + [.085, .10, .125][i]), lum = Math.max(...amb0), line = amb0.map(c => c / lum * .30), D = 16, size = Math.min(1.15, 2 * D * tan * asp * .84 / (this.textW / 256)), tp = [cam[0] + f[0] * D, cam[1] + (this.textY + (tall ? .2 * (this.textY > 0) : 0)) * (this.live ? 1 : tall ? 1.6 : 1) + (f[1] * D) * (this.live ? 0 : 1), Z + D, size], sun = this.sunDir(wo), L = this.light, amb = .40 + .60 * L, win = apply(M, [0, 1.7, 5.2]);
    const use = (name, W, H, mir, inside = 0) => { const p = this.program(name), s = p.u; gl.useProgram(p.p); const v = (k, fn, ...a) => s[k] && gl[fn](s[k], ...a);
      v('uVP', 'uniformMatrix4fv', false, VP); v('uObj', 'uniformMatrix4fv', false, inside ? M : ONE); v('uCam', 'uniform3fv', cam); v('uFwd', 'uniform3fv', f); v('uRight', 'uniform3fv', r); v('uSun', 'uniform3fv', sun); v('uRed', 'uniform3fv', RED); for (const k of COLORS) v('u' + k[0].toUpperCase() + k.slice(1), 'uniform3fv', wo[k].map(c => 'hor top amb'.includes(k) ? c * amb : k === 'sunC' ? c * L : c));
      v('uL', 'uniform4fv', lp); v('uLC', 'uniform3fv', lc); v('uBeat', 'uniform4fv', this.beat); v('uGen', 'uniform4fv', X); v('uLine', 'uniform3fv', line); v('uClip', 'uniform2f', (fa + n) / (fa - n), -2 * fa * n / (fa - n)); v('uWin', 'uniform4fv', [...win, wo.win ?? 0]); v('uFill', 'uniform3fv', wo.fill || [0, 0, 0]); v('uStar', 'uniform4fv', this.star || [0, 1, 0, 0]); v('uRoad', 'uniform2fv', wo.road); v('uSnow', 'uniform2fv', wo.snow); v('uMist', 'uniform2fv', wo.mist); v('uGrass', 'uniform2fv', wo.grass); v('uScan', 'uniform2fv', this.scan); v('uRes', 'uniform2f', W, H); v('uKind', 'uniform1i', wo.kind); v('uSurf', 'uniform1i', wo.surface);
      for (const [k, x] of Object.entries({ uTime: t % 7200, uFront: this.front, uRank: wo.room ? 3 : 8.6, uMir: mir, uFogK: wo.fogK, uCloud: wo.cloud, uAurora: wo.aurora, uSign: this.sign, uSignOn: wo.room ? 0 : this.signOn, uTan: tan, uRain: wo.part ? 0 : this.rain, uStorm: this.rain, uFlash: this.flash, uFoam: wo.foam, uAsp: tall ? .5 : 1, uDry: dry || wo.kind === 27 ? 1 : 0, uSwell: this.swell, uWave: wo.wave, uIn: inside && wo.room ? 1 : 0, uFloor: wo.floor || 0, uNear: wo.room ? 5.4 : this.place === PLACES.cockpit ? 1.6 : 0 })) v(k, 'uniform1f', x);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noiseTex); v('uNoise', 'uniform1i', 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.maps[0].tex); v('uMap', 'uniform1i', 2); return v; };
    const things = (W, H, mir, set) => { for (let g = 0; g < GROUPS.length; g++) { const list = set * GROUPS.length + g; if (!K.some(k => k.from[list + 1] > k.from[list])) continue; use('kit' + g, W, H, mir, set > 1 ? 1 : 0); for (const k of K) { const a = k.from[list], c = k.from[list + 1] - a; if (!c) continue; gl.bindVertexArray(k.vao); gl.bindBuffer(gl.ARRAY_BUFFER, k.buf); for (const [l, s, o] of [[2, 3, 0], [3, 3, 12], [4, 4, 24], [5, 4, 40]]) gl.vertexAttribPointer(l, s, gl.FLOAT, false, STRIDE * 4, a * STRIDE * 4 + o); gl.drawArraysInstanced(gl.TRIANGLES, 0, k.verts, c); } } };
    const scene = (W, H, mir) => { gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clearColor(.0028, .0034, .0045, 1); gl.clear(gl.DEPTH_BUFFER_BIT | (on3 ? 0 : gl.COLOR_BUFFER_BIT)); if (!on3) { gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); return; } gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); use('sky', W, H, mir); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      use('land', W, H, mir); gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); if (Y.n) { use('rock', W, H, mir); gl.bindVertexArray(Y.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, Y.verts, Y.n); } things(W, H, mir, 0); if (this.ride && (mir > 0 || !on)) things(W, H, mir, 2); };
    const soft = (W, H, mir) => { gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); things(W, H, mir, 1); if (ng) { gl.blendFunc(gl.ONE, gl.ONE); use('glow', W, H, mir); gl.bindVertexArray(this.glowVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ng); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } };
    const write = (W, H, mir) => { if (this.text.on < .01) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const v = use('text', W, H, mir); gl.disable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.textTex); v('uTex', 'uniform1i', 1); v('uT', 'uniform4fv', tp); v('uOn', 'uniform1f', this.text.on); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.DEPTH_TEST); };
    const mirror = [0, 1, 2, 6].includes(wo.surface); this.odd = !this.odd; if (mirror && X[2] > 0 && !(this.lean && this.odd)) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.ref.fb); scene(this.ref.w, this.ref.h, -1); soft(this.ref.w, this.ref.h, -1); if (!wo.room) write(this.ref.w, this.ref.h, -1); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms || this.main.fb); scene(w, h, 1); if (!this.live) this.drawAtoms(use, w, h, cam, f, tan, tall);
    if (wo.grass[0] && X[1] > 0) { use('grass', w, h, 1); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 5, Math.round((wo.kind === 9 ? 34000 : 22000) * Math.min(1, this.scale + .25))); }
    if (!dry && X[2] > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(wo.surface !== 5); const v = use('water', w, h, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, mirror ? this.ref.tex : this.noiseTex); v('uRef', 'uniform1i', 1); if (wo.wave) { gl.bindVertexArray(this.landVAO); gl.drawElements(gl.TRIANGLES, this.landN, gl.UNSIGNED_INT, 0); } else { gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND); }
    if (X[1] > 0) soft(w, h, 1); if (X[3] > .5 && PARTS[wo.part] && this.rain > .02) { const v = use('part', w, h, 1); v('uPart', 'uniform1i', wo.part); v('uWind', 'uniform1f', .06 + this.hard * .16 + Math.sin(t * .13) * .04); gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor((.1 + this.rain * .9) * PARTS[wo.part])); }
    if (this.ride && X[1] > 0) things(w, h, 1, 3); write(w, h, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    if (this.main.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao0); gl.activeTexture(gl.TEXTURE0); const B = this.mips; let src = this.main;
    { const { p, u: q } = this.program('down'); gl.useProgram(p); gl.uniform1i(q.uA, 0); B.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.fb); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(q.uPx, 1 / src.w, 1 / src.h); gl.uniform1f(q.uFirst, i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = m; }); }
    { const { p, u: q } = this.program('up'); gl.useProgram(p); gl.uniform1i(q.uA, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = B.length - 1; i > 0; i--) { const d = B[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, B[i].tex); gl.uniform2f(q.uPx, 1 / B[i].w, 1 / B[i].h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); }
    { const { p, u: q } = this.program('post'); gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.uniform1i(q.uA, 0); gl.uniform1i(q.uB, 1); gl.uniform1f(q.uTime, t % 60); gl.uniform1f(q.uGain, this.gain); gl.bindTexture(gl.TEXTURE_2D, this.main.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B[0].tex); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }
  drawAtoms(use, w, h, cam, f, tan, tall) {
    const gl = this.gl, g = this.gen, t = this.t, F = 5.2 * (tall ? 1.35 : 1), O = [cam[0] + f[0] * F, cam[1] + f[1] * F + .42, cam[2] + f[2] * F], U = this.atomU || [0, 0, 1, 0], a = this.calm ? .4 : t * .16, c = Math.cos(a), s = Math.sin(a), e = .38 + Math.sin(t * .11) * .12, ce = Math.cos(e), se = Math.sin(e);
    if (g?.aim) { g.aim = false; this.look0 = [f[0] / Math.max(.2, f[2]), 0, 1]; this.fillAtoms(2, this.targets(this.z, this.camX)); this.sendAtoms(); }
    const A = g ? U : [0, .5, .62, 0], ms = this.main.ms; if (ms) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    for (const name of ['atom', 'bond']) { if (name === 'bond' && (!g || !this.bondN)) continue; const v = use(name, w, h, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atomTex); v('uAt', 'uniform1i', 1); v('uA', 'uniform4fv', A); v('uO', 'uniform3fv', O); v('uBase', 'uniform3fv', cam); v('uSpin', 'uniformMatrix3fv', false, [c, s * se, -s * ce, 0, ce, se, s, -c * se, c * ce]); v('uFree', 'uniform1f', this.free); v('uLate', 'uniform1f', g?.late ? 1 : 0); v('uCalm', 'uniform1f', this.calm ? 1 : 0); v('uDot', 'uniform1f', tan * 2 / h * Math.max(1.5, h / 420)); v('uBack', 'uniform1f', 1.3); v('uFew', 'uniform1f', Math.min(.55, 3600 / (this.bondN || 1))); v('uPale', 'uniform1f', g ? step(.30, .06, A[2]) : 0);
      if (name === 'atom') { gl.bindVertexArray(this.vao0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g ? this.stuff.n : Math.min(N, Math.ceil(this.free) + 1)); } else { gl.bindVertexArray(this.bondVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.bondN); } }
    if (ms) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }
}

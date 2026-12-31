// Grundformen des Baukastens. Jede Form passt in einen Würfel mit Kantenlänge 1 um den Nullpunkt.
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((v, i) => v - b[i]), { sin, cos, PI, abs, min, max, sqrt } = Math;
const flat = t => t.flatMap(([a, b, c]) => { const n = norm(cross(sub(b, a), sub(c, a))); return [...a, ...n, ...b, ...n, ...c, ...n]; });
const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
const turn = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 2 * PI, (i + 1) / n * 2 * PI));
// Hülle aus Querschnitten: sec(z) liefert die Punkte einer Seite von unten Mitte bis oben Mitte
const loft = (zs, sec) => { const o = [], S = zs.map(z => { const h = sec(z).map(([x, y]) => [x, y, z]); return [...h, ...h.slice().reverse().map(([x, y]) => [-x, y, z])]; });
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < S[i].length; j++) o.push(...quad(S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j]));
  for (const s of [S[0], S.at(-1)]) for (let j = 1; j + 1 < s.length; j++) o.push([s[0], s[j], s[j + 1]]); return o; };
const line = (p, x) => { for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [a, b] = [p[i - 1], p[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return p.at(-1)[1]; };

const box = (() => { const o = []; for (const a of [0, 1, 2]) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = s * .5; p[(a + 1) % 3] = x * .5; p[(a + 2) % 3] = y * .5; o.push(...p, ...n); } } return o; })();
const tube = (r0, r1, n = 16) => turn(n, (a, b) => { const p = (t, r, y) => [sin(t) * r, y, cos(t) * r], nn = t => norm([sin(t), (r0 - r1) * .5, cos(t)]), v = (t, r, y) => [...p(t, r, y), ...nn(t)];
  const side = [v(a, r0, -.5), v(b, r0, -.5), v(b, r1, .5), v(a, r0, -.5), v(b, r1, .5), v(a, r1, .5)].flat(); const cap = (r, y) => r > .01 ? [[0, y, 0], p(a, r, y), p(b, r, y)].flatMap(q => [...q, 0, Math.sign(y), 0]) : []; return [...side, ...cap(r0, -.5), ...cap(r1, .5)]; }).flat();
const swap = (m, f) => { const o = []; for (let i = 0; i < m.length; i += 6) o.push(...f(m.slice(i, i + 3)), ...f(m.slice(i + 3, i + 6))); return o; };
const octa = k => { let t = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) t.push([[x, 0, 0], [0, y, 0], [0, 0, z]]); for (; k > 0; k--) t = t.flatMap(([a, c, d]) => { const m = (p, q) => norm(p.map((e, i) => e + q[i])), ab = m(a, c), bc = m(c, d), ca = m(d, a); return [[a, ab, ca], [ab, c, bc], [ca, bc, d], [ab, bc, ca]]; }); return t; };
const taper = k => flat([...[[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap(([x, z], i, a) => { const [u, w] = a[(i + 1) % 4], p = (x, y, z) => [x * .5 * (y > 0 ? k : 1), y, z * .5 * (y > 0 ? k : 1)]; return quad(p(x, -.5, z), p(u, -.5, w), p(u, .5, w), p(x, .5, z)); }), ...quad([-.5 * k, .5, -.5 * k], [.5 * k, .5, -.5 * k], [.5 * k, .5, .5 * k], [-.5 * k, .5, .5 * k])]);

// Kantiges Coupé, frei erfunden, in Metern: 1,74 breit, 1,34 hoch, 4,5 lang
const car = (() => { const top = [[-2.25, .60], [-2.19, .90], [-1.62, .95], [-1.0, 1.31], [.16, 1.34], [1.02, .93], [2.08, .76], [2.25, .56]], half = [[-2.25, .80], [-1.9, .86], [1.5, .86], [2.25, .76]];
  return swap(flat(loft([-2.25, -2.19, -1.9, -1.62, -1.32, -1.0, -.4, .16, .45, .74, 1.02, 1.5, 2.08, 2.25], z => { const t = line(top, z), w = line(half, z), b = min(t, .92), r = max(0, (t - .92) / .42); return [[0, .26], [w * .9, .26], [w, .36], [w, .60], [w * .975, b], [w * (.975 - .20 * r), t - .03 * r], [w * (.93 - .22 * r), t], [0, t + .015]]; })), v => v); })();
const inUnit = (m, sx, sy, sz) => { const o = m.slice(); for (let i = 0; i < o.length; i += 6) { o[i] /= sx; o[i + 1] = o[i + 1] / sy - .5; o[i + 2] /= sz; o[i + 3] *= sx; o[i + 4] *= sy; o[i + 5] *= sz; } return o; };
// Schiffsbug mit Deck und Schanzkleid, in Metern; der Betrachter steht bei z = 0 auf dem Deck
const bow = (() => { const w = z => 3.3 * (1 - max(0, (z + 1) / 15.2) ** 2.3), y = z => .55 * (max(0, z) / 14) ** 2, o = [], zs = Array.from({ length: 22 }, (_, i) => -3 + i * 17 / 21);
  for (let i = 0; i < 21; i++) { const [a, b] = [zs[i], zs[i + 1]], A = max(0, w(a)), B = max(0, w(b)), h = .72; o.push(...quad([-A, y(a), a], [A, y(a), a], [B, y(b), b], [-B, y(b), b]));
    for (const s of [-1, 1]) { o.push(...quad([s * A, y(a) - 2.4, a], [s * B, y(b) - 2.4, b], [s * B, y(b) + h, b], [s * A, y(a) + h, a])); const g = .16; o.push(...quad([s * (A + .05), y(a) + h, a], [s * (B + .05), y(b) + h, b], [s * max(0, B - g), y(b) + h, b], [s * max(0, A - g), y(a) + h, a]), ...quad([s * max(0, A - g), y(a) + h, a], [s * max(0, B - g), y(b) + h, b], [s * max(0, B - g), y(b) + h - .09, b], [s * max(0, A - g), y(a) + h - .09, a])); } } return flat(o); })();
// Offenes Boot; lang und schmal gezogen wird daraus eine Gondel
const boat = (() => { const zs = Array.from({ length: 15 }, (_, i) => -.5 + i / 14), W = z => .5 * sqrt(max(0, 1 - abs(z * 2) ** 2.6)), Y = z => .10 + .40 * abs(z * 2) ** 3.2, o = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const [a, b] = [zs[i], zs[i + 1]], p = (z, k) => [[0, -.5, z * .8], [s * W(z) * .75, -.38 + .2 * abs(z), z * .92], [s * W(z), Y(z), z], [s * W(z) * .86, Y(z), z * .985], [s * W(z) * .62, -.22, z * .9], [0, -.24, z * .9]][k]; for (let k = 0; k < 5; k++) o.push(...quad(p(a, k), p(b, k), p(b, k + 1), p(a, k + 1))); } return flat(o); })();
// Bogenbrücke, quer zum Wasser
const arch = (() => { const n = 18, o = [], T = x => .5 - .30 * (x * 2) ** 2, B = x => abs(x) < .40 ? -.5 + .84 * sqrt(1 - (x / .40) ** 2) : -.5; for (let i = 0; i < n; i++) { const a = -.5 + i / n, b = -.5 + (i + 1) / n; for (const z of [-.5, .5]) o.push(...quad([a, B(a), z], [b, B(b), z], [b, T(b), z], [a, T(a), z])); o.push(...quad([a, T(a), -.5], [b, T(b), -.5], [b, T(b), .5], [a, T(a), .5]), ...quad([a, B(a), -.5], [b, B(b), -.5], [b, B(b), .5], [a, B(a), .5])); } return flat(o); })();
const ring = (() => { const o = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 8; j++) { const v = (i, j) => { const a = i / 40 * 2 * PI, b = j / 8 * 2 * PI, n = [cos(a) * cos(b), sin(a) * cos(b), sin(b)]; return [cos(a) * .475 + n[0] * .025, sin(a) * .475 + n[1] * .025, n[2] * .5, ...norm([n[0], n[1], n[2] * .05])]; }; o.push(...v(i, j), ...v(i + 1, j), ...v(i + 1, j + 1), ...v(i, j), ...v(i + 1, j + 1), ...v(i, j + 1)); } return o; })();
const rod = (() => { const o = []; for (let i = 0; i < 12; i++) for (let j = 0; j < box.length; j += 6) { const v = box.slice(j, j + 6); o.push(v[0], v[1], (v[2] + .5) / 12 - .5 + i / 12, ...v.slice(3)); } return o; })();

export const MESHES = {
  box, cyl: tube(.5, .5), cone: tube(.5, .02), ball: octa(3).flat().flatMap(v => [...v.map(x => x * .5), ...v]), pyr: taper(.001), trap: taper(.76),
  roof: flat([...quad([-.5, -.5, -.5], [-.5, -.5, .5], [0, .5, .5], [0, .5, -.5]), ...quad([.5, -.5, -.5], [.5, -.5, .5], [0, .5, .5], [0, .5, -.5]), [[-.5, -.5, -.5], [.5, -.5, -.5], [0, .5, -.5]], [[-.5, -.5, .5], [.5, -.5, .5], [0, .5, .5]]]),
  wheel: swap(tube(.5, .5, 18), ([x, y, z]) => [y, x, z]), beam: swap(tube(.5, .02), ([x, y, z]) => [x, z, .5 - y]),
  quad: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, -.5], [.5, .5], [-.5, .5]].flatMap(([x, y]) => [x, y, 0, 0, 0, -1]),
  car: inUnit(car, 1.74, 1.34, 4.5), bow: inUnit(bow, 1, 1, 1), boat, arch, ring, rod,
};
export const PRIMS = Object.keys(MESHES), CAP = { box: 3200, cyl: 1100, quad: 700, ball: 500, roof: 400, trap: 260, wheel: 440 };
export const rockMesh = octa(3).flat(2);

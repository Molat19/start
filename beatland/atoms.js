// Der Anfang von allem: Jeder Ort besteht zuerst aus seinem Stoff. Atome finden sich, verbinden sich zum Kristall, der Kristall löst sich auf, und jedes Atom fliegt dorthin, wo es im Bild gebraucht wird.
import { rng } from './genres.js';
import { COMMON } from './shaders.js';

export const N = 6400, WIDE = 256;                               // so viele Atome höchstens; vier Bildpunkte je Atom in einer Textur
// Farbe und Größe je Element. Sauerstoff ist in der Chemie rot, das ist hier der rote Punkt im Bild.
const EL = { H: [.82, .84, .86, .17], O: [.86, .060, .042, .29], C: [.10, .105, .115, .28], N: [.22, .36, .62, .28], Si: [.62, .52, .38, .33], Ca: [.66, .70, .68, .40], Na: [.52, .46, .66, .33], Cl: [.42, .56, .44, .43], Fe: [.56, .43, .34, .37], Al: [.52, .55, .60, .34], Mg: [.40, .50, .42, .33] };
const { sqrt, cos, sin, PI, floor, abs, hypot, max, min } = Math;

// Bauplan eines Stoffs: add(Element, x, y, z) für alles im Umkreis, danach werden Nachbarn verbunden
const cells = (n, f) => { for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) f(i, j, k); };
const FCC = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]], TET = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
const diamond = (a, n, f) => cells(n, (i, j, k) => { for (const [x, y, z] of FCC) f((i + x) * a, (j + y) * a, (k + z) * a); });
const chainRot = (x, z, a) => [x * cos(a) - z * sin(a), x * sin(a) + z * cos(a)];
const silica = (add, r, { jit = 0, swap = null } = {}) => { const a = 3.6, q = a / 8, J = () => (r() - .5) * jit; diamond(a, 5, (x, y, z) => { const e = swap?.(r) || 'Si'; add(e, x + J(), y + J(), z + J()); add(swap?.(r) || 'Si', x + 2 * q + J(), y + 2 * q + J(), z + 2 * q + J()); for (const [u, v, w] of TET) add('O', x + u * q + J(), y + v * q + J(), z + w * q + J()); }); };
const water = (add, r, ions) => { const a = 3.3, q = a / 4; diamond(a, 5, (x, y, z) => { for (const [ox, s] of [[0, 0], [q, 1]]) { const j = () => (r() - .5) * .34, X = x + ox + j(), Y = y + ox + j(), Z = z + ox + j(); if (ions && r() < .07) { add(r() < .5 ? 'Na' : 'Cl', X, Y, Z); continue; } add('O', X, Y, Z);
  for (const [u, v, w] of s ? [TET[2], TET[3]] : [TET[0], TET[1]]) { const k = (s ? -1 : 1) * .52 / sqrt(3); add('H', X + u * k, Y + v * k, Z + w * k); } } }); };
const carbonate = (add, r, jit = 0) => { const a = 1.62, J = () => (r() - .5) * jit; cells(10, (i, j, k) => { const x = i * a + J(), y = j * a + J(), z = k * a + J(); if ((i + j + k) & 1) { add('C', x, y, z); const f = ((i + j + k + 101) >> 1) & 1 ? 0 : PI; for (let m = 0; m < 3; m++) { const w = m * 2.0944 + f, c = cos(w) * .56, s = sin(w) * .56; add('O', x + c * .7071 + s * .4082, y - c * .7071 + s * .4082, z - s * .8165); } } else add('Ca', x, y, z); }); };
// Kohlenstoffkette im Zickzack entlang y
const chain = (add, x, y0, z, n, a, side) => { for (let i = 0; i < n; i++) { const s = i & 1 ? .24 : -.24, [cx, cz] = chainRot(s, 0, a), y = y0 + i * .72; add('C', x + cx, y, z + cz); side(i, (el, d, w) => { const [hx, hz] = chainRot(s + Math.sign(s) * d * cos(w), d * sin(w), a); add(el, x + hx, y, z + hz); }, i === 0 || i === n - 1, (el, dy) => add(el, x + cx, y + dy, z + cz)); } };

const BUILD = {
  wasser: (add, r) => water(add, r), meerwasser: (add, r) => water(add, r, true), quarz: (add, r) => silica(add, r), glas: (add, r) => silica(add, r, { jit: .62, swap: r => r() < .14 ? 'Na' : null }),
  sandstein: (add, r) => silica(add, r, { jit: .1, swap: r => r() < .16 ? 'Fe' : null }), basalt: (add, r) => silica(add, r, { jit: .5, swap: r => { const v = r(); return v < .2 ? 'Fe' : v < .38 ? 'Mg' : null; } }), mond: (add, r) => silica(add, r, { jit: .3, swap: r => { const v = r(); return v < .2 ? 'Ca' : v < .48 ? 'Al' : null; } }),
  kalk: (add, r) => carbonate(add, r), beton: (add, r) => { silica((e, x, y, z) => add(x + y * .4 > sin(z * .8) * 2 ? e : null, x, y, z), r, { jit: .35 }); carbonate((e, x, y, z) => add(x + y * .4 <= sin(z * .8) * 2 - .8 ? e : null, x, y, z), r, .25); },
  salz: add => cells(10, (i, j, k) => add((i + j + k) & 1 ? 'Cl' : 'Na', i * 1.12, j * 1.12, k * 1.12)), stahl: (add, r) => cells(8, (i, j, k) => { const a = 1.32; add('Fe', i * a, j * a, k * a); add('Fe', (i + .5) * a, (j + .5) * a, (k + .5) * a); if (r() < .05) add('C', (i + .5) * a, (j + .5) * a, k * a); }),
  silizium: add => { const a = 2.7; diamond(a, 5, (x, y, z) => { add('Si', x, y, z); add('Si', x + a / 4, y + a / 4, z + a / 4); }); },
  eis: add => { const a = 1.95, c = a * 1.633, U = [[a, 0], [a / 2, a * .866]]; cells(7, (i, j, k) => { const X = i * U[0][0] + j * U[1][0], Z = j * U[1][1]; for (const [f, g, h] of [[1 / 3, 1 / 3, 0], [2 / 3, 2 / 3, .5]]) { const x = X + f * U[0][0] + g * U[1][0], z = Z + g * U[1][1], y = (k + h) * c, up = h ? -1 : 1; // Sechsecke in Schichten
    add('O', x, y, z); add('O', x, y + .375 * c, z); add('H', x, y + .14 * c, z); for (let m = 0; m < 3; m++) { const w = m * 2.0944 + (up > 0 ? -PI / 2 : PI / 2) + PI, dx = cos(w) * a * .577, dz = sin(w) * a * .577; if (m) add('H', x + dx * .36, y - .045 * c, z + dz * .36); } } }); },
  zellulose: add => { for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const X = i * 3.5 + (j & 1) * 1.75, Z = j * 3.0; if (hypot(X, Z) > 15) continue; for (let k = -6; k <= 6; k++) { const y = k * 2.7, f = k & 1 ? 1 : -1, at = (e, u, v, d) => { const [x, z] = chainRot(u * f, d, .5 + (i + j) * .3); add(e, X + x, y + v, Z + z); }; for (let m = 0; m < 6; m++) { const w = m * PI / 3 + PI / 6; at(m === 0 ? 'O' : 'C', cos(w) * .78, sin(w) * .78, (m & 1 ? .16 : -.16)); if (m === 2 || m === 3) at('O', cos(w) * 1.5, sin(w) * 1.5, .1); if (m === 5) { at('C', cos(w) * 1.5, sin(w) * 1.5, -.1); at('H', cos(w) * 2, sin(w) * 1.8, .1); } } at('O', 0, 1.36, 0); } } },   // Ketten aus Zuckerringen
  ton: add => { for (let L = -4; L <= 4; L++) { const y0 = L * 3.3; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const X = i * 2.2 + (j & 1) * 1.1 + (L & 1) * .7, Z = j * 1.905; if (hypot(X, y0, Z) > 16) continue; for (const s of [-1, 1]) { const z = Z + s * .635; add('Si', X, y0, z); add('O', X, y0 + .62, z); add('Al', X + .35, y0 + 1.25, z); add('O', X + .35, y0 + 1.85, z); if (s > 0) for (const [u, v] of [[.55, .32], [-.55, .32], [0, -.635]]) add('O', X + u, y0 - .18, z + v); } } } },   // Schichten
  oktan: (add, r) => cells(5, (i, j, k) => { const x = i * 2.6 + (k & 1) * 1.3, z = k * 2.3, y = j * 7.6 + (i & 1) * 3.8, a = (i * 5 + k * 3 + j) * 1.1; chain(add, x, y - 2.5, z, 8, a, (n, put, end, cap) => { put('H', .5, .95); put('H', .5, -.95); if (end) cap('H', n ? .52 : -.52); }); }),
  vinyl: add => { for (let i = -6; i <= 6; i++) for (let k = -6; k <= 6; k++) chain(add, i * 2.7 + (k & 1) * 1.35, -12, k * 2.4, 34, (i * 3 + k * 5) * .8, (n, put) => { put(n & 1 ? 'H' : 'Cl', n & 1 ? .5 : .82, .9); put('H', .5, -.95); }); },
  koffein: add => { const M = [['C', 0, 0], ['N', 1.21, .7], ['C', 1.21, 2.1], ['N', 0, 2.8], ['C', -1.21, 2.1], ['C', -1.21, .7], ['N', -2.5, 2.55], ['C', -3.25, 1.4], ['N', -2.5, .28], ['O', 0, -1.22], ['O', 2.28, 2.72], ['C', 2.45, 0], ['C', 0, 4.27], ['C', -3.0, 3.93], ['H', -4.33, 1.4], ['H', 3.0, .75], ['H', 2.9, -.75], ['H', .95, 4.7], ['H', -.95, 4.7], ['H', -4.0, 4.1], ['H', -2.45, 4.7]]; cells(4, (i, j, k) => { if (abs(i) > 3 || abs(k) > 3) return; for (let h = 0; h < 2; h++) { const y = (j * 2 + h) * 2.05, a = (j * 2 + h) * .55 + i * 1.3 + k * 2.1; for (const [e, u, v] of M) { const [x, z] = chainRot((u + .5) * .72, (v - 1.6) * .72, a); add(e, i * 6.6 + (k & 1) * 3.3 + x, y, k * 5.8 + z); } } }); },
  luft: (add, r) => cells(9, () => 0) || cells(8, (i, j, k) => { const J = () => (r() - .5) * 1.5, x = i * 2.1 + J(), y = j * 2.1 + J(), z = k * 2.1 + J(), w = r() * 6.283, u = r() * 2 - 1, q = sqrt(1 - u * u) * .34, e = r() < .22 ? 'O' : 'N'; add(e, x + cos(w) * q, y + u * .34, z + sin(w) * q); add(e, x - cos(w) * q, y - u * .34, z - sin(w) * q); }),
};
const FORM = { wasser: 'H₂O', meerwasser: 'H₂O + NaCl', quarz: 'SiO₂', glas: 'SiO₂ + Na₂O', sandstein: 'SiO₂ + Fe₂O₃', basalt: 'SiO₂ + FeO + MgO', mond: 'CaAl₂Si₂O₈', kalk: 'CaCO₃', beton: 'CaCO₃ + SiO₂', salz: 'NaCl', stahl: 'Fe + C', silizium: 'Si', eis: 'H₂O', zellulose: 'C₆H₁₀O₅', ton: 'Al₂Si₂O₅(OH)₄', oktan: 'C₈H₁₈', vinyl: 'C₂H₃Cl', koffein: 'C₈H₁₀N₄O₂', luft: 'N₂ + O₂' };
// Woraus ein Ort gemacht ist: [Bauplan, gesprochener Name]
export const STUFF = {
  regen: ['wasser', 'Wasser'], hochland: ['quarz', 'Quarz'], nebelmeer: ['luft', 'Luft'], felstuerme: ['sandstein', 'Sandstein'], karst: ['kalk', 'Kalkstein'], canyon: ['sandstein', 'Sandstein'], vulkan: ['basalt', 'Basalt'], eis: ['eis', 'Eis'], polarnacht: ['luft', 'Luft'],
  wasserfall: ['wasser', 'Wasser'], herbstfluss: ['zellulose', 'Holz'], strand: ['basalt', 'Basalt'], lagune: ['kalk', 'Koralle'], ozean: ['meerwasser', 'Meerwasser'], schiff: ['meerwasser', 'Meerwasser'], leuchtturm: ['meerwasser', 'Meerwasser'], tiefsee: ['meerwasser', 'Meerwasser'],
  wald: ['zellulose', 'Holz'], riesenwald: ['zellulose', 'Holz'], torii: ['zellulose', 'Holz'], wueste: ['quarz', 'Quarzsand'], salzsee: ['salz', 'Salz'], grasland: ['zellulose', 'Zellulose'], terrassen: ['ton', 'Lehm'], mond: ['mond', 'Mondgestein'],
  landstrasse: ['wasser', 'Wasser'], autobahn: ['stahl', 'Stahl'], kuestenstrasse: ['meerwasser', 'Meerwasser'], cockpit: ['oktan', 'Benzin'], aussicht: ['luft', 'Luft'], tankstelle: ['oktan', 'Benzin'],
  studiofjord: ['zellulose', 'Holz'], studiostadt: ['glas', 'Glas'], studiokeller: ['ton', 'Ziegel'], huette: ['zellulose', 'Holz'], plattenladen: ['vinyl', 'Vinyl'], spaeti: ['koffein', 'Koffein'],
  tokio: ['silizium', 'Silizium'], hongkong: ['glas', 'Glas'], newyork: ['stahl', 'Stahl'], paris: ['kalk', 'Kalkstein'], london: ['ton', 'Ziegel'], berlin: ['beton', 'Beton'], hamburg: ['wasser', 'Wasser'], amsterdam: ['wasser', 'Wasser'], venedig: ['glas', 'Muranoglas'], santorini: ['kalk', 'Kalk'], istanbul: ['kalk', 'Marmor'], marrakesch: ['ton', 'Lehm'], kairo: ['kalk', 'Kalkstein'], dubai: ['glas', 'Glas'], stadt: ['beton', 'Beton'],
};
export const label = place => { const [s, n] = STUFF[place]; return `${n.toUpperCase()}   ${FORM[s]}`; };

// Welche Paare sich verbinden und bis zu welchem Abstand. Schwache Brücken (Wasser) werden gestrichelt.
const STRONG = { 'H-O': .62, 'C-H': .72, 'C-C': 1.16, 'C-N': 1.16, 'C-O': 1.02, 'O-Si': 1.06, 'Al-O': 1.06, 'Fe-O': 1.0, 'Mg-O': 1.0, 'N-N': .8, 'O-O': .75, 'Si-Si': 1.2, 'Cl-Na': 1.16, 'Fe-Fe': 1.2, 'C-Cl': 1.0, 'Na-O': .95, 'Ca-O': 1.42, 'Al-Al': 0 }, WEAK = { 'H-O': 1.15 };
const store = new Map();
export function matter(id, count = N) {
  const key = id + count; if (store.has(key)) return store.get(key); const r = rng(id.length * 7919 + id.charCodeAt(0)), a = []; BUILD[id]((e, x, y, z) => { if (e) a.push([hypot(x, y, z), e, x, y, z]); }, r);
  a.sort((p, q) => p[0] - q[0]); const [, , cx, cy, cz] = a[0]; for (const p of a) { p[2] -= cx; p[3] -= cy; p[4] -= cz; p[0] = hypot(p[2], p[3], p[4]); } a.sort((p, q) => p[0] - q[0]); a.length = min(a.length, count);   // das erste Atom sitzt genau in der Mitte
  const grid = new Map(), G = 1.25, h = (x, y, z) => (floor(x / G) + 64) * 16384 + (floor(y / G) + 64) * 128 + floor(z / G) + 64; a.forEach((p, i) => { const k = h(p[2], p[3], p[4]); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  const bonds = [], deg = new Uint8Array(a.length); a.forEach((p, i) => { for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) for (const j of grid.get(h(p[2] + u * G, p[3] + v * G, p[4] + w * G)) || []) if (j < i) { const q = a[j], d = hypot(p[2] - q[2], p[3] - q[3], p[4] - q[4]), k = p[1] < q[1] ? p[1] + '-' + q[1] : q[1] + '-' + p[1]; if (d < (STRONG[k] || 0)) { bonds.push(j, i, 1); deg[i]++; deg[j]++; } else if (/wasser|eis/.test(id) && d < (WEAK[k] || 0)) bonds.push(j, i, 0); } });
  const o = { n: a.length, R: a.at(-1)[0], pos: new Float32Array(a.length * 4), col: new Float32Array(a.length * 4), bonds: new Float32Array(bonds) }; a.forEach((p, i) => { const e = EL[p[1]]; o.pos.set([p[2], p[3], p[4], e[3]], i * 4); o.col.set([e[0], e[1], e[2], p[1] === 'O' ? 1 : 0], i * 4); }); store.set(key, o); return o;
}
// Atome, die im Leeren schweben, bevor jemand etwas gesagt hat: Nummer null in der Mitte, die anderen drumherum (relativ zur Kamera)
export const adrift = (() => { const r = rng(4711), a = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const f = i ? 4.2 + r() * r() * 9 : 5.2, u = i ? (r() * 2 - 1) * .62 * f : 0, v = i ? (r() * 2 - 1) * .32 * f + .35 : .42; a.set([u, v, f, r()], i * 4); } return a; })();

// ---- Shader ----
const PLACE = `uniform highp sampler2D uAt; uniform vec4 uA; uniform vec3 uO,uBase; uniform mat3 uSpin; uniform float uFree,uLate,uCalm,uDot,uPale,uFew;
vec4 A(int i,int k){ int j=i*4+k; return texelFetch(uAt,ivec2(j&255,j>>8),0); }
float sm(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
vec3 tone(vec4 k,float rn,float fl){ vec3 p=uLine*.75+.05*k.rgb; float keep=k.a>.5&&rn<.10?1.:0.; return mix(k.rgb,p,max(uPale,sm(fl*3.))*(1.-keep)*.92); }
// uA: Sammeln, sichtbarer Radius im Kristall, Maßstab, Auflösen
vec3 atom(int i, out float size, out float on, out float fly){ vec4 s=A(i,0), p=A(i,1), t=A(i,2); float rn=s.w, r=length(p.xyz), g=sm(uA.x*1.5-rn*.5), lat=smoothstep(uA.y+.5,uA.y-.5,r);
  vec3 f=uBase+uRight*s.x*step(uLate,.5)+vec3(0.,s.y*step(uLate,.5),0.)+uFwd*s.z*step(uLate,.5); if(uLate>.5) f=s.xyz; else f+=vec3(sin(uTime*.31+rn*41.),sin(uTime*.23+rn*97.),0.)*.16*step(.5,float(i));
  vec3 l=uO+uSpin*p.xyz*uA.z, a=mix(f,l,g); vec3 sw=cross(vec3(0.,1.,0.),l-f); a+=sw*g*(1.-g)*.55*(1.-uCalm);
  float fr=uLate>.5?smoothstep(0.,.18,uA.x*1.3-rn*.25):smoothstep(float(i),float(i)+1.,uFree); on=mix(fr,lat,g);
  float dT=length(t.xyz-uCam); fly=t.w<.5?sm(uA.w*2.5):sm(uA.w*1.75-rk(dT)*.60-rn*(t.w<1.5?.03:.2)); if(uCalm>.5&&t.w>.5){ on*=1.-fly; fly=0.; }
  vec3 w=mix(a,t.xyz,t.w<.5?0.:fly); w.y+=fly*(1.-fly)*(1.2+dT*.10)*step(.5,t.w); float d=length(w-uCam); size=mix(p.w*mix(mix(.34,uA.z,step(.5,uLate)),uA.z,g),d*uDot,t.w<.5?0.:sm(fly*1.4));
  if(t.w<.5) on*=1.-fly; else if(t.w<2.5) on*=1.-gph(uGen.y,t.xyz)*fly; else on*=1.-smoothstep(.2,.9,uGen.w); return w; }
`;
export const SHADERS = {
  atom: [COMMON + PLACE + `out vec2 u; flat out vec3 c; flat out float ox,rad,dist,fl;
  void main(){ float size,on; int i=gl_InstanceID; vec3 w=atom(i,size,on,fl); vec4 k=A(i,3); float rn=A(i,0).w; c=tone(k,rn,fl); ox=k.a>.5&&rn<.10?1.:k.a*(1.-max(uPale,sm(fl*3.))); u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; if(i==0&&uLate<.5) size*=1.+.10*uBeat.x+.05*sin(uTime*1.7)*(1.-uA.x); rad=size*sqrt(on); if(on<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
    vec3 V=normalize(uCam-w), R=normalize(cross(vec3(0.,1.,0.),V)), U=cross(V,R); dist=length(w-uCam); w+=(R*u.x+U*u.y)*rad*1.02; gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in vec2 u; flat in vec3 c; flat in float ox,rad,dist,fl; out vec4 o; uniform vec3 uO; uniform float uBack;
  void main(){ float r2=dot(u,u), e=fwidth(r2); float al=smoothstep(1.+e*.5,1.-e*.8,r2); if(al<.02) discard; float z=sqrt(max(0.,1.-r2)); vec3 n=vec3(u/max(1.,sqrt(r2)),z); float d=dist-z*rad, L=max(dot(n,normalize(vec3(-.45,.75,.55))),0.), rim=pow(1.-z,2.5), H=pow(max(dot(n,normalize(vec3(-.30,.55,.78))),0.),40.);
    vec3 q=c*(.05+.72*L)+uLine*rim*.30+vec3(H*.16)+c*ox*.16*(.6+.8*uBeat.x); q*=mix(1.,.16,smoothstep(-uBack,uBack*1.1,dist-length(uO-uCam))*(1.-fl)); vec3 dotc=mix(uLine*1.25+.03,c*1.5,ox); q=mix(q,dotc,smoothstep(.55,1.,fl));
    gl_FragDepth=clamp(.5*(uClip.x+uClip.y/d)+.5,0.,1.); o=vec4(q,al); }`],
  bond: [COMMON + PLACE + `layout(location=0) in vec3 aB; out vec2 u; flat out vec3 ca,cb; flat out float al,kind,fl,len; out float dist;
  void main(){ float sa,sb,oa,ob,fa,fb; int i=int(aB.x),j=int(aB.y); vec3 a=atom(i,sa,oa,fa), b=atom(j,sb,ob,fb); vec4 ka=A(i,3),kb=A(j,3); float ta=A(i,2).w,tb=A(j,2).w; ca=tone(ka,A(i,0).w,0.); cb=tone(kb,A(j,0).w,0.); kind=aB.z; fl=max(fa,fb); u=vec2(gl_VertexID&1,(gl_VertexID>>1)*2-1);
    vec3 d=b-a; float L=length(d), g=min(sm(uA.x*1.5-A(i,0).w*.5),sm(uA.x*1.5-A(j,0).w*.5)); al=smoothstep(.35,.95,min(oa,ob))*smoothstep(.985,1.,g); bool net=ta==1.&&tb==1.; float dc=length(mix(a,b,.5)-uCam); bool some=h12(aB.xy)<uFew; al*=mix(1.,net&&some?smoothstep(.62,.26,L/dc)*.75*exp(-dc*.006):0.,sm(fl*2.5)); if(kind<.5) al*=1.-sm(fl*3.); if(al<.01){ gl_Position=vec4(2.,2.,2.,1.); return; }
    d/=max(L,1e-4); len=L/max(uA.z,.001); a+=d*sa*.86*(1.-fl); b-=d*sb*.86*(1.-fl); vec3 w=mix(a,b,u.x), s=normalize(cross(d,w-uCam)); dist=length(w-uCam); float wd=mix(max(uA.z*(kind>.5?.085:.035),dist*uDot*.42),dist*uDot*.30,sm(fl*1.5)); w+=s*u.y*wd; dist-=wd; gl_Position=uVP*vec4(w,1.); }`,
  COMMON + `in vec2 u; flat in vec3 ca,cb; flat in float al,kind,fl,len; in float dist; out vec4 o; uniform vec3 uO; uniform float uBack;
  void main(){ float y=abs(u.y), z=sqrt(max(0.,1.-y*y)); if(kind<.5&&fract(u.x*4.)>.5) discard; vec3 c=mix(ca,cb,smoothstep(.49,.51,u.x))*.45+.05; c=c*(.16+.84*z)+uLine*.06; if(kind<.5) c=uLine*.45+.05; c*=mix(1.,.16,smoothstep(-uBack,uBack*1.1,dist-length(uO-uCam))*(1.-fl)); vec3 lc=uLine*.95; lc=mix(lc,uRed*1.1,.10*fl*(1.-fl)*4.); c=mix(c,lc,clamp(fl*2.,0.,1.));
    gl_FragDepth=clamp(.5*(uClip.x+uClip.y/dist)+.5,0.,1.); o=vec4(c,al); }`],
};

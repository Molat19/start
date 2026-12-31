// Ein Genre bestimmt den Sound, das Zeichen am Himmel (sign), passende Welten und wie das Regenland aussieht.
// shape: [Grat 0..1, Höhe, Terrassen 0..1, Stufenhöhe]
export const GENRES = {
  trap: {
    name: 'Trap', bpm: 140, swing: 0, worlds: ['regen', 'wueste', 'mond', 'stadt'],
    scales: ['moll', 'harm'], prog: [[0, 0, 5, 4], [0, 5, 3, 4], [0, 0, 5, 6]],
    look: { fog: [.036, .024, .031], top: [.004, .003, .008], neon: [1, .06, .09], neon2: [1, .3, .2],
      shape: [1, 30, 0, 1], rain: .55, sign: 0, things: ['mast', 'ring', 'slab', 'strand', 'gate'] },
  },
  darktrap: {
    name: 'Dark Trap', bpm: 130, swing: 0, worlds: ['regen', 'wald', 'vulkan', 'eis'],
    scales: ['phryg'], prog: [[0, 0, 1, 0], [0, 0, 5, 1], [0, 0, 0, 1]],
    look: { fog: [.020, .019, .024], top: [.001, .001, .003], neon: [.95, 0, .03], neon2: [.8, .02, .06],
      shape: [1, 46, 0, 1], rain: .95, sign: 1, things: ['strand', 'mast', 'strand', 'slab'] },
  },
  drill: {
    name: 'Drill', bpm: 142, swing: 0, worlds: ['stadt', 'regen', 'eis', 'vulkan'],
    scales: ['harm', 'phryg'], prog: [[0, 0, 5, 4], [0, 0, 1, 0], [0, 5, 0, 4]],
    look: { fog: [.026, .040, .054], top: [.003, .005, .010], neon: [1, .04, .07], neon2: [.45, .75, 1],
      shape: [.35, 27, .92, 3.4], rain: .8, sign: 2, things: ['lamp', 'slab', 'lamp', 'gate', 'lamp'] },
  },
  house: {
    name: 'House', bpm: 124, swing: .16, worlds: ['wueste', 'tiefsee', 'wald', 'stadt'],
    scales: ['moll', 'dor'], prog: [[0, 3, 6, 2], [0, 5, 2, 6], [0, 0, 3, 4]],
    look: { fog: [.105, .034, .058], top: [.012, .006, .030], neon: [1, .16, .13], neon2: [1, .5, .16],
      shape: [0, 20, 0, 1], rain: .25, sign: 3, things: ['ring', 'mast', 'ring', 'gate'] },
  },
  techno: {
    name: 'Techno', bpm: 134, swing: 0, worlds: ['vulkan', 'stadt', 'mond', 'tiefsee'],
    scales: ['phryg', 'moll'], prog: [[0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 5, 5]],
    look: { fog: [.015, .012, .016], top: [.001, .000, .002], neon: [1, .01, .03], neon2: [1, .8, .78],
      shape: [.2, 34, 1, 7], rain: .45, sign: 4, things: ['slab', 'gate', 'strand', 'slab', 'gate'] },
  },
};

// Zufall mit festem Startwert: derselbe Satz ergibt immer dieselbe Landschaft und denselben Beat.
export function hash(str) {
  let h = 2166136261;
  for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

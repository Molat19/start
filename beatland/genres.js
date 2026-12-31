// Ein Genre bestimmt den Sound, das Zeichen am Himmel (sign) und passende Welten.
export const GENRES = {
  trap: {
    name: 'Trap', bpm: 140, swing: 0, worlds: ['regen', 'newyork', 'autobahn', 'canyon', 'studiostadt', 'hongkong', 'nebelmeer'],
    scales: ['moll', 'harm'], prog: [[0, 0, 5, 4], [0, 5, 3, 4], [0, 0, 5, 6]],
    look: { rain: .55, sign: 0 },
  },
  darktrap: {
    name: 'Dark Trap', bpm: 130, swing: 0, worlds: ['wald', 'stadt', 'vulkan', 'studiokeller', 'leuchtturm', 'cockpit', 'torii'],
    scales: ['phryg'], prog: [[0, 0, 1, 0], [0, 0, 5, 1], [0, 0, 0, 1]],
    look: { rain: .95, sign: 1 },
  },
  drill: {
    name: 'Drill', bpm: 142, swing: 0, worlds: ['london', 'strand', 'tankstelle', 'hamburg', 'eis', 'spaeti', 'schiff'],
    scales: ['harm', 'phryg'], prog: [[0, 0, 5, 4], [0, 0, 1, 0], [0, 5, 0, 4]],
    look: { rain: .8, sign: 2 },
  },
  house: {
    name: 'House', bpm: 124, swing: .16, worlds: ['lagune', 'kuestenstrasse', 'santorini', 'paris', 'grasland', 'plattenladen', 'salzsee'],
    scales: ['moll', 'dor'], prog: [[0, 3, 6, 2], [0, 5, 2, 6], [0, 0, 3, 4]],
    look: { rain: .25, sign: 3 },
  },
  techno: {
    name: 'Techno', bpm: 134, swing: 0, worlds: ['berlin', 'mond', 'tokio', 'polarnacht', 'autobahn', 'tiefsee', 'dubai'],
    scales: ['phryg', 'moll'], prog: [[0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 5, 5]],
    look: { rain: .45, sign: 4 },
  },
  rock: {
    name: 'Rock', bpm: 116, swing: 0, worlds: ['canyon', 'studiokeller', 'landstrasse', 'hochland', 'stadt', 'vulkan', 'tankstelle'],
    scales: ['moll', 'dor'], prog: [[0, 5, 2, 6], [0, 3, 5, 6], [0, 0, 5, 6], [0, 6, 5, 6], [0, 2, 3, 5]],
    look: { rain: .4, sign: 1 },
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

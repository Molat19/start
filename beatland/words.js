// Macht aus Sprache Spuren im Loop. Man nennt einzelne Sounds („tiefe Kick“, „Geige mit Hall“), jeder wird eine eigene Spur. Läuft ohne Internet.
import { GENRES, hash, rng, clamp } from './genres.js';
import { WORLDS, WORLD_IDS, KINDS } from './worlds.js';
import { CAST, SAY, ROLE_BY_GROUP } from './klaenge.js';
import { DRUMS, pattern, gridOf, notesOf } from './loop.js';
import { fit } from './teile.js';

export const MAX = 12;
export const START = { layers: [], next: 1, style: null, world: 'regen', picked: false, seen: [], bpm: 140, hard: .35, dark: .4, vol: .9, tone: 0, swing: null, seed: 1, salt: 0, playing: false, loop: '' };
// Orte, die auch mit wenigen Teilen schon schön sind. Hier fängt es an, wenn niemand einen Ort nennt.
export const FIRST = ['regen', 'hochland', 'karst', 'felstuerme', 'strand', 'lagune', 'wasserfall', 'eis', 'herbstfluss', 'leuchtturm', 'canyon', 'terrassen', 'grasland', 'santorini'];

// Spracherkennung schreibt "Trap" gern als "Trapp" oder "Treppe" und "House" als "Haus".
const GENRE_WORDS = [
  ['darktrap', /\b(dark\s*-?trapp?|(dunkl|düster|finster)\w*\s+trapp?|phonk)\b/], ['trap', /\b(trapp?|treppe)\b/], ['drill', /\b(drill?|thrill)\b/], ['house', /\b(house|haus|deephouse)\b/],
  ['techno', /\b(techno|tekk?no|tekk?|rave)\b/], ['rock', /\b(rock|(hard|indie|punk|post|blues|glam)rock|heavy\s*metal|metal|punk\w*|grunge)\b/],
];
export const tokens = t => t.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(Boolean);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1), proper = s => s.toLowerCase().split(/(?<=[- ])/).map(cap).join('');

// ---- Was es alles gibt ----
const D = (re, name, role, inst = 'lab', o = {}) => ({ re, name, role, inst: inst.split(' '), ...o });
const BASIC = [
  D(/bass\s?-?\s?drums?|kick\s?-?\s?drums?|kicks?|kik|kicker|bumm+|große trommel/, 'Kick', 'kick'), D(/snare\s?-?\s?drums?|snares?|snär|kleine trommel|schnarrtrommel|tschak+/, 'Snare', 'snare'),
  D(/hände\s?klatschen|klatschen|klatscher/, 'Klatschen', 'clap', 'klatschen'), D(/hand\s?-?\s?claps?|claps?|kläpp?s?/, 'Clap', 'clap'),
  D(/(offene[rsn]?|open|off)\s?-?\s?(hi|high|hai)?\s?-?\s?hats?/, 'Offene Hi-Hat', 'open'), D(/(hi|high|hai)\s?-?\s?hats?|hihats?|hats?|tss+|ts ts/, 'Hi-Hats', 'hat'), D(/ride(\s?-?\s?becken)?/, 'Ride-Becken', 'ride'), D(/crash(\s?-?\s?becken)?|becken|tusch/, 'Becken', 'crash'),
  D(/rim\s?-?\s?shots?|rims?|klick\w*|sticks?/, 'Rimshot', 'rim'), D(/(floor|low|high)?\s?-?\s?toms?(\s?-?\s?toms?)?/, 'Toms', 'tom'), D(/shaker|rasseln?|maracas|tamburin|schellen\w*/, 'Shaker', 'shaker', 'rasseln lab'), D(/kuhglocken?|cow\s?bells?|triangel|metallisch\w*/, 'Metall', 'perc', 'metall'), D(/percussions?|perkussion/, 'Percussion', 'perc', '?perc'),
  D(/808(er)?s?(\s?-?\s?bass)?|acht\s?null\s?acht|sub\s?-?\s?bass|subs?|wumms+/, '808', 'bass', '808'), D(/acid(\s?-?\s?(bass|line))?|303/, 'Acid-Bass', 'bass', 'acid'), D(/synth\s?-?\s?bass/, 'Synthbass', 'bass', 'lab synthbass1 synthbass2 synthbass4'), 
  D(/(zerr|metal|rock|power)\s?-?\s?gitarren?|gitarren?\s?-?\s?riffs?|riffs?/, 'Gitarrenriff', 'riff', 'hofner'),
  D(/akkorde?|chords?|stabs?/, 'Akkorde', 'chords', '?keys'), D(/arpeggi\w*|arps?/, 'Arpeggio', 'arp', 'lab rechteck'), D(/melodien?|melody|lead/, 'Melodie', 'lead', '?lead'), D(/plucks?/, 'Pluck', 'arp', 'lab'),
  // Geräusche
  D(/regen(rauschen|tropfen)?|geprassel/, 'Regen', 'amb', 'regen'), D(/meeres\s?rauschen|wellen(rauschen)?|brandung|(?<!(?:am|ans|im|ins|zum|übers|überm|vorm)\s)meer/, 'Meeresrauschen', 'amb', 'meer'), D(/wind(rauschen|geräusch\w*)?|sturm(wind)?/, 'Wind', 'amb', 'wind'), D(/grillen(zirpen)?|zirpen/, 'Grillen', 'amb', 'grillen'),
  D(/vinyl\w*|(schall)?platten\s?knistern|knistern|knacksen|rauschen/, 'Vinyl-Knistern', 'amb', 'vinyl'), D(/(lager|kamin)\s?feuer|feuerknistern/, 'Lagerfeuer', 'amb', 'feuer'), D(/donner(grollen|schlag)?|gewitter|blitze?/, 'Donner', 'shot', 'donner'), D(/vögel|vogel\w*|zwitschern/, 'Vögel', 'shot', 'voegel'),
  D(/herzschlag|herzklopfen|herz/, 'Herzschlag', 'shot', 'herz'), D(/uhr(ticken)?|ticken|tick\s?tack|wecker/, 'Uhrticken', 'shot', 'uhr'), D(/windspiele?|glockenwind/, 'Windspiel', 'shot', 'windspiel'), D(/gongs?/, 'Gong', 'shot', 'gongs'), D(/wusch+|swoosh|whoosh|risers?|anstieg/, 'Wusch', 'shot', 'wusch'), D(/kino\s?(schlag|hit|boom)?|booms?/, 'Kinoschlag', 'shot', 'kino'),
  D(/(solo\s?)?stimmen?|vocals?|gesang|summen/, 'Stimme', 'lead', 'solostimme'),
];
const KIT = [[/(echte[sn]?|akustische[sn]?|live|rock)\s?-?\s?(schlagzeug|drums?|trommeln)/, 'halle proberaum jazzclub garage stadion'], [/(jazz|besen)\s?-?\s?(schlagzeug|drums?)/, 'jazzclub'], [/marsch\s?-?\s?(trommeln?|kapelle|drums?)/, 'marsch'], [/808\s?-?\s?(drums?|schlagzeug)/, 'gmkit25'], [/909(er)?s?(\s?-?\s?(drums?|schlagzeug))?/, 'klub'], [/schlagzeug|drums?|drum\s?-?\s?(set|kit|computer|machine)|trommeln|rhythmusmaschine/, 'lab']];
const TONAL = SAY.filter(s => s.role && !['KLATSCHEN', 'RASSELN', 'ACID-BASS', 'SYNTHBASS'].includes(s.name)).map(s => ({ re: new RegExp(s.src, 'u'), name: proper(s.name), role: s.role, inst: s.ids }));
const BASS = D(/bass|bässe/, 'Bass', 'bass', '?bass');
const wall = re => new RegExp(`(?<![\\p{L}\\p{N}])(?:${re.source})(?![\\p{L}\\p{N}])`, 'gu');
const DEFS = [...BASIC.slice(0, 1), ...KIT.map(([re, ids]) => D(re, 'Schlagzeug', 'kit', ids)), ...TONAL.filter(d => d.role === 'bass'), ...BASIC.slice(1, 17), ...TONAL.filter(d => d.role !== 'bass'), ...BASIC.slice(17), BASS].map(d => ({ ...d, find: wall(d.re) }));
// Namen aus dem Klangverzeichnis, damit man auch „Taishōgoto“ oder „Regentropfen“ sagen kann
let names = [];
export const learn = list => { names = list.filter(e => ['inst', 'kit', 'perc'].includes(e.a) && e.n.length > 3).map(e => ({ ...fromEntry(e), find: wall(new RegExp(tokens(e.n.replace(/[,.&+]/g, ' ')).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(?: und)* '), 'u')) })).sort((a, b) => b.name.length - a.name.length); };
export const fromEntry = e => ({ name: e.n, role: e.a === 'kit' ? 'kit' : e.a === 'perc' ? e.id === 'rasseln' ? 'shaker' : e.id === 'klatschen' ? 'clap' : 'perc' : ROLE_BY_GROUP[e.g] || 'lead', inst: [e.id] });
export const KNOWN = [...new Set(DEFS.map(d => d.name))];         // für Claude: was es hier an Sounds gibt
// Für die Klangliste zum Antippen
export const MENU = { Schlagzeug: BASIC.slice(0, 10).filter(d => d.name !== 'Klatschen'), 'Tiefe Töne': [BASIC.find(d => d.name === '808'), BASIC.find(d => d.name === 'Acid-Bass'), BASIC.find(d => d.name === 'Synthbass')], 'Aus dem Rechner': ['Akkorde', 'Arpeggio', 'Melodie', 'Gitarrenriff'].map(n => BASIC.find(d => d.name === n)), 'Geräusche': BASIC.filter(d => ['amb', 'shot'].includes(d.role)) };

// Eigenschaften: [Wort, Wirkung]. In der Steigerung („tiefer“) ändern sie eine Spur, die schon läuft.
const FEEL = [
  [/tief(e[rsnm]?)?|dumpf(e[rsnm]?)?/, { pitch: -1 }], [/hoh(e[rsnm]?)|hoch/, { pitch: 1 }], [/dunkle[rsnm]?|dunkel|düster(e[rsnm]?)?|warm(e[rsnm]?)?|finster(e[rsnm]?)?/, { dark: 1 }], [/hell(e[rsnm]?)?|klar(e[rsnm]?)?|strahlend(e[rsnm]?)?/, { dark: -1 }],
  [/hart(e[rsnm]?)?|verzerrt(e[rsnm]?)?|dreckig(e[rsnm]?)?|aggressiv(e[rsnm]?)?|fett(e[rsnm]?)?|brutal(e[rsnm]?)?|krass(e[rsnm]?)?|dick(e[rsnm]?)?/, { hard: 1 }], [/weich(e[rsnm]?)?|sanft(e[rsnm]?)?|zart(e[rsnm]?)?/, { hard: -1 }],
  [/schnell(e[rsnm]?)?|rollend(e[rsnm]?)?|hektisch(e[rsnm]?)?|dicht(e[rsnm]?)?/, { speed: 1 }], [/langsam(e[rsnm]?)?|ruhig(e[rsnm]?)?|sparsam(e[rsnm]?)?|spärlich(e[rsnm]?)?|einzelne[rsnm]?|wenige?/, { speed: -1 }],
  [/kurz(e[rsnm]?)?|knackig(e[rsnm]?)?|abgehackt(e[rsnm]?)?/, { len: -1 }], [/lang(e[rsnm]?)?|gezogen(e[rsnm]?)?/, { len: 1 }], [/trocken(e[rsnm]?)?/, { room: -1 }], [/(mit|viel)\s+(viel\s+)?hall|hallig(e[rsnm]?)?|weit(e[rsnm]?)?|fern(e[rsnm]?)?/, { room: 1 }], [/mit\s+(viel\s+)?(echo|delay)/, { echo: 1 }],
  [/leise[rsnm]?|dezent(e[rsnm]?)?/, { vol: .62 }], [/laut(e[rsnm]?)?/, { vol: 1.35 }], [/echte?[rsnm]?|akustische?[rsnm]?/, { real: 1 }],
].map(([re, f]) => [wall(re), f]);
const MORE = [[/tiefer/, { pitch: -1 }], [/höher/, { pitch: 1 }], [/dunkler|düsterer|wärmer/, { dark: 1 }], [/heller|klarer/, { dark: -1 }], [/härter|dreckiger|aggressiver|krasser|brutaler/, { hard: 1 }], [/weicher|sanfter/, { hard: -1 }], [/schneller|dichter|mehr noten/, { speed: 1 }], [/langsamer|ruhiger|weniger noten/, { speed: -1 }],
  [/kürzer/, { len: -1 }], [/länger/, { len: 1 }], [/mehr (hall|raum)|halliger/, { room: 1 }], [/(weniger|kein|ohne) (hall|raum)|trockener/, { room: -1 }], [/mehr echo/, { echo: 1 }], [/(weniger|kein|ohne) echo/, { echo: -1 }], [/lauter|fetter|dicker|mehr/, { vol: 1.3 }], [/leiser|weniger/, { vol: .72 }]].map(([re, f]) => [wall(re), f]);
const all = (re, t) => { re.lastIndex = 0; return [...t.matchAll(re)].map(m => ({ at: m.index, end: m.index + m[0].length, text: m[0] })); };
const has = (re, t) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${re.source})(?![\\p{L}\\p{N}])`, 'u').test(t);
const blank = (t, m) => t.slice(0, m.at) + '_'.repeat(m.end - m.at) + t.slice(m.end);

// ---- Spuren anlegen und ändern ----
const choose = (ids, seed) => ids[seed % ids.length];
function instOf(def, st, seed, style) { const c = CAST[style]; let ids = def.inst; if (ids[0][0] === '?') { const k = ids[0].slice(1); if (k === 'bass') return style === 'techno' ? 'lab' : choose(c.bass, seed); ids = c[k].filter(x => x !== '-' && (k !== 'lead' || x !== 'lab')); } return choose(ids, seed); }
export function layer(st, def, { feel = {}, style = null, name = def.name, text = '' } = {}) {
  const S = style || st.style || 'trap', nth = st.layers.filter(l => l.role === def.role).length, seed = hash(`${st.salt}|${st.seed}|${def.name}|${text}|${st.next}`), { vol = 1, real, ...f } = feel; let inst = def.kit || instOf(def, st, seed >>> 3, S);
  if (real && DRUMS.includes(def.role) && inst === 'lab') inst = choose(['halle', 'proberaum', 'jazzclub', 'stadion', 'garage'], seed);
  const metal = ['hat', 'open', 'ride', 'crash'].includes(def.role) && !nth;
  return { id: st.next, role: def.role, name: cap(name), base: def.name, inst, style, seed, snd: metal ? hash(st.seed + '|metall') : hash(seed + '|klang'), roll: 0, nth, feel: f, vol, mute: false, grid: null, notes: null, part: null };
}
const put = (st, l) => ({ ...st, layers: [...st.layers, l], next: st.next + 1 });
export const edit = (st, id, f) => ({ ...st, layers: st.layers.map(l => l.id === id ? { ...l, ...(typeof f === 'function' ? f(l) : f) } : l) });
export const reroll = l => ({ seed: hash(l.seed + '|neu'), roll: (l.roll || 0) + 1, grid: null, notes: null });
export function resound(st, l) {                                  // gleicher Rhythmus, anderer Klang
  const d = DEFS.find(x => x.name === l.base && x.role === l.role), seed = hash(l.snd + '|neu'), c = CAST[l.style || st.style || 'trap'], g = { lead: c.lead, arp: c.lead, chords: c.keys, pad: c.pad, bass: c.bass }[l.role];
  let ids = d ? d.inst[0][0] === '?' ? c[d.inst[0].slice(1)] : d.inst : [l.inst]; if (d && new Set(ids).size < 2 && d.inst[0] === 'lab' && g) ids = g; ids = [...new Set(ids)].filter(x => x !== l.inst && x !== '-'); return { snd: seed, inst: ids.length ? choose(ids, seed) : l.inst };
}
export const step = (st, id, s) => edit(st, id, l => { const g = [...gridOf(l, pattern(l, st))]; g[s] = g[s] ? 0 : 1; return { grid: g }; });
// Ein Feld im Raster setzen: bei Trommeln an oder aus, bei allem mit Tönen die Stufe d (null heißt aus)
export const paintStep = (st, id, s, on) => edit(st, id, l => { const g = [...gridOf(l, pattern(l, st))]; g[s] = +on; return { grid: g }; });
export const paintNote = (st, id, s, d) => edit(st, id, l => { const n = [...notesOf(l, pattern(l, st))]; n[s] = d; return { notes: n, grid: null }; });
// Einen anderen Klang an dieselbe Stelle setzen. Muster und Teil der Welt bleiben, solange es zur neuen Art passt.
export function swap(st, id, def) {
  const l = st.layers.find(x => x.id === id); if (!l) return st; const drums = DRUMS.includes(l.role), soft = r => ['lead', 'arp', 'chords', 'pad'].includes(r), d = soft(l.role) && soft(def.role) && !/^(\?|lab)/.test(def.inst[0]) ? { ...def, role: l.role } : def.role === 'kit' ? { name: def.name, role: drums ? l.role : 'snare', inst: ['lab'], kit: choose(def.inst, l.seed) } : def, n = layer(st, d), same = d.role === l.role, tone = r => !DRUMS.includes(r) && !['amb', 'shot'].includes(r);
  const keep = same || drums && DRUMS.includes(d.role) || tone(l.role) && tone(d.role), lane = same && l.role !== 'bass';  // Bässe laufen je nach Art durch andere Regler und brauchen eine frische Spur
  const loose = ['amb', 'shot'].includes(d.role), out = { ...edit(st, id, { ...n, id: lane ? id : st.next, part: l.part, vol: l.vol, mute: l.mute, nth: same ? l.nth : n.nth, ...(same ? { seed: l.seed, roll: l.roll } : {}), ...(keep ? { feel: l.feel, grid: l.grid, notes: l.notes } : {}), ...(loose ? { part: null } : {}) }), next: st.next + !lane }; return loose ? { ...out, layers: fit(out.layers, out.world) } : out;
}
export const drop = (st, ids) => { const layers = fit(st.layers.filter(l => !ids.includes(l.id)), st.world); return { ...st, layers, playing: st.playing && !!layers.length }; };
const bend = (l, f) => { const o = { ...l.feel }, r = {}; for (const [k, v] of Object.entries(f)) if (k === 'vol') r.vol = clamp((l.vol ?? 1) * v, .15, 2.2); else o[k] = clamp((o[k] || 0) + v, -2, 2); if (f.speed) r.grid = r.notes = null; return { ...r, feel: o }; };

// Nächster Ort: erst alle anderen zeigen, dann von vorn. Nie zwei gleiche Gruppen hintereinander, solange es geht.
export function nextWorld(st, from = WORLD_IDS) {
  const seen = st.seen || [], fav = (GENRES[st.style]?.worlds || []).filter(w => from.includes(w)), left = l => l.filter(w => w !== st.world && !seen.includes(w)), other = l => l.filter(w => WORLDS[w].group !== WORLDS[st.world].group);
  const pool = [other(left(fav)), other(left(from)), left(from), from.filter(w => w !== st.world), from].find(l => l.length); return pool[hash(`${st.salt}|${st.seed}:${st.world}:${seen.length}`) % pool.length];
}
export function goTo(st, world) {
  const seen = (st.seen || []).filter(w => w !== world); if (seen.length >= WORLD_IDS.length - 1) seen.length = 0; return { ...st, world, picked: true, seen: [...seen, world], layers: fit(st.layers, world, world !== st.world) };
}
// Eine Spur dazu. Die erste legt fest, wo es losgeht und in welcher Tonart.
export function addSound(st, def, o = {}) {
  let n = st; if (!n.layers.length) { n = { ...n, seed: hash(`${n.salt}|${o.text || def.name}`), next: 1 }; if (!n.picked) { n.world = FIRST[hash(n.seed + '|ort') % FIRST.length]; n.seen = [...(n.seen || []).filter(w => w !== n.world), n.world]; } }
  const defs = def.role === 'kit' ? [['kick', 'Kick'], ['snare', 'Snare'], ['hat', 'Hi-Hats']].map(([role, name]) => ({ name, role, inst: ['lab'], kit: choose(def.inst, hash(n.seed + (o.text || ''))) })) : [def];
  for (const d of defs) if (n.layers.length < MAX) n = put(n, layer(n, d, def.role === 'kit' ? { ...o, name: d.name } : o)); return { ...n, layers: fit(n.layers, n.world), playing: true };
}

// Was als Nächstes fehlt
const WANT = [[['kick'], ['tiefe Kick', 'harte Kick', 'Kick']], [['snare', 'clap', 'rim'], ['Snare', 'Klatschen', 'Snare mit Hall']], [['hat', 'shaker', 'open', 'ride'], ['schnelle Hi-Hats', 'Shaker', 'leise Hi-Hats']], [['bass'], ['dunkle 808', 'Synthbass', 'Kontrabass']], [['lead', 'arp', 'riff', 'chords'], ['Klavier', 'Geige', 'Spieldose', 'Harfe', 'Flöte mit Hall', 'Kalimba']], [['pad'], ['Chor', 'warme Fläche', 'Streicher']], [['amb', 'shot'], ['Regen', 'Vinyl-Knistern', 'Herzschlag', 'Wind']], [['perc', 'tom'], ['Congas', 'Tabla', 'tiefe Toms']]];
// Zum Antippen: erst was noch fehlt, dann Abwechslung. Die Reihenfolge bleibt stehen, damit nichts unter dem Finger wegspringt.
export function offers(st, n = 9) {
  const have = new Set(st.layers.map(l => l.base)), all = WANT.map(([roles, w], i) => { const k = hash(`${st.salt}|${i}`) % w.length; return [st.layers.some(x => roles.includes(x.role)), [...w.slice(k), ...w.slice(0, k)].find(t => !have.has(BY_TEXT(t)))]; }).filter(x => x[1]);
  return [...all.filter(x => !x[0]), ...all.filter(x => x[0])].map(x => x[1]).slice(0, n);
}
const BY_TEXT = t => DEFS.find(d => { d.find.lastIndex = 0; return d.find.test(t.toLowerCase()); })?.name;
export function suggest(st) { const r = rng(hash(`${st.seed}|${st.next}|${st.layers.length}`)), l = WANT.filter(([roles]) => !st.layers.some(x => roles.includes(x.role))).sort(() => r() - .5).slice(0, 2).map(([, w]) => `„${w[Math.floor(r() * w.length)]}“`); return l.length ? `Als Nächstes vielleicht ${l.join(' oder ')}?` : 'Tipp auf eine Spur, um ihr Muster zu ändern.'; }

const matches = (l, m) => l.base === m.def.name || (m.def.role === 'kit' ? DRUMS.includes(l.role) : m.def === MELODY ? ['lead', 'arp'].includes(l.role) : m.def.name === 'Bass' ? l.role === 'bass' : m.def.name === 'Akkorde' ? l.role === 'chords' : m.def.name === 'Hi-Hats' ? l.role === 'hat' : m.def.inst.includes(l.inst) && l.inst !== 'lab' && l.role === m.def.role);
const MELODY = DEFS.find(d => d.name === 'Melodie');

// Liefert { next, sign, hint, hits, unknown, travel, drop, added, removed, changed }
// focus: Welche Spur gerade offen ist. „tiefer“ oder „mehr Hall“ meinen dann sie, sonst die letzte.
export function understand(text, state, focus = 0) {
  let t = ' ' + tokens(text.replace(/[,;.&+!?]+/g, ' und ').replace(/\s+und\s*$/, '')).join(' ') + ' ', n = { ...state }, hint = '', hits = 0, sign = '', goal = null, dropNow = false, unknown = false; const says = [], short = tokens(text).length <= 4, hit = s => { hits++; if (s) says.push(s); };
  const eat = (re, fn) => { const m = t.match(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${re.source})(?![\\p{L}\\p{N}_])`, 'u')); if (!m) return false; t = blank(t, { at: m.index, end: m.index + m[0].length }); fn(m); return true; };
  const added = [], removed = [], changed = [], before = new Set(state.layers.map(l => l.id)), at = () => n.layers.find(l => l.id === focus), last = () => at() || n.layers.at(-1), tune = () => at() || n.layers.filter(l => l.role !== 'amb').at(-1), change = (l, f) => { n = edit(n, l.id, f); if (!changed.includes(l.id)) changed.push(l.id); };

  // Für den ganzen Loop
  if (eat(/(alles|alle)( wieder)? (weg|raus|löschen)|neu anfangen|(noch mal )?von vorne?|reset|zurücksetzen|neustart|neuer (beat|loop|song)|alles neu/, () => { removed.push(...before); n = { ...n, layers: [], playing: false, picked: false, style: null, tone: 0, swing: null }; hit('LEER'); hint = 'Alles leer. Sag den ersten Sound.'; }));
  else if (eat(/rückgängig|doch nicht|(das|den|die)? ?letzten?s?( sound| spur| instrument| klang)?( wieder)? (weg|raus|löschen)/, () => {}) || (short && /^ (das |den |die )?(wieder )?(weg|raus)( damit)? $/.test(t) && (t = ' '))) { if (last()) { hit('OHNE ' + last().base.toUpperCase()); removed.push(last().id); n = drop(n, [last().id]); } }
  eat(/alles( wieder)? (an|rein|zurück|dazu)|alle( wieder)? (an|rein|dazu)/, () => { for (const l of n.layers) if (l.mute) change(l, { mute: false }); hit('ALLES REIN'); });
  eat(/drop|dropp?en?|abriss|bassdrop/, () => { dropNow = true; hit('DROP'); });

  // Sounds finden, Position für Position
  const found = []; for (const d of [...names.filter(x => x.name.includes(' ') || x.name.length > 8), ...DEFS, ...names]) for (const m of all(d.find, t)) if (!t.slice(m.at, m.end).includes('_')) { found.push({ ...m, def: d }); t = blank(t, m); }
  found.sort((a, b) => a.at - b.at); for (let i = found.length - 1; i > 0; i--) if (found[i].def === found[i - 1].def && /^[\s-]*$/.test(t.slice(found[i - 1].end, found[i].at).replace(/_/g, ''))) found.splice(i, 1);   // „bumm bumm“ ist eine Kick
  // Stil: „Techno-Kick“ gilt für diesen Sound, „Techno“ allein für den ganzen Loop
  for (const [id, re] of GENRE_WORDS) for (const m of all(new RegExp(re.source, 'gu'), t)) { if (t.slice(m.at, m.end).includes('_')) continue; const nxt = found.find(f => f.at >= m.end), gap = nxt && t.slice(m.end, nxt.at), prev = found.filter(f => f.end <= m.at).at(-1), wie = prev && /^[\s_-]*(wie )?(im|in|bei|beim|aus dem|vom|a la)\s+$/.test(t.slice(prev.end, m.at)); t = blank(t, m); hits++;
    if (nxt && !/\b(mit|und)\b/.test(gap)) nxt.style = id; else if (wie) prev.style = id; else { const g = GENRES[id]; n = { ...n, style: id, bpm: g.bpm, swing: null, layers: n.layers.map(l => ({ ...l, style: null })) }; changed.push(...n.layers.map(l => l.id)); says.push(`${g.name.toUpperCase()} ${g.bpm}`); if (!found.length && !n.layers.length) hint = `${g.name}, ${g.bpm} BPM. Jetzt der erste Sound: ${suggest(n).replace('Als Nächstes vielleicht ', '').replace('?', '')}?`; } }
  if (!state.layers.length && !n.style) { const s = found.find(f => f.style)?.style || (found.some(f => f.def.role === 'riff') ? 'rock' : found.some(f => f.def.inst[0] === 'acid') ? 'techno' : null); if (s) n = { ...n, style: s, bpm: GENRES[s].bpm }; }

  // Satzteile: In jedem steht, was mit den Sounds darin passieren soll
  const cut = [0]; for (const m of all(wall(/aber|dafür|stattdessen|sondern|danach|und dann/), t)) cut.push(m.at); for (const m of all(wall(/(raus|weg|aus|stumm) und/), t)) cut.push(m.end); for (const m of all(wall(/mit/), t)) if (/ (ohne|kein\w*) /.test(t.slice(cut.at(-1), m.at)) && !/^mit (viel )?(hall|echo|delay)/.test(t.slice(m.at))) cut.push(m.at); cut.sort((a, b) => a - b); cut.push(t.length);
  for (let c = 0; c + 1 < cut.length; c++) {
    const [A, B] = [cut[c], cut[c + 1]], part = t.slice(A, B), mine = found.filter(f => f.at >= A && f.at < B); if (!mine.length) continue; const bounds = all(wall(/und|plus|dazu|noch/), part).map(m => A + m.at);
    const feels = mine.map(() => ({})), mores = mine.map(() => ({})), pre = mine.map(() => []), post = mine.map(() => []), seg = p => bounds.filter(b => b <= p).length;
    // Eigenschaftswörter stehen meistens vor dem Sound, zu dem sie gehören
    let left = part; const said = mine.map(() => ''), attach = (list, into, word) => { for (const [re, f] of list) for (const m of all(re, left)) { if (left.slice(m.at, m.end).includes('_')) continue; const p = A + m.at; let i = mine.findIndex(x => x.at >= p && seg(x.at) === seg(p)); if (/^(mit|viel|mehr\s\w|weniger\s\w)/.test(m.text) && /hall|echo|delay|raum/.test(m.text) || i < 0) { const q = mine.filter(x => x.end <= p); i = q.length ? q.length - 1 : 0; } left = blank(left, m); if (into === mores) said[i] = ' ' + m.text.toUpperCase(); into[i] = { ...into[i], ...f }; if (word) (p < mine[i].at ? pre : post)[i].push([p, m.text]); } };
    attach(MORE, mores); attach(FEEL, feels, true); t = t.slice(0, A) + left + t.slice(B);
    const off = has(/raus|weg|aus|lösch\w*|entfern\w*|ohne|kein(e[nrms]?)?|stopp?/, left), quiet = has(/stumm|mute|pausier\w*/, left), only = has(/nur/, left), back = has(/wieder|zurück/, left), more = has(/noch|zweite[rsn]?|dazu|weitere[rsn]?/, left), other = has(/ander(e[nrs]?|s)|neue[nrs]?/, left), muster = has(/muster|rhythmus|pattern|takt|noten/, left), klang = has(/klang|sound|klingen|klingt/, left);
    mine.forEach((m, i) => {
      const own = n.layers.filter(l => matches(l, m)), up = m.def.name.toUpperCase(), word = pre[i].sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' '), after = post[i].map(x => x[1]).filter(x => /^mit/.test(x)).join(' ');
      if (off && !only) { hits++; if (own.length) { removed.push(...own.map(l => l.id)); n = drop(n, own.map(l => l.id)); says.push('OHNE ' + up); } else hint ||= `${m.def.name} läuft gerade gar nicht mit.`; }
      else if (quiet && own.length) { own.forEach(l => change(l, { mute: true })); hit(up + ' STUMM'); }
      else if (only && own.length) { const ids = found.flatMap(f => n.layers.filter(l => matches(l, f)).map(l => l.id)); n.layers.forEach(l => change(l, { mute: !ids.includes(l.id) })); if (!says.includes('NUR ' + up)) hit('NUR ' + up); }
      else if (back && own.some(l => l.mute)) { own.forEach(l => change(l, { mute: false })); hit(up + ' REIN'); }
      else if (other && own.length && !more) { const melody = m.def === MELODY; own.forEach(l => change(l, muster || melody ? reroll(l) : klang ? resound(n, l) : { ...reroll(l), ...resound(n, l) })); hit((muster ? 'NEUES MUSTER' : melody ? 'NEUE MELODIE' : 'ANDERE ' + up)); }
      else if (Object.keys(mores[i]).length && own.length) { own.forEach(l => change(l, x => bend(x, mores[i]))); hit(up + said[i]); }
      else if (n.layers.length >= MAX) { hits++; hint = `Mehr als ${MAX} Sounds passen nicht rein. Nimm erst einen raus.`; }
      else { const f = { ...mores[i], ...feels[i] }, adj = m.def.name === 'Offene Hi-Hat' ? '' : word, name = [adj, m.style ? `${GENRES[m.style].name}-${m.def.name}` : m.def.name, after.replace(/hall/, 'Hall').replace(/echo|delay/, 'Echo')].filter(Boolean).join(' ');
        const was = n.next; n = addSound(n, m.def, { feel: f, style: m.style || null, name, text: tokens(text).join(' ') }); added.push(...n.layers.filter(l => l.id >= was || !before.has(l.id)).map(l => l.id).filter(id => !added.includes(id))); hits++; }
    });
  }
  const heard = found.length > 0;

  // Orte: „ans Meer“, „nach Tokio“, „anderer Ort“. Bei mehreren Treffern gewinnt der genauere.
  let place = t.replace(/_+/g, ' ').replace(/\s+/g, ' '); if (/(andere|neue|nächste|weitere)[nrs]? (welt|landschaft|umgebung|ort)|woanders|weiterziehen|reise? weiter/.test(place)) goal = 'next';
  else { const [id] = WORLD_IDS.map(w => [w, (place.match(WORLDS[w].words)?.[0] || '').trim().length]).filter(m => m[1]).sort((a, b) => b[1] - a[1])[0] || []; if (id) goal = id; else for (const [re, ids] of KINDS) if (new RegExp('(?:^|\\s)' + re.source).test(place) || re.test(place)) { goal = nextWorld(n, ids); break; } }
  if (goal) { n = goTo(n, goal === 'next' ? nextWorld(n) : goal); hits++; if (!added.length) says.push(WORLDS[n.world].name.toUpperCase()); if (!n.layers.length && !hint) hint = `${WORLDS[n.world].name}. Noch ist alles leer. Sag den ersten Sound.`; }

  // Muster der letzten Spur, Tempo, Lautstärke, Stimmung
  if (!heard) {
    eat(/(ander(e[nrs]?)|neue[nrs]?) (muster|rhythmus|pattern|takt)|spiel\w* .*anders/, () => { if (tune()) { change(tune(), reroll(tune())); hit('NEUES MUSTER'); } }); eat(/(ander(e[nrs]?)|neue[nrs]?) (klang|sound|instrument)/, () => { if (tune()) { change(tune(), resound(n, tune())); hit('ANDERER KLANG'); } });
    for (const [re, f, w] of [[/tiefer/, { pitch: -1 }, 'TIEFER'], [/höher/, { pitch: 1 }, 'HÖHER'], [/kürzer/, { len: -1 }, 'KÜRZER'], [/länger/, { len: 1 }, 'LÄNGER'], [/(mehr|mit) hall|halliger/, { room: 1 }, 'MEHR HALL'], [/(weniger|kein|ohne) hall|trockener/, { room: -1 }, 'TROCKENER'], [/(mehr|mit) echo/, { echo: 1 }, 'MEHR ECHO'], [/(mehr|dichtere) noten|dichter/, { speed: 1 }, 'DICHTER'], [/weniger noten/, { speed: -1 }, 'WENIGER NOTEN']]) eat(re, () => { if (last()) { change(last(), l => bend(l, f)); hit(w); } });
    // Ist eine Spur offen, meinen „lauter“, „härter“ und „dunkler“ sie und nicht den ganzen Loop
    if (at()) for (const [re, f, w] of [[/lauter/, { vol: 1.3 }, 'LAUTER'], [/leiser/, { vol: .75 }, 'LEISER'], [/nicht so hart|weicher|sanfter/, { hard: -1 }, 'WEICHER'], [/härter|krasser|aggressiver/, { hard: 1 }, 'HÄRTER'], [/nicht so dunkel|heller/, { dark: -1 }, 'HELLER'], [/dunkler|düsterer/, { dark: 1 }, 'DUNKLER'], [/schneller/, { speed: 1 }, 'DICHTER'], [/langsamer|ruhiger/, { speed: -1 }, 'RUHIGER']]) eat(re, () => { change(at(), l => bend(l, f)); hit(w); });
    eat(/nicht so schnell|langsamer/, () => { n.bpm = clamp(n.bpm - 8, 60, 200); hit(n.bpm + ' BPM'); }) || eat(/nicht so langsam|schneller/, () => { n.bpm = clamp(n.bpm + 8, 60, 200); hit(n.bpm + ' BPM'); });
    eat(/lauter/, () => { n.vol = clamp(n.vol + .2, 0, 1.2); hit('LAUTER'); }) || eat(/leiser/, () => { n.vol = clamp(n.vol - .2, .1, 1.2); hit('LEISER'); });
    eat(/nicht so hart|weicher|sanfter/, () => { n.hard = clamp(n.hard - .25); hit('WEICHER'); }) || eat(/härter|krasser|aggressiver/, () => { n.hard = clamp(n.hard + .25); hit('HÄRTER'); });
    eat(/nicht so dunkel|heller/, () => { n.dark = clamp(n.dark - .3); hit('HELLER'); }) || eat(/dunkler|düsterer/, () => { n.dark = clamp(n.dark + .25); hit('DUNKLER'); });
    if (short) eat(/stopp?|pause|ruhe|halt|aus/, () => { n.playing = false; hit('PAUSE'); }) || eat(/weiter|play|start|los|an/, () => { n.playing = !!n.layers.length; hit(n.layers.length ? 'WEITER' : ''); });
  }
  eat(/(\d{2,3})\s*(bpm|beats)?/, m => { const v = +m[1]; if (v >= 60 && v <= 200) { n.bpm = v; hit(v + ' BPM'); if (!n.layers.length) hint ||= `${v} BPM. Jetzt der erste Sound.`; } });

  if (!hits && /(?:^|\s)(überrasch\w*|irgendwas|zufall|zufällig\w*|was neues|such du|egal)\b/.test(t)) return understand(suggest(n).match(/„([^“]+)“/)?.[1] || 'Percussion', state, focus);
  if (!hits) { unknown = true; const ex = suggest(n).replace('Als Nächstes vielleicht ', '').replace('?', ''); hint = tokens(text).length > 3 || /\b(beat|song|track|musik|lied)\b/.test(t) ? `Sag mir einzelne Sounds statt eines ganzen Songs, zum Beispiel ${ex}.` : `Den Sound kenne ich nicht. Versuch zum Beispiel ${ex}.`; sign = ''; }
  else if (dropNow && !n.layers.length) { dropNow = false; hint = 'Erst ein paar Sounds, dann gibt es einen Drop.'; }
  const fresh = added.map(id => n.layers.find(l => l.id === id)).filter(Boolean); if (hits && !says.includes('PAUSE') && n.layers.length) n.playing = true;
  sign ||= fresh.length ? fresh.length === 1 ? fresh[0].name.toUpperCase() : found.map(f => f.def.name.toUpperCase()).join(' + ') : says.slice(-2).join(' ');
  return { next: n, sign: sign.length > 26 ? sign.slice(0, 26).replace(/[\s+]+\S*$/, '').replace(/[\s+]+$/, '') : sign, hint, hits, unknown, travel: n.world !== state.world && state.layers.length > 0, drop: dropNow, added, removed, changed: changed.filter(id => before.has(id)) };
}

// Claude übersetzt freie Beschreibungen („so ein Geräusch wie ein Raumschiff“) in Sounds, die es hier gibt. Die Antwort läuft durch denselben Parser wie jeder andere Satz.
export function fromAI(a, state) {
  const l = Array.isArray(a?.sounds) ? a.sounds.filter(s => typeof s === 'string').map(s => tokens(s).join(' ').slice(0, 40)).filter(Boolean).slice(0, 3) : []; if (!l.length) return null; const r = understand(l.join(', '), state); return r.added.length ? r : null;
}

// Wurde gesprochen statt getippt? Diktat fügt mehrere Wörter in einem Rutsch ein, Finger nie. Einfügen aus der Ablage zählt nicht.
export function spoken(before, now, type = '') {
  if (/dictation/i.test(type)) return true; if (/paste|drop|delete|history/i.test(type)) return false;
  let i = 0; while (i < before.length && before[i] === now[i]) i++; return /\S\s+\S/.test(now.slice(i));
}

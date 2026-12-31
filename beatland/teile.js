// Eine Welt besteht aus Teilen: Boden, Wasser, Berge, Himmel, Bäume, Lichter … Jeder Sound im Loop bringt genau einen davon mit.
// Hier steht, welche Teile ein Ort hat, welcher Sound welchen am liebsten nimmt und aus welchem Stoff seine Atome sind.
import { WORLDS } from './worlds.js';
import { PLACES } from './places.js';

const GEMS = { steg: 'Steg', huette: 'Hütte', bank: 'Bank', floss: 'Floß', segel: 'Segelboot', steinmann: 'Steinmann', zelt: 'Zelt', zelle: 'Telefonzelle', kanu: 'Kanu', klavier: 'Klavier', liege: 'Liegestuhl', boje: 'Boje', wrack: 'Autowrack', schrein: 'Schrein', laterne: 'Laterne', tuer: 'Tür', schaukel: 'Schaukel', strohhuette: 'Strohhütte', dschunke: 'Dschunke', leuchtturm: 'Leuchtturm' };
const MOVES = { voegel: 'Vögel', schnuppe: 'Sternschnuppen', laternen: 'Himmelslaternen', zug: 'Zug', flugzeug: 'Flugzeug', wal: 'Wal', boot: 'Boot', ballon: 'Ballon' };
const WEATHER = ['Regen', 'Schnee', 'Asche', 'Schwebeteilchen', 'Sand', 'Glühwürmchen', '', 'Herbstblätter'];
const ROWS = { regen: 'Steine', hochland: 'Steine', felstuerme: 'Tannen', karst: 'Bäume', canyon: 'Felsen', vulkan: 'Felsen', eis: 'Eisblöcke', wasserfall: 'Wasserfälle', herbstfluss: 'Herbstbäume', strand: 'Felsnadeln', lagune: 'Palmen', leuchtturm: 'Leuchtturm', tiefsee: 'Seetang', wald: 'Tannen', riesenwald: 'Riesenbäume', torii: 'Tore',
  wueste: 'Steine', grasland: 'Bäume', terrassen: 'Palmen', mond: 'Mondsteine', landstrasse: 'Strommasten', autobahn: 'Leitplanken', kuestenstrasse: 'Palmen', cockpit: 'Tannen', dubai: 'Hochhäuser', hongkong: 'Hochhäuser', newyork: 'Hochhäuser', kairo: 'Palmen', marrakesch: 'Lehmhäuser' };
const SURFACE = { 0: 'Wasser', 1: 'Straße', 2: 'Eis', 3: 'Lava', 5: 'Wolken', 6: 'Spiegelsee' };
const SEA = ['ozean', 'schiff', 'strand', 'leuchtturm', 'santorini', 'kuestenstrasse', 'aussicht'];
const ROOMS = { studiofjord: ['Pult', 'Möbel'], studiostadt: ['Pult', 'Technik'], studiokeller: ['Pult', 'Boxen'], huette: ['Pult', 'Ofen'], plattenladen: ['Platten', 'Theke'], spaeti: ['Kühlregal', 'Theke'] };
const LIFE = { hongkong: 'Fähre', venedig: 'Gondel', istanbul: 'Fähre' };
const flat = id => ['ozean', 'schiff', 'salzsee'].includes(id);  // hier ist das Wasser der Boden

const cache = new Map();
// Teile eines Ortes: { id, name, c: was davon gezeichnet wird }. Der Boden kommt immer zuerst.
export function partsOf(id) {
  if (cache.has(id)) return cache.get(id); const w = WORLDS[id], p = PLACES[id], l = [], add = (id, name, ...c) => l.push({ id, name, c }), sea = SEA.includes(id) ? 'Meer' : SURFACE[w.surface], street = w.surface === 1;
  const life = [...(p.traffic?.length ? [LIFE[id] || 'Autos'] : []), ...new Set((p.moments || []).map(m => MOVES[m]))], open = !w.room || id !== 'studiokeller';
  if (w.room) { add('boden', 'Raum', 'huelle'); add('ding1', ROOMS[id][0], 'ding1'); add('ding2', ROOMS[id][1], 'ding2'); if (open) add('sicht', 'Aussicht', 'land', 'fern', 'wasser', 'reihen', 'still', 'gras'); }
  else {
    if (id === 'schiff' || id === 'cockpit') add('boden', id === 'schiff' ? 'Schiff' : 'Auto', 'huelle', 'ding1', 'ding2'); else add('boden', flat(id) ? sea : street ? 'Straße' : 'Boden', 'land', ...(street || flat(id) ? ['wasser'] : []));
    if (id === 'schiff') add('wasser', 'Meer', 'land', 'wasser'); else if (id === 'cockpit') add('wasser', 'Straße', 'land', 'wasser'); else if (w.surface !== 4 && !street && !flat(id)) add('wasser', sea, 'wasser');
    add('fern', w.group === 'stadt' || street ? 'Ferne' : ['berge', 'wasser'].includes(w.group) && !flat(id) ? 'Berge' : 'Weite', 'fern', 'back');
    if (p.S) { const name = ROWS[id] || (w.group === 'stadt' ? 'Häuser' : 'Bäume'); add(/^(Fels|.*[Ss]teine$)/.test(name) ? 'steine' : 'reihen', name, 'reihen'); } if (p.set) add('dinge', id === 'aussicht' ? 'Auto' : 'Tankstelle', 'still'); if (p.ride && !['schiff', 'cockpit'].includes(id)) add('fahrt', 'Auto', 'huelle', 'ding1', 'ding2');
  }
  if (open) add('himmel', w.aurora ? 'Nordlicht' : 'Himmel', 'himmel'); if (!w.room && w.grass[0]) add('gras', 'Gras', 'gras');
  if (p.word !== 'none' || w.room) add('lichter', w.room ? 'Lichterkette' : 'Lichter', 'lichter'); if (p.gem) add('gem', GEMS[p.gem.name] || 'Fund', 'gem'); if (life.length) add('leben', life[0], 'leben'); if (open && WEATHER[w.part]) add('wetter', id === 'wasserfall' ? 'Gischt' : WEATHER[w.part], 'wetter');
  cache.set(id, l); return l;
}

// Welcher Sound welchen Teil am liebsten nimmt. Ist der schon da, kommt der nächste.
const LIKES = {
  kick: 'boden fern reihen', bass: 'boden wasser fern dinge', snare: 'lichter gem reihen', clap: 'lichter gem leben', rim: 'gem lichter leben', hat: 'gras wetter lichter', open: 'wetter gras himmel', ride: 'himmel wetter', crash: 'himmel wetter', shaker: 'gras wetter', tom: 'gem reihen', perc: 'gem lichter leben',
  lead: 'reihen dinge fern sicht gem', arp: 'gras reihen lichter gem', chords: 'fern reihen sicht himmel', pad: 'himmel fern sicht wetter', riff: 'fern reihen dinge', amb: 'wetter himmel wasser', shot: 'gem leben wetter himmel',
};
const OWN = { regen: 'wetter wasser', meer: 'wasser himmel', wind: 'gras himmel', donner: 'wetter himmel', grillen: 'gras lichter', voegel: 'leben himmel', feuer: 'lichter gem' };
const ORDER = 'fern wasser sicht reihen himmel dinge ding1 lichter gem ding2 gras wetter leben fahrt steine'.split(' ');
export const EXTRA = 'mehr';                                     // alles schon da: dann kommen kleine Zugaben

// Jede Spur bekommt ihren Teil. Der Boden ist immer da, solange etwas läuft, die anderen behalten, was sie haben. Wer „Regen“ sagt, bekommt überall Regen.
export function fit(layers, world, anew = false) {
  const parts = partsOf(world), ids = parts.map(p => p.id), wet = l => l.inst === 'regen' && world !== 'studiokeller', out = layers.map(l => ({ ...l, part: anew || !(ids.includes(l.part) || l.part?.startsWith(EXTRA) || l.part === 'wetter' && wet(l)) ? null : l.part })); if (!out.length) return out;
  if (!out.some(l => l.part === 'boden')) out[0].part = 'boden'; const used = new Set(out.map(l => l.part).filter(Boolean));
  // Regen, Meer, Wind und Vögel bekommen wirklich Regen, Meer, Wind und Vögel. Hat das schon ein anderer Sound, nimmt der sich etwas Neues.
  for (const l of out) if (!l.part && OWN[l.inst]) { const x = OWN[l.inst].split(' ')[0]; if (!(ids.includes(x) || x === 'wetter' && wet(l)) || x === 'boden') continue; const o = out.find(m => m.part === x); if (o && OWN[o.inst]?.startsWith(x)) continue; if (o) o.part = null; l.part = x; used.add(x); }
  for (const l of out) if (!l.part) { const like = `${OWN[l.inst] || ''} ${LIKES[l.role] || ''}`.trim().split(/\s+/), id = [...like, ...ORDER, ...ids].find(x => (ids.includes(x) || x === 'wetter' && wet(l)) && !used.has(x)); let n = 1; while (used.has(EXTRA + n)) n++; l.part = id || EXTRA + n; used.add(l.part); }
  return out;
}
export const partName = (world, id) => id?.startsWith(EXTRA) ? 'Funkeln' : partsOf(world).find(p => p.id === id)?.name || (id === 'wetter' ? 'Regen' : '');

// Woraus die Atome eines Sounds sind: Holz, Stahl, Glas, Luft …
const MADE = [[/regen/, 'wasser'], [/meer/, 'meerwasser'], [/wind|chor|stimm|pfeif|orgel|akkordeon|bandoneon|harmonium|musette/, 'luft'], [/vinyl/, 'vinyl'], [/feuer|donner/, 'oktan'], [/uhr/, 'quarz'], [/herz/, 'koffein'],
  [/808/, 'wasser'], [/klavier|piano|flügel|spinett|cembalo|fluegel|steinway/, 'kalk'], [/geige|cello|bratsche|kontrabass|streicher|fiedel|psalter|harfe|ukulele|mandoline|banjo|sitar|koto|shamisen|akustik|konzertgitarre|western|marimba|xylo|balafon|holz|kalimba|flöte|klarinette|oboe|fagott|englischhorn|cajón|pizzicato|hackbrett/i, 'zellulose'],
  [/glocke|celesta|spieldose|gläser|kristall|glas|vibra/, 'glas'], [/gitarre|trompete|posaune|tuba|hörner|bläser|saxofon|steeldrum|metall|becken|e-piano|bass/, 'stahl'], [/tabla|darbuka|conga|bongo|udu|trommel|taiko/, 'ton'], [/rassel|shaker/, 'quarz'], [/synth|acid|fläche|drumcomputer/, 'silizium']];
const BY = { kick: 'basalt', snare: 'stahl', clap: 'luft', rim: 'zellulose', hat: 'stahl', open: 'stahl', ride: 'stahl', crash: 'stahl', shaker: 'quarz', tom: 'ton', perc: 'ton', bass: 'wasser', lead: 'silizium', arp: 'silizium', chords: 'silizium', pad: 'eis', riff: 'stahl', amb: 'luft', shot: 'stahl' };
export const stuffOf = l => { const t = `${l.inst} ${l.base || l.name}`.toLowerCase(); return ['kick', 'snare', 'hat', 'open'].includes(l.role) ? BY[l.role] : MADE.find(m => m[0].test(t))?.[1] || BY[l.role] || 'wasser'; };

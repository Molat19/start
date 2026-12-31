// Macht aus einem gesprochenen Satz Änderungen am Beat. Läuft ohne Internet.
import { GENRES, hash, clamp } from './genres.js';
import { WORLDS, WORLD_IDS, KINDS } from './worlds.js';
import { CAST, SAY, SLOT } from './klaenge.js';

export const START = { genre: null, world: 'regen', journey: true, seen: ['regen'], bpm: 140, hard: .45, dark: .5, rain: .55, bass: .6, hats: .5, vol: .9,
  mute: {}, seed: 1, melody: 1, sound: 1, drumset: 1, pick: {}, no: [], playing: false };

// Spracherkennung schreibt "Trap" gern als "Trapp" oder "Treppe" und "House" als "Haus".
const GENRE_WORDS = [
  ['darktrap', /\b(dark\s*-?trapp?|(dunkl|düster|finster)\w*\s+trapp?|phonk)\b/],
  ['trap', /\b(trapp?|treppe)\b/],
  ['drill', /\b(drill?|thrill)\b/],
  ['house', /\b(house|haus|deephouse)\b/],
  ['techno', /\b(techno|tekk?no|tekk?|rave)\b/],
  ['rock', /\b(rock\w*|(hard|indie|punk|post|blues|glam)rock|heavy\s*metal|metal|punk\w*|grunge)\b/],
];
const NOT_YET = [
  [/\b(gesang|singen?|singt|rappen?|rappt|lyrics|songtext|stimme)\b/, 'NOCH OHNE STIMME', 'Gesang kann ich noch nicht, nur Beats.'],
];
const LAYERS = [
  ['hats', '(?:hi\\s*-?\\s*hats?|hihats?|hats?|heads?|becken)'],
  ['bass', '(?:bass|808|bässe)'],
  ['melody', '(?:melodien?|melody|synths?|akkorde)'],
  ['drums', '(?:drums?|schlagzeug|trommeln|kick)'],
];
const LAYER_NAME = { hats: 'HATS', bass: 'BASS', melody: 'MELODIE', drums: 'DRUMS' };
const FILLER = new Set(('mach mache machen mir mal bitte ein eine einen einem einer der die das den dem und mit so was etwas ' +
  'ich will möchte hätte gern gerne jetzt noch dann halt einfach beat beats bit song track musik sound bpm auf in im es ' +
  'a the me make please with and richtig ganz viel mehr weniger bisschen sehr geil geilen geiler krass okay ok hey').split(' '));

export const tokens = t => t.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(Boolean);

// Nächster Ort: erst alle anderen zeigen, dann von vorn. Lieblingsorte des Genres kommen zuerst, und nie zwei gleiche Gruppen hintereinander, solange es geht.
export function nextWorld(st, from = WORLD_IDS) {
  const seen = st.seen || [], fav = (GENRES[st.genre]?.worlds || []).filter(w => from.includes(w));
  const left = l => l.filter(w => w !== st.world && !seen.includes(w)), other = l => l.filter(w => WORLDS[w].group !== WORLDS[st.world].group);
  const pool = [other(left(fav)), other(left(from)), left(from), from.filter(w => w !== st.world), from].find(l => l.length);
  return pool[hash(`${st.seed}:${st.world}:${seen.length}`) % pool.length];
}
export function goTo(st, world) {
  const seen = (st.seen || []).filter(w => w !== world); if (seen.length >= WORLD_IDS.length - 1) seen.length = 0;
  return { ...st, world, seen: [...seen, world] };
}

// Namen aus dem Klangverzeichnis, damit man auch „Taishōgoto“ oder „Regentropfen“ sagen kann
let names = [];
export const learn = list => { names = list.filter(e => ['inst', 'kit', 'perc'].includes(e.a) && e.n.length > 3).map(e => ({ t: ' ' + tokens(e.n).join(' ') + ' ', name: e.n.toUpperCase(), ids: [e.id], slot: e.a === 'kit' ? 'drums' : e.a === 'perc' ? 'perc' : SLOT[e.g] || 'lead' })).sort((a, b) => b.t.length - a.t.length); };

// Liefert { next, says, hint, hits, fresh, drop, rest }
export function understand(text, state) {
  let t = ' ' + tokens(text).join(' ') + ' ';
  const next = { ...state, mute: { ...state.mute } };
  const says = [];
  let hits = 0, fresh = false, drop = false, goal = null, places = 0, hint = '', sign = '';
  const eat = (re, fn) => {
    const m = t.match(re);
    if (!m) return false;
    t = t.replace(re, ' '); hits++; fn(m); return true;
  };
  const amount = () => /\b(viel|deutlich|richtig|extrem|maximal)\b/.test(t) ? 2 : /\b(bisschen|etwas|leicht)\b/.test(t) ? .5 : 1;
  const amt = amount();
  const move = (key, d, word) => { next[key] = clamp(next[key] + d * amt); says.push(word); };

  for (const [re, s, h] of NOT_YET) if (re.test(t)) { sign = s; hint = h; }

  for (const [id, re] of GENRE_WORDS) {
    if (eat(re, m => {
      const g = GENRES[id];
      next.genre = id; next.bpm = g.bpm; next.rain = g.look.rain; next.mute = {};
      next.dark = id === 'darktrap' ? .9 : id === 'house' ? .25 : .55;
      next.hard = id === 'house' ? .35 : id === 'techno' ? .6 : id === 'rock' ? .55 : .5;
      if (/metal|punk|grunge/.test(m[0])) { next.hard = .9; if (/punk/.test(m[0])) next.bpm = 168; else if (/metal/.test(m[0])) next.bpm = 132; }
      fresh = true;
    })) break;
  }

  // Klänge: "mit Geige", "ohne Klavier", "nur Harfe", "andere Klänge", "andere Drums"
  const wish = {}, roll = k => hash(`${state[k]}:${k}:${text}`), choose = s => { const a = s.ids.filter(x => x !== state.pick?.[s.slot] && !(state.no || []).includes(x)); return (a.length ? a : s.ids)[hash(text + state.seed + (state.pick?.[s.slot] || '')) % (a.length || s.ids.length)]; }; let sounds = false;
  eat(/\b(andere[rsn]?|neue[rsn]?)\s+(drums?|schlagzeug|trommeln|beat\s?sounds?)\b/, () => { next.drumset = roll('drumset'); wish.drums = wish.perc = null; delete next.mute.drums; says.push('ANDERE DRUMS'); });
  eat(/\b(anderer|anderen|neuer|neuen)\s+(bass|808)\b/, () => { const a = [...new Set(CAST[next.genre || 'house'].bass)].filter(x => x !== state.pick?.bass); wish.bass = a.length > 1 ? a[roll('sound') % a.length] : ['synthbass2', 'fretless', 'knurrbass', 'fingerbass'][roll('sound') % 4]; delete next.mute.bass; says.push('ANDERER BASS'); });
  eat(/\b(andere[rsn]?|neue[rsn]?)\s+(klänge?|klang|sounds?|instrumente?|band|besetzung)\b|\bkling\w*\s+(mal\s+)?anders\b/, () => { next.sound = roll('sound'); next.pick = {}; sounds = true; says.push('ANDERE KLÄNGE'); });
  const play = (s, how) => { if (how === 'ohne') { next.no = [...new Set([...(next.no || []), ...s.ids])]; for (const [k, v] of Object.entries(next.pick || {})) if (s.ids.includes(v)) wish[k] = null; says.push('OHNE ' + s.name); return; }
    if (s.slot === 'lead' && wish.lead) { wish.second = choose(s); says.push(s.name); return; } wish[s.slot] = choose(s); next.no = (next.no || []).filter(x => !s.ids.includes(x)); delete next.mute[{ bass: 'bass', drums: 'drums', perc: 'drums' }[s.slot] || 'melody']; if (how === 'nur') next.mute = Object.fromEntries(['drums', 'hats', 'bass', 'melody'].filter(k => k !== ({ bass: 'bass', drums: 'drums', perc: 'drums' }[s.slot] || 'melody')).map(k => [k, true])); says.push(s.name); };
  const how = s => /\b(ohne|keine?n?)\s/.test(s) || /\s(weg|raus|aus)\s*$/.test(s) ? 'ohne' : /\bnur\s/.test(s) ? 'nur' : '';
  let found = 0; for (const s of SAY) { if (found > 2) break; if (eat(new RegExp(`(?:\\s(?:ohne|keine?n?|nur|mit|und)(?:\\s(?:den|die|das|der|dem|einer?m?n?))?)?\\s(?:${s.src})(?=\\s)(?:\\s(?:weg|raus|aus|rein|dazu)(?=\\s))?`, 'u'), m => play(s, how(m[0] + ' ')))) found++; }
  if (!found) for (const s of names) if (t.includes(s.t)) { t = t.replace(s.t, ' '); hits++; play(s, /\b(ohne|kein\w*)\b/.test(t) ? 'ohne' : ''); break; }

  // Welten: "in die Wüste", "andere Welt", "bleib hier"
  eat(/\b(andere|neue|nächste|weitere)\s+(welt|landschaft|umgebung)\b|\b(anderer|neuer|nächster)\s+ort\b|\b(anderen|neuen|nächsten)\s+ort\b|\bwoanders(\s*hin)?\b|\breise?\s+weiter\b/, () => { goal = 'next'; }) ||
  eat(/\b(bleib\w*|warte)\s+(hier|da|in dieser welt)\b|\bhierbleiben\b/, () => { next.journey = false; says.push('BLEIBT HIER'); }) ||
  eat(/\b(reisen?|weiterreisen|weiterziehen)\b/, () => { next.journey = true; goal = 'next'; });
  // Bei mehreren Treffern gewinnt der genauere: „neben dem Auto“ vor „Auto“. Allgemeine Wörter wie „Stadt“ zeigen jedes Mal eine andere.
  if (goal === null) {
    const [id] = WORLD_IDS.map(w => [w, (t.match(WORLDS[w].words)?.[0] || '').trim().length]).filter(m => m[1]).sort((a, b) => b[1] - a[1])[0] || [];
    if (id) eat(WORLDS[id].words, () => { goal = id; places++; });
    else for (const [re, ids] of KINDS) if (eat(new RegExp('(?:\\s(?:andere|neue|nächste|weitere)[nrs]?)?' + re.source), () => { goal = nextWorld(next, ids); places++; })) break;
  }

  // "nur Drums", "ohne Hats", "Melodie weg", "Bass wieder rein"
  eat(/\b(alles)\s+(wieder\s+)?(rein|an|zurück)\b/, () => { next.mute = {}; says.push('ALLES REIN'); });
  for (const [id, w] of LAYERS) {
    const L = LAYER_NAME[id];
    eat(new RegExp(`\\bnur\\s+(?:die|den|das|noch\\s+)?\\s*${w}\\b`), () => {
      next.mute = Object.fromEntries(LAYERS.filter(l => l[0] !== id).map(l => [l[0], true]));
      says.push('NUR ' + L);
    }) ||
    eat(new RegExp(`\\b(?:ohne|keine?n?)\\s+(?:die\\s+|den\\s+)?${w}\\b|\\b${w}\\s+(?:weg|raus|aus|stumm)\\b`), () => { next.mute[id] = true; says.push('OHNE ' + L); }) ||
    eat(new RegExp(`\\b${w}\\s+(?:wieder\\s+)?(?:rein|an|zurück|dazu)\\b`), () => { delete next.mute[id]; says.push(L + ' REIN'); });
  }
  eat(/\b(neue|andere)\s+(melodien?|melody)\b/, () => { next.melody = hash(state.melody + 'm' + text); says.push('NEUE MELODIE'); });
  eat(/\b(mehr|fetter\w*|lauter\w*|viel|dicke\w*|fette\w*)\s+(bass|808|bässe)\b|\b(bass|808)\s+(lauter|fetter|härter|hoch)\b/, () => { delete next.mute.bass; move('bass', .22, 'MEHR BASS'); });
  eat(/\b(weniger|leiserer)\s+(bass|808)\b|\b(bass|808)\s+(leiser|runter)\b/, () => move('bass', -.22, 'WENIGER BASS'));
  eat(/\b(mehr|schnellere|viele?)\s+(hi\s*-?\s*hats?|hihats?|hats?)\b/, () => { delete next.mute.hats; move('hats', .3, 'MEHR HATS'); });
  eat(/\bweniger\s+(hi\s*-?\s*hats?|hihats?|hats?)\b/, () => move('hats', -.3, 'WENIGER HATS'));

  // Wetter
  eat(/\b(kein(en)?|ohne)\s+regen\b|\bregen\s+(weg|aus)\b/, () => { next.rain = 0; says.push('KEIN ' + WORLDS[next.world].weather); }) ||
  eat(/\b(weniger|leichter|leichten|leichtem)\s+regen\b/, () => { next.rain = clamp(next.rain - .3); says.push('WENIGER ' + WORLDS[next.world].weather); }) ||
  eat(/\b(schneesturm|sandsturm|blasen|funken|nebel)\b/, () => { next.rain = 1; }) ||
  eat(/\b(gewitter|sturm|stürmisch\w*|unwetter|blitze?|donner)\b/, () => { next.rain = 1; says.push(WORLDS[next.world].storm ? 'GEWITTER' : 'STURM'); }) ||
  eat(/\b(mehr|viel|starke\w*|heftige\w*)?\s*regen\b/, () => { next.rain = clamp(Math.max(next.rain + .25, .8)); says.push('MEHR ' + WORLDS[next.world].weather); });

  // Tempo
  eat(/\b(\d{2,3})\s*(bpm|beats)?\b/, m => { const n = +m[1]; if (n >= 60 && n <= 200) { next.bpm = n; says.push(n + ' BPM'); } });
  eat(/\bnicht so schnell\b|\blangsamer\b|\bslower\b/, () => { next.bpm = clamp(next.bpm - 8 * amt, 60, 200); says.push(next.bpm + ' BPM'); });
  eat(/\bnicht so langsam\b|\bschneller\b|\bfaster\b/, () => { next.bpm = clamp(next.bpm + 8 * amt, 60, 200); says.push(next.bpm + ' BPM'); });

  // Stimmung
  eat(/\bnicht so (hart|aggressiv|krass)\b|\b(weicher|sanft\w*|chillig\w*|chill|ruhig\w*|entspannt\w*|softer)\b/, () => move('hard', -.25, 'WEICHER'));
  eat(/\b(härter\w*|harte\w*|hart|aggressiv\w*|brutal\w*|krasser|wütend\w*|harder)\b/, () => move('hard', .25, 'HÄRTER'));
  eat(/\bnicht so (dunkel|düster)\b|\b(heller|fröhlich\w*|happy|sonnig\w*)\b/, () => move('dark', -.3, 'HELLER'));
  eat(/\b(dunkl\w*|dunkel|düster\w*|böse\w*|gruselig\w*|creepy|finster\w*|darker)\b/, () => move('dark', .25, 'DUNKLER'));

  eat(/\b(drop|dropp\w*|abriss|bassdrop)\b/, () => { drop = true; says.push('DROP'); });
  eat(/\s(neu|neue[rsnm]?|andere[rsnm]?|anders|nochmal|überrasch\w*)\b/, () => { fresh = true; next.fromWords = true; says.push('NEU'); });
  eat(/\blauter\b/, () => { next.vol = clamp(next.vol + .2, 0, 1.2); says.push('LAUTER'); });
  eat(/\bleiser\b/, () => { next.vol = clamp(next.vol - .2, .1, 1.2); says.push('LEISER'); });
  if (tokens(text).length <= 4) {
    eat(/\b(stopp?|pause|ruhe|halt|aus)\b/, () => { next.playing = false; says.push('PAUSE'); }) ||
    eat(/\b(weiter|play|start|los|an)\b/, () => { next.playing = true; says.push('WEITER'); });
  }

  const rest = tokens(t).filter(w => !FILLER.has(w));
  const quiet = says.includes('PAUSE');
  if (hits && !quiet) next.playing = true;

  // Kein Befehl dabei, höchstens ein Ort? Dann baut der Satz selbst einen neuen Beat.
  const vague = hits === places && (places === 0 || rest.length >= 2);
  if (vague && !sign && tokens(text).length) { fresh = true; next.playing = true; }
  if (!next.genre && !sign && !quiet) {
    const ids = Object.keys(GENRES); next.genre = ids[hash(text) % ids.length];
    if (!says.some(s => s.endsWith('BPM'))) next.bpm = GENRES[next.genre].bpm;
    fresh = true;
  }
  if (fresh) {
    next.seed = hash(tokens(text).join(' ') + (next.fromWords ? state.seed : ''));
    next.melody = next.sound = next.drumset = next.seed; next.pick = {};
  }
  next.pick = Object.fromEntries(Object.entries({ ...(next.pick || {}), ...wish }).filter(e => e[1]));
  delete next.fromWords;
  let to = next;
  if (goal && goal !== 'next') to = goTo(next, goal); else if (goal === 'next' || (fresh && !quiet)) to = goTo(next, nextWorld(next));
  const travel = to.world !== state.world && !fresh;
  if (travel && goal === 'next' || (travel && !says.length)) says.push(WORLDS[to.world].name.toUpperCase());
  if (!sign) {
    const name = next.genre ? GENRES[next.genre].name.toUpperCase() : '';
    sign = fresh ? `${name} ${next.bpm}` : says.slice(-2).join(' ') || name;
  }
  return { next: to, sign, hint, hits, vague, fresh, travel, drop, rest };
}

const voiceOf = (s, seed) => { const x = typeof s === 'string' && SAY.find(q => q.re.test(s.toLowerCase())); return x ? { [x.slot]: x.ids[seed % x.ids.length] } : {}; };
// Antwort der KI prüfen, bevor sie irgendetwas verändert.
export function fromAI(a, state, text) {
  if (!a || typeof a !== 'object' || !GENRES[a.genre]) return null;
  const num = (v, d, lo = 0, hi = 1) => Number.isFinite(+v) && v !== null ? clamp(+v, lo, hi) : d;
  const g = GENRES[a.genre];
  const seed = hash(tokens(text).join(' '));
  const mute = {};
  if (Array.isArray(a.mute)) for (const m of a.mute) if (LAYER_NAME[m]) mute[m] = true;
  return {
    next: { ...goTo({ ...state, seed, genre: a.genre }, WORLDS[a.world] ? a.world : nextWorld({ ...state, seed, genre: a.genre })), genre: a.genre, bpm: Math.round(num(a.bpm, g.bpm, 60, 200)), hard: num(a.hard, .5), dark: num(a.dark, .5),
      rain: num(a.rain, g.look.rain), bass: num(a.bass, .6), hats: num(a.hats, .5), mute, seed, melody: seed, sound: seed, drumset: seed, pick: voiceOf(a.instrument, seed), playing: true },
    sign: String(a.sign || g.name).replace(/[^\p{L}\p{N}\s.:&-]/gu, '').trim().slice(0, 18).toUpperCase() || g.name.toUpperCase(),
    fresh: true, travel: false, drop: false, hint: '', hits: 1, vague: false, rest: [],
  };
}

// Wurde gesprochen statt getippt? Diktat fügt mehrere Wörter in einem Rutsch ein, Finger nie. Einfügen aus der Ablage zählt nicht.
export function spoken(before, now, type = '') {
  if (/dictation/i.test(type)) return true; if (/paste|drop|delete|history/i.test(type)) return false;
  let i = 0; while (i < before.length && before[i] === now[i]) i++; return /\S\s+\S/.test(now.slice(i));
}

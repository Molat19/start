// Wer spielt was: je Genre eine Besetzung, aus der jeder Beat seine eigene Band zieht. Und welches Wort welches Instrument meint.
import { rng, hash } from './genres.js';

const w = s => s.trim().split(/\s+/);
// Gewichtet durch Wiederholung. „lab“ heißt: vom Klanglabor berechnet statt aufgenommen.
export const CAST = {
  trap: {
    lead: w('lab lab lab lab steinway gmweich kawai spieldose spieldose celesta kristall feenglocke glocken handglocken floete shakuhachi panfloete okarina pfeifen harfe konzertharfe volksharfe koto dantranh sitar kalimba kalkenia mbira1 mbira2 marimba marimbaecht vibraphon balafon rhodes dxpiano dxweit konzertgitarre westerngitarre gretsch hofner flageolett pizzicato hackbrett strumstick steeldrum sinus echotropfen'),
    second: w('chor chorooh geige cello floete klarinette oboe sinus halo solostimme psalter vibbogen englischhorn harfe celesta gretsch'),
    pad: w('lab lab warmpad chorooh synthstreicher2 raumstimme halo streicherlangsam glasbogen atmosphaere sweep eisregen orgelleise synthstimme'),
    bass: w('808'), drums: w('lab lab lab lab lab gmkit25 klub lofi studio funken'), perc: w('- - holz bongo darbuka tabla metall klatschen rasseln conga'), keys: w('lab') },
  darktrap: {
    lead: w('lab lab lab spieldose spieldose roehrenglocken roehren kirchenglocke cembalo2 cembalo3 celesta weinglas cello celli steinwaysoft knight honkytonk kirchenorgel orgelleise psalter psalterzupf fagott englischhorn bfbass bftenor hofner emily chor solostimme vibbogen shakuhachi xyloweich mbira1 nyunga harmonium glasbogen'),
    second: w('chor chorooh cello celli tremolo solostimme kirchenorgel geigelangsam roehrenspiel vibbogen horn'),
    pad: w('lab lab chor chorooh synthstimme metallflaeche raumstimme tremolo cellitremolo kirchenorgel2 kobold soundtrack baesse glasbogen orgelleise'),
    bass: w('808'), drums: w('lab lab lab lab lab lofi bunker klub orchester stadion'), perc: w('- - metall rahmen tabla holz'), keys: w('lab') },
  drill: {
    lead: w('lab lab streicher geigenzupf pizzicato celliupf steinway kawai knight gmhell cembalo1 floete oboe klarinette bfaltkurz altsax hackbrett harfe chor celli bratsche dtrompete horn spieldose koto hofnerkurz konzertgitarre orgelren rhodes sinus synthstreicher3'),
    second: w('chor cello geigen bratschen streicher horn posaune solostimme floete tremolo'),
    pad: w('lab lab streicherlangsam chor chorooh synthstreicher tremolo soundtrack celli orchesterflaeche warmpad'),
    bass: w('808'), drums: w('lab lab lab lab lab gmkit25 funken marsch studio'), perc: w('- metall holz holz tabla klatschen'), keys: w('lab') },
  house: {
    lead: w('lab lab vibraphon vibhart marimba marimbaecht kalimba steeldrum gmhell altsax tenorsaxkurz saxellokurz trompete floete celesta harfe funkgitarre jazzgitarre percorgel glocken balafon okarina'),
    second: w('altsax tenorsax sopransax floete trompete solostimme geigen streicher vibbogen mundc'),
    pad: w('lab warmpad synthstreicher streicher polysynth halo helligkeit orgelbreit chorooh sweep'),
    keys: w('lab lab rhodes rhodes rhodesweit dxpiano dxweit hammond percorgel orgelbreit steinway gmhell gmelektrofluegel clavinet vibraphon blaeser synthblech3 polysynth txpiano fmpiano akkordeon marimba'),
    bass: w('lab lab lab synthbass2 synthbass1 fingerbass popbass slapbass fretless kontrabasszupf'), drums: w('lab lab lab lab lab klub funken gmkit25'), perc: w('conga conga bongo darbuka cajon rasseln rasseln holz tabla klatschen') },
  techno: {
    lead: w('lab lab lab saege rechteck saegebreit charang chiffer calliope sinus roehrenglocken kristall handglocken glocken vibbogen xylohart echotropfen'),
    second: w('chor geigen saegebreit synthstimme quinten solostimme glasbogen'),
    pad: w('lab lab metallflaeche glasbogen sweep raumstimme kobold echotropfen synthstimme soundtrack halo'),
    keys: w('lab lab lab lab polysynth synthblech3 synthblech saegebreit quinten rockorgel orchesterhit roehrenspiel xylohart metallflaeche'),
    bass: w('lab lab lab lab acidbass synthbass4 synthbass1'), drums: w('lab lab lab lab lab lab lab klub funken'), perc: w('- metall metall rahmen tabla conga rasseln klatschen darbuka') },
  rock: {
    lead: w('emily emily hofner gretsch overdrive zerrgitarre rockorgel orgellaut trompete mund64 geige altsax'),
    second: w('hammond rockorgel steinway kawai honkytonk streicher rhodes westerngitarre zwoelfsaiter mandoline'),
    pad: w('- hammond orgelbreit streicherlangsam rockorgel rueckkopplung'),
    keys: w('hofner gretsch emily'), bass: w('knurrbass knurrbass plektrumbass fingerbass'), drums: w('proberaum garage halle halle stadion bunker lofi jazzclub gmkit16'), perc: w('- - - rasseln cajon') },
};
// Einem Set fehlt manchmal eine Trommel. Dann leiht es sie sich beim nächsten passenden.
const LEND = { rock: w('halle proberaum jazzclub gmkit0'), else: w('gmkit25 klub lofi gmkit0') };
export const lenders = (kit, genre) => (/^(proberaum|garage|bunker|halle|stadion|jazzclub|besen|orchester|marsch|lofi)$/.test(kit) || genre === 'rock' ? LEND.rock : LEND.else).filter(k => k !== kit);
export const ACOUSTIC = w('jazzclub lofi proberaum garage bunker halle stadion besen orchester marsch gmkit0 gmkit11 gmkit16 gmkit48');

// Kleine Farbtupfer an den Übergängen
const COLOR = { trap: w('windspiel vinyl - -'), darktrap: w('gongs kino kino -'), drill: w('kino gongs - -'), house: w('windspiel windspiel vinyl -'), techno: w('kino gongs -'), rock: w('- -') };
// Die Band eines Beats. Gleiche Zahlen, gleiche Band. pick: was jemand ausdrücklich haben will, no: was nicht.
export function band(genre, sound, drums, pick = {}, no = []) {
  const c = CAST[genre], r = rng(hash(`${sound}|band|${genre}`)), d = rng(hash(`${drums}|set|${genre}`)), from = (l, f = r) => { const v = f(), a = l.filter(x => !no.includes(x)); return a.length ? a[Math.floor(v * a.length)] : 'lab'; };
  const o = { lead: from(c.lead), second: from(c.second), pad: from(c.pad), keys: from(c.keys), bass: from(c.bass), drums: from(c.drums, d), perc: from(c.perc, d), swell: from(['becken', 'becken', 'kino'], d), color: from(COLOR[genre], d), lab: hash(`${drums}|lab`), tone: hash(`${sound}|ton`) };
  if (o.second === o.lead) o.second = 'chorooh'; for (const [k, v] of Object.entries(pick)) if (v) o[k] = v; return o;
}
export const packs = b => [...new Set([b.lead, b.second, b.pad, b.keys, b.bass, b.drums, b.perc, b.swell, b.color].filter(x => x && !['lab', '808', '-'].includes(x)))];

// Gesprochene Namen. Reihenfolge zählt: „Kirchenorgel“ vor „Orgel“. Steht hinter dem Namen ein *, wählt jedes Mal der Zufall unter den Aufnahmen.
const SPOKEN = [
  [/e-?\s?-?piano|elektro\s?piano|rhodes|fender/, 'E-PIANO', 'rhodes rhodesweit dxpiano dxweit'], [/cembal\w*/, 'CEMBALO', 'cembalo1 cembalo2 cembalo3 cembalolaute gmcembalo'], [/saloon\s?klavier|honky\s?tonk|kneipenklavier/, 'SALOONKLAVIER', 'honkytonk knight'], [/klavier\w*|piano|flügel/, 'KLAVIER', 'steinway kawai steinwaysoft knight yamaha gmfluegel gmhell gmweich'], [/clavinet/, 'CLAVINET', 'clavinet'],
  [/kirchenorgel\w*|pfeifenorgel/, 'KIRCHENORGEL', 'orgellaut kirchenorgel kirchenorgel2 orgelleise orgelrenvoll'], [/harmonium/, 'HARMONIUM', 'harmonium'], [/(hammond\s?)?orgel\w*|hammond/, 'ORGEL', 'hammond rockorgel percorgel orgelbreit'], [/akkordeon\w*|ziehharmonika|musette/, 'AKKORDEON', 'akkordeon musette'], [/bandoneon/, 'BANDONEON', 'bandoneon'],
  [/shakuhachi|bambusflöte\w*/, 'SHAKUHACHI', 'shakuhachi'], [/panflöte\w*/, 'PANFLÖTE', 'panfloete'], [/blockflöte\w*/, 'BLOCKFLÖTE', 'bfsopran bfalt bftenor bfbass blockfloete'], [/piccolo\w*/, 'PICCOLO', 'piccolo'], [/(quer)?flöte\w*/, 'FLÖTE', 'floete panfloete bfalt shakuhachi'], [/okarina\w*/, 'OKARINA', 'okarina okaklein gmokarina'], [/mundharmonika/, 'MUNDHARMONIKA', 'mundc mund64 mundhand mundharmonika'],
  [/saxo(ph|f)on\w*|sax/, 'SAXOFON', 'altsax tenorsax sopransax baritonsax saxello'], [/klarinette\w*/, 'KLARINETTE', 'klarinette'], [/englischhorn/, 'ENGLISCHHORN', 'englischhorn'], [/oboe\w*/, 'OBOE', 'oboe'], [/fagott/, 'FAGOTT', 'fagott'], [/dudelsack/, 'DUDELSACK', 'dudelsack'], [/shehnai|shenai|schalmei/, 'SHEHNAI', 'shenai'], [/pfeifen|gepfiffen\w*/, 'PFEIFEN', 'pfeifen'],
  [/trompete\w*/, 'TROMPETE', 'trompete dtrompete'], [/posaune\w*/, 'POSAUNE', 'posaune'], [/tuba/, 'TUBA', 'tuba'], [/waldhorn|hörner\w*|horn/, 'HÖRNER', 'horn'], [/bläser\w*|brass/, 'BLÄSER', 'blaeser blaeser2 synthblech3'], [/orchester\s?(schlag|hit)/, 'ORCHESTERSCHLAG', 'orchesterhit'],
  [/kontrab(a|ä)ss\w*/, 'KONTRABASS', 'kontrabasszupf', 'bass'], [/cello|celli|violoncello/, 'CELLO', 'cello celli cellitremolo'], [/bratsche\w*|viola/, 'BRATSCHE', 'bratsche bratschen'], [/fiedel|fiddle/, 'FIEDEL', 'fiedel'], [/geigen?|violinen?/, 'GEIGE', 'geige geigelangsam geigen'], [/pizzicato/, 'PIZZICATO', 'pizzicato geigenzupf celliupf'], [/streicher\w*|strings/, 'STREICHER', 'streicher tremolo pizzicato'], [/psalter/, 'PSALTER', 'psalter psalterzupf'],
  [/harfe\w*/, 'HARFE', 'harfe konzertharfe volksharfe'], [/sitar\w*/, 'SITAR', 'sitar'], [/koto/, 'KOTO', 'koto'], [/shamisen/, 'SHAMISEN', 'shamisen'], [/taish[oō]goto/, 'TAISHOGOTO', 'taishogoto'], [/dan\s?tranh|đàn tranh/, 'DAN TRANH', 'dantranh dantranhvib'], [/kalimba\w*|daumenklavier/, 'KALIMBA', 'kalimba kalkenia kaltansania'], [/mbira\w*/, 'MBIRA', 'mbira1 mbira2 nyunga'], [/hackbrett/, 'HACKBRETT', 'hackbrett'], [/banjo\w*/, 'BANJO', 'banjo'], [/mandoline\w*/, 'MANDOLINE', 'mandoline'], [/ukulele\w*/, 'UKULELE', 'ukulele'],
  [/(e|elektro)\s?-?\s?gitarren?|stromgitarren?/, 'E-GITARRE', 'hofner gretsch emily cleangitarre'], [/verzerrte gitarren?|zerrgitarren?|metal\s?gitarren?/, 'VERZERRTE GITARRE', 'zerrgitarre overdrive'], [/(akustische?|akustik|western|konzert)\s?-?\s?gitarren?/, 'AKUSTIKGITARRE', 'konzertgitarre westerngitarre zwoelfsaiter'], [/gitarren?|guitar/, 'GITARRE', 'konzertgitarre westerngitarre hofner gretsch emily jazzgitarre'],
  [/slap\s?-?\s?bass/, 'SLAPBASS', 'slapbass', 'bass'], [/acid\s?-?\s?bass/, 'ACID-BASS', 'acidbass', 'bass'], [/synth\s?-?\s?bass/, 'SYNTHBASS', 'synthbass1 synthbass2 synthbass4', 'bass'], [/(e|elektro)\s?-?\s?bass|bassgitarre|echte[rnm]? bass|fretless/, 'E-BASS', 'fingerbass plektrumbass fretless knurrbass', 'bass'],
  [/spieldose\w*|spieluhr\w*/, 'SPIELDOSE', 'spieldose'], [/celesta/, 'CELESTA', 'celesta'], [/glockenspiel\w*/, 'GLOCKENSPIEL', 'glocken gmglocken'], [/röhrenglocken?/, 'RÖHRENGLOCKEN', 'roehrenglocken roehren'], [/kirchenglocken?/, 'KIRCHENGLOCKE', 'kirchenglocke'], [/glocken|glöckchen|bells?/, 'GLOCKEN', 'handglocken feenglocke glocken roehrenglocken'], [/weingl(a|ä)s\w*|gläser/, 'WEINGLÄSER', 'weinglas glasbogen'], [/vibra(ph|f)on\w*/, 'VIBRAPHON', 'vibraphon vibhart vibweich vibbogen'], [/marimba\w*/, 'MARIMBA', 'marimba marimbaecht'], [/xylo(ph|f)on\w*/, 'XYLOFON', 'xylofon xylohart xyloweich'], [/balafon/, 'BALAFON', 'balafon balafonweich'], [/steel\s?-?\s?drums?/, 'STEELDRUM', 'steeldrum'], [/taiko\w*/, 'TAIKO', 'taiko'],
  [/chöre|chor|choir/, 'CHOR', 'chor chorooh'], [/flächen?|pads?/, 'FLÄCHE', 'warmpad halo sweep atmosphaere glasbogen raumstimme', 'pad'], [/synthesizer|synths?/, 'SYNTH', 'saege rechteck saegebreit charang sinus polysynth chiffer'],
  [/congas?/, 'CONGAS', 'conga', 'perc'], [/bongos?/, 'BONGOS', 'bongo', 'perc'], [/darbuka\w*/, 'DARBUKA', 'darbuka', 'perc'], [/cajon|cajón/, 'CAJÓN', 'cajon', 'perc'], [/tablas?/, 'TABLA', 'tabla', 'perc'], [/rahmentrommeln?/, 'RAHMENTROMMEL', 'rahmen', 'perc'], [/shaker|rasseln?|maracas/, 'RASSELN', 'rasseln', 'perc'], [/claps?|klatschen/, 'KLATSCHEN', 'klatschen', 'perc'], [/holzblöcke?|holzblock|holz/, 'HOLZ', 'holz', 'perc'],
  [/(echte[sn]?|akustische[sn]?|live)\s+(schlagzeug|drums?|trommeln)/, 'ECHTES SCHLAGZEUG', 'halle proberaum jazzclub lofi garage stadion', 'drums'], [/(jazz|besen)\s?-?\s?(schlagzeug|drums?)/, 'JAZZ-SCHLAGZEUG', 'jazzclub besen', 'drums'], [/marsch\s?-?\s?(trommeln?|kapelle|drums?)/, 'MARSCHTROMMELN', 'marsch', 'drums'], [/(808|909)\s?-?\s?(drums?|schlagzeug)/, '808-DRUMS', 'gmkit25', 'drums'], [/drum\s?-?\s?(computer|machine)|drumcomputer|rhythmusmaschine|elektronische[sn]?\s+(schlagzeug|drums?)/, 'DRUMCOMPUTER', 'lab', 'drums'],
];
export const SAY = SPOKEN.map(([re, name, ids, slot = 'lead']) => ({ re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${re.source})(?![\\p{L}\\p{N}])`, 'u'), src: re.source, name, ids: w(ids), slot }));
export const SLOT = { Bass: 'bass', 'Flächen': 'pad' };

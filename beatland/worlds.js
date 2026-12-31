// Zweiundfünfzig Orte. Farben sind linear (vor der Tonwertkurve).
// Ein Ort = Stimmung (Licht, Himmel) + Boden (Material) + Gelände (kind, siehe shaders.js) + das, was dort steht (places.js).
// surface: 0 Wasser, 1 nasse Straße, 2 Eis, 3 Lava, 4 fester Boden, 5 Wolkenmeer, 6 Spiegelsee
// part: 0 Regen, 1 Schnee, 2 Asche, 3 Schwebteilchen, 4 Sand, 5 Glühwürmchen, 6 nichts, 7 Blätter
// sun: [Richtung, Höhe]   low/flat/steep/high: Ufer, Flächen, Fels, Gipfel   mist: [Dichte, Abfall nach oben]   grass: [Dichte, Höhe]
// road: [halbe Breite, Art]  1 Landstraße, 2 Autobahn, 3 Stadtstraße, 4 Weg, 5 Pflaster, 6 Platz   wide: Tal oder Fluss breiter machen
// cam: y Höhe, v Tempo, x Spur, up Blick nach oben, fov, still: die Kamera bleibt stehen
const MOOD = {
  regen:   { sun: [-.7, .42], sunC: [.30, .32, .34], hor: [.170, .194, .208], top: [.058, .072, .088], amb: [.112, .128, .142], cloud: .82, weather: 'REGEN', part: 0 },
  grau:    { sun: [-.9, .38], sunC: [.80, .74, .62], hor: [.330, .355, .366], top: [.115, .150, .190], amb: [.165, .188, .210], cloud: .66, weather: 'NEBEL', part: 6 },
  morgen:  { sun: [.42, .15], sunC: [1.45, .92, .62], hor: [.560, .450, .400], top: [.135, .200, .330], amb: [.205, .215, .270], cloud: .34, weather: 'NEBEL', part: 6 },
  tag:     { sun: [-.8, .52], sunC: [1.45, 1.28, 1.06], hor: [.470, .580, .680], top: [.105, .215, .400], amb: [.215, .265, .330], cloud: .42, weather: 'WIND', part: 6 },
  abend:   { sun: [-.62, .13], sunC: [1.55, .78, .40], hor: [.560, .345, .260], top: [.115, .140, .245], amb: [.165, .150, .190], cloud: .44, weather: 'WIND', part: 6 },
  blau:    { sun: [-.5, .30], sunC: [.120, .135, .170], hor: [.115, .140, .200], top: [.022, .036, .082], amb: [.066, .082, .118], cloud: .40, weather: 'WIND', part: 6 },
  nacht:   { sun: [-.7, .55], sunC: [.085, .110, .155], hor: [.036, .050, .074], top: [.006, .010, .023], amb: [.036, .048, .070], cloud: .34, weather: 'REGEN', part: 0 },
};
const GROUND = {
  moos:   { low: [.040, .038, .036], flat: [.090, .110, .030], steep: [.056, .053, .050], high: [.50, .52, .55], tip: [.185, .200, .055] },
  wald:   { low: [.030, .028, .022], flat: [.044, .054, .022], steep: [.040, .040, .034], high: [.06, .07, .04], tip: [.085, .105, .040] },
  schnee: { low: [.62, .67, .74], flat: [.70, .74, .80], steep: [.085, .092, .108], high: [.76, .80, .86], snow: [-9, 5], tip: [.3, .3, .3] },
  sand:   { low: [.38, .235, .125], flat: [.42, .262, .142], steep: [.36, .215, .110], high: [.42, .26, .14], tip: [.3, .2, .1] },
  gras:   { low: [.090, .072, .036], flat: [.125, .098, .042], steep: [.090, .078, .060], high: [.13, .11, .06], tip: [.400, .290, .125] },
  stein:  { low: [.045, .045, .048], flat: [.060, .060, .062], steep: [.050, .050, .053], high: [.06, .06, .06], tip: [.1, .1, .08] },
  gruen:  { low: [.060, .055, .035], flat: [.070, .115, .030], steep: [.085, .095, .060], high: [.10, .13, .05], tip: [.170, .240, .060] },
};
const AIR = (rain, wind, night, rumble, freq, sea = 0) => ({ rain, wind, night, rumble, freq, sea }), SPACE = (lp, verb, echo) => ({ lp, verb, echo });
const RED = [1, .085, .055], WARM = [1, .50, .20], COLD = [.62, .82, 1];
// \b kennt keine Umlaute („Ägypten“), darum Leerzeichen und Bindestriche als Wortgrenze
export const word = re => new RegExp('(?:^|[\\s-])(?:' + re.source.replace(/^\\b|\\b$/g, '') + ')(?=[\\s-]|$)');
const W = (name, group, mood, ground, o) => ({ name, group, storm: false, snow: [999, 10], grass: [0, .3], aurora: 0, foam: 0, wave: 0, wide: 0, road: [0, 0], lamp: RED, water: [.010, .016, .018], surface: 0, fogK: .0030, mist: [.008, .09],
  space: SPACE(1, 1.2, 1.1), ...MOOD[mood], ...GROUND[ground], ...o, cam: { y: 1.75, v: 1, x: 0, up: 3, fov: 46, ...o.cam }, words: word(o.words) });
const ROOM = { y: 1.5, v: 0, still: true, up: .55, fov: 52 };

export const GROUPS = { berge: 'Berge', wasser: 'Flüsse und Meer', wald: 'Wälder', weite: 'Weite', strasse: 'Unterwegs', innen: 'Drinnen', stadt: 'Städte' };
export const WORLDS = {
  // ---- Berge ----
  regen: W('Regenfjord', 'berge', 'regen', 'moos', { kind: 0, storm: true, snow: [50, 14], high: [.30, .32, .34], flat: [.062, .078, .032], fogK: .0024, mist: [.008, .06], water: [.007, .011, .013], grass: [.40, .30], tip: [.110, .125, .050],
    air: AIR(1, .1, 0, 0, 420), space: SPACE(1, 1, 1), words: /\b(regenland|regenfjord|fjord|norwegen|bergsee|see)\b/ }),
  hochland: W('Hochland', 'berge', 'grau', 'moos', { kind: 1, part: 0, weather: 'REGEN', snow: [42, 14], fogK: .0020, mist: [.006, .11], water: [.012, .020, .022], grass: [.95, .26],
    air: AIR(.12, .5, 0, 0, 500), words: /\b(hochland|highlands?|schottland|island|moos|hügel)\b/ }),
  nebelmeer: W('Nebelmeer', 'berge', 'morgen', 'moos', { kind: 8, surface: 5, sun: [.28, .15], cloud: .30, low: [.075, .070, .068], flat: [.090, .088, .062], steep: [.070, .064, .064], high: [.62, .62, .66], snow: [24, 14], fogK: .0024, mist: [.004, .20], cam: { y: 5.2 },
    air: AIR(0, .7, 0, 0, 560), space: SPACE(1.2, 1.9, 1.3), words: /\b(nebelmeer|wolken|gipfel|himmel|alpen)\b/ }),
  felstuerme: W('Felstürme', 'berge', 'abend', 'gruen', { kind: 23, surface: 4, sun: [-1.0, .24], sunC: [1.70, 1.00, .60], hor: [.440, .340, .310], top: [.110, .165, .310], cloud: .36, steep: [.340, .275, .225], high: [.40, .34, .29], flat: [.074, .096, .028], fogK: .0018, mist: [.002, .16], grass: [.9, .28], tip: [.210, .220, .070],
    air: AIR(0, .6, .25, 0, 520), space: SPACE(1.1, 1.6, 1.3), words: /\b(felst(urm|ürme)|dolomiten|südtirol|felsen|zinnen)\b/ }),
  karst: W('Karstfluss', 'berge', 'morgen', 'gruen', { kind: 15, land: 'China', wide: 7, sun: [.5, .20], sunC: [1.05, .84, .62], hor: [.400, .400, .370], top: [.110, .165, .225], steep: [.105, .110, .080], flat: [.055, .085, .028], fogK: .0026, mist: [.005, .07], water: [.016, .034, .028], cam: { y: 1.6 },
    air: AIR(0, .2, .5, 0, 600), space: SPACE(1, 1.6, 1.4), words: /\b(karst\w*|china|guilin|zuckerhüte?|kegelberge?)\b/ }),
  canyon: W('Canyon', 'berge', 'abend', 'sand', { kind: 6, sun: [-.95, .40], sunC: [1.35, .92, .60], hor: [.520, .400, .320], top: [.150, .195, .285], amb: [.190, .165, .170], cloud: .36, low: [.200, .120, .075], flat: [.265, .160, .098], steep: [.255, .118, .066], high: [.30, .18, .11], weather: 'SAND', fogK: .0022, mist: [.006, .10], water: [.030, .036, .030],
    air: AIR(.08, .6, .3, 0, 480), space: SPACE(1, 1.7, 1.8), words: /\b(canyon|arizona|utah|klippen?)\b/ }),
  vulkan: W('Vulkan', 'berge', 'regen', 'stein', { kind: 13, surface: 3, part: 2, weather: 'ASCHE', sun: [-.6, .30], sunC: [.230, .165, .135], hor: [.100, .078, .072], top: [.042, .038, .042], amb: [.078, .068, .068], cloud: .92, low: [.017, .016, .016], flat: [.026, .025, .025], steep: [.022, .021, .022], high: [.05, .05, .052], fogK: .0026, mist: [.006, .09],
    air: AIR(.18, .3, 0, 1.8, 1500), space: SPACE(1.1, 1.1, .8), words: /\b(vulkan|lava|feuer|hölle|glut|asche|magma)\b/ }),
  eis: W('Eiswelt', 'berge', 'tag', 'schnee', { kind: 3, surface: 2, part: 1, weather: 'SCHNEE', sun: [.9, .20], sunC: [1.00, .74, .54], hor: [.440, .480, .530], top: [.120, .195, .310], amb: [.190, .240, .320], fogK: .0024, mist: [.007, .10], water: [.040, .090, .118],
    air: AIR(0, 1, 0, 0, 800), space: SPACE(1.2, 1.8, 1.1), words: /\b(eis|eiswelt|schnee|arktis|antarktis|winter|gletscher|nordpol|südpol)\b/ }),
  polarnacht: W('Polarnacht', 'berge', 'nacht', 'schnee', { kind: 4, surface: 2, part: 1, weather: 'SCHNEE', aurora: 1, sun: [-.8, .50], sunC: [.105, .140, .200], hor: [.034, .058, .082], top: [.005, .010, .026], amb: [.040, .062, .092], cloud: .20, low: [.42, .47, .55], flat: [.50, .55, .64], steep: [.055, .062, .080], high: [.56, .62, .72], fogK: .0028, mist: [.010, .10], water: [.010, .024, .036],
    air: AIR(0, .6, 0, 0, 700), space: SPACE(1.1, 2, 1.3), words: /\b(polarnacht|polarlichter?|nordlichter?|aurora|sternenhimmel)\b/ }),
  // ---- Flüsse und Meer ----
  wasserfall: W('Wasserfälle', 'wasser', 'grau', 'moos', { kind: 18, part: 0, weather: 'GISCHT', wide: 2, steep: [.046, .046, .042], flat: [.066, .098, .028], fogK: .0028, mist: [.010, .10], water: [.012, .022, .024], grass: [.8, .3],
    air: AIR(1.3, .2, 0, .7, 300), space: SPACE(1, 1.5, 1), words: /\b(wasserf(all|älle)|schlucht)\b/ }),
  herbstfluss: W('Herbstfluss', 'wasser', 'morgen', 'wald', { kind: 10, wide: 4, part: 7, weather: 'WIND', sun: [-.45, .24], sunC: [1.30, .86, .50], hor: [.440, .385, .320], top: [.135, .175, .235], amb: [.150, .150, .160], flat: [.120, .066, .026], low: [.050, .040, .028], fogK: .0034, mist: [.006, .10], water: [.016, .022, .020], grass: [.7, .3], tip: [.26, .16, .05],
    air: AIR(.22, .4, .2, 0, 700), words: /\b(herbst\w*|fluss|flüsse|bach|kanada|ufer)\b/ }),
  strand: W('Schwarzer Strand', 'wasser', 'grau', 'stein', { kind: 2, foam: 1, sun: [-.35, .30], sunC: [.52, .47, .42], hor: [.250, .272, .290], top: [.095, .118, .146], amb: [.130, .146, .162], cloud: .74, low: [.016, .016, .018], flat: [.024, .024, .026], steep: [.034, .034, .036], high: [.05, .055, .04], fogK: .0026, mist: [.007, .10], water: [.016, .026, .031], cam: { x: 3.2 },
    air: AIR(0, .45, 0, .2, 420, 1), space: SPACE(1, 1.2, 1.1), words: /\b(schwarze\w* strand|küste|ostsee|nordsee)\b/ }),
  lagune: W('Lagune', 'wasser', 'abend', 'sand', { kind: 22, foam: .5, sun: [-.5, .16], hor: [.560, .370, .265], top: [.075, .150, .260], cloud: .38, low: [.36, .28, .20], flat: [.44, .35, .25], steep: [.07, .085, .04], high: [.06, .09, .03], fogK: .0016, mist: [.003, .10], water: [.020, .085, .085], lamp: WARM, cam: { x: 3.0 },
    air: AIR(0, .2, .35, 0, 380, .7), space: SPACE(1, 1.1, 1.4), words: /\b(lagune|insel|palmen?|karibik|strand|südsee|malediven|tropen|hawaii|ibiza|urlaub)\b/ }),
  ozean: W('Offener Ozean', 'wasser', 'abend', 'stein', { kind: 17, wave: .55, sun: [-.18, .10], hor: [.520, .330, .280], top: [.090, .125, .225], cloud: .52, fogK: .0014, mist: [.003, .08], water: [.010, .022, .030], cam: { y: 2.4, v: 1.6, up: 2 },
    air: AIR(0, .5, 0, .3, 360, 1.1), space: SPACE(1, 1.3, 1.3), words: /\b(ozean|meer|wellen|atlantik|pazifik|hohe see|segeln)\b/ }),
  schiff: W('Auf dem Schiff', 'wasser', 'blau', 'stein', { kind: 17, wave: .8, sun: [.25, .10], sunC: [.420, .260, .200], hor: [.235, .210, .240], top: [.030, .046, .098], amb: [.080, .092, .130], cloud: .46, fogK: .0024, mist: [.005, .08], water: [.008, .018, .026], lamp: RED, cam: { y: 3.1, v: 2.2, up: 1.2, fov: 54 },
    air: AIR(0, .7, 0, .9, 300, 1.2), space: SPACE(1, 1.2, 1.2), words: /\b(schiff\w*|boot|kutter|kreuzfahrt|fähre|kapitän|matrose)\b/ }),
  leuchtturm: W('Leuchtturm', 'wasser', 'blau', 'moos', { kind: 21, foam: .7, wave: .22, hor: [.130, .150, .200], cloud: .62, storm: true, part: 0, weather: 'REGEN', steep: [.040, .040, .042], flat: [.040, .052, .022], fogK: .0034, mist: [.008, .06], water: [.008, .016, .022], grass: [.6, .3], cam: { y: 2.0, x: -4 },
    air: AIR(.5, .6, 0, .3, 420, 1.1), space: SPACE(1, 1.4, 1.3), words: /\b(leuchtt(urm|ürme)|bretagne|steilküste|irland)\b/ }),
  tiefsee: W('Tiefsee', 'wasser', 'nacht', 'stein', { kind: 11, surface: 4, part: 3, weather: 'STRÖMUNG', sun: [-.3, 1.1], sunC: [.055, .235, .270], hor: [.007, .046, .066], top: [.022, .165, .205], amb: [.010, .056, .074], cloud: 0, low: [.16, .17, .15], flat: [.20, .20, .17], steep: [.09, .10, .10], high: [.2, .2, .18], fogK: .0135, mist: [.006, .10], cam: { y: 2.4 },
    air: AIR(0, .1, 0, 1.6, 200), space: SPACE(.42, 1.5, 1), words: /\b(unterwasser|unter wasser|tiefsee|tauchen|quallen?|korallen?|u-?boot|atlantis)\b/ }),
  // ---- Wälder ----
  wald: W('Nebelwald', 'wald', 'grau', 'wald', { kind: 10, part: 5, sun: [-.5, .40], sunC: [.36, .35, .28], hor: [.205, .232, .222], top: [.080, .098, .106], amb: [.100, .118, .114], cloud: .9, fogK: .0078, mist: [.020, .09], water: [.008, .013, .012], grass: [.75, .34],
    air: AIR(.14, .3, .9, 0, 900), space: SPACE(.9, 1.2, .9), words: /\b(nebelwald|nachtwald|tannen?|schwarzwald)\b/ }),
  riesenwald: W('Riesenwald', 'wald', 'morgen', 'wald', { kind: 10, surface: 4, road: [1.3, 4], land: 'Kalifornien', part: 3, sun: [.35, .34], sunC: [1.10, .92, .52], hor: [.245, .260, .165], top: [.110, .130, .070], amb: [.090, .110, .070], cloud: .8, flat: [.052, .050, .022], fogK: .0100, mist: [.012, .08], grass: [.9, .5], tip: [.120, .170, .045], cam: { up: 6 },
    air: AIR(0, .3, .6, 0, 800), space: SPACE(.95, 1.6, 1), words: /\b(riesenwald|mammutb(aum|äume)|urwald|dschungel|kalifornien)\b/ }),
  torii: W('Kyoto', 'wald', 'regen', 'wald', { kind: 10, surface: 4, road: [1.5, 5], land: 'Japan', sunC: [.34, .32, .28], hor: [.180, .198, .186], amb: [.098, .112, .108], flat: [.040, .058, .020], fogK: .0088, mist: [.012, .08], grass: [.6, .24], lamp: WARM, cam: { up: 2 },
    air: AIR(.55, .15, .3, 0, 800), space: SPACE(.95, 1.4, 1.2), words: /\b(kyoto|torii|tempel|schrein|japan)\b/ }),
  // ---- Weite ----
  wueste: W('Wüste', 'weite', 'abend', 'sand', { kind: 5, surface: 4, part: 4, weather: 'SAND', sun: [-1.35, .22], sunC: [1.90, 1.08, .56], hor: [.560, .380, .250], top: [.150, .170, .245], amb: [.150, .130, .150], cloud: .22, fogK: .0020, mist: [.003, .12],
    air: AIR(0, 1.1, 0, 0, 430), space: SPACE(1, .9, 1.6), words: /\b(wüsten?|sahara|dünen?|sand|sandsturm|oase)\b/ }),
  salzsee: W('Salzsee', 'weite', 'morgen', 'stein', { kind: 7, surface: 6, land: 'Bolivien', weather: 'WIND', sun: [.12, .11], sunC: [1.05, .60, .42], hor: [.520, .375, .370], top: [.110, .170, .310], amb: [.185, .185, .235], cloud: .46, low: [.40, .38, .39], flat: [.36, .34, .35], steep: [.090, .080, .092], high: [.50, .47, .48], snow: [34, 12], fogK: .0022, mist: [.004, .08], water: [.15, .145, .155],
    air: AIR(0, .45, 0, 0, 380), space: SPACE(1.1, 1.9, 1.5), words: /\b(salzsee|salzwüste|spiegelsee|spiegel|bolivien)\b/ }),
  grasland: W('Grasland', 'weite', 'abend', 'gras', { kind: 9, surface: 4, sun: [-.85, .17], sunC: [1.60, .95, .48], hor: [.520, .400, .290], top: [.110, .165, .235], amb: [.150, .145, .155], cloud: .46, fogK: .0026, mist: [.003, .12], grass: [1, .85],
    air: AIR(0, .8, .35, 0, 620), space: SPACE(1, 1, 1), words: /\b(grasland|wiese|steppe|feld|felder|prärie|savanne|kornfeld)\b/ }),
  terrassen: W('Reisterrassen', 'weite', 'morgen', 'gruen', { kind: 16, land: 'Bali', sun: [.6, .24], sunC: [1.20, .86, .52], hor: [.420, .370, .290], top: [.105, .160, .215], amb: [.165, .180, .185], flat: [.075, .120, .026], steep: [.060, .080, .026], low: [.050, .060, .030], fogK: .0022, mist: [.003, .09], water: [.024, .036, .030], grass: [.5, .26], lamp: WARM,
    air: AIR(.1, .1, .8, 0, 800), space: SPACE(1, 1.2, 1.2), words: /\b(reis\w*|terrassen?|bali|vietnam|thailand|indonesien)\b/ }),
  mond: W('Mond', 'weite', 'nacht', 'stein', { kind: 12, surface: 4, part: 6, weather: 'STAUB', sun: [-.85, .20], sunC: [1.55, 1.48, 1.38], hor: [.0016, .0016, .002], top: [.0004, .0004, .0008], amb: [.018, .019, .023], cloud: 0, low: [.17, .166, .16], flat: [.21, .205, .20], steep: [.16, .156, .15], high: [.22, .215, .21], fogK: 0, mist: [0, .1],
    air: AIR(0, 0, 0, .9, 300), space: SPACE(.85, 2.2, 1.6), words: /\b(mond|weltraum|weltall|space|planeten?|galaxien?|sterne|rakete|astronaut|mars|orbit)\b/ }),
  // ---- Unterwegs ----
  landstrasse: W('Landstraße', 'strasse', 'grau', 'moos', { kind: 1, surface: 1, road: [3.6, 1], wide: 3, part: 0, weather: 'REGEN', snow: [42, 14], fogK: .0026, mist: [.008, .10], grass: [.9, .28], cam: { y: 1.6, v: 3.2, x: -1.7 },
    air: AIR(.3, .5, 0, .2, 480), words: /\b(landstraße|straßen?|roadtrip|passstraße|unterwegs)\b/ }),
  autobahn: W('Autobahn bei Nacht', 'strasse', 'blau', 'gras', { kind: 9, surface: 1, road: [12.5, 2], wide: 14, part: 0, weather: 'REGEN', hor: [.105, .110, .150], fogK: .0034, mist: [.008, .10], flat: [.030, .034, .022], cam: { y: 1.7, v: 13, x: -5.2, up: 2.2, fov: 50 },
    air: AIR(.5, .5, 0, 1.3, 520), space: SPACE(1, 1.2, 1.2), words: /\b(autobahn|highway|überholspur|stau)\b/ }),
  kuestenstrasse: W('Küstenstraße', 'strasse', 'abend', 'gras', { top: [.085, .135, .230], hor: [.520, .340, .230], kind: 26, surface: 1, road: [3.8, 1], wave: .2, foam: 0, sun: [-.75, .12], cloud: .40, fogK: .0020, mist: [.004, .08], grass: [.7, .4], water: [.012, .030, .038], flat: [.105, .088, .040], steep: [.120, .090, .065], cam: { y: 2.0, v: 9, x: -1.9, up: 1.6, fov: 50 },
    air: AIR(0, .7, 0, .5, 420, .5), space: SPACE(1, 1.1, 1.3), words: /\b(küstenstraße|auto|cruisen?|fahren|fahrt|cabrio|nachtfahrt)\b/ }),
  cockpit: W('Im Auto', 'strasse', 'nacht', 'wald', { kind: 10, surface: 1, road: [3.6, 1], wide: 3, storm: true, fogK: .0085, mist: [.010, .08], hor: [.048, .060, .078], grass: [.6, .3], cam: { y: 1.22, v: 9, x: -1.7, up: 1.2, fov: 56 },
    air: AIR(.75, .2, 0, 1.2, 700), space: SPACE(.8, .8, 1), words: /\b(im auto|cockpit|lenkrad|am steuer|regenfahrt)\b/ }),
  aussicht: W('Neben dem Auto', 'strasse', 'abend', 'gras', { kind: 27, surface: 5, sun: [-.30, .11], cloud: .36, steep: [.080, .064, .058], flat: [.085, .072, .036], fogK: .0018, mist: [.0025, .16], grass: [.7, .3], cam: { y: 1.65, v: 0, still: true, up: 1.4, fov: 50 },
    air: AIR(0, .6, .4, 0, 480), space: SPACE(1.1, 1.6, 1.4), words: /\b(neben (dem|einem|meinem|nem) auto|aussicht\w*|parkplatz|auf dem auto|motorhaube)\b/ }),
  tankstelle: W('Tankstelle', 'strasse', 'blau', 'gras', { kind: 9, surface: 1, road: [34, 6], wide: 34, part: 0, weather: 'REGEN', sunC: [.10, .11, .14], hor: [.120, .130, .175], fogK: .0040, mist: [.006, .10], flat: [.040, .038, .024], cam: { y: 1.6, v: 0, still: true, up: 2.0, fov: 46 },
    air: AIR(.5, .3, .2, .5, 520), space: SPACE(1, 1.2, 1.3), words: /\b(tankstelle|raststätte|tanken|motel)\b/ }),
  // ---- Drinnen ----
  studiofjord: W('Studio am Fjord', 'innen', 'grau', 'moos', { kind: 0, room: 1, part: 0, weather: 'REGEN', snow: [46, 14], fogK: .0024, mist: [.008, .06], water: [.012, .020, .024], grass: [.5, .3], floor: 2.4, fill: [.040, .032, .025], win: .40, cam: ROOM,
    air: AIR(.35, .15, 0, .2, 260), space: SPACE(1, .5, .7), words: /\b(studio am fjord|fjordstudio|studio in den bergen)\b/ }),
  studiostadt: W('Studio über der Stadt', 'innen', 'nacht', 'stein', { kind: 25, surface: 4, room: 2, floor: 46, fill: [.030, .018, .016], win: .7, hor: [.060, .062, .092], fogK: .0034, mist: [.004, .03], cam: ROOM,
    air: AIR(.3, .15, 0, .5, 240), space: SPACE(1, .5, .7), words: /\b(studio über der stadt|penthouse|hochhausstudio)\b/ }),
  studiokeller: W('Kellerstudio', 'innen', 'nacht', 'stein', { kind: 25, surface: 4, room: 3, floor: 2, fill: [.026, .011, .009], win: 0, cam: ROOM,
    air: AIR(0, 0, 0, .6, 200), space: SPACE(.9, .35, .6), words: /\b(keller\w*|proberaum|bunker)\b/ }),
  huette: W('Hüttenstudio', 'innen', 'blau', 'schnee', { kind: 10, surface: 4, room: 4, part: 1, weather: 'SCHNEE', low: [.42, .47, .55], flat: [.50, .55, .64], steep: [.055, .062, .080], hor: [.140, .175, .250], fogK: .0060, mist: [.008, .08], floor: 1.2, fill: [.040, .021, .010], win: .45, lamp: WARM, cam: ROOM,
    air: AIR(0, .5, 0, .2, 420), space: SPACE(.95, .5, .7), words: /\b(hütte\w*|kamin|blockhaus|skihütte|gemütlich)\b/ }),
  plattenladen: W('Plattenladen', 'innen', 'blau', 'stein', { kind: 25, surface: 1, road: [40, 3], room: 5, part: 0, weather: 'REGEN', hor: [.170, .185, .230], floor: .35, fill: [.046, .029, .017], win: .40, fogK: .0050, lamp: WARM, cam: ROOM,
    air: AIR(.35, 0, 0, .3, 260), space: SPACE(1, .4, .6), words: /\b(plattenladen|laden|schallplatten?|vinyl|geschäft|shop)\b/ }),
  spaeti: W('Späti', 'innen', 'nacht', 'stein', { kind: 25, surface: 1, road: [40, 3], room: 6, part: 0, weather: 'REGEN', hor: [.070, .076, .104], floor: .35, fill: [.044, .046, .043], win: .5, fogK: .0050, cam: ROOM,
    air: AIR(.3, 0, 0, .6, 260), space: SPACE(1, .35, .6), words: /\b(späti|spätkauf|kiosk|supermarkt|konbini|einkaufen)\b/ }),
  // ---- Städte ----
  tokio: W('Tokio', 'stadt', 'nacht', 'stein', { kind: 14, surface: 1, road: [3.4, 3], land: 'Japan', hor: [.085, .082, .108], amb: [.054, .058, .078], fogK: .0072, mist: [.008, .05], cam: { up: 4 },
    air: AIR(.7, .1, 0, .5, 700), words: /\b(tokio|tokyo|shibuya|shinjuku)\b/ }),
  hongkong: W('Hongkong', 'stadt', 'nacht', 'wald', { kind: 28, wide: 30, land: 'China', wave: .10, hor: [.105, .088, .112], top: [.012, .018, .040], amb: [.050, .058, .082], part: 6, weather: 'NEBEL', fogK: .0024, mist: [.005, .05], water: [.006, .012, .018], cam: { y: 2.0, up: 4 },
    air: AIR(0, .3, 0, .7, 320, .5), space: SPACE(1, 1.4, 1.4), words: /\b(hongkong|hong kong|hafen)\b/ }),
  newyork: W('New York', 'stadt', 'morgen', 'stein', { kind: 14, surface: 1, road: [7.5, 3], land: 'USA', sun: [0, .085], sunC: [1.60, .92, .50], hor: [.600, .420, .310], top: [.145, .190, .290], amb: [.150, .150, .185], cloud: .30, weather: 'NEBEL', fogK: .0030, mist: [.003, .05], cam: { up: 5, v: 1.3 },
    air: AIR(0, .2, 0, 1, 520), words: /\b(new york|nyc|manhattan|brooklyn|amerika|usa)\b/ }),
  paris: W('Paris', 'stadt', 'blau', 'stein', { kind: 14, surface: 1, road: [5.5, 5], land: 'Frankreich', part: 0, weather: 'REGEN', sunC: [.190, .150, .150], hor: [.215, .185, .215], top: [.044, .058, .110], amb: [.092, .098, .128], fogK: .0040, mist: [.006, .05], lamp: WARM, cam: { up: 4 },
    air: AIR(.4, .1, 0, .5, 600), words: /\b(paris|frankreich|eiffelturm|montmartre)\b/ }),
  london: W('London', 'stadt', 'grau', 'stein', { kind: 14, surface: 1, road: [4.6, 3], land: 'England', part: 0, weather: 'REGEN', sunC: [.34, .33, .31], hor: [.250, .262, .272], top: [.100, .115, .132], amb: [.120, .128, .140], cloud: .85, fogK: .0082, mist: [.010, .05], lamp: WARM, cam: { up: 3.4 },
    air: AIR(.65, .1, 0, .5, 620), words: /\b(london|england|big ben|soho)\b/ }),
  berlin: W('Berlin', 'stadt', 'nacht', 'stein', { kind: 14, surface: 1, road: [6, 3.3], land: 'Deutschland', hor: [.098, .094, .112], amb: [.056, .062, .082], fogK: .0046, mist: [.006, .05], lamp: WARM, cam: { up: 4 },
    air: AIR(.6, .1, 0, .7, 640), words: /\b(berlin|kreuzberg|neukölln|alexanderplatz|fernsehturm)\b/ }),
  hamburg: W('Hamburg', 'stadt', 'blau', 'stein', { kind: 24, wide: 6, wave: .06, land: 'Deutschland', part: 0, weather: 'REGEN', hor: [.120, .132, .168], fogK: .0058, mist: [.008, .06], water: [.008, .014, .018], lamp: WARM, cam: { y: 1.7, up: 3.4 },
    air: AIR(.6, .3, 0, .4, 520, .3), words: /\b(hamburg|speicherstadt|reeperbahn|elbe)\b/ }),
  amsterdam: W('Amsterdam', 'stadt', 'blau', 'stein', { kind: 24, wide: 2, land: 'Niederlande', part: 1, weather: 'SCHNEE', hor: [.190, .200, .245], amb: [.090, .104, .142], flat: [.45, .49, .56], fogK: .0060, mist: [.006, .06], water: [.012, .020, .024], lamp: WARM, cam: { y: 1.7, up: 3 },
    air: AIR(0, .3, 0, .3, 500, .2), words: /\b(amsterdam|holland|niederlande|grachten?)\b/ }),
  venedig: W('Venedig', 'stadt', 'abend', 'stein', { kind: 24, wide: 4, wave: .05, land: 'Italien', sun: [.16, .16], sunC: [1.25, .66, .36], hor: [.440, .285, .210], fogK: .0036, mist: [.004, .06], water: [.020, .040, .038], lamp: WARM, cam: { y: 1.4, up: 3 },
    air: AIR(0, .1, .1, 0, 420, .35), space: SPACE(1, 1.5, 1.3), words: /\b(venedig|italien|gondel\w*|kanal)\b/ }),
  santorini: W('Santorini', 'stadt', 'abend', 'stein', { top: [.090, .150, .270], kind: 26, wave: .22, land: 'Griechenland', sun: [-.8, .11], cloud: .26, flat: [.150, .110, .080], steep: [.130, .085, .060], fogK: .0016, mist: [.003, .08], water: [.010, .028, .040], lamp: WARM, cam: { y: 2.6, x: -9, up: 5 },
    air: AIR(0, .3, .2, 0, 380, .8), space: SPACE(1, 1.2, 1.3), words: /\b(santorini|griechenland|mykonos|mittelmeer)\b/ }),
  istanbul: W('Istanbul', 'stadt', 'abend', 'stein', { kind: 28, wide: 26, wave: .16, land: 'Türkei', sun: [-.42, .10], hor: [.560, .320, .240], top: [.100, .115, .215], amb: [.115, .105, .145], cloud: .50, flat: [.050, .045, .036], fogK: .0018, mist: [.0025, .06], water: [.012, .022, .028], lamp: WARM, cam: { y: 2.0, up: 4 },
    air: AIR(0, .3, 0, .3, 380, .8), space: SPACE(1, 1.5, 1.4), words: /\b(istanbul|türkei|bosporus|moschee)\b/ }),
  marrakesch: W('Marrakesch', 'stadt', 'abend', 'sand', { kind: 14, surface: 4, road: [2.6, 4], land: 'Marokko', sun: [-.2, .22], sunC: [1.40, .80, .44], hor: [.520, .350, .240], amb: [.140, .110, .115], cloud: .10, low: [.19, .11, .066], flat: [.21, .125, .075], fogK: .0030, mist: [.003, .06], lamp: WARM, cam: { up: 3.4 },
    air: AIR(0, .3, .3, 0, 420), words: /\b(marrakesch|marokko|souk|orient|basar)\b/ }),
  kairo: W('Kairo', 'stadt', 'abend', 'sand', { kind: 5, surface: 4, land: 'Ägypten', part: 4, weather: 'SAND', sun: [-.75, .15], sunC: [1.80, .96, .46], hor: [.600, .390, .240], top: [.145, .160, .230], amb: [.150, .125, .140], cloud: .18, fogK: .0021, mist: [.0015, .10],
    air: AIR(0, .9, .2, 0, 430), space: SPACE(1, 1, 1.6), words: /\b(kairo|ägypten|pyramiden?|nil)\b/ }),
  dubai: W('Dubai', 'stadt', 'morgen', 'stein', { kind: 25, surface: 5, land: 'Emirate', sun: [.30, .12], sunC: [1.65, .92, .54], hor: [.560, .390, .290], top: [.130, .200, .350], amb: [.190, .190, .240], cloud: .16, fogK: .0020, mist: [.002, .10], cam: { y: 9, up: 3 },
    air: AIR(0, .7, 0, 0, 480), space: SPACE(1.1, 1.6, 1.3), words: /\b(dubai|emirate|abu dhabi|wolkenkratzer|skyline)\b/ }),
  stadt: W('Geisterstadt', 'stadt', 'regen', 'stein', { kind: 14, surface: 1, road: [5, 3], storm: true, sun: [-.5, .45], sunC: [.24, .25, .26], hor: [.190, .206, .220], top: [.074, .088, .108], amb: [.108, .120, .134], cloud: .88, fogK: .0090, mist: [.010, .05],
    air: AIR(.7, .2, 0, .4, 700), space: SPACE(1.05, 1.3, 1.2), words: /\b(geisterstadt|hochh(aus|äuser)|block|plattenbau)\b/ }),
};
export const WORLD_IDS = Object.keys(WORLDS);
const of = g => WORLD_IDS.filter(w => WORLDS[w].group === g), STUDIO = ['studiofjord', 'studiostadt', 'studiokeller', 'huette'];
// Allgemeine Wörter führen in eine Gruppe; jedes Mal kommt ein anderer Ort daraus.
export const KINDS = [[/\b(\w*studios?)\b/, STUDIO], [/\b((groß|innen|welt|haupt)?st(adt|ädte)|city|metropole)\b/, of('stadt')], [/\b(berge?n?|gebirge)\b/, of('berge')], [/\b(wald|wälder|bäumen?|natur)\b/, of('wald')], [/\b(wasser)\b/, of('wasser')], [/\b(drinnen|zimmer|raum)\b/, of('innen')], [/\b(weite|leere|einsamkeit)\b/, of('weite')]].map(([re, ids]) => [word(re), ids]);

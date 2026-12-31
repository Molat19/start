// Acht Welten. Jede hat eigenen Boden, Himmel, eigenes Wetter und einen eigenen Raumklang.
// kind: Nummer im Shader   surface: 0 Wasser, 1 nasse Straße, 2 Eis, 3 Lava, 4 fester Boden
// part: 0 Regen, 1 Schnee, 2 Funken, 3 Blasen, 4 Sand, 5 Glühwürmchen, 6 Staub im All
// air: Umgebungsgeräusche   space: lp Filter, verb Hall, echo Echo
const W = (name, weather, o) => ({ name, weather, storm: false, key: [0, 0, 0], ...o });
export const WORLDS = {
  regen: W('Regenland', 'REGEN', { kind: 0, surface: 0, part: 0, storm: true, fogK: .0125, rock: [.030, .031, .036], rock2: [.050, .052, .046],
    air: { rain: 1, wind: .1, night: 0, rumble: 0, freq: 420 }, space: { lp: 1, verb: 1, echo: 1 }, words: /\b(regenland|fjord|berge?n?|küste|insel|moor|see)\b/ }),
  stadt: W('Neonstadt', 'REGEN', { kind: 1, surface: 1, part: 0, storm: true, fogK: .0095, rock: [.030, .030, .036], rock2: [.034, .034, .040],
    fog: [.034, .024, .056], top: [.004, .003, .012], neon: [1, .05, .11], neon2: [.05, .72, 1], shape: [0, 1, 0, 1], things: ['sign', 'lamp', 'gate', 'sign', 'strand'],
    air: { rain: .7, wind: .05, night: 0, rumble: .5, freq: 700 }, space: { lp: 1.1, verb: .7, echo: 1.2 },
    words: /\b((groß|innen|neon)?stadt|city|skyline|straßen?|hochh(aus|äuser)|autobahn|block|tokio|tokyo|berlin|london|hamburg|frankfurt|paris|new york)\b/ }),
  tiefsee: W('Tiefsee', 'BLASEN', { kind: 2, surface: 4, part: 3, fogK: .021, rock: [.050, .075, .075], rock2: [.080, .110, .095],
    fog: [.004, .046, .060], top: [.012, .190, .205], neon: [1, .09, .13], neon2: [.12, 1, .78], shape: [.2, 15, 0, 1], things: ['jelly', 'ring', 'jelly', 'coral', 'slab'],
    air: { rain: 0, wind: .1, night: 0, rumble: 1.6, freq: 200 }, space: { lp: .42, verb: 1.5, echo: 1 }, words: /\b(unterwasser|unter wasser|meer|ozean|tiefsee|tauchen|quallen?|korallen?|u-?boot|atlantis)\b/ }),
  wueste: W('Wüste', 'SAND', { kind: 3, surface: 4, part: 4, fogK: .0062, rock: [.230, .105, .055], rock2: [.270, .130, .070], key: [2.7, .92, .32],
    fog: [.210, .062, .034], top: [.020, .009, .044], neon: [1, .09, .05], neon2: [1, .62, .20], shape: [1, 13, 0, 1], things: ['obelisk', 'ring', 'gate', 'strand', 'obelisk'],
    air: { rain: 0, wind: 1.3, night: 0, rumble: 0, freq: 460 }, space: { lp: 1, verb: .9, echo: 1.7 }, words: /\b(wüsten?|sahara|dünen?|sand|sandsturm|oase|pyramiden?|ägypten|marokko)\b/ }),
  eis: W('Eiswelt', 'SCHNEE', { kind: 4, surface: 2, part: 1, fogK: .0085, rock: [.170, .230, .300], rock2: [.480, .560, .650], key: [.200, .300, .440],
    fog: [.060, .098, .140], top: [.003, .008, .026], neon: [1, .05, .10], neon2: [.30, .88, 1], shape: [1, 38, 0, 1], things: ['crystal', 'mast', 'crystal', 'ring', 'strand'],
    air: { rain: 0, wind: 1, night: 0, rumble: 0, freq: 900 }, space: { lp: 1.3, verb: 1.9, echo: 1.1 }, words: /\b(eis|eiswelt|schnee|arktis|antarktis|winter|gletscher|nordpol|südpol|polarlichter?|island|norwegen)\b/ }),
  wald: W('Nachtwald', 'NEBEL', { kind: 5, surface: 0, part: 5, fogK: .0190, rock: [.022, .032, .022], rock2: [.040, .062, .034],
    fog: [.022, .050, .043], top: [.003, .009, .011], neon: [1, .07, .05], neon2: [1, .74, .22], shape: [.1, 9, 0, 1], things: ['mushroom', 'gate', 'mushroom', 'ring', 'lamp'],
    air: { rain: .12, wind: .25, night: 1, rumble: 0, freq: 900 }, space: { lp: .9, verb: 1.2, echo: .9 }, words: /\b(nachtwald|wald|wälder|dschungel|urwald|bäume?|pilze?|natur|schwarzwald)\b/ }),
  mond: W('Mond', 'STAUB', { kind: 6, surface: 4, part: 6, fogK: .0022, rock: [.150, .145, .150], rock2: [.190, .185, .190], key: [.95, .88, .84],
    fog: [.012, .010, .020], top: [.0004, .0004, .001], neon: [1, .04, .08], neon2: [.58, .46, 1], shape: [.3, 13, 0, 1], things: ['slab', 'mast', 'ring', 'slab', 'strand'],
    air: { rain: 0, wind: 0, night: 0, rumble: .9, freq: 300 }, space: { lp: .85, verb: 2.2, echo: 1.6 }, words: /\b(mond|weltraum|weltall|space|planeten?|galaxien?|sterne|rakete|astronaut|mars|orbit)\b/ }),
  vulkan: W('Vulkan', 'FUNKEN', { kind: 7, surface: 3, part: 2, storm: true, fogK: .0125, rock: [.020, .017, .017], rock2: [.034, .028, .026],
    fog: [.080, .020, .009], top: [.009, .004, .004], neon: [1, .13, .02], neon2: [1, .44, .07], shape: [1, 42, .3, 4], things: ['spike', 'gate', 'strand', 'spike', 'slab'],
    air: { rain: .22, wind: .15, night: 0, rumble: 2, freq: 1500 }, space: { lp: 1.1, verb: 1.1, echo: .8 }, words: /\b(vulkan|lava|feuer|hölle|glut|flammen|magma)\b/ }),
};
export const WORLD_IDS = Object.keys(WORLDS);

"""Was in die Klangbibliothek kommt: Schlagzeuge, Percussion, Effekte und Instrumente mit ihren Quelldateien.

Quellen (alle für kommerzielle Produkte erlaubt, siehe klang/LIZENZEN.md):
  vcsl   sgossner/VCSL                                  CC0
  virt   sfzinstruments/virtuosity_drums                CC0
  unru   sfzinstruments/karoryfer.unruly-drums          CC0
  rust   sfzinstruments/karoryfer.big-rusty-drums       CC0
  emil   sfzinstruments/karoryfer.emilyguitar           CC0
  bagg   sfzinstruments/karoryfer.black-and-green-guitars CC0
  grow   sfzinstruments/karoryfer.growlybass            CC0
  spi    Sonic Pi, nur Dateien mit CC0-Eintrag, ohne Loops
  gm     MuseScore General (SoundFont, MIT, Teile PD/CC0)
"""

def virt(mic, extra=None):
    def p(a, v): return [(f'virt:Samples/{m}/{a.split("/")[0]}/{m}_{a.split("/")[0]}_{a.split("/")[1]}_{v}.flac', g) for m, g in ([(mic, 1)] + ([(extra, .7)] if extra else []))]
    H = []
    for v in ('vl2', 'vl3', 'vl4'):
        for rr in (1, 2): H.append(('kick', p('kick/snoff', f'{v}_rr{rr}'), int(v[2]) / 4))
    for v in (6, 14, 24, 32, 36): H.append(('snare', p('snare/center', f'vl{v}'), v / 36))
    for v in (8, 12): H.append(('snare', p('snare/rimshot', f'vl{v}'), v / 12))
    for v in (6, 12): H.append(('snare', p('snareoff/center', f'vl{v}'), v / 12))
    for v in (8, 14): H.append(('rim', p('snare/crossstick', f'vl{v}'), v / 16))
    H.append(('clap', p('snare/flam', 'vl10'), 1))
    for v in (1, 2, 3, 4):
        for rr in (1, 2): H.append(('hat', p('hh/closed', f'vl{v}_rr{rr}'), v / 4))
    for a in ('half', 'open'):
        for v in (2, 4): H.append(('open', p('hh/' + a, f'vl{v}_rr1'), v / 4))
    H.append(('hat', p('hh/pedal', 'vl3_rr1'), .6))
    for t in ('htom', 'ltom'):
        for v in (7, 14): H.append(('tom', p(t + '/center', f'vl{v}'), v / 16))
    for a in ('crash', 'sizzle'):
        for v in (2, 3): H.append(('crash', p('crash/' + a, f'vl{v}_rr1'), v / 3))
    for v in (1, 2, 3): H.append(('ride', p('ride/ride', f'vl{v}_rr2'), v / 3))
    H += [('ride', p('ride/bell', 'vl3_rr1'), 1), ('ride', p('flatride/ride', 'vl2_rr1'), .7)]
    return H

def unru(kick, s, hat, dirty):
    H = []; S = 'unru:Samples/'
    for v in (4, 6, 8):
        for rr in (1, 2): H.append(('kick', [(f'{S}k20/in/rr{rr}/kick_{kick}_vl{v}_rr{rr}.flac', 1), (f'{S}k20/out/rr{rr}/kick_{kick}_vl{v}_rr{rr}.flac', .6), (f'{S}k20/oh/rr{rr}/kick_{kick}_vl{v}_rr{rr}.flac', .35)], v / 8))
    top = {'s13': 9, 's14': 8, 's22': 8}[s]
    def sn(a, v, rr): return [(f'{S}{s}/top/rr{rr}/{s}_{a}_vl{v}_rr{rr}.flac', 1), (f'{S}{s}/ohl/rr{rr}/{s}_{a}_vl{v}_rr{rr}.flac', .5)]
    for v in (2, 4, 6, top):
        for rr in (1, 2): H.append(('snare', sn('center', v, rr), v / top))
    if s != 's22':
        for v in (3, 5): H.append(('snare', sn('rimshot', v, 1), v / 5))
    for v in (2, 4): H.append(('rim', sn('sstick', v, 1), v / 4))
    H.append(('rim', sn('rcshank', 4, 1), 1))
    for a, mx in ((hat + '_tip', 6), (hat + '_shank', 5)):
        for v in (2, 4, mx): H.append(('hat', [(f'{S}h14/cl/rr1/hh_{a}_vl{v}_rr1.flac', 1), (f'{S}h14/ohl/rr1/hh_{a}_vl{v}_rr1.flac', .5)], v / mx))
    for a, v in (('half_shank', 4), ('loose_shank', 5), ('open_shank', 4), ('open_tip', 6)): H.append(('open', [(f'{S}h14/cl/rr1/hh_{a}_vl{v}_rr1.flac', 1), (f'{S}h14/ohl/rr1/hh_{a}_vl{v}_rr1.flac', .6)], .9))
    for t in ('s13', 's14', 's22'):
        for v in (3, 6): H.append(('tom', [(f'{S}{t}/top/rr1/{t}_tom_{dirty}_vl{v}_rr1.flac', 1), (f'{S}{t}/ohl/rr1/{t}_tom_{dirty}_vl{v}_rr1.flac', .5)], v / 6))
    for v in (3, 5): H.append(('crash', [(f'{S}c16/oh/rr1/cr_edge_vl{v}_rr1.flac', 1), (f'{S}c16/cl/rr1/cr_edge_vl{v}_rr1.flac', .5)], v / 5))
    for a, v in (('bow', 4), ('bow', 7), ('bell', 5), ('edge', 5)): H.append(('ride', [(f'{S}r20/oh/rr1/ride_{a}_vl{v}_rr1.flac', 1), (f'{S}r20/cl/rr1/ride_{a}_vl{v}_rr1.flac', .6)], v / 8))
    return H

def rust(kind):
    H = []; S = 'rust:Samples/'
    def two(d, n, v, rr=1, a='cl', b='oh', g=.6): return [(f'{S}{d}/{a}/{n}_vl{v}_rr{rr}.flac', 1), (f'{S}{d}/{b}/{n}_vl{v}_rr{rr}.flac', g)]
    if kind == 'offen':
        for v in (3, 5, 6): H += [('kick', [(f'{S}kick_24_nodamp/*/oh/k_nodamp_vl{v}_rr{rr}.flac', 1)], v / 6) for rr in (1, 2)]
    else:
        for v in (7, 11, 14): H += [('kick', [(f'{S}kick_24/kick/*/k_vl{v}_rr{rr}.flac', 1)], v / 14) for rr in (1, 2)]
    sn = {'halle': [('center', 'sn_center', (3, 5, 8, 10)), ('rimshot', 'sn_rims', (4, 6))], 'offen': [('*', 'sn_tall', (2, 4, 6)), ('*', 'sn_tall_rims', (3, 5)), ('*', 'sn_prep', (4, 7))], 'besen': [('brush', 'sn_b', (3, 5, 8)), ('*', 'sn_m', (5, 8))]}[kind]
    for d, n, vs in sn:
        for v in vs:
            for rr in (1, 2): H.append(('snare', [(f'{S}snare_14/{d}/top/{n}_vl{v}_rr{rr}.flac', 1), (f'{S}snare_14/{d}/oh/{n}_vl{v}_rr{rr}.flac', .6)], v / vs[-1]))
    for v in (2, 4): H.append(('rim', [(f'{S}snare_14/*/top/sn_{"ss" if kind != "offen" else "tall_ss"}_vl{v}_rr1.flac', 1), (f'{S}snare_14/*/oh/sn_{"ss" if kind != "offen" else "tall_ss"}_vl{v}_rr1.flac', .5)], v / 4))
    b = '_b' if kind == 'besen' else ''
    for n, mx in (('ht_cl' + b, 5), ('ht_tc' + b, 5), ('ht_lc' + b, 5)):
        for v in (2, mx): H.append(('hat' if n[3:5] != 'lc' else 'open', two('hihat_14/*', n, v), v / mx))
    for n in ('ht_open', 'ht_ho'): H.append(('open', two('hihat_14/*', n + b, 4), .9))
    for t in ('14', '15', '18', '22'):
        n, d = (f't{t}_b', 'brush') if kind == 'besen' else (f't{t}_m', 'mallet') if kind == 'offen' else (f't{t}', 'center')
        for v in (3, 5): H.append(('tom', two(f'tom_{t}/{d}', n, v), v / 5))
    for d, n, v in (('crash_17/*', 'cr' + b, 4), ('crash_sizzle_17/*', 'crs' + b, 4), ('china_18/*', 'cn' + b, 4)): H.append(('crash', two(d, n, v), .9))
    if kind != 'besen': H.append(('crash', two('stack_3_layer/*', 'st_ed', 5), .9))
    for d, n, v in (('ride_22/*', 'rd', 8), ('ride_22/*', 'rd_bl', 4), ('ride_sizzle_19/*', 'rds', 8)): H.append(('ride', two(d, n, v), .8))
    return H

def V(role, pat, n=99, v=1, maxs=None): return ('*', role, pat, n, v, maxs)
I, M = 'vcsl:Idiophones/Struck Idiophones/', 'vcsl:Membranophones/Struck Membranophones/'
spi = lambda role, names: [(role, [(f'spi:{n}.flac', 1)], .9) for n in names.split()]

KITS = [
    # id, Name, Genres, Treffer
    ('jazzclub', 'Jazzclub', 'house rock', virt('mid', 'oh')),
    ('lofi', 'Lo-Fi-Mikro', 'trap darktrap house', virt('lofi')),
    ('proberaum', 'Proberaum', 'rock house', unru('clean', 's14', 'closed', 'clean')),
    ('garage', 'Garage', 'rock drill', unru('dirty', 's13', 'tight', 'dirty')),
    ('bunker', 'Bunker', 'rock darktrap techno', unru('dirtiest', 's22', 'loose', 'dirty')),
    ('halle', 'Lagerhalle', 'rock', rust('halle')),
    ('stadion', 'Stadion', 'rock darktrap', rust('offen')),
    ('besen', 'Besen', 'house', rust('besen')),
    ('funken', 'Funkenflug', 'techno house drill', spi('kick', 'bd_ada bd_fat bd_gas bd_haus bd_klub') + spi('snare', 'elec_snare elec_hi_snare elec_lo_snare elec_mid_snare elec_filt_snare') + spi('rim', 'elec_wood elec_tick elec_pop') + spi('hat', 'drum_cymbal_closed elec_cymbal') + spi('open', 'drum_cymbal_open') + spi('tom', 'elec_fuzz_tom elec_hollow_kick') + spi('perc', 'elec_beep elec_blip elec_blip2 elec_blup elec_bong elec_flip elec_ping elec_plip elec_twip elec_triangle elec_chime elec_bell elec_twang')),
    ('klub', 'Klub', 'techno house trap', spi('kick', 'bd_808 bd_boom bd_pure bd_sone bd_tek bd_zome bd_zum elec_soft_kick') + spi('snare', 'sn_dolf sn_dub sn_zome') + spi('hat', 'drum_cymbal_pedal') + spi('clap', 'perc_snap perc_snap2') + spi('perc', 'perc_bell perc_swash perc_till')),
    ('studio', 'Studio trocken', 'trap rock house', spi('kick', 'drum_bass_hard drum_bass_soft drum_heavy_kick') + spi('snare', 'drum_snare_hard drum_snare_soft') + spi('hat', 'drum_cymbal_closed drum_cymbal_pedal') + spi('open', 'drum_cymbal_open') + spi('crash', 'drum_cymbal_hard drum_cymbal_soft drum_splash_hard drum_splash_soft') + spi('tom', 'drum_tom_hi_hard drum_tom_hi_soft drum_tom_mid_hard drum_tom_mid_soft drum_tom_lo_hard drum_tom_lo_soft') + spi('perc', 'drum_cowbell') + spi('fx', 'drum_roll')),
    ('orchester', 'Orchester', 'darktrap drill', [V('kick', M + 'Bass Drum 1/*v[45]*'), V('kick', M + 'Bass Drum 2/bassdrum_hit*f*'), V('kick', M + 'Bass Drum 3 - Legacy/bdrum_f*'), V('snare', M + 'Snare Drum, Modern 1/Snare2_HitSN_v[4567]_rr1*'), V('snare', M + 'Snare Drum, Modern 2/Snare3M_HitSN_v[345]_rr1*'), V('snare', M + 'Snare Drum, Modern 3/Snare4_HitSN*rr1*'), V('snare', M + 'Snare Drum, Modern 3/Snare4_rimshot*'), V('rim', M + 'Snare Drum, Modern 2/Snare3M_Xstick*'), V('rim', M + 'Snare Drum, Modern 3/Snare4_Xstick*'), V('hat', I + 'Hi-Hat Cymbal/HiHat_HitC*'), V('hat', I + 'Hi-Hat Cymbal/HiHat_Close*'), V('open', I + 'Hi-Hat Cymbal/HiHat_HitO_*'), V('open', I + 'Hi-Hat Cymbal/HiHat_HitLoose*'), V('tom', M + 'Tom 1/Stick/TomH_HitS_v[23]_rr1*'), V('tom', M + 'Tom 2/Stick/TomL_HitS_v[23]_rr1*'), V('tom', M + 'Tom 1/Mallet/TomH_HitM_v3_rr1*'), V('tom', M + 'Tom 2/Mallet/TomL_HitM_v3_rr1*'), V('crash', I + 'Clash Cymbals 1/*[mf]f*', 5, 1, 3), V('crash', I + 'Clash Cymbals 2/*f*', 3, 1, 3), V('ride', I + 'Suspended Cymbal 1/*hit_f*', 3), V('perc', M + 'Timpani 1/Hit/*v3_rr1*')]),
    ('marsch', 'Marschkapelle', 'drill trap', [V('kick', M + 'Bass Drum 3 - Legacy/bdrum2_*', 4), V('kick', M + 'Bass Drum 3 - Legacy/bdrum_muted_[mf]*', 4), V('snare', M + 'Legacy Snares/drum1/snare1_f*'), V('snare', M + 'Legacy Snares/drum2/snare2_f*'), V('snare', M + 'Legacy Snares/drum3_marching/snare3_f*'), V('snare', M + 'Legacy Snares/OldSnare/snare_f*', 3), V('snare', M + 'Snare Drum, Rope Tension/*sn_Main_vl[34]*', 8), V('rim', M + 'Legacy Snares/drum1/snare1_rimshot*'), V('rim', M + 'Snare Drum, Rope Tension/RopeSnare_si*'), V('tom', M + 'Legacy Toms/tenor_higher/tenorH_f*', 4), V('tom', M + 'Legacy Toms/tenor_lower/tenor_f*', 4), V('fx', M + 'Snare Drum, Modern 1/Snare2_roll*', 4, 1, 3)]),
]
PERC = [
    ('conga', 'Congas', 'house', [V('perc', M + 'Conga/Conga_HitN*'), V('perc', M + 'Conga/Quinto_HitN*'), V('perc', M + 'Conga/Tumba_HitN*'), V('perc', M + 'Conga/*HitFM*rr1*')]),
    ('bongo', 'Bongos', 'house trap', [V('perc', M + 'Bongos/*Hit*v[23]*')]),
    ('darbuka', 'Darbuka', 'trap house', [V('perc', M + 'Darbuka/*')]),
    ('cajon', 'Cajón', 'rock house', [V('perc', I + 'Cajon/*f*')]),
    ('rahmen', 'Rahmentrommel', 'darktrap techno', [V('perc', M + 'Frame Drum/*'), V('perc', I + 'Slit Drum/*')]),
    ('tabla', 'Tabla', 'trap drill techno', spi('perc', 'tabla_dhec tabla_ghe1 tabla_ghe2 tabla_ghe3 tabla_ghe4 tabla_ghe5 tabla_ghe6 tabla_ghe7 tabla_ghe8 tabla_ke1 tabla_ke2 tabla_ke3 tabla_na tabla_na_o tabla_na_s tabla_re tabla_tas1 tabla_tas2 tabla_tas3 tabla_te1 tabla_te2 tabla_te_m tabla_te_ne tabla_tun1 tabla_tun2 tabla_tun3')),
    ('rasseln', 'Rasseln', 'house techno rock trap', [V('shaker', I + 'Shaker, Small/*Faster*'), V('shaker', I + 'Shaker, Small/*Double*'), V('shaker', I + 'Shaker, Large/*'), V('shaker', I + 'Shaker - Legacy/*'), V('shaker', I + 'Cabasa/*'), V('shaker', I + 'Tambourine 1/*[HS][ih][ta]*'), V('shaker', I + 'Tambourine 2/*[HS][ih][ta]*'), V('shaker', I + 'Tambourine 3 - Legacy/*'), V('shaker', I + 'Tambourine 4 - Legacy/tamb2_rr*'), V('shaker', I + 'Tambourine 5 - Legacy/tamb3_rr*'), V('shaker', I + 'Sleigh Bells/*hit*')]),
    ('metall', 'Metall', 'techno darktrap drill', [V('perc', I + 'Agogo Bells/*'), V('perc', I + 'Cowbells/*'), V('perc', I + 'Triangles/Triangle[136]_Hit*v[24]_rr1*'), V('perc', I + 'Anvil/*'), V('perc', I + 'Brake Drum/*v3*'), V('perc', I + 'Finger Cymbals/*')]),
    ('holz', 'Holz', 'house trap drill', [V('perc', I + 'Claves/*'), V('perc', I + 'Woodblock/*'), V('perc', I + 'Guiro/*'), V('perc', I + 'Slapstick/*'), V('perc', 'unru:Samples/wb/cl/rr1/*vl[246]*'), V('perc', I + 'Vibraslap/*'), V('perc', I + 'Ratchet/*Fast*')]),
    ('klatschen', 'Klatschen', 'house trap drill techno', [V('clap', I + 'Claps/*')] + spi('clap', 'perc_snap perc_snap2')),
]
FX = [
    ('gongs', 'Gongs', 'darktrap techno', [V('fx', I + 'Gong 1/*', 9, 1, 5), V('fx', I + 'Gong 2/*', 9, 1, 5)]),
    ('becken', 'Beckenwellen', 'house techno rock', [V('swell', I + 'Suspended Cymbal 1/*cresc*', 5, 1, 6), V('swell', I + 'Suspended Cymbal 2/*cresc*', 5, 1, 6), V('fx', I + 'Suspended Cymbal 1/*scrape*', 4, 1, 4), V('fx', I + 'Suspended Cymbal 1/*bow*', 4, 1, 5), V('fx', I + 'Suspended Cymbal 2/*bow*', 4, 1, 5), V('swell', M + 'Bass Drum 2/*cresc*', 4, 1, 5)]),
    ('windspiel', 'Windspiele', 'trap house', [V('fx', I + 'Mark Trees/Legacy/*', 6, 1, 5), V('fx', I + 'Bell Tree/Stroke/*', 5, 1, 4), V('fx', I + 'Bell Tree - Legacy/*', 5, 1, 4), V('fx', I + 'Hand Bells, Nepalese/*', 3, 1, 5), V('fx', 'vcsl:Membranophones/Other Membranophones/Ocean Drum/*', 3, 1, 6)]),
    ('kino', 'Kino', 'darktrap drill techno', [(r, p, v, 6) for r, p, v in spi('fx', 'misc_cineboom ambi_choir ambi_dark_woosh ambi_drone ambi_glass_hum ambi_glass_rub ambi_haunted_hum ambi_lunar_land ambi_piano ambi_soft_buzz ambi_swoosh bass_drop_c')] + [V('swell', M + 'Timpani 1/Roll/*', 5, 1, 5)]),
    ('vinyl', 'Vinyl und Pfeifen', 'trap house', spi('fx', 'vinyl_backspin vinyl_rewind vinyl_scratch vinyl_hiss') + [V('fx', 'vcsl:Aerophones/Edge-blown Aerophones/Ball Whistle/*', 2, 1, 2), V('fx', 'vcsl:Aerophones/Edge-blown Aerophones/Train Whistle, Toy/*', 4, 1, 3), V('fx', 'vcsl:Aerophones/Free Aerophones/Siren/*', 5, 1, 4), V('fx', I + 'Flexatone/*', 5, 1, 3), V('fx', 'vcsl:Aerophones/Lip Aerophones/Didgeridoo/*', 6, 1, 4)]),
]

A, C, D = 'vcsl:Aerophones/', 'vcsl:Chordophones/', 'vcsl:Idiophones/'
# id, Name, Gruppe, Muster (mit Tonnamen), hält an?, Sekunden
INST = [
    ('steinway', 'Flügel', 'Tasten', C + 'Zithers/Grand Piano, Steinway B/Sus/*vl3_rr1*', 0, 3),
    ('steinwaysoft', 'Flügel, leise', 'Tasten', C + 'Zithers/Grand Piano, Steinway B/NoSus/*vl2_rr1*', 0, 2.4),
    ('kawai', 'Konzertflügel', 'Tasten', C + 'Zithers/Grand Piano, Kawai/Sustains/*v3_rr1*', 0, 3),
    ('knight', 'Altes Klavier', 'Tasten', C + 'Zithers/Upright Piano, Knight/Sustains/Player_vl2_rr1*', 0, 2.6),
    ('yamaha', 'Wohnzimmerklavier', 'Tasten', C + 'Zithers/Upright Piano, Yamaha/Sustains/*vl2_rr1*', 0, 2.6),
    ('cembalo1', 'Cembalo, englisch', 'Tasten', C + 'Zithers/Harpsichord, English/Sustains/Normal/*', 0, 2),
    ('cembalolaute', 'Cembalo, Lautenzug', 'Tasten', C + 'Zithers/Harpsichord, English/Sustains/Lute/*', 0, 1.6),
    ('cembalo2', 'Cembalo, französisch', 'Tasten', C + 'Zithers/Harpsichord, French/Sustains/*', 0, 2),
    ('cembalo3', 'Cembalo, italienisch', 'Tasten', C + 'Zithers/Harpsichord, Italian/Sustains/stop1/*', 0, 2),
    ('clavisynth', 'Clavisynth', 'Tasten', 'vcsl:Electrophones/TX81Z/Clavisynth/*vl2*', 0, 1.8),
    ('fmpiano', 'FM-Klavier', 'Tasten', 'vcsl:Electrophones/TX81Z/FM Piano/*vl2*', 0, 2.2),
    ('txpiano', 'Digitalklavier', 'Tasten', 'vcsl:Electrophones/TX81Z/Piano 1/*vl2*', 0, 2.2),
    ('orgellaut', 'Pfeifenorgel', 'Orgel', A + 'Edge-blown Aerophones/Pipe Organ/Loud/*', 1, 2.6),
    ('orgelleise', 'Pfeifenorgel, leise', 'Orgel', A + 'Edge-blown Aerophones/Pipe Organ/Quiet/*', 1, 2.6),
    ('orgelren', 'Renaissance-Orgel', 'Orgel', A + "Edge-blown Aerophones/Renaissance Organ/8'/*", 1, 2.4),
    ('orgelrenvoll', 'Renaissance-Orgel, voll', 'Orgel', A + 'Edge-blown Aerophones/Renaissance Organ/Full/*', 1, 2.4),
    ('bfsopran', 'Sopranblockflöte', 'Holzbläser', A + 'Edge-blown Aerophones/Baroque Soprano Recorder/Sustain/*', 1, 2),
    ('bfalt', 'Altblockflöte', 'Holzbläser', A + 'Edge-blown Aerophones/Baroque Alto Recorder/SusVib/*', 1, 2.4),
    ('bfaltkurz', 'Altblockflöte, kurz', 'Holzbläser', A + 'Edge-blown Aerophones/Baroque Alto Recorder/Staccato/*', 0, .7),
    ('bftenor', 'Tenorblockflöte', 'Holzbläser', A + 'Edge-blown Aerophones/Baroque Tenor Recorder/SusVib/*', 1, 2.4),
    ('bfbass', 'Bassblockflöte', 'Holzbläser', A + 'Edge-blown Aerophones/Baroque Bass Recorder/SusVib/*', 1, 2.4),
    ('okaklein', 'Kleine Okarina', 'Holzbläser', A + 'Edge-blown Aerophones/Ocarina, Small/Sustain/*', 1, 2),
    ('okarina', 'Ton-Okarina', 'Holzbläser', A + 'Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib/*', 1, 2.4),
    ('mundc', 'Blues-Mundharmonika', 'Holzbläser', A + 'Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Normal/*', 1, 2.2),
    ('mundhand', 'Mundharmonika, Handvibrato', 'Holzbläser', A + 'Free Aerophones/Harmonica-Hohner-Special20-F/Sustains/HandVib/*', 1, 2.4),
    ('mund64', 'Chromatische Mundharmonika', 'Holzbläser', A + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib/*', 1, 2.4),
    ('saxello', 'Saxello', 'Holzbläser', A + 'Reed Aerophones/Saxello/Vibrato/*', 1, 2.6),
    ('saxellokurz', 'Saxello, kurz', 'Holzbläser', A + 'Reed Aerophones/Saxello/Staccato/*', 0, .6),
    ('tenorsax', 'Tenorsaxofon', 'Holzbläser', A + 'Reed Aerophones/Tenor Saxophone/Non-Vibrato/*', 1, 2.6),
    ('tenorsaxkurz', 'Tenorsaxofon, kurz', 'Holzbläser', A + 'Reed Aerophones/Tenor Saxophone/Staccato/*', 0, .6),
    ('konzertharfe', 'Konzertharfe', 'Zupfer', C + 'Composite Chordophones/Concert Harp/*_f1*', 0, 3),
    ('volksharfe', 'Volksharfe', 'Zupfer', C + 'Composite Chordophones/Folk Harp/*_v2_RR1*', 0, 2.6),
    ('strumstick', 'Strumstick', 'Zupfer', C + 'Composite Chordophones/Strumstick/Finger/*Str3*vl2_rr1*', 0, 2),
    ('dantranh', 'Đàn Tranh', 'Zupfer', C + 'Zithers/Dan Tranh/Normal/*_f_1*', 0, 2.6),
    ('dantranhvib', 'Đàn Tranh, gezogen', 'Zupfer', C + 'Zithers/Dan Tranh/Vibrato/*_vib_mf_1*', 0, 2.6),
    ('psalter', 'Psalter, gestrichen', 'Streicher', C + 'Zithers/Psaltery, Bowed and Plucked/LongBow/*', 1, 2.6),
    ('psalterzupf', 'Psalter, gezupft', 'Zupfer', C + 'Zithers/Psaltery, Bowed and Plucked/Pluck/*', 0, 2.2),
    ('weinglas', 'Weingläser', 'Glocken', D + 'Friction Idiophones/Wine Glasses/Sustains/Slow/*', 1, 3),
    ('kalkenia', 'Kalimba aus Kenia', 'Zupfer', D + 'Plucked Idiophones/Kalimba, Kenya/*', 0, 1.6),
    ('kaltansania', 'Kalimba aus Tansania', 'Zupfer', D + 'Plucked Idiophones/Kalimba, Tanzania/*', 0, 1.6),
    ('mbira1', 'Mbira Mavembe', 'Zupfer', D + 'Plucked Idiophones/Mbira Mavembe*/*', 0, 1.8),
    ('mbira2', 'Mbira dzaVadzimu', 'Zupfer', D + 'Plucked Idiophones/Mbira dza*/*', 0, 1.8),
    ('nyunga', 'Nyunga Nyunga', 'Zupfer', D + 'Plucked Idiophones/Nyunga*/*', 0, 1.8),
    ('balafon', 'Balafon', 'Mallets', I[0:] + 'Balafon/Traditional Mallet/*', 0, 1.2),
    ('balafonweich', 'Balafon, weich', 'Mallets', I + 'Balafon/Soft Mallet/*', 0, 1.2),
    ('glocken', 'Glockenspiel, echt', 'Glocken', I + 'Glockenspiel/glock_medium*', 0, 2.4),
    ('handglocken', 'Handglocken', 'Glocken', I + 'Hand Chimes/*', 0, 3),
    ('marimbaecht', 'Marimba, echt', 'Mallets', I + 'Marimba/*med*', 0, 1.8),
    ('roehren', 'Röhrenglocken, echt', 'Glocken', I + 'Tubular Bells 1/*ff*', 0, 3.4),
    ('roehrenspiel', 'Röhrenspiel', 'Glocken', I + 'Tubular Glockenspiel/*medium*', 0, 2),
    ('vibhart', 'Vibraphon, hart', 'Mallets', I + 'Vibraphone/Hard Mallets/*v2_rr1*', 0, 3),
    ('vibweich', 'Vibraphon, weich', 'Mallets', I + 'Vibraphone/Soft Mallets/*v2_rr1*', 0, 3),
    ('vibbogen', 'Vibraphon, gestrichen', 'Glocken', I + 'Vibraphone/Bowed/*', 1, 3),
    ('xylohart', 'Xylofon, echt', 'Mallets', I + 'Xylophone/Hard Mallets/*ff*', 0, 1),
    ('xyloweich', 'Xylofon, weich', 'Mallets', I + 'Xylophone/Soft Mallets/*ff*', 0, 1),
    ('emily', 'E-Gitarre Emily', 'Gitarren', 'emil:notes/*_f_rr1*', 0, 3),
    ('hofner', 'E-Gitarre Schwarz', 'Gitarren', 'bagg:Samples/black/ord/*_f_rr1*', 0, 3),
    ('hofnerkurz', 'E-Gitarre Schwarz, gedämpft', 'Gitarren', 'bagg:Samples/black/stac/*rr1*', 0, .8),
    ('gretsch', 'E-Gitarre Grün', 'Gitarren', 'bagg:Samples/green/ord/*_f_rr1*', 0, 3),
    ('gretschkurz', 'E-Gitarre Grün, gedämpft', 'Gitarren', 'bagg:Samples/green/stac/*rr1*', 0, .8),
    ('gretschhammer', 'E-Gitarre Grün, Hammer-on', 'Gitarren', 'bagg:Samples/green/hammer/*rr1*', 0, 2),
    ('knurrbass', 'Knurr-Bass', 'Bass', 'grow:sustain/*_f_rr1*', 0, 2.6),
    ('knurrbasskurz', 'Knurr-Bass, kurz', 'Bass', 'grow:staccato/*_rr1*', 0, .8),
]

# MuseScore General: Bank, Programm, id, Name, Gruppe, hält an?, Sekunden, tiefster und höchster Ton
GM = [r.split('|') for r in '''
0|0|gmfluegel|Großer Flügel|Tasten|0|3|33|93
0|1|gmhell|Heller Flügel|Tasten|0|2.6|33|93
0|2|gmelektrofluegel|Elektroflügel|Tasten|0|2.6|33|93
0|3|honkytonk|Saloonklavier|Tasten|0|2.4|36|91
0|4|rhodes|E-Piano|Tasten|0|2.8|33|91
0|5|dxpiano|E-Piano FM|Tasten|0|2.6|36|93
0|6|gmcembalo|Cembalo|Tasten|0|2|36|88
0|7|clavinet|Clavinet|Tasten|0|1.6|31|84
0|8|celesta|Celesta|Glocken|0|2.4|60|100
0|9|gmglocken|Glockenspiel|Glocken|0|2.4|67|103
0|10|spieldose|Spieldose|Glocken|0|2.4|55|100
0|11|vibraphon|Vibraphon|Mallets|0|3|48|91
0|12|marimba|Marimba|Mallets|0|1.6|45|91
0|13|xylofon|Xylofon|Mallets|0|1|60|100
0|14|roehrenglocken|Röhrenglocken|Glocken|0|3.4|55|79
0|15|hackbrett|Hackbrett|Zupfer|0|2.2|48|88
0|16|hammond|Hammondorgel|Orgel|1|2.4|36|88
0|17|percorgel|Perkussive Orgel|Orgel|1|2.4|36|88
0|18|rockorgel|Rockorgel|Orgel|1|2.4|36|88
0|19|kirchenorgel|Kirchenorgel|Orgel|1|3|33|88
0|20|harmonium|Harmonium|Orgel|1|2.4|40|88
0|21|akkordeon|Akkordeon|Orgel|1|2.4|45|88
0|22|mundharmonika|Mundharmonika|Holzbläser|1|2.4|57|88
0|23|bandoneon|Bandoneon|Orgel|1|2.4|45|86
0|24|konzertgitarre|Konzertgitarre|Gitarren|0|2.6|40|84
0|25|westerngitarre|Westerngitarre|Gitarren|0|2.6|40|84
0|26|jazzgitarre|Jazzgitarre|Gitarren|0|2.6|40|84
0|27|cleangitarre|Klare E-Gitarre|Gitarren|0|2.6|40|86
0|28|dumpfgitarre|Gedämpfte Gitarre|Gitarren|0|1|40|84
0|29|overdrive|Übersteuerte Gitarre|Gitarren|1|2.8|40|86
0|30|zerrgitarre|Verzerrte Gitarre|Gitarren|1|2.8|40|86
0|31|flageolett|Flageolett|Gitarren|0|2.6|52|88
0|32|kontrabasszupf|Gezupfter Kontrabass|Bass|0|2.2|28|60
0|33|fingerbass|Fingerbass|Bass|0|2.4|28|60
0|34|plektrumbass|Plektrumbass|Bass|0|2.4|28|60
0|35|fretless|Fretless-Bass|Bass|0|2.4|28|60
0|36|slapbass|Slapbass|Bass|0|2|28|60
0|37|popbass|Popbass|Bass|0|2|28|60
0|38|synthbass1|Synthbass|Bass|0|2|28|60
0|39|synthbass2|Synthbass, rund|Bass|0|2|28|60
0|40|geige|Geige|Streicher|1|2.6|55|96
0|41|bratsche|Bratsche|Streicher|1|2.6|48|86
0|42|cello|Cello|Streicher|1|2.8|36|76
0|43|kontrabass|Kontrabass|Streicher|1|2.8|28|60
0|44|tremolo|Streicher, zitternd|Streicher|1|3|36|91
0|45|pizzicato|Streicher, gezupft|Streicher|0|1|36|91
0|46|harfe|Harfe|Zupfer|0|2.6|36|93
0|48|streicher|Streicher|Streicher|1|3|36|93
0|49|streicherlangsam|Streicher, langsam|Streicher|1|3.2|36|93
0|50|synthstreicher|Synth-Streicher|Flächen|1|3|36|91
0|51|synthstreicher2|Synth-Streicher, weich|Flächen|1|3.2|36|91
0|52|chor|Chor Ah|Stimmen|1|3|43|84
0|53|chorooh|Chor Oh|Stimmen|1|3|43|84
0|54|synthstimme|Synthstimme|Stimmen|1|2.8|43|84
0|55|orchesterhit|Orchesterschlag|Blech|0|1.4|48|79
0|56|trompete|Trompete|Blech|1|2.4|54|86
0|57|posaune|Posaune|Blech|1|2.4|40|74
0|58|tuba|Tuba|Blech|1|2.4|29|58
0|59|dtrompete|Gestopfte Trompete|Blech|1|2.4|55|84
0|60|horn|Hörner|Blech|1|2.8|41|77
0|61|blaeser|Bläsersatz|Blech|1|2.4|43|86
0|62|synthblech|Synth-Bläser|Synths|1|2.4|40|86
0|63|synthblech2|Synth-Bläser, weich|Synths|1|2.6|40|86
0|64|sopransax|Sopransaxofon|Holzbläser|1|2.4|56|88
0|65|altsax|Altsaxofon|Holzbläser|1|2.4|49|81
0|67|baritonsax|Baritonsaxofon|Holzbläser|1|2.4|37|69
0|68|oboe|Oboe|Holzbläser|1|2.4|58|91
0|69|englischhorn|Englischhorn|Holzbläser|1|2.6|52|81
0|70|fagott|Fagott|Holzbläser|1|2.4|34|72
0|71|klarinette|Klarinette|Holzbläser|1|2.4|50|91
0|72|piccolo|Piccoloflöte|Holzbläser|1|2|74|103
0|73|floete|Querflöte|Holzbläser|1|2.6|60|96
0|74|blockfloete|Blockflöte|Holzbläser|1|2.2|65|96
0|75|panfloete|Panflöte|Holzbläser|1|2.4|60|93
0|76|flasche|Flaschenhals|Holzbläser|1|2.2|55|88
0|77|shakuhachi|Shakuhachi|Holzbläser|1|2.8|55|88
0|78|pfeifen|Pfeifen|Holzbläser|1|2|65|96
0|79|gmokarina|Okarina|Holzbläser|1|2.2|60|91
0|80|rechteck|Rechteck-Synth|Synths|1|2|40|96
0|81|saege|Sägezahn-Synth|Synths|1|2|40|96
0|82|calliope|Dampforgel|Synths|1|2.2|48|91
0|83|chiffer|Chiffer|Synths|1|2.2|48|91
0|84|charang|Charang|Synths|1|2.2|40|86
0|85|solostimme|Solostimme|Stimmen|1|2.6|48|84
0|86|quinten|Quintensäge|Synths|1|2.2|40|84
0|87|basslead|Bass und Lead|Synths|1|2.2|31|79
0|88|fantasia|Fantasia|Flächen|1|3.2|40|91
0|89|warmpad|Warme Fläche|Flächen|1|3.4|36|88
0|90|polysynth|Polysynth|Synths|1|2.8|36|91
0|91|raumstimme|Raumstimmen|Flächen|1|3.4|40|88
0|92|glasbogen|Gestrichenes Glas|Flächen|1|3.4|40|91
0|93|metallflaeche|Metallfläche|Flächen|1|3.4|36|88
0|94|halo|Halo|Flächen|1|3.4|40|88
0|95|sweep|Filterfahrt|Flächen|1|3.6|36|88
0|96|eisregen|Eisregen|Flächen|1|3.4|48|91
0|97|soundtrack|Soundtrack|Flächen|1|3.6|36|86
0|98|kristall|Kristall|Glocken|0|3|48|96
0|99|atmosphaere|Atmosphäre|Flächen|1|3.2|40|88
0|100|helligkeit|Helligkeit|Flächen|1|3|40|91
0|101|kobold|Kobold|Flächen|1|3.6|36|84
0|102|echotropfen|Echotropfen|Flächen|1|3.4|48|91
0|103|sternthema|Sternthema|Flächen|1|3.4|40|91
0|104|sitar|Sitar|Zupfer|0|2.6|43|84
0|105|banjo|Banjo|Zupfer|0|1.8|48|86
0|106|shamisen|Shamisen|Zupfer|0|1.4|50|84
0|107|koto|Koto|Zupfer|0|2.4|43|88
0|108|kalimba|Kalimba|Zupfer|0|1.6|48|93
0|109|dudelsack|Dudelsack|Holzbläser|1|2.4|48|79
0|110|fiedel|Fiedel|Streicher|1|2.4|55|91
0|111|shenai|Shehnai|Holzbläser|1|2.4|48|84
0|112|feenglocke|Feenglöckchen|Glocken|0|2|60|100
0|114|steeldrum|Steeldrum|Mallets|0|2|52|88
0|116|taiko|Taiko|Mallets|0|2|36|60
0|117|melodietom|Melodie-Tom|Mallets|0|1.6|36|72
8|0|gmweich|Weicher Flügel|Tasten|0|3|33|93
8|4|rhodesweit|E-Piano, breit|Tasten|0|2.8|33|91
8|5|dxweit|E-Piano FM, breit|Tasten|0|2.6|36|93
8|14|kirchenglocke|Kirchenglocke|Glocken|0|4|48|79
8|16|orgelbreit|Hammond, breit|Orgel|1|2.4|36|88
8|19|kirchenorgel2|Große Kirchenorgel|Orgel|1|3|33|84
8|21|musette|Musette-Akkordeon|Orgel|1|2.4|45|88
8|24|ukulele|Ukulele|Gitarren|0|1.8|55|88
8|25|zwoelfsaiter|Zwölfsaitige Gitarre|Gitarren|0|2.8|40|84
8|26|hawaii|Hawaiigitarre|Gitarren|0|2.6|43|84
8|28|funkgitarre|Funkgitarre|Gitarren|0|.8|40|84
8|30|rueckkopplung|Rückkopplungsgitarre|Gitarren|1|3|40|84
8|38|acidbass|Acid-Bass|Bass|0|1.8|28|60
8|39|synthbass4|Synthbass, hart|Bass|0|1.8|28|60
8|40|geigelangsam|Geige, zart|Streicher|1|2.8|55|96
8|48|orchesterflaeche|Orchesterfläche|Flächen|1|3.4|36|91
8|50|synthstreicher3|Synth-Streicher, weit|Flächen|1|3.2|36|91
8|61|blaeser2|Bläsersatz, scharf|Blech|1|2.4|43|86
8|62|synthblech3|Synth-Bläser, analog|Synths|1|2.4|40|86
8|63|synthblech4|Synth-Bläser, breit|Synths|1|2.6|40|86
8|80|sinus|Sinus-Synth|Synths|1|2|40|96
8|107|taishogoto|Taishōgoto|Zupfer|0|2|50|86
16|25|mandoline|Mandoline|Zupfer|0|1.8|55|91
20|81|saegebreit|Säge, verstimmt|Synths|1|2.4|36|96
20|45|geigenzupf|Geigen, gezupft|Streicher|0|1|55|96
40|45|celliupf|Celli, gezupft|Streicher|0|1.2|36|72
40|49|celli|Celli|Streicher|1|3.2|36|72
40|44|cellitremolo|Celli, zitternd|Streicher|1|3|36|72
50|49|baesse|Kontrabässe|Streicher|1|3.2|28|55
20|49|geigen|Geigen|Streicher|1|3.2|55|96
30|49|bratschen|Bratschen|Streicher|1|3.2|48|84
'''.strip().split('\n')]

GMKITS = [(0, 'Standard'), (1, 'Standard 1'), (2, 'Standard 2'), (3, 'Standard 3'), (4, 'Standard 4'), (5, 'Standard 5'), (6, 'Standard 6'), (7, 'Standard 7'), (8, 'Raum'), (9, 'Raum 1'), (10, 'Raum 2'), (11, 'Raum 3'), (12, 'Raum 4'), (13, 'Raum 5'), (14, 'Raum 6'), (15, 'Raum 7'), (16, 'Power'), (17, 'Power 1'), (18, 'Power 2'), (19, 'Power 3'), (24, 'Elektronisch'), (25, 'Rhythmusmaschine 808'), (32, 'Jazz'), (33, 'Jazz 1'), (34, 'Jazz 2'), (35, 'Jazz 3'), (36, 'Jazz 4'), (40, 'Jazzbesen'), (41, 'Jazzbesen 1'), (42, 'Jazzbesen 2'), (48, 'Sinfonie'), (56, 'Marschtrommel'), (96, 'Marsch-Tenor')]
GMROLES = {35: 'kick', 36: 'kick', 38: 'snare', 40: 'snare', 37: 'rim', 39: 'clap', 42: 'hat', 44: 'hat', 46: 'open', 41: 'tom', 43: 'tom', 45: 'tom', 47: 'tom', 48: 'tom', 50: 'tom', 49: 'crash', 57: 'crash', 55: 'crash', 52: 'crash', 51: 'ride', 53: 'ride', 59: 'ride', 54: 'shaker', 69: 'shaker', 70: 'shaker', 82: 'shaker'}
GMROLES.update({n: 'perc' for n in (31, 33, 56, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 85)})

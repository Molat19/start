"""Baut klang/: schneidet, stimmt und packt die Aufnahmen aus klang_auswahl.py zu kleinen MP3-Paketen mit einem Index.

  python3 -I klang_bauen.py liste <listen> <raus>                      Dateilisten je Quelle (für sparse checkout)
  python3 -I klang_bauen.py gm    <sf2> <arbeit>                       SoundFont mit fluidsynth ausspielen
  python3 -I klang_bauen.py packe <quellen.json> <arbeit> <klang>      alles schneiden, packen, Index schreiben

Braucht numpy, scipy, soundfile und fluidsynth. Ablauf: siehe README.
"""
import fnmatch, io, json, os, re, runpy, subprocess, sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
W = runpy.run_path(os.path.join(HERE, 'klang_auswahl.py'))
SR = 44100
DUR = dict(kick=.9, snare=.9, clap=.8, rim=.5, hat=.35, open=1.0, tom=1.2, crash=2.6, ride=1.8, shaker=.6, perc=1.0, fx=3, swell=5)
NOTE = re.compile(r'(?<![A-Za-z])([A-Ga-g])([#b]?)(-?\d)(?!\d)')


def midi(name):
    m = NOTE.search(name)
    if not m: return None
    return 'C D EF G A B'.index(m[1].upper()) + (m[2] == '#') - (m[2] == 'b') + 12 * (int(m[3]) + 1)


def resolve(pat, L):
    src, p = pat.split(':', 1)
    if src == 'spi': return [pat]
    if '*' not in p and '[' not in p: return [pat] if p in L[src] else []
    return [f'{src}:{x}' for x in sorted(L[src]) if fnmatch.fnmatchcase(x, p) and not re.search(r'[Rr]el[_/]|_rel', x)]


def thin(files, step=3, most=12):
    """Aus allen Tönen eine Auswahl mit genug Abstand: dazwischen wird beim Spielen umgestimmt."""
    d = {}
    for f in files:
        n = midi(os.path.basename(f))
        if n is not None and n not in d: d[n] = f
    ns, keep = sorted(d), []
    span = max(step, (ns[-1] - ns[0]) / most) if ns else step
    for n in ns:
        if not keep or n - keep[-1] >= span - .01: keep.append(n)
    return [(n, d[n]) for n in keep]


def sets(L):
    out = []
    for art, group in (('kit', W['KITS']), ('perc', W['PERC']), ('fx', W['FX'])):
        for id, name, tags, hits in group:
            H = []
            for h in hits:
                if h[0] == '*':
                    fs = resolve(h[2], L)
                    if len(fs) > h[3]: fs = [fs[int(i * len(fs) / h[3])] for i in range(h[3])]
                    H += [(h[1], [(f, 1)], h[4], h[5]) for f in fs]
                else:
                    parts = [(r[0], g) for p, g in h[1] for r in [resolve(p, L)] if r]
                    if parts: H.append((h[0], parts, h[2], h[3] if len(h) > 3 else None))
            out.append(dict(id=id, name=name, art=art, tags=tags, hits=H))
    for id, name, group, pat, hold, sec in W['INST']:
        out.append(dict(id=id, name=name, art='inst', tags=group, hold=hold, sec=sec, notes=thin(resolve(pat, L))))
    return out


def lists(d):
    n = dict(vcsl='vcsl', virt='virtuosity_drums', unru='karoryfer.unruly-drums', rust='karoryfer.big-rusty-drums', emil='karoryfer.emilyguitar', bagg='karoryfer.black-and-green-guitars', grow='karoryfer.growlybass')
    return {k: set(open(os.path.join(d, v + '.txt')).read().split('\n')[:-1]) for k, v in n.items()}


# ---- SoundFont ausspielen ----
def varlen(n):
    b = [n & 127]
    while n > 127: n >>= 7; b.append(n & 127 | 128)
    return bytes(reversed(b))


def smf(events):
    """events: (Sekunde, Bytes) -> MIDI-Datei, 960 Ticks je Sekunde"""
    t0, trk = 0, b''
    for t, e in sorted(events, key=lambda x: x[0]):
        k = round(t * 960); trk += varlen(k - t0) + e; t0 = k
    trk += varlen(960) + b'\xff\x2f\x00'
    return b'MThd\0\0\0\x06\0\0\0\x01\x01\xe0' + b'MTrk' + len(trk).to_bytes(4, 'big') + trk


def gm_plan():
    jobs = []
    for bank, prog, id, name, group, hold, sec, lo, hi in W['GM']:
        lo, hi, sec = int(lo), int(hi), float(sec); step = max(3, round((hi - lo) / 9)); t, ev, slots = .1, [], []
        ev.append((0, bytes([0xb0, 0, int(bank)]))); ev.append((.01, bytes([0xc0, int(prog)])))
        for n in range(lo, hi + 1, step):
            ev += [(t, bytes([0x90, n, 104])), (t + sec, bytes([0x80, n, 0]))]; slots.append([t, sec, n]); t += sec + 2.4
        jobs.append((id, smf(ev), slots, t))
    for prog, name in W['GMKITS']:
        t, ev, slots = .1, [(0, bytes([0xc9, prog]))], []
        for n, role in sorted(W['GMROLES'].items()):
            for v in ((112, 60) if role in ('kick', 'snare', 'hat') else (108,)):
                ev += [(t, bytes([0x99, n, v])), (t + 1.2, bytes([0x89, n, 0]))]; slots.append([t, DUR[role], n, role, v / 112]); t += max(2.2, DUR[role] + .6)
        jobs.append((f'kit{prog}', smf(ev), slots, t))
    return jobs


def gm_run(a):
    sf2, work, id, data = a; mid = os.path.join(work, id + '.mid'); open(mid, 'wb').write(data)
    subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '.5', '-r', str(SR), '-O', 'float', '-T', 'wav', '-F', os.path.join(work, id + '.wav'), sf2, mid], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return id


# ---- Schneiden ----
def load(path):
    import soundfile as sf, numpy as np
    x, sr = sf.read(path, dtype='float32', always_2d=True); x = x.mean(1)
    if sr != SR:
        from scipy.signal import resample_poly
        from math import gcd
        g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g).astype('float32')
    return x


def onset(x, th=.02):
    import numpy as np
    a = np.abs(x); p = a.max() if len(a) else 0
    return 0 if p < 1e-5 else max(0, int(np.argmax(a > p * th)) - 40)


def shape(x, sec, hold=False, hp=False):
    """auf Länge schneiden, ausblenden, Pegel angleichen"""
    import numpy as np
    x = x[onset(x):][:int(sec * SR)].astype('float64')
    if len(x) < 200 or np.abs(x).max() < 1e-4: return None
    x -= x.mean()
    n = len(x); f = min(n, int((.05 if hold else .35 * sec) * SR)); x[-f:] *= np.linspace(1, 0, f) ** 1.5
    x[:20] *= np.linspace(0, 1, 20)
    a = np.abs(x); end = n - int(np.argmax(a[::-1] > a.max() * .0015)); x = x[:max(end, 400)]
    k = min(len(x), int((.12 if hold is not None else .03) * SR)); q = np.concatenate(([0], np.cumsum(x * x))); e = max((q[k:] - q[:-k]).max() / k, 0) ** .5
    x *= min((.2 if hold is not None else .32) / max(e, 1e-9), .96 / np.abs(x).max())
    return x.astype('float32')


def tune(x, n):
    """Wie weit liegt die Aufnahme neben dem Tonnamen? -> (Oktavversatz, Cent, Sicherheit)"""
    import numpy as np
    y = x[int(.06 * SR):int(.5 * SR)]
    if len(y) < 4000: return None
    y = y - y.mean(); N = 1 << int(np.ceil(np.log2(2 * len(y)))); F = np.fft.rfft(y, N); r = np.fft.irfft(np.abs(F) ** 2, N)[:len(y)]
    en = np.cumsum(y[::-1] ** 2)[::-1]; r = r / np.sqrt(np.maximum(en * en[0], 1e-12)); best = []
    for o in (-2, -1, 0, 1, 2):
        f = 440 * 2 ** ((n + 12 * o - 69) / 12); a, b = int(SR / f * 2 ** (-.7 / 12)), int(SR / f * 2 ** (.7 / 12)) + 2
        if b >= len(r) or a < 4: continue
        i = a + int(np.argmax(r[a:b])); c = r[i]
        if 0 < i < len(r) - 1:
            d = r[i - 1] - 2 * r[i] + r[i + 1]; i = i + (.5 * (r[i - 1] - r[i + 1]) / d if d else 0)
        best.append((o, c, 1200 * np.log2(SR / i / f)))
    if not best: return None
    m = max(c for _, c, _ in best)
    for o, c, cents in sorted(best, reverse=True):
        if c > .93 * m: return o, cents, c


def mp3(x, q):
    import soundfile as sf
    b = io.BytesIO(); sf.write(b, x, SR, format='MP3', subtype='MPEG_LAYER_III', bitrate_mode='VARIABLE', compression_level=q); return b.getvalue()


def build(a):
    import numpy as np
    S, roots, out = a; at = lambda ref: os.path.join(roots[ref.split(':', 1)[0]], ref.split(':', 1)[1]); rec, blob, log = [], b'', []
    if S['art'] == 'inst':
        clips = []
        if 'slots' in S:
            x = load(S['wav'])
            for t, sec, n in S['slots']: clips.append((n, x[int(t * SR):int((t + sec) * SR)], 0))
        else:
            raw = [(n, load(at(f))) for n, f in S['notes']]; T = [tune(x[onset(x):], n) for n, x in raw]; os_ = [t[0] for t in T if t and t[2] > .8]
            o = int(np.median(os_)) if len(os_) > 2 else 0
            for (n, x), t in zip(raw, T): clips.append((n + 12 * o, x, t[1] if t and (S['tags'] not in ('Mallets', 'Glocken') or S['id'] == 'weinglas') and t[0] == o and t[2] > .9 and abs(t[1]) < 60 else 0))
            if o: log.append(f'{S["id"]}: Oktave {o:+d}')
        for n, x, c in clips:
            y = shape(x, S['sec'], bool(S['hold']))
            if y is None: continue
            m = mp3(y, .62); rec.append([len(blob), len(m), round(float(n + c / 100), 2)]); blob += m
    else:
        if 'slots' in S:
            x = load(S['wav']); H = [(s[3], x[int(s[0] * SR):int((s[0] + s[1]) * SR)], s[4], None) for s in S['slots']]
        else:
            H = []
            for role, parts, v, mx in S['hits']:
                xs = [(load(at(f)), g) for f, g in parts]; n = max(len(x) for x, _ in xs); y = np.zeros(n, 'float32')
                for x, g in xs: y[:len(x)] += x * g / max(np.abs(x).max(), 1e-6) * np.abs(xs[0][0]).max()
                H.append((role, y, v, mx))
        for role, x, v, mx in H:
            y = shape(x, mx or DUR[role], None)
            if y is None: continue
            key = np.abs(np.fft.rfft(np.resize(y[:8192], 8192)))[:1200]; key = key / np.linalg.norm(key)
            rec.append([y, role, round(float(v), 2), key])
        return S, rec, log
    open(os.path.join(out, S['id'] + '.mp3'), 'wb').write(blob)
    return dict(id=S['id'], n=S['name'], a='inst', g=S['tags'], h=int(S['hold']), s=rec), len(blob), log


def main():
    cmd = sys.argv[1]
    if cmd == 'liste':
        L = lists(sys.argv[2]); need = {}
        for S in sets(L):
            fs = [f for h in S.get('hits', []) for f, _ in h[1]] + [f for _, f in S.get('notes', [])]
            print(f"{S['id']:14}{len(S.get('hits', S.get('notes')))}", end='  ')
            if not fs: print('LEER!')
            for f in fs: s, p = f.split(':', 1); need.setdefault(s, set()).add(p)
        print()
        for s, ps in need.items(): open(os.path.join(sys.argv[3], s + '.sparse'), 'w').write(''.join(f'/{p}\n' for p in sorted(ps))); print(s, len(ps))
    if cmd == 'gm':
        sf2, work = sys.argv[2:4]; os.makedirs(work, exist_ok=True); J = gm_plan(); json.dump({i: s for i, _, s, _ in J}, open(os.path.join(work, 'slots.json'), 'w'))
        with ProcessPoolExecutor(4) as ex: print(len(list(ex.map(gm_run, [(sf2, work, i, d) for i, d, _, _ in J if not os.path.exists(os.path.join(work, i + '.wav'))]))), 'gerendert')
    if cmd == 'packe':
        import numpy as np
        roots = json.load(open(sys.argv[2])); work, out = sys.argv[3:5]; os.makedirs(out, exist_ok=True); slots = json.load(open(os.path.join(work, 'slots.json')))
        for f in os.listdir(out):
            if f.endswith('.mp3'): os.remove(os.path.join(out, f))
        J = sets(lists(roots['listen']))
        J += [dict(id=g[2], name=g[3], art='inst', tags=g[4], hold=int(g[5]), sec=float(g[6]), slots=slots[g[2]], wav=os.path.join(work, g[2] + '.wav')) for g in W['GM']]
        J += [dict(id=f'gmkit{p}', name=n, art='kit', tags='gm', slots=slots[f'kit{p}'], wav=os.path.join(work, f'kit{p}.wav')) for p, n in W['GMKITS']]
        idx, size, seen, dup = [], 0, [], 0
        with ProcessPoolExecutor(4) as ex:
            for r in ex.map(build, [(S, roots, out) for S in J]):
                for l in r[2]: print(l)
                if isinstance(r[0], dict) and 'art' not in r[0]: idx.append(r[0]); size += r[1]; continue
                S, rec, _ = r; blob, s = b'', []
                for y, role, v, key in rec:   # gleiche Aufnahme schon in einem anderen Set? Dann nicht doppelt zählen
                    if any(role == q and abs(v - w) < .3 and float(key @ k) > .995 for q, w, k in seen): dup += 1; continue
                    seen.append((role, v, key)); m = mp3(y, .5 if role in ('kick', 'tom', 'fx', 'swell') else .4); s.append([len(blob), len(m), role, v]); blob += m
                if S['tags'] == 'gm' and len(s) < 6: print('verworfen, fast nur Doppelte:', S['name'], len(s)); continue
                open(os.path.join(out, S['id'] + '.mp3'), 'wb').write(blob); size += len(blob); idx.append(dict(id=S['id'], n=S['name'], a=S['art'], g=S['tags'], s=s))
        open(os.path.join(out, 'index.json'), 'w').write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in idx) + '\n]\n')
        c = lambda a: (sum(x['a'] == a for x in idx), sum(len(x['s']) for x in idx if x['a'] == a))
        print({a: c(a) for a in ('kit', 'perc', 'fx', 'inst')}, 'Aufnahmen', sum(len(x['s']) for x in idx), 'doppelt weggelassen', dup, f'{size / 1e6:.1f} MB', len(idx), 'Dateien')


if __name__ == '__main__': main()

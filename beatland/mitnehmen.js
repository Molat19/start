// Den Loop mitnehmen: als Paket fürs Musikprogramm (WAV, einzelne Spuren, MIDI) oder als Video, in dem er sich Sound für Sound aufbaut.
import { GENRES } from './genres.js';
import { pattern, songOf, styleOf, DRUMS, TONAL } from './loop.js';
import { Sound } from './sound.js';

const text = s => new TextEncoder().encode(s), join = l => { const o = new Uint8Array(l.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of l) { o.set(a, i); i += a.length; } return o; };
export const fileName = s => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Loop';

// ---- WAV: 16 Bit, stereo ----
export function wav(chans, rate) {
  const n = chans[0].length, c = chans.length, b = new ArrayBuffer(44 + n * c * 2), d = new DataView(b), s = (o, t) => [...t].forEach((x, i) => d.setUint8(o + i, x.charCodeAt(0)));
  s(0, 'RIFF'); d.setUint32(4, 36 + n * c * 2, true); s(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, c, true); d.setUint32(24, rate, true); d.setUint32(28, rate * c * 2, true); d.setUint16(32, c * 2, true); d.setUint16(34, 16, true); s(36, 'data'); d.setUint32(40, n * c * 2, true);
  const out = new Int16Array(b, 44); for (let i = 0, k = 0; i < n; i++) for (const a of chans) { const v = Math.max(-1, Math.min(1, a[i])); out[k++] = v * 32767; } return new Uint8Array(b);
}

// ---- MIDI: eine Spur je Sound, Trommeln auf Kanal 10 ----
const GM = { kick: 36, snare: 38, clap: 39, rim: 37, hat: 42, open: 46, ride: 51, crash: 49, shaker: 70 }, TOMS = [50, 47, 45, 43], PERC = [63, 64, 62, 60, 61, 76, 77, 56, 75], STEP = 120;
export function midi(st) {
  const vlq = n => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; }, u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], chunk = (id, a) => join([text(id), Uint8Array.from(u32(a.length)), Uint8Array.from(a)]), name = s => { const b = [...text(s)]; return [0, 255, 3, ...vlq(b.length), ...b]; }, end = t => [...vlq(t), 255, 47, 0];
  const us = Math.round(6e7 / st.bpm), tracks = [[...name('Beatland'), 0, 255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 255, 88, 4, 4, 2, 24, 8, ...end(64 * STEP)]]; let chan = 0;
  for (const l of st.layers) {
    if (l.mute || !(DRUMS.includes(l.role) || TONAL.includes(l.role))) continue; const S = styleOf(l, st), drum = DRUMS.includes(l.role), ch = drum ? 9 : chan++ % 15, c = ch >= 9 && !drum ? ch + 1 : ch, swing = (st.swing ?? GENRES[S]?.swing ?? 0) * STEP, ev = [];
    pattern(l, st).bars.forEach((bar, b) => { for (const e of bar) { const t = (b * 16 + e.s) * STEP + (e.s % 2 ? swing : 0), sub = drum ? e.sub || 1 : 1, wide = l.role === 'hat' ? S === 'drill' ? 3 : 2 : 1, keys = !drum ? e.n : [l.role === 'tom' ? TOMS[(e.k || 0) % 4] : l.role === 'perc' ? PERC[(e.k || 0) % 9] : GM[l.role]];
      for (let k = 0; k < sub; k++) for (const n of keys) { const on = Math.round(t + k * STEP * wide / sub), off = Math.min(64 * STEP, Math.round(on + (drum ? Math.min(60, STEP * wide / sub * .8) : Math.max(24, e.len * STEP * (e.mute ? .5 : .96))))), v = Math.max(1, Math.min(127, Math.round(100 * e.v * (sub > 1 ? .55 + .45 * k / sub : 1) * Math.min(1.25, l.vol ?? 1)))); if (on < 64 * STEP) ev.push([on, 1, 144 | c, n, v], [Math.max(on + 1, off), 0, 128 | c, n, 0]); } } });
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const d = [...name(l.name)]; let at = 0; for (const [t, , s, n, v] of ev) { d.push(...vlq(t - at), s, n, v); at = t; } tracks.push([...d, ...end(Math.max(0, 64 * STEP - at))]);
  }
  return join([text('MThd'), Uint8Array.from([0, 0, 0, 6, 0, 1, tracks.length >> 8, tracks.length & 255, 480 >> 8, 480 & 255]), ...tracks.map(t => chunk('MTrk', t))]);
}

// ---- ZIP ohne Verdichtung: Ton lässt sich ohnehin kaum packen ----
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
export const crc = a => { let c = ~0; for (let i = 0; i < a.length; i++) c = TABLE[(c ^ a[i]) & 255] ^ c >>> 8; return ~c >>> 0; };
export function zip(files, when = new Date()) {
  const parts = [], dir = []; let at = 0; const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, day = Math.max(0, when.getFullYear() - 1980) << 9 | when.getMonth() + 1 << 5 | when.getDate();
  for (const [path, data] of files) { const n = text(path), c = crc(data), head = (sig, extra) => { const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const w = (v, s) => { s === 4 ? b.setUint32(o, v, true) : b.setUint16(o, v, true); o += s; }; w(sig, 4); if (extra) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(time, 2); w(day, 2); w(c, 4); w(data.length, 4); w(data.length, 4); w(n.length, 2); w(0, 2); if (extra) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(at, 4); } return new Uint8Array(b.buffer); };
    dir.push(head(0x02014b50, true), n); const h = head(0x04034b50, false); parts.push(h, n, data); at += h.length + n.length + data.length; }
  const size = dir.reduce((s, a) => s + a.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
}

// ---- Den Loop ausrechnen, schneller als in Echtzeit. Er läuft zweimal, genommen wird die zweite Runde: So klingt der Hall vom Ende schon in den Anfang. ----
const RATE = 44100;
export async function render(st, share) {
  const d = 15 / st.bpm, T = 64 * d, n = Math.round(T * RATE), C = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new C(2, 2 * n + 2048, RATE), s = new Sound(ctx, share); s.set({ ...st, playing: false });
  for (let i = 0; i < 200 && [...s.tracks.values()].some(L => !L.ready); i++) await new Promise(r => setTimeout(r, 50));
  for (const L of s.tracks.values()) L.on = true; s.ambient(st.layers.filter(l => l.role === 'amb' && !l.mute), true);
  const bar = b => { for (let i = b * 16; i < b * 16 + 16; i++) s.step(i, i * d); s.events.length = 0; };
  // Der neunte Takt ist nicht mehr zu hören, aber sein erster Schlag beendet die Töne davor, genau wie am Anfang der zweiten Runde.
  // Takt für Takt planen, sonst schleppt der Rechner tausende Töne mit, die erst später drankommen
  bar(0); const late = []; for (let b = 1; b < 9; b++) { if (ctx.suspend) try { ctx.suspend((b * 16 - 2) * d).then(() => { bar(b); ctx.resume(); }); continue; } catch { /* geht hier nicht, dann eben gleich */ } late.push(b); } late.forEach(bar);
  const buf = await ctx.startRendering(); return [0, 1].map(c => seam(buf.getChannelData(c), n));
}
// Die ersten 10 ms kommen von dem, was nach dem Ende wirklich weiterginge. So trifft das Ende genau auf den Anfang und nichts knackt.
export function seam(a, n, x = 441) { const o = a.slice(n, 2 * n); for (let i = 0; i < x; i++) o[i] = a[2 * n + i] + (o[i] - a[2 * n + i]) * i / x; return o; }
export async function pack(st, name, share, tell = () => {}) {
  const live = st.layers.filter(l => !l.mute), song = songOf(st), base = fileName(`${name} ${st.bpm} BPM ${song.key}`), files = []; if (!live.length) throw new Error('leer'); tell(0, live.length + 1);
  files.push([`${base}/Ganzer Loop.wav`, wav(await render({ ...st, layers: live }, share), RATE)]); let k = 0;
  if (live.length > 1) for (const l of live) { tell(++k, live.length + 1); files.push([`${base}/Spuren/${String(k).padStart(2, '0')} ${fileName(l.name)}.wav`, wav(await render({ ...st, layers: [l] }, share), RATE)]); }
  files.push([`${base}/Noten.mid`, midi({ ...st, layers: live })], [`${base}/Lies mich.txt`, text(`${name}\r\n\r\nTempo: ${st.bpm} BPM\r\nTonart: ${song.key}\r\nLänge: vier Takte, läuft nahtlos im Kreis\r\n\r\nGanzer Loop.wav: alles zusammen\r\nSpuren: jeder Sound einzeln\r\nNoten.mid: zieh sie in dein Musikprogramm und leg deine eigenen Plugins auf die Spuren. Trommeln liegen auf Kanal 10.\r\n\r\nGemacht mit Beatland\r\n`)]);
  return { blob: zip(files), name: base + '.zip', count: files.length };
}

// ---- Video: Bild und Ton zusammen aufnehmen ----
export const videoType = () => typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream ? '' : ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
export function recorder(canvas, sound, type) {
  const to = sound.ctx.createMediaStreamDestination(); sound.out.connect(to); const film = canvas.captureStream(30), rec = new MediaRecorder(new MediaStream([...film.getVideoTracks(), ...to.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 192000 }), bits = [], done = new Promise((ok, no) => { rec.onstop = () => { free(); ok(new Blob(bits, { type: type.split(';')[0] })); }; rec.onerror = e => { free(); no(e.error || new Error('Aufnahme')); }; });
  const free = () => { try { sound.out.disconnect(to); } catch { /* schon weg */ } film.getTracks().forEach(t => t.stop()); }; rec.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
  return { start: () => rec.start(1000), stop: () => { if (rec.state !== 'inactive') rec.stop(); return done; } };
}
// Handys und Instagram wollen H.264 mit AAC-Ton. Was wirklich drin ist, steht am Anfang der Datei; die Angabe vom Browser ist zu ungenau.
export const easy = async blob => { const s = new TextDecoder('latin1').decode(await blob.slice(0, 65536).arrayBuffer()); return /avcC|hvcC/.test(s) && /mp4a/.test(s); };
// Wann welcher Sound einsteigt: erst einzeln, dann alle zusammen, Drop, noch einmal alles
export function plan(n, bpm) { const each = n * 2 > 12 || bpm < 90 ? 1 : 2; let gap = n * each + 1; while ((gap + 1) % 4) gap++; return { each, enter: Array.from({ length: n }, (_, i) => i * each), gap, end: gap + 1 + 4 }; }

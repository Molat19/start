// Merkt sich Loops: sofort in diesem Browser, in Claude zusätzlich beim eigenen Konto, damit sie auf jedem Gerät da sind.
import { GENRES, clamp } from './genres.js';
import { WORLDS } from './worlds.js';
import { ROLES } from './loop.js';
import { START, MAX } from './words.js';

const num = (v, a, b, or) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : or, text = (v, n = 80) => typeof v === 'string' ? v.slice(0, n) : '', whole = v => Number.isInteger(v) && v > 0 && v < 1e6;
// Nur was wirklich zu einem Loop gehört, geprüft. Kaputtes fliegt raus, ein leerer oder unlesbarer Loop ergibt null.
export function clean(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.layers) || !WORLDS[s.world]) return null; const ids = new Set();
  const layers = s.layers.filter(l => l && ROLES.includes(l.role) && whole(l.id) && !ids.has(l.id) && ids.add(l.id) && text(l.inst) && text(l.name)).slice(0, MAX).map(l => {
    const f = l.feel || {}, feel = {}, row = (a, ok) => Array.isArray(a) && a.length === 16 && a.every(ok) ? [...a] : null; for (const k of ['pitch', 'dark', 'hard', 'speed', 'len', 'room', 'echo']) if (typeof f[k] === 'number') feel[k] = num(f[k], -2, 2, 0);
    return { id: l.id, role: l.role, name: text(l.name), base: text(l.base) || text(l.name), inst: text(l.inst), style: GENRES[l.style] ? l.style : null, seed: num(l.seed, 0, 2 ** 32, 1) >>> 0, snd: num(l.snd, 0, 2 ** 32, 1) >>> 0, roll: num(l.roll, 0, 1e6, 0), nth: num(l.nth, 0, MAX, 0), feel, vol: num(l.vol, 0, 2.2, 1), mute: !!l.mute, grid: row(l.grid, v => v === 0 || v === 1), notes: row(l.notes, v => v === null || Number.isInteger(v) && Math.abs(v) < 30), part: text(l.part, 30) || null };
  });
  if (!layers.length) return null;
  return { layers, next: Math.max(whole(s.next) ? s.next : 1, ...layers.map(l => l.id + 1)), style: GENRES[s.style] ? s.style : null, world: s.world, picked: !!s.picked, seen: Array.isArray(s.seen) ? s.seen.filter(w => WORLDS[w]) : [], bpm: Math.round(num(s.bpm, 60, 200, START.bpm)), hard: num(s.hard, 0, 1, START.hard), dark: num(s.dark, 0, 1, START.dark), vol: num(s.vol, 0, 1.2, START.vol), tone: Math.round(num(s.tone, 0, 11, 0)), swing: num(s.swing, 0, .5, null), seed: num(s.seed, 0, 2 ** 32, 1) >>> 0, salt: num(s.salt, 0, 2 ** 32, 0) >>> 0 };
}
export const title = i => i.name || `${WORLDS[i.st.world].name}${i.st.style ? ', ' + GENRES[i.st.style].name : ''}`;
export const freshId = () => Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

const KEY = 'beatland-loops', GONE = 'beatland-weg', good = i => { const st = i && clean(i.st); return st && /^[a-z0-9]{4,40}$/.test(i.id) ? { id: i.id, name: text(i.name, 60), at: num(i.at, 0, 1e14, 0), st, pic: /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(i.pic) && i.pic.length < 40000 ? i.pic : '', up: !!i.up } : null; };
export class Shelf {
  constructor(box = null, changed = () => {}) {
    this.box = box; this.changed = changed; this.items = new Map(); this.gone = new Set(); this.col = null; this.busy = new Map();
    try { for (const i of JSON.parse(box?.getItem(KEY) || '[]')) { const g = good(i); if (g) this.items.set(g.id, g); } this.gone = new Set(JSON.parse(box?.getItem(GONE) || '[]')); } catch { /* kein Speicher oder unlesbar: dann fängt die Liste leer an */ }
  }
  list() { return [...this.items.values()].sort((a, b) => b.at - a.at); }
  get(id) { return this.items.get(id) || null; }
  // Teilweise ändern: { st } nach jeder Änderung am Loop, { name } beim Umbenennen, { pic } wenn das Bild fertig ist
  put(id, o, at = Date.now()) {
    const old = this.items.get(id), i = good({ id, name: '', pic: '', ...old, ...o, at: o.st || o.name !== undefined ? at : old?.at ?? at, up: old?.up }); if (!i) return null; this.gone.delete(id); this.items.set(id, i); this.local(); this.send(id); this.changed(); return i;
  }
  remove(id) { const i = this.items.get(id); if (!i) return null; this.items.delete(id); this.gone.add(id); this.local(); this.send(id); this.changed(); return i; }
  local() {
    let l = this.list(); for (let k = 0; k < 3; k++) try { this.box?.setItem(KEY, JSON.stringify(l)); this.box?.setItem(GONE, JSON.stringify([...this.gone])); return true; } catch { l = l.map((i, n) => k || n > 10 ? { ...i, pic: '' } : i); }   // voll: lieber ohne Bildchen als gar nicht
    return false;
  }
  // Beim Konto: ein Dokument je Loop, immer nur ein Schreibvorgang gleichzeitig
  send(id) {
    if (!this.col) return; if (this.busy.has(id)) return void this.busy.set(id, true); this.busy.set(id, false); const i = this.items.get(id), ref = this.col.doc(id), job = i ? ref.set(JSON.parse(JSON.stringify({ name: i.name, at: i.at, st: i.st, pic: i.pic }))) : ref.delete();
    Promise.resolve(job).then(() => { if (i) { const now = this.items.get(id); if (now) now.up = true; } else this.gone.delete(id); this.local(); this.broken = ''; }).catch(e => { this.broken = e?.code || 'unavailable'; }).finally(() => { const again = this.busy.get(id); this.busy.delete(id); if (again) this.send(id); else this.changed(); });
  }
  connect(col) {
    this.col = col; return col.onSnapshot(snap => {
      const there = new Set(); let news = false;
      for (const d of snap.docs) { there.add(d.id); if (this.gone.has(d.id)) { if (!snap.metadata.fromCache) this.send(d.id); continue; } const i = good({ ...d.data(), id: d.id, up: true }), mine = this.items.get(d.id); if (i && (!mine || i.at > mine.at)) { this.items.set(d.id, i); news = true; } else if (mine) { mine.up = true; if (i && mine.at > i.at && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) this.send(d.id); } }
      // Erst wenn der Server geantwortet hat, steht fest, was dort fehlt: noch nie hochgeladen oder woanders gelöscht
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) { this.synced = true; for (const i of this.list()) if (!there.has(i.id) && !this.busy.has(i.id)) { if (i.up) { this.items.delete(i.id); news = true; } else this.send(i.id); } }
      if (news) this.local(); this.changed();
    }, e => { this.col = null; this.broken = e?.code || 'unavailable'; this.changed(); });
  }
}

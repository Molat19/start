/* Dankbarkeitstagebuch
 * Eine kleine, private App. Alle Daten liegen lokal im Browser (localStorage).
 * Kein Server, keine Konten, kein Tracking. */
(() => {
  'use strict';

  // ---------- Speicher ----------
  const KEYS = { entries: 'dt.entries.v1', settings: 'dt.settings.v1' };
  const DEFAULT_SETTINGS = {
    name: '', reminderEnabled: false, reminderTime: '20:00',
    theme: 'auto', lastReminderDate: '', onboarded: false, seenMilestones: []
  };

  const load = (k, fb) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; }
    catch (_) { return fb; }
  };
  const save = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (_) { toast('Speichern nicht möglich (Speicher voll?)'); return false; }
  };

  let entries = load(KEYS.entries, []);
  let settings = Object.assign({}, DEFAULT_SETTINGS, load(KEYS.settings, {}));

  const persistEntries = () => save(KEYS.entries, entries);
  const persistSettings = () => save(KEYS.settings, settings);

  // ---------- Hilfen ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dateFromStr = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const uid = () => 'e' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

  const fmtLong = (s) => dateFromStr(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtShort = (s) => dateFromStr(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtTime = (iso) => { try { return new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); } catch (_) { return ''; } };

  const PROMPTS = [
    'Wofür bist du heute dankbar?',
    'Was hat dir heute ein Lächeln geschenkt?',
    'Welcher kleine Moment war heute wertvoll?',
    'Wer oder was hat dir heute gutgetan?',
    'Worauf blickst du heute mit einem warmen Gefühl?',
    'Was hat deinen Tag heute heller gemacht?',
    'Für welche Kleinigkeit möchtest du heute Danke sagen?',
    'Was hast du heute genossen?',
    'Welche Begegnung war heute schön?',
    'Wofür in deinem Leben bist du gerade dankbar?',
    'Was ist dir heute gelungen?',
    'Welcher Anblick, Klang oder Geschmack hat dich heute erfreut?'
  ];
  const AFFIRMATIONS = [
    'Wie schön. 🌱 Ein neues Blatt wächst an deinem Baum.',
    'Das nährt deinen Dankbarkeitsbaum. 🌳',
    'Danke, dass du diesen Moment festhältst. 💚',
    'Ein wertvoller Augenblick – jetzt für immer bewahrt.',
    'Spür dieses warme Gefühl noch einen Moment nach. ✨',
    'Dein Baum trägt heute ein Blatt mehr.',
    'Solche Momente formen eine positive Welt. 🌍',
    'Wunderbar. Dein Rückblick wird immer reicher.',
    'Das Gute wird mehr, wenn du es bemerkst. 🍃'
  ];
  const greetingByHour = () => { const h = new Date().getHours(); if (h < 11) return 'Guten Morgen'; if (h < 17) return 'Schönen Tag'; if (h < 22) return 'Guten Abend'; return 'Gute Nacht'; };

  const MILESTONES = [
    { n: 1,   emoji: '🌱', title: 'Der erste Samen', text: 'Dein Dankbarkeitsbaum ist gepflanzt. Alles Große beginnt klein.' },
    { n: 7,   emoji: '🌿', title: 'Eine ganze Woche', text: '7 Momente der Dankbarkeit. Deine ersten Blätter sprießen.' },
    { n: 21,  emoji: '🌸', title: 'Eine schöne Gewohnheit', text: '21 Einträge – dein Baum blüht zum ersten Mal auf.' },
    { n: 50,  emoji: '🍎', title: 'Erste Früchte', text: '50 dankbare Momente. Dein Baum trägt Früchte.' },
    { n: 100, emoji: '🌳', title: 'Ein kräftiger Baum', text: '100 Momente! Was für eine positive Welt du dir aufbaust.' },
    { n: 250, emoji: '🌲', title: 'Tief verwurzelt', text: '250 Einträge – deine Dankbarkeit steht fest wie ein alter Baum.' },
    { n: 365, emoji: '🎉', title: 'Ein ganzer Wald an Momenten', text: '365 mal Danke gesagt. Blick zurück auf all das Gute!' }
  ];

  // ---------- Ansichts-Navigation ----------
  function showView(name) {
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === name));
    if (name === 'tree') renderTree(true);
    if (name === 'overview') { renderStats(); renderHeat(); renderTimeline(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => showView(t.dataset.view)));

  // ---------- HEUTE ----------
  let activeCat = '';
  function renderToday() {
    const name = settings.name && settings.name.trim();
    $('#greeting-title').textContent = name ? `${greetingByHour()}, ${name}.` : `${greetingByHour()}.`;
    const total = entries.length;
    $('#greeting-sub').textContent = total === 0
      ? 'Beginne deine Sammlung schöner Momente.'
      : `Du hast schon ${total} ${total === 1 ? 'schönen Moment' : 'schöne Momente'} gesammelt.`;

    // Prompt: stabil pro Tag
    const dayIdx = Math.abs(hashStr(todayStr())) % PROMPTS.length;
    $('#prompt-text').textContent = PROMPTS[dayIdx];
    $('#today-label').textContent = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

    const todays = entries.filter(e => e.date === todayStr());
    const list = $('#today-list');
    list.innerHTML = '';
    $('#today-count').textContent = todays.length === 0
      ? 'Noch kein Eintrag heute – fang mit einer Kleinigkeit an.'
      : `${todays.length} ${todays.length === 1 ? 'Eintrag' : 'Einträge'} heute. Schön!`;
    todays.slice().reverse().forEach(e => list.appendChild(entryRow(e)));
  }

  function entryRow(e) {
    const li = document.createElement('li');
    li.className = 'entry';
    const dot = document.createElement('div'); dot.className = 'leaf-dot';
    const body = document.createElement('div'); body.className = 'body';
    const txt = document.createElement('div'); txt.className = 'txt'; txt.textContent = e.text;
    const meta = document.createElement('div'); meta.className = 'meta';
    meta.textContent = [e.category, fmtTime(e.createdAt)].filter(Boolean).join(' · ');
    body.append(txt, meta);
    const del = document.createElement('button'); del.className = 'del'; del.title = 'Löschen'; del.textContent = '×';
    del.addEventListener('click', () => removeEntry(e.id));
    li.append(dot, body, del);
    return li;
  }

  function addEntry() {
    const input = $('#entry-input');
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    const e = { id: uid(), date: todayStr(), text, category: activeCat, createdAt: new Date().toISOString() };
    entries.push(e);
    persistEntries();
    input.value = '';
    setActiveCat('');
    updateCharHint();

    const aff = $('#affirm');
    aff.textContent = AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)];
    aff.classList.add('show');
    renderToday();
    toast('Festgehalten 🌱');
    maybeMilestone();
  }

  function removeEntry(id) {
    entries = entries.filter(e => e.id !== id);
    persistEntries();
    renderToday();
    if ($('#view-tree').classList.contains('active')) renderTree(false);
    if ($('#view-overview').classList.contains('active')) { renderStats(); renderHeat(); renderTimeline(); }
  }

  function setActiveCat(cat) {
    activeCat = cat;
    $$('#chips .chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.cat === cat)));
  }
  $$('#chips .chip').forEach(c => c.addEventListener('click', () => setActiveCat(activeCat === c.dataset.cat ? '' : c.dataset.cat)));

  $('#add-btn').addEventListener('click', addEntry);
  $('#entry-input').addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') addEntry();
    setTimeout(updateCharHint, 0);
  });
  $('#entry-input').addEventListener('input', () => { updateCharHint(); $('#affirm').classList.remove('show'); });
  function updateCharHint() {
    const len = $('#entry-input').value.length;
    $('#char-hint').textContent = len === 0 ? 'Noch so viel Platz für Gutes …'
      : len < 40 ? 'Schön – erzähl ruhig mehr.' : `${600 - len} Zeichen frei`;
  }

  // ---------- BAUM ----------
  const GOLDEN = 137.508 * Math.PI / 180;
  function treeStage(n) {
    if (n === 0) return { key: 'seed', label: 'Setzling', trunk: 0.35, canopy: 0.0 };
    if (n < 7)   return { key: 'sprout', label: 'Sprössling', trunk: 0.5, canopy: 0.35 };
    if (n < 21)  return { key: 'young', label: 'Junger Baum', trunk: 0.7, canopy: 0.6 };
    if (n < 50)  return { key: 'leafy', label: 'Belaubter Baum', trunk: 0.85, canopy: 0.8 };
    if (n < 100) return { key: 'blossom', label: 'Blühender Baum', trunk: 0.95, canopy: 0.92 };
    if (n < 250) return { key: 'fruit', label: 'Fruchtender Baum', trunk: 1.0, canopy: 1.0 };
    return { key: 'ancient', label: 'Prächtiger Baum', trunk: 1.0, canopy: 1.0 };
  }

  function renderTree(animateLast) {
    const n = entries.length;
    const st = treeStage(n);
    $('#tree-stage').textContent = st.label;

    const W = 400, H = 360;
    const groundY = 322;
    const baseX = W / 2;
    const trunkH = 70 + st.trunk * 120;         // Stammhöhe
    const trunkTopY = groundY - trunkH;
    const trunkW = 10 + st.trunk * 20;

    // Krone: Mittelpunkt oberhalb des Stamms
    const canopyCx = baseX;
    const canopyCy = trunkTopY - 20;
    const spread = 40 + st.canopy * 120;        // Radius der Blätterwolke

    const parts = [];
    parts.push(`<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Dein Dankbarkeitsbaum mit ${n} Blättern">`);
    parts.push(`<defs>
      <linearGradient id="tg-trunk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a44"/><stop offset="1" stop-color="#7a4f30"/></linearGradient>
      <radialGradient id="tg-sun" cx="0.5" cy="0.3" r="0.7"><stop offset="0" stop-color="#fff6df" stop-opacity=".9"/><stop offset="1" stop-color="#fff6df" stop-opacity="0"/></radialGradient>
    </defs>`);
    parts.push(`<circle cx="${baseX}" cy="120" r="150" fill="url(#tg-sun)"/>`);

    // Boden
    parts.push(`<ellipse cx="${baseX}" cy="${groundY + 8}" rx="150" ry="26" fill="rgba(70,110,70,.25)"/>`);
    parts.push(`<path d="M40 ${groundY} Q${baseX} ${groundY - 16} 360 ${groundY} L360 ${H} L40 ${H} Z" fill="rgba(90,140,80,.35)"/>`);

    // Gruppe, die sanft schaukelt
    parts.push(`<g class="sway">`);

    // Stamm
    const tw = trunkW / 2;
    parts.push(`<path d="M${baseX - tw} ${groundY}
      C${baseX - tw + 2} ${trunkTopY + 40}, ${baseX - tw - 3} ${trunkTopY + 20}, ${baseX - tw * 0.5} ${trunkTopY}
      L${baseX + tw * 0.5} ${trunkTopY}
      C${baseX + tw + 3} ${trunkTopY + 20}, ${baseX + tw - 2} ${trunkTopY + 40}, ${baseX + tw} ${groundY} Z"
      fill="url(#tg-trunk)"/>`);

    // Ein paar Äste, je nach Wachstum
    if (st.canopy > 0.3) {
      parts.push(`<path d="M${baseX} ${trunkTopY + 30} C${baseX - 30} ${trunkTopY + 20}, ${baseX - 55} ${trunkTopY - 2}, ${baseX - 70} ${trunkTopY - 20}" stroke="#7a4f30" stroke-width="${4 + st.trunk * 5}" fill="none" stroke-linecap="round"/>`);
      parts.push(`<path d="M${baseX} ${trunkTopY + 40} C${baseX + 28} ${trunkTopY + 26}, ${baseX + 52} ${trunkTopY + 4}, ${baseX + 68} ${trunkTopY - 16}" stroke="#7a4f30" stroke-width="${4 + st.trunk * 5}" fill="none" stroke-linecap="round"/>`);
    }

    // Krone: eine weiche Grundwolke, wenn schon Blätter da sind
    if (n > 0) {
      parts.push(`<g opacity="0.9">`);
      const blobs = [[0, 0, 1], [-0.6, 0.2, 0.7], [0.6, 0.2, 0.7], [-0.35, -0.35, 0.6], [0.35, -0.35, 0.6], [0, -0.5, 0.55]];
      blobs.forEach(([dx, dy, s]) => {
        parts.push(`<circle cx="${(canopyCx + dx * spread).toFixed(1)}" cy="${(canopyCy + dy * spread).toFixed(1)}" r="${(spread * 0.55 * s).toFixed(1)}" fill="#5ca35a" opacity="0.35"/>`);
      });
      parts.push(`</g>`);
    }

    // Blätter: Phyllotaxis-Spirale – wächst natürlich nach außen
    const maxR = spread * 1.05;
    const c = maxR / Math.sqrt(Math.max(n, 1));
    const leafColors = ['#63ac5c', '#4f9a52', '#7bbf6f', '#57a459', '#6fb566'];
    for (let i = 0; i < n; i++) {
      const e = entries[i];
      const angle = i * GOLDEN;
      const r = Math.min(c * Math.sqrt(i), maxR);
      const lx = canopyCx + Math.cos(angle) * r;
      const ly = canopyCy + Math.sin(angle) * r * 0.82;
      let fill = leafColors[i % leafColors.length];
      let rad = 7.5;
      // Meilenstein-Blätter: Blüten & Früchte
      const num = i + 1;
      if (num % 50 === 0) { fill = '#f4b942'; rad = 8.5; }         // Frucht
      else if (num % 7 === 0) { fill = '#ef8fb0'; rad = 8; }        // Blüte
      const isLast = i === n - 1;
      const cls = 'leaf' + (animateLast && isLast ? ' leaf-new' : '');
      const safe = escapeAttr(e.text);
      parts.push(`<circle class="${cls}" data-idx="${i}" data-text="${safe}" data-date="${e.date}" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="${rad}" fill="${fill}" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>`);
    }

    // Setzling-Zustand: kleiner Trieb + Hinweis
    if (n === 0) {
      parts.push(`<path d="M${baseX} ${groundY} C${baseX} ${groundY - 18}, ${baseX - 2} ${groundY - 30}, ${baseX} ${groundY - 40}" stroke="#5ca35a" stroke-width="4" fill="none" stroke-linecap="round"/>`);
      parts.push(`<ellipse cx="${baseX - 8}" cy="${groundY - 34}" rx="9" ry="5" fill="#63ac5c" transform="rotate(-30 ${baseX - 8} ${groundY - 34})"/>`);
      parts.push(`<ellipse cx="${baseX + 8}" cy="${groundY - 30}" rx="9" ry="5" fill="#63ac5c" transform="rotate(30 ${baseX + 8} ${groundY - 30})"/>`);
    }

    parts.push(`</g></svg>`);
    $('#tree-svg').innerHTML = parts.join('');

    // Blätter anklickbar machen
    $$('#tree-svg .leaf').forEach(el => {
      el.addEventListener('click', (ev) => showLeaf(ev, el));
    });

    // Überschrift & Gefühl
    $('#tree-headline').textContent =
      n === 0 ? 'Dein Baum wartet auf den ersten Moment.' :
      n < 21 ? 'Dein Baum fängt an zu wachsen.' :
      n < 100 ? 'Dein Baum wird von Tag zu Tag voller.' :
      'Was für ein prächtiger Baum voller Dankbarkeit.';
    $('#tree-caption').textContent =
      n === 0 ? 'Halte deinen ersten dankbaren Moment fest – und sieh zu, wie er wächst.'
      : `${n} ${n === 1 ? 'Blatt' : 'Blätter'} · rosa Blüten für jede Woche, goldene Früchte für je 50 Momente.`;

    // Dankbarkeitsgefühl-Anzeige
    const feel = Math.min(100, Math.round(Math.sqrt(n) / Math.sqrt(365) * 100));
    requestAnimationFrame(() => { $('#feel-fill').style.width = feel + '%'; });
    $('#feel-label').textContent = n === 0 ? 'wächst …' : `${feel}%`;
  }

  let popTimer = null;
  function showLeaf(ev, el) {
    const pop = $('#leaf-pop');
    const wrap = $('#tree-wrap');
    const wrapRect = wrap.getBoundingClientRect();
    const dotRect = el.getBoundingClientRect();
    pop.innerHTML = `<div>${escapeHtml(el.dataset.text)}</div><div class="d">${fmtShort(el.dataset.date)}</div>`;
    pop.classList.add('show');
    // Position relativ zum Container
    let left = dotRect.left - wrapRect.left + dotRect.width / 2 - 110;
    left = Math.max(8, Math.min(left, wrapRect.width - 228));
    let top = dotRect.top - wrapRect.top - 12;
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.style.transform = 'translateY(-100%)';
    clearTimeout(popTimer);
    popTimer = setTimeout(() => pop.classList.remove('show'), 3200);
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.leaf') && !e.target.closest('#leaf-pop')) $('#leaf-pop').classList.remove('show');
  });

  // ---------- RÜCKBLICK ----------
  function uniqueDates() { return Array.from(new Set(entries.map(e => e.date))); }

  function currentStreak() {
    const set = new Set(entries.map(e => e.date));
    if (set.size === 0) return 0;
    let streak = 0;
    const d = new Date();
    // Falls heute noch nichts: ab gestern zählen
    if (!set.has(todayStr())) d.setDate(d.getDate() - 1);
    for (;;) {
      const s = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      if (set.has(s)) { streak++; d.setDate(d.getDate() - 1); } else break;
    }
    return streak;
  }

  function longestStreak() {
    const dates = uniqueDates().sort();
    if (!dates.length) return 0;
    let best = 1, cur = 1;
    for (let i = 1; i < dates.length; i++) {
      const prev = dateFromStr(dates[i - 1]);
      const now = dateFromStr(dates[i]);
      const diff = Math.round((now - prev) / 86400000);
      if (diff === 1) cur++; else cur = 1;
      if (cur > best) best = cur;
    }
    return best;
  }

  function renderStats() {
    const total = entries.length;
    const days = uniqueDates().length;
    const week = entries.filter(e => withinDays(e.date, 7)).length;
    const stats = [
      { n: total, l: 'Momente gesammelt' },
      { n: days, l: 'Tage voller Dankbarkeit' },
      { n: currentStreak(), l: 'Tage-Serie aktuell 🔥' },
      { n: longestStreak(), l: 'längste Serie' },
      { n: week, l: 'in den letzten 7 Tagen' },
      { n: total >= 1 ? Math.max(1, Math.round(total / Math.max(days, 1) * 10) / 10) : 0, l: 'Ø pro dankbarem Tag' }
    ];
    $('#stats').innerHTML = stats.map(s => `<div class="stat"><div class="n">${s.n}</div><div class="l">${s.l}</div></div>`).join('');
  }

  function withinDays(dateStr, days) {
    const diff = Math.round((dateFromStr(todayStr()) - dateFromStr(dateStr)) / 86400000);
    return diff >= 0 && diff < days;
  }

  function renderHeat() {
    const counts = {};
    entries.forEach(e => counts[e.date] = (counts[e.date] || 0) + 1);
    const cells = [];
    const WEEKS = 26; // ~ ein halbes Jahr
    const end = new Date();
    // auf letzten Sonntag der aktuellen Woche schauen ist unnötig – wir gehen einfach Tage zurück
    const start = new Date(); start.setDate(start.getDate() - (WEEKS * 7 - 1));
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const s = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const c = counts[s] || 0;
      const lvl = c === 0 ? '' : c === 1 ? 'l1' : c === 2 ? 'l2' : c <= 4 ? 'l3' : 'l4';
      const future = d > end;
      cells.push(`<div class="cell ${lvl}" title="${future ? '' : fmtShort(s) + ' · ' + c + ' Einträge'}" style="${future ? 'visibility:hidden' : ''}"></div>`);
    }
    $('#heat').innerHTML = cells.join('');
  }

  let searchTerm = '';
  $('#search').addEventListener('input', (e) => { searchTerm = e.target.value.trim().toLowerCase(); renderTimeline(); });

  function renderTimeline() {
    const tl = $('#timeline');
    let list = entries.slice();
    if (searchTerm) list = list.filter(e => e.text.toLowerCase().includes(searchTerm) || (e.category || '').toLowerCase().includes(searchTerm));
    if (!list.length) {
      tl.innerHTML = `<div class="empty"><div class="big">🍃</div>${searchTerm ? 'Nichts gefunden.' : 'Noch keine Einträge – dein Rückblick beginnt heute.'}</div>`;
      return;
    }
    // nach Datum gruppieren, neueste zuerst
    const byDate = {};
    list.forEach(e => (byDate[e.date] = byDate[e.date] || []).push(e));
    const dates = Object.keys(byDate).sort().reverse();
    tl.innerHTML = dates.map(d => {
      const items = byDate[d].slice().reverse().map(e => `
        <div class="mini">
          <div class="leaf-dot"></div>
          <div class="body"><div class="txt">${escapeHtml(e.text)}</div>
          <div class="meta">${[escapeHtml(e.category || ''), fmtTime(e.createdAt)].filter(Boolean).join(' · ')}</div></div>
        </div>`).join('');
      return `<div class="day-group"><div class="day-head">${fmtLong(d)}</div>${items}</div>`;
    }).join('');
  }

  // ---------- Meilensteine ----------
  function maybeMilestone() {
    const total = entries.length;
    const m = MILESTONES.find(x => x.n === total);
    if (m && !settings.seenMilestones.includes(m.n)) {
      settings.seenMilestones.push(m.n);
      persistSettings();
      showModal(m.emoji, m.title, m.text);
    }
  }
  function showModal(emoji, title, text) {
    $('#modal-emoji').textContent = emoji;
    $('#modal-title').textContent = title;
    $('#modal-text').textContent = text;
    $('#modal-back').classList.add('show');
  }
  $('#modal-close').addEventListener('click', () => $('#modal-back').classList.remove('show'));
  $('#modal-back').addEventListener('click', (e) => { if (e.target.id === 'modal-back') $('#modal-back').classList.remove('show'); });

  // ---------- Toast ----------
  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- Theme ----------
  function applyTheme() {
    const t = settings.theme;
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    $('#theme-toggle').textContent = effectiveDark() ? '☀️' : '🌙';
    $('#theme-select').value = t;
  }
  function effectiveDark() {
    if (settings.theme === 'dark') return true;
    if (settings.theme === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  $('#theme-toggle').addEventListener('click', () => {
    settings.theme = effectiveDark() ? 'light' : 'dark';
    persistSettings(); applyTheme();
  });
  $('#theme-select').addEventListener('change', (e) => { settings.theme = e.target.value; persistSettings(); applyTheme(); });

  // ---------- Einstellungen: Name ----------
  $('#name-input').addEventListener('input', (e) => { settings.name = e.target.value; persistSettings(); });
  $('#name-input').addEventListener('blur', renderToday);

  // ---------- Benachrichtigungen ----------
  function updateNotifNote() {
    const note = $('#notif-note');
    const supported = 'Notification' in window;
    const perm = supported ? Notification.permission : 'unsupported';
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    let html = '';
    if (!supported) {
      html = 'Dein Browser unterstützt keine Benachrichtigungen. Öffne die App in Safari oder Chrome.';
    } else if (perm === 'denied') {
      html = 'Benachrichtigungen sind blockiert. Erlaube sie in den Browser-/System­einstellungen für diese Seite.';
    } else {
      html = 'Tipp: Für zuverlässige Erinnerungen die App <b>installieren</b> – am Mac über „Zum Dock hinzufügen“, am iPhone über „Zum Home-Bildschirm“. '
           + 'Am iPhone funktionieren Erinnerungen nur, wenn die App zum Home-Bildschirm hinzugefügt wurde (ab iOS 16.4).';
      if (!standalone) html += '<br><span style="color:var(--muted)">Aktuell im Browser-Tab geöffnet.</span>';
    }
    note.innerHTML = html;
  }

  async function enableReminders() {
    if (!('Notification' in window)) { toast('Benachrichtigungen werden hier nicht unterstützt'); return false; }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Erinnerungen brauchen deine Erlaubnis'); $('#reminder-toggle').checked = false; settings.reminderEnabled = false; persistSettings(); updateNotifNote(); return false; }
    settings.reminderEnabled = true; persistSettings();
    // Periodischer Hintergrund-Sync (Chrome/Edge), falls verfügbar
    try {
      const reg = await navigator.serviceWorker.ready;
      if (reg && 'periodicSync' in reg) {
        const status = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => ({ state: 'denied' }));
        if (status.state === 'granted') await reg.periodicSync.register('daily-gratitude', { minInterval: 24 * 60 * 60 * 1000 }).catch(() => {});
      }
    } catch (_) {}
    updateNotifNote();
    toast('Erinnerung aktiviert 🔔');
    scheduleTick();
    return true;
  }

  $('#reminder-toggle').addEventListener('change', async (e) => {
    if (e.target.checked) { const ok = await enableReminders(); e.target.checked = ok; }
    else { settings.reminderEnabled = false; persistSettings(); toast('Erinnerung aus'); }
  });
  $('#reminder-time').addEventListener('change', (e) => { settings.reminderTime = e.target.value || '20:00'; persistSettings(); });

  $('#test-notif').addEventListener('click', async () => {
    if (!('Notification' in window)) { toast('Hier nicht unterstützt'); return; }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Bitte Benachrichtigungen erlauben'); updateNotifNote(); return; }
    fireNotification('Dankbarkeitstagebuch 🌳', 'So fühlt sich deine tägliche Erinnerung an. 💚');
    toast('Test gesendet');
  });

  async function fireNotification(title, body) {
    const opts = { body, icon: 'icons/icon-256.png', badge: 'icons/icon-256.png', tag: 'daily-gratitude', renotify: true, data: { url: './index.html' } };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, opts);
        return;
      }
    } catch (_) {}
    try { new Notification(title, opts); } catch (_) {}
  }

  // Prüft im laufenden Betrieb, ob die Erinnerungszeit erreicht ist.
  function scheduleTick() {
    if (scheduleTick._t) return; // nur einmal starten
    scheduleTick._t = setInterval(() => {
      if (!settings.reminderEnabled) return;
      const now = new Date();
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      const today = todayStr();
      if (hhmm === settings.reminderTime && settings.lastReminderDate !== today) {
        settings.lastReminderDate = today; persistSettings();
        const hasToday = entries.some(e => e.date === today);
        fireNotification('Dankbarkeitstagebuch 🌳',
          hasToday ? 'Magst du noch einen dankbaren Moment festhalten?' : 'Wofür bist du heute dankbar? 🌱');
      }
    }, 20000);
  }

  // ---------- Daten: Export / Import / Reset ----------
  $('#export-btn').addEventListener('click', () => {
    const data = { app: 'Dankbarkeitstagebuch', version: 1, exportedAt: new Date().toISOString(), settings, entries };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `dankbarkeitstagebuch-${todayStr()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Sicherung exportiert 💾');
  });
  $('#import-btn').addEventListener('click', () => $('#import-file').click());
  $('#import-file').addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data.entries)) throw new Error('Ungültige Datei');
        // Zusammenführen ohne Dubletten (nach id)
        const known = new Set(entries.map(x => x.id));
        let added = 0;
        data.entries.forEach(x => { if (x && x.id && !known.has(x.id)) { entries.push(x); known.add(x.id); added++; } });
        if (data.settings && typeof data.settings === 'object') {
          if (data.settings.name && !settings.name) settings.name = data.settings.name;
        }
        entries.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
        persistEntries(); persistSettings();
        renderAll();
        toast(`${added} Einträge geladen 🌿`);
      } catch (err) { toast('Datei konnte nicht gelesen werden'); }
      e.target.value = '';
    };
    reader.readAsText(file);
  });
  $('#reset-btn').addEventListener('click', () => {
    if (!confirm('Wirklich ALLE Einträge und Einstellungen löschen? Das lässt sich nicht rückgängig machen.')) return;
    entries = []; settings = Object.assign({}, DEFAULT_SETTINGS);
    persistEntries(); persistSettings();
    renderAll(); applyTheme();
    toast('Alles gelöscht');
  });

  // ---------- kleine Sicherheits-/Formathelfer ----------
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function escapeAttr(s) { return escapeHtml(s); }
  function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; } return h; }

  // ---------- Initialisierung ----------
  function renderAll() {
    $('#name-input').value = settings.name || '';
    $('#reminder-toggle').checked = !!settings.reminderEnabled;
    $('#reminder-time').value = settings.reminderTime || '20:00';
    renderToday();
    renderTree(false);
    renderStats(); renderHeat(); renderTimeline();
    updateNotifNote();
  }

  function init() {
    applyTheme();
    renderAll();
    updateCharHint();
    if (settings.reminderEnabled) scheduleTick();

    // Service Worker registrieren (nur in sicherem Kontext: https oder localhost)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('service-worker.js').catch(() => {});
    }
    // Beim Systemwechsel Theme-Icon aktualisieren
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (settings.theme === 'auto') applyTheme(); });
    }
    // Beim erneuten Öffnen (neuer Tag) alles auffrischen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) renderToday(); });
  }

  init();
})();

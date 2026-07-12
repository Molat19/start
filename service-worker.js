/* Dankbarkeitstagebuch – Service Worker
 * Ermöglicht Offline-Nutzung (App-Shell-Caching), Erinnerungs-Benachrichtigungen
 * und – falls später ein Server ergänzt wird – Web-Push.
 */
const CACHE = 'dankbarkeit-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-256.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Cache-first für App-Dateien, damit alles offline läuft.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        // Nur gleiche Herkunft in den Cache legen.
        try {
          const url = new URL(req.url);
          if (url.origin === self.location.origin && res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
        } catch (_) {}
        return res;
      }).catch(() => cached);
    })
  );
});

// Erinnerung, ausgelöst aus der laufenden App (postMessage) ...
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'show-reminder') {
    self.registration.showNotification(data.title || 'Dankbarkeitstagebuch', {
      body: data.body || 'Wofür bist du heute dankbar?',
      icon: './icons/icon-256.png',
      badge: './icons/icon-256.png',
      tag: 'daily-gratitude',
      renotify: true,
      data: { url: './index.html' }
    });
  }
});

// ... oder im Hintergrund über Periodic Background Sync (Chrome/Edge auf dem Mac).
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'daily-gratitude') {
    event.waitUntil(
      self.registration.showNotification('Dankbarkeitstagebuch 🌳', {
        body: 'Ein kurzer Moment: Wofür bist du heute dankbar?',
        icon: './icons/icon-256.png',
        badge: './icons/icon-256.png',
        tag: 'daily-gratitude',
        renotify: true,
        data: { url: './index.html' }
      })
    );
  }
});

// Web-Push (optional, falls ein Server ergänzt wird).
self.addEventListener('push', (event) => {
  let payload = { title: 'Dankbarkeitstagebuch 🌳', body: 'Wofür bist du heute dankbar?' };
  try { if (event.data) payload = Object.assign(payload, event.data.json()); } catch (_) {}
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './icons/icon-256.png',
      badge: './icons/icon-256.png',
      tag: 'daily-gratitude',
      renotify: true,
      data: { url: './index.html' }
    })
  );
});

// Klick auf die Benachrichtigung öffnet / fokussiert die App.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './index.html';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});

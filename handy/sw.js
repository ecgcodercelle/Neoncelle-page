// Hält die App-Oberfläche offline bereit. Bei Internet kommt immer der neueste Stand.
const CACHE = 'neon-handy-13';
const DATEIEN = ['./', 'handy.css', 'handy.js', 'wolke.js', 'live.js', 'ankuendigung.js', 'vers-teilen.js', 'weiterschicken.js', 'chat.js', 'manifest.webmanifest', 'icon-192.png',
  '../app/app.css', '../config.js', '../streams.js', '../kalender-abo.js', '../logo_ohne_text.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.js'
].map(d => new URL(d, location.href).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(namen => Promise.all(namen.filter(n => n.startsWith('neon-handy-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const adresse = e.request.url.split(/[?#]/)[0].replace(/\/handy\/index\.html$/, '/handy/');
  if (e.request.method !== 'GET' || !DATEIEN.includes(adresse)) return;
  e.respondWith(
    fetch(e.request).then(antwort => {
      if (antwort.ok) {
        const kopie = antwort.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put(adresse, kopie)));
      }
      return antwort;
    }).catch(() => caches.match(adresse).then(t => t || Response.error()))
  );
});

// ---------- Benachrichtigungen ----------
self.addEventListener('push', e => {
  let n = {};
  try { n = e.data.json(); } catch (f) { /* leere Nachricht */ }
  e.waitUntil(self.registration.showNotification(n.titel || 'Neon Celle', {
    body: n.text || '', tag: n.marke || 'neon', renotify: true, icon: 'icon-192.png', lang: 'de', data: ['start', 'chat'].includes(n.ziel) ? n.ziel : 'termine'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const reiter = e.notification.data || 'termine', ziel = new URL('./#' + reiter, location.href).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async fenster => {
    const app = fenster.find(f => f.url.startsWith(new URL('./', location.href).href));
    if (!app) return self.clients.openWindow(ziel);
    app.postMessage(reiter);
    return app.focus();
  }));
});

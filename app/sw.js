// Hält die App-Oberfläche offline bereit. Daten kommen immer frisch von Supabase.
const CACHE = 'neon-admin-3';
const DATEIEN = ['./', 'app.css', 'app.js', 'manifest.webmanifest', 'icon-192.png', '../config.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.116.0/dist/umd/supabase.js'
].map(d => new URL(d, location.href).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(namen => Promise.all(namen.filter(n => n.startsWith('neon-admin-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const adresse = e.request.url.split(/[?#]/)[0];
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

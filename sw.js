// Offline: app-bestanden en kaarttegels uit de cache als er geen internet is.
const C = 'reismap-mx-v6';
const SHELL = ['./', 'index.html', 'app.js', 'data.js', 'excel.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-180.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(x => new Request(x, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== 'tiles').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // API's (koers, weer, zoeken): altijd netwerk
  if (/open\.er-api|open-meteo|nominatim/.test(u.host)) return;
  // Kaarttegels: cache eerst, max ±2000 tegels
  if (u.host.endsWith('tile.openstreetmap.org')) {
    e.respondWith(caches.open('tiles').then(async c => {
      const hit = await c.match(e.request); if (hit) return hit;
      try { const r = await fetch(e.request); if (r.ok) { c.put(e.request, r.clone()); c.keys().then(k => k.length > 2000 && c.delete(k[0])); } return r; } catch { return new Response('', { status: 504 }); }
    }));
    return;
  }
  // App: netwerk eerst (altijd nieuwste versie), anders cache
  const fresh = u.origin === location.origin ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request);
  e.respondWith(fresh.then(r => { if (r.ok) caches.open(C).then(c => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

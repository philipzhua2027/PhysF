// PhysF service worker: cache everything for offline use.
const CACHE = 'physf-v9';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'exercises.js', 'programs.js', 'pictures.js', 'figure.js', 'human.js', 'human.bin',
  'thumbs.webp', 'covers.webp', 'onest-cyr.woff2', 'onest-lat.woff2', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png'];
// one missing file must not break install
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.url.includes('version.json')) return; // the version check must always be live
  // network first (so updates arrive; 'no-cache' = ask the server if the file changed), cache as fallback when offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

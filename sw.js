// Slovnik service worker
const CACHE_NAME = 'slovnik-v3';

const PRECACHE_URLS = [
  '.',
  'index.html',
  'style.css',
  'app.js',
  'data/words.json',
  'manifest.json',
  'icons/icon-192.svg',
  'icons/icon-512.svg',
  'offline.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      ))
      .then(() => self.clients.claim())
  );
});

function isPrecached(url) {
  const u = new URL(url);
  const scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin) return false;
  const rel = u.pathname.replace(scope.pathname, '').replace(/^\/+/, '');
  const normalized = rel === '' ? '.' : rel;
  return PRECACHE_URLS.includes(normalized);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;

  if (req.method !== 'GET') return;

  // Cache-first для того что в precache
  if (isPrecached(req.url)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        }).catch(() => caches.match('offline.html'));
      })
    );
    return;
  }

  // Network-first для остального, fallback на offline.html для навигаций
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => {
        return caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('offline.html');
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        });
      })
  );
});

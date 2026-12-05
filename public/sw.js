// Offline-first shell. Network answers within 2.5 s win (so fixes deploy instantly);
// otherwise the cached copy is served at once and refreshed in the background.
const CACHE_NAME = 'travel-os-shell-v5';
const APP_SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.mjs',
  '/lib/engine.mjs',
  '/data/krabi-2026.mjs',
  '/data/baku-2027.mjs',
  '/data/antalya-2027.mjs',
  '/manifest.webmanifest',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg'
];
const NETWORK_TIMEOUT_MS = 2500;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  const cacheKey = request.mode === 'navigate' ? '/index.html' : request;
  const network = fetch(request).then((res) => {
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(CACHE_NAME).then((c) => c.put(cacheKey, copy));
    }
    return res;
  });

  event.respondWith((async () => {
    const cached = await caches.match(cacheKey, { ignoreSearch: true });
    if (!cached) return network.catch(() => caches.match('/index.html'));
    const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
    try {
      return await Promise.race([network.catch(() => cached), timeout]);
    } catch {
      return cached;
    }
  })());
  event.waitUntil(network.catch(() => {}));
});

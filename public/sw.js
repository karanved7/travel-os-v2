const CACHE_NAME = 'travel-os-shell-v4';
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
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

  // Let API requests go straight to the network stack untouched
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Network-First with Cache Fallback so online updates apply immediately and offline island mode boots seamlessly
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});

// Offline-first shell, versioned. Every file of one release is cached together, so a weak
// signal can never mix new and old modules. A deploy changes VERSION (scripts/stamp-sw.mjs),
// the browser installs the new set in the background, and the page reloads once onto it.
const VERSION = "4f0aaf59d446";
const APP_SHELL = [
  "/",
  "/app.mjs",
  "/data/antalya-2027.mjs",
  "/data/baku-2027.mjs",
  "/data/drafts/aus-nz-2027.mjs",
  "/data/drafts/bucket-list.mjs",
  "/data/drafts/croatia-2027.mjs",
  "/data/drafts/index.mjs",
  "/data/drafts/philippines-2028.mjs",
  "/data/drafts/porto-azores-2027.mjs",
  "/data/drafts/spain-2027.mjs",
  "/data/krabi-2026.mjs",
  "/data/seeds.mjs",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
  "/lib/engine.mjs",
  "/manifest.webmanifest",
  "/styles.css"
];
const CACHE_NAME = `travel-os-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((c) => c.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('travel-os') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  const key = request.mode === 'navigate' ? '/' : url.pathname;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(request);
      if (res.ok && res.type === 'basic') cache.put(key, res.clone());
      return res;
    } catch {
      return (await cache.match('/')) || Response.error();
    }
  })());
});

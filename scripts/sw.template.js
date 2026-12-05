// Offline-first shell, versioned. Every file of one release is cached together, so a weak
// signal can never mix new and old modules. A deploy changes VERSION (scripts/stamp-sw.mjs),
// the browser installs the new set in the background, and the page reloads once onto it.
const VERSION = '__VERSION__';
const APP_SHELL = ['__SHELL__'];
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

// Map tiles and photos seen once stay on the phone (cache-first), so they show with no signal.
const RUNTIME = 'tos-runtime-v1';
const RUNTIME_HOSTS = /(^|\.)tile\.openstreetmap\.org$|^upload\.wikimedia\.org$/;
const RUNTIME_MAX = 800;
async function runtimeFetch(request) {
  const cache = await caches.open(RUNTIME);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const res = await fetch(request);
    if (res.ok || res.type === 'opaque') {
      await cache.put(request, res.clone());
      const keys = await cache.keys();
      if (keys.length > RUNTIME_MAX) await Promise.all(keys.slice(0, keys.length - RUNTIME_MAX).map((k) => cache.delete(k)));
    }
    return res;
  } catch {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (RUNTIME_HOSTS.test(url.hostname)) { event.respondWith(runtimeFetch(request)); return; }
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

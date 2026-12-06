/* Minimal offline cache. Hand-written on purpose: easy to read and change.
 *
 * Strategy
 *  - /models/*  : cache-first. Safe because the pipeline writes content-hashed file names
 *                 (e.g. thorax.high.3fa9c1d2.glb), so a changed model always has a new URL.
 *  - /data/*    : network-first, fall back to cache (so content fixes reach students quickly,
 *                 but the atlas still opens offline).
 *  - navigations: network-first, fall back to the cached app shell.
 *  - other same-origin GETs (hashed JS/CSS from Vite): cache-first (file names are hashed).
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = 'v1';
const CACHE = `atlas-${VERSION}`;
const ROOT = self.registration.scope;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('atlas-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })()
  );
});

async function put(request, response) {
  if (response && response.ok && response.status === 200) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => put(ROOT, res))
        .catch(async () => (await caches.match(ROOT)) || Response.error())
    );
    return;
  }

  if (url.pathname.includes('/data/')) {
    event.respondWith(
      fetch(req)
        .then((res) => put(req, res))
        .catch(async () => (await caches.match(req)) || Response.error())
    );
    return;
  }

  // models and hashed build assets: cache-first
  event.respondWith(
    (async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      return put(req, res);
    })()
  );
});

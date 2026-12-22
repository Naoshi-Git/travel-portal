const CACHE_NAME = 'travel-portal-core-v2';
const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|svg|ico)$/i;
const CORE_ASSETS = [
  './',
  './index.html',
  './3d.html',
  './manifest.webmanifest',
  './core/tokens.css',
  './core/app.css',
  './core/3d.css',
  './core/app.js',
  './core/map.js',
  './core/guide.js',
  './core/pwa.js',
  './core/3d.js',
  './trips/manifest.json',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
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
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(self.registration.scope)) return;

  // Images & icons: Stale-While-Revalidate so offline stays fast while replaced assets refresh
  if (IMAGE_EXT_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((resp) => {
              if (resp && resp.status === 200) cache.put(event.request, resp.clone());
              return resp;
            })
            .catch(() => cached || new Response('', { status: 504, statusText: 'Gateway Timeout' }));
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Normalize navigation cache key without query strings (?trip=, ?_cb=) to prevent cache bloat & stale ./
  const isNav = event.request.mode === 'navigate';
  const cacheKey = isNav ? new URL(url.pathname, url.origin).href : event.request;

  // App shell & JSON data: Network-First so updates apply immediately
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((resp) => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone));
        }
        return resp;
      })
      .catch(async () => {
        const cached = await caches.match(cacheKey, { ignoreSearch: isNav });
        return cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      })
  );
});

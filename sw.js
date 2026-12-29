const CORE_CACHE = 'travel-portal-core-v11';
const MEDIA_CACHE = 'travel-portal-media-v6';
const VALID_CACHES = new Set([CORE_CACHE, MEDIA_CACHE]);
const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|svg|ico)$/i;
const NETWORK_TIMEOUT_MS = 3000;

const CORE_ASSETS = [
  './',
  './index.html',
  './3d.html',
  './manifest.webmanifest',
  './core/tokens.css',
  './core/app.css',
  './core/3d.css',
  './core/utils.js',
  './core/app.js',
  './core/maps-config.js',
  './core/google-maps.js',
  './core/geo.js',
  './core/itinerary.js',
  './core/map.js',
  './core/map-google.js',
  './core/map-leaflet.js',
  './core/guide.js',
  './core/pwa.js',
  './core/3d.js',
  './core/film.js',
  './core/player.js',
  './core/sound.js',
  './core/fly-google.js',
  './trips/manifest.json',
  './trips/yamaguchi-2026/data.json',
  './trips/yamaguchi-2026/route.json',
  './trips/yamaguchi-2026/theme.css',
  './trips/akita-2026/data.json',
  './trips/akita-2026/route.json',
  './trips/akita-2026/theme.css',
  './trips/europe-2026/data.json',
  './trips/europe-2026/route.json',
  './trips/europe-2026/theme.css',
  './assets/vendor/leaflet/leaflet.min.css',
  './assets/vendor/leaflet/leaflet.min.js',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png'
];

function fetchWithTimeout(request, options = {}, timeoutMs = NETWORK_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE_CACHE).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !VALID_CACHES.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.searchParams.has('_ping')) return;
  if (url.pathname.endsWith('.mp3')) return; // 部分取得が必要なので、ブラウザに任せる

  // Images & icons: Stale-While-Revalidate inside dedicated MEDIA_CACHE (falling back to CORE_CACHE)
  if (IMAGE_EXT_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = (await cache.match(event.request)) || (await caches.match(event.request));
        const networkPromise = fetch(event.request)
          .then((resp) => {
            if (resp && resp.status === 200) cache.put(event.request, resp.clone());
            return resp;
          })
          .catch(() => cached || new Response('', { status: 504, statusText: 'Gateway Timeout' }));

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        return networkPromise;
      })
    );
    return;
  }

  // Normalize navigation cache key without query strings & handle missing trailing slash
  const isNav = event.request.mode === 'navigate';
  const scopeUrl = new URL(self.registration.scope);
  const normalizedPath = isNav && (url.pathname === scopeUrl.pathname.replace(/\/$/, '') || url.pathname === scopeUrl.pathname)
    ? scopeUrl.pathname
    : url.pathname;
  const cacheKey = isNav ? new URL(normalizedPath, url.origin).href : event.request;

  // App shell & JSON data: Network-First with timeout so Lie-Fi does not freeze startup
  event.respondWith(
    fetchWithTimeout(event.request, { cache: 'no-store' })
      .then((resp) => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CORE_CACHE).then((cache) => cache.put(cacheKey, clone));
        }
        return resp;
      })
      .catch(async () => {
        const cached = await caches.match(cacheKey, { ignoreSearch: isNav });
        if (cached) return cached;
        if (isNav) {
          const fallback = await caches.match('./index.html') || await caches.match('./');
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      })
  );
});

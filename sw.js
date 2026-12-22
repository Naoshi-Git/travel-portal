const CACHE_NAME = 'yamaguchi-trip-v10';
const STATIC_MEDIA_PREFIX = '/assets/';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/t3-tokens.css',
  './css/app.css',
  './js/data.js',
  './js/yamaguchi-svg.js',
  './js/pwa.js',
  './js/app.js',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/photos/tsunoshima-bridge.jpg',
  './assets/photos/tsunoshima-lighthouse.jpg',
  './assets/photos/motonosumi.jpg',
  './assets/photos/nagato-yumoto.jpg',
  './assets/photos/nagato-onsen-town.jpg',
  './assets/photos/kawarasoba.jpg',
  './assets/photos/akiyoshido.jpg',
  './assets/photos/akiyoshidai.jpg',
  './assets/photos/taineiji.jpg',
  './assets/photos/shoin-shrine.jpg',
  './assets/photos/kintaikyo.jpg'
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
  if (url.origin !== self.location.origin) return;

  // Static photos & icons: Cache-First for instant rendering & offline speed
  if (url.pathname.includes(STATIC_MEDIA_PREFIX)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((resp) => {
          if (resp && resp.status === 200) {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        });
      })
    );
    return;
  }

  // App shell (HTML / CSS / JS / manifest): Network-First (no-store) so latest patches always apply immediately
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((resp) => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});

const CACHE_NAME = 'yamaguchi-trip-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/t3-tokens.css',
  './css/app.css',
  './js/data.js',
  './js/pwa.js',
  './js/app.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon.svg',
  './assets/photos/tsunoshima-bridge.jpg',
  './assets/photos/tsunoshima-lighthouse.jpg',
  './assets/photos/motonosumi.jpg',
  './assets/photos/nagato-yumoto.jpg',
  './assets/photos/nagato-onsen-town.jpg',
  './assets/photos/kawarasoba.jpg',
  './assets/photos/akiyoshido.jpg',
  './assets/photos/akiyoshidai.jpg',
  './assets/photos/kintaikyo.jpg',
  './assets/photos/taineiji.jpg',
  './assets/photos/shoin-shrine.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

const CACHE_NAME = 'ex-libris-pwa-v3-online';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isLocalDev =
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh') ||
    url.pathname.includes('/src/') ||
    url.pathname.includes('?t=');

  // Nunca interceptar HMR, módulos do Vite nem ambiente localhost
  if (isLocalDev) return;

  // Modo 100% online: não usa fallback de cache local
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .catch(() => Response.error())
  );
});

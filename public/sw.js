const CACHE_NAME = 'atoz-tour-guide-shell-v1';

const PRECACHE_SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/apple-touch-icon.png',
  '/assets/atoz-tour-guide-logo.jpg',
];

const EXCLUDED_PREFIXES = [
  '/api/',
  '/uploads/',
  '/admin',
  '/dashboard',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
];

const STATIC_ASSET_PREFIXES = [
  '/assets/',
  '/icons/',
  '/hero-slides/',
  '/seed-images/',
];

function isExcludedPath(pathname) {
  if (pathname === '/api' || pathname === '/uploads') return true;
  return EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isSafeStaticAsset(pathname) {
  if (pathname === '/manifest.webmanifest') return true;
  return STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.allSettled(
        PRECACHE_SHELL_URLS.map(async (url) => {
          const response = await fetch(new Request(url, { cache: 'reload' }));
          if (response && response.ok && response.type === 'basic') {
            await cache.put(url, response);
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;
  if (isExcludedPath(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (url.pathname === '/' && !url.search && networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            const cache = await caches.open(CACHE_NAME);
            cache.put('/', networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cachedShell = await caches.match('/');
          if (cachedShell) return cachedShell;
          return new Response('Offline — please reconnect to browse A to Z Tour Guide.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })()
    );
    return;
  }

  if (!isSafeStaticAsset(url.pathname)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const networkResponse = await networkPromise;
      if (networkResponse) return networkResponse;
      return new Response('', { status: 504, statusText: 'Gateway Timeout' });
    })()
  );
});

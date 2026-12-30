/* CordaLeve Service Worker — build-versioned offline & update strategy */
const CACHE_VERSION = '__SW_CACHE_VERSION__';
const STATIC_CACHE = `cordaleve-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `cordaleve-runtime-${CACHE_VERSION}`;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/theme-init.js',
  '/pwa-init.js',
  '/icon.svg',
  '/icon-192.png',
  '/icon-192-maskable.png',
  '/icon-512.png',
  '/icon-512-maskable.png',
  '/apple-touch-icon.png',
];

const HASHED_ASSET_PREFIXES = ['/assets/', '/_astro/', '/_next/static/'];

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#000000" />
  <title>CordaLeve — Offline</title>
  <style>
    body {
      margin: 0;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: #000000;
      color: #f4f4ef;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    main {
      max-width: 360px;
      width: 100%;
      border: 1px solid #23262c;
      border-radius: 24px;
      background: #101214;
      padding: 28px;
      text-align: center;
    }
    h1 { margin: 0 0 10px; font-size: 20px; }
    p { margin: 0 0 20px; color: #949ba3; font-size: 14px; line-height: 1.5; }
    a {
      display: inline-block;
      padding: 12px 20px;
      border-radius: 14px;
      background: #ff5a2a;
      color: #100b08;
      font-weight: 700;
      font-size: 14px;
      text-decoration: none;
    }
  </style>
</head>
<body>
  <main>
    <h1>Sem conexão no momento</h1>
    <p>Não foi possível carregar esta página offline. Reconecte-se ou volte para a tela inicial do CordaLeve.</p>
    <a href="/">Tentar novamente</a>
  </main>
</body>
</html>`;

function isHashedAsset(pathname) {
  return HASHED_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isCacheableResponse(response) {
  return Boolean(response && response.ok && response.type === 'basic');
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  const networkResponse = await fetch(request);
  if (isCacheableResponse(networkResponse)) {
    const cache = await caches.open(RUNTIME_CACHE);
    cache.put(request, networkResponse.clone());
  }
  return networkResponse;
}

async function networkFirst(request) {
  const isNavigation =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  try {
    const networkResponse = await fetch(request);
    if (isCacheableResponse(networkResponse)) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached = await caches.match(request);
    if (cached) {
      return cached;
    }

    if (isNavigation) {
      const appShell = (await caches.match('/index.html')) || (await caches.match('/'));
      if (appShell) {
        return appShell;
      }

      return new Response(OFFLINE_FALLBACK_HTML, {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    return Response.error();
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await cache.addAll(PRECACHE_URLS);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Only intercept same-origin requests and never cache the service worker itself
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') {
    return;
  }

  if (isHashedAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(networkFirst(request));
});

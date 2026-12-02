/**
 * MKS.Tech Service Worker v12 (Network-First Freshness + True Offline Support)
 * Guarantees online visits ALWAYS get fresh HTML/JS/CSS/JSON updates
 * immediately while keeping smooth offline support across any domain/subpath.
 */

const SHELL_CACHE = 'mks-shell-v14';
const ASSET_CACHE = 'mks-assets-v14';

const PRECACHE_REL = [
  '',
  'index.html',
  'offline.html',
  'manifest.webmanifest',
  'src/styles/main.css',
  'src/styles/tokens.css',
  'src/styles/glass.css',
  'src/styles/layout.css',
  'src/styles/pages.css',
  'src/styles/animations.css',
  'src/app.js',
  'src/config.js',
  'src/core/privacy.js',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/favicon-64.png',
  'data/portfolio.json'
];

function absFromSw(rel) {
  return new URL(rel, self.location.href).href;
}

self.addEventListener('install', (event) => {
  const urls = PRECACHE_REL.map(absFromSw);
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(urls).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

function isCacheFirstAsset(url) {
  return (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'cdnjs.cloudflare.com' ||
    /\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept Firebase / GitHub API / third-party embeds
  if (
    (url.hostname.includes('googleapis.com') && !url.hostname.startsWith('fonts.')) ||
    url.hostname.includes('firebase') ||
    (url.hostname.includes('gstatic.com') && !url.hostname.startsWith('fonts.')) ||
    url.hostname.includes('api.github.com') ||
    url.hostname.includes('api.imgbb.com')
  ) {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  if (!isSameOrigin && !isCacheFirstAsset(url)) return;

  // 1. Static Fonts, Icons & Images -> Stale-While-Revalidate
  if (isCacheFirstAsset(url)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const netPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) cache.put(request, res.clone());
            return res;
          })
          .catch(() => null);
        return cached || (await netPromise) || new Response('', { status: 504 });
      })
    );
    return;
  }

  // 2. HTML Navigation & App Modules/Data -> Strict Network-First bypassing HTTP disk cache (`no-store`)
  event.respondWith(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const networkRes = await fetch(request.url, {
          cache: 'no-store',
          credentials: 'same-origin',
          redirect: 'follow'
        });
        const cleanRes = networkRes.redirected
          ? new Response(networkRes.body, {
              status: networkRes.status,
              statusText: networkRes.statusText,
              headers: networkRes.headers
            })
          : networkRes;
        if (cleanRes && cleanRes.ok) {
          cache.put(request, cleanRes.clone());
        }
        return cleanRes;
      } catch {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return (
            (await cache.match(absFromSw('index.html'))) ||
            (await cache.match(absFromSw('offline.html'))) ||
            new Response('Offline', { status: 503 })
          );
        }
        return new Response('Offline', { status: 503 });
      }
    })()
  );
});

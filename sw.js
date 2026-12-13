// QRForge service worker — the whole app is a handful of files, so it is
// precached on install and served cache-first. Nothing here talks to a server.

const CACHE = 'qrforge-v7';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './qr-core.js',
  './card-core.js',
  './card.html',
  './card.css',
  './card.js',
  './qrcode-generator.js',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // The page, its scripts and its styles go to the network first, so a returning visitor
  // gets a new build on the first reload instead of whenever the cache name happens to be
  // bumped by hand. The cache answers only when the network does not.
  const fresh = req.mode === 'navigate' || /\.(?:html|js|css)$/.test(url.pathname);

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (fresh) {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        const hit = (await cache.match(req, { ignoreSearch: true })) ||
          (req.mode === 'navigate' ? await cache.match('./index.html', { ignoreSearch: true }) : null);
        if (hit) return hit;
        throw err;
      }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        cache.put(req, copy);
      }
      return res;
    }).catch(() => caches.match('./index.html'));
  })());
});

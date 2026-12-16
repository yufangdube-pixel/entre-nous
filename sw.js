// Entre nous — fonctionnement hors ligne.
// Change le numéro de CACHE à chaque mise à jour du code pour forcer le rafraîchissement.
const CACHE = 'entre-nous-v14';
const ASSETS = [
  './',
  './index.html',
  './css/themes.css',
  './css/styles.css',
  './js/theme.js',
  './js/gate.js',
  './js/app.js',
  './js/i18n.js',
  './js/store.js',
  './js/passkey.js',
  './js/crypto.js',
  './js/demo.js',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  './fonts/atkinson-hyperlegible-latin-700-normal.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réponse immédiate depuis le cache, mise à jour en arrière-plan.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // L'interrupteur de maintenance n'est jamais mis en cache : on demande toujours au site.
  if (url.pathname.endsWith('/maintenance.json')) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      return hit || (await net) || cache.match('./index.html');
    })
  );
});

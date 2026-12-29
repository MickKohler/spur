// Offline-Betrieb auf eigener Webadresse: sofort aus dem Zwischenspeicher, im Hintergrund erneuern.
const CACHE = 'spur-1';
const SHELL = [
  './',
  'app.css',
  'src/audio.js',
  'src/chat.js',
  'src/chatimport.js',
  'src/cluster.js',
  'src/dom.js',
  'src/earth.js',
  'src/geo.js',
  'src/globe.js',
  'src/home.js',
  'src/i18n.js',
  'src/light.js',
  'src/main.js',
  'src/match.js',
  'src/photos.js',
  'src/places.js',
  'src/postcard.js',
  'src/router.js',
  'src/sample.js',
  'src/state.js',
  'src/storage.js',
  'src/trip.js',
  'src/write.js',
  'lib/d3-array.min.js',
  'lib/d3-geo.min.js',
  'lib/exifr.umd.js',
  'lib/topojson-client.min.js',
  'world-lo.json',
  'world.json',
  'lights.json',
  'cities.csv',
  'fonts/big-latin-ext.woff2',
  'fonts/big-latin.woff2',
  'fonts/text-latin-ext.woff2',
  'fonts/text-latin.woff2',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const kept = await cache.match(request, { ignoreSearch: true });
      const fresh = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      });
      if (!kept) return fresh;
      e.waitUntil(fresh.catch(() => {}));
      return kept;
    }),
  );
});

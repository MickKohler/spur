// Offline use on your own web address. All files of one version are fetched together and used together:
// a new version installs in the background and takes over with the next visit.
// The block below is written by tools/stamp.mjs, a test makes sure it is current.
/* stamp */
const VERSION = 'd17193afa1';
const SHELL = [
  'index.html',
  'app.css',
  'manifest.webmanifest',
  'icon.svg',
  'src/about.js',
  'src/abouttext.js',
  'src/assemble.js',
  'src/audio.js',
  'src/chat.js',
  'src/cluster.js',
  'src/desktop.js',
  'src/dom.js',
  'src/drafts.js',
  'src/earth.js',
  'src/files.js',
  'src/film.js',
  'src/fx.js',
  'src/geo.js',
  'src/globe.js',
  'src/home.js',
  'src/i18n.js',
  'src/light.js',
  'src/link.js',
  'src/main.js',
  'src/mentions.js',
  'src/motion.js',
  'src/names.js',
  'src/now.js',
  'src/opening.js',
  'src/paint.js',
  'src/photos.js',
  'src/placefield.js',
  'src/places.js',
  'src/plan.js',
  'src/postcard.js',
  'src/qr.js',
  'src/read.js',
  'src/river.js',
  'src/router.js',
  'src/sample.js',
  'src/samplechat.js',
  'src/share.js',
  'src/squeeze.js',
  'src/state.js',
  'src/steps.js',
  'src/storage.js',
  'src/story.js',
  'src/thread.js',
  'src/towns.js',
  'src/trip.js',
  'src/tryout.js',
  'src/tryoutdata.js',
  'src/write.js',
  'lib/d3-array.min.js',
  'lib/d3-geo.min.js',
  'lib/exifr.umd.js',
  'lib/topojson-client.min.js',
  'fonts/display-latin-ext.woff2',
  'fonts/display-latin.woff2',
  'fonts/sans-latin-ext.woff2',
  'fonts/sans-latin.woff2',
  'world-lo.json',
  'world.json',
  'lights.json',
  'cities.csv',
  'sat/thumb.jpg',
];
/* end */
const CACHE = 'spur-' + VERSION;
const PICTURES = 'spur-pictures-2'; // example photos and satellite tiles, kept once they have been seen
const RECEIVED = 'spur-received'; // files another app handed over, until the page has picked them up

self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL.map((path) => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![CACHE, PICTURES, RECEIVED].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);

/** "Export chat" in WhatsApp on Android can hand its files straight to Spur. They stay on the phone. */
const receive = async (request) => {
  const form = await request.formData();
  const box = await caches.open(RECEIVED);
  const files = form.getAll('files').filter((f) => f instanceof File);
  if (!files.length && form.get('text')) files.push(new File([form.get('text')], 'chat.txt', { type: 'text/plain' }));
  await Promise.all(
    files.map((f, i) =>
      box.put(
        `received/${i}`,
        new Response(f, {
          headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) },
        }),
      ),
    ),
  );
  return Response.redirect('./?received', 303);
};

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (request.method === 'POST' && url.pathname.endsWith('/receive')) return e.respondWith(receive(request));
  if (request.method !== 'GET') return;
  const page = request.mode === 'navigate';
  e.respondWith(
    (async () => {
      const shell = await caches.open(CACHE);
      const kept = await shell.match(page ? 'index.html' : request, { ignoreSearch: true });
      if (kept) return kept;
      const seen = await caches.match(request);
      if (seen) return seen;
      const fresh = await fetch(request);
      if (fresh.ok && /\/(?:demo|sat)\//.test(url.pathname)) {
        const copy = fresh.clone();
        e.waitUntil(caches.open(PICTURES).then((c) => c.put(request, copy)));
      }
      return fresh;
    })(),
  );
});

// temporary: which way of drawing the photo bubbles is reliable in WebKit?
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { webkit, chromium } = createRequire(import.meta.url)('playwright');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', jpg: 'image/jpeg' };
const s = createServer(async (q, r) => {
  try {
    const f = new URL(q.url, 'http://x').pathname.replace(/^\/$/, '/index.html');
    r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }).end(await readFile('.' + decodeURIComponent(f)));
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((ok) => s.listen(0, ok));
const b = await (process.env.CHROME ? chromium : webkit).launch();
const judge = await (await b.newContext()).newPage();
const colour = async (page, [x, y]) => {
  const shot = (await page.screenshot()).toString('base64');
  return judge.evaluate(
    async ([shot, x, y]) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + shot;
      await image.decode();
      const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(image, 0, 0);
      const d = g.getImageData(x - 10, y - 10, 20, 20).data;
      return [0, 1, 2].map((k) => Math.round(d.filter((_, i) => i % 4 === k).reduce((a, v) => a + v, 0) / 400));
    },
    [shot, Math.round(x), Math.round(y)],
  );
};
const at = (p, home) =>
  p.evaluate(async (home) => {
    const g = await import('/src/globe.js');
    if (!home) return g.onScreen(g.scene.at.ll);
    const st = await import('/src/state.js');
    const m = st.trips()[0].ms.find((x) => x.photos.length);
    return g.onScreen([m.lon, m.lat]);
  }, home);
const one = async (v, [width, height], round) => {
  const c = await b.newContext({ viewport: { width, height }, locale: 'de-DE' });
  await c.addInitScript(() => localStorage.setItem('spur-seen', '1'));
  const p = await c.newPage();
  p.setDefaultTimeout(30000);
  const out = [];
  try {
    await p.goto(`http://localhost:${s.address().port}/?v=${v}`);
    await p.waitForSelector('.rail button');
    await p.waitForTimeout(3200);
    out.push('home ' + (await colour(p, await at(p, true))));
    await p.locator('.rail button').first().click();
    await p.waitForSelector('.trip .card.on');
    await p.waitForTimeout(3000);
    out.push('trip ' + (await colour(p, await at(p, false))));
    await p.evaluate(async () => (await import('/src/globe.js')).redraw());
    await p.waitForTimeout(400);
    out.push('again ' + (await colour(p, await at(p, false))));
  } catch (e) {
    out.push('ERR ' + e.message.split('\n')[0]);
  }
  // Is there a picture on the postcard and in the film?
  out.push(
    'card ' +
      (await p
        .evaluate(async () => {
          const { drawFront } = await import('/src/postcard.js');
          const { trips } = await import('/src/state.js');
          const { curveThrough } = await import('/src/globe.js');
          const trip = trips()[0];
          const c = await drawFront({ ...trip, curve: curveThrough(trip.ms) }, 0);
          const d = c.getContext('2d').getImageData(700, 200, 40, 40).data;
          return [0, 1, 2, 3].map((k) => Math.round(d.filter((_, i) => i % 4 === k).reduce((a, v) => a + v, 0) / 1600)).join('/');
        })
        .catch((e) => e.message)),
  );
  console.log('TRY', v, width, round, out.join(' | '));
  await c.close();
};
const jobs = [];
for (let round = 0; round < 14; round++) for (const v of 'f') for (const size of [[1440, 860], [390, 800]]) jobs.push([v, size, round]);
await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift()); ) await one(...j); }));
await b.close();
s.close();

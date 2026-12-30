// temporary: why is the large photo bubble white in WebKit?
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { webkit } = createRequire(import.meta.url)('playwright');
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
const b = await webkit.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 860 }, locale: 'de-DE' });
await c.addInitScript(() => localStorage.setItem('spur-seen', '1'));
const p = await c.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`http://localhost:${s.address().port}/`);
await p.waitForSelector('.rail button', { timeout: 20000 });
const judge = await (await b.newContext()).newPage();
const look = async (page, name, x, y) => {
  const shot = (await page.screenshot()).toString('base64');
  const mean = await judge.evaluate(
    async ([shot, x, y]) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + shot;
      await image.decode();
      const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const g = c.getContext('2d');
      g.drawImage(image, 0, 0);
      const d = g.getImageData(x - 12, y - 12, 24, 24).data;
      const n = [0, 1, 2].map((k) => Math.round(d.filter((_, i) => i % 4 === k).reduce((a, v) => a + v, 0) / 576));
      return n.join('/');
    },
    [shot, x, y],
  );
  console.log('DBG', name, mean);
};
await p.waitForTimeout(3500);
await look(p, 'home, large bubble (white would be 255)', 1148, 340);
await p.locator('.rail button').first().click();
await p.waitForTimeout(3500);
const at = await p.evaluate(async () => {
  const g = await import('/src/globe.js');
  return g.onScreen(g.scene.at.ll).map(Math.round);
});
await look(p, 'trip, large bubble', ...at);
await b.close();
s.close();

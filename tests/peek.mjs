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
for (let i = 0; i < 12; i++) {
  await p.waitForTimeout(350);
  console.log(
    'DBG live',
    i,
    await p.evaluate(async () => {
      const g = await import('/src/globe.js');
      const st = await import('/src/state.js');
      const trip = st.trips()[0];
      if (!trip) return 'no trips yet';
      const m = trip.ms[0];
      const xy = g.onScreen([m.lon, m.lat]);
      if (!xy) return 'hidden';
      const paint = await import('/src/paint.js');
      const kept = paint.preloadPhoto('demo/tokyo18.jpg');
      const inside = kept ? [...kept.getContext('2d').getImageData(80, 80, 1, 1).data].join('/') : 'none';
      const cv = document.getElementById('globe');
      const k = cv.width / innerWidth;
      const at = (dx, dy) => [...cv.getContext('2d').getImageData((xy[0] + dx) * k, (xy[1] + dy) * k, 1, 1).data].join('/');
      return `store ${inside} at ${xy.map(Math.round)} ${at(0, 0)} ${at(-15, 5)} ${at(12, -9)}`;
    }),
  );
}
console.log(
  'DBG lab',
  await p.evaluate(async () => {
    const image = new Image();
    image.src = 'demo/tokyo18.jpg';
    await new Promise((ok) => (image.onload = ok));
    const make = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      const k = Math.max(160 / image.width, 160 / image.height);
      c.getContext('2d').drawImage(image, (160 - image.width * k) / 2, (160 - image.height * k) / 2, image.width * k, image.height * k);
      return c;
    };
    const small = make();
    const mean = (cv, x, y) => {
      const d = cv.getContext('2d').getImageData(x - 8, y - 8, 16, 16).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) n += (d[i] + d[i + 1] + d[i + 2]) / 3;
      return Math.round(n / 256);
    };
    const out = [`store ${mean(small, 80, 80)}`];
    for (const r of [14, 19, 24, 28, 30, 36, 42]) {
      const row = [];
      for (const mode of ['app', 'noshadow', 'noclip', 'direct', 'shadow-reset']) {
        const cv = document.createElement('canvas');
        cv.width = 1440;
        cv.height = 860;
        const cx = cv.getContext('2d');
        const [x, y] = [700.4, 300.7];
        const circle = (q) => (cx.beginPath(), cx.arc(x, y, q, 0, 7));
        cx.save();
        if (mode !== 'noshadow') {
          cx.shadowColor = 'rgba(12,16,70,.35)';
          cx.shadowBlur = r * 0.7;
          cx.shadowOffsetY = r * 0.18;
        }
        circle(r);
        cx.fillStyle = '#fff';
        cx.fill();
        cx.restore();
        if (mode === 'shadow-reset') {
          cx.shadowColor = 'transparent';
          cx.shadowBlur = 0;
          cx.shadowOffsetY = 0;
        }
        const inner = r - Math.max(2, r * 0.09);
        circle(inner);
        cx.save();
        if (mode !== 'noclip') cx.clip();
        cx.drawImage(mode === 'direct' ? image : small, x - inner, y - inner, inner * 2, inner * 2);
        cx.restore();
        row.push(`${mode} ${mean(cv, 700, 300)}`);
      }
      out.push(`r${r}: ${row.join(', ')}`);
    }
    return out.join(' | ');
  }),
);
await b.close();
s.close();

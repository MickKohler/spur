// Temporary: pictures from WebKit and Firefox, printed into the log.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import playwright from 'playwright';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.csv': 'text/csv', '.webmanifest': 'application/json' };
const server = createServer(async (q, r) => { try { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }).end(await readFile(join(process.cwd(), p))); } catch { r.writeHead(404).end(); } });
await new Promise((ok) => server.listen(0, ok));
const url = `http://localhost:${server.address().port}/`;
const print = (name, data) => { const s = data.toString('base64'); for (let i = 0, k = 0; i < s.length; i += 6000, k++) console.log(`PICTURE ${name} ${String(k).padStart(3, '0')} ${s.slice(i, i + 6000)}`); };
for (const kind of ['webkit', 'firefox']) {
  const b = await playwright[kind].launch();
  for (const [size, viewport] of [['D', { width: 1440, height: 860 }], ['P', { width: 390, height: 844 }]]) {
    const c = await b.newContext({ viewport, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
    await c.addInitScript(() => localStorage.setItem('spur-seen', '1'));
    const p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERR', kind, e.message));
    const shot = async (n) => print(`${kind}-${n}${size}`, await p.screenshot({ type: 'jpeg', quality: 62 }));
    await p.goto(url); await p.waitForSelector('.rail button'); await p.waitForTimeout(3500); await shot('home');
    await p.locator('.rail button').nth(1).click(); await p.waitForTimeout(3500); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(3000); await shot('trip');
    await p.click('#t-send'); await p.waitForTimeout(3500); await shot('send'); await p.keyboard.press('Escape');
    await p.evaluate(() => document.querySelector('#menu summary').click()); await p.waitForTimeout(400); await p.click('[data-item=about]'); await p.waitForTimeout(2500); await shot('about');
    await c.close();
  }
  await b.close();
}
server.close();

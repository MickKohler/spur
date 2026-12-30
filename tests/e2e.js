// Clicks through the whole app: node tests/e2e.js [folder-for-screenshots]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = (name) => join(root, 'tests/fixtures', name);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
};
const server = createServer(async (req, res) => {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/$/, '/index.html');
    const blob = path.startsWith('/_blob/'); // uploaded photos on claude.ai
    const body = await readFile(blob ? fixture('0.jpg') : join(root, path));
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, ok));
const url = `http://localhost:${server.address().port}/`;
const shots = process.argv[2];

const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
});
const phone = { width: 390, height: 800 };
const desk = { width: 1440, height: 860 };

/** A stand-in for the claude.ai database, to check private mode. */
const fakeClaude = () => {
  const store = (window.STORE = {});
  const listeners = [];
  const snap = (c) => ({
    docs: Object.keys(store)
      .filter((k) => k.startsWith(c + '/') && !k.slice(c.length + 1).includes('/'))
      .map((k) => ({ id: k.split('/').pop(), exists: true, data: () => store[k] })),
  });
  const fire = () => listeners.forEach(([c, f]) => f(snap(c)));
  const collection = (c) => ({
    doc: (id) => ({
      set: async (d) => ((store[`${c}/${id}`] = JSON.parse(JSON.stringify(d))), fire()),
      delete: async () => (delete store[`${c}/${id}`], fire()),
      get: async () => ({ data: () => store[`${c}/${id}`] }),
    }),
    onSnapshot: (f) => (listeners.push([c, f]), setTimeout(() => f(snap(c)), 30)),
  });
  let n = 0;
  const spaces = {
    db: { collection },
    user: { id: async () => 'u_1', isOwner: async () => true },
    assets: { upload: async () => ({ id: 'a' + ++n }), delete: async () => {} },
  };
  window.claude = { use: async (name) => spaces[name] ?? null };
};

// Small steps the tests share
const place = (page) => page.locator('.card.on h2').innerText();
const arrive = (page, name) => page.waitForFunction((n) => document.querySelector('.card.on h2')?.innerText === n, name);
const action = async (page, name) => {
  await page.click('.card.on summary');
  await page.click(`.card.on [data-a=${name}]`);
};
const add = async (page, what) => {
  await page.click('#plus');
  await page.click(what);
};

const tests = {
  async 'View an example trip, switch views, postcard'(page, shot) {
    await page.locator('.rail button').first().click();
    await page.waitForTimeout(2200);
    assert.equal(await place(page), 'Tokio');
    await shot('reise');
    await page.keyboard.press('ArrowRight');
    await arrive(page, 'Shizuoka');
    await page.click('#v-sat');
    await page.waitForTimeout(2500);
    await shot('satellit');
    await action(page, 'card');
    await page.waitForFunction(() => document.querySelector('#zoom img')?.naturalWidth === 1080);
    await page.waitForTimeout(200);
    await shot('postkarte');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('body.trip').count(), 1, 'Escape closes only the postcard');
    await page.click('#lang');
    assert.equal(await place(page), 'Shizuoka');
    assert.match(await page.locator('.head').innerText(), /Japan, first attempt[\s\S]*April 2026/);
    // scrolling alone moves the camera and the clock
    await page.evaluate(() => (document.querySelector('#panel').scrollTop = 1e6));
    await arrive(page, 'Hiroshima');
    await page.waitForFunction(() => document.querySelector('#time').textContent === '08:15');
  },

  async 'The camera goes where the trip is'(page) {
    const away = () =>
      page.evaluate(async () => {
        const { cam, scene } = await import('/src/globe.js');
        return Math.abs(cam.lon - scene.at.ll[0]) + Math.abs(cam.lat - scene.at.ll[1]);
      });
    for (const i of [1, 2, 0]) {
      await page.locator('.rail button').nth(i).click();
      await page.waitForTimeout(2300);
      assert.ok((await away()) < 0.5, `trip ${i} opens in view`);
      await page.keyboard.press('End');
      await page.waitForTimeout(2300);
      assert.ok((await away()) < 0.5, `trip ${i} ends in view`);
      await page.click('#home');
      await page.waitForSelector('body.home');
    }
  },

  async 'Write a moment, draft, recording, undo'(page, shot) {
    await add(page, '#new');
    await page.fill('#f-text', 'Der Bäcker <b>kennt</b> meinen Namen.');
    await page.waitForTimeout(450);
    await page.reload();
    await add(page, '#new');
    assert.match(await page.inputValue('#f-text'), /Bäcker/, 'the draft survives a reload');
    await page.click('#f-rec');
    await page.waitForTimeout(1200);
    await page.click('#f-rec');
    await page.waitForSelector('#f-vx');
    await page.locator('#f-place').pressSequentially('Karlsr', { delay: 15 });
    await page.waitForSelector('#f-sug button');
    await shot('schreiben');
    await page.keyboard.press('Enter');
    await page.fill('#f-t', '2025-07-01T21:00');
    await page.fill('#f-trip', 'Zuhause');
    await page.click('#f-save');
    await page.waitForSelector('body.trip');
    assert.equal(await place(page), 'Karlsruhe');
    assert.match(await page.locator('.card.on .say').innerText(), /<b>kennt<\/b>/);
    await page.click('.wave');
    await page.waitForTimeout(300);
    assert.match(await page.evaluate(() => document.querySelector('.wave .on').style.clipPath), /inset/);
    const saved = await page.evaluate(
      () =>
        new Promise(
          (ok) =>
            (indexedDB.open('spur', 1).onsuccess = (e) =>
              (e.target.result.transaction('moments').objectStore('moments').getAll().onsuccess = (x) => ok(x.target.result))),
        ),
    );
    assert.equal(saved[0].o, 2, 'daylight saving in Karlsruhe');
    await action(page, 'del');
    await page.waitForSelector('body.home');
    await page.click('#toast button');
    await page.waitForSelector('body.trip');
    await action(page, 'del');
    await page.waitForTimeout(7600);
    await page.reload();
    await page.waitForTimeout(500);
    assert.doesNotMatch(await page.locator('#panel').innerText(), /Zuhause/);
  },

  async 'Read photos and a chat, rename, reload'(page, shot) {
    const choose = async (selector, files) => {
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click(selector)]);
      await chooser.setFiles(files);
    };
    const photos = [0, 1, 2, 3, 4].map((i) => fixture(i + '.jpg'));
    await page.click('#plus');
    await choose('#bulk', photos);
    await page.waitForSelector('body.trip');
    assert.match(await page.locator('#toast').innerText(), /2 Momente angelegt.*1 Foto ohne Ort/);
    assert.match(await page.locator('h1').innerText(), /Paris und Sydney/);
    await page.click('#home');
    await page.click('#plus');
    await choose('#bulk', photos);
    await page.waitForFunction(() => /schon vorhanden/.test(document.querySelector('#toast').innerText));
    await page.click('#home');
    await add(page, '#wa');
    await shot('chat');
    await choose('#c-file', fixture('WhatsApp Chat mit Anna.zip'));
    await page.click('.who button:has-text("Ben")');
    await page.waitForSelector('.pick2');
    await shot('auswahl');
    const list = await page.locator('#panel').innerText();
    assert.match(list, /Paris, 1. Mai[\s\S]*Auckland, 9. Mai[\s\S]*Standort geteilt/);
    assert.doesNotMatch(list, /Seid ihr da|Büro/);
    await page.click('#c-ok');
    await page.waitForSelector('body.trip');
    assert.equal(await page.locator('.card').count(), 3, 'the shared location in Auckland is added');
    assert.match(await page.locator('.sent').first().innerText(), /Eiffelturm[\s\S]*an Anna/);
    assert.equal(await page.locator('.wave').count(), 1);
    await action(page, 'name');
    await page.fill('#n-name', 'Einmal um die Welt');
    await page.click('.rename .go');
    await page.waitForFunction(() => /Einmal um die Welt/.test(document.querySelector('h1')?.innerText));
    await page.reload();
    await page.locator('.rail button').first().click();
    await page.waitForFunction(() => document.querySelector('.shots img')?.naturalWidth > 0);
    assert.match(await page.locator('h1').innerText(), /Einmal um die Welt/);
  },

  async 'Private stays private'(page) {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), add(page, '#bulk')]);
    await chooser.setFiles([0, 1, 2, 3].map((i) => fixture(i + '.jpg')));
    await page.waitForSelector('body.trip');
    const paths = () =>
      page.evaluate(() =>
        Object.keys(STORE)
          .map((k) => k.replace(/\/m\w+$/, ''))
          .sort(),
      );
    assert.deepEqual(await paths(), ['data/users/u_1/lists/moments', 'data/users/u_1/lists/moments']);
    await action(page, 'see');
    await page.waitForFunction(() => /verbergen/.test(document.querySelector('.card.on [data-a=see]')?.textContent));
    assert.deepEqual(await paths(), ['data/users/u_1/lists/moments', 'moments']);
    await page.click('#home');
    await page.click('#asguest');
    await page.locator('.rail button').first().click();
    assert.equal(await page.locator('.card').count(), 1, 'guests only see the shared moment');
    assert.equal(await page.locator('[data-a=edit]').count(), 0);
    await page.click('#asguest');
    await action(page, 'see');
    await page.waitForFunction(() => /teilen/.test(document.querySelector('.card.on [data-a=see]')?.textContent));
    assert.deepEqual(await paths(), ['data/users/u_1/lists/moments', 'data/users/u_1/lists/moments']);
    await page.click('#asguest');
    assert.equal(await page.locator('h1').innerText(), 'Noch nichts geteilt');
  },

  async 'Many trips, many moments'(page, shot) {
    await page.evaluate(
      () =>
        new Promise((ok) => {
          indexedDB.open('spur', 1).onsuccess = (e) => {
            const tx = e.target.result.transaction('moments', 'readwrite');
            const store = tx.objectStore('moments');
            for (let r = 0; r < 25; r++)
              for (let i = 0; i < (r ? 4 : 60); i++) {
                const id = `x${r}-${i}`;
                const place = ['Llanfairpwllgwyngyll', 'Rom', 'Bad Neuenahr-Ahrweiler', 'Ulm'][i % 4];
                const day = String(1 + (i % 28)).padStart(2, '0');
                store.put(
                  {
                    id,
                    trip: r ? 'Reise Nummer ' + r : 'Interrail',
                    place,
                    lat: 36 + i * 0.3 + r * 0.2,
                    lon: -5 + i * 0.5 + r,
                    t: `${2000 + r}-05-${day}T12:10`,
                    o: 2,
                    text: 'Text ' + i,
                    photos: [],
                    chat: [],
                    shared: false,
                  },
                  id,
                );
              }
            tx.oncomplete = ok;
          };
        }),
    );
    await page.reload();
    await page.waitForTimeout(900);
    await shot('viele');
    const top = await page.evaluate(() => document.querySelector('h1').getBoundingClientRect().top);
    assert.ok(top >= 40, 'the heading stays visible');
    await page.evaluate(() => (document.querySelector('.rail').scrollLeft = 1e6));
    await page.locator('.rail button').last().click();
    await page.waitForTimeout(2200);
    await shot('dicht');
    const wide = await page.evaluate(() =>
      [...document.querySelectorAll('.card h2')].every((h) => h.scrollWidth <= h.clientWidth + 1),
    );
    assert.ok(wide, 'long place names fit the column');
  },
};

let failed = 0;
const jobs = Object.entries(tests).flatMap(([name, run]) => [desk, phone].map((viewport) => ({ name, run, viewport })));
await Promise.all(
  // GitHub's machines have no graphics card, so fewer browsers at once and more patience there.
  Array.from({ length: process.env.CI ? 2 : 4 }, async () => {
    for (let job; (job = jobs.shift());) {
      const { name, run, viewport } = job;
      const kind = viewport === desk ? 'desk' : 'phone';
      if (name.startsWith('Private') && kind === 'phone') continue; // The guest view only exists on large screens.
      const context = await browser.newContext({ viewport, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
      const page = await context.newPage();
      page.setDefaultTimeout(process.env.CI ? 45000 : 15000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('dialog', (d) => (errors.push('Dialog: ' + d.message()), d.dismiss()));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      const shot = (n) => shots && page.screenshot({ path: join(shots, `${kind}-${n}.png`) });
      try {
        if (name.startsWith('Private')) await page.addInitScript(fakeClaude);
        await page.goto(url);
        await page.waitForTimeout(700);
        await run(page, shot);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          false,
          'nothing sticks out sideways',
        );
        assert.deepEqual(errors, []);
        console.log(`ok    ${kind.padEnd(5)} ${name}`);
      } catch (e) {
        failed++;
        console.log(
          `FAIL  ${kind.padEnd(5)} ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`,
          errors,
        );
        await page.screenshot({ path: join(shots || '/tmp', `${kind}-error.png`) }).catch(() => {});
      }
      await context.close();
    }
  }),
);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);

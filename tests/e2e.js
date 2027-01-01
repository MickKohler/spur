// Clicks through the whole app, on a large screen and on a phone: node tests/e2e.js [folder-for-screenshots]
// BROWSER=firefox or BROWSER=webkit tries another browser, ONLY=text runs only the tests whose name contains it.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const kindOfBrowser = process.env.BROWSER || 'chromium';
const playwright = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = (name) => join(root, 'tests/fixtures', name);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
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

const media = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'];
// Without a graphics card, imitating one takes minutes. So the satellite view is only drawn on real machines.
const graphics = process.env.CI ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await playwright[kindOfBrowser].launch(kindOfBrowser === 'chromium' ? { args: [...graphics, ...media] } : {});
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
const text = (page, selector) => page.locator(selector).first().innerText();
const place = (page) => page.locator('.card.on h2').innerText();
const arrive = (page, name) => page.waitForFunction((n) => document.querySelector('.card.on h2')?.innerText === n, name);
const said = (page, pattern) =>
  page.waitForFunction((p) => new RegExp(p).test(document.querySelector('#toast.on')?.innerText), pattern);
/** Waits until something has stopped moving. On a slow computer the click would otherwise scroll it somewhere else. */
const atRest = async (page, selector) => {
  for (let i = 0, before = ''; i < 60; i++) {
    const now = JSON.stringify(await page.locator(selector).first().boundingBox());
    if (now === before) return;
    before = now;
    await page.waitForTimeout(120);
  }
};
/** Opens the menu of the card in front and chooses something. Stays with this card, should the test scroll while it clicks. */
const action = async (page, name) => {
  await atRest(page, '.card.on summary');
  const card = page.locator(`.card[data-m="${await page.getAttribute('.card.on', 'data-m')}"]`);
  await card.locator('summary').click();
  const menu = await card.locator('details div').boundingBox();
  assert.ok(menu.y > 0 && menu.y + menu.height <= page.viewportSize().height, 'the whole menu can be seen');
  await card.locator(`[data-a=${name}]`).click();
};
const wholeTrip = async (page, name) => {
  await page.evaluate(() => (document.querySelector('#panel').scrollTop = 0));
  await page.click('.head summary');
  await page.click(`[data-b=${name}]`);
};
const editTrip = async (page) => {
  await page.evaluate(() => (document.querySelector('#panel').scrollTop = 0));
  await page.click('#t-edit');
  await page.waitForSelector('body.plan .stop');
};
const menu = async (page, name) => {
  await page.click('#menu summary');
  await page.click(`[data-item=${name}]`);
};
const choose = async (page, selector, files) => {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click(selector)]);
  await chooser.setFiles(files);
};
const add = async (page, what, files) => {
  await page.click('#plus');
  if (files) await choose(page, what, files);
  else await page.click(what);
};
/** Waits for the result of reading, without watching all messages run by. */
const found = async (page) => {
  await page.waitForSelector('.leave, .result', { state: 'attached' });
  await page.keyboard.press('Shift');
  await page.waitForSelector('.result');
};
/** Once the globe is where it belongs, it touches none of the words at home. */
const clearOfWords = async (page) => {
  await page.waitForSelector('.hello h1');
  // Playwright does not wait for asynchronous conditions, so the module is loaded first.
  await page.evaluate(async () => (window.GLOBE = await import('/src/globe.js')) && null);
  await page.waitForFunction(() => ['x', 'y', 'r'].every((k) => Math.abs(GLOBE.stage[k] - GLOBE.goal[k]) < 1));
  const touched = await page.evaluate(() => {
    const { stage } = GLOBE;
    const range = document.createRange();
    return [...document.querySelectorAll('.hello :is(h1, .sub, .note)')].flatMap((e) => {
      range.selectNodeContents(e);
      const hits = [...range.getClientRects()].filter(({ left, right, top, bottom }) => {
        const x = Math.max(left - stage.x, stage.x - right, 0);
        const y = Math.max(top - stage.y, stage.y - bottom, 0);
        return Math.hypot(x, y) < stage.r;
      });
      return hits.length ? [e.textContent] : [];
    });
  });
  assert.deepEqual(touched, [], 'the globe touches these words');
};
const openTrip = async (page, i = 0) => {
  await page.locator('.rail button').nth(i).click();
  await page.waitForSelector('.trip .card.on');
};
const stored = (page) =>
  page.evaluate(
    () =>
      new Promise(
        (ok) =>
          (indexedDB.open('spur', 1).onsuccess = (e) =>
            (e.target.result.transaction('moments').objectStore('moments').getAll().onsuccess = (x) => ok(x.target.result))),
      ),
  );

/** Average colour around a point, taken from a picture of the page. What a canvas says about itself is not always what is seen. */
const colourAt = async (page, [x, y]) => {
  const picture = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ([source, x, y]) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + source;
      await image.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 20, height: 20 });
      const g = c.getContext('2d');
      const k = image.width / innerWidth;
      g.drawImage(image, (x - 10) * k, (y - 10) * k, 20 * k, 20 * k, 0, 0, 20, 20);
      const d = g.getImageData(0, 0, 20, 20).data;
      return [0, 1, 2].map((n) => Math.round(d.reduce((sum, v, i) => sum + (i % 4 === n ? v : 0), 0) / 400));
    },
    [picture, x, y],
  );
};

const tests = {
  async 'The opening shows what Spur does, once'(page, shot) {
    await page.waitForSelector('.river .keep');
    // On claude.ai the data arrives while it plays. The places still appear one by one.
    const places = await page.evaluate(async () => {
      const [{ connect }, { scene }] = await Promise.all([import('/src/storage.js'), import('/src/globe.js')]);
      await connect();
      return scene.shown;
    });
    assert.ok(places < 3, `${places} places are shown at once`);
    await page.waitForTimeout(3200);
    await shot('eroeffnung');
    assert.equal(await page.locator('body.opening').count(), 1);
    await page.click('.leave');
    await page.waitForSelector('body:not(.opening) #begin');
    await page.waitForTimeout(3200);
    assert.match(await text(page, 'h1'), /Reisetagebuch steht in deinen Chats/);
    await shot('start');
    await page.reload();
    await page.waitForTimeout(700);
    assert.equal(await page.locator('.river').count(), 0, 'not a second time');
    assert.ok(await page.locator('#begin').isVisible());
  },

  async 'The example chat turns into a trip'(page, shot) {
    await page.click('#example');
    await page.waitForSelector('.leave');
    await page.waitForTimeout(1500);
    await shot('lesen');
    await found(page);
    const list = await text(page, '#panel');
    assert.match(
      list,
      /Eine Reise in\s38 Nachrichten[\s\S]*Tokio[\s\S]*Shizuoka[\s\S]*Ort erkannt an: „Sitze im Zug[\s\S]*Kyoto/,
    );
    assert.match(list, /Warum diese\? /);
    assert.doesNotMatch(list, /23 Euro|example\.com/);
    await page.waitForTimeout(1200);
    await shot('fund');
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    assert.equal(await page.locator('.card').count(), 5);
    await page.click('#home');
    await page.waitForSelector('body.home');
    assert.equal(await page.locator('#toast.on').count(), 0, 'a message leaves with its view');
    await page.click('#example');
    await found(page);
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    await page.click('#toast button');
    await page.waitForSelector('.ask');
    assert.match(await text(page, 'h1'), /Wem hast du von unterwegs geschrieben/);
    await shot('frage');
  },

  async 'Your own chat: three trips, corrected and kept'(page, shot) {
    await page.click('#begin');
    await choose(page, '#r-chat', fixture('WhatsApp Chat - Anna.zip'));
    await found(page);
    assert.match(await text(page, '.result h1'), /3 Reisen in\s2\.257 Nachrichten/);
    // Spur has guessed who you are by the name of the file. If it is wrong, one tap corrects it.
    assert.match(await text(page, '.result'), /was Mick K\. geschrieben hat/);
    await page.click('#r-who');
    await page.click('.who button:has-text("Anna")');
    await found(page);
    assert.match(await text(page, 'h1'), /Keine Reise gefunden/);
    await page.click('#r-who');
    await page.click('.who button:has-text("Mick")');
    await found(page);
    const names = () => page.locator('.name input').evaluateAll((list) => list.map((x) => x.value));
    assert.deepEqual(await names(), ['Portugal', 'Neapel und Matera', 'Bergen und Stavanger']);
    // leave one trip out, rename one, drop a moment, take another message
    await page.locator('[data-trip]').nth(1).click();
    assert.match(await text(page, '#r-keep'), /2 Reisen behalten/);
    await page.locator('.name input').first().fill('Bis ans Ende');
    await page.locator('.trial').first().locator('[data-off]').nth(1).click();
    const card = page.locator('.trial').nth(2).locator('.found').first();
    await card.scrollIntoViewIfNeeded();
    await card.locator('[data-more]').click();
    await card.locator('.picks button', { hasText: 'ohne Lampe' }).click();
    await card.locator('[data-more]').click();
    // a wrong place can be put right
    const wrong = page.locator('.trial').nth(2).locator('.found').last();
    await wrong.locator('.place').click();
    await wrong.locator('.where input').fill('Trollt');
    await wrong.locator('.where li button', { hasText: 'Trolltunga' }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('.found .place')].some((x) => x.textContent === 'Trolltunga'));
    await page.waitForTimeout(900);
    await shot('korrigiert');
    await page.click('#r-keep');
    await page.waitForSelector('body.home .rail');
    await said(page, 'Momente behalten');
    assert.equal(await page.locator('.rail button').count(), 2);
    const moments = await stored(page);
    assert.ok(moments.every((m) => m.trip !== 'Neapel und Matera'));
    assert.equal(moments.filter((m) => m.trip === 'Bis ans Ende').length, 4);
    assert.ok(moments.some((m) => m.place === 'Trolltunga' && m.z === 'Europe/Oslo'));
    const kept = JSON.stringify(moments);
    assert.doesNotMatch(kept, /Vorlesung|Milch|schlaf gut/, 'nothing else from the chat is stored');
    assert.match(kept, /Delfin gesehen\\nund der hat mich/);
    await page.reload();
    await openTrip(page, 1);
    assert.match(await text(page, 'h1'), /Bis ans Ende/);
    assert.match(await text(page, '.invite'), /Fotos dazu/);
    await shot('eigene');
    await page.click('#home');
    await page.waitForSelector('body.home');
    // The same chat once more brings the trip that was left out, and nothing twice.
    await page.click('#plus');
    await page.click('#a-chat');
    await choose(page, '#r-chat', fixture('WhatsApp Chat - Anna.zip'));
    await found(page);
    await page.click('#r-no');
    await page.waitForSelector('body.home');
  },

  async 'Photos and a chat complete each other'(page, shot) {
    const photos = [0, 1, 2, 3, 4].map((i) => fixture(i + '.jpg'));
    await add(page, '#a-photos', photos);
    await page.waitForSelector('.result');
    await said(page, '1 Foto ohne Datum');
    assert.equal(await page.locator('.name input').first().inputValue(), 'Paris und Sydney');
    await page.waitForTimeout(900);
    await shot('fotos');
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    await add(page, '#a-chat');
    await choose(page, '#r-chat', fixture('WhatsApp Chat mit Anna.zip'));
    await found(page);
    const list = await text(page, '#panel');
    assert.match(list, /Kommt zu deiner Reise dazu/);
    assert.match(list, /Paris[\s\S]*Eiffelturm[\s\S]*Mit Sprachnachricht[\s\S]*Auckland/);
    assert.doesNotMatch(list, /Seid ihr da|Büro/);
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    assert.equal(await page.locator('.card').count(), 3, 'the shared location in Auckland is added');
    assert.match(await page.locator('.sent').first().innerText(), /Eiffelturm[\s\S]*an Anna/);
    if (kindOfBrowser === 'chromium') assert.equal(await page.locator('.wave').count(), 1);
    // Reading the photos again adds nothing, a photo without a place finds one by its time.
    await page.click('#home');
    await add(page, '#a-photos', [fixture('3.jpg')]);
    await page.waitForSelector('.result');
    assert.match(await text(page, '.found'), /Sydney/);
    await page.click('#r-no');
    await wait(page, 'body.home');
    await openTrip(page);
    await editTrip(page);
    await page.fill('#p-name', 'Einmal um die Welt');
    await page.click('#p-save');
    await page.waitForFunction(() => /Einmal um die Welt/.test(document.querySelector('h1')?.innerText));
    await page.reload();
    await openTrip(page);
    await page.waitForFunction(() => document.querySelector('.pile img')?.naturalWidth > 0);
    assert.match(await text(page, 'h1'), /Einmal um die Welt/);
    await wholeTrip(page, 'all');
    await page.waitForSelector('body.home');
    await page.click('#toast button');
    await page.waitForSelector('body.trip');
  },

  async 'A chat and photos, dropped together'(page) {
    const drop = (lines) =>
      page.evaluate(async (lines) => {
        const data = new DataTransfer();
        data.items.add(new File([lines.join('\n')], 'WhatsApp Chat mit Anna.txt', { type: 'text/plain' }));
        const photo = await (await fetch('tests/fixtures/0.jpg')).blob();
        data.items.add(new File([photo], '0.jpg', { type: 'image/jpeg' }));
        dispatchEvent(new DragEvent('drop', { dataTransfer: data, cancelable: true }));
      }, lines);
    // Nothing to find in the chat: the photos are next right away.
    await drop(['20.06.26, 10:00 - Ben: Hast du Milch da?', '20.06.26, 10:01 - Anna: ja']);
    await page.waitForFunction(() => /Paris/.test(document.querySelector('.found')?.innerText));
    await page.click('#r-no');
    await wait(page, 'body.home');
    // First what the chat knows, then the photos.
    await drop([
      '20.06.26, 10:00 - Ben: Gelandet in Oslo',
      '20.06.26, 23:10 - Ben: Es ist elf und immer noch hell draußen, alle sitzen am Wasser und keiner geht heim',
      '20.06.26, 23:59 - Anna: ok',
    ]);
    await found(page);
    assert.match(await text(page, '.found'), /Oslo/);
    await page.click('#r-keep');
    await page.waitForFunction(() => /Paris/.test(document.querySelector('.found')?.innerText));
    await said(page, 'Momente? behalten');
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    await page.click('#home');
    await page.waitForFunction(() => document.querySelectorAll('.rail button').length === 2);
  },

  async 'Messages copied from WhatsApp Web are pasted'(page, shot) {
    const paste = (words) =>
      page.evaluate((words) => {
        const event = new Event('paste', { bubbles: true });
        event.clipboardData = { files: [], getData: () => words };
        document.body.dispatchEvent(event);
      }, words);
    const wide = page.viewportSize().width > 760;
    await add(page, '#a-chat');
    assert.equal(await page.locator('.tophone canvas').count(), wide ? 1 : 0, 'a laptop shows the way to the phone');
    assert.equal(await page.locator('[data-p=laptop]').count(), wide ? 1 : 0);
    await shot('laptop');
    // One sentence alone has neither name nor time.
    await paste('Alle sitzen am Wasser und keiner geht heim');
    await said(page, 'mehrere Nachrichten');
    await paste(
      [
        '[10:02, 20.6.2026] Ben: Gelandet in Oslo',
        '[23:10, 20.6.2026] Ben: Es ist elf und immer noch hell draußen, alle sitzen am Wasser und keiner geht heim',
        '[23:59, 20.6.2026] Anna: ok',
      ].join('\n'),
    );
    await page.click('.who button >> text=Ben');
    await found(page);
    assert.equal(await page.locator('.tophone').count(), 0);
    assert.match(await text(page, '.found'), /Oslo[\s\S]*23:10 Uhr[\s\S]*immer noch hell/);
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    // Where nobody says that they were there, Spur admits that it is guessing.
    await page.click('#home');
    await paste(
      [
        '[21:10, 9.9.2025] Ben: In Neapel fährt ein ganzes Sofa auf einem Roller vorbei, mit Oma drauf',
        '[21:12, 9.9.2025] Anna: ok',
      ].join('\n'),
    );
    await found(page);
    assert.match(await text(page, '.trial'), /Das ist geraten: Neapel/);
    await page.click('#r-no');
    // The stamp leads a phone straight to this page, without the opening.
    const scanned = await page.context().newPage();
    await scanned.goto(url + '#chat');
    await scanned.waitForSelector('.ask');
    assert.equal(new URL(scanned.url()).hash, '');
    // Firefox skips steps nobody has touched when going back, and would leave the page.
    if (kindOfBrowser === 'firefox') return;
    await scanned.goBack();
    await scanned.waitForSelector('body.home .rail');
  },

  async 'Photos nobody can place are asked about once'(page, shot) {
    await add(page, '#a-photos', [fixture('3.jpg')]);
    await page.waitForSelector('.question');
    await shot('wo');
    await page.fill('.question input', 'Lissab');
    await page.click('.question li button');
    await page.waitForSelector('.found');
    assert.match(await text(page, '.found'), /Lissabon/);
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    assert.equal(await place(page), 'Lissabon');
  },

  async 'Look at a trip, switch views and language'(page, shot) {
    await clearOfWords(page);
    await openTrip(page);
    await page.waitForTimeout(2200);
    assert.equal(await place(page), 'Tokio');
    await shot('reise');
    // In Safari the photo on the map was once a white disc.
    const spot = await page.evaluate(async () => {
      const { onScreen, scene } = await import('/src/globe.js');
      return onScreen(scene.at.ll);
    });
    const colour = await colourAt(page, spot);
    assert.ok(Math.min(...colour) < 200, `the photo on the map can be seen, not ${colour}`);
    await page.keyboard.press('ArrowRight');
    await arrive(page, 'Shizuoka');
    await page.click('#style');
    await page.waitForTimeout(2500);
    await shot('satellit');
    await menu(page, 'language');
    assert.equal(await place(page), 'Shizuoka');
    assert.match(await text(page, '.head'), /Japan, first attempt[\s\S]*April 2026/);
    // scrolling alone moves the camera and the clock
    await page.evaluate(() => [...document.querySelectorAll('.card')].at(-1).scrollIntoView({ block: 'center' }));
    await arrive(page, 'Hiroshima');
    await page.waitForFunction(() => document.querySelector('#time').textContent === '08:15');
    await page.click('#home');
    await page.waitForSelector('body.home .hello');
    await clearOfWords(page);
  },

  async 'The camera goes where the trip is'(page) {
    const away = () =>
      page.evaluate(async () => {
        const { cam, scene } = await import('/src/globe.js');
        return Math.abs(cam.lon - scene.at.ll[0]) + Math.abs(cam.lat - scene.at.ll[1]);
      });
    for (const i of [1, 2, 0]) {
      await openTrip(page, i);
      await page.waitForTimeout(2300);
      assert.ok((await away()) < 0.5, `trip ${i} opens in view`);
      await page.keyboard.press('End');
      await page.waitForTimeout(2300);
      assert.ok((await away()) < 0.5, `trip ${i} stays in view until the end`);
      await page.click('#home');
      await page.waitForSelector('body.home');
      await page.waitForTimeout(300);
    }
  },

  async 'The fast map is the same map'(page) {
    // Up close only the coast in view is drawn. Compared with the complete map, pixel by pixel.
    const worst = await page.evaluate(async () => {
      const { Painter } = await import('/src/paint.js');
      const world = await (await fetch('world.json')).json();
      const land = topojson.merge(world, world.objects.countries.geometries);
      const [W, H] = [500, 400];
      const sheet = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
      const painter = Painter(sheet());
      painter.size(W, H, 1);
      const off = [];
      for (const [lon, lat, k] of [
        [-150, 0, 2.5],
        [-19, 65, 3.1],
        [179, -17, 3.6],
        [16, 78, 5],
        [-178, 62, 2.5],
        [25, 35, 8],
        [0, -75, 3.1],
        [135, 35, 3.6],
        [15, 68, 14],
        [-60, -52, 5],
      ]) {
        painter.aim({ lon, lat, k }, { x: W / 2, y: H / 2, r: 220 });
        const [a, b] = [sheet(), sheet()].map((c) => c.getContext('2d', { willReadFrequently: true }));
        a.fill(painter.outlines().coast);
        const full = d3
          .geoOrthographic()
          .precision(0.2)
          .translate([W / 2, H / 2])
          .scale(k * 220)
          .rotate([-lon, -lat])
          .clipAngle(90);
        b.beginPath();
        d3.geoPath(full, b)(land);
        b.fill();
        const [x, y] = [a, b].map((g) => g.getImageData(0, 0, W, H).data);
        let wrong = 0;
        for (let i = 3; i < x.length; i += 4) if (x[i] > 127 !== y[i] > 127) wrong++;
        off.push(wrong / (W * H));
      }
      return Math.max(...off);
    });
    assert.ok(worst < 0.004, `${(worst * 100).toFixed(2)} % of the picture differ`);
  },

  async 'A trip travels in a link'(page, shot) {
    await openTrip(page);
    await page.click('#t-send');
    await page.waitForSelector('#send .rear canvas', { state: 'attached' });
    // First the picture, then the side with the stamp, and never one of them from behind.
    const visible = () =>
      page.evaluate(() =>
        ['.front', '.rear'].filter((x) => getComputedStyle(document.querySelector('#send ' + x)).visibility === 'visible'),
      );
    assert.deepEqual(await visible(), ['.front']);
    await page.fill('#s-from', 'Mick');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#send .rear')).visibility === 'visible');
    await page.waitForTimeout(900);
    assert.deepEqual(await visible(), ['.rear']);
    await shot('postkarte');
    assert.match(await text(page, '#s-why'), /5 Orte/);
    const link = await page.getAttribute('#s-link', 'data-link');
    assert.ok(link.length < 520, `${link.length} characters`);
    await page.click('#s-link');
    await said(page, 'Link kopiert');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('body.trip').count(), 1, 'Escape closes only the postcard');
    const other = await page.context().newPage();
    await other.goto(link);
    await other.waitForSelector('.trip .card.on');
    await other.waitForTimeout(1500);
    await shot('empfang', other);
    assert.match(await text(other, '.head'), /Eine Reise von Mick[\s\S]*Japan, erster Versuch/);
    assert.equal(await other.locator('.card').count(), 5);
    assert.equal(await other.locator('[data-a=edit]').count(), 0);
    assert.match(await text(other, '.card'), /40 Minuten den Ausgang/);
    assert.match(await text(other, '.invite'), /Und deine Reisen/);
    await other.click('.back');
    await other.waitForSelector('body.home #begin');
    assert.equal((await stored(other)).length, 0, 'a trip from a link is not stored by itself');
    await other.goto('about:blank');
    await other.goto(link);
    // It can be kept. Then it lies next to your own trips, but stays the one from Mick.
    await other.click('#t-keep');
    await said(other, 'auf deinem Globus');
    assert.equal(new URL(other.url()).hash, '');
    await other.reload();
    await other.waitForSelector('.rail');
    assert.match(await text(other, 'h1'), /steht in deinen Chats/, 'whoever only has trips from others is still new');
    assert.match(await text(other, '.rail button'), /Japan, erster Versuch\s*April 2026, von Mick/);
    await openTrip(other);
    await other.waitForSelector('.trip .card.on');
    assert.match(await text(other, '.head'), /Eine Reise von Mick/);
    assert.equal(await other.locator('[data-a=edit]').count(), 0);
    await wholeTrip(other, 'all');
    await other.waitForSelector('body.home');
    await other.click('#toast button');
    await other.waitForSelector('body.trip');
    await other.goto('about:blank');
    await other.goto(link);
    await other.click('#t-keep');
    await said(other, 'hast du schon');
    await other.goto('about:blank');
    await other.goto(link.slice(0, 90));
    await said(other, 'beschädigt');
    await other.close();
  },

  async 'A trip becomes a film'(page, shot) {
    await openTrip(page);
    await page.click('#t-send');
    await page.waitForSelector('#send .rear canvas', { state: 'attached' });
    if (!(await page.locator('#s-film').count())) return; // this browser cannot record
    await page.click('#s-film');
    await page.waitForTimeout(3500);
    await shot('film');
    await page.click('#s-back');
    await page.waitForSelector('#send .front canvas');
    // One stop is enough to see that a file comes out.
    const film = await page.evaluate(async () => {
      const { recordFilm } = await import('/src/film.js');
      const { trips } = await import('/src/state.js');
      const [trip] = trips();
      const blob = await recordFilm(document.createElement('canvas'), { ...trip, ms: trip.ms.slice(0, 1) });
      return [blob.size, blob.type];
    });
    assert.ok(film[0] > 40000, `${film[0]} bytes`);
    assert.match(film[1], /^video\/(mp4|webm)$/);
  },

  async 'The back button stays inside Spur'(page) {
    await openTrip(page);
    await page.click('.back');
    await page.waitForSelector('body.home');
    await page.click('#begin');
    await page.waitForSelector('.ask');
    await page.goBack();
    await page.waitForSelector('body.home');
    await page.goBack();
    await page.waitForSelector('body.trip');
    await page.goForward();
    await page.waitForSelector('body.home');
    // With a window open, going back only closes the window.
    await openTrip(page);
    await page.click('#t-send');
    await page.waitForSelector('#send[open]');
    await page.goBack();
    await page.waitForSelector('#send:not([open])', { state: 'attached' });
    assert.equal(await page.locator('body.trip').count(), 1);
  },

  async 'Write, record, edit, delete, undo'(page, shot) {
    await add(page, '#a-new');
    await page.click('#f-save');
    await said(page, 'Such einen Ort');
    await page.fill('#f-text', '<img src=x onerror=alert(1)> Der Bäcker kennt jetzt meinen Namen.');
    await page.locator('#f-place').pressSequentially('Karlsr', { delay: 15 });
    await page.waitForSelector('.where li button');
    await page.keyboard.press('Enter');
    await page.fill('#f-t', '2025-07-04T20:30');
    await page.fill('#f-trip', 'Zuhause');
    if (kindOfBrowser === 'chromium') {
      await page.click('#f-rec');
      await page.waitForTimeout(1600);
      await page.click('#f-rec');
      await page.waitForSelector('#f-vx');
    }
    await shot('schreiben');
    await page.click('#f-save');
    await page.waitForSelector('body.trip');
    assert.equal(await place(page), 'Karlsruhe');
    assert.match(await text(page, '.say'), /<img src=x/, 'text is shown as text');
    const [saved] = await stored(page);
    assert.deepEqual([saved.o, saved.z], [2, 'Europe/Berlin'], 'daylight saving in Karlsruhe');
    if (kindOfBrowser === 'chromium') {
      await page.click('.wave');
      await page.waitForTimeout(300);
      assert.match(await page.evaluate(() => document.querySelector('.wave .on').style.clipPath), /inset/);
    }
    await action(page, 'edit');
    await page.fill('#f-text', 'Der Bäcker weiß jetzt, was ich will.');
    await page.click('#f-save');
    await page.waitForFunction(() => /was ich will/.test(document.querySelector('.say')?.innerText));
    await action(page, 'del');
    await page.waitForSelector('body.home');
    await page.click('#toast button');
    await page.waitForSelector('body.trip');
    await action(page, 'del');
    await page.waitForTimeout(7600);
    await page.reload();
    await page.waitForTimeout(500);
    assert.equal((await stored(page)).length, 0);
  },

  async 'Create a whole trip by hand and edit all of it'(page, shot) {
    const stop = (i) => page.locator('.stop').nth(i);
    const fill = async (i, name, day) => {
      await stop(i).locator('.where input').fill('');
      await stop(i).locator('.where input').pressSequentially(name, { delay: 15 });
      await stop(i).locator('.where li button').first().waitFor();
      await page.keyboard.press('Enter');
      if (day) await stop(i).locator('[data-k=day]').fill(day);
    };
    const places = () => page.locator('.card h2').allInnerTexts();
    await page.click('#plan');
    await page.click('#p-save');
    await said(page, 'mindestens einen Ort');
    await fill(0, 'New York', '2025-08-03');
    await page.click('#p-add');
    assert.equal(await stop(1).locator('[data-k=day]').inputValue(), '2025-08-04', 'the next stop starts a day later');
    await fill(1, 'Boston', '2025-08-11');
    // Entered last, but in between by date.
    await page.click('#p-add');
    await fill(2, 'Philadelph', '2025-08-06');
    await stop(2).locator('textarea').fill('Käse auf allem.');
    await page.waitForTimeout(500);
    await page.reload();
    await page.click('#plan');
    assert.equal(await page.locator('.stop').count(), 3, 'an unfinished trip is still there');
    // Every knot sits beside its place, also after a text has grown, and none of them can be seen through.
    await stop(0).locator('textarea').fill('Eins\nZwei\nDrei\nVier');
    await stop(1).locator('textarea').click();
    await page.waitForTimeout(700);
    const knots = await page.evaluate(() => {
      const middle = (e) => ((r) => r.top + r.height / 2)(e.getBoundingClientRect());
      const circles = [...document.querySelectorAll('.thread circle')];
      return [...document.querySelectorAll('.stop')].map((s, i) => ({
        off: Math.abs(middle(s.querySelector('input')) - middle(circles[i])),
        fill: getComputedStyle(circles[i]).fill,
      }));
    });
    for (const { off, fill } of knots) assert.ok(off < 3 && /^rgb\(/.test(fill), JSON.stringify(knots));
    await choose(page, '.stop [data-do=photos]', fixture('0.jpg'));
    await page.waitForSelector('.stop .thumbs button');
    await shot('reise-anlegen');
    await page.click('#p-save');
    await page.waitForSelector('body.trip .card');
    assert.deepEqual(await places(), ['New York', 'Philadelphia', 'Boston']);
    assert.equal(await text(page, 'h1'), 'Von New York nach Boston');
    assert.equal(await page.locator('.pile img').count(), 1);
    assert.equal(await page.locator('.thread circle').count(), 3, 'one knot for every stop');
    assert.deepEqual(await page.locator('.leg').allInnerTexts(), ['130 km, 3 Tage später', '435 km, 5 Tage später']);
    assert.doesNotMatch((await page.locator('.when').allInnerTexts()).join(), /12:00/, 'nobody has said noon');
    assert.equal(await page.locator('.more-to-say').count(), 1, 'an empty stop asks for a few words');
    // The thread follows, and a knot leads to its stop.
    await page.locator('.thread circle').nth(1).click();
    await arrive(page, 'Philadelphia');
    await page.waitForFunction(() => document.querySelectorAll('.thread .been').length === 2);
    const before = await stored(page);
    assert.deepEqual([...new Set(before.map((m) => m.o))], [-4], 'summer time on the East Coast');

    await editTrip(page);
    await page.fill('#p-name', 'East Coast');
    await stop(1).locator('[data-do=remove]').click();
    await page.click('#p-add');
    await fill(2, 'Portland');
    await page.click('#p-save');
    await page.waitForSelector('body.trip .card');
    const [first, , last] = await places();
    assert.deepEqual([first, last], ['New York', 'Portland']);
    assert.equal(await text(page, 'h1'), 'East Coast');
    // What was removed comes back under the new name, with everything in it.
    await page.click('#toast button');
    await page.waitForFunction(() => document.querySelectorAll('.card').length === 4);
    const after = await stored(page);
    assert.deepEqual([...new Set(after.map((m) => m.trip))], ['East Coast']);
    assert.equal(after.filter((m) => before.some((b) => b.id === m.id)).length, 3, 'nothing is saved twice');
    assert.equal(after.find((m) => m.place === 'Philadelphia').text, 'Käse auf allem.');
    assert.equal(after.find((m) => m.place === 'New York').photos.length, 1);

    await page.click('#t-add');
    assert.equal(await page.locator('.stop').count(), 5, 'the end of a trip has a way to add a place');
    await page.click('#p-no');
    await page.waitForSelector('body.trip .card');
    assert.equal((await stored(page)).length, 4, 'cancelling changes nothing');
  },

  async 'The version for trying out is full, and leaves no trace'(page, shot) {
    const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    await page.goto(url + '?try');
    await page.waitForSelector('.rail button');
    const names = () => page.locator('.rail b').allInnerTexts();
    assert.equal((await names()).length, 7);
    assert.match(await text(page, 'h1'), /Heute vor einem Jahr in Neapel/);
    await shot('probieren');
    await page.locator('.rail button', { hasText: 'East Coast' }).click();
    await page.waitForSelector('.trip .card.on');
    await editTrip(page);
    await page.fill('#p-name', 'Ganz anders');
    await page.click('#p-save');
    await page.waitForFunction(() => document.querySelector('h1')?.innerText === 'Ganz anders');
    await page.click('#home');
    await page.waitForSelector('body.home');
    assert.match(page.url(), /\?try$/);
    assert.ok((await names()).includes('Ganz anders'));
    await page.locator('.rail button', { hasText: 'Island' }).click();
    await page.waitForSelector('.trip .card.on');
    assert.match(await text(page, '.from'), /Lea/);
    assert.equal(await page.locator('#t-edit').count(), 0, 'what somebody else wrote stays as it is');
    await page.goto(url + '?try');
    await page.waitForSelector('.rail button');
    assert.ok((await names()).includes('East Coast im Sommer'), 'everything is back');
    await page.click('#leave-try');
    await page.waitForSelector('.hello h1');
    assert.equal((await stored(page)).length, 0, 'the real Spur is untouched');
    const steps = (s) => s.replace(/"again"[^}]*/, '');
    assert.equal(steps(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()))), steps(before));
  },

  async 'Every photo of a place can be seen'(page, shot) {
    await openTrip(page);
    const pile = page.locator('.card').first().locator('.pile');
    assert.equal(await pile.locator('img').count(), 2, 'both photos lie on the pile');
    assert.match(await pile.innerText(), /2 Fotos/);
    await shot('stapel');
    await pile.click();
    const now = (text) => page.waitForFunction((x) => document.querySelector('#zoom output')?.textContent === x, text);
    const inView = (i) =>
      page.waitForFunction((i) => {
        const { left, right } = document.querySelectorAll('#zoom .row img')[i].getBoundingClientRect();
        return left >= 0 && right <= innerWidth;
      }, i);
    await now('1 / 2');
    await inView(0);
    await page.click('#z-on');
    await now('2 / 2');
    await inView(1);
    await shot('galerie');
    assert.equal(await page.getAttribute('#z-on', 'aria-disabled'), 'true');
    await page.keyboard.press('ArrowLeft');
    await now('1 / 2');
    await inView(0);
    // A device that falters halfway does not make the counter jump back.
    await page.click('#z-on');
    await page.evaluate(() => {
      const row = document.querySelector('#zoom .row');
      row.style.scrollSnapType = 'none';
      row.scrollTo({ left: row.clientWidth * 0.3, behavior: 'instant' });
    });
    await page.waitForTimeout(300);
    await now('2 / 2');
    await page.evaluate(() => (document.querySelector('#zoom .row').style.scrollSnapType = ''));
    await page.keyboard.press('ArrowLeft');
    await now('1 / 2');
    await inView(0);
    // By hand, as on a phone
    await page.evaluate(() => document.querySelector('#zoom .row').dispatchEvent(new Event('touchstart')));
    await page.evaluate(() => (document.querySelector('#zoom .row').scrollLeft = innerWidth));
    await now('2 / 2');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#zoom[open]').count(), 0);
    assert.equal(await place(page), 'Tokio', 'the arrow keys turned the photos, not the trip');
  },

  async 'The app installed from Claude wears the icon'(page) {
    const other = await page.context().newPage();
    await other.addInitScript(() => {
      window.ICONS = [];
      const dock = { setIcon: async (url) => (window.ICONS.push(url), { written: true }) };
      window.claude = {
        use: async (name) => (name === 'desktop' ? { os: { platform: async () => 'win32' }, app: { dock } } : null),
      };
    });
    await other.goto(url);
    await other.waitForFunction(() => window.ICONS.length === 1);
    const [icon, width] = await other.evaluate(async () => {
      const image = Object.assign(new Image(), { src: window.ICONS[0] });
      await image.decode();
      return [window.ICONS[0], image.width];
    });
    assert.ok(icon.startsWith('data:image/png') && icon.length < 250_000 && width === 512, `${icon.length} letters, ${width} px`);
    await other.close();
  },

  async 'Private stays private'(page) {
    await add(
      page,
      '#a-photos',
      [0, 1, 2, 3].map((i) => fixture(i + '.jpg')),
    );
    await page.waitForSelector('.result');
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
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
    await menu(page, 'guest');
    await openTrip(page);
    assert.equal(await page.locator('.card').count(), 1, 'guests only see the shared moment');
    assert.equal(await page.locator('[data-a=edit]').count(), 0);
    await menu(page, 'guest');
    await action(page, 'see');
    await page.waitForFunction(() => /teilen/.test(document.querySelector('.card.on [data-a=see]')?.textContent));
    assert.deepEqual(await paths(), ['data/users/u_1/lists/moments', 'data/users/u_1/lists/moments']);
    await menu(page, 'guest');
    await page.waitForSelector('body.home');
    assert.equal(await text(page, 'h1'), 'Noch nichts geteilt');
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
                    text: Array.from({ length: 12 }, (_, k) => (((i + 1) * (k + 3) * 7919) % 99991).toString(36)).join(' '),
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
    // Sixty stops are too much for a stamp, the link still works.
    await page.click('#t-send');
    await page.waitForSelector('#send .rear canvas', { state: 'attached' });
    assert.match(await text(page, '#s-why'), /zu lang/);
  },

  async 'Works offline, and takes a chat straight from another app'(page) {
    if (kindOfBrowser !== 'chromium') return;
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise((ok) => (navigator.serviceWorker.oncontrollerchange = ok));
    });
    // What Android does when somebody picks Spur in the share sheet
    await page.evaluate(() => {
      const form = Object.assign(document.createElement('form'), {
        method: 'post',
        action: 'receive',
        enctype: 'multipart/form-data',
      });
      const input = Object.assign(document.createElement('input'), { type: 'file', name: 'files' });
      const data = new DataTransfer();
      const lines = ['Gelandet in Oslo', 'Es ist elf und immer noch hell draußen, alle sitzen am Wasser und keiner geht heim'];
      data.items.add(
        new File(
          [lines.map((x, i) => `20.06.26, 1${i}:00 - Ben: ${x}`).join('\n') + '\n20.06.26, 23:59 - Anna: ok'],
          'WhatsApp Chat mit Anna.txt',
          { type: 'text/plain' },
        ),
      );
      input.files = data.files;
      form.append(input);
      document.body.append(form);
      form.submit();
    });
    await found(page);
    assert.match(await text(page, '#panel'), /Oslo[\s\S]*immer noch hell/);
    await page.click('#r-keep');
    await page.waitForSelector('.trip .card');
    await page.context().setOffline(true);
    await page.goto(url);
    await openTrip(page);
    assert.equal(await place(page), 'Oslo');
    await page.context().setOffline(false);
  },
};
const wait = (page, selector) => page.waitForSelector(selector);

let failed = 0;
const jobs = Object.entries(tests)
  .filter(([name]) => name.includes(process.env.ONLY || ''))
  .flatMap(([name, run]) => [desk, phone].map((viewport) => ({ name, run, viewport })));
await Promise.all(
  // GitHub's machines have no graphics card, so fewer browsers at once and more patience there.
  Array.from({ length: process.env.CI ? 2 : 4 }, async () => {
    for (let job; (job = jobs.shift());) {
      const { name, run, viewport } = job;
      const kind = viewport === desk ? 'desk' : 'phone';
      const context = await browser.newContext({ viewport, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
      const page = await context.newPage();
      page.setDefaultTimeout(process.env.CI ? 45000 : 15000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('dialog', (d) => (errors.push('Dialog: ' + d.message()), d.dismiss()));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      // The promise on the home page: nothing but the files of Spur itself is ever requested, and nothing is sent.
      page.on('request', (r) => {
        const own = r.url().startsWith(url) || /^(?:blob|data|about):/.test(r.url());
        if (!own || (r.method() !== 'GET' && !r.url().endsWith('/receive'))) errors.push(`${r.method()} ${r.url()}`);
      });
      const shot = (n, from = page) => shots && from.screenshot({ path: join(shots, `${kind}-${n}.png`) });
      const begin = Date.now();
      try {
        if (name.startsWith('Private')) await page.addInitScript(fakeClaude);
        if (!name.startsWith('The opening')) await context.addInitScript(() => localStorage.setItem('spur-seen', '1'));
        await page.goto(url);
        await page.waitForTimeout(700);
        await run(page, shot);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
          false,
          'nothing sticks out sideways',
        );
        assert.deepEqual(errors, []);
        console.log(`ok    ${kind.padEnd(5)} ${name} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
      } catch (e) {
        failed++;
        console.log(
          `FAIL  ${kind.padEnd(5)} ${name}\n      ${String(e.message).split('\n').slice(0, 14).join('\n      ')}`,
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

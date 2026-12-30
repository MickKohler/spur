// Home page: the globe, and a row of trips that turns it as you swipe.
import { $, $$, esc, focusTitle, panel, pickFiles, sheet, small, still, toast } from './dom.js';
import { S, canWrite, demoOn, setFlag, trips } from './state.js';
import { centre, layout, redraw, scene, setFollow, setTap } from './globe.js';
import { downloads, loadBackup, makeBackup, photoSrc } from './storage.js';
import { importPhotos } from './photos.js';
import { hush } from './audio.js';
import { morphFrom } from './motion.js';
import { date, t } from './i18n.js';
import { go } from './router.js';

export const saveFile = async (blob, filename) => {
  if (downloads) return downloads.save({ filename, data: blob });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};

export const bulkImport = async (files) => {
  const { trip, manual } = await importPhotos(files);
  if (manual) go.write({ files: manual });
  else if (trip) go.trip(trip);
  else go.home();
};

/** The three ways to add something, in one sheet. */
export const showAdd = () => {
  const option = (id, title, text) => `<button id="${id}"><b>${t(title)}</b><span>${t(text)}</span></button>`;
  const box = sheet(
    `<h2>${t('addTitle')}</h2>${option('new', 'newMoment', 'newMomentWhy')}${option('bulk', 'importPhotos', 'importPhotosWhy')}${option('wa', 'importChat', 'importChatWhy')}`,
  );
  const choose = (id, f) => {
    $(id).onclick = () => {
      box.close();
      f();
    };
  };
  choose('new', () => go.write({}));
  choose('bulk', () => pickFiles('files', bulkImport));
  choose('wa', () => go.chat());
};

const month = (trip) => date(trip.ms[0].t, { month: 'long', year: 'numeric' });
const cover = (trip) => trip.ms.find((m) => m.photos.length)?.photos[0];

export const showHome = () => {
  hush();
  const before = S.view;
  const keep = scene.trips[scene.active]?.name || scene.trip?.name;
  S.view = 'home';
  document.body.className = 'home';
  $('dial').hidden = true;
  $('plus').hidden = !canWrite();
  scene.clock = Date.now();
  scene.trip = scene.at = scene.pin = null;
  const list = (scene.trips = trips());
  const demo = demoOn();
  const write = canWrite();
  const title = list.length ? 'home' : S.guest ? 'homeGuestEmpty' : 'homeEmpty';
  const card = (trip, i) => {
    const photo = cover(trip);
    return `<li><button data-i="${i}" class="${photo ? '' : 'bare'}">${photo ? `<img src="${esc(photoSrc(photo))}" alt="" draggable="false">` : ''}
      <span><b>${esc(trip.name)}</b><small>${esc(month(trip))}</small></span></button></li>`;
  };
  panel(`<div class="hello"><h1>${t(title)}</h1>
      <p class="note">${S.guest ? t('guestNote') : demo ? t('demoNote') : ''}
        ${write ? `<button class="t" id="demo">${t(demo ? 'demoHide' : 'demoShow')}</button>` : ''}
        ${write && S.solo && S.local.length ? `<button class="t" id="backup">${t('backup')}</button>` : ''}
        ${write && S.solo ? `<button class="t" id="restore">${t('restore')}</button>` : ''}</p></div>
    ${list.length ? `<ul class="rail" tabindex="0" aria-label="${t('allTrips')}">${list.map(card).join('')}</ul>` : write ? `<button class="go first" id="start">${t('addTitle')}</button>` : ''}`);
  layout();

  const on = (id, f) => $(id) && ($(id).onclick = f);
  on('start', showAdd);
  on('demo', () => {
    S.showDemo = !demo;
    setFlag('spur-demo', !demo);
    showHome();
  });
  on('backup', async () => {
    await saveFile(await makeBackup(), `spur-${new Date().toLocaleDateString('sv')}.json`);
    toast(t('backupDone'));
  });
  on('restore', () =>
    pickFiles('backupfile', async ([file]) => {
      try {
        toast(t('restoreDone', await loadBackup(file)));
      } catch {
        toast(t('restoreBad'));
      }
    }),
  );
  const open = (i, moment = 0) => {
    const button = $$('[data-i]')[i];
    if (moment === 0 && button) morphFrom(button.querySelector('img'), 28);
    go.trip(list[i].name, moment);
  };
  $$('[data-i]').forEach((b) => (b.onclick = () => open(+b.dataset.i)));
  setTap((ll, hit) => {
    for (const [i, trip] of list.entries()) {
      const moment = hit(trip.ms);
      if (moment >= 0) return open(i, moment);
    }
  });
  if (before !== 'home') focusTitle();
  scene.active = -1;
  if (list.length)
    rail(
      list,
      Math.max(
        0,
        list.findIndex((x) => x.name === keep),
      ),
      before !== 'home',
    );
  else setFollow(() => ({ lon: 12, lat: 24, k: 1 }));
  redraw();
};

/** The card nearest the start of the row is in front, and the globe turns to its trip. */
const rail = (list, first, arriving) => {
  const row = $('panel').querySelector('.rail');
  const cards = [...row.children];
  const home = () => cards[0].offsetLeft;
  const view = (trip) => {
    const c = centre(trip.ms);
    return { lon: c[0], lat: Math.max(-35, Math.min(42, c[1] - (small() ? 4 : 8))), k: 1.04 };
  };
  const bring = (i, ms) => {
    // A last scroll or focus event can arrive after a trip was opened. The camera is no longer ours then.
    if (i === scene.active || S.view !== 'home') return;
    scene.active = i;
    cards.forEach((c, k) => c.classList.toggle('on', k === i));
    const to = view(list[i]);
    setFollow(() => to, ms);
  };
  const nearest = () => {
    // At the very end the last card cannot reach the start, so the whole way counts.
    const most = row.scrollWidth - row.clientWidth;
    const f = most > 4 ? row.scrollLeft / most : 0;
    const byStart = cards.reduce(
      (a, c, i) =>
        Math.abs(c.offsetLeft - home() - row.scrollLeft) < Math.abs(cards[a].offsetLeft - home() - row.scrollLeft) ? i : a,
      0,
    );
    return f > 0.98 ? cards.length - 1 : byStart;
  };
  row.onscroll = () => bring(nearest(), 1000);
  cards.forEach((c, i) => {
    c.onpointerenter = (e) => e.pointerType === 'mouse' && row.scrollWidth - row.clientWidth < 4 && bring(i, 1000);
    c.firstElementChild.onfocus = () => bring(i, 1000);
  });
  row.onwheel = (e) => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || row.scrollWidth <= row.clientWidth) return;
    e.preventDefault();
    row.scrollBy({ left: e.deltaY, behavior: 'instant' });
  };
  row.onkeydown = (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const i = Math.max(0, Math.min(cards.length - 1, scene.active + by));
    cards[i].firstElementChild.focus({ preventScroll: true });
    row.scrollTo({ left: cards[i].offsetLeft - home(), behavior: still ? 'instant' : 'smooth' });
  };
  if (first) row.scrollTo({ left: cards[first].offsetLeft - home(), behavior: 'instant' });
  bring(first, arriving ? 1500 : 1800);
};

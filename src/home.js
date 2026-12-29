// Startseite: alle Reisen.
import { $, $$, esc, focusTitle, panel, pickFiles, toast } from './dom.js';
import { S, canWrite, demoOn, point, setFlag, trips } from './state.js';
import { cam, centre, flyTo, hoverStop, layout, scene, setPrints, setTap } from './globe.js';
import { downloads, loadBackup, makeBackup, photoSrc } from './storage.js';
import { importPhotos } from './photos.js';
import { hush } from './audio.js';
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

const month = (trip) => date(trip.ms[0].t, { month: 'long', year: 'numeric' });

const showPrints = (list) => {
  const entries = [];
  for (const trip of list.slice(0, 8)) {
    const m = trip.ms.find((x) => x.photos.length);
    if (!m) continue;
    const el = document.createElement('button');
    const image = new Image();
    image.src = photoSrc(m.photos.at(-1));
    image.alt = '';
    el.append(image);
    el.setAttribute('aria-label', trip.name);
    el.onclick = () => go.trip(trip.name);
    entries.push({ el, ll: point(m) });
  }
  setPrints(entries);
};

export const showHome = () => {
  hush();
  const before = S.view;
  S.view = 'home';
  document.body.className = 'home';
  $('strip').hidden = true;
  scene.clock = Date.now();
  scene.trip = scene.at = scene.pin = null;
  const list = (scene.trips = trips());
  const demo = demoOn();
  const write = canWrite();
  const title = list.length ? 'home' : S.guest ? 'homeGuestEmpty' : 'homeEmpty';
  panel(`<h1>${t(title)}</h1>
    <ul class="trips" ${list.length > 7 ? 'tabindex="0"' : ''}>${list
      .map((trip, i) => `<li><button data-i="${i}"><b>${esc(trip.name)}</b><span>${esc(month(trip))}</span></button></li>`)
      .join('')}</ul>
    ${
      write
        ? `<div class="acts"><button class="go" id="new">${t('newMoment')}</button><button class="t" id="bulk">${t('importPhotos')}</button><button class="t" id="wa">${t('importChat')}</button></div>`
        : ''
    }
    <p class="note">${S.guest ? t('guestNote') : demo ? t('demoNote') : ''}
      ${write ? `<button class="t" id="demo">${t(demo ? 'demoHide' : 'demoShow')}</button>` : ''}
      ${write && S.solo && S.local.length ? `<button class="t" id="backup">${t('backup')}</button>` : ''}
      ${write && S.solo ? `<button class="t" id="restore">${t('restore')}</button>` : ''}</p>`);
  layout();

  $$('[data-i]').forEach((b) => {
    const trip = list[b.dataset.i];
    b.onclick = () => go.trip(trip.name);
    b.onpointerenter = (e) => {
      if (e.pointerType !== 'mouse') return;
      hoverStop();
      const c = centre(trip.ms);
      flyTo({ lon: c[0], lat: c[1], k: 1.12 }, 900);
    };
  });
  const on = (id, f) => $(id) && ($(id).onclick = f);
  on('new', () => go.write({}));
  on('bulk', () => pickFiles('files', bulkImport));
  on('wa', () => go.chat());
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
  setTap((ll, hit) => {
    for (const trip of list) {
      const i = hit(trip.ms);
      if (i >= 0) return go.trip(trip.name, i);
    }
  });
  showPrints(list);
  if (before !== 'home') focusTitle();
  if (before !== 'home' || cam.k > 2) {
    const c = list[0] ? centre(list[0].ms) : [12, 34];
    flyTo({ lon: c[0], lat: Math.max(-40, Math.min(45, c[1])), k: 1 });
  }
};

// Entry point: connects the views, the header, the way back and the storage.
import { QUERY, TRYOUT } from './tryout.js'; // first of all, see there
import { $, $$, esc, leaveToast, pickFiles, sheet, toast } from './dom.js';
import { S, canWrite, demoOn, keptMoments, setFlag, trips } from './state.js';
import { cam, layout, redraw, scene, setSatellite, startGlobe } from './globe.js';
import { connect, loadBackup, onChange, photoSrc } from './storage.js';
import { showHome } from './home.js';
import { current, openTrip, refreshTrip, resizeTrip, stopPlaying } from './trip.js';
import { addPhotos, draftSnapshot, leaveWrite, showWrite } from './write.js';
import { addPhotos as addToStop, leavePlan, showPlan } from './plan.js';
import { leaveRead, readFiles, showRead } from './read.js';
import { showAbout } from './about.js';
import { openLink } from './share.js';
import { playOpening, skipOpening } from './opening.js';
import { saveBackup } from './files.js';
import { arrive as countVisit } from './steps.js';
import { wearIcon } from './desktop.js';
import { lang, rememberLang, t } from './i18n.js';
import { go } from './router.js';

/* ---------- Views, and the way back ---------- */
const leave = () => {
  skipOpening();
  stopPlaying();
  leaveWrite();
  leavePlan();
  leaveRead();
};
const views = {
  home: () => showHome(),
  trip: (name, index) => openTrip(name, index),
  write: (options) => showWrite(options),
  plan: (options) => showPlan(options),
  read: (options) => showRead(options),
  about: () => showAbout(),
};
let returning = false;
let now = null; // what the address bar stands for at the moment
// The back button of a phone leads to the page before, not out of Spur.
const note = (view, name) => {
  const state = (now = { view, name });
  if (returning || !S.solo) return;
  const here = history.state;
  const same = here?.view === view && here?.name === name;
  try {
    if (same || !here) history.replaceState(state, '');
    else history.pushState(state, '', view === 'home' ? location.pathname + QUERY : undefined);
  } catch {}
};
for (const [view, show] of Object.entries(views))
  go[view] = (...args) => {
    leave();
    leaveToast();
    if (view !== 'trip') S.sent = null; // a trip from a link is only visiting
    show(...args);
    note(view, view === 'trip' ? args[0] : undefined);
  };
addEventListener('popstate', async ({ state }) => {
  // With a window open, going back closes the window and nothing else.
  const open = document.querySelector('dialog[open]');
  if (open) {
    open.close();
    if (S.solo) history.pushState(now, '');
    return;
  }
  if (S.solo && (await openLink(location.hash))) return;
  returning = true;
  const { view = 'home', name } = state || {};
  if (view === 'trip' && trips().some((x) => x.name === name)) go.trip(name);
  else if (view === 'read' || view === 'about') go[view]();
  else go.home();
  returning = false;
});

/* ---------- Header ---------- */
const labels = () => {
  document.documentElement.lang = lang;
  $$('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t)));
  $$('[data-l]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.l)));
  $('style').querySelector('span').textContent = t(S.satellite ? 'map' : 'satellite');
};
const menu = $('menu');
const items = {
  language: () => {
    const here = S.view === 'trip' ? current() : null;
    const demo = here && trips().find((x) => x.name === here.name)?.ms[0];
    rememberLang(lang === 'de' ? 'en' : 'de');
    labels();
    // Example trips have a different name in each language, but the same order.
    const name = demo?.demo ? trips().find((x) => x.ms.some((m) => m.id === demo.id))?.name : here?.name;
    if (name) go.trip(name, here.index);
    else if (S.view === 'about') go.about();
    else go.home();
  },
  about: () => go.about(),
  demo: () => {
    S.showDemo = !demoOn();
    setFlag('spur-demo', S.showDemo);
    go.home();
  },
  guest: () => {
    S.guest = !S.guest;
    const here = S.view === 'trip' ? current() : null;
    if (here && trips().some((x) => x.name === here.name)) go.trip(here.name);
    else go.home();
  },
  backup: saveBackup,
  restore: () =>
    pickFiles('backupfile', async ([file]) => {
      try {
        toast(t('restoreDone', await loadBackup(file)));
      } catch {
        toast(t('restoreBad'));
      }
    }),
};
menu.ontoggle = () => {
  if (!menu.open) return;
  const list = [
    ['language', t('language')],
    ['about', t('about')],
  ];
  if (canWrite() && !TRYOUT) list.push(['demo', t(demoOn() ? 'demoHide' : 'demoShow')]);
  if (!S.solo && S.owner) list.push(['guest', t(S.guest ? 'asOwner' : 'asGuest')]);
  if (S.solo && keptMoments().length) list.push(['backup', t('backup')]);
  if (S.solo) list.push(['restore', t('restore')]);
  const box = menu.querySelector('div');
  box.innerHTML = list.map(([id, text]) => `<button data-item="${id}">${esc(text)}</button>`).join('');
  box.querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      menu.open = false;
      items[b.dataset.item]();
    };
  });
};
// Close to the lower edge a menu opens upwards, otherwise its last entries could not be seen.
addEventListener('click', (e) => {
  const button = e.target.closest?.('details.more > summary');
  if (!button) return;
  const { top, bottom, left } = button.getBoundingClientRect();
  const dial = $('dial').getBoundingClientRect();
  const floor = dial.height && dial.left < left && dial.right > left ? dial.top : innerHeight;
  const needed = button.parentElement.querySelectorAll('div button').length * 46 + 26;
  button.parentElement.classList.toggle('up', floor - bottom < needed && top > floor - bottom);
});
addEventListener('pointerdown', (e) => $$('details.more[open]').forEach((d) => d.contains(e.target) || (d.open = false)));
addEventListener('keydown', (e) => {
  const open = e.key === 'Escape' && document.querySelector('details.more[open]');
  if (!open) return;
  open.open = false;
  open.querySelector('summary').focus();
});

/** The ways to add something, in one sheet. */
$('plus').onclick = () => {
  const option = (id, title, text) => `<button id="${id}"><b>${t(title)}</b><span>${t(text)}</span></button>`;
  const box = sheet(
    `<h2>${t('addTitle')}</h2>${option('a-chat', 'importChat', 'importChatWhy')}${option('a-photos', 'importPhotos', 'importPhotosWhy')}${option('a-trip', 'newTrip', 'newTripWhy')}${option('a-new', 'newMoment', 'newMomentWhy')}`,
  );
  const choose = (id, f) => {
    $(id).onclick = () => {
      box.close();
      f();
    };
  };
  choose('a-chat', () => go.read());
  choose('a-photos', () => pickFiles('files', (files) => go.read({ files })));
  choose('a-trip', () => go.plan());
  choose('a-new', () => go.write({}));
};
$('home').onclick = () => {
  if (S.view !== 'home') return go.home();
  // On the home page the name plays the opening once more.
  showOpening();
};
$('style').onclick = () => setSatellite(!S.satellite);

/* ---------- Dropping files ---------- */
let depth = 0;
const dragging = (on) => ($('drop').hidden = !on);
addEventListener('dragenter', (e) => {
  if (!canWrite() || ![...(e.dataTransfer?.types || [])].includes('Files')) return;
  depth++;
  dragging(true);
});
addEventListener('dragleave', () => {
  depth = Math.max(0, depth - 1);
  if (!depth) dragging(false);
});
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  depth = 0;
  dragging(false);
  const files = [...e.dataTransfer.files];
  if (!files.length || !canWrite()) return;
  const pictures = files.every((f) => f.type.startsWith('image/'));
  if (S.view === 'write' && pictures) return addPhotos(files);
  if (S.view === 'plan') return pictures && addToStop(files);
  go.read({ files });
});

/** Copied messages can be pasted anywhere, except where somebody is writing. */
addEventListener('paste', (e) => {
  const busy = e.target.closest?.('input, textarea') || document.querySelector('dialog[open]');
  if (!canWrite() || busy || !e.clipboardData) return;
  const files = [...e.clipboardData.files];
  const text = e.clipboardData.getData('text/plain');
  if (S.view === 'write') return files.length && addPhotos(files);
  if (S.view === 'plan') return files.length && addToStop(files);
  if (files.length) go.read({ files });
  else if (text.trim()) go.read({ text });
});

/* ---------- Start ---------- */
onChange(() => {
  // Nothing interrupts the opening. The home page after it shows whatever has arrived.
  if (document.body.classList.contains('opening')) return;
  if (S.view === 'home') showHome();
  else if (S.view === 'trip') refreshTrip();
});
let resizing;
new ResizeObserver(() => {
  layout();
  clearTimeout(resizing);
  resizing = setTimeout(resizeTrip, 80);
}).observe(document.body);

/** Files that another app handed over, for example WhatsApp on Android. The service worker has put them aside. */
const received = async () => {
  if (!new URLSearchParams(location.search).has('received')) return false;
  history.replaceState(null, '', location.pathname);
  try {
    const box = await caches.open('spur-received');
    const files = [];
    for (const key of await box.keys()) {
      const answer = await box.match(key);
      const name = decodeURIComponent(answer.headers.get('x-name') || 'chat.txt');
      files.push(new File([await answer.blob()], name, { type: answer.headers.get('content-type') || '' }));
      await box.delete(key);
    }
    if (files.length) return !!readFiles(files);
  } catch {}
  return false;
};

const start = async (kept) => {
  countVisit();
  labels();
  scene.photo = photoSrc;
  startGlobe();
  wearIcon();
  setSatellite(S.satellite);
  document.fonts?.load('700 40px "Spur Display"').then(layout);
  Object.assign(cam, { lon: 100, lat: 24, k: 0.92 });
  if (kept?.draft) showWrite({ restore: kept.draft });
  else if (kept?.trip) openTrip(kept.trip, kept.index);
  const connected = connect();
  if (S.view !== 'home') return;
  if (S.solo && (await openLink(location.hash))) return note('trip', S.sent.name);
  if (await received()) return;
  // The stamp on the ask page leads here: straight to the chat, which is on this phone.
  if (S.solo && location.hash === '#chat') {
    history.replaceState(null, '', location.pathname);
    showHome();
    note('home');
    return go.read();
  }
  // Newcomers see the opening first. Everybody else has trips of their own, or has seen it.
  if (S.solo) await connected;
  const newcomer = !S.seen && !S.local.length && canWrite();
  if (newcomer) document.body.classList.add('opening');
  showHome();
  note('home');
  if (newcomer) showOpening();
};
/** The opening, after which the page comes in softly. */
const showOpening = async () => {
  await playOpening();
  if (S.view !== 'home') return;
  document.body.classList.remove('opening');
  showHome();
  document.body.classList.add('arrive');
  setTimeout(() => document.body.classList.remove('arrive'), 2800);
};
const hot = globalThis.claude?.hot;
hot?.snapshot?.(() =>
  S.view === 'write' ? { draft: draftSnapshot() } : S.view === 'trip' ? { trip: current()?.name, index: current()?.index } : {},
);
if (hot?.ready) hot.ready(start);
else start(hot?.data);

if (!globalThis.claude && 'serviceWorker' in navigator && location.protocol === 'https:')
  navigator.serviceWorker.register('sw.js').catch(() => {});
addEventListener('unhandledrejection', (e) => {
  console.error(e.reason);
  toast(t('saveBad'));
});

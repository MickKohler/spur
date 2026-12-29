// Einstieg: verbindet die Ansichten, die Kopfzeile und den Speicher.
import { $, $$, toast } from './dom.js';
import { S, canWrite, trips } from './state.js';
import { cam, centre, layout, redraw, setSatellite, startGlobe } from './globe.js';
import { connect, onChange } from './storage.js';
import { bulkImport, showHome } from './home.js';
import { current, fitName, openTrip, refreshTrip, resizeTrip, stopPlaying } from './trip.js';
import { addPhotos, draftSnapshot, leaveWrite, showWrite } from './write.js';
import { chatIntro, readChat } from './chatimport.js';
import { lang, rememberLang, t } from './i18n.js';
import { go } from './router.js';

Object.assign(go, {
  home: () => {
    stopPlaying();
    leaveWrite();
    showHome();
  },
  trip: (name, index) => {
    leaveWrite();
    openTrip(name, index);
  },
  write: (options) => {
    stopPlaying();
    showWrite(options);
  },
  chat: () => {
    stopPlaying();
    leaveWrite();
    chatIntro();
  },
});

/* ---------- Kopfzeile ---------- */
const labels = () => {
  document.documentElement.lang = lang;
  $$('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t)));
  $$('[data-l]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.l)));
  $('lang').lang = lang === 'de' ? 'en' : 'de';
};
$('home').onclick = () => go.home();
$('v-map').onclick = () => setSatellite(false);
$('v-sat').onclick = () => setSatellite(true);
$('lang').onclick = () => {
  const here = S.view === 'trip' ? current() : null;
  const demoTrip = here && trips().find((x) => x.name === here.name)?.ms[0];
  rememberLang(lang === 'de' ? 'en' : 'de');
  labels();
  // Beispielreisen heißen in jeder Sprache anders, die Reihenfolge ist gleich.
  const name = demoTrip?.demo ? trips().find((x) => x.ms.some((m) => m.id === demoTrip.id))?.name : here?.name;
  if (name) go.trip(name, here.index);
  else go.home();
};
$('asguest').onclick = () => {
  S.guest = !S.guest;
  $('asguest').setAttribute('aria-pressed', S.guest);
  const here = S.view === 'trip' ? current() : null;
  if (here && trips().some((x) => x.name === here.name)) go.trip(here.name);
  else go.home();
};

/* ---------- Dateien hineinziehen ---------- */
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
  const chat = files.find((f) => /\.(zip|txt)$/i.test(f.name));
  if (chat) readChat(chat);
  else if (S.view === 'write' && $('f-text')) addPhotos(files);
  else if (files.length === 1) go.write({ files });
  else bulkImport(files);
});

/* ---------- Start ---------- */
onChange(() => {
  $('asguest').hidden = S.solo || !S.owner;
  if (S.view === 'home') showHome();
  else if (S.view === 'trip') refreshTrip();
});
let resizing;
new ResizeObserver(() => {
  layout();
  clearTimeout(resizing);
  resizing = setTimeout(resizeTrip, 80);
}).observe(document.body);

const start = (kept) => {
  labels();
  $('asguest').hidden = true;
  startGlobe();
  setSatellite(S.satellite);
  showHome();
  const list = trips();
  if (list.length) {
    // So drehen, dass möglichst viele Reisen vorn liegen.
    const c = centre(list.map((x) => x.ms[0]));
    Object.assign(cam, { lon: c[0], lat: 28, k: 1 });
  }
  if (kept?.draft) showWrite({ restore: kept.draft });
  else if (kept?.trip) openTrip(kept.trip, kept.index);
  connect();
  document.fonts?.load('900 40px "Spur Big"').then(() => {
    redraw();
    fitName();
  });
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

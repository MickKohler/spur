// Eine Reise ansehen: Zeitband, Kamerafahrt und die Seite zu jedem Moment.
import { $, $$, esc, focusTitle, lightbox, panel, small, still, toast } from './dom.js';
import { S, canWrite, point, trips, tripStats, utc } from './state.js';
import {
  cam,
  flying,
  flyTo,
  layout,
  onTick,
  positionAt,
  redraw,
  scene,
  setPrints,
  setTap,
  stopFlight,
  zoomFor,
} from './globe.js';
import { altitude, css, inkOn, palette, sunAt } from './light.js';
import { CREDIT } from './sample.js';
import { photoSrc, removeSoon, save, tripNameTaken } from './storage.js';
import { clock, hush, playVoice, waveform } from './audio.js';
import { date, locale, t } from './i18n.js';
import { go } from './router.js';
import { showPostcard } from './postcard.js';

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2l17 10L5 22z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2h6v20H4zM14 2h6v20h-6z"/></svg>',
};
const track = $('track');
let trip = null;
let position = 0;
let shown = -1;
let glide = null;
let playing = false;
let rest = 0;

export const current = () => (trip ? { name: trip.name, index: shown } : null);

/* ---------- Bewegung ---------- */
const setPosition = (p, keepCamera) => {
  position = Math.max(0, Math.min(trip.ms.length - 1, p));
  scene.at = positionAt(trip, position, utc);
  scene.clock = scene.at.time;
  if (!keepCamera && !flying()) Object.assign(cam, { lon: scene.at.ll[0], lat: scene.at.ll[1], k: scene.at.k });
  $('knob').style.left = (trip.ms.length > 1 ? (position / (trip.ms.length - 1)) * 100 : 0) + '%';
  const i = Math.round(position);
  if (i !== shown) {
    scene.index = shown = i;
    showMoment();
  }
  redraw();
};
const slideTo = (i) => {
  i = Math.max(0, Math.min(trip.ms.length - 1, i));
  clearTimeout(rest);
  stopFlight();
  if (still) {
    setPosition(i);
    if (playing) rest = setTimeout(next, readingTime(trip.ms[i]));
    return;
  }
  glide = { from: position, to: i, start: performance.now(), ms: 900 + 700 * Math.min(3, Math.abs(i - position)) };
};
onTick((now) => {
  if (!glide || !trip) return;
  const f = Math.min(1, (now - glide.start) / glide.ms);
  const { from, to } = glide;
  if (f >= 1) glide = null;
  setPosition(from + (to - from) * f);
  if (f >= 1 && playing) rest = setTimeout(next, readingTime(trip.ms[to]));
});

const readingTime = (m) => {
  const letters = m.text.length + (m.msg?.text.length || 0) + (m.chat || []).reduce((n, c) => n + c.text.length, 0);
  return 2200 + Math.min(6500, letters * 28);
};
const next = () => {
  if (!playing) return;
  if (shown >= trip.ms.length - 1) return stopPlaying();
  slideTo(shown + 1);
};
export const stopPlaying = () => {
  playing = false;
  glide = null;
  clearTimeout(rest);
  $('play').innerHTML = ICON.play;
  $('play').setAttribute('aria-label', t('play'));
};
$('play').onclick = () => {
  if (playing) return stopPlaying();
  playing = true;
  $('play').innerHTML = ICON.pause;
  $('play').setAttribute('aria-label', t('pause'));
  if (position >= trip.ms.length - 1) {
    setPosition(0);
    rest = setTimeout(next, 1800);
  } else slideTo(Math.floor(position + 0.01) + 1);
};

/* ---------- Zeitband ---------- */
const drawBand = () => {
  const { ms } = trip;
  const n = ms.length;
  const skyAt = (p) => {
    const a = positionAt(trip, p, utc);
    return palette(altitude(a.ll, sunAt(a.time))).sky;
  };
  const steps = Math.min(320, (n - 1) * 16);
  const stops = Array.from(
    { length: steps + 1 },
    (_, i) => `${css(skyAt((i / (steps || 1)) * (n - 1)))} ${((i / (steps || 1)) * 100).toFixed(2)}%`,
  );
  track.style.background = n > 1 ? `linear-gradient(90deg,${stops})` : css(skyAt(0));
  track.classList.toggle('dense', track.offsetWidth / Math.max(1, n - 1) < 112);
  $('ticks').innerHTML = ms
    .map((m, i) => {
      const day = date(m.t, { day: 'numeric', month: 'short' });
      return `<span style="left:${n > 1 ? (i / (n - 1)) * 100 : 0}%;color:${inkOn(skyAt(i))}">${esc(m.place)}<small>${esc(day)}</small></span>`;
    })
    .join('');
  $('play').hidden = $('knob').hidden = n < 2;
  track.ariaValueMax = n;
};
const pointerPosition = (e) => {
  const r = track.getBoundingClientRect();
  return ((e.clientX - r.left) / r.width) * (trip.ms.length - 1);
};
let scrub = null; // 'jump' nach einem Klick, 'drag' beim Ziehen
track.onpointerdown = (e) => {
  stopPlaying();
  stopFlight();
  track.setPointerCapture(e.pointerId);
  const p = pointerPosition(e);
  if (Math.abs(p - position) > 0.35) {
    scrub = 'jump';
    slideTo(Math.round(p));
  } else scrub = 'drag';
};
track.onpointermove = (e) => {
  if (!scrub || (scrub === 'jump' && Math.abs(e.movementX) < 2)) return;
  glide = null;
  scrub = 'drag';
  setPosition(pointerPosition(e));
};
track.onpointerup = track.onpointercancel = () => {
  if (scrub === 'drag') slideTo(Math.round(position));
  scrub = null;
};
addEventListener('keydown', (e) => {
  if (S.view !== 'trip' || $('zoom').open || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const jump = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (jump) {
    e.preventDefault();
    stopPlaying();
    slideTo(Math.round(position) + jump);
  }
  if (e.key === 'Home' || e.key === 'End') slideTo(e.key === 'Home' ? 0 : trip.ms.length - 1);
  if (e.key === 'Escape') go.home();
});

/* ---------- Seite ---------- */
/** Ein Ortsname füllt immer die ganze Spalte, wie auf einem Plakat. */
export const fitName = () => {
  const h = $('panel').querySelector('.name');
  if (!h) return;
  const room = $('panel').clientWidth - (small() ? 28 : 52);
  h.classList.remove('long');
  h.style.fontSize = '100px';
  const size = Math.min(small() ? 200 : 250, innerHeight * 0.3, (room / h.scrollWidth) * 100);
  if (size >= 58) return void (h.style.fontSize = Math.floor(size) + 'px');
  // Zu lang für eine Zeile: umbrechen, aber nie breiter als das längste Wort erlaubt.
  const g = document.createElement('canvas').getContext('2d');
  g.font = '900 100px "Spur Big"';
  const longest = Math.max(
    ...h.textContent
      .toUpperCase()
      .split(/[\s-]+/)
      .map((w) => g.measureText(w + '-').width),
  );
  h.classList.add('long');
  h.style.fontSize = Math.floor(Math.max(26, Math.min(66, (room / longest) * 98))) + 'px';
};

const minutes = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3);
// Ein Logbuch: links die Uhrzeit, rechts was war.
const logRows = (m) => {
  const hm = m.t.slice(11, 16);
  const sent = (text, to) => `<div class="sent"><p class="say">${esc(text)}</p><span class="to">${esc(t('to', to))}</span></div>`;
  const rows = [];
  if (m.text) rows.push([hm, `<time>${hm}</time><div><p class="say">${esc(m.text)}</p></div>`]);
  if (m.msg) rows.push([hm, `<time>${hm}</time>${sent(m.msg.text, m.msg.to)}`]);
  for (const c of m.chat || []) rows.push([c.w, `<time>${esc(c.w)}</time>${sent(c.text, c.to)}`]);
  if (m.voice)
    rows.push([hm, `<time>${clock(m.voice.dur)}</time><div>${waveform(m.voice)}<span class="to">${t('listen')}</span></div>`]);
  const order = ([w]) => (minutes(w) - minutes(hm) + 2160) % 1440;
  return rows.sort((a, b) => order(a) - order(b)).map((r) => r[1]);
};
const credits = (m) => {
  const people = new Map(m.photos.map((p) => CREDIT[p]).filter(Boolean));
  if (!people.size) return '';
  const names = [...people].map(([name, url]) => `<a href="${esc(url)}">${esc(name)}</a>`).join(', ');
  return `${t('photo')}: ${names} (<a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>)`;
};
const statsLine = () => {
  const { km, days } = tripStats(trip);
  return [trip.name, t('days', days), km > 20 && t('km', km.toLocaleString(locale()))].filter(Boolean).join(', ');
};

// Auf der rechten Hälfte steht das Schild links vom Strich, sonst liefe es aus dem Bild.
const mark = (e, i) => {
  e.classList.toggle('on', i === shown);
  e.classList.toggle('late', i === shown && i / Math.max(1, trip.ms.length - 1) > 0.7);
};
const showMoment = () => {
  hush();
  const m = trip.ms[shown];
  const n = m.photos.length;
  track.ariaValueNow = shown + 1;
  track.setAttribute('aria-valuetext', m.place);
  $$('#ticks span').forEach((e, i) => mark(e, i));
  const photos = m.photos
    .map(
      (p, i) =>
        `<button data-z="${i}" aria-label="${t('photoZoom', i + 1)}"><img src="${esc(photoSrc(p))}" alt="${esc(t('photoOf', m.place))}"></button>`,
    )
    .join('');
  const credit = credits(m);
  const tools = [`<button class="t" data-a="card">${t('postcard')}</button>`];
  if (canWrite() && !m.demo) {
    if (!S.solo) tools.push(`<button class="t" data-a="see">${t(m.shared ? 'unshare' : 'share')}</button>`);
    for (const [a, label] of Object.entries({ edit: 'edit', name: 'rename', del: 'remove' }))
      tools.push(`<button class="t" data-a="${a}">${t(label)}</button>`);
  }
  const el = panel(`<div class="top"><button class="t back">${t('allTrips')}</button></div>
    <article class="in">
      ${n ? `<div class="shots ${n > 1 ? 'many' : ''}">${photos}</div>` : ''}
      ${n > 1 || credit ? `<p class="credit"><span>${credit}</span>${n > 1 ? `<span>${t('photosSwipe', n)}</span>` : ''}</p>` : ''}
      <h1 class="name">${esc(m.place)}</h1>
      <p class="when">${esc(date(m.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}<span>${esc(statsLine())}</span></p>
      <div class="log ${n ? '' : 'lead'}">${logRows(m).join('')}</div>
      <div class="tools">${tools.join('')}</div>
    </article>`);
  fitName();
  el.querySelector('.back').onclick = () => go.home();
  if (m.voice) el.querySelector('.wave').onclick = (e) => playVoice(m, e.currentTarget);
  $$('[data-z]').forEach((b) => (b.onclick = () => lightbox(photoSrc(m.photos[b.dataset.z]))));
  $$('[data-a]').forEach((b) => (b.onclick = () => actions[b.dataset.a](m, b)));
  // Das nächste Foto schon laden, damit beim Weiterfahren nichts nachblitzt.
  const upcoming = trip.ms[shown + 1]?.photos[0];
  if (upcoming) new Image().src = photoSrc(upcoming);
};

const actions = {
  card: (m) => showPostcard(trip, m),
  edit: (m) => go.write({ moment: m }),
  see: async (m) => {
    const saved = await save({ ...m, shared: !m.shared }, m);
    if (!saved) return;
    toast(t(saved.shared ? 'nowShared' : 'nowPrivate'));
    openTrip(trip.name, shown);
  },
  del: (m) => {
    const { name } = trip;
    const index = shown;
    removeSoon([m], t('removed'), () => openTrip(name, index));
    openTrip(name, Math.max(0, index - 1));
  },
  name: (m, button) => {
    const box = button.parentNode;
    const { name, ms } = trip;
    const index = shown;
    box.innerHTML = `<form class="rename"><label class="line">${t('tripIsCalled')} <input id="n-name" maxlength="80"></label>
      <div class="acts"><button class="go">${t('renameGo')}</button><button type="button" class="t" id="n-del">${t('removeTrip')}</button></div></form>`;
    const input = $('n-name');
    input.value = name;
    input.select();
    $('n-del').onclick = () => {
      removeSoon(ms, t('removedTrip'), () => openTrip(name, index));
      go.home();
    };
    box.firstChild.onsubmit = async (e) => {
      e.preventDefault();
      const to = input.value.trim();
      if (!to || to === name) return openTrip(name, index);
      if (tripNameTaken(to)) return toast(t('nameTaken'));
      box.textContent = t('saving');
      renaming = true;
      for (const x of ms) if (!(await save({ ...x, trip: to }, x))) break;
      renaming = false;
      openTrip(to, index);
    };
  },
};
let renaming = false;

/** Öffnet eine Reise beim Moment `index`. Gibt es sie nicht mehr, geht es zur Übersicht. */
export const openTrip = (name, index = 0) => {
  const found = trips().find((x) => x.name === name);
  if (!found) return go.home();
  const same = S.view === 'trip' && trip?.name === name;
  stopPlaying();
  trip = scene.trip = found;
  shown = -1;
  S.view = 'trip';
  document.body.className = 'trip';
  $('strip').hidden = false;
  setPrints([]);
  scene.pin = null;
  layout();
  trip.k = zoomFor(trip.ms);
  drawBand();
  setPosition(Math.min(index, trip.ms.length - 1), true);
  flyTo({ lon: scene.at.ll[0], lat: scene.at.ll[1], k: scene.at.k }, same ? 700 : 1700);
  if (!same) focusTitle();
  setTap((ll, hit) => {
    const i = hit(trip.ms);
    if (i >= 0) slideTo(i);
  });
};
export const resizeTrip = () => {
  if (S.view !== 'trip' || !trip) return;
  trip.k = zoomFor(trip.ms);
  drawBand();
  $$('#ticks span').forEach((e, i) => mark(e, i));
  setPosition(position);
  fitName();
};
/** Daten haben sich geändert (anderer Tab, anderes Gerät): Ansicht nachziehen, ohne zu stören. */
export const refreshTrip = () => {
  if (!trip || trip.ms[0].demo || renaming) return;
  const id = trip.ms[shown]?.id;
  const now = trips().find((x) => x.name === trip.name);
  if (!now) return go.home();
  if (JSON.stringify(now.ms) === JSON.stringify(trip.ms)) return;
  openTrip(
    trip.name,
    Math.max(
      0,
      now.ms.findIndex((m) => m.id === id),
    ),
  );
};

// Looking at a trip: cards scroll past, and the camera flies along with them.
import { $, $$, esc, focusTitle, lightbox, panel, pickFiles, small, still, toast } from './dom.js';
import { S, canWrite, daysBetween, hasTime, point, senderOf, trips, tripStats, utc } from './state.js';
import { HOUR, kilometres } from './geo.js';
import {
  curveThrough,
  damp,
  following,
  goal,
  layout,
  onTick,
  positionAt,
  redraw,
  scene,
  setFollow,
  setTap,
  zoomFor,
} from './globe.js';
import { altitude, css, lightAt, sunAt } from './light.js';
import { CREDIT } from './sample.js';
import { photoSrc, removeSoon, save } from './storage.js';
import { clock, hush, playVoice, waveform } from './audio.js';
import { morphTo } from './motion.js';
import { date, locale, t } from './i18n.js';
import { go } from './router.js';
import { keepSent, showSend } from './share.js';
import { layThread, pullThread } from './thread.js';
import { townsAround } from './towns.js';

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.6v12.8c0 .9 1 1.4 1.7.9l9-6.4a1.1 1.1 0 0 0 0-1.8l-9-6.4c-.7-.5-1.7 0-1.7.9z"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.6"/><rect x="13.5" y="5" width="4" height="14" rx="1.6"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>',
};
const feed = $('panel');
const track = $('track');
let trip = null;
let cards = [];
let anchors = []; // the scroll position at which each card is in focus
let position = 0;
let shown = -1;
let ride = null; // a scroll we animate ourselves
let playing = false;
let rest = 0;

export const current = () => (trip ? { name: trip.name, index: shown } : null);

/* ---------- Scrolling and flying ---------- */
const focusLine = () => feed.clientHeight * (small() ? 0.36 : 0.44);
const measure = () => {
  // In the middle, but never so far up that the name of the place is gone.
  const clear = small() ? 44 : 100;
  anchors = cards.map((c) => c.offsetTop - Math.max(clear, focusLine() - c.offsetHeight / 2));
  layThread(feed, cards, trip, $('t-add'), (i) => (stopPlaying(), scrollTo(i)));
};
/** Where on the trip the scroll position is, for example 2.4. */
const positionOf = (y) => {
  const next = anchors.findIndex((a) => a >= y);
  if (next === 0) return 0;
  if (next < 0) return anchors.length - 1;
  return next - 1 + (y - anchors[next - 1]) / (anchors[next] - anchors[next - 1]);
};
const scrollFor = (p) => {
  const i = Math.max(0, Math.min(anchors.length - 1, Math.floor(p)));
  const a = Math.max(0, anchors[i]);
  return a + ((anchors[i + 1] ?? a) - a) * (p - i);
};
const place = (p) => {
  position = p;
  scene.at = positionAt(trip, p, utc);
  scene.clock = scene.at.time;
  const { time, offset } = scene.at;
  const nearest = trip.ms[Math.round(p)];
  $('time').textContent = hasTime(nearest)
    ? new Date(time + offset * HOUR).toISOString().slice(11, 16)
    : date(nearest.t, { day: 'numeric', month: 'short' });
  pullThread(p);
  const f = trip.ms.length > 1 ? p / (trip.ms.length - 1) : 0;
  track.style.setProperty('--at', f);
  const i = Math.round(p);
  if (i !== shown) {
    scene.index = shown = i;
    cards.forEach((c, k) => c.classList.toggle('on', k === i));
    track.ariaValueNow = i + 1;
    track.setAttribute('aria-valuetext', `${trip.ms[i].place}, ${date(trip.ms[i].t, { day: 'numeric', month: 'long' })}`);
    if (playing === false) hush();
  }
  redraw();
};
const scrollTo = (i, ms = 1100) => {
  i = Math.max(0, Math.min(trip.ms.length - 1, i));
  clearTimeout(rest);
  if (still) {
    feed.scrollTop = scrollFor(i);
    if (playing) rest = setTimeout(next, readingTime(trip.ms[i]));
    return;
  }
  ride = { from: feed.scrollTop, to: scrollFor(i), index: i, begin: performance.now(), ms };
};
const easeInOut = (f) => (f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2);
onTick((now, seconds) => {
  if (S.view !== 'trip' || !trip) return;
  if (ride) {
    const f = Math.min(1, (now - ride.begin) / ride.ms);
    feed.scrollTop = ride.from + (ride.to - ride.from) * easeInOut(f);
    if (f >= 1) {
      const { index } = ride;
      ride = null;
      if (playing) rest = setTimeout(next, readingTime(trip.ms[index]));
    }
  }
  const to = positionOf(feed.scrollTop);
  if (Math.abs(to - position) < 0.0008) return position !== to && place(to);
  place(still ? to : damp(position, to, 9, seconds));
});
const camera = () => ({ lon: scene.at.ll[0], lat: scene.at.ll[1], k: scene.at.k });
// Scrolling takes the camera back after someone has turned the globe by hand.
feed.addEventListener('scroll', () => S.view === 'trip' && !following() && scene.at && setFollow(camera, 700), { passive: true });
for (const type of ['wheel', 'touchstart', 'pointerdown'])
  feed.addEventListener(
    type,
    () => {
      if (S.view !== 'trip') return;
      ride = null;
      if (playing) stopPlaying();
    },
    { passive: true },
  );

const readingTime = (m) => {
  const letters = m.text.length + (m.msg?.text.length || 0) + (m.chat || []).reduce((n, c) => n + c.text.length, 0);
  return 1500 + Math.min(6500, letters * 28);
};
const next = () => {
  if (!playing) return;
  if (shown >= trip.ms.length - 1) return stopPlaying();
  scrollTo(shown + 1, 2200);
};
export const stopPlaying = () => {
  playing = false;
  ride = null;
  clearTimeout(rest);
  $('play').innerHTML = ICON.play;
  $('play').setAttribute('aria-label', t('play'));
};
$('play').onclick = () => {
  if (playing) return stopPlaying();
  playing = true;
  $('play').innerHTML = ICON.pause;
  $('play').setAttribute('aria-label', t('pause'));
  scrollTo(position >= trip.ms.length - 1.05 ? 0 : Math.floor(position + 0.05) + 1, 2200);
};

/* ---------- The days as a slider ---------- */
const drawDial = () => {
  const n = trip.ms.length;
  const steps = Math.min(240, (n - 1) * 24);
  const at = (p) => {
    const a = positionAt(trip, p, utc);
    return css(lightAt(altitude(a.ll, sunAt(a.time))).sky);
  };
  // One flat stripe after the other, like the days themselves.
  const stops = Array.from({ length: steps }, (_, i) => {
    const [from, to] = [i, i + 1].map((x) => `${((x / steps) * 100).toFixed(2)}%`);
    return `${at(((i + 0.5) / steps) * (n - 1))} ${from} ${to}`;
  });
  track.style.setProperty('--days', n > 1 ? `linear-gradient(90deg,${stops})` : at(0));
  $('dial').hidden = n < 2;
  track.ariaValueMax = n;
};
let dragging = false;
const slide = (e) => {
  const r = track.getBoundingClientRect();
  const f = Math.max(0, Math.min(1, (e.clientX - r.left - 7) / (r.width - 14)));
  feed.scrollTop = scrollFor(f * (trip.ms.length - 1));
};
track.onpointerdown = (e) => {
  stopPlaying();
  track.setPointerCapture(e.pointerId);
  dragging = true;
  slide(e);
};
track.onpointermove = (e) => dragging && slide(e);
track.onpointerup = track.onpointercancel = () => {
  if (dragging) scrollTo(Math.round(positionOf(feed.scrollTop)), 500);
  dragging = false;
};
addEventListener('keydown', (e) => {
  if (S.view !== 'trip' || document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
  if (by) {
    e.preventDefault();
    stopPlaying();
    scrollTo((ride ? ride.index : Math.round(positionOf(feed.scrollTop))) + by, 900);
  } else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    scrollTo(e.key === 'Home' ? 0 : trip.ms.length - 1);
  } else if (e.key === 'Escape') go.home();
});

/* ---------- Cards ---------- */
const minutes = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3);
const entries = (m) => {
  const hm = m.t.slice(11, 16);
  const sent = (text, to, w) => {
    const about = [to && t('to', to), (to || w !== hm) && w].filter(Boolean).join(', ');
    return `<figure class="sent"><blockquote>${esc(text)}</blockquote>${about ? `<figcaption>${esc(about)}</figcaption>` : ''}</figure>`;
  };
  const rows = [];
  if (m.text) rows.push([hm, `<p class="say">${esc(m.text)}</p>`]);
  if (m.msg) rows.push([hm, sent(m.msg.text, m.msg.to, hm)]);
  for (const c of m.chat || []) rows.push([c.w, sent(c.text, c.to, c.w)]);
  if (m.voice) rows.push([hm, `<div class="voice">${waveform(m.voice)}<small>${clock(m.voice.dur)}</small></div>`]);
  const order = ([w]) => (minutes(w) - minutes(hm) + 2160) % 1440;
  return rows.sort((a, b) => order(a) - order(b)).map((r) => r[1]);
};
const credits = (m) => {
  const people = new Map(m.photos.map((p) => CREDIT[p]).filter(Boolean));
  if (!people.size) return '';
  const names = [...people].map(([name, url]) => `<a href="${esc(url)}">${esc(name)}</a>`).join(', ');
  return `<p class="credit">${t('photo')}: ${names}, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a></p>`;
};
const menu = (m) => {
  const items = [['card', 'send']];
  if (isOwn()) {
    if (!S.solo) items.push(['see', m.shared ? 'unshare' : 'share']);
    items.push(['edit', 'edit'], ['del', 'remove']);
  }
  return `<details class="more"><summary aria-label="${t('more')}">${ICON.more}</summary><div>${items.map(([a, key]) => `<button data-a="${a}">${t(key)}</button>`).join('')}</div></details>`;
};
const cardFor = (m, i) => {
  const n = m.photos.length;
  const photos = m.photos
    .map(
      (p, k) =>
        `<button data-z="${k}" aria-label="${t('photoZoom', k + 1)}"><img ${i > 2 ? 'loading="lazy"' : ''} src="${esc(photoSrc(p))}" alt="${esc(t('photoOf', m.place))}"></button>`,
    )
    .join('');
  const said = entries(m);
  const more = !n && isOwn() && !said.length;
  return `<article class="card ${n ? '' : 'words'}" data-m="${i}">
    <div class="title"><h2>${esc(m.place)}</h2>${menu(m)}</div>
    <p class="when">${esc(date(m.t, { weekday: 'long', day: 'numeric', month: 'long' }))}${hasTime(m) ? `, ${esc(t('clock', m.t.slice(11, 16)))}` : ''}</p>
    ${n ? `<div class="pics"><div class="shots">${photos}</div>${n > 1 ? `<i class="count">1 / ${n}</i>` : ''}</div>` : ''}
    ${said.join('')}${more ? `<button class="t more-to-say" data-a="edit">${t('tellHere')}</button>` : ''}${credits(m)}</article>`;
};
/** What lies between two stops: how far, and how much later. */
const legFor = (m, next) => {
  if (!next) return '';
  const km = Math.round(kilometres(point(m), point(next)));
  const days = daysBetween(m, next);
  const words = [km > 1 && t('km', km.toLocaleString(locale())), days > 0 && t('later', days)].filter(Boolean);
  return `<p class="leg">${esc(words.join(', '))}</p>`;
};
const statsLine = () => {
  const { km, days } = tripStats(trip);
  return [
    date(trip.ms[0].t, { month: 'long', year: 'numeric' }),
    t('days', days),
    km > 20 && t('km', km.toLocaleString(locale())),
  ]
    .filter(Boolean)
    .join(', ');
};
const isOwn = () => canWrite() && !trip.ms[0].demo && !trip.ms[0].sent && !trip.ms[0].by;
/** What to do next, at the end of a trip: pictures for your own, a trip of your own for everybody else. */
const nextStep = () => {
  if (isOwn() && trip.ms.some((m) => m.photos.length)) return '';
  const [title, why, action] = isOwn()
    ? ['addPictures', 'addPicturesWhy', 'addPicturesGo']
    : ['yoursToo', 'yoursTooWhy', 'heroGo'];
  return `<article class="invite" style="--trip:${trip.colour}"><h2>${t(title)}</h2><p>${t(why)}</p><button class="go">${t(action)}</button></article>`;
};
const tripMenu = () =>
  `<details class="more"><summary aria-label="${t('more')}">${ICON.more}</summary><div>
    ${isOwn() ? `<button data-b="photos">${t('importPhotos')}</button>` : ''}<button data-b="all">${t('removeTrip')}</button></div></details>`;
const render = () => {
  const from = senderOf(trip);
  panel(`<header class="head"><button class="t back">${ICON.back}${t('allTrips')}</button>
      ${from === null ? '' : `<p class="from">${esc(t('sentBy', from))}</p>`}<h1>${esc(trip.name)}</h1><p>${esc(statsLine())}</p>
      <div class="ways">${S.sent && canWrite() ? `<button class="go" id="t-keep">${t('keepSent')}</button>` : ''}<button class="${S.sent && canWrite() ? 'soft' : 'go'}" id="t-send">${t('send')}</button>${isOwn() ? `<button class="soft" id="t-edit">${t('editTrip')}</button>` : ''}${isOwn() || (canWrite() && trip.ms[0].by) ? tripMenu() : ''}</div></header>
    ${trip.ms.map((m, i) => cardFor(m, i) + legFor(m, trip.ms[i + 1])).join('')}${isOwn() ? `<button class="t" id="t-add">${t('addStop')}</button>` : ''}${nextStep()}<div class="tail"></div>`);
  cards = $$('.card');
  feed.querySelector('.back').onclick = () => go.home();
  $('t-send').onclick = () => showSend(trip, Math.max(0, shown));
  if ($('t-keep'))
    $('t-keep').onclick = () => {
      $('t-keep').disabled = true;
      keepSent(Math.max(0, shown));
    };
  if ($('t-edit')) $('t-edit').onclick = () => go.plan({ name: trip.name });
  if ($('t-add')) $('t-add').onclick = () => go.plan({ name: trip.name, add: true });
  const pick = () => pickFiles('files', (files) => go.read({ files }));
  const next = feed.querySelector('.invite .go');
  if (next) next.onclick = isOwn() ? pick : () => go.read();
  const wholeTrip = { photos: pick, all: dropTrip };
  $$('[data-b]').forEach((b) => {
    b.onclick = () => {
      b.closest('details').open = false;
      wholeTrip[b.dataset.b]();
    };
  });
  cards.forEach((card, i) => {
    const m = trip.ms[i];
    const voice = card.querySelector('.wave');
    if (voice) voice.onclick = () => playVoice(m, voice);
    card
      .querySelectorAll('[data-z]')
      .forEach((b) => (b.onclick = () => (i === shown ? lightbox(photoSrc(m.photos[b.dataset.z])) : scrollTo(i))));
    card.querySelectorAll('[data-a]').forEach((b) => {
      b.onclick = () => {
        card.querySelector('details').open = false;
        actions[b.dataset.a](m, i);
      };
    });
    const shots = card.querySelector('.shots');
    const count = card.querySelector('.count');
    if (count)
      shots.onscroll = () => (count.textContent = `${Math.round(shots.scrollLeft / shots.clientWidth) + 1} / ${m.photos.length}`);
  });
};

const actions = {
  card: (m, i) => showSend(trip, i),
  edit: (m) => go.write({ moment: m }),
  see: async (m, i) => {
    const saved = await save({ ...m, shared: !m.shared }, m);
    if (!saved) return;
    toast(t(saved.shared ? 'nowShared' : 'nowPrivate'));
    openTrip(trip.name, i);
  },
  del: (m, i) => {
    const { name } = trip;
    removeSoon([m], t('removed'), () => openTrip(name, i));
    openTrip(name, Math.max(0, i - 1));
  },
};
/** Takes the whole trip away. For seven seconds it can be brought back. */
const dropTrip = () => {
  const { name, ms } = trip;
  const index = shown;
  removeSoon(ms, t('removedTrip'), () => openTrip(name, index));
  go.home();
};
/** Opens a trip at moment `index`. If it no longer exists, goes home. */
export const openTrip = (name, index = 0) => {
  const found = trips().find((x) => x.name === name);
  if (!found) return go.home();
  const same = S.view === 'trip' && trip?.name === name;
  stopPlaying();
  hush();
  trip = scene.trip = found;
  trip.curve = curveThrough(trip.ms);
  shown = -1;
  S.view = 'trip';
  document.body.className = trip.ms[0].sent ? 'trip visiting' : 'trip';
  $('plus').hidden = !canWrite();
  scene.pin = null;
  render();
  layout();
  trip.k = zoomFor(trip.ms);
  townsAround(trip.ms, trip.k * goal.r).then((towns) => ((found.towns = towns), redraw()));
  measure();
  drawDial();
  index = Math.min(index, trip.ms.length - 1);
  feed.scrollTop = index ? scrollFor(index) : 0;
  place(index);
  setFollow(camera, same ? 700 : 1700);
  morphTo(cards[index].querySelector('img'), 14);
  setTap((ll, hit) => {
    const i = hit(trip.ms);
    if (i >= 0) scrollTo(i);
  });
  if (!same) focusTitle();
};
export const resizeTrip = () => {
  if (S.view !== 'trip' || !trip) return;
  const at = position;
  trip.k = zoomFor(trip.ms);
  measure();
  drawDial();
  // Above the first stop is the title. Whoever is still there stays there.
  if (at > 0.01) feed.scrollTop = scrollFor(at);
  place(at);
};
// The same moment can arrive with its fields in another order.
const signature = (ms) => JSON.stringify(ms.map((m) => Object.entries(m).sort(([a], [b]) => (a < b ? -1 : 1))));
let later;
/** The data changed (another tab or device): update the view without getting in the way. */
export const refreshTrip = () => {
  if (!trip || trip.ms[0].demo || trip.ms[0].sent) return;
  const id = trip.ms[shown]?.id;
  const now = trips().find((x) => x.name === trip.name);
  if (!now) return go.home();
  if (signature(now.ms) === signature(trip.ms)) return;
  // Nobody likes a menu that closes by itself.
  clearTimeout(later);
  if (document.querySelector('details[open], dialog[open]')) {
    later = setTimeout(refreshTrip, 400);
    return;
  }
  openTrip(
    trip.name,
    Math.max(
      0,
      now.ms.findIndex((m) => m.id === id),
    ),
  );
};

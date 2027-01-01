// Home page. Newcomers learn what Spur does, everybody else is reminded of a place where it is this late right now.
import { $, $$, esc, focusTitle, panel, small, still } from './dom.js';
import { S, canWrite, demoOn, ownTrips, senderOf, trips } from './state.js';
import { centre, layout, redraw, scene, setFollow, setTap } from './globe.js';
import { photoSrc } from './storage.js';
import { hush } from './audio.js';
import { morphFrom } from './motion.js';
import { skyAbove } from './light.js';
import { remember } from './now.js';
import { date, t } from './i18n.js';
import { go } from './router.js';
import { TRYOUT } from './tryout.js';

const month = (trip) => date(trip.ms[0].t, { month: 'long', year: 'numeric' });
const cover = (trip) => trip.ms.find((m) => m.photos.length)?.photos[0];

const words = (trip) => trip.ms.map((m) => m.msg?.text || m.chat?.[0]?.text || m.text).find(Boolean);
const places = (trip) => [...new Set(trip.ms.map((m) => m.place))].join(', ');
/** A trip on the home page: its first photo, or its first words on its own colour. */
const card = (trip, i) => {
  const photo = cover(trip);
  const from = senderOf(trip);
  return `<li><button data-i="${i}" style="--trip:${trip.colour}">${photo ? `<img src="${esc(photoSrc(photo))}" alt="" draggable="false">` : words(trip) ? `<q>${esc(words(trip))}</q>` : `<q class="bare">${esc(places(trip))}</q>`}
    <b>${esc(trip.name)}</b><small>${esc([month(trip), from && t('fromFriend', from)].filter(Boolean).join(', '))}</small></button></li>`;
};
const newcomer = () => `<div class="hello first"><h1>${t('hero')}</h1><p class="sub">${t('heroWhy')}</p>
  <div class="ways"><button class="go" id="begin">${t('heroGo')}</button><button class="soft" id="example">${t('heroExample')}</button></div>
  <p class="note">${t(S.solo ? 'heroPrivate' : 'heroPrivateLive')} <button class="t" id="why">${t('heroHow')}</button></p>
  <p class="note">${t('heroNoChat')} <button class="t" id="plan">${t('heroPlan')}</button></p></div>`;
const returning = (hint) =>
  hint?.goOn
    ? `<div class="hello"><h1>${esc(hint.title)}</h1><p class="sub">${esc(hint.line)}</p>
      <div class="ways"><button class="go" id="on">${t('addStop')}</button><button class="soft" id="there">${t('look')}</button></div></div>`
    : hint
      ? `<div class="hello"><h1>${esc(hint.title)}</h1><p class="sub">${esc(hint.line)}</p>
      <button class="quote" id="there"><q>${esc(hint.text)}</q></button></div>`
      : `<div class="hello"><h1>${t('home')}</h1></div>`;

export const showHome = () => {
  hush();
  const before = S.view;
  const keep = scene.trips[scene.active]?.name || scene.trip?.name;
  S.view = 'home';
  S.sent = null;
  document.body.className = document.body.classList.contains('opening') ? 'home opening' : 'home';
  $('dial').hidden = true;
  $('plus').hidden = !canWrite();
  scene.clock = Date.now();
  scene.sky = skyAbove();
  if (!document.body.classList.contains('opening')) scene.trip = scene.at = null;
  scene.pin = null;
  scene.shown = Infinity;
  const list = (scene.trips = trips());
  const mine = ownTrips();
  const fresh = canWrite() && !mine.length && !S.loading;
  const hint = fresh ? null : remember(mine.length ? mine : list, !!mine.length && canWrite());
  const intro = S.guest
    ? `<div class="hello"><h1>${t(list.length ? 'home' : 'homeGuestEmpty')}</h1><p class="note">${t('guestNote')}</p></div>`
    : fresh
      ? newcomer()
      : S.loading
        ? '<div></div>'
        : returning(hint);
  panel(
    `${intro}${list.length ? `<section class="shelf">${TRYOUT ? `<p class="tag">${t('tryNote')} <button class="t" id="leave-try">${t('tryLeave')}</button></p>` : demoOn() ? `<p class="tag">${t('demoNote')}</p>` : ''}<ul class="rail" tabindex="0" aria-label="${t('allTrips')}">${list.map(card).join('')}</ul></section>` : ''}`,
  );
  layout();

  const on = (id, f) => $(id) && ($(id).onclick = f);
  on('begin', () => go.read());
  on('example', () => go.read({ sample: true }));
  on('why', () => go.about());
  on('plan', () => go.plan());
  on('leave-try', () => location.assign(location.pathname));
  const open = (i, moment = 0) => {
    const button = $$('[data-i]')[i];
    if (moment === 0 && button) morphFrom(button.querySelector('img'), 14);
    go.trip(list[i].name, moment);
  };
  on('on', () => go.plan({ name: hint.trip, add: true }));
  on('there', () => go.trip(hint.trip, hint.index));
  $$('[data-i]').forEach((b) => (b.onclick = () => open(+b.dataset.i)));
  setTap((ll, hit) => {
    for (const [i, trip] of list.entries()) {
      const moment = hit(trip.ms, 'trip:' + trip.name);
      if (moment >= 0) return open(i, moment);
    }
  });
  if (before !== 'home') focusTitle();
  if (document.body.classList.contains('opening')) return;
  scene.active = -1;
  const named = list.findIndex((x) => x.name === (keep ?? hint?.trip));
  if (list.length) rail(list, Math.max(0, named), before !== 'home');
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
    // The text covers the left of the globe, so the trip sits a little to the right and above its middle.
    return { lon: c[0] - (small() ? 0 : 8), lat: Math.max(-35, Math.min(46, c[1] - (small() ? 14 : 12))), k: 1 };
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
  bring(first, arriving ? 1500 : 2200);
};

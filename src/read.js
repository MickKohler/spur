// Reading a chat or photos: choose the file, watch the messages find their places, correct what is wrong, keep it.
import { $, $$, esc, focusTitle, hideToast, panel, pickFiles, small, still, toast } from './dom.js';
import { S, demoMoments, flag, hasTime, ownMoments, point, setFlag, utc } from './state.js';
import { HOUR } from './geo.js';
import { curveThrough, layout, onScreen, positionAt, redraw, scene, setFollow, setTap, zoomFor } from './globe.js';
import { colourAt, skyAbove } from './light.js';
import { chatName, parse, parseJson, people, unzip, whoAmI } from './chat.js';
import { SAMPLE, sampleClock } from './samplechat.js';
import { allCities, nearestIn, timeAt } from './places.js';
import { indexPlaces } from './mentions.js';
import { assemble } from './assemble.js';
import { judge } from './story.js';
import { asMoments, fromChat, fromPhotos, keepTrips } from './drafts.js';
import { bindPlaceField, placeField } from './placefield.js';
import { isImage, preview, readPhoto } from './photos.js';
import { dissolve } from './fx.js';
import { runRiver, skip } from './river.js';
import { hush } from './audio.js';
import { forgetful, saveBackup } from './files.js';
import { step } from './steps.js';
import { qrCode } from './qr.js';
import { stampOf } from './postcard.js';
import { forPhone } from './share.js';
import { date, lang, locale, t } from './i18n.js';
import { go } from './router.js';

const ME = 'spur-me';
const READ = 'spur-read';
let job = null; // what is being read right now
const number = (n) => n.toLocaleString(locale());

const enter = (html, kind = '') => {
  hush();
  document.querySelector('.tophone')?.remove();
  S.view = 'read';
  document.body.className = `read ${kind}`;
  $('dial').hidden = true;
  $('plus').hidden = true;
  setTap(() => {});
  scene.pin = null;
  panel(html);
  layout();
  focusTitle();
};
const wholeGlobe = () => {
  scene.trip = scene.at = null;
  scene.trips = [];
  scene.sky = skyAbove();
  layout();
  setFollow(() => ({ lon: 12, lat: 28, k: 1 }), 1400);
};
export const leaveRead = () => {
  skip();
  document.querySelector('.tophone')?.remove();
  for (const trip of job?.trips || [])
    for (const m of trip.moments) for (const p of m.photos) if (p.url.startsWith('blob:')) URL.revokeObjectURL(p.url);
  job = null;
};

/* ---------- 1. Which chat? ---------- */
const APPLE = /iPhone|iPad|Mac/i.test(globalThis.navigator?.userAgent || '');
const WAYS = { laptop: 'howLaptop', iphone: 'howIphone', android: 'howAndroid', other: 'howOther' };
// Next to a mouse there is usually no chat to export, but WhatsApp Web is one tab away.
const atDesk = () => !small() && matchMedia('(hover:hover) and (pointer:fine)').matches;
export const showRead = ({ sample = false, files = null, text = '', from = null } = {}) => {
  leaveRead();
  if (sample) return readSample();
  if (files) return readFiles(files);
  if (text) return readText(text);
  const desk = atDesk();
  from ??= desk ? 'laptop' : APPLE ? 'iphone' : 'android';
  const names = { laptop: t('laptop'), iphone: 'iPhone', android: 'Android', other: t('otherChats') };
  const tabs = Object.keys(WAYS).filter((k) => desk || k !== 'laptop');
  enter(`<div class="ask"><h1>${t('askTitle')}</h1><p class="sub">${t('askWhy')}</p>
    <div class="phones" role="group" aria-label="${t('askPhone')}">${tabs.map((k) => `<button aria-pressed="${k === from}" data-p="${k}">${names[k]}</button>`).join('')}</div>
    <ol class="how">${t(WAYS[from])
      .map((x) => `<li>${x}</li>`)
      .join('')}</ol>
    <div class="ways">${
      from === 'laptop'
        ? `<button class="go" id="r-paste">${t('pasteGo')}</button><button class="soft" id="r-chat">${t('fileOpen')}</button>`
        : `<button class="go" id="r-chat">${t('chatOpen')}</button>`
    }<button class="soft" id="r-photos">${t('photosOpen')}</button></div>
    <p class="note">${t('noChat')} <button class="t" id="r-sample">${t('sampleOpen')}</button> ${t('or')} <button class="t" id="r-plan">${t('planOpen')}</button></p>
    ${/iphone|android/.test(from) ? `<p class="note">${t('greyExport')}</p>` : ''}<p class="note" id="r-plane" hidden>${t('airplane')}</p></div>`);
  // Once everything is stored for offline use, the promise can be put to the test.
  if (navigator.serviceWorker?.controller) $('r-plane').hidden = false;
  wholeGlobe();
  allCities();
  $$('[data-p]').forEach((b) => (b.onclick = () => showRead({ from: b.dataset.p })));
  if ($('r-paste')) $('r-paste').onclick = paste;
  if (desk) offerPhone();
  $('r-chat').onclick = () => pickFiles('chatfile', (list) => readFiles(list));
  $('r-photos').onclick = () => pickFiles('files', (list) => readFiles(list));
  $('r-sample').onclick = () => readSample();
  $('r-plan').onclick = () => go.plan();
};

/** The chat itself lies on the phone, so a stamp takes you there. */
const offerPhone = () => {
  const link = forPhone();
  const box = document.createElement('aside');
  box.className = 'tophone';
  box.dataset.link = link;
  box.innerHTML = `<p>${t('toPhone')}</p>`;
  box.append(stampOf(qrCode(link), colourAt(1)));
  document.body.append(box);
};
const paste = async () => {
  let text;
  try {
    text = await navigator.clipboard.readText();
  } catch {
    return toast(t('pasteKeys', APPLE ? '⌘ V' : t('ctrlV')));
  }
  readText(text);
};
/** Copied messages. WhatsApp Web puts name and time in front of each one, as soon as there are several. */
const readText = (text) => {
  if (openChat(text)) return;
  toast(t('pasteBad'), { ms: 7000 });
  if (S.view !== 'read' || !document.querySelector('.ask')) showRead();
};

const readSample = () => {
  step('example');
  const x = SAMPLE[lang];
  const messages = parse(x.text, sampleClock);
  const files = messages.filter((m) => m.file).map((m) => ({ name: m.file, src: 'demo/' + m.file, bytes: null }));
  // The sample shows its result, but keeps nothing.
  readMessages({ messages, files, me: x.me, to: x.to, sample: true });
};

/** Everything somebody drops or shares at once: a chat with its attachments, photos, or both. */
export const readFiles = async (list) => {
  const chats = list.filter((f) => /\.(zip|txt|json)$/i.test(f.name) || /zip|text\/plain|json/.test(f.type));
  const images = list.filter((f) => isImage(f));
  if (!chats.length) {
    if (images.length) return readPhotos(images);
    toast(t('chatBad'));
    return showRead();
  }
  toast(t('chatReading'), { hold: true });
  const [chat] = chats;
  let text = '';
  let files = [];
  try {
    if (/\.zip$/i.test(chat.name) || /zip/.test(chat.type)) {
      files = await unzip(chat);
      const named = (pattern) => files.find((f) => pattern.test(f.name));
      const entry = named(/_chat\.txt$/i) || named(/\.txt$/i) || named(/^(?:result|message_1)\.json$/i);
      text = new TextDecoder().decode(await entry.bytes());
    } else {
      text = await chat.text();
      // Android hands over the text and the attachments side by side.
      files = list
        .filter((f) => f !== chat)
        .map((f) => ({ name: f.name, bytes: async () => new Uint8Array(await f.arrayBuffer()) }));
    }
  } catch {
    toast(t('chatBad'));
    return showRead();
  }
  if (openChat(text, { files, images, name: chat.name })) return;
  toast(t('chatNone'));
  showRead();
};
/** Starts with the messages in `text`, or returns false if there are none. */
const openChat = (text, { files = [], images = [], name = '' } = {}) => {
  let messages = [];
  try {
    messages = /^\s*\{/.test(text) ? parseJson(text) : parse(text);
  } catch {}
  if (!messages.length) return false;
  hideToast();
  let before = null;
  try {
    before = localStorage.getItem(ME);
  } catch {}
  // Photos that do not belong to the chat get their turn afterwards, when it is known where you were.
  const sent = new Set(messages.map((m) => m.file));
  const rest = images.filter((f) => !sent.has(f.name));
  const title = chatName(name) || messages.title;
  const me = whoAmI(messages, title, before);
  const ready = (name) => {
    try {
      localStorage.setItem(ME, name);
    } catch {}
    const all = people(messages);
    const to = all.length === 2 ? all.find((p) => p !== name) : title || t('theGroup');
    readMessages({ messages, files, me: name, to, ready, rest });
  };
  if (me) ready(me);
  else whoAreYou(messages, ready, title);
  return true;
};

const whoAreYou = (messages, ready, title) => {
  // On an iPhone the group itself "says" who joined and left.
  const all = people(messages);
  const names = all.filter((name) => all.length < 3 || name !== title).slice(0, 40);
  enter(`<div class="ask"><h1>${t('whoAreYou')}</h1><p class="sub">${t('whoWhy', number(messages.length))}</p>
    <div class="who">${names.map((p, i) => `<button data-w="${i}">${esc(p)}</button>`).join('')}</div>
    <p class="note"><button class="t" id="r-no">${t('cancel')}</button></p></div>`);
  wholeGlobe();
  $('r-no').onclick = () => go.home();
  $$('[data-w]').forEach((b) => (b.onclick = () => ready(names[b.dataset.w])));
};

/* ---------- 2. Reading ---------- */
let index = null;
const readMessages = async ({ messages, files, me, to, ready = null, rest = [], sample = false }) => {
  const mine = (job = { messages, files, me, to, ready, rest, sample, extra: [] });
  enter(
    `<div class="count"><h1><b id="r-n">0</b> ${t('messagesRead')}</h1><p class="sub">${t('stillReading')}</p></div>`,
    'flowing',
  );
  wholeGlobe();
  const cities = await allCities();
  if (mine !== job) return;
  if (!cities.length) {
    toast(t('mapBad'));
    return go.home();
  }
  index ??= indexPlaces(cities);
  mine.cities = cities;
  // A long chat keeps the processor busy for a moment, so let the page show up first.
  await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
  if (mine !== job) return;
  if (!sample) step('read');
  look();
  if (!mine.trips.length && rest.length) return readPhotos(rest);
  await loadPictures(mine);
  if (mine !== job) return;
  await countAndFlow(mine);
  if (mine !== job) return;
  showFound();
};
/** Works out the trips. Runs again when somebody adds a place the chat never named. */
const look = () => {
  const { messages, me, files, cities, sample, extra } = job;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/').pop().replace(/_/g, ' ');
  const origin = cities.find((c) => c.name === zone || c.en === zone);
  const result = assemble({
    messages,
    me,
    index,
    known: sample ? [] : ownMoments().map((m) => ({ m, u: utc(m) })),
    extra,
    nameOf: (lat, lon) => nearestIn(cities, lat, lon),
    origin: origin ? [origin.lon, origin.lat] : null,
  });
  job.result = result;
  job.trips = fromChat(result, files);
  if (sample && job.trips[0]) {
    const { trip: name, colour } = demoMoments().find((m) => m.id === 'demo-j1');
    Object.assign(job.trips[0], { name, colour });
  }
};
/** Small previews of all photos. The first ones are waited for, the others appear one after the other. */
const loadPictures = async (mine, first = 6) => {
  const asked = (mine.questions || []).flatMap((q) => q.slice(0, 6)).map((p) => Object.assign(p, { blob: async () => p.file }));
  const wanted = [...asked, ...mine.trips.flatMap((x) => x.moments.flatMap((m) => m.photos))].filter((p) => !p.url && !p.gone);
  const load = async (p) => {
    try {
      p.url = await preview(await p.blob());
    } catch {
      p.gone = true;
    }
  };
  await Promise.all(wanted.slice(0, first).map(load));
  (async () => {
    for (let i = first; i < wanted.length && mine === job; i++) {
      await load(wanted[i]);
      if (i % 4 === 0 || i === wanted.length - 1) redrawPictures();
    }
  })();
};

const said = (m) => m.options.find((x) => x.on)?.text;
const countAndFlow = async (mine) => {
  const { messages, me, trips } = mine;
  const all = trips
    .flatMap((x) => asMoments(x).map((view, i) => ({ view, text: said(x.moments[i]), u: utc(view) })))
    .filter((x) => x.text);
  // At most seven, spread over everything that was found.
  const every = Math.max(1, all.length / 7);
  const kept = all.filter((_, i) => Math.floor(i / every) !== Math.floor((i - 1) / every)).slice(0, 7);
  // Somebody may look over your shoulder: nothing private runs across the screen.
  const harmless = (x) => x.text && x.text.length < 90 && !judge(x.text).secret;
  const rows = [];
  const shown = new Set(kept.flatMap((k) => k.text.split('\n')));
  kept.forEach((k, i) => {
    // Two everyday messages from around that time, none of them twice.
    const near = messages
      .filter(
        (x) => x.who === me && Math.abs(x.u - k.u) < 48 * HOUR && harmless(x) && !shown.has(x.text) && !k.text.includes(x.text),
      )
      .sort((a, b) => Math.abs(a.u - k.u) - Math.abs(b.u - k.u))
      .filter((x) => !shown.has(x.text) && shown.add(x.text))
      .slice(0, 2);
    near.push(k);
    near.sort((a, b) => a.u - b.u);
    rows.push(...near.map((x) => ({ text: x.text, who: '', stop: x === k ? i : -1 })));
  });
  const counter = $('r-n');
  // The first time there is time to read along. After that it is brief.
  const seconds = kept.length * (flag(READ) && !mine.sample ? 0.5 : 1.25);
  if (!mine.sample) setFlag(READ, true);
  const begin = performance.now();
  const count = (now) => {
    if (mine !== job || !counter.isConnected) return;
    const f = Math.min(1, (now - begin) / ((seconds + 1) * 1000));
    counter.textContent = number(Math.round(messages.length * (1 - (1 - f) ** 3)));
    if (f < 1) requestAnimationFrame(count);
  };
  if (still) counter.textContent = number(messages.length);
  else requestAnimationFrame(count);
  if (!kept.length) return new Promise((resolve) => setTimeout(resolve, still ? 0 : 700));
  const moments = kept.map((k) => k.view);
  await runRiver({
    rows,
    moments,
    k: Math.max(1.6, Math.min(4, zoomFor(moments))),
    seconds,
    lead: 1.5,
    focus: small() ? 0.78 : 0.5,
    leave: t('skip'),
  });
};

/* ---------- 3. What was found ---------- */
const reasons = (x) =>
  x.why
    .slice(0, 3)
    .map((w) => t('why_' + w))
    .join(', ');
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const momentCard = (m, id) => {
  const on = m.options.filter((x) => x.on);
  const others = m.options.length;
  const quote = on.map((x) => `<blockquote>${esc(x.text)}</blockquote>`).join('');
  const clue =
    m.clue && !on.some((x) => x.text.includes(m.clue))
      ? `<p class="clue">${t('clue', esc(m.clue))}</p>`
      : m.spot
        ? `<p class="clue">${t('sharedSpot')}</p>`
        : '';
  return `<article class="card found ${m.off ? 'off' : ''}" data-m="${id}">
    <div class="body"><div class="title"><h2><button class="place" data-place="${id}" aria-label="${t('changePlace', esc(m.place))}">${esc(m.place)}</button></h2><button class="out" data-off="${id}">${t(m.off ? 'takeBack' : 'leaveOut')}</button></div>
    <p class="when">${esc(date(m.t, { weekday: 'long', day: 'numeric', month: 'long' }))}${hasTime(m) ? `, ${esc(t('clock', m.t.slice(11, 16)))}` : ''}</p>${clue}
    <div class="move" hidden></div>
    ${m.photos.length ? `<div class="strip">${strip(m.photos)}</div>` : ''}${quote}
    ${on[0] ? `<p class="because">${t('whyThis')} ${esc(upper(reasons(on[0])))}.</p>` : ''}
    ${m.voice ? `<p class="because">${t('withVoice')}</p>` : ''}
    ${others > 1 || (others && !on.length) ? `<button class="t" data-more="${id}" aria-expanded="false">${t('otherMessages', others)}</button><div class="picks" hidden></div>` : ''}</div></article>`;
};
const strip = (photos) => {
  const good = photos.filter((p) => !p.gone);
  const more = good.length > 6 ? `<i>+${good.length - 6}</i>` : '';
  const images = good.slice(0, 6).map((p) => `<img alt="" src="${esc(p.url || 'data:,')}">`);
  return images.join('') + more;
};
const redrawPictures = () => {
  $$('.found').forEach((card) => {
    const box = card.querySelector('.strip');
    if (box) box.innerHTML = strip(momentOf(card.dataset.m).photos);
  });
  $$('.question').forEach((card, i) => (card.querySelector('.strip').innerHTML = strip(job.questions[i])));
};
const momentOf = (id) => {
  const [i, j] = id.split(':').map(Number);
  return job.trips[i].moments[j];
};
const span = (trip) => {
  const ms = trip.moments;
  const from = ms[0].t;
  const to = ms.at(-1).t;
  const long = { day: 'numeric', month: 'long', year: 'numeric' };
  const days =
    from.slice(0, 10) === to.slice(0, 10)
      ? date(from, long)
      : `${date(from, from.slice(0, 7) === to.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })}${lang === 'de' && from.slice(0, 7) === to.slice(0, 7) ? '.' : ''} ${t('until')} ${date(to, long)}`;
  return `${days}, ${t('stops', new Set(ms.map((m) => m.place)).size)}`;
};

const showFound = (at = 0) => {
  const { trips, messages, questions = [], sample } = job;
  const title =
    trips.length || questions.length
      ? messages
        ? t('foundIn', trips.length, number(messages.length))
        : t('foundPhotos', job.count)
      : t('foundNothing');
  const why = trips.length
    ? t(messages ? 'foundWhy' : 'foundPhotosWhy')
    : questions.length
      ? ''
      : t(messages ? 'foundNothingWhy' : 'noDates');
  enter(
    `<header class="result"><h1>${title}</h1><p class="sub">${why}</p>${messages && !sample && people(messages).length > 1 ? `<p class="note">${t('readAs', esc(job.me))} <button class="t" id="r-who">${t('notMe')}</button></p>` : ''}</header>
    ${questions.map(questionCard).join('')}
    ${trips
      .map(
        (
          trip,
          i,
        ) => `<section class="trial ${trip.on ? '' : 'off'}" data-t="${i}"><div class="name"><input value="${esc(trip.name)}" maxlength="80" aria-label="${t('tripName')}" ${trip.joins || sample ? 'readonly' : ''}><button class="out" data-trip="${i}">${t(trip.on ? 'leaveOut' : 'takeBack')}</button></div><p class="when">${esc(span(trip))}${trip.joins ? `. ${t('joins')}` : ''}</p>${trip.guess ? `<p class="guess">${t('guess', esc(trip.moments[0].place))}</p>` : ''}
        ${trip.moments.map((m, j) => momentCard(m, `${i}:${j}`)).join('')}</section>`,
      )
      .join('')}
    ${messages && !sample ? missingForm() : ''}
    <div class="foot">${trips.length ? `<button class="go" id="r-keep"></button>` : `<button class="go" id="r-again">${t(messages ? 'otherChat' : 'otherPhotos')}</button>`}<button class="t" id="r-no">${t('cancel')}</button></div>`,
    'result-view',
  );
  $('r-no').onclick = () => go.home();
  if ($('r-again')) $('r-again').onclick = () => pickFiles(messages ? 'chatfile' : 'files', (list) => readFiles(list));
  if ($('r-keep')) $('r-keep').onclick = keep;
  if ($('r-who')) $('r-who').onclick = () => whoAreYou(messages, job.ready);
  updateKeep();
  $$('.found').forEach(bindCard);
  $$('[data-trip]').forEach((b) => {
    b.onclick = () => {
      const trip = trips[b.dataset.trip];
      trip.on = !trip.on;
      b.textContent = t(trip.on ? 'leaveOut' : 'takeBack');
      b.closest('.trial').classList.toggle('off', !trip.on);
      updateKeep();
    };
  });
  $$('.name input').forEach((input, i) => (input.oninput = () => (trips[i].name = input.value.trim() || trips[i].name)));
  $$('.question').forEach((box, i) => bindQuestion(box, questions[i]));
  bindMissing();
  if (!trips.length) return wholeGlobe();
  watching = null;
  $('panel').scrollTop = at;
  watch();
};
const updateKeep = () => {
  const button = $('r-keep');
  if (!button) return;
  const n = job.trips.filter((x) => x.on && x.moments.some((m) => !m.off)).length;
  button.textContent = t(job.sample ? 'keepSample' : 'keepTrips', n);
  button.disabled = !n;
};

const bindCard = (card) => {
  const id = card.dataset.m;
  const m = momentOf(id);
  const redo = () => {
    const holder = document.createElement('div');
    holder.innerHTML = momentCard(m, id);
    const next = holder.firstElementChild;
    if (card.classList.contains('on')) next.classList.add('on');
    card.replaceWith(next);
    bindCard(next);
    updateKeep();
    return next;
  };
  card.querySelector('[data-off]').onclick = () => {
    m.off = !m.off;
    redo().querySelector('[data-off]').focus({ preventScroll: true });
  };
  card.querySelector('[data-place]').onclick = () => {
    const box = card.querySelector('.move');
    box.hidden = !box.hidden;
    if (box.hidden) return;
    box.innerHTML = placeField('', 'whereElse');
    bindPlaceField(box, {
      onPick: async (p) => {
        Object.assign(m, { place: p.name, lat: p.lat, lon: p.lon, country: p.country, clue: null });
        const at = Date.parse(m.t + ':00Z') - m.o * HOUR;
        const { o, z } = await timeAt(p.lat, p.lon, m.t);
        // A message keeps the instant it was sent, the clock on the wall changes.
        if (m.options.length) m.t = new Date(at + o * HOUR).toISOString().slice(0, 16);
        Object.assign(m, { o, z });
        const y = $('panel').scrollTop;
        showFound(y);
      },
    }).focus();
  };
  const more = card.querySelector('[data-more]');
  if (!more) return;
  more.onclick = () => {
    const box = card.querySelector('.picks');
    box.hidden = !box.hidden;
    more.setAttribute('aria-expanded', !box.hidden);
    more.textContent = t(box.hidden ? 'otherMessages' : 'done', m.options.length);
    if (box.hidden) return redo();
    box.innerHTML = m.options
      .map(
        (x, i) => `<button data-x="${i}" aria-pressed="${x.on}"><i></i><time>${x.w}</time><span>${esc(x.text)}</span></button>`,
      )
      .join('');
    box.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const x = m.options[b.dataset.x];
        x.on = !x.on;
        b.setAttribute('aria-pressed', x.on);
      };
    });
  };
};

/* Photos without a place: one question for each stretch of days */
const questionCard = (photos) => {
  const from = date(photos[0].t, { day: 'numeric', month: 'long', year: 'numeric' });
  return `<article class="question"><h2>${t('whereWasThis')}</h2><p class="when">${esc(from)}, ${t('photosN', photos.length)}</p>
    <div class="strip">${strip(photos)}</div>${placeField('', 'where')}</article>`;
};
const bindQuestion = (box, photos) =>
  bindPlaceField(box, {
    onPick: async (p) => {
      job.questions = job.questions.filter((q) => q !== photos);
      job.placed.push(...photos.map((x) => ({ ...x, lat: p.lat, lon: p.lon })));
      const { trips } = await fromPhotos(job.placed);
      Object.assign(job, { trips });
      showFound();
      loadPictures(job, 0);
    },
  });

/* A trip the chat never named */
const missingForm = () => `<form class="missing"><h2>${t('missing')}</h2><p>${t('missingWhy')}</p>
  <div class="line">${t('wasIn')} ${placeField('', 'where')} ${t('from')} <input type="date" name="from" aria-label="${t('from')}"> ${t('until')} <input type="date" name="to" aria-label="${t('until')}"></div>
  <button class="soft">${t('lookAgain')}</button></form>`;
const bindMissing = () => {
  const form = document.querySelector('.missing');
  if (!form) return;
  let place = null;
  bindPlaceField(form, { onPick: (p) => (place = p), onType: () => (place = null) });
  form.onsubmit = (e) => {
    e.preventDefault();
    const from = form.elements.from.value;
    const to = form.elements.to.value || from;
    if (!place || !from) return toast(t('missingBad'));
    job.extra.push({ place, from, to: to < from ? from : to });
    const before = job.trips.length;
    look();
    loadPictures(job);
    showFound();
    toast(t(job.trips.length > before ? 'missingFound' : 'missingNone'));
  };
};

/* The globe follows what somebody is looking at */
let watching = null;
let shownTrip = null;
const watch = () => {
  const feed = $('panel');
  const cards = $$('.found');
  const line = feed.clientHeight * 0.42;
  const focus = () => {
    if (S.view !== 'read' || !job || !cards[0]?.isConnected) return;
    const y = feed.scrollTop + line;
    const card = $$('.found').reduce((a, b) =>
      Math.abs(b.offsetTop + b.offsetHeight / 2 - y) < Math.abs(a.offsetTop + a.offsetHeight / 2 - y) ? b : a,
    );
    const id = card.dataset.m;
    if (id === watching) return;
    watching = id;
    $$('.found').forEach((c) => c.classList.toggle('on', c === card));
    const [i, j] = id.split(':').map(Number);
    if (shownTrip?.of !== job.trips[i]) {
      const ms = asMoments(job.trips[i]);
      shownTrip = { of: job.trips[i], ms, colour: colourAt(ms[0].colour), curve: curveThrough(ms), k: zoomFor(ms) };
    }
    scene.trip = shownTrip;
    scene.index = j;
    const at = positionAt(shownTrip, j, utc);
    scene.at = at;
    scene.clock = at.time;
    layout();
    setFollow(() => ({ lon: at.ll[0], lat: at.ll[1], k: at.k }), 1100);
  };
  feed.onscroll = focus;
  shownTrip = null;
  focus();
};

/* ---------- 4. Keeping it ---------- */
const keep = async () => {
  const mine = job;
  const { trips, to, sample, rest = [] } = mine;
  const button = $('r-keep');
  button.disabled = true;
  $('panel').onscroll = null;
  // The words that can be seen fly to where they belong.
  const box = $('panel').getBoundingClientRect();
  const seen = $$('.found:not(.off) blockquote').filter((q) => {
    const r = q.getBoundingClientRect();
    return r.bottom > box.top + 60 && r.top < box.bottom - 90 && !q.closest('.trial').classList.contains('off');
  });
  const landing = Promise.all(
    seen.slice(0, 4).map(async (q, i) => {
      await new Promise((resolve) => setTimeout(resolve, still ? 0 : i * 160));
      const m = momentOf(q.closest('.found').dataset.m);
      return dissolve(q, () => onScreen(point(m)), { colour: shownTrip?.colour });
    }),
  );
  document.body.classList.add('landing');
  if (sample) {
    await landing;
    S.showDemo = true;
    go.trip(trips[0].name, 0);
    return toast(t('sampleDone'), { ms: 9000, here: true, action: { label: t('nowYours'), run: () => go.read() } });
  }
  const [{ done, bad, first }] = await Promise.all([
    keepTrips(trips, to, (n, all) => all > 6 && (button.textContent = t('keeping', n, all))),
    landing,
  ]);
  if (!first) {
    document.body.classList.remove('landing');
    return showFound();
  }
  step('keep');
  const kept = trips.filter((x) => x.on && x.moments.some((m) => !m.off));
  leaveRead();
  if (rest.length) go.read({ files: rest });
  else if (kept.length > 1) go.home();
  else go.trip(first.trip, 0);
  const where = S.solo ? (forgetful() ? 'keptSafari' : 'keptWhere') : 'keptPrivate';
  toast([t('kept', done), t(where), bad && t('keptBad', bad)].filter(Boolean).join(' '), {
    ms: 9000,
    here: true,
    action: S.solo ? { label: t('backup'), run: saveBackup } : null,
  });
};

/* ---------- Photos ---------- */
const readPhotos = async (files) => {
  const mine = (job = { messages: null, count: files.length, to: '', extra: [], questions: [], placed: [] });
  enter(
    `<div class="count"><h1><b id="r-n">0</b> ${t('photosRead')}</h1><p class="sub">${t('stillReadingPhotos')}</p></div>`,
    'flowing',
  );
  wholeGlobe();
  const photos = [];
  for (const f of files) {
    photos.push(await readPhoto(f));
    if (mine !== job) return;
    $('r-n').textContent = number(photos.length);
  }
  const { trips, questions, dateless } = await fromPhotos(photos);
  if (mine !== job) return;
  Object.assign(job, { trips, questions, placed: photos.filter((p) => p.t && p.lat !== null) });
  // Nothing to sort by: let them set place and time by hand.
  if (!trips.length && !questions.length) return go.write({ files });
  await loadPictures(mine, 12);
  if (mine !== job) return;
  showFound();
  if (dateless) toast(t('dateless', dateless));
};

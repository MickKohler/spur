// A whole trip at once: its name and all its stops, one below the other. For new trips and for those you already have.
import { $, $$, esc, focusTitle, panel, pickFiles, small, toast } from './dom.js';
import { S, hasTime, trips } from './state.js';
import { centre, curveThrough, goal, layout, redraw, scene, setFollow, setTap, stopFlight, zoomFor } from './globe.js';
import { clock, hush, playVoice, startRecording, waveform } from './audio.js';
import { allCities, nameNear, search, timeAt } from './places.js';
import { bindPlaceField, placeField } from './placefield.js';
import { isImage, readPhoto, shrink } from './photos.js';
import { photoSrc, removeSoon, save, storePhoto, tripNameTaken } from './storage.js';
import { colourAt, colourFor } from './light.js';
import { t } from './i18n.js';
import { current } from './trip.js';
import { go } from './router.js';
import { townsAround } from './towns.js';
import { layThread, pullThread } from './thread.js';

const DRAFT = 'spur-plan';
let plan = null; // { before: name of the trip that is edited, name, rows, gone, from, active }
let recording = null;

/** A stop on the page. `old` is the moment it was before, `timed` means somebody chose the date. */
const rowOf = (m = {}) => ({
  old: m.id ? m : null,
  place: m.place || '',
  lat: m.lat ?? null,
  lon: m.lon ?? null,
  t: m.t || '',
  o: m.o ?? null,
  timed: !!m.t,
  text: m.text || '',
  msg: m.msg || null,
  chat: m.chat || [],
  photos: (m.photos || []).map((id) => ({ id })),
  voice: m.voice || null,
});
const isEmpty = (r) => !r.place.trim() && r.lat === null && !r.text.trim() && !r.photos.length && !r.voice;
/** The day after the last stop. Whoever is still on the way means today. */
const nextDay = (last) => {
  const day = (ms) => new Date(ms).toISOString().slice(0, 10) + 'T12:00';
  const next = Date.parse(last.slice(0, 10) + 'T00:00Z') + 864e5;
  const now = Date.now() - new Date().getTimezoneOffset() * 6e4;
  return day(now - next > -864e5 && now - next < 10 * 864e5 ? now : next);
};

/* ---------- A new trip survives closing the page by accident ---------- */
let draftTimer;
const keepDraft = () => {
  if (!plan || plan.before) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (!plan) return;
    const rows = plan.rows.filter((r) => !isEmpty(r)).map(({ place, lat, lon, t, text }) => ({ place, lat, lon, t, text }));
    try {
      if (rows.length || plan.name.trim()) localStorage.setItem(DRAFT, JSON.stringify({ name: plan.name, rows }));
      else localStorage.removeItem(DRAFT);
    } catch {}
  }, 300);
};
const dropDraft = () => {
  clearTimeout(draftTimer);
  try {
    localStorage.removeItem(DRAFT);
  } catch {}
};
const savedDraft = () => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT));
  } catch {
    return null;
  }
};

/* ---------- The view ---------- */
/** options: { name } of the trip to edit, { add } to begin with another stop. */
export const showPlan = ({ name = null, add = false } = {}) => {
  hush();
  stopFlight();
  const from = S.view === 'trip' ? current() : null;
  const trip = name && trips().find((x) => x.name === name);
  const draft = trip ? null : savedDraft();
  const rows = (trip ? trip.ms : draft?.rows || []).map(rowOf);
  plan = { before: trip ? name : null, name: trip ? name : draft?.name || '', rows, gone: [], from, active: 0 };
  if (!rows.length) rows.push(rowOf());
  else if (trip && from) plan.active = Math.min(rows.length - 1, Math.max(0, from.index));
  S.view = 'plan';
  document.body.className = 'write plan pick';
  $('dial').hidden = true;
  $('plus').hidden = true;
  scene.pin = null;
  allCities();
  render();
  layout();
  showOnMap();
  setTap((ll) => tapped({ lat: +ll[1].toFixed(4), lon: +ll[0].toFixed(4) }));
  if (add) addRow();
  else if (trip) (focusTitle(), reveal(plan.active));
  else if (!small()) $('p-name').focus({ preventScroll: true });
};
export const leavePlan = () => {
  recording?.stop();
  recording = null;
  plan = null;
  grown.disconnect();
};

/** The stops as the map wants them: in order of time, those without a date where they stand on the page. */
const onMap = () => {
  let last = '';
  return plan.rows
    .map((r, i) => ({ r, i, at: (last = r.t || last) }))
    .filter(({ r }) => r.lat !== null)
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i))
    .map(({ r, i }) => ({ id: `plan:${i}`, row: i, place: r.place, lat: r.lat, lon: r.lon, photos: [] }));
};
const colourNow = (ms = onMap()) =>
  trips().find((x) => x.name === plan.before)?.colour ?? colourAt(colourFor(plan.name.trim() || ms[0]?.place || ''));
/** The same thread as when looking at the trip. It takes on colour stop by stop, as far as the places are known. */
const lay = () => {
  if (!plan || !$('p-add')) return;
  layThread($('panel'), $$('.stop'), { ms: plan.rows, colour: colourNow() }, $('p-add'), (i) => {
    reveal(i, true);
    $$('.stop')[i].querySelector('input').focus({ preventScroll: true });
  });
  const open = plan.rows.findIndex((r) => r.lat === null);
  pullThread(open < 0 ? plan.rows.length - 1 : open - 1, plan.active);
};
// Photos and long texts move everything below them.
const grown = new ResizeObserver(lay);
const showOnMap = () => {
  lay();
  const ms = onMap();
  scene.trips = [];
  scene.shown = Infinity;
  if (!ms.length) {
    scene.trip = scene.at = null;
    setFollow(() => ({ lon: 8, lat: 26, k: 1 }), 900);
    return redraw();
  }
  const c = centre(ms);
  const colour = colourNow(ms);
  const k = Math.min(90, zoomFor(ms) * (small() ? 0.6 : 0.9));
  const shown = (scene.trip = { name: 'plan', ms, colour, curve: curveThrough(ms), k, towns: scene.trip?.towns });
  townsAround(ms, k * goal.r).then((towns) => ((shown.towns = towns), redraw()));
  scene.at = { ll: [ms.at(-1).lon, ms.at(-1).lat], i: ms.length - 1, f: 0, k };
  scene.index = ms.findIndex((m) => m.row === plan.active);
  scene.clock = Date.UTC(2026, 5, 21, 12) - scene.at.ll[0] * 24e4; // noon there, so that the page keeps still while somebody writes
  setFollow(() => ({ lon: c[0], lat: c[1], k }), 900);
  redraw();
};

const rowHtml = (r, i) => `<section class="stop" data-r="${i}" aria-label="${t('stopN', i + 1)}">
    <div class="line first"><span class="p-where">${placeField(r.place)}</span><button type="button" class="out" data-do="remove">${t('off2')}</button></div>
    <div class="line slim">${t('at')} <input type="date" data-k="day" value="${r.t.slice(0, 10)}" aria-label="${t('day')}"> ${t('atTime')} <input type="time" data-k="hour" value="${r.t && hasTime(r) ? r.t.slice(11, 16) : ''}" aria-label="${t('hour')}"></div>
    <textarea data-k="text" aria-label="${t('diary')}" placeholder="${t('tell')}">${esc(r.text)}</textarea>
    <div class="extras"></div>
    <div class="acts"><button type="button" class="t" data-do="photos">${t('addPhoto')}</button><button type="button" class="t" data-do="record">${t('record')}</button></div></section>`;

const render = () => {
  panel(`<form id="form" class="planner" autocomplete="off"><h1>${t(plan.before ? 'editTrip' : 'newTrip')}</h1>
    ${plan.before ? '' : `<p class="sub">${t('planWhy')}</p>`}
    <input id="p-name" value="${esc(plan.name)}" placeholder="${t('tripName')}" aria-label="${t('tripName')}" maxlength="80">
    <div id="p-stops"></div>
    <button type="button" class="t" id="p-add">${t('addStop')}</button>
    <div class="foot"><button class="go" id="p-save">${t('keepTrip')}</button><button type="button" class="t" id="p-no">${t('cancel')}</button></div></form>`);
  renderRows();
  grown.disconnect();
  grown.observe($('p-stops'));
  $('p-name').oninput = (e) => {
    plan.name = e.target.value;
    keepDraft();
  };
  $('p-add').onclick = () => addRow();
  $('p-no').onclick = () => {
    const { from } = plan;
    dropDraft();
    leavePlan();
    if (from) go.trip(from.name, from.index);
    else go.home();
  };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
};
const renderRows = () => {
  $('p-stops').innerHTML = plan.rows.map(rowHtml).join('');
  $$('.stop').forEach((box, i) => bindRow(box, plan.rows[i]));
};
const boxOf = (row) => $$('.stop')[plan.rows.indexOf(row)];
const reveal = (i, always = false) => {
  const box = $$('.stop')[i];
  if ((i > 0 || always) && box) $('panel').scrollTop = box.offsetTop - 40;
};

const bindRow = (box, row) => {
  const at = () => plan.rows.indexOf(row);
  box.addEventListener('focusin', () => {
    if (plan.active === at()) return;
    plan.active = at();
    showOnMap();
  });
  bindPlaceField(box.querySelector('.p-where'), {
    onType: (text) => {
      // Another name is another place, unless it was put on the map by hand.
      Object.assign(row, { place: text, ...(row.old || row.byHand ? {} : { lat: null, lon: null }) });
      keepDraft();
    },
    onPick: (p) => setPlace(row, p),
  });
  const field = (key) => box.querySelector(`[data-k=${key}]`);
  const time = () => {
    const day = field('day').value;
    Object.assign(row, { t: day ? `${day}T${field('hour').value || '12:00'}` : '', o: null, timed: !!day });
    keepDraft();
    showOnMap();
  };
  field('day').onchange = field('hour').onchange = time;
  field('text').oninput = (e) => {
    row.text = e.target.value;
    keepDraft();
  };
  const actions = {
    remove: () => {
      const i = at();
      if (row.old) plan.gone.push(row.old);
      plan.rows.splice(i, 1);
      if (!plan.rows.length) plan.rows.push(rowOf());
      plan.active = Math.max(0, i - 1);
      renderRows();
      keepDraft();
      showOnMap();
      $('p-add').focus({ preventScroll: true });
    },
    photos: () => pickFiles('files', (files) => addPhotos(files, row)),
    record: () => record(row),
  };
  box.querySelectorAll('[data-do]').forEach((b) => (b.onclick = actions[b.dataset.do]));
  showExtras(row);
};

const addRow = (place = null) => {
  // The stop before gives a date to start from.
  const last = plan.rows
    .map((r) => r.t)
    .filter(Boolean)
    .sort()
    .at(-1);
  const row = rowOf();
  if (last) row.t = nextDay(last);
  plan.rows.push(row);
  plan.active = plan.rows.length - 1;
  renderRows();
  if (place) return setPlace(row, place);
  reveal(plan.active);
  boxOf(row).querySelector('input').focus({ preventScroll: true });
  return row;
};
const setPlace = async (row, { name = '', lat, lon, o = null, byHand = false }) => {
  Object.assign(row, { lat, lon, o, byHand });
  if (name) row.place = name;
  else if (!row.place.trim()) {
    row.place = (await nameNear(lat, lon)) || t('underway');
    if (!plan?.rows.includes(row)) return;
    boxOf(row).querySelector('input').value = row.place;
  }
  keepDraft();
  showOnMap();
};
/** A tap on the map fills the stop that still has no place, or adds another one. */
const tapped = (place) => {
  const row = plan.rows.find((r) => r.lat === null);
  if (!row) return addRow({ ...place, byHand: true });
  row.place = '';
  plan.active = plan.rows.indexOf(row);
  setPlace(row, { ...place, byHand: true });
};

/* ---------- What belongs to a stop besides its text ---------- */
const showExtras = (row) => {
  const box = boxOf(row).querySelector('.extras');
  const quote = (text, i) =>
    `<p class="kept"><q>${esc(text)}</q> <button type="button" class="t" data-q="${i}">${t('off2')}</button></p>`;
  box.innerHTML = `${row.photos.length ? '<div class="thumbs"></div>' : ''}${row.msg ? quote(row.msg.text, 'msg') : ''}${row.chat.map((c, i) => quote(c.text, i)).join('')}${
    row.voice
      ? `<div class="p-voice">${waveform(row.voice)}<button type="button" class="t" data-q="voice">${t('removeRecording')}</button></div>`
      : ''
  }`;
  row.photos.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.off = t('off');
    b.setAttribute('aria-label', t('removePhoto'));
    b.append(Object.assign(new Image(), { src: p.id ? photoSrc(p.id) : p.url, alt: '' }));
    b.onclick = () => {
      row.photos.splice(i, 1);
      showExtras(row);
    };
    box.querySelector('.thumbs').append(b);
  });
  box.querySelectorAll('[data-q]').forEach((b) => {
    b.onclick = () => {
      hush();
      const { q } = b.dataset;
      if (q === 'msg' || q === 'voice') row[q] = null;
      else row.chat = row.chat.filter((_, i) => i !== +q);
      showExtras(row);
    };
  });
  const wave = box.querySelector('.wave');
  if (wave) wave.onclick = () => playVoice({ voice: row.voice, shared: row.old?.shared }, wave);
};
/** Photos for one stop. The first one also tells place and time, as long as nobody has filled them in. */
export const addPhotos = async (files, row = plan.rows[plan.active]) => {
  const mine = plan;
  for (const file of files.filter(isImage).slice(0, 20 - row.photos.length)) {
    try {
      const info = await readPhoto(file);
      const blob = await shrink(file);
      if (mine !== plan || !plan.rows.includes(row)) return;
      row.photos.push({ blob, url: URL.createObjectURL(blob) });
      showExtras(row);
      if (info.t && !row.timed) {
        Object.assign(row, { t: info.t, o: info.o, timed: true });
        const box = boxOf(row);
        box.querySelector('[data-k=day]').value = info.t.slice(0, 10);
        box.querySelector('[data-k=hour]').value = info.t.slice(11, 16);
      }
      if (info.lat !== null && row.lat === null) await setPlace(row, { lat: info.lat, lon: info.lon, o: info.o, byHand: true });
    } catch {
      toast(t('photoBad'));
    }
  }
};
const record = async (row) => {
  if (recording) return recording.stop();
  const mine = plan;
  const button = boxOf(row).querySelector('[data-do=record]');
  recording = await startRecording((levels, seconds) => (button.textContent = t('stop', clock(seconds))));
  if (!recording) return;
  button.classList.add('recnow');
  const voice = await recording.result;
  recording = null;
  if (mine !== plan) return;
  button.classList.remove('recnow');
  button.textContent = t('record');
  if (!voice || !plan.rows.includes(row)) return;
  row.voice = voice;
  showExtras(row);
};

/* ---------- Saving ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const submit = async () => {
  if (recording) return toast(t('stopFirst'));
  const mine = plan;
  const rows = mine.rows.filter((r) => r.old || !isEmpty(r));
  const stop = (key, row, selector) => {
    toast(t(key));
    const field = row ? boxOf(row).querySelector(selector) : $(selector);
    field.focus();
  };
  if (!rows.length) return stop('noStops', mine.rows[0], 'input');
  for (const r of rows) {
    if (r.lat === null && r.place.trim()) {
      const [c] = await search(r.place, 1);
      if (c) Object.assign(r, { lat: c.lat, lon: c.lon });
    }
    if (r.lat === null) return stop('noPlace', r, 'input');
    if (!r.t) return stop('noTime', r, '[data-k=day]');
  }
  rows.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  const known = rows.map((r) => r.place.trim()).filter((p) => p && p !== t('underway'));
  const [first, last] = [known[0] || t('underway'), known.at(-1) || t('underway')];
  const name = mine.name.trim() || (first === last ? first : t('tripFromTo', first, last));
  if (name !== mine.before && tripNameTaken(name)) return stop('nameTaken', null, 'p-name');
  const button = $('p-save');
  const busy = (on) => {
    button.disabled = on;
    button.textContent = t(on ? 'saving' : 'keepTrip');
  };
  busy(true);
  try {
    for (const r of rows) for (const p of r.photos) p.id ??= await storePhoto(p.blob);
  } catch (e) {
    busy(false);
    return toast(e?.message || t('uploadBad'));
  }
  for (const r of rows) {
    const time = await timeAt(r.lat, r.lon, r.t);
    const moved = !r.old || r.old.t !== r.t || r.old.lat !== r.lat || r.old.lon !== r.lon;
    const next = {
      ...(r.old || { shared: false }),
      trip: name,
      place: r.place.trim() || t('underway'),
      lat: r.lat,
      lon: r.lon,
      t: r.t,
      o: moved ? (r.o ?? time.o) : r.old.o,
      z: moved ? time.z : r.old.z,
      text: r.text.trim(),
      msg: r.msg,
      chat: r.chat,
      photos: r.photos.map((p) => p.id),
      voice: r.voice,
    };
    if (r.old && same(next, r.old)) continue;
    const saved = await save(next, r.old);
    if (!saved) return busy(false);
    r.old = saved; // should a later one fail, this one is not saved twice
  }
  const { active, rows: all, before } = mine;
  // A new trip opens at its beginning, an old one where somebody was working.
  const index = before ? Math.max(0, rows.indexOf(all[active])) : 0;
  // Should the removal be undone, the stops belong to the trip under its new name.
  const gone = [];
  for (const m of mine.gone) gone.push(name === before ? m : (await save({ ...m, trip: name }, m)) || m);
  dropDraft();
  leavePlan();
  if (gone.length) removeSoon(gone, t('tripKeptWithout', gone.length), () => go.trip(name, 0));
  go.trip(name, index);
  if (!gone.length) toast(t(S.solo ? 'tripKeptLocal' : 'tripKept'));
};

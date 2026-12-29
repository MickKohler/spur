// Einen Moment festhalten oder ändern. Der Entwurf überlebt ein versehentliches Schließen.
import { $, esc, panel, pickFiles, small, toast } from './dom.js';
import { S, ownTrips, trips, utc } from './state.js';
import { cam, flyTo, layout, scene, setPrints, setTap, stopFlight } from './globe.js';
import { clock, hush, playVoice, startRecording, waveform } from './audio.js';
import { countryName, label, nameNear, search, utcOffset, warmUp } from './places.js';
import { isImage, readPhoto, shrink } from './photos.js';
import { photoSrc, save, storePhoto } from './storage.js';
import { date, t } from './i18n.js';
import { current } from './trip.js';
import { go } from './router.js';

const DRAFT = 'spur-draft';
let draft = null;
let recording = null;

const nowLocal = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
};
let draftTimer;
const keepDraft = () => {
  if (!draft || draft.old) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (!draft) return;
    const { text, to, message, trip, place, lat, lon, o, shared, named } = draft;
    try {
      if (text.trim() || message.trim())
        localStorage.setItem(
          DRAFT,
          JSON.stringify({ text, to, message, trip, place, lat, lon, t: draft.t, o, shared, named, timed: draft.timed }),
        );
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
    return JSON.parse(localStorage.getItem(DRAFT)) || {};
  } catch {
    return {};
  }
};
export const draftSnapshot = () =>
  draft && S.view === 'write' && { ...draft, old: draft.old, photos: draft.photos.filter((p) => p.id), voice: null };

/** options: { moment } zum Ändern, { files } mit Fotos beginnen, { restore } nach einem Neuladen. */
export const showWrite = ({ moment = null, files = null, restore = null } = {}) => {
  hush();
  stopFlight();
  const from = S.view === 'trip' ? current() : null;
  const m = moment || {};
  const trip = m.trip || (from && ownTrips().some((x) => x.name === from.name) ? from.name : ownTrips()[0]?.name) || '';
  draft = restore || {
    old: moment,
    from,
    trip,
    place: m.place || '',
    lat: m.lat ?? null,
    lon: m.lon ?? null,
    t: m.t || nowLocal(),
    o: m.o ?? null,
    text: m.text || '',
    to: m.msg?.to || '',
    message: m.msg?.text || '',
    photos: (m.photos || []).map((id) => ({ id })),
    voice: m.voice || null,
    shared: m.shared || false,
    named: !!moment, // Ort von Hand gesetzt
    timed: !!moment, // Zeit von Hand oder aus einem Foto gesetzt
    ...(moment || files ? {} : savedDraft()),
  };
  S.view = 'write';
  document.body.className = 'write pick';
  $('strip').hidden = true;
  setPrints([]);
  scene.trip = scene.at = null;
  scene.trips = trips();
  scene.clock = Date.now();
  scene.pin = draft.lat === null ? null : [draft.lon, draft.lat];
  setTap((ll) => setPlace({ lat: +ll[1].toFixed(4), lon: +ll[0].toFixed(4) }, { fly: false }));
  warmUp();
  render();
  layout();
  if (scene.pin) flyTo({ lon: draft.lon, lat: draft.lat, k: 3.2 });
  else if (cam.k > 4) flyTo({ k: 1.2 });
  if (files) addPhotos(files);
  else if (!small()) $('f-text').focus({ preventScroll: true });
};

const render = () => {
  const names = ownTrips().map((x) => x.name);
  const d = draft;
  panel(`<form id="form" autocomplete="off">
    <div class="line first">${t('wasIn')} <span class="where"><input id="f-place" value="${esc(d.place)}" placeholder="${t('where')}" aria-label="${t('place')}" role="combobox" aria-expanded="false" aria-controls="f-sug" aria-autocomplete="list"><ul id="f-sug" role="listbox" hidden></ul></span><br>
      ${t('at')} <input id="f-t" type="datetime-local" value="${esc(d.t)}" aria-label="${t('when')}"><br>
      ${t('onTrip')} <input id="f-trip" value="${esc(d.trip)}" list="f-trips" placeholder="${t('tripName')}" aria-label="${t('trip')}" maxlength="80"></div>
    <datalist id="f-trips">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <textarea id="f-text" aria-label="${t('diary')}" placeholder="${t('tell')}">${esc(d.text)}</textarea>
    <div id="f-thumbs"></div><div id="f-voice"></div>
    <p class="line" id="f-msgbox" ${d.message ? '' : 'hidden'}>${t('toWhom')} <input id="f-to" value="${esc(d.to)}" placeholder="${t('whom')}" aria-label="${t('recipient')}"> ${t('iWrote')} <input id="f-mt" value="${esc(d.message)}" placeholder="${t('what')}" aria-label="${t('message')}"></p>
    <div class="acts"><button type="button" class="t" id="f-pic">${t('addPhoto')}</button><button type="button" class="t" id="f-rec">${t('record')}</button><button type="button" class="t" id="f-msg" aria-expanded="${!!d.message}">${t('addMessage')}</button></div>
    ${S.solo ? '' : `<p class="line slim">${t('whoSees')} <button type="button" class="t" id="f-see"></button>.</p>`}
    <div class="foot"><button class="go" id="f-save">${t('keep')}</button><button type="button" class="t" id="f-no">${t('cancel')}</button></div>
  </form>`);
  const bind = (id, key) => {
    $(id).oninput = (e) => {
      draft[key] = e.target.value;
      keepDraft();
    };
  };
  bind('f-text', 'text');
  bind('f-to', 'to');
  bind('f-mt', 'message');
  bind('f-trip', 'trip');
  $('f-t').oninput = (e) => {
    Object.assign(draft, { t: e.target.value, o: null, timed: true });
    keepDraft();
  };
  if ($('f-see')) {
    const show = () => ($('f-see').textContent = t(draft.shared ? 'everyone' : 'onlyMe'));
    show();
    $('f-see').onclick = () => {
      draft.shared = !draft.shared;
      show();
      keepDraft();
    };
  }
  $('f-msg').onclick = () => {
    const box = $('f-msgbox');
    box.hidden = !box.hidden;
    $('f-msg').setAttribute('aria-expanded', !box.hidden);
    if (box.hidden) draft.message = $('f-mt').value = '';
    else $('f-to').focus();
  };
  $('f-pic').onclick = () => pickFiles('files', addPhotos);
  $('f-rec').onclick = record;
  $('f-no').onclick = () => {
    const { from } = draft;
    dropDraft();
    leaveWrite();
    if (from) go.trip(from.name, from.index);
    else go.home();
  };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  placeSearch();
  showThumbs();
  showVoice();
};
export const leaveWrite = () => {
  recording?.stop();
  recording = null;
  draft = null;
};

/* ---------- Ort ---------- */
const setPlace = async (place, { fly = true } = {}) => {
  const d = draft;
  Object.assign(d, { lat: place.lat, lon: place.lon, o: place.o ?? null });
  scene.pin = [d.lon, d.lat];
  if (place.name) d.place = $('f-place').value = place.name;
  else if (!d.named) {
    d.place = (await nameNear(d.lat, d.lon)) || t('underway');
    if (d !== draft) return;
    $('f-place').value = d.place;
  }
  keepDraft();
  flyTo(fly ? { lon: d.lon, lat: d.lat, k: Math.max(cam.k, 3.2) } : {}, 1100);
};
const placeSearch = () => {
  const input = $('f-place');
  const list = $('f-sug');
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', false);
  };
  input.oninput = async () => {
    Object.assign(draft, { place: input.value, named: true });
    keepDraft();
    const query = input.value;
    const hits = await search(query);
    if (input.value !== query) return;
    list.innerHTML = hits
      .map(
        (c, i) =>
          `<li role="option"><button type="button" data-c="${i}">${esc(label(c))} <small>${esc(countryName(c.country))}</small></button></li>`,
      )
      .join('');
    list.hidden = !hits.length;
    input.setAttribute('aria-expanded', !list.hidden);
    list.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const c = hits[b.dataset.c];
        setPlace({ lat: c.lat, lon: c.lon, name: label(c) });
        close();
        input.focus();
      };
    });
  };
  const buttons = () => [...list.querySelectorAll('button')];
  input.onkeydown = (e) => {
    if (list.hidden) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      buttons()[0].click();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      buttons()[0].focus();
    } else if (e.key === 'Escape') close();
  };
  list.onkeydown = (e) => {
    const all = buttons();
    const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') (e.preventDefault(), all[Math.min(all.length - 1, i + 1)].focus());
    if (e.key === 'ArrowUp') (e.preventDefault(), (all[i - 1] || input).focus());
    if (e.key === 'Escape') (close(), input.focus());
  };
  input.onblur = () => setTimeout(() => !list.contains(document.activeElement) && close(), 200);
};

/* ---------- Fotos und Ton ---------- */
const showThumbs = () => {
  const box = $('f-thumbs');
  box.replaceChildren(
    ...draft.photos.map((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.off = t('off');
      b.setAttribute('aria-label', t('removePhoto'));
      const image = new Image();
      image.src = p.id ? photoSrc(p.id) : p.url;
      image.alt = '';
      b.append(image);
      b.onclick = () => {
        draft.photos.splice(i, 1);
        showThumbs();
      };
      return b;
    }),
  );
};
export const addPhotos = async (files) => {
  const d = draft;
  for (const file of files.filter(isImage).slice(0, 20)) {
    try {
      const info = await readPhoto(file);
      const blob = await shrink(file);
      if (d !== draft) return;
      d.photos.push({ blob, url: URL.createObjectURL(blob) });
      showThumbs();
      if (info.t && !d.timed) {
        Object.assign(d, { t: info.t, o: info.o, timed: true });
        $('f-t').value = info.t;
      }
      if (info.lat !== null && d.lat === null) await setPlace({ lat: info.lat, lon: info.lon, o: info.o });
    } catch {
      toast(t('photoBad'));
    }
  }
};
const showVoice = () => {
  const box = $('f-voice');
  const { voice } = draft;
  box.innerHTML = voice ? `${waveform(voice)}<button type="button" class="t" id="f-vx">${t('removeRecording')}</button>` : '';
  if (!voice) return;
  box.querySelector('.wave').onclick = (e) => playVoice({ voice, shared: draft.old?.shared }, e.currentTarget);
  $('f-vx').onclick = () => {
    hush();
    draft.voice = null;
    showVoice();
  };
};
const record = async () => {
  if (recording) return recording.stop();
  const d = draft;
  const button = $('f-rec');
  recording = await startRecording((levels, seconds) => {
    if (d !== draft) return;
    const recent = Array.from({ length: 60 }, (_, i) => Math.max(0.03, levels[levels.length - 60 + i] || 0));
    $('f-voice').innerHTML = waveform({ peaks: recent, dur: seconds });
    button.textContent = t('stop', clock(seconds));
  });
  if (!recording) return;
  button.classList.add('recnow');
  const voice = await recording.result;
  recording = null;
  if (d !== draft) return;
  button.classList.remove('recnow');
  button.textContent = t('record');
  if (voice) d.voice = voice;
  showVoice();
};

/* ---------- Speichern ---------- */
const submit = async () => {
  if (recording) return toast(t('stopFirst'));
  const d = draft;
  if (d.lat === null && d.place.trim()) {
    const [c] = await search(d.place, 1);
    if (c) Object.assign(d, { lat: c.lat, lon: c.lon });
  }
  const stop = (key, id) => {
    toast(t(key));
    $(id).focus();
  };
  if (d.lat === null) return stop('noPlace', 'f-place');
  if (!d.t) return stop('noTime', 'f-t');
  if (!d.text.trim() && !d.photos.length && !d.voice && !d.message.trim() && !d.old?.chat?.length)
    return stop('noContent', 'f-text');
  const button = $('f-save');
  const busy = (on) => {
    button.disabled = on;
    button.textContent = t(on ? 'saving' : 'keep');
  };
  busy(true);
  try {
    for (const p of d.photos) p.id ??= await storePhoto(p.blob);
  } catch (e) {
    busy(false);
    return toast(e?.message || t('uploadBad'));
  }
  const saved = await save(
    {
      trip: d.trip.trim() || date(d.t, { month: 'long', year: 'numeric' }),
      place: d.place.trim() || t('underway'),
      lat: d.lat,
      lon: d.lon,
      t: d.t.slice(0, 16),
      o: d.o ?? (await utcOffset(d.lat, d.lon, d.t)),
      text: d.text.trim(),
      msg: d.message.trim() ? { to: d.to.trim() || t('someone'), text: d.message.trim() } : null,
      chat: d.old?.chat || [],
      photos: d.photos.map((p) => p.id),
      voice: d.voice,
      shared: d.shared,
    },
    d.old,
  );
  if (!saved) return busy(false);
  dropDraft();
  leaveWrite();
  const ms =
    trips()
      .find((x) => x.name === saved.trip)
      ?.ms.sort((a, b) => utc(a) - utc(b)) || [];
  go.trip(
    saved.trip,
    Math.max(
      0,
      ms.findIndex((m) => m.id === saved.id),
    ),
  );
  toast(t(S.live ? (saved.shared ? 'keptShared' : 'kept') : S.solo ? 'keptLocal' : 'keptMemory'));
};

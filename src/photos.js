// Reads photos, scales them down and turns a pile of them into trips.
import { S, ownTrips } from './state.js';
import { fillPlaces, toMoments, toTrips } from './cluster.js';
import { hideToast, toast } from './dom.js';
import { nameNear, utcOffset } from './places.js';
import { save, storePhoto, tripNameTaken } from './storage.js';
import { date, t } from './i18n.js';

const loadScript = (src) =>
  new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.append(s);
  });

export const isImage = (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);

/** Time, time zone and place from the photo's metadata. */
export const readPhoto = async (file) => {
  let x = {};
  try {
    globalThis.exifr || (await loadScript('lib/exifr.umd.js'));
    const pick = ['DateTimeOriginal', 'OffsetTimeOriginal', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef'];
    x = (await globalThis.exifr.parse(file, { reviveValues: false, gps: true, pick })) || {};
  } catch {}
  const d = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(x.DateTimeOriginal || '');
  const o = /^([+-])(\d\d):(\d\d)/.exec(x.OffsetTimeOriginal || '');
  const placed = Number.isFinite(x.latitude) && Number.isFinite(x.longitude) && (x.latitude || x.longitude);
  return {
    file,
    t: d ? `${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}` : null,
    o: o ? (o[1] === '-' ? -1 : 1) * (+o[2] + o[3] / 60) : null,
    lat: placed ? x.latitude : null,
    lon: placed ? x.longitude : null,
  };
};

export const shrink = async (file) => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(Error('blob'))), 'image/jpeg', 0.84));
};

/** Runs `work` on up to four items at a time and keeps the order. A failed item becomes null. */
const inParallel = async (items, work) => {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i]).catch(() => null);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return results;
};

const nameTrip = (moments) => {
  const places = [...new Set(moments.map((m) => m.place))];
  let name = places.length === 1 ? places[0] : t(places.length === 2 ? 'tripAnd' : 'tripFromTo', places[0], places.at(-1));
  if (tripNameTaken(name)) name += ', ' + date(moments[0].t, { month: 'long', year: 'numeric' });
  for (let n = 2, base = name; tripNameTaken(name); n++) name = `${base} (${n})`;
  return name;
};
const near = (a, b, hours) => Math.abs(Date.parse(a + ':00Z') - Date.parse(b + ':00Z')) < hours * 3600e3;

/** Reads a pile of photos. Returns the name of the first trip, or { manual } if no place is known. */
export const importPhotos = async (files) => {
  const photos = [];
  for (const f of files.filter(isImage)) {
    toast(t('readingPhoto', photos.length + 1, files.length), { hold: true });
    photos.push(await readPhoto(f));
  }
  const placed = fillPlaces(photos);
  if (!placed.length) {
    toast(t('noGps'));
    return { manual: photos.map((p) => p.file) };
  }
  const groups = toMoments(placed);
  let made = 0;
  let step = 0;
  let known = 0;
  let bad = photos.length - placed.length;
  let first = null;
  for (const trip of toTrips(groups)) {
    const drafts = [];
    for (const g of trip)
      drafts.push({ g, t: g[0].t, lat: g[0].lat, lon: g[0].lon, place: (await nameNear(g[0].lat, g[0].lon)) || t('underway') });
    // If the dates fit an existing trip, everything goes there.
    const existing = ownTrips().find((x) => drafts.some((d) => x.ms.some((m) => near(m.t, d.t, 48))));
    const name = existing?.name || nameTrip(drafts);
    for (const d of drafts) {
      toast(t('makingMoment', ++step, groups.length), { hold: true });
      if (existing?.ms.some((m) => m.photos.length && m.t === d.t && Math.abs(m.lat - d.lat) < 0.01)) {
        known += d.g.length;
        continue;
      }
      const stored = await inParallel(d.g.slice(0, 20), async (p) => storePhoto(await shrink(p.file)));
      const ids = stored.filter(Boolean);
      bad += stored.length - ids.length;
      bad += Math.max(0, d.g.length - 20);
      if (!ids.length) continue;
      const o = d.g[0].o ?? (await utcOffset(d.lat, d.lon, d.t));
      const m = await save({
        trip: name,
        place: d.place,
        lat: d.lat,
        lon: d.lon,
        t: d.t,
        o,
        text: '',
        msg: null,
        chat: [],
        photos: ids,
        voice: null,
        shared: false,
      });
      if (!m) return { trip: first };
      made++;
      first ??= name;
    }
    first ??= existing?.name;
  }
  hideToast();
  toast([made && t('imported', made), bad && t('skipped', bad), known && t('known', known)].filter(Boolean).join(' '), {
    ms: 7000,
  });
  return { trip: first };
};

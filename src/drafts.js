// What was read becomes trips on trial: the page shows them, and only what stays is saved.
import { colourFor } from './light.js';
import { ownMoments } from './state.js';
import { HOUR, kilometres, offsetFor, zoneOf } from './geo.js';
import { fillPlaces, toMoments, toQuestions, toTrips } from './cluster.js';
import { voiceFromFile } from './audio.js';
import { countryName, label, nameNear, placeNear } from './places.js';
import { inParallel, shrink } from './photos.js';
import { save, storePhoto, tripNameTaken } from './storage.js';
import { date, t } from './i18n.js';

/* A trip on trial: { name, on, moments: [{ place, country, lat, lon, t, o, z, into, options, photos, voice, clue, off }] }
   photos: [{ url, blob() , asIs }], voice: { bytes() }, into: a moment you already keep */

export const nameTrip = (moments, taken = tripNameTaken) => {
  const places = [...new Set(moments.map((m) => m.place))];
  const countries = [...new Set(moments.map((m) => m.country).filter(Boolean))];
  let name;
  if (places.length === 1) [name] = places;
  else if (countries.length === 1 && places.length > 2) name = countryName(countries[0]);
  else if (places.length === 2) name = t('tripAnd', ...places);
  else if (countries.length === 2) name = t('tripAnd', ...countries.map(countryName));
  else name = t('tripFromTo', places[0], places.at(-1));
  if (taken(name)) name += ', ' + date(moments[0].t, { month: 'long', year: 'numeric' });
  for (let n = 2, base = name; taken(name); n++) name = `${base} (${n})`;
  return name;
};
const namesInUse = () => {
  const used = new Set();
  return { taken: (name) => tripNameTaken(name) || used.has(name), use: (name) => (used.add(name), name) };
};

/** Result of assemble(), files: attachments of the export as [{ name, bytes() , src }] */
export const fromChat = (result, files) => {
  const { taken, use } = namesInUse();
  const file = (name) => files.find((f) => f.name === name);
  return result.trips.map((trip) => {
    const moments = trip.moments.map((m) => ({
      place: m.into?.place ?? label(m.place),
      country: m.place.country,
      lat: m.place.lat,
      lon: m.place.lon,
      t: m.t,
      o: m.into?.o ?? m.o,
      z: zoneOf(m.place.country, m.place.lat, m.place.lon) || null,
      into: m.into,
      options: m.options,
      clue: m.into ? null : m.clue,
      spot: m.spot,
      photos: m.photos
        .map((p) => file(p.file))
        .filter(Boolean)
        .map((f) => ({ url: f.src || '', blob: async () => new Blob([await f.bytes()], { type: 'image/jpeg' }), asIs: true })),
      voice: m.voice && file(m.voice) ? { bytes: file(m.voice).bytes } : null,
    }));
    return { name: trip.joins || use(nameTrip(moments, taken)), joins: trip.joins, guess: trip.guess, on: true, moments };
  });
};

/** photos: result of readPhoto. Returns trips, and stretches of photos that nobody can place yet. */
export const fromPhotos = async (photos) => {
  const mine = ownMoments();
  const all = fillPlaces(photos, mine);
  const draft = async (g) => {
    const { lat, lon, t: time, o } = g[0];
    const near = (await placeNear(lat, lon)) || null;
    const zone = near && zoneOf(near.country, lat, lon);
    const known = mine
      .filter(
        (m) =>
          Math.abs(Date.parse(m.t + 'Z') - Date.parse(time + 'Z')) < 12 * HOUR && kilometres([m.lon, m.lat], [lon, lat]) < 20,
      )
      .sort(
        (a, b) =>
          Math.abs(Date.parse(a.t + 'Z') - Date.parse(time + 'Z')) - Math.abs(Date.parse(b.t + 'Z') - Date.parse(time + 'Z')),
      )[0];
    return {
      place: known?.place ?? ((await nameNear(lat, lon)) || t('underway')),
      country: near?.country,
      lat: known?.lat ?? lat,
      lon: known?.lon ?? lon,
      t: known?.t ?? time,
      o: known?.o ?? o ?? offsetFor(zone, time, lon),
      z: zone || null,
      into: known || null,
      options: [],
      clue: null,
      photos: g.map((p) => ({ url: p.url || '', blob: async () => p.file })),
      voice: null,
    };
  };
  const trips = [];
  const { taken, use } = namesInUse();
  for (const groups of toTrips(toMoments(all.filter((p) => p.lat !== null)))) {
    const moments = [];
    for (const g of groups) {
      const m = await draft(g);
      const same = m.into && moments.find((x) => x.into === m.into);
      if (same) same.photos.push(...m.photos);
      else moments.push(m);
    }
    const near = (a, b) => Math.abs(Date.parse(a.t + 'Z') - Date.parse(b.t + 'Z')) < 48 * HOUR;
    const joins = moments.find((m) => m.into)?.into.trip ?? mine.find((x) => moments.some((m) => near(x, m)))?.trip;
    trips.push({ name: joins || use(nameTrip(moments, taken)), joins, on: true, moments });
  }
  return { trips, questions: toQuestions(all.filter((p) => p.lat === null)), dateless: photos.filter((p) => !p.t).length };
};

/** Saves everything that is still wanted. onStep(done, all) runs along. */
export const keepTrips = async (trips, to, onStep = () => {}) => {
  const wanted = trips.filter((x) => x.on).map((x) => ({ ...x, moments: x.moments.filter((m) => !m.off) }));
  const all = wanted.reduce((n, x) => n + x.moments.length, 0);
  let done = 0;
  let bad = 0;
  let first = null;
  for (const trip of wanted) {
    for (const m of trip.moments) {
      onStep(++done, all);
      const old = m.into;
      const base = old || {
        place: m.place,
        lat: m.lat,
        lon: m.lon,
        t: m.t,
        o: m.o,
        z: m.z,
        text: '',
        msg: null,
        chat: [],
        photos: [],
        voice: null,
        shared: false,
      };
      const room = Math.max(0, 20 - base.photos.length);
      const ids = await inParallel(m.photos.slice(0, room), async (p) => storePhoto(await shrink(await p.blob(), p.asIs)));
      bad += ids.filter((id) => !id).length + Math.max(0, m.photos.length - room);
      let { voice } = base;
      if (m.voice && !voice)
        try {
          voice = await voiceFromFile(await m.voice.bytes());
        } catch {
          bad++;
        }
      const chat = m.options.filter((x) => x.on).map((x) => ({ w: x.w, to, text: x.text }));
      const saved = await save(
        {
          ...base,
          trip: trip.name,
          chat: [...(base.chat || []), ...chat],
          photos: [...base.photos, ...ids.filter(Boolean)],
          voice,
        },
        old,
      );
      if (!saved) return { done: done - 1, bad, first };
      first ??= { trip: trip.name, id: saved.id };
    }
  }
  return { done, bad, first };
};

/** The trips as the globe draws them. */
export const asMoments = (trip) =>
  trip.moments.map((m, i) => ({
    id: `draft:${trip.name}:${i}`,
    colour: trip.colour ?? colourFor(trip.name),
    place: m.place,
    lat: m.lat,
    lon: m.lon,
    t: m.t,
    o: m.o,
    photos: m.photos.map((p) => p.url).filter(Boolean),
  }));

// Shared state and the data model. A moment is a plain object:
// { id, trip, place, lat, lon, t: "2026-04-02T23:10" (local time), o: hours from UTC, z: "Asia/Tokyo",
//   text, msg, chat, photos, voice, shared, by: "Mick" (only if somebody sent it to you, "?" without a name) }
import { HOUR, kilometres } from './geo.js';
import { colourAt, colourFor } from './light.js';
import { lang } from './i18n.js';
import { sampleMoments } from './sample.js';

export const flag = (key) => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? null : v === '1';
  } catch {
    return null;
  }
};
export const setFlag = (key, on) => {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {}
};

export const S = {
  view: 'home', // home | trip | write | read | about
  owner: true,
  guest: false,
  live: false, // connected to the claude.ai database
  solo: !globalThis.claude?.use, // self-hosted, everything stays in the browser
  loading: true, // your own moments have not arrived yet
  mine: [],
  shared: [],
  local: [],
  pending: new Set(), // deleted, but can still be undone
  sent: null, // a trip that came with the link: { name, from, ms }
  seen: flag('spur-seen') === true, // the opening has been played
  showDemo: flag('spur-demo'),
  satellite: flag('spur-sat') === true,
};

export const utc = (m) => Date.parse(m.t + ':00Z') - m.o * HOUR;
export const point = (m) => [m.lon, m.lat];
const usable = (m) => Number.isFinite(m.lat) && Number.isFinite(m.lon) && Number.isFinite(utc(m)) && !S.pending.has(m.id);

/** Everything that is kept: your own moments, and trips other people sent you. */
export const keptMoments = () => [...S.mine, ...S.shared, ...S.local].filter(usable);
export const ownMoments = () => keptMoments().filter((m) => !m.by);
/** Who a trip came from: a name, "" if they gave none, or null if it is your own. */
export const senderOf = (trip) => (S.sent ? S.sent.from : trip.ms[0].by ? trip.ms[0].by.replace(/^\?$/, '') : null);
const samples = {};
export const demoMoments = () => (samples[lang] ??= sampleMoments(lang));
export const demoOn = () =>
  !S.loading && (S.showDemo ?? (S.mine.length + S.shared.length + S.local.length === 0 && (S.owner || !S.live)));
const everything = () =>
  [...(S.guest ? S.shared : [...S.mine, ...S.shared]), ...S.local, ...(demoOn() ? demoMoments() : [])].filter(
    (m) => usable(m) && (!S.guest || m.shared),
  );

/** All that can be seen right now. A trip that came with a link stands alone. */
export const allMoments = () => (S.sent ? S.sent.ms : everything());

export const groupTrips = (moments) => {
  const byName = new Map();
  for (const m of moments) byName.set(m.trip, [...(byName.get(m.trip) || []), m]);
  const all = [...byName]
    .map(([name, ms]) => ({ name, ms: ms.sort((a, b) => utc(a) - utc(b)) }))
    .sort((a, b) => utc(b.ms[0]) - utc(a.ms[0]));
  // Three trips in a row have three different colours.
  const before = [];
  for (const trip of [...all].reverse()) {
    let i = trip.ms[0].colour ?? colourFor(trip.name);
    while (before.slice(-2).includes(colourAt(i))) i++;
    before.push((trip.colour = colourAt(i)));
  }
  return all;
};
export const trips = () => groupTrips(allMoments());
export const ownTrips = () => groupTrips(ownMoments());
export const canWrite = () => !S.guest && (S.owner || !S.live);

/** Noon sharp, and nothing was sent then: nobody has told Spur the time, so it does not claim one. */
export const hasTime = (m) => !m.t.endsWith('T12:00') || !!m.chat?.some((c) => c.w !== '12:00');
export const daysBetween = (a, b) => Math.round((Date.parse(b.t.slice(0, 10)) - Date.parse(a.t.slice(0, 10))) / 864e5);
export const tripStats = (trip) => {
  let km = 0;
  trip.ms.forEach((m, i) => i && (km += kilometres(point(trip.ms[i - 1]), point(m))));
  const day = (m) => Date.parse(m.t.slice(0, 10));
  return { km: Math.round(km), days: Math.round((day(trip.ms.at(-1)) - day(trip.ms[0])) / 864e5) + 1 };
};

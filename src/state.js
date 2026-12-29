// Gemeinsamer Zustand und das Datenmodell. Ein Moment ist ein einfaches Objekt:
// { id, trip, place, lat, lon, t: "2026-04-02T23:10" (Ortszeit), o: Stunden zu UTC, text, msg, chat, photos, voice, shared }
import { HOUR, kilometres } from './geo.js';
import { lang } from './i18n.js';
import { sampleMoments } from './sample.js';

const flag = (key) => {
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
  view: 'home', // home | trip | write
  owner: true,
  guest: false,
  live: false, // Datenbank von claude.ai verbunden
  solo: !globalThis.claude?.use, // eigene Webadresse, alles bleibt im Browser
  mine: [],
  shared: [],
  local: [],
  pending: new Set(), // gelöscht, aber noch rückgängig zu machen
  showDemo: flag('spur-demo'),
  satellite: flag('spur-sat') === true,
};

export const utc = (m) => Date.parse(m.t + ':00Z') - m.o * HOUR;
export const point = (m) => [m.lon, m.lat];
const usable = (m) => Number.isFinite(m.lat) && Number.isFinite(m.lon) && Number.isFinite(utc(m)) && !S.pending.has(m.id);

export const ownMoments = () => [...S.mine, ...S.shared, ...S.local].filter(usable);
const samples = {};
export const demoMoments = () => (samples[lang] ??= sampleMoments(lang));
export const demoOn = () => S.showDemo ?? (S.mine.length + S.shared.length + S.local.length === 0 && (S.owner || !S.live));
export const allMoments = () =>
  [...(S.guest ? S.shared : [...S.mine, ...S.shared]), ...S.local, ...(demoOn() ? demoMoments() : [])].filter(
    (m) => usable(m) && (!S.guest || m.shared),
  );

export const groupTrips = (moments) => {
  const byName = new Map();
  for (const m of moments) byName.set(m.trip, [...(byName.get(m.trip) || []), m]);
  return [...byName]
    .map(([name, ms]) => ({ name, ms: ms.sort((a, b) => utc(a) - utc(b)) }))
    .sort((a, b) => utc(b.ms[0]) - utc(a.ms[0]));
};
export const trips = () => groupTrips(allMoments());
export const ownTrips = () => groupTrips(ownMoments());
export const canWrite = () => !S.guest && (S.owner || !S.live);

export const tripStats = (trip) => {
  let km = 0;
  trip.ms.forEach((m, i) => i && (km += kilometres(point(trip.ms[i - 1]), point(m))));
  const day = (m) => Date.parse(m.t.slice(0, 10));
  return { km: Math.round(km), days: Math.round((day(trip.ms.at(-1)) - day(trip.ms[0])) / 864e5) + 1 };
};

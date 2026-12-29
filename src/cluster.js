// Aus Fotos mit Ort und Zeit werden Momente, aus Momenten Reisen. Reine Funktionen, siehe tests/.
import { HOUR, kilometres } from './geo.js';

const time = (p) => Date.parse(p.t + ':00Z');

/** Fotos ohne Ort übernehmen ihn vom zeitlich nächsten Foto, höchstens 12 Stunden entfernt. */
export const fillPlaces = (photos) => {
  const fixed = photos.filter((p) => p.t && p.lat !== null);
  return photos
    .filter((p) => p.t)
    .map((p) => {
      if (p.lat !== null || !fixed.length) return p;
      const near = fixed.reduce((a, b) => (Math.abs(time(b) - time(p)) < Math.abs(time(a) - time(p)) ? b : a));
      return Math.abs(time(near) - time(p)) < 12 * HOUR ? { ...p, lat: near.lat, lon: near.lon } : p;
    })
    .filter((p) => p.lat !== null)
    .sort((a, b) => time(a) - time(b));
};

/** Ein neuer Moment beginnt nach 4 Stunden Pause oder 20 km Entfernung. */
export const toMoments = (photos) => {
  const groups = [];
  for (const p of photos) {
    const last = groups.at(-1);
    const same = last && time(p) - time(last.at(-1)) < 4 * HOUR && kilometres([p.lon, p.lat], [last[0].lon, last[0].lat]) < 20;
    if (same) last.push(p);
    else groups.push([p]);
  }
  return groups;
};

/** Eine neue Reise beginnt nach 10 Tagen ohne Foto. */
export const toTrips = (groups) => {
  const trips = [];
  for (const g of groups) {
    const last = trips.at(-1);
    if (last && time(g[0]) - time(last.at(-1).at(-1)) < 240 * HOUR) last.push(g);
    else trips.push([g]);
  }
  return trips;
};

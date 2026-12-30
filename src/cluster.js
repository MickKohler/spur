// Photos find a place and a moment. Pure functions, see tests/.
import { HOUR, kilometres } from './geo.js';

const time = (p) => Date.parse(p.t + ':00Z');
const nearest = (p, list, hours) => {
  let best = null;
  let gap = hours * HOUR;
  for (const x of list) {
    const d = Math.abs(time(x) - time(p));
    if (d < gap) [best, gap] = [x, d];
  }
  return best;
};

/**
 * Phones remove the place from photos before a web page gets them, but they leave the time.
 * So a photo takes its place from another photo within 12 hours, or from a moment you already keep within 36.
 * photos and moments: [{ t, lat, lon }], both in local time. Photos without a place come back with lat null.
 */
export const fillPlaces = (photos, moments = []) => {
  const fixed = photos.filter((p) => p.t && p.lat !== null);
  return photos
    .filter((p) => p.t)
    .map((p) => {
      if (p.lat !== null) return p;
      const near = nearest(p, fixed, 12) || nearest(p, moments, 36);
      return near ? { ...p, lat: near.lat, lon: near.lon, borrowed: true } : p;
    })
    .sort((a, b) => time(a) - time(b));
};

/** A new moment starts after a 4 hour break or 20 km. */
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

/** Photos nobody can place are asked about once per stretch of days, not one by one. */
export const toQuestions = (photos) => {
  const groups = [];
  for (const p of photos) {
    if (groups.length && time(p) - time(groups.at(-1).at(-1)) < 30 * HOUR) groups.at(-1).push(p);
    else groups.push([p]);
  }
  return groups;
};

/** A new trip starts after 10 days without a photo. */
export const toTrips = (groups) => {
  const trips = [];
  for (const g of groups) {
    const last = trips.at(-1);
    if (last && time(g[0]) - time(last.at(-1).at(-1)) < 240 * HOUR) last.push(g);
    else trips.push([g]);
  }
  return trips;
};

/** Camera apps and messengers write the time into the file name: IMG_20260402_231005.jpg, IMG-20260402-WA0003.jpg */
export const timeFromName = (name) => {
  const m = /(?:^|\D)(20\d\d)[-_.]?([01]\d)[-_.]?([0-3]\d)(?:[-_. T]+(?:at )?([0-2]\d)[-_.:]?([0-5]\d))?/.exec(name || '');
  if (!m || +m[2] > 12 || !+m[2] || +m[3] > 31 || !+m[3]) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4] && +m[4] < 24 ? `${m[4]}:${m[5]}` : '12:00'}`;
};

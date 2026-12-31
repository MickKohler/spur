// A few names around a trip, so that one knows where one is. The largest places first, and none too close to another.
import { distance } from './geo.js';
import { allCities } from './places.js';

/** `gap` and `reach` in radians on the sphere. Cities come sorted by population. Pure. */
export const pickTowns = (cities, stops, gap, reach, most = 60) => {
  const taken = stops.map((m) => [m.lon, m.lat]);
  const found = [];
  const far = (reach * 180) / Math.PI;
  for (const city of cities) {
    const at = [city.lon, city.lat];
    // The cheap question first: there are 77,000 of them.
    if (!stops.some((m) => Math.abs(m.lat - city.lat) < far)) continue;
    if (!stops.some((m) => distance([m.lon, m.lat], at) < reach)) continue;
    if (taken.some((p) => distance(p, at) < gap)) continue;
    taken.push(at);
    found.push(city);
    if (found.length >= most) break;
  }
  return found;
};
export const townsAround = async (stops, pixelsPerRadian) =>
  pickTowns(await allCities(), stops, 92 / pixelsPerRadian, 900 / pixelsPerRadian);

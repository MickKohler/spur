// Finds and names places. The list (GeoNames) is only loaded when it is needed.
import { RAD, offsetFor, zoneOf } from './geo.js';
import { WELL_KNOWN, cityNames, moreplaces } from './names.js';
import { lang, locale } from './i18n.js';

export const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[øöœ]/g, 'o')
    .replace(/đ/g, 'd')
    .replace(/ł/g, 'l')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The list as objects, largest city first. `word` marks names that are everyday words as well. */
export const readCities = (text) =>
  text
    .split('\n')
    .slice(1)
    .filter(Boolean)
    .map((line, rank) => {
      const [name, country, lat, lon, word] = line.split(',');
      const known = cityNames.get(`${name}|${country}`);
      const city = { name, country, lat: +lat, lon: +lon, rank, area: 0, word: word === '1', key: normalize(name) };
      if (WELL_KNOWN.has(`${name}|${country}`)) city.rank = Math.min(rank, 20);
      if (!known) return city;
      cityNames.delete(`${name}|${country}`); // only the largest one is meant
      return { ...city, ...known, name, keys: [known.de, known.en, ...known.also].map(normalize) };
    });

let loading;
const load = () =>
  (loading ??= fetch('cities.csv')
    .then((r) => (r.ok ? r.text() : Promise.reject(Error('cities'))))
    .then(readCities)
    .catch(() => {
      loading = null;
      return [];
    }));
export const allCities = load;
export const label = (place) => (lang === 'de' ? place.de : place.en) || place.name;

const names = {};
export const countryName = (code) => {
  try {
    return (names[lang] ??= new Intl.DisplayNames(locale(), { type: 'region' })).of(code);
  } catch {
    return code;
  }
};

const starts = (key, q) => key.startsWith(q) || key.includes(' ' + q);
/** Cities by population, but an island or region that starts like this comes first. Only the start of a word counts. */
export const search = async (query, limit = 6) => {
  const q = normalize(query);
  if (q.length < 2) return [];
  const hits = moreplaces
    .filter((p) => p.area < 2 && [p.de, p.en, ...p.also].some((n) => normalize(n).startsWith(q)))
    .slice(0, 2);
  for (const city of await load()) {
    if (!starts(city.key, q) && !city.keys?.some((key) => starts(key, q))) continue;
    hits.push(city);
    if (hits.length >= limit) break;
  }
  return hits;
};

/** The largest city within 12 km, otherwise the nearest place. The list is sorted by population. */
export const nearestIn = (cities, lat, lon) => {
  const squeeze = Math.cos(lat * RAD);
  const apart = (p) => (p.lat - lat) ** 2 + ((p.lon - lon) * squeeze) ** 2;
  let best = null;
  let bestD = 4;
  for (const city of cities) {
    const d = apart(city);
    if (d < 0.0117) return city;
    if (d < bestD) [best, bestD] = [city, d];
  }
  for (const p of moreplaces) {
    const d = p.area ? Infinity : apart(p);
    if (d < bestD) [best, bestD] = [p, d];
  }
  return best;
};
export const placeNear = async (lat, lon) => nearestIn(await load(), lat, lon);
export const nameNear = async (lat, lon) => {
  const city = await placeNear(lat, lon);
  return city ? label(city) : '';
};
/** Time zone of a place, and its hours from UTC at a local time. */
export const timeAt = async (lat, lon, wallTime) => {
  const z = zoneOf((await placeNear(lat, lon))?.country, lat, lon) || null;
  return { z, o: offsetFor(z, wallTime, lon) };
};

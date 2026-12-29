// Orte suchen und benennen. Die Liste (GeoNames) wird erst geladen, wenn man sie braucht.
import { RAD, offsetFor, zoneOf } from './geo.js';
import { lang, locale } from './i18n.js';

const GERMAN = {
  Tokyo: 'Tokio',
  Lisbon: 'Lissabon',
  Munich: 'München',
  Cologne: 'Köln',
  Vienna: 'Wien',
  Prague: 'Prag',
  Rome: 'Rom',
  Milan: 'Mailand',
  Venice: 'Venedig',
  Florence: 'Florenz',
  Naples: 'Neapel',
  Copenhagen: 'Kopenhagen',
  Brussels: 'Brüssel',
  Warsaw: 'Warschau',
  Athens: 'Athen',
  Lisboa: 'Lissabon',
  Nuremberg: 'Nürnberg',
  Moscow: 'Moskau',
  Beijing: 'Peking',
  Cairo: 'Kairo',
  Geneva: 'Genf',
  Seville: 'Sevilla',
  'New York City': 'New York',
  'Mexico City': 'Mexiko-Stadt',
  Singapore: 'Singapur',
  Marrakesh: 'Marrakesch',
  Bucharest: 'Bukarest',
  Belgrade: 'Belgrad',
  Hanover: 'Hannover',
  'The Hague': 'Den Haag',
  Kyiv: 'Kiew',
  Krakow: 'Krakau',
  Kraków: 'Krakau',
  Havana: 'Havanna',
  Genoa: 'Genua',
  Reykjavík: 'Reykjavik',
  Thessaloníki: 'Thessaloniki',
  Gothenburg: 'Göteborg',
  Göteborg: 'Göteborg',
  Antwerp: 'Antwerpen',
  Bruges: 'Brügge',
  Nice: 'Nizza',
  Strasbourg: 'Straßburg',
  Zagreb: 'Zagreb',
  Hanoi: 'Hanoi',
};
const ENGLISH = {
  München: 'Munich',
  Köln: 'Cologne',
  Wien: 'Vienna',
  Praha: 'Prague',
  Roma: 'Rome',
  Milano: 'Milan',
  Venezia: 'Venice',
  Firenze: 'Florence',
  Napoli: 'Naples',
  København: 'Copenhagen',
  Lisboa: 'Lisbon',
  Göteborg: 'Gothenburg',
  Genève: 'Geneva',
  Sevilla: 'Seville',
};

export const normalize = (s) =>
  s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N} ]/gu, ' ');

let loading;
const load = () =>
  (loading ??= fetch('cities.csv')
    .then((r) => r.text())
    .then((text) =>
      text
        .split('\n')
        .slice(1)
        .map((line) => {
          const [name, country, lat, lon] = line.split(',');
          return {
            name,
            key: normalize([name, GERMAN[name], ENGLISH[name]].filter(Boolean).join(' ')),
            country,
            lat: +lat,
            lon: +lon,
          };
        }),
    )
    .catch(() => {
      loading = null;
      return [];
    }));
export const warmUp = load;
export const label = (city) => (lang === 'de' ? GERMAN : ENGLISH)[city.name] || city.name;

let names = {};
export const countryName = (code) => {
  try {
    return (names[lang] ??= new Intl.DisplayNames(locale(), { type: 'region' })).of(code);
  } catch {
    return code;
  }
};

/** Treffer nach Einwohnerzahl, Wortanfang zählt. */
export const search = async (query, limit = 6) => {
  const q = normalize(query).trim();
  if (q.length < 2) return [];
  const hits = [];
  for (const city of await load()) {
    if (!city.key.startsWith(q) && !city.key.includes(' ' + q)) continue;
    hits.push(city);
    if (hits.length === limit) break;
  }
  return hits;
};

/** Größte Stadt im Umkreis von 12 km, sonst der nächste Ort. Die Liste ist nach Einwohnern sortiert. */
const nearest = async (lat, lon) => {
  const squeeze = Math.cos(lat * RAD);
  let best = null;
  let bestD = 4;
  for (const city of await load()) {
    const d = (city.lat - lat) ** 2 + ((city.lon - lon) * squeeze) ** 2;
    if (d < 0.0117) return city;
    if (d < bestD) [best, bestD] = [city, d];
  }
  return best;
};
export const nameNear = async (lat, lon) => {
  const city = await nearest(lat, lon);
  return city ? label(city) : '';
};
export const utcOffset = async (lat, lon, wallTime) =>
  offsetFor(zoneOf((await nearest(lat, lon))?.country, lat, lon), wallTime, lon);

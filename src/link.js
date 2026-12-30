// A whole trip inside a link. No server keeps it: the part behind # never leaves the browser of whoever opens it.
// Pure functions, see tests/.
import { squeeze, unsqueeze } from './squeeze.js';

/* Format: numbers first, words after them.
   Version, number of stops, then for each stop latitude and longitude (2 bytes each, about 300 m: close enough to
   recognise the place, too rough to find the door), minutes since the stop before, hours from UTC in quarters, number of texts
   and their distance in minutes from the stop. Then, compressed: title, sender, and for each stop its name and texts, one per line. */
const VERSION = 1;
const DAY = 1440;
const EPOCH = Date.UTC(2000, 0, 1);
const minute = (wall) => Math.round((Date.parse(wall + ':00Z') - EPOCH) / 6e4);
const oneLine = (s) => s.replace(/\s*\n\s*/g, '\u2028').trim();
const pad = (n) => String(n).padStart(2, '0');

const put = (bytes, n) => {
  // seven bits per byte, small numbers stay small
  for (; n > 127; n = Math.floor(n / 128)) bytes.push((n & 127) | 128);
  bytes.push(n);
};
/** trip: { name, from, stops: [{ place, lat, lon, t, o, texts: [{ w, text }] }] } */
const pack = ({ name, from = '', stops }) => {
  const head = [VERSION];
  const words = [name, from];
  put(head, stops.length);
  let before = 0;
  for (const s of stops) {
    const lat = Math.round(((s.lat + 90) / 180) * 65535);
    const lon = Math.round(((s.lon + 180) / 360) * 65535);
    head.push(lat >> 8, lat & 255, lon >> 8, lon & 255);
    const now = minute(s.t);
    // A flight across the date line can turn the local clock back, so there is a day in reserve.
    put(head, now - before + DAY);
    before = now;
    put(head, Math.round(s.o * 4) + 56);
    put(head, s.texts.length);
    words.push(s.place);
    for (const x of s.texts) {
      const [h, m] = x.w.split(':').map(Number);
      put(head, (h * 60 + m - (now % DAY) + DAY) % DAY);
      words.push(x.text);
    }
  }
  return [...head, ...squeeze(new TextEncoder().encode(words.map(oneLine).join('\n')))];
};
const unpack = (bytes) => {
  let at = 0;
  const byte = () => {
    if (at >= bytes.length) throw Error('short');
    return bytes[at++];
  };
  const get = () => {
    let n = 0;
    for (let k = 1; k < 2 ** 36; k *= 128) {
      const b = byte();
      n += (b & 127) * k;
      if (b < 128) return n;
    }
    throw Error('number');
  };
  if (byte() !== VERSION) throw Error('version');
  const count = get();
  if (!count || count > 200) throw Error('stops');
  let before = 0;
  const stops = Array.from({ length: count }, () => {
    const lat = +(((byte() * 256 + byte()) / 65535) * 180 - 90).toFixed(3);
    const lon = +(((byte() * 256 + byte()) / 65535) * 360 - 180).toFixed(3);
    before += get() - DAY;
    const t = new Date(EPOCH + before * 6e4).toISOString().slice(0, 16);
    const o = (get() - 56) / 4;
    const texts = Array.from({ length: Math.min(50, get()) }, () => {
      const m = (before + get()) % DAY;
      return { w: `${pad(Math.floor(m / 60))}:${pad(m % 60)}`, text: '' };
    });
    return { place: '', lat, lon, t, o, texts };
  });
  const words = new TextDecoder()
    .decode(unsqueeze(bytes.subarray(at)))
    .split('\n')
    .map((s) => s.replace(/\u2028/g, '\n'));
  if (words.length !== 2 + stops.reduce((n, s) => n + 1 + s.texts.length, 0)) throw Error('words');
  const next = () => words.shift();
  const trip = { name: next(), from: next(), stops };
  for (const s of stops) {
    s.place = next();
    for (const x of s.texts) x.text = next();
  }
  return trip;
};

// Links use the usual web alphabet. A QR code has a denser mode for capitals and digits: 41 of its signs are safe in a link,
// and three of them hold two bytes with hardly any loss.
const base64 = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const fromBase64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt());
const SIGNS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*-./:';
export const base41 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 2) {
    const pair = i + 1 < bytes.length;
    let n = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
    for (let k = pair ? 3 : 2; k; k--) {
      s += SIGNS[n % 41];
      n = Math.floor(n / 41);
    }
  }
  return s;
};
export const fromBase41 = (s) => {
  const out = [];
  for (let i = 0; i < s.length; i += 3) {
    const part = [...s.slice(i, i + 3)].map((c) => SIGNS.indexOf(c));
    if (part.includes(-1) || part.length === 1) throw Error('sign');
    const n = part.reduceRight((a, b) => a * 41 + b, 0);
    if (part.length === 3) out.push(n >> 8, n & 255);
    else out.push(n);
  }
  return Uint8Array.from(out);
};

/** The trip as text for a link (`#t=`) or, denser, for a QR code. There, `#T:` belongs to the plain part. */
export const encodeTrip = (trip) => {
  const bytes = Uint8Array.from(pack(trip));
  return { link: '#t=' + base64(bytes), mark: '#T:', code: base41(bytes), size: bytes.length };
};
/** Reads both. Returns null if there is no trip in it, throws if it is damaged. */
export const decodeTrip = (hash) => {
  const kind = hash.slice(0, 3);
  if (kind !== '#t=' && kind !== '#T:') return null;
  const body = decodeURIComponent(hash.slice(3));
  const bytes = kind === '#t=' ? fromBase64(body) : fromBase41(body);
  return unpack(bytes);
};

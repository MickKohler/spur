// Height of the sun, and the colours that follow from it.
import { RAD, distance, wrapLon } from './geo.js';

/** The point [longitude, latitude] where the sun is overhead at time `ms`. */
export const sunAt = (ms) => {
  const d = ms / 864e5 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(L), Math.cos(L)) / RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(L)) / RAD;
  const sidereal = (18.697374558 + 24.06570982441908 * d) * 15;
  return [wrapLon(ra - sidereal), dec];
};
/** Height of the sun in degrees at a place. */
export const altitude = (lonLat, sun) => 90 - distance(lonLat, sun) / RAD;
const SOUTH =
  /^(?:Australia|Antarctica|America\/(?:Argentina|Sao_Paulo|Santiago|Montevideo|Lima|La_Paz)|Africa\/(?:Johannesburg|Harare|Windhoek|Maputo)|Pacific\/(?:Auckland|Fiji))/;
/** The sky above whoever is looking, guessed from the clock and time zone alone. The page never asks where you are. */
export const skyAbove = (now = Date.now()) => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const lat = SOUTH.test(zone) ? -32 : /^(?:Asia|Africa)/.test(zone) ? 24 : 46;
  return altitude([-new Date(now).getTimezoneOffset() / 4, lat], sunAt(now));
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const css = (rgb) => `rgb(${rgb.map(Math.round)})`;
/** Relative luminance as defined by WCAG, 0 to 1. */
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const INK = '#0d2340';
export const CREAM = '#fdf6e6';
export const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** Readable text colour on this ground. At dusk the soft tones are not enough, so it falls back to pure black or white. */
export const inkOn = (rgb) => {
  const best = (colors) => colors.reduce((a, b) => (contrast(rgb, hex(b)) > contrast(rgb, hex(a)) ? b : a));
  const soft = best([INK, CREAM]);
  return contrast(rgb, hex(soft)) >= 4.5 ? soft : best(['#000000', '#ffffff']);
};
export const isLight = (ink) => ink === CREAM || ink === '#ffffff';

/* ---------- The colours of the hour ---------- */
// height of the sun, sky (the ground of the page), sea, shallow water, land, borders, and how much darker a trip's colour gets.
// Between orange and blue lies mud, and between yellow and blue a pale green. So the light crosses over quickly there.
const HOURS = [
  [-14, '#112c45', '#0a1e33', '#123a5a', '#2f5a75', '#1f4157', 0.42],
  [-8, '#2b5680', '#113558', '#1c4d78', '#6d93a8', '#50768c', 0.3],
  [-6, '#33638f', '#154771', '#225b89', '#8caebb', '#6a8e9e', 0.24],
  [-5.4, '#5e96c7', '#1b568a', '#2c6ea6', '#b7cbcf', '#90a9b0', 0.17],
  [-4, '#5f98c9', '#1d5a8f', '#2f73ad', '#c6d5d6', '#9fb4b8', 0.14],
  [-3, '#f27d5e', '#235f93', '#3a7cb4', '#f7d3b2', '#cf9c7c', 0.12],
  [0, '#ff9c7a', '#2a6a9c', '#4b8cba', '#ffe0bf', '#dcab86', 0.06],
  [10, '#ffcf70', '#2c7fbd', '#549fd3', '#fff0cc', '#e0bd84', 0],
  [11, '#ffd98c', '#2b80c4', '#55a1da', '#fff1cf', '#dfbf88', 0],
  [12.5, '#b4e4f7', '#2b86d8', '#57a7e8', '#fff4d9', '#dfc792', 0],
  [30, '#9bdcf8', '#2b87dc', '#58a9ea', '#fff4da', '#dfc993', 0],
].map(([alt, ...rest]) => [alt, ...rest.map((v) => (typeof v === 'string' ? hex(v) : [v]))]);

export const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
/** The colours of page and map at a height of the sun. */
export const lightAt = (alt) => {
  let i = 0;
  while (i < HOURS.length - 2 && alt > HOURS[i + 1][0]) i++;
  const [a, b] = [HOURS[i], HOURS[i + 1]];
  const f = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
  const [sky, sea, shallow, land, line, dim] = a.slice(1).map((c, k) => mix(c, b[k + 1], f));
  return { sky, sea, shallow, land, line, dim };
};
export const mixLight = (a, b, f) => Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], f)]));
/** From afar the globe shows day and night at once, so it starts out in daylight. */
export const DAYLIGHT = lightAt(40);

/* ---------- The colours of the trips ---------- */
// Each trip has one, and the countries it went through wear it.
const [CORAL, YELLOW, GREEN, PINK, ORANGE, LIME] = ['#ff5a3c', '#ffbe1f', '#44b86e', '#ff8fb8', '#ff8a2a', '#b9d13c'];
const TRIPS = [CORAL, YELLOW, GREEN, PINK, ORANGE, LIME];
// The thread runs across those countries, so it needs a colour that none of them, the sea or plain land has.
const THREADS = { [CORAL]: YELLOW, [YELLOW]: CORAL, [GREEN]: YELLOW, [PINK]: YELLOW, [ORANGE]: GREEN, [LIME]: CORAL };
export const threadFor = (colour) => THREADS[colour] ?? CORAL;
export const colourAt = (i) => TRIPS[i % TRIPS.length];
/** A name always gets the same colour, on every device. */
export const colourFor = (name) => [...name].reduce((n, c) => (n * 31 + c.codePointAt()) % 9973, 7) % TRIPS.length;
/** A trip's colour in the light of the hour. */
export const inLight = (colour, light) => mix(hex(colour), light.sea, light.dim[0]);

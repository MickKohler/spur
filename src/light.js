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

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// height of the sun, sky, sea, land, borders
const STOPS = [
  [-14, '#161d42', '#243a80', '#5f78b8', '#4a61a0'],
  [-5, '#5d3b6e', '#2c4a86', '#a58bb0', '#8b719c'],
  [1, '#fb8f72', '#35619b', '#ffd2a4', '#e9a981'],
  [12, '#ffc56e', '#2b78b8', '#fff0cf', '#e6c596'],
  [32, '#74c8f2', '#1c7bd2', '#fff6df', '#e3d3ae'],
].map(([alt, ...colors]) => [alt, ...colors.map(hex)]);

export const palette = (alt) => {
  let i = 0;
  while (i < STOPS.length - 2 && alt > STOPS[i + 1][0]) i++;
  const [a, b] = [STOPS[i], STOPS[i + 1]];
  const f = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
  const [sky, sea, land, border] = [1, 2, 3, 4].map((k) => a[k].map((v, j) => v + (b[k][j] - v) * f));
  return { sky, sea, land, border };
};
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

/* ---------- Atmosphere ---------- */
// height of the sun, top of the sky, middle, horizon, glow, sea, deep sea, tint of the land
const AIR = [
  [-14, '#0c1140', '#232a82', '#4a3fa6', '#1f9fb8', '#2b46b8', '#0f1b62', '#6f7ae0'],
  [-5, '#2b1f73', '#7a4aa8', '#f0728c', '#ffa27a', '#3a58c4', '#1b2878', '#b79ae0'],
  [1, '#6577e0', '#f792a6', '#ffc890', '#ffe39a', '#4488e0', '#2a4fae', '#ffd8cc'],
  [12, '#46a3f2', '#a5d9f5', '#ffe0ae', '#ffbd86', '#3399f0', '#1d66cc', '#fff2dd'],
  [32, '#2e9cff', '#7fd2ff', '#dcf6ff', '#c4f7d9', '#38a9ff', '#176ae6', '#ffffff'],
].map(([alt, ...colors]) => [alt, ...colors.map(hex)]);

export const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
/** The colours of the air at a height of the sun: a gradient from top to horizon, a glow, and the light on sea and land. */
export const atmosphere = (alt) => {
  let i = 0;
  while (i < AIR.length - 2 && alt > AIR[i + 1][0]) i++;
  const [a, b] = [AIR[i], AIR[i + 1]];
  const f = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
  const [top, middle, low, glow, sea, deep, tint] = a.slice(1).map((c, k) => mix(c, b[k + 1], f));
  return { top, middle, low, glow, sea, deep, tint };
};
/** Ground and text colour for a card, in the light of its moment. */
export const cardColors = (alt) => {
  const air = atmosphere(alt);
  if (alt < -4)
    return { from: css(mix(air.middle, air.top, 0.35)), to: css(mix(air.low, air.top, 0.55)), ink: '#ffffff', accent: '#ffb0a0' };
  return {
    from: css(mix(air.middle, [255, 255, 255], 0.8)),
    to: css(mix(air.low, [255, 255, 255], 0.55)),
    ink: '#14204a',
    accent: '#d6294b',
  };
};

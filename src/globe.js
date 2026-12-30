// The globe: camera, drawing, turning and zooming. What there is to see is in `scene`.
import { $, small, still, toast, hideToast } from './dom.js';
import { RAD, distance, wrapLon } from './geo.js';
import { altitude, css, inkOn, palette, sunAt, isLight, INK } from './light.js';
import { Earth } from './earth.js';
import { S, point, setFlag } from './state.js';
import { t } from './i18n.js';

const RED = '#f03a24';
const PAPER = '#fffdf6';
export const BAND = 58; // height of the time band

export const scene = {
  clock: Date.now(),
  trips: [], // home: all routes
  trip: null, // trip: { ms, k }
  at: null, // trip: camera position { ll, i, f }
  index: 0,
  pin: null, // write: chosen place
};
export const cam = { lon: 12, lat: 28, k: 1 };

const canvas = $('globe');
const cx = canvas.getContext('2d');
const { geoOrthographic, geoPath, geoCircle, geoInterpolate, geoCentroid } = globalThis.d3;
const proj = geoOrthographic().precision(0.4);
const path = geoPath(proj, cx);
let W = 0;
let H = 0;
let dpr = 1;
let CX = 0;
let CY = 0;
let R0 = 300;
let left = 0; // width of the text column on large screens
let dirty = true;
let slow = false; // weak device: draw fewer pixels and stop turning on its own
let flight = null;
let spinning = !still;
let held = false;
const maps = {};
let lights = [];

export const redraw = () => (dirty = true);
export const layout = () => {
  dpr = slow ? 1 : Math.min(2, devicePixelRatio || 1);
  W = innerWidth;
  H = innerHeight;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = W * dpr;
    canvas.height = H * dpr;
  }
  left = small() ? 0 : $('panel').offsetWidth;
  if (small()) {
    const top = 50;
    const height = H * { write: 0.24, home: 0.44, trip: 0.38 }[S.view] - top;
    CX = W / 2;
    CY = top + height / 2;
    R0 = Math.min(W * 0.44, height * 0.52);
  } else {
    CX = left + (W - left) / 2;
    CY = S.view === 'trip' ? (H - BAND) / 2 : H * 0.5 + 8;
    R0 = Math.min((W - left) * 0.47, H * 0.42);
  }
  dirty = true;
};

/* ---------- Camera ---------- */
const ease = (f) => (f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2);
export const flying = () => !!flight;
export const stopFlight = () => {
  flight = null;
  spinning = false;
};
export const flyTo = (to, ms = 1500) => {
  if (still) {
    Object.assign(cam, to);
    dirty = true;
    return;
  }
  flight = { from: { ...cam }, to: { ...cam, ...to }, start: performance.now(), ms };
};
const viewport = () => (small() ? Math.min(W, H * 0.38) : Math.min(W - left, H)) / R0;
export const zoomFor = (moments) => {
  let extent = 0.02;
  const c = geoCentroid({ type: 'MultiPoint', coordinates: moments.map(point) });
  for (const m of moments) extent = Math.max(extent, 2 * distance(c, point(m)));
  return Math.min(16, Math.max(1.5, (viewport() * 1.05) / extent));
};
export const centre = (moments) => geoCentroid({ type: 'MultiPoint', coordinates: moments.map(point) });

/** Position on the trip: p = 2.4 is 40 % of the way from the third to the fourth moment. */
export const positionAt = (trip, p, utc) => {
  const { ms, k } = trip;
  const i = Math.max(0, Math.min(ms.length - 1, Math.floor(p)));
  const a = ms[i];
  const b = ms[Math.min(ms.length - 1, i + 1)];
  const f = ease(Math.max(0, Math.min(1, (p - i - 0.12) / 0.76)));
  const d = distance(point(a), point(b));
  const ll = d > 1e-5 ? geoInterpolate(point(a), point(b))(f) : point(a);
  // The clock turns once at most, however many days lie in between.
  const day = 864e5;
  const span = utc(b) - utc(a);
  const turn = ((span % day) + day) % day;
  const time = utc(a) + Math.floor(span / day) * day * Math.round(f) + turn * f;
  const room = (small() ? W : Math.min(W - CX, H / 2) * 2) / R0;
  const mid = Math.min(k, (room * 0.62) / Math.max(d, 1e-4));
  return { ll, time, i, f, k: k * (mid / k) ** Math.sin(Math.PI * f) };
};

/* ---------- Satellite ---------- */
const satCanvas = document.createElement('canvas');
let earth = null;
try {
  earth = Earth(satCanvas);
} catch {}
let loading = false;
export const setSatellite = (on) => {
  if (on && !earth) {
    toast(t('satUnsupported'));
    on = false;
  }
  S.satellite = on;
  setFlag('spur-sat', on);
  $('v-sat').setAttribute('aria-pressed', on);
  $('v-map').setAttribute('aria-pressed', !on);
  $('src').hidden = !on;
  dirty = true;
  if (!on || earth.ready || loading) return;
  loading = true;
  toast(t('satLoading'), { hold: true });
  earth
    .load()
    .then(hideToast)
    .catch(() => {
      setSatellite(false);
      toast(t('satBad'));
    })
    .finally(() => (loading = false));
};
if (earth) earth.onload = redraw;

/* ---------- Drawing ---------- */
const visible = (ll) => distance(ll, [cam.lon, cam.lat]) < 1.5;
const line = (coordinates, width, dashed) => {
  cx.beginPath();
  path({ type: 'LineString', coordinates });
  cx.lineCap = cx.lineJoin = 'round';
  cx.setLineDash(dashed ? [1, 8] : []);
  if (!dashed) {
    cx.lineWidth = width + 3.5;
    cx.strokeStyle = PAPER;
    cx.stroke();
  }
  cx.lineWidth = width;
  cx.strokeStyle = dashed ? PAPER : RED;
  cx.stroke();
  cx.setLineDash([]);
};
const dot = (ll, r) => {
  if (!visible(ll)) return null;
  const p = proj(ll);
  for (const [radius, color] of [
    [r + 2.5, PAPER],
    [r, RED],
  ]) {
    cx.beginPath();
    cx.arc(p[0], p[1], radius, 0, 7);
    cx.fillStyle = color;
    cx.fill();
  }
  return p;
};

const drawMap = (colors, sun, onTrip) => {
  const radius = cam.k * R0;
  cx.fillStyle = css(colors.sky);
  cx.fillRect(0, 0, W, H);
  cx.fillStyle = 'rgba(255,255,255,.2)';
  for (const r of [1.13, 1.06]) {
    cx.beginPath();
    cx.arc(CX, CY, radius * r, 0, 7);
    cx.fill();
  }
  cx.beginPath();
  cx.arc(CX, CY, radius, 0, 7);
  cx.fillStyle = css(colors.sea);
  cx.fill();
  const map = cam.k < 2.4 ? maps.coarse || maps.fine : maps.fine || maps.coarse;
  if (map) {
    cx.beginPath();
    path(map.land);
    cx.fillStyle = css(colors.land);
    cx.fill();
    cx.beginPath();
    path(map.borders);
    cx.strokeStyle = css(colors.border);
    cx.lineWidth = Math.min(1.8, 0.7 + cam.k * 0.08);
    cx.stroke();
  }
  // Night in three clear steps, as if printed. On a trip the colours already carry the light.
  cx.globalCompositeOperation = 'multiply';
  cx.fillStyle = onTrip ? '#dcdff5' : '#969de0';
  const night = geoCircle().center([wrapLon(sun[0] + 180), -sun[1]]);
  for (const r of [90, 83, 75]) {
    cx.beginPath();
    path(night.radius(r)());
    cx.fill();
  }
  cx.globalCompositeOperation = 'source-over';
  cx.fillStyle = '#ffe28a';
  const size = Math.min(3.4, Math.max(0.7, R0 / 310) + cam.k * 0.12);
  for (const c of lights) {
    if (!visible(c) || altitude(c, sun) > -7) continue;
    const [x, y] = proj(c);
    if (x > 0 && x < W && y > 0 && y < H) cx.fillRect(x - size / 2, y - size / 2, size, size);
  }
};

// Place names as in an atlas: type with an outline, no boxes. The current place first, others only where there is room.
const drawLabels = (onDark) => {
  const { ms } = scene.trip;
  const boxes = [];
  const placed = new Set();
  const gap = ms.length > 12 ? 26 : 2;
  cx.textBaseline = 'middle';
  cx.lineJoin = 'round';
  const order = ms.map((_, i) => i).sort((a, b) => (b === scene.index) - (a === scene.index));
  for (const i of order) {
    const m = ms[i];
    const on = i === scene.index;
    const p = dot(point(m), on ? 7 : ms.length > 30 ? 2.5 : 3.5);
    if (!p || (!on && placed.has(m.place))) continue;
    const h = on ? (small() ? 30 : 42) : 19;
    cx.font = on ? `900 ${h}px "Spur Big",sans-serif` : '700 17px "Spur Text",sans-serif';
    const text = on ? m.place.toUpperCase() : m.place;
    const w = cx.measureText(text).width;
    const g = on ? 15 : 10;
    const spots = [
      [p[0] + g, p[1]],
      [p[0] - g - w, p[1]],
      [p[0] - w / 2, p[1] - h * 0.75 - 6],
      [p[0] - w / 2, p[1] + h * 0.75 + 6],
    ];
    for (const [x, y] of spots) {
      const box = [x - 3, y - h * 0.55, x + w + 3, y + h * 0.55];
      if (box[2] > W - 6 || box[0] < left + 6) continue;
      if (boxes.some((q) => box[0] - gap < q[2] && box[2] + gap > q[0] && box[1] - gap < q[3] && box[3] + gap > q[1])) continue;
      boxes.push(box);
      placed.add(m.place);
      cx.lineWidth = on ? 6 : 4;
      cx.strokeStyle = onDark ? 'rgba(10,18,40,.82)' : PAPER;
      cx.strokeText(text, x, y + 1);
      cx.fillStyle = onDark ? PAPER : on ? RED : INK;
      cx.fillText(text, x, y + 1);
      break;
    }
  }
};

let lastSky = '';
const themeColor = document.querySelector('meta[name=theme-color]');
const tint = (sky) => {
  const color = css(sky);
  if (color === lastSky) return;
  lastSky = color;
  const ink = inkOn(sky);
  document.documentElement.style.setProperty('--sky', color);
  document.documentElement.style.setProperty('--ink', ink);
  document.body.classList.toggle('dark', isLight(ink));
  if (themeColor) themeColor.content = color;
};

const draw = () => {
  const onTrip = S.view === 'trip' && scene.at;
  const sun = sunAt(scene.clock);
  const colors = palette(onTrip ? altitude(scene.at.ll, sun) : 40);
  tint(colors.sky);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  proj
    .translate([CX, CY])
    .scale(cam.k * R0)
    .rotate([-cam.lon, -cam.lat])
    .clipAngle(90)
    .clipExtent([
      [-20, -20],
      [W + 20, H + 20],
    ]);
  const satellite = S.satellite && earth?.ready;
  if (satellite) {
    const moving = !!flight || (held && travelled > 40);
    earth.draw({
      w: W,
      h: H,
      dpr,
      cx: CX,
      cy: CY,
      R: cam.k * R0,
      lon: cam.lon,
      lat: cam.lat,
      sun,
      sky: colors.sky,
      dim: onTrip ? 1.35 : 1,
      moving,
    });
    cx.drawImage(satCanvas, 0, 0, W, H);
  } else drawMap(colors, sun, onTrip);
  if (onTrip) {
    const route = scene.trip.ms.map(point);
    if (route.length > 1) line(route, 2.5, true);
    const done = [...route.slice(0, scene.at.i + 1), scene.at.ll];
    if (done.length > 1) line(done, 4);
    drawLabels(satellite || isLight(inkOn(colors.sky)));
    if (scene.at.f > 0.001 && scene.at.f < 0.999) dot(scene.at.ll, 7);
  } else {
    for (const trip of scene.trips) {
      const route = trip.ms.map(point);
      if (route.length > 1) line(route, 3);
      for (const c of route) dot(c, 2.5);
    }
  }
  if (scene.pin) dot(scene.pin, 8);
  placePrints();
};

/* ---------- Prints on the home page ---------- */
let prints = [];
/** entries: [{ el, ll }] */
export const setPrints = (entries) => {
  prints = entries.map((p, i) => ({ ...p, tilt: [-4, 3, -2, 5][i % 4] }));
  $('prints').replaceChildren(...entries.map((p) => p.el));
  dirty = true;
};
const placePrints = () => {
  const [w, h] = small() ? [84, 92] : [112, 124];
  const taken = [];
  for (const p of prints) {
    const show = S.view === 'home' && visible(p.ll);
    const [x, y] = show ? proj(p.ll) : [0, 0];
    const spots = [
      [18, -h - 14],
      [-w - 18, -h - 14],
      [18, 14],
      [-w - 18, 14],
      [-w / 2, -h - 60],
      [60, -h / 2],
    ].map(([dx, dy]) => [Math.max(left + 4, Math.min(W - w - 8, x + dx)), Math.max(60, y + dy)]);
    const spot = show && spots.find((b) => !taken.some((q) => Math.abs(q[0] - b[0]) < w + 6 && Math.abs(q[1] - b[1]) < h + 6));
    p.el.style.visibility = spot ? 'visible' : 'hidden';
    if (!spot) continue;
    taken.push(spot);
    p.el.style.transform = `translate(${spot[0]}px,${spot[1]}px) rotate(${p.tilt}deg)`;
  }
};

/* ---------- Render loop ---------- */
const tickers = new Set();
export const onTick = (f) => tickers.add(f);
let odd = false;
// Ten slow frames out of the last twenty while something moves, and the globe takes it easier from then on.
let previous = 0;
let recent = [];
const watchSpeed = (now, moving) => {
  if (slow || document.hidden || !moving) {
    previous = 0;
    return;
  }
  if (previous) recent = [...recent.slice(-19), now - previous > 60];
  previous = now;
  if (recent.filter(Boolean).length < 10) return;
  slow = true;
  spinning = false;
  layout();
};
const tick = (now) => {
  requestAnimationFrame(tick);
  watchSpeed(now, flight || (spinning && S.view === 'home'));
  if (flight) {
    const { from, to, start, ms } = flight;
    const f = Math.min(1, (now - start) / ms);
    const e = ease(f);
    [cam.lon, cam.lat] = geoInterpolate([from.lon, from.lat], [to.lon, to.lat])(e);
    cam.k = from.k * (to.k / from.k) ** e;
    if (f >= 1) flight = null;
    dirty = true;
  } else if (spinning && S.view === 'home' && !held && maps.coarse && (odd = !odd)) {
    cam.lon = wrapLon(cam.lon + 0.036);
    dirty = true;
  }
  for (const f of tickers) f(now);
  if (dirty) {
    dirty = false;
    draw();
  }
};

/* ---------- Input ---------- */
const pointers = new Map();
let travelled = 0;
let pinch = 0;
let onTap = () => {};
export const setTap = (f) => (onTap = f);
export const hoverStop = () => (spinning = false);

const zoom = (f) => {
  cam.k = Math.max(0.8, Math.min(40, cam.k * f));
  dirty = true;
};
const turn = (dLon, dLat) => {
  cam.lon = wrapLon(cam.lon + dLon);
  cam.lat = Math.max(-85, Math.min(85, cam.lat + dLat));
  dirty = true;
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  held = true;
  travelled = pinch = 0;
  stopFlight();
};
canvas.onpointermove = (e) => {
  const old = pointers.get(e.pointerId);
  if (!old) return;
  const [dx, dy] = [e.clientX - old[0], e.clientY - old[1]];
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  travelled += Math.abs(dx) + Math.abs(dy);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoom(d / pinch);
    pinch = d;
    return;
  }
  const perPixel = 1 / (cam.k * R0 * RAD);
  turn((-dx * perPixel) / Math.max(0.3, Math.cos(cam.lat * RAD)), dy * perPixel);
};
canvas.onpointerup = canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId);
  held = pointers.size > 0;
  pinch = 0;
  dirty = true;
  if (travelled > 7 || e.type !== 'pointerup') return;
  if (Math.hypot(e.clientX - CX, e.clientY - CY) > cam.k * R0) return;
  const hit = (moments) => {
    let best = -1;
    let bestD = 26;
    moments.forEach((m, i) => {
      if (!visible(point(m))) return;
      const [x, y] = proj(point(m));
      const d = Math.hypot(x - e.clientX, y - e.clientY);
      if (d < bestD) [best, bestD] = [i, d];
    });
    return best;
  };
  onTap(proj.invert([e.clientX, e.clientY]), hit);
};
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    stopFlight();
    zoom(Math.exp(-e.deltaY * 0.0016));
  },
  { passive: false },
);
canvas.onkeydown = (e) => {
  if (e.key === '+' || e.key === '-') return zoom(e.key === '+' ? 1.25 : 0.8);
  const step = 8 / cam.k;
  const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
  if (!move || S.view === 'trip') return;
  e.preventDefault();
  stopFlight();
  turn(...move);
};

/* ---------- Start ---------- */
const loadMap = async (url, key) => {
  const world = await (await fetch(url)).json();
  const { countries } = world.objects;
  maps[key] = {
    land: globalThis.topojson.merge(world, countries.geometries),
    borders: globalThis.topojson.mesh(world, countries, (a, b) => a !== b),
  };
  dirty = true;
};
export const startGlobe = () => {
  layout();
  requestAnimationFrame(tick);
  loadMap('world-lo.json', 'coarse')
    .catch(() => {})
    .then(() => loadMap('world.json', 'fine'))
    .catch(() => maps.coarse || toast(t('mapBad')));
  fetch('lights.json')
    .then((r) => r.json())
    .then((l) => {
      lights = l;
      dirty = true;
    })
    .catch(() => {});
};
/** For the postcard: a small globe with the route, drawn on another canvas. */
export const drawStamp = (g, x, y, r, trip, m, colors) => {
  const p = geoOrthographic()
    .translate([x, y])
    .scale(r)
    .rotate([-m.lon + 8, -m.lat + 6])
    .clipAngle(90);
  const draw2 = geoPath(p, g);
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fillStyle = css(colors.sea);
  g.fill();
  if (maps.coarse) {
    g.beginPath();
    draw2(maps.coarse.land);
    g.fillStyle = css(colors.land);
    g.fill();
  }
  if (trip.ms.length > 1) {
    g.beginPath();
    draw2({ type: 'LineString', coordinates: trip.ms.map(point) });
    g.lineWidth = r * 0.035;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = RED;
    g.stroke();
  }
  const [px, py] = p(point(m));
  g.beginPath();
  g.arc(px, py, r * 0.075, 0, 7);
  g.fillStyle = RED;
  g.fill();
  g.lineWidth = r * 0.03;
  g.strokeStyle = PAPER;
  g.stroke();
};

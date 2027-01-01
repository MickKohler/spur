// The globe on the page: camera, turning and zooming. What there is to see is in `scene`, how it looks in paint.js.
import { $, small, still, toast, hideToast } from './dom.js';
import { RAD, distance, wrapLon } from './geo.js';
import { DAYLIGHT, altitude, css, inkOn, isLight, lightAt, mixLight, sunAt } from './light.js';
import { Painter, STEPS, loadWorld, mapThere, onPhoto, toVector } from './paint.js';
import { Earth } from './earth.js';
import { S, point, setFlag } from './state.js';
import { t } from './i18n.js';

export const scene = {
  clock: Date.now(),
  trips: [], // home: all routes
  active: -1, // home: the trip in front
  trip: null, // trip: { ms, k, curve }
  at: null, // trip: position { ll, time, i, f }
  index: 0,
  shown: Infinity, // trip: how many stops can be seen yet
  sky: 40, // height of the sun over the home page, in degrees
  pin: null, // write: chosen place
};
export const cam = { lon: 12, lat: 28, k: 1 };

const canvas = $('globe');
const painter = Painter(canvas);
const { geoInterpolate, geoCentroid } = globalThis.d3;
let W = 0;
let H = 0;
let dpr = 1;
// Where the globe sits and how large it is. It glides to `goal` when the view changes.
export const stage = { x: 0, y: 0, r: 0 };
export const goal = { x: 0, y: 0, r: 300 };
let dirty = true;
let step = 0.016; // seconds since the last frame
let slow = false; // weak device: draw fewer pixels and stop turning on its own
let flight = null;
let follow = null; // a function that returns where the camera should be, or null when it is free
let spinning = !still;
let held = false;
const spin = { lon: 0, lat: 0 }; // momentum after a drag

export const redraw = () => (dirty = true);
const WORDS = ['h1', '.sub', '.note', '.quote']; // what can be read at home
/** At home on a phone: the room between the last words and the trips. The buttons may float on the globe. */
const roomBelowWords = () => {
  const find = (selector) => $('panel').querySelector('.hello ' + selector);
  const end = (e) => (e ? e.offsetTop + e.offsetHeight : 0);
  const words = $('panel').querySelectorAll(WORDS.map((w) => '.hello ' + w).join());
  const top = Math.max(0, ...[...words].map(end)) + 10;
  const bottom = end(find('.ways')) || $('panel').querySelector('.shelf')?.offsetTop || H * 0.8;
  if (top < 20 || bottom - top < 120) return null;
  return { y: (top + bottom) / 2, r: Math.min(W * 0.44, H * 0.21, (bottom - top) / 2) };
};
/** On a large screen the globe moves aside until it touches none of the words. */
const besideWords = ({ x, y, r }) => {
  const range = document.createRange();
  for (const e of $('panel').querySelectorAll(WORDS.map((w) => '.hello ' + w).join())) {
    range.selectNodeContents(e);
    // Measured from the element, because it may still be gliding in.
    const box = e.getBoundingClientRect();
    for (const line of range.getClientRects()) {
      const [top, bottom] = [line.top, line.bottom].map((v) => v - box.top + e.offsetTop);
      const away = Math.max(0, top - y, y - bottom); // from the height of the globe's middle
      if (away < r) x = Math.max(x, line.right - box.left + e.offsetLeft + 26 + Math.sqrt(r * r - away * away));
    }
  }
  return x;
};
export const layout = () => {
  dpr = slow ? 1 : Math.min(2, devicePixelRatio || 1);
  W = innerWidth;
  H = innerHeight;
  painter.size(W, H, dpr);
  const view = S.view === 'plan' ? 'write' : S.view;
  const home = view === 'home';
  // Messages run by, the page itself comes later.
  const flowing = ['flowing', 'opening'].some((name) => document.body.classList.contains(name));
  if (small()) {
    // While there is only text to read, the globe looks in from the corner.
    const aside = S.view === 'read' && !scene.trip;
    goal.x = aside ? W * 1.02 : W / 2;
    // It leaves the lower half to the messages.
    goal.y = H * (aside ? 0.075 : flowing ? 0.4 : { home: 0.575, trip: 0.22, read: 0.17, write: 0.13, about: 0.12 }[view]);
    goal.r = aside
      ? W * 0.33
      : {
          home: Math.min(W * 0.44, H * 0.21),
          trip: Math.min(W * 0.44, H * 0.19),
          read: H * 0.16,
          write: H * 0.1,
          about: H * 0.1,
        }[view];
    if (home && !flowing) Object.assign(goal, roomBelowWords());
  } else {
    // At home the globe is larger than the space it has. Everywhere else it stands beside the text.
    const column = home ? 0 : document.querySelector('.ground').offsetWidth;
    goal.x = home ? W * 0.745 : column + (W - column) / 2;
    goal.y = H * { home: 0.52, trip: 0.47, read: 0.5, write: 0.5, about: 0.5 }[view];
    goal.r = home ? Math.min(W * 0.37, H * 0.55) : Math.min((W - column) * 0.44, H * 0.4);
    if (home && !flowing) goal.x = Math.min(W * 0.84, besideWords(goal));
  }
  if (!stage.r || still) Object.assign(stage, goal);
  dirty = true;
};

/* ---------- Camera ---------- */
const ease = (f) => (f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2);
/** Moves `a` towards `b` smoothly and independently of the frame rate. */
export const damp = (a, b, speed, seconds) => b + (a - b) * Math.exp(-speed * seconds);
export const flying = () => !!flight;
export const stopFlight = () => {
  flight = null;
  spinning = false;
};
/** Flies to a fixed place, or to a moving one if `to` is a function. */
export const flyTo = (to, ms = 1500) => {
  const target = typeof to === 'function' ? to : () => ({ ...start, ...to });
  const start = { ...cam };
  spin.lon = spin.lat = 0;
  if (still) {
    Object.assign(cam, target());
    dirty = true;
    return;
  }
  flight = { from: start, target, begin: performance.now(), ms: Math.max(1, ms) };
};
/** From now on the camera sticks to what `f` returns, with a flight to get there. */
export const setFollow = (f, ms = 1400) => {
  follow = f;
  if (f) flyTo(f, ms);
};
const releaseCamera = () => {
  follow = null;
  flight = null;
  spinning = false;
};
export const following = () => !!follow;

/** The free space for the globe, measured in its radius. At home the text floats above it and takes nothing away. */
const viewport = () => {
  const beside = S.view === 'home' ? 0 : $('panel').offsetWidth;
  return (small() ? Math.min(W, H * 0.4) : Math.min(W - beside, H * 0.8)) / goal.r;
};
export const centre = (moments) => geoCentroid({ type: 'MultiPoint', coordinates: moments.map(point) });
export const zoomFor = (moments) => {
  let extent = 0.001;
  const c = centre(moments);
  for (const m of moments) extent = Math.max(extent, 2 * distance(c, point(m)));
  // A weekend nearby comes as close as a week in Japan. A single place keeps its surroundings.
  return Math.min(extent > 0.0012 ? 90 : 15, Math.max(1.5, viewport() / extent));
};

/* ---------- Route ---------- */
const toLonLat = ([x, y, z]) => [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
/** One soft curve through all moments (Catmull-Rom on the sphere), STEPS points per leg. */
export const curveThrough = (moments) => {
  const v = moments.map((m) => toVector(point(m)));
  const legs = [];
  for (let i = 0; i < v.length - 1; i++) {
    const [p0, p1, p2, p3] = [v[i - 1] || v[i], v[i], v[i + 1], v[i + 2] || v[i + 1]];
    const leg = [];
    for (let s = 0; s <= STEPS; s++) {
      const u = s / STEPS;
      const q = p1.map((_, k) => {
        const [a, b, c, d] = [p0[k], p1[k], p2[k], p3[k]];
        // Mixing in 30 % of the direct way keeps the curve from swinging too far out.
        return b + 0.35 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))) + 0.3 * u * (c - b);
      });
      leg.push(toLonLat(q));
    }
    legs.push(leg);
  }
  return legs;
};
/** Position on the trip: p = 2.4 is 40 % of the way from the third to the fourth moment. */
export const positionAt = (trip, p, utc, room = viewport()) => {
  const { ms, k, curve } = trip;
  const i = Math.max(0, Math.min(ms.length - 1, Math.floor(p)));
  const a = ms[i];
  const b = ms[Math.min(ms.length - 1, i + 1)];
  const f = ease(Math.max(0, Math.min(1, (p - i - 0.1) / 0.8)));
  let ll = point(a);
  if (curve[i] && f > 0) {
    const s = Math.min(STEPS - 1, Math.floor(f * STEPS));
    ll = geoInterpolate(curve[i][s], curve[i][s + 1])(f * STEPS - s);
  }
  // The clock turns once at most, however many days lie in between.
  const day = 864e5;
  const span = utc(b) - utc(a);
  const turn = ((span % day) + day) % day;
  const time = utc(a) + Math.floor(span / day) * day * Math.round(f) + turn * f;
  // The colours go straight from one stop to the next. Following the clock, they would run through every dusk and dawn between.
  const [from, to] = [a, b].map((m) => altitude(point(m), sunAt(utc(m))));
  const light = mixLight(lightAt(from), lightAt(to), f);
  const dark = +(from < -7) * (1 - f) + +(to < -7) * f; // how bright the city lights are
  const d = distance(point(a), point(b));
  const mid = Math.min(k, (room * 0.6) / Math.max(d, 1e-4));
  return { ll, time, light, dark, i, f, k: k * (mid / k) ** Math.sin(Math.PI * f), offset: a.o + (b.o - a.o) * Math.round(f) };
};

/** Where a place is on the page right now, or null if it is on the far side. */
export const onScreen = (ll) => painter.project(ll);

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
  document.documentElement.classList.toggle('satellite', on);
  setFlag('spur-sat', on);
  $('style').querySelector('span').textContent = t(on ? 'map' : 'satellite');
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

let lastSky = '';
const themeColor = document.querySelector('meta[name=theme-color]');
/** The page itself takes on the light: one colour for the ground, one for everything on it. */
const tint = (light) => {
  const color = css(light.sky);
  if (color === lastSky) return;
  lastSky = color;
  const ink = inkOn(light.sky);
  const { style } = document.documentElement;
  style.setProperty('--sky', color);
  style.setProperty('--sea', css(light.sea));
  style.setProperty('--ink', ink);
  document.documentElement.classList.toggle('dark', isLight(ink));
  themeColor.content = color;
};

let night = 1; // how much of the night side is shown: all of it from afar, none on a trip
let light = null; // the colours of page and map. They follow the scene a little late, so that light never jumps.
const draw = () => {
  const onTrip = scene.trip && scene.at;
  // While a trip is edited nobody travels, so there is only the light of one place.
  const wanted = onTrip ? (scene.at.light ?? lightAt(altitude(scene.at.ll, sunAt(scene.clock)))) : lightAt(scene.sky);
  light = light === null || still ? wanted : mixLight(light, wanted, 1 - Math.exp(-5 * step));
  if (Object.keys(wanted).some((key) => wanted[key].some((v, i) => Math.abs(v - light[key][i]) > (key === 'dim' ? 0.003 : 0.4))))
    dirty = true;
  else light = wanted;
  tint(light);
  painter.aim(cam, stage);
  const satellite = () => {
    const moving = !!flight || (held && travelled > 40);
    const { x, y, r } = stage;
    earth.draw({ w: W, h: H, dpr, cx: x, cy: y, R: cam.k * r, lon: cam.lon, lat: cam.lat, moving });
    return satCanvas;
  };
  for (const trip of scene.trips) trip.curve ??= curveThrough(trip.ms);
  const picture = S.satellite && earth?.ready ? satellite : null;
  night = still ? +!onTrip : damp(night, +!onTrip, 2.6, step);
  if (Math.abs(night - +!onTrip) > 0.01) dirty = true;
  // From afar one sees day and night at once, up close the hour of the moment.
  const map = mixLight(light, DAYLIGHT, night);
  if (painter.paint(scene, { light: map, seconds: step, home: S.view === 'home', picture, night })) dirty = true;
};
onPhoto(redraw);

/* ---------- Render loop ---------- */
const tickers = new Set();
export const onTick = (f) => {
  tickers.add(f);
  return () => tickers.delete(f);
};
// Ten slow frames out of the last twenty while something moves, and the globe takes it easier from then on.
let previous = 0;
let recent = [];
const watchSpeed = (gap, moving) => {
  if (slow || document.hidden || !moving) return;
  recent = [...recent.slice(-19), gap > 60];
  if (recent.filter(Boolean).length < 10) return;
  slow = true;
  spinning = false;
  layout();
};
const tick = (now) => {
  requestAnimationFrame(tick);
  const gap = previous ? now - previous : 16;
  previous = now;
  step = Math.min(0.05, gap / 1000);
  watchSpeed(gap, flight || spinning);
  for (const key of ['x', 'y', 'r']) {
    if (Math.abs(stage[key] - goal[key]) < 0.3) {
      stage[key] = goal[key];
      continue;
    }
    stage[key] = damp(stage[key], goal[key], 6, step);
    dirty = true;
  }
  for (const f of tickers) f(now, step);
  if (flight) {
    const { from, target, begin, ms } = flight;
    const to = { ...from, ...target() };
    // The time stamp of a frame can lie just before the start of the flight.
    const f = Math.max(0, Math.min(1, (now - begin) / ms));
    const e = ease(f);
    [cam.lon, cam.lat] = geoInterpolate([from.lon, from.lat], [to.lon, to.lat])(e);
    cam.k = from.k * (to.k / from.k) ** e;
    if (f >= 1) flight = null;
    dirty = true;
  } else if (follow && !held) {
    const to = follow();
    if (Math.abs(cam.lon - to.lon) + Math.abs(cam.lat - to.lat) + Math.abs(cam.k - to.k) > 1e-5) {
      Object.assign(cam, to);
      dirty = true;
    }
  } else if (Math.abs(spin.lon) + Math.abs(spin.lat) > 0.002) {
    // let go of the globe and it rolls on
    turn(spin.lon * step * 60, spin.lat * step * 60);
    spin.lon *= Math.exp(-3.2 * step);
    spin.lat *= Math.exp(-3.2 * step);
  } else if (spinning && S.view === 'home' && !held && mapThere()) {
    cam.lon = wrapLon(cam.lon + step * 1.3);
    dirty = true;
  }
  if (!dirty) return;
  dirty = false;
  draw();
};

/* ---------- Input ---------- */
const pointers = new Map();
let travelled = 0;
let pinch = 0;
let onTap = () => {};
export const setTap = (f) => (onTap = f);

const zoom = (f) => {
  cam.k = Math.max(0.8, Math.min(120, cam.k * f));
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
  spin.lon = spin.lat = 0;
  flight = null;
  spinning = false;
};
canvas.onpointermove = (e) => {
  const old = pointers.get(e.pointerId);
  if (!old) return;
  const [dx, dy] = [e.clientX - old[0], e.clientY - old[1]];
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  travelled += Math.abs(dx) + Math.abs(dy);
  if (travelled > 7) follow = null;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoom(d / pinch);
    pinch = d;
    return;
  }
  const perPixel = 1 / (cam.k * stage.r * RAD);
  const [dLon, dLat] = [(-dx * perPixel) / Math.max(0.3, Math.cos(cam.lat * RAD)), dy * perPixel];
  turn(dLon, dLat);
  spin.lon = spin.lon * 0.6 + dLon * 0.4;
  spin.lat = spin.lat * 0.6 + dLat * 0.4;
};
canvas.onpointerup = canvas.onpointercancel = (e) => {
  pointers.delete(e.pointerId);
  held = pointers.size > 0;
  pinch = 0;
  dirty = true;
  if (still) spin.lon = spin.lat = 0;
  if (travelled > 7 || e.type !== 'pointerup') return;
  if (Math.hypot(e.clientX - stage.x, e.clientY - stage.y) > cam.k * stage.r) return;
  const hit = (moments, id = null) => {
    if (id && painter.onTile(id, e.clientX, e.clientY)) return 0;
    let best = -1;
    let bestD = 1;
    moments.forEach((m, i) => {
      const p = painter.project(point(m));
      if (!p) return;
      const d = Math.hypot(p[0] - e.clientX, p[1] - e.clientY) / Math.max(24, painter.radius(m.id));
      if (d < bestD) [best, bestD] = [i, d];
    });
    return best;
  };
  onTap(painter.unproject([e.clientX, e.clientY]), hit);
};
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    releaseCamera();
    zoom(Math.exp(-e.deltaY * 0.0016));
  },
  { passive: false },
);
canvas.onkeydown = (e) => {
  if (e.key === '+' || e.key === '-') {
    releaseCamera();
    return zoom(e.key === '+' ? 1.25 : 0.8);
  }
  const by = 8 / cam.k;
  const move = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }[e.key];
  if (!move || S.view === 'trip' || S.view === 'read') return;
  e.preventDefault();
  releaseCamera();
  turn(...move);
};

/* ---------- Start ---------- */
let ready;
/** Resolves as soon as there is a map to look at. */
export const mapReady = new Promise((resolve) => (ready = resolve));
export const startGlobe = () => {
  layout();
  requestAnimationFrame(tick);
  loadWorld(() => {
    dirty = true;
    if (mapThere()) ready();
  }).then((good) => {
    ready();
    if (!good) toast(t('mapBad'));
  });
};

// The globe: camera, drawing, turning and zooming. What there is to see is in `scene`.
import { $, small, still, toast, hideToast } from './dom.js';
import { RAD, distance, wrapLon } from './geo.js';
import { altitude, atmosphere, css, inkOn, isLight, mix, sunAt } from './light.js';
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
  pin: null, // write: chosen place
};
export const cam = { lon: 12, lat: 28, k: 1 };

const canvas = $('globe');
const cx = canvas.getContext('2d');
const landLayer = document.createElement('canvas');
const lx = landLayer.getContext('2d');
const { geoOrthographic, geoPath, geoCircle, geoInterpolate, geoCentroid } = globalThis.d3;
const proj = geoOrthographic().precision(0.4);
const path = geoPath(proj, cx);
const outline = geoPath(proj);
let W = 0;
let H = 0;
let dpr = 1;
// Where the globe sits and how large it is. It glides to `goal` when the view changes.
const stage = { x: 0, y: 0, r: 0 };
const goal = { x: 0, y: 0, r: 300 };
let dirty = true;
let slow = false; // weak device: draw fewer pixels and stop turning on its own
let flight = null;
let follow = null; // a function that returns where the camera should be, or null when it is free
let spinning = !still;
let held = false;
const spin = { lon: 0, lat: 0 }; // momentum after a drag
const maps = {};
let lights = [];

export const redraw = () => (dirty = true);
export const layout = () => {
  dpr = slow ? 1 : Math.min(2, devicePixelRatio || 1);
  W = innerWidth;
  H = innerHeight;
  for (const c of [canvas, landLayer])
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
  if (small()) {
    goal.x = W / 2;
    goal.y = H * { home: 0.455, trip: 0.23, write: 0.13 }[S.view];
    goal.r = { home: Math.min(W * 0.44, H * 0.22), trip: Math.min(W * 0.44, H * 0.19), write: H * 0.1 }[S.view];
  } else {
    const column = S.view === 'home' ? 0 : $('panel').offsetWidth + 40;
    goal.x = S.view === 'home' ? W * 0.6 : column + (W - column) / 2;
    goal.y = H * { home: 0.43, trip: 0.47, write: 0.5 }[S.view];
    goal.r = S.view === 'home' ? Math.min(W * 0.33, H * 0.39) : Math.min((W - column) * 0.44, H * 0.4);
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
  flight = { from: start, target, begin: performance.now(), ms };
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

const viewport = () => (small() ? Math.min(W, H * 0.4) : Math.min(W - $('panel').offsetWidth, H * 0.8)) / goal.r;
export const centre = (moments) => geoCentroid({ type: 'MultiPoint', coordinates: moments.map(point) });
export const zoomFor = (moments) => {
  let extent = 0.02;
  const c = centre(moments);
  for (const m of moments) extent = Math.max(extent, 2 * distance(c, point(m)));
  return Math.min(15, Math.max(1.5, (viewport() * 1.15) / extent));
};

/* ---------- Route ---------- */
const STEPS = 32;
const toVector = ([lon, lat]) => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];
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
export const positionAt = (trip, p, utc) => {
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
  const d = distance(point(a), point(b));
  const mid = Math.min(k, (viewport() * 0.6) / Math.max(d, 1e-4));
  return { ll, time, i, f, k: k * (mid / k) ** Math.sin(Math.PI * f), offset: a.o + (b.o - a.o) * Math.round(f) };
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
  document.documentElement.classList.toggle('satellite', on);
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
const rgba = (rgb, a) => `rgba(${rgb.map(Math.round)},${a})`;
const circle = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, 7);
};
const glowAt = (g, x, y, r, rgb, a) => {
  const c = g.createRadialGradient(x, y, 0, x, y, r);
  c.addColorStop(0, rgba(rgb, a));
  c.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = c;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
};

// Colours are fixed to the ground, so each part of the world keeps its own.
const PAINT = [
  [[8, 50], '#ff7f6b'],
  [[-10, 28], '#ffc14d'],
  [[25, 2], '#ff9d4a'],
  [[32, -30], '#ffd45e'],
  [[45, 30], '#ff8e9e'],
  [[80, 22], '#ff6f91'],
  [[70, 58], '#ffa3b5'],
  [[105, 35], '#c78bff'],
  [[130, 62], '#8f9bff'],
  [[138, 36], '#ff7ab8'],
  [[118, 0], '#ff9a6b'],
  [[134, -25], '#ffb05c'],
  [[-100, 58], '#6fe0c8'],
  [[-98, 38], '#56d8a4'],
  [[-85, 14], '#a5e36a'],
  [[-60, -8], '#4fd08a'],
  [[-65, -38], '#7ddfd0'],
  [[-42, 72], '#e8f6ff'],
  [[0, -85], '#f2f8ff'],
  [[18, 66], '#ff9fc6'],
].map(([ll, h]) => [ll, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))]);

// Up close only a small part of the coast is in view. Points far outside it are thinned out,
// and that thinned map is reused until the camera has moved on.
let local = null;
const mapInView = () => {
  if (cam.k < 2.4 || !maps.fine) return maps.coarse || maps.fine;
  const here = [cam.lon, cam.lat];
  const view = Math.asin(Math.min(1, Math.hypot(W, H) / 2 / (cam.k * stage.r)));
  if (local && distance(here, local.at) + view < local.radius && local.radius < view * 6) return local;
  const radius = Math.min(3.2, view * 2.6);
  const near = Math.cos(radius);
  const c = toVector(here);
  const inside = (ll) => {
    const v = toVector(ll);
    return v[0] * c[0] + v[1] * c[1] + v[2] * c[2] > near;
  };
  // Only long coastlines are thinned. A small island reduced to three points in a row would turn inside out
  // and flood the whole map with land, so small ones are kept whole or left out.
  const LONG = 220;
  const thin = (ring) =>
    ring.length < LONG ? ring : ring.filter((ll, i) => i === 0 || i === ring.length - 1 || i % 14 === 0 || inside(ll));
  const wanted = (polygon) => polygon[0].length >= LONG || polygon[0].some(inside);
  local = {
    at: here,
    radius,
    land: {
      type: 'MultiPolygon',
      coordinates: maps.fine.land.coordinates.filter(wanted).map((p) => p.map(thin)),
    },
    borders: { type: 'MultiLineString', coordinates: maps.fine.borders.coordinates.filter((l) => l.some(inside)) },
  };
  return local;
};

const drawMap = (air, sun, onTrip) => {
  const r = cam.k * stage.r;
  const { x, y } = stage;
  // atmosphere
  const halo = cx.createRadialGradient(x, y, r * 0.98, x, y, r * 1.22);
  halo.addColorStop(0, 'rgba(255,255,255,.55)');
  halo.addColorStop(0.35, 'rgba(255,255,255,.18)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = halo;
  cx.fillRect(0, 0, W, H);
  // sea, lit from the upper left
  const sea = cx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.05, x, y, r * 1.05);
  sea.addColorStop(0, css(mix(air.sea, [255, 255, 255], 0.28)));
  sea.addColorStop(0.45, css(air.sea));
  sea.addColorStop(1, css(air.deep));
  circle(cx, x, y, r);
  cx.fillStyle = sea;
  cx.fill();
  const map = mapInView();
  if (map) {
    const coast = new Path2D();
    outline.context(coast)(map.land);
    lx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lx.clearRect(0, 0, W, H);
    lx.globalCompositeOperation = 'source-over';
    const lit = (rgb) => rgb.map((v, i) => (v * air.tint[i]) / 255);
    lx.fillStyle = css(lit(PAINT[0][1]));
    lx.fill(coast);
    lx.globalCompositeOperation = 'source-atop';
    for (const [ll, rgb] of PAINT) {
      const d = distance(ll, [cam.lon, cam.lat]);
      if (d > 2.1) continue;
      // behind the horizon the anchor slides along the edge
      const a = Math.atan2(...screenDirection(ll));
      const s = Math.sin(Math.min(d, Math.PI / 2)) * r;
      glowAt(lx, x + Math.sin(a) * s, y - Math.cos(a) * s, r * 0.62, lit(rgb), 0.92);
    }
    lx.beginPath();
    outline.context(lx)(map.borders);
    lx.strokeStyle = 'rgba(255,255,255,.38)';
    lx.lineWidth = Math.min(1.6, 0.6 + cam.k * 0.07);
    lx.stroke();
    // a little depth: the lower left lies in shade, the upper right in light
    const light = lx.createLinearGradient(0, H, W, 0);
    light.addColorStop(0, 'rgba(120,40,190,.24)');
    light.addColorStop(0.5, 'rgba(255,255,255,0)');
    light.addColorStop(1, 'rgba(255,238,170,.34)');
    lx.fillStyle = light;
    lx.fillRect(0, 0, W, H);
    cx.save();
    cx.translate(0, Math.min(6, 1.5 + cam.k * 0.4));
    cx.fillStyle = 'rgba(20,20,110,.2)';
    cx.fill(coast);
    cx.restore();
    cx.drawImage(landLayer, 0, 0, W, H);
  }
  // night falls softly instead of in one hard line
  if (!onTrip) {
    const night = geoCircle().center([wrapLon(sun[0] + 180), -sun[1]]);
    cx.fillStyle = 'rgba(24,18,110,.034)';
    for (let a = 102; a >= 64; a -= slow ? 4 : 1.6) {
      cx.beginPath();
      path(night.radius(a)());
      cx.fill();
    }
  }
  const glow = onTrip ? Math.min(2.2, 1.1 + cam.k * 0.08) : Math.max(0.8, stage.r / 300);
  for (const c of lights) {
    if (!visible(c) || altitude(c, sun) > -7) continue;
    const [px, py] = proj(c);
    if (px < 0 || px > W || py < 0 || py > H) continue;
    cx.fillStyle = 'rgba(255,214,140,.25)';
    circle(cx, px, py, glow * 2.2);
    cx.fill();
    cx.fillStyle = '#fff0c4';
    circle(cx, px, py, glow * 0.7);
    cx.fill();
  }
  // gloss and a darker rim make it a ball
  const rim = cx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.2, x, y, r);
  rim.addColorStop(0, 'rgba(255,255,255,.16)');
  rim.addColorStop(0.5, 'rgba(255,255,255,0)');
  rim.addColorStop(0.86, 'rgba(20,20,110,.05)');
  rim.addColorStop(1, 'rgba(20,20,110,.38)');
  circle(cx, x, y, r);
  cx.fillStyle = rim;
  cx.fill();
};
/** Direction from the centre of the view to a point, as [right, up]. */
const screenDirection = ([lon, lat]) => {
  const d = (lon - cam.lon) * RAD;
  return [
    Math.cos(lat * RAD) * Math.sin(d),
    Math.cos(cam.lat * RAD) * Math.sin(lat * RAD) - Math.sin(cam.lat * RAD) * Math.cos(lat * RAD) * Math.cos(d),
  ];
};

const stroke = (coordinates, width, color) => {
  cx.beginPath();
  path({ type: 'LineString', coordinates });
  cx.lineCap = cx.lineJoin = 'round';
  cx.lineWidth = width;
  cx.strokeStyle = color;
  cx.stroke();
};
const CORAL = '#ff4d5e';

// Photos as round bubbles on the map. Each is drawn once in a small size and kept.
const bubbles = new Map();
const bubbleFor = (src) => {
  if (!bubbles.has(src)) {
    bubbles.set(src, null);
    const image = new Image();
    image.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      const k = Math.max(160 / image.width, 160 / image.height);
      c.getContext('2d').drawImage(
        image,
        (160 - image.width * k) / 2,
        (160 - image.height * k) / 2,
        image.width * k,
        image.height * k,
      );
      bubbles.set(src, c);
      dirty = true;
    };
    image.src = src;
  }
  return bubbles.get(src);
};
const sizes = new Map(); // current radius of each bubble, so that it can grow and shrink softly
let step = 0.016;
const bubble = (ll, id, src, radius) => {
  if (!visible(ll)) return null;
  const r = still ? radius : damp(sizes.get(id) ?? 0, radius, 9, step);
  if (Math.abs(r - radius) > 0.15) dirty = true;
  sizes.set(id, r);
  const [x, y] = proj(ll);
  if (r < 0.5) return [x, y, r];
  const image = src && r > 9 && bubbleFor(src);
  cx.save();
  cx.shadowColor = 'rgba(12,16,70,.35)';
  cx.shadowBlur = r * 0.7;
  cx.shadowOffsetY = r * 0.18;
  circle(cx, x, y, r);
  cx.fillStyle = '#fff';
  cx.fill();
  cx.restore();
  const inner = r - Math.max(2, r * 0.09);
  circle(cx, x, y, inner);
  if (image) {
    cx.save();
    cx.clip();
    cx.drawImage(image, x - inner, y - inner, inner * 2, inner * 2);
    cx.restore();
  } else {
    cx.fillStyle = CORAL;
    cx.fill();
  }
  return [x, y, r];
};
const label = (text, x, y, size, strong) => {
  cx.font = `${strong ? 700 : 600} ${size}px "Spur Display",sans-serif`;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.lineJoin = 'round';
  cx.lineWidth = size * 0.28;
  cx.strokeStyle = 'rgba(16,20,80,.5)';
  cx.strokeText(text, x, y);
  cx.fillStyle = '#fff';
  cx.fillText(text, x, y);
};

const drawRoute = () => {
  const { ms, curve } = scene.trip;
  const { at } = scene;
  if (curve.length) {
    stroke(curve.flat(), 3, 'rgba(255,255,255,.55)');
    const part = curve[at.i] ? curve[at.i].slice(0, Math.floor(at.f * STEPS) + 1) : [];
    const done = [...curve.slice(0, at.i).flat(), ...part, at.ll];
    if (done.length > 1) {
      stroke(done, 11, 'rgba(255,77,94,.28)');
      stroke(done, 6.5, '#fff');
      stroke(done, 4, CORAL);
    }
  }
  const boxes = [];
  const order = ms.map((_, i) => i).sort((a, b) => (b === scene.index) - (a === scene.index));
  const spots = [];
  // The current moment claims its room first, but is drawn last, on top.
  for (const i of order) {
    const on = i === scene.index;
    const p = visible(point(ms[i])) && proj(point(ms[i]));
    if (!p) continue;
    const full = on ? (small() ? 30 : 40) : ms.length > 24 ? 4 : small() ? 14 : 19;
    const crowded = !on && boxes.some(([x, y, r]) => Math.hypot(x - p[0], y - p[1]) < r + full + 3);
    const r = crowded ? 4 : full;
    boxes.push([p[0], p[1], r]);
    spots.push({ m: ms[i], on, r, named: on || (!crowded && full > 10) });
  }
  const names = [];
  for (const { m, on, r, named } of spots.reverse()) {
    const p = bubble(point(m), m.id, m.photos[0] && scene.photo(m.photos[0]), r);
    if (!p || !named) continue;
    const size = on ? 21 : 14;
    const y = p[1] + p[2] + size * 0.95;
    const half = m.place.length * size * 0.29;
    const box = [p[0] - half, y - size * 0.6, p[0] + half, y + size * 0.6];
    if (!on && names.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
    names.push(box);
    label(m.place, p[0], y, size, on);
  }
  if (at.f > 0.002 && at.f < 0.998 && visible(at.ll)) {
    const [x, y] = proj(at.ll);
    glowAt(cx, x, y, 30, [255, 77, 94], 0.55);
    circle(cx, x, y, 9);
    cx.fillStyle = '#fff';
    cx.fill();
    circle(cx, x, y, 5.5);
    cx.fillStyle = CORAL;
    cx.fill();
  }
};
const drawTrips = () => {
  scene.trips.forEach((trip, i) => {
    const on = i === scene.active;
    trip.curve ??= curveThrough(trip.ms);
    if (trip.curve.length) {
      stroke(trip.curve.flat(), on ? 7 : 5, on ? '#fff' : 'rgba(255,255,255,.75)');
      stroke(trip.curve.flat(), on ? 4 : 2.6, CORAL);
    }
  });
  if (S.view !== 'home') return;
  const front = [...scene.trips.keys()].slice(0, 30).sort((a, b) => (a === scene.active) - (b === scene.active));
  for (const i of front) {
    const trip = scene.trips[i];
    const m = trip.ms.find((x) => x.photos.length) || trip.ms[0];
    bubble(
      point(m),
      'trip:' + trip.name,
      m.photos[0] && scene.photo(m.photos[0]),
      i === scene.active ? (small() ? 30 : 42) : small() ? 15 : 22,
    );
  }
};

let lastTop = '';
const themeColor = document.querySelector('meta[name=theme-color]');
const tint = (air) => {
  const color = css(air.top);
  if (color === lastTop) return;
  lastTop = color;
  const ink = inkOn(mix(air.top, air.middle, 0.35));
  const style = document.documentElement.style;
  style.setProperty('--top', color);
  style.setProperty('--middle', css(air.middle));
  style.setProperty('--low', css(air.low));
  style.setProperty('--glow', css(air.glow));
  style.setProperty('--ink', isLight(ink) ? '#ffffff' : '#101a45');
  document.body.classList.toggle('dark', isLight(ink));
  themeColor.content = color;
};

const draw = () => {
  const onTrip = S.view === 'trip' && scene.at;
  const sun = sunAt(scene.clock);
  const air = atmosphere(onTrip ? altitude(scene.at.ll, sun) : 40);
  tint(air);
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.textAlign = 'start';
  proj
    .translate([stage.x, stage.y])
    .scale(cam.k * stage.r)
    .rotate([-cam.lon, -cam.lat])
    .clipAngle(90)
    .clipExtent([
      [-20, -20],
      [W + 20, H + 20],
    ]);
  cx.clearRect(0, 0, W, H);
  if (S.satellite && earth?.ready) {
    const moving = !!flight || (held && travelled > 40);
    const { x, y, r } = stage;
    earth.draw({ w: W, h: H, dpr, cx: x, cy: y, R: cam.k * r, lon: cam.lon, lat: cam.lat, sun, dim: onTrip ? 1.35 : 1, moving });
    cx.drawImage(satCanvas, 0, 0, W, H);
  } else drawMap(air, sun, onTrip);
  if (onTrip) drawRoute();
  else drawTrips();
  if (scene.pin) bubble(scene.pin, 'pin', null, 13);
};

/* ---------- Render loop ---------- */
const tickers = new Set();
export const onTick = (f) => tickers.add(f);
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
    const f = Math.min(1, (now - begin) / ms);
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
  } else if (spinning && S.view === 'home' && !held && maps.coarse) {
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
  const hit = (moments) => {
    let best = -1;
    let bestD = 1;
    moments.forEach((m, i) => {
      if (!visible(point(m))) return;
      const [x, y] = proj(point(m));
      const d = Math.hypot(x - e.clientX, y - e.clientY) / Math.max(24, sizes.get(m.id) || 0);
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
  if (!move || S.view === 'trip') return;
  e.preventDefault();
  releaseCamera();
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
export const drawStamp = (g, x, y, r, trip, m, air) => {
  const p = geoOrthographic()
    .translate([x, y])
    .scale(r)
    .rotate([-m.lon + 8, -m.lat + 6])
    .clipAngle(90);
  const to = geoPath(p, g);
  const sea = g.createRadialGradient(x - r * 0.4, y - r * 0.45, 0, x, y, r * 1.05);
  sea.addColorStop(0, css(mix(air.sea, [255, 255, 255], 0.3)));
  sea.addColorStop(1, css(air.deep));
  circle(g, x, y, r);
  g.fillStyle = sea;
  g.fill();
  if (maps.coarse) {
    g.beginPath();
    to(maps.coarse.land);
    const nearest = PAINT.reduce((a, b) => (distance(b[0], point(m)) < distance(a[0], point(m)) ? b : a));
    const land = g.createLinearGradient(x - r, y - r, x + r, y + r);
    land.addColorStop(0, css(mix(nearest[1], [255, 255, 255], 0.25)));
    land.addColorStop(1, css(nearest[1]));
    g.fillStyle = land;
    g.fill();
  }
  const [px, py] = p(point(m));
  for (const [radius, color] of [
    [0.12, '#fff'],
    [0.08, CORAL],
  ]) {
    circle(g, px, py, r * radius);
    g.fillStyle = color;
    g.fill();
  }
};

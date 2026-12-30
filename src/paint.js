// Paints the globe: map, night, city lights, routes and photos. Every painter owns one canvas,
// so the page, the postcard and the film all show the same world.
import { small, still } from './dom.js';
import { RAD, distance } from './geo.js';
import { altitude, atmosphere, css, mix, sunAt } from './light.js';
import { point, utc } from './state.js';

const { geoOrthographic, geoPath } = globalThis.d3;
export const CORAL = '#ff4d5e';
export const STEPS = 32; // points of the route from one stop to the next

export const toVector = ([lon, lat]) => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];

/* ---------- The world ---------- */
const maps = {};
let lights = [];
const loadMap = async (url, key) => {
  const world = await (await fetch(url)).json();
  const { countries } = world.objects;
  const land = globalThis.topojson.merge(world, countries.geometries);
  const borders = globalThis.topojson.mesh(world, countries, (a, b) => a !== b);
  maps[key] = {
    land,
    borders,
    rings: land.coordinates.map((polygon) => polygon.map(measure)),
    lines: borders.coordinates.map(measure),
  };
};
/** A line of the map with everything that decides quickly whether it is in view: its points as vectors, its middle, its reach. */
const measure = (points) => {
  const vectors = new Float32Array(points.length * 3);
  const middle = [0, 0, 0];
  points.forEach((ll, i) => {
    const v = toVector(ll);
    vectors.set(v, i * 3);
    for (let k = 0; k < 3; k++) middle[k] += v[k];
  });
  const length = Math.hypot(...middle) || 1;
  const [x, y, z] = middle.map((m) => m / length);
  let least = 1;
  for (let i = 0; i < vectors.length; i += 3) least = Math.min(least, vectors[i] * x + vectors[i + 1] * y + vectors[i + 2] * z);
  return { points, vectors, middle: [x, y, z], reach: Math.acos(Math.max(-1, least)) };
};
/** Loads a rough map first, then a fine one and the city lights. `changed` runs after each. */
export const loadWorld = async (changed) => {
  fetch('lights.json')
    .then((r) => r.json())
    .then((l) => {
      lights = l;
      changed();
    })
    .catch(() => {});
  await loadMap('world-lo.json', 'coarse').catch(() => {});
  changed();
  await loadMap('world.json', 'fine').catch(() => {});
  changed();
  return !!(maps.coarse || maps.fine);
};
export const mapThere = () => !!(maps.coarse || maps.fine);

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

// Photos as round bubbles on the map. Each is drawn once in a small size and kept, together with the time it arrived.
const bubbles = new Map();
const waiting = new Set();
const V = new URLSearchParams(location.search).get('v') || 'a';
globalThis.BUBBLES = bubbles;
const bubbleFor = (src) => {
  if (!bubbles.has(src)) {
    bubbles.set(src, null);
    const image = new Image();
    image.onload = async () => {
      const k = Math.max(160 / image.width, 160 / image.height);
      const small = (options) => {
        const c = document.createElement('canvas');
        c.width = c.height = 160;
        c.getContext('2d', options).drawImage(image, (160 - image.width * k) / 2, (160 - image.height * k) / 2, image.width * k, image.height * k);
        return c;
      };
      let picture;
      if (V === 'a') picture = small({ willReadFrequently: true });
      if (V === 'b') picture = image;
      if (V === 'c') {
        const blob = await new Promise((ok) => small().toBlob(ok, 'image/jpeg', 0.9));
        picture = new Image();
        picture.src = URL.createObjectURL(blob);
        await picture.decode();
      }
      if (V === 'd') picture = small();
      if (V === 'e') {
        await image.decode();
        picture = small({ willReadFrequently: true });
      }
      bubbles.set(src, { picture, since: performance.now() });
      waiting.forEach((f) => f());
    };
    image.src = src;
  }
  return bubbles.get(src);
};
/** `f` runs whenever a photo has arrived. */
export const onPhoto = (f) => waiting.add(f);
export const preloadPhoto = bubbleFor;

// A stop without a photo shows the sky it had: its colours, and the sun or the moon.
const skies = new Map();
const skyOf = (m) => {
  const key = `${m.lat},${m.lon},${m.t}`;
  if (!skies.has(key)) {
    const height = altitude(point(m), sunAt(utc(m)));
    skies.set(key, { height, air: atmosphere(height) });
  }
  return skies.get(key);
};
const drawSky = (g, { height, air }, x, y, r) => {
  const c = g.createLinearGradient(x, y - r, x, y + r);
  c.addColorStop(0, css(air.top));
  c.addColorStop(0.6, css(air.middle));
  c.addColorStop(1, css(air.low));
  circle(g, x, y, r);
  g.fillStyle = c;
  g.fill();
  if (r < 8) return;
  g.save();
  g.clip();
  const up = Math.max(-0.75, Math.min(0.42, height / 70));
  if (height > -5) {
    circle(g, x, y + r * (0.36 - up * 1.1), r * 0.36);
    g.fillStyle = height > 12 ? '#fff3b8' : '#ffe08a';
    g.fill();
  } else {
    circle(g, x + r * 0.08, y - r * 0.14, r * 0.34);
    g.fillStyle = '#f4f1ff';
    g.fill();
    circle(g, x + r * 0.24, y - r * 0.24, r * 0.29);
    g.fillStyle = css(mix(air.top, air.middle, 0.35));
    g.fill();
  }
  g.restore();
};

const NIGHT = 128;

/* ---------- One canvas ---------- */
export const Painter = (canvas) => {
  const cx = canvas.getContext('2d');
  const landLayer = document.createElement('canvas');
  const lx = landLayer.getContext('2d');
  const nightLayer = document.createElement('canvas');
  nightLayer.width = nightLayer.height = NIGHT;
  const nx = nightLayer.getContext('2d');
  const nightPixels = nx.createImageData(NIGHT, NIGHT);
  const proj = geoOrthographic().precision(0.4);
  const path = geoPath(proj, cx);
  const outline = geoPath(proj);
  // The points of a coast are so close together that straight lines between them are enough.
  const flat = geoOrthographic().precision(0);
  const flatPath = geoPath(flat);
  const sizes = new Map(); // current radius of each bubble, so that it can grow and shrink softly
  let W = 0;
  let H = 0;
  let dpr = 1;
  let cam = { lon: 0, lat: 0, k: 1 };
  let stage = { x: 0, y: 0, r: 1 };
  let step = 0.016;
  let busy = false; // something is still growing

  const size = (w, h, density) => {
    [W, H, dpr] = [w, h, density];
    for (const c of [canvas, landLayer])
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
  };
  const aim = (camera, at) => {
    cam = camera;
    stage = at;
    for (const p of [proj, flat])
      p.translate([stage.x, stage.y])
        .scale(cam.k * stage.r)
        .rotate([-cam.lon, -cam.lat])
        .clipAngle(90)
        .clipExtent([
          [-20, -20],
          [W + 20, H + 20],
        ]);
  };
  const visible = (ll) => distance(ll, [cam.lon, cam.lat]) < 1.5;

  // Of fifty thousand points along the coast only a few matter for one picture: those in view, and of these not more than
  // a pixel can show. What lies outside is thinned out. The result is kept until the camera has moved on.
  const LONG = 220; // shorter lines are kept whole or left out, see below
  let local = null;
  const mapInView = () => {
    if (cam.k < 2.4 || !maps.fine) return maps.coarse || maps.fine;
    const here = [cam.lon, cam.lat];
    const size = cam.k * stage.r;
    const view = Math.asin(Math.min(1, Math.hypot(W, H) / 2 / size));
    if (local && distance(here, local.at) + view < local.radius && Math.abs(Math.log(cam.k / local.k)) < 0.2) return local;
    const radius = Math.min(3.2, view * 1.35 + 0.02);
    const near = Math.cos(radius);
    const same = Math.cos(0.8 / size); // closer than this is the same pixel
    const [x, y, z] = toVector(here);
    const seen = ({ middle: [a, b, c], reach }) => Math.acos(Math.min(1, a * x + b * y + c * z)) < reach + radius;
    const thin = ({ points, vectors: v }) => {
      if (points.length < LONG) return points;
      let last = -1;
      return points.filter((_, i) => {
        const j = i * 3;
        const inside = v[j] * x + v[j + 1] * y + v[j + 2] * z > near;
        const close = last >= 0 && v[j] * v[last] + v[j + 1] * v[last + 1] + v[j + 2] * v[last + 2] > same;
        const keep = i === 0 || i === points.length - 1 || (inside ? !close : i % 14 === 0);
        if (keep) last = j;
        return keep;
      });
    };
    // A small island reduced to three points in a row would turn inside out and flood the whole map with land.
    // So small ones are never thinned: they are in view and large enough to be seen, or they are left out.
    const wanted = ([outer]) => outer.points.length >= LONG || (seen(outer) && outer.reach * size > 0.9);
    local = {
      at: here,
      k: cam.k,
      radius,
      land: { type: 'MultiPolygon', coordinates: maps.fine.rings.filter(wanted).map((polygon) => polygon.map(thin)) },
      borders: { type: 'MultiLineString', coordinates: maps.fine.lines.filter(seen).map((l) => l.points) },
    };
    return local;
  };
  // While the camera rests, the outline stays the same, however much the light changes.
  let drawn = null;
  const outlines = () => {
    const map = mapInView();
    if (!map) return null;
    const { x, y, r } = stage;
    const key = [cam.lon, cam.lat, cam.k, x, y, r, W, H].join();
    if (drawn?.key === key && drawn.map === map) return drawn;
    const coast = new Path2D();
    flatPath.context(coast)(map.land);
    const borders = new Path2D();
    outline.context(borders)(map.borders);
    return (drawn = { key, map, coast, borders });
  };

  /** Direction from the centre of the view to a point, as [right, up]. */
  const screenDirection = ([lon, lat]) => {
    const d = (lon - cam.lon) * RAD;
    return [
      Math.cos(lat * RAD) * Math.sin(d),
      Math.cos(cam.lat * RAD) * Math.sin(lat * RAD) - Math.sin(cam.lat * RAD) * Math.cos(lat * RAD) * Math.cos(d),
    ];
  };

  // The night side, worked out for a few thousand points of the ball and scaled up. That leaves no edges.
  const drawNight = (sun, strength) => {
    const { x, y } = stage;
    const r = cam.k * stage.r;
    const [right, up] = screenDirection(sun);
    const front = Math.cos(distance(sun, [cam.lon, cam.lat]));
    const { data } = nightPixels;
    for (let j = 0, i = 0; j < NIGHT; j++)
      for (let k = 0; k < NIGHT; k++, i += 4) {
        const u = ((k + 0.5) / NIGHT) * 2 - 1;
        const v = 1 - ((j + 0.5) / NIGHT) * 2;
        const light = u * right + v * up + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * front;
        const f = Math.max(0, Math.min(1, (0.16 - light) / 0.5));
        data[i] = 20;
        data[i + 1] = 16;
        data[i + 2] = 92;
        data[i + 3] = 172 * strength * f * f * (3 - 2 * f);
      }
    nx.putImageData(nightPixels, 0, 0);
    cx.save();
    circle(cx, x, y, r);
    cx.clip();
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(nightLayer, x - r, y - r, 2 * r, 2 * r);
    cx.restore();
  };

  const drawMap = (air, sun, close, night) => {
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
    const lines = outlines();
    if (lines) {
      const { coast, borders } = lines;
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
        const [px, py, reach] = [x + Math.sin(a) * s, y - Math.cos(a) * s, r * 0.62];
        if (px + reach > 0 && px - reach < W && py + reach > 0 && py - reach < H) glowAt(lx, px, py, reach, lit(rgb), 0.92);
      }
      lx.strokeStyle = 'rgba(255,255,255,.38)';
      lx.lineWidth = Math.min(1.6, 0.6 + cam.k * 0.07);
      lx.stroke(borders);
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
    if (night > 0.01) drawNight(sun, night);
    const glow = close ? Math.min(2.2, 1.1 + cam.k * 0.08) : Math.max(0.8, stage.r / 300);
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

  const stroke = (coordinates, width, color) => {
    cx.beginPath();
    path({ type: 'LineString', coordinates });
    cx.lineCap = cx.lineJoin = 'round';
    cx.lineWidth = width;
    cx.strokeStyle = color;
    cx.stroke();
  };

  const bubble = (ll, id, src, radius, sky = null) => {
    if (!visible(ll)) return null;
    const before = sizes.get(id) ?? 0;
    const r = still || !step ? radius : radius + (before - radius) * Math.exp(-9 * step);
    if (Math.abs(r - radius) > 0.15) busy = true;
    sizes.set(id, r);
    const [x, y] = proj(ll);
    if (r < 0.5) return [x, y, r];
    const photo = src && r > 9 && bubbleFor(src);
    // A picture made once, like the postcard, does not wait.
    const clear = !photo ? 0 : still || !step ? 1 : Math.min(1, (performance.now() - photo.since) / 450);
    if (photo && clear < 1) busy = true;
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
    if (clear < 1) {
      // Until the photo is there, the sky of that hour keeps its place.
      if (sky && (r > 9 || !src)) drawSky(cx, sky, x, y, inner);
      else {
        cx.fillStyle = CORAL;
        cx.fill();
      }
    }
    if (photo) {
      cx.save();
      circle(cx, x, y, inner);
      cx.clip();
      cx.globalAlpha = clear;
      const q = photo.picture;
      const side = Math.min(q.width, q.height);
      cx.drawImage(q, (q.width - side) / 2, (q.height - side) / 2, side, side, x - inner, y - inner, inner * 2, inner * 2);
      cx.restore();
    }
    return [x, y, r];
  };
  const label = (text, x, y, px, strong) => {
    cx.font = `${strong ? 700 : 600} ${px}px "Spur Display",sans-serif`;
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    cx.lineWidth = px * 0.28;
    cx.strokeStyle = 'rgba(16,20,80,.5)';
    cx.strokeText(text, x, y);
    cx.fillStyle = '#fff';
    cx.fillText(text, x, y);
  };

  /** The route with its stops. `big` scales everything, for canvases that are larger than a screen. */
  const drawRoute = ({ trip, at, index, shown, photo }, big, tight) => {
    const { ms, curve } = trip;
    const all = shown >= ms.length;
    if (curve.length) {
      if (all) stroke(curve.flat(), 3 * big, 'rgba(255,255,255,.55)');
      const part = curve[at.i] ? curve[at.i].slice(0, Math.floor(at.f * STEPS) + 1) : [];
      const done = [...curve.slice(0, at.i).flat(), ...part, at.ll];
      if (done.length > 1) {
        stroke(done, 11 * big, 'rgba(255,77,94,.28)');
        stroke(done, 6.5 * big, '#fff');
        stroke(done, 4 * big, CORAL);
      }
    }
    const boxes = [];
    /** Where the name of a stop goes, and the room it takes. */
    const nameFor = (m, on, [x, y], r) => {
      const px = (on ? 21 : 14) * big;
      const at = y + r + px * 0.95;
      const half = m.place.length * px * 0.29;
      return { px, at, box: [x - half, at - px * 0.6, x + half, at + px * 0.6] };
    };
    const order = [...ms.keys()].filter((i) => i < shown).sort((a, b) => (b === index) - (a === index));
    const spots = [];
    const names = [];
    // The current moment claims its room first, but is drawn last, on top.
    for (const i of order) {
      const on = i === index;
      const p = visible(point(ms[i])) && proj(point(ms[i]));
      if (!p) continue;
      const full = (on ? (tight ? 30 : 40) : ms.length > 24 ? 4 : tight ? 14 : 19) * big;
      const crowded = !on && boxes.some(([x, y, r]) => Math.hypot(x - p[0], y - p[1]) < r + full + 3 * big);
      const r = crowded ? 4 * big : full;
      boxes.push([p[0], p[1], r]);
      if (on) names.push(nameFor(ms[i], on, p, r).box);
      spots.push({ m: ms[i], on, r, named: on || (!crowded && full > 10 * big) });
    }
    for (const { m, on, r, named } of spots.reverse()) {
      const p = bubble(point(m), m.id, m.photos[0] && photo(m.photos[0]), r, skyOf(m));
      if (!p || !named) continue;
      const { px, at: y, box } = nameFor(m, on, p, p[2]);
      if (!on && names.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
      names.push(box);
      label(m.place, p[0], y, px, on);
    }
    if (at.f > 0.002 && at.f < 0.998 && visible(at.ll)) {
      const [x, y] = proj(at.ll);
      glowAt(cx, x, y, 30 * big, [255, 77, 94], 0.55);
      circle(cx, x, y, 9 * big);
      cx.fillStyle = '#fff';
      cx.fill();
      circle(cx, x, y, 5.5 * big);
      cx.fillStyle = CORAL;
      cx.fill();
    }
  };
  const drawTrips = ({ trips, active, photo }, home, tight) => {
    trips.forEach((trip, i) => {
      if (!trip.curve?.length) return;
      const on = i === active;
      stroke(trip.curve.flat(), on ? 7 : 5, on ? '#fff' : 'rgba(255,255,255,.75)');
      stroke(trip.curve.flat(), on ? 4 : 2.6, CORAL);
    });
    if (!home) return;
    const front = [...trips.keys()].slice(0, 30).sort((a, b) => (a === active) - (b === active));
    for (const i of front) {
      const trip = trips[i];
      const m = trip.ms.find((x) => x.photos.length) || trip.ms[0];
      const r = i === active ? (tight ? 30 : 42) : tight ? 15 : 22;
      bubble(point(m), 'trip:' + trip.name, m.photos[0] && photo(m.photos[0]), r, skyOf(m));
    }
  };

  return {
    size,
    aim,
    project: (ll) => (visible(ll) ? proj(ll) : null),
    unproject: (xy) => proj.invert(xy),
    radius: (id) => sizes.get(id) || 0,
    outlines,
    /**
     * One picture. scene: { clock, trips, active, trip, at, index, shown, pin, photo }, air: colours of the light.
     * `picture(sun, close)` may paint the ball itself, for the satellite view. Returns true while something still grows.
     */
    paint: (scene, { air, seconds = 0, home = false, clear = true, big = 1, tight = small(), picture = null, night = null }) => {
      step = seconds;
      busy = false;
      const close = !!(scene.trip && scene.at);
      const sun = sunAt(scene.clock);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.textAlign = 'start';
      if (clear) cx.clearRect(0, 0, W, H);
      if (picture) cx.drawImage(picture(sun, close), 0, 0, W, H);
      else drawMap(air, sun, close, night ?? +!close);
      if (close) drawRoute(scene, big, tight);
      else drawTrips(scene, home, tight);
      if (scene.pin) bubble(scene.pin, 'pin', null, 13);
      return busy;
    },
  };
};

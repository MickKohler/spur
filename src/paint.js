// Paints the globe: map, night, city lights, routes and photos. Every painter owns one canvas,
// so the page, the postcard and the film all show the same world.
// Colours are flat. The countries a trip went through wear its colour, everything else stays plain.
import { small, still } from './dom.js';
import { openPhoto } from './photos.js';
import { RAD, distance } from './geo.js';
import { altitude, colourAt, css, inLight, inkOn, isLight, mix, sunAt, threadFor } from './light.js';
import { point } from './state.js';
import { label as townName } from './places.js';

const { geoContains, geoOrthographic, geoPath } = globalThis.d3;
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
    countries: countries.geometries.map((g) => {
      const { type, coordinates } = globalThis.topojson.feature(world, g).geometry;
      return { id: g.id, rings: (type === 'Polygon' ? [coordinates] : coordinates).map((polygon) => polygon.map(measure)) };
    }),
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

const NEAR = 0.012; // about 75 km: harbours and small islands belong to the nearest coast
const homes = new Map();
/** The country a place lies in. */
const countryOf = (ll) => {
  const map = maps.fine || maps.coarse;
  if (!map) return null;
  const key = `${map === maps.fine},${ll}`;
  if (homes.has(key)) return homes.get(key);
  const v = toVector(ll);
  const search = () => {
    let best = null;
    let least = Math.cos(NEAR);
    for (const { id, rings } of map.countries)
      for (const polygon of rings) {
        const { middle: m, reach, vectors: p } = polygon[0];
        if (Math.acos(Math.min(1, m[0] * v[0] + m[1] * v[1] + m[2] * v[2])) > reach + NEAR) continue;
        if (geoContains({ type: 'Polygon', coordinates: polygon.map((r) => r.points) }, ll)) return id;
        for (let i = 0; i < p.length; i += 3) {
          const near = p[i] * v[0] + p[i + 1] * v[1] + p[i + 2] * v[2];
          if (near > least) [least, best] = [near, id];
        }
      }
    return best;
  };
  const id = search();
  homes.set(key, id);
  return id;
};
/** country → colour, for everything a scene shows. The trip in front wins, then the latest. */
const dress = ({ trip, trips, active, shown }) => {
  const worn = new Map();
  const wear = ({ ms, colour }, most = Infinity) => {
    for (const m of ms.slice(0, most)) worn.set(countryOf(point(m)), colour ?? colourAt(m.colour ?? 0));
  };
  if (trip) wear(trip, shown);
  else {
    [...trips].reverse().forEach((x) => wear(x));
    if (trips[active]) wear(trips[active]);
  }
  worn.delete(null);
  return worn;
};

const PAPER = '#fffaf0';
const INK = '#0d2340';
const circle = (g, x, y, r) => {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, 7);
};
const tile = (g, x, y, half, corner) => {
  g.beginPath();
  if (g.roundRect) g.roundRect(x - half, y - half, 2 * half, 2 * half, corner);
  else g.rect(x - half, y - half, 2 * half, 2 * half);
};

// Photos as small prints on the map. Each is drawn once in a small size and kept, together with the time it arrived.
const prints = new Map();
const waiting = new Set();
const printFor = (src) => {
  if (!prints.has(src)) {
    prints.set(src, null);
    openPhoto(src)
      .then((image) => {
        const c = document.createElement('canvas');
        c.width = c.height = 160;
        const k = Math.max(160 / image.width, 160 / image.height);
        const [w, h] = [image.width * k, image.height * k];
        c.getContext('2d').drawImage(image, (160 - w) / 2, (160 - h) / 2, w, h);
        image.close?.();
        prints.set(src, { picture: c, since: performance.now() });
        waiting.forEach((f) => f());
      })
      .catch(() => {});
  }
  return prints.get(src);
};
/** `f` runs whenever a photo has arrived. */
export const onPhoto = (f) => waiting.add(f);
/** Waits for the prints of these photos, two seconds at most. */
export const photosReady = async (sources) => {
  for (let i = 0; i < 40 && sources.filter((src) => !printFor(src)).length; i++)
    await new Promise((next) => setTimeout(next, 50));
};

const NIGHT = 128;

/* ---------- One canvas ---------- */
export const Painter = (canvas) => {
  const cx = canvas.getContext('2d');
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
  const sizes = new Map(); // current size of each stop, so that it can grow and shrink softly
  const dyed = new Map(); // country → how far it has taken on its colour, 0 to 1
  let W = 0;
  let H = 0;
  let dpr = 1;
  let cam = { lon: 0, lat: 0, k: 1 };
  let stage = { x: 0, y: 0, r: 1 };
  let step = 0.016;
  let busy = false; // something is still growing

  const size = (w, h, density) => {
    [W, H, dpr] = [w, h, density];
    if (canvas.width === Math.round(W * dpr) && canvas.height === Math.round(H * dpr)) return;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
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
    const part = (rings) => ({ type: 'MultiPolygon', coordinates: rings.filter(wanted).map((polygon) => polygon.map(thin)) });
    local = {
      at: here,
      k: cam.k,
      radius,
      part,
      land: part(maps.fine.rings),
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
    return (drawn = { key, map, coast, borders, countries: new Map() });
  };
  /** The outline of one country, made when it is needed. */
  const countryShape = (id) => {
    const { map, countries } = drawn;
    if (!countries.has(id)) {
      const from = map.part ? maps.fine : map;
      const rings = from.countries.find((c) => c.id === id)?.rings || [];
      map.shapes ??= new Map();
      if (!map.shapes.has(id))
        map.shapes.set(
          id,
          map.part
            ? map.part(rings)
            : { type: 'MultiPolygon', coordinates: rings.map((polygon) => polygon.map((r) => r.points)) },
        );
      const shape = new Path2D();
      flatPath.context(shape)(map.shapes.get(id));
      countries.set(id, shape);
    }
    return countries.get(id);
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
        data[i] = 8;
        data[i + 1] = 40;
        data[i + 2] = 74;
        data[i + 3] = 214 * strength * f * f * (3 - 2 * f);
      }
    nx.putImageData(nightPixels, 0, 0);
    cx.save();
    circle(cx, x, y, r);
    cx.clip();
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(nightLayer, x - r, y - r, 2 * r, 2 * r);
    cx.restore();
  };

  const drawMap = (scene, light, sun, close, night) => {
    const r = cam.k * stage.r;
    const { x, y } = stage;
    circle(cx, x, y, r);
    cx.fillStyle = css(light.sea);
    cx.fill();
    const lines = outlines();
    if (lines) {
      const { coast, borders } = lines;
      cx.save();
      circle(cx, x, y, r);
      cx.clip();
      // Shallow water follows the coast, as in an atlas.
      cx.lineJoin = 'round';
      cx.lineWidth = Math.min(13, 3 + cam.k * 1.3) * (stage.r / 400) ** 0.5;
      cx.strokeStyle = css(light.shallow);
      cx.stroke(coast);
      cx.restore();
      cx.fillStyle = css(light.land);
      cx.fill(coast);
      // The countries of a trip take on its colour softly.
      const worn = dress(scene);
      for (const id of new Set([...worn.keys(), ...dyed.keys()])) {
        const before = dyed.get(id)?.much ?? 0;
        const goal = +worn.has(id);
        let much = still || !step ? goal : goal + (before - goal) * Math.exp(-5 * step);
        if (Math.abs(much - goal) < 0.01) much = goal;
        else busy = true;
        if (!much) {
          dyed.delete(id);
          continue;
        }
        const colour = worn.get(id) ?? dyed.get(id).colour;
        dyed.set(id, { much, colour });
        cx.fillStyle = css(mix(light.land, inLight(colour, light), much));
        cx.fill(countryShape(id));
      }
      cx.strokeStyle = css(light.line);
      cx.lineWidth = Math.min(1.5, 0.6 + cam.k * 0.07);
      cx.stroke(borders);
    }
    if (night > 0.01) {
      drawNight(sun, night);
      // The countries of a trip can still be told apart in the dark.
      if (lines)
        for (const [id, { much, colour }] of dyed) {
          cx.globalAlpha = 0.5 * night * much;
          cx.fillStyle = colour;
          cx.fill(countryShape(id));
        }
      cx.globalAlpha = 1;
    }
    const dot = close ? Math.min(2, 1 + cam.k * 0.07) : Math.max(0.8, stage.r / 330);
    cx.fillStyle = '#ffdf94';
    // On a trip they fade from stop to stop, like the colours.
    const glow = close ? scene.at.dark : undefined;
    cx.globalAlpha = glow ?? 1;
    for (const c of glow === 0 ? [] : lights) {
      if (!visible(c) || (glow === undefined && altitude(c, sun) > -7)) continue;
      const [px, py] = proj(c);
      if (px < 0 || px > W || py < 0 || py > H) continue;
      circle(cx, px, py, dot);
      cx.fill();
    }
    cx.globalAlpha = 1;
  };

  const stroke = (coordinates, width, color, dashes = []) => {
    cx.beginPath();
    path({ type: 'LineString', coordinates });
    cx.lineCap = cx.lineJoin = 'round';
    cx.lineWidth = width;
    cx.strokeStyle = color;
    cx.setLineDash(dashes);
    cx.stroke();
    cx.setLineDash([]);
  };

  const dotAt = (x, y, r) => {
    circle(cx, x, y, r);
    cx.fillStyle = PAPER;
    cx.fill();
    circle(cx, x, y, r * 0.62);
    cx.fillStyle = INK;
    cx.fill();
  };
  const tiles = new Map(); // where the photos next to a place are, for whoever taps on them
  /**
   * A stop: a small print of its photo, or a dot. Returns [x, y, half its size].
   * `beside`: from afar a photo would cover the whole country, so it hangs next to the place.
   */
  const stop = (ll, id, src, half, beside = false) => {
    if (!visible(ll)) return null;
    const before = sizes.get(id) ?? 0;
    const r = still || !step ? half : half + (before - half) * Math.exp(-9 * step);
    if (Math.abs(r - half) > 0.15) busy = true;
    sizes.set(id, r);
    const [x, y] = proj(ll);
    if (r < 0.5) return [x, y, r];
    const photo = src && r > 9 && printFor(src);
    // A picture made once, like the postcard, does not wait.
    const clear = !photo ? 0 : still || !step ? 1 : Math.min(1, (performance.now() - photo.since) / 450);
    if (photo && clear < 1) busy = true;
    if (!photo || beside) dotAt(x, y, Math.min(r, beside ? 6 : 6 + r * 0.16));
    if (!photo) return [x, y, Math.min(r, 6 + r * 0.16)];
    const edge = Math.max(2, r * 0.08);
    cx.save();
    cx.globalAlpha = clear;
    const side = !beside ? 0 : x + 2 * r + 24 > W ? -1 : 1;
    const [px, py] = [x + side * (r + 9), beside ? y - r - 9 : y];
    if (beside) tiles.set(id, [px, py, r]);
    tile(cx, px, py, r, r * 0.26);
    cx.fillStyle = PAPER;
    cx.fill();
    tile(cx, px, py, r - edge, r * 0.2);
    cx.clip();
    cx.drawImage(photo.picture, px - r, py - r, r * 2, r * 2);
    cx.restore();
    return [px, py, r];
  };
  const label = (text, x, y, px, strong, bright) => {
    cx.font = `${strong ? 700 : 600} ${px}px "Spur Display",sans-serif`;
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    cx.lineWidth = px * 0.3;
    cx.strokeStyle = bright ? 'rgba(11,29,47,.8)' : 'rgba(255,250,240,.86)';
    cx.strokeText(text, x, y);
    cx.fillStyle = bright ? PAPER : INK;
    cx.fillText(text, x, y);
  };

  /** Names of towns around, quieter than those of the trip, and out of their way. */
  const drawTowns = (towns, ms, light, satellite) => {
    const bright = satellite || isLight(inkOn(light.land));
    const near = ms.filter((m) => visible(point(m))).map((m) => proj(point(m)));
    cx.font = '500 13px "Spur Text",sans-serif';
    cx.textAlign = 'left';
    cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    for (const town of towns) {
      const at = [town.lon, town.lat];
      if (!visible(at)) continue;
      const [x, y] = proj(at);
      if (x < 0 || x > W || y < 0 || y > H) continue;
      const name = townName(town);
      const width = name.length * 6.6 + 12;
      if (near.some(([a, b]) => a > x - 74 && a < x + width + 74 && Math.abs(b - y) < 40)) continue;
      circle(cx, x, y, 2.4);
      cx.globalAlpha = satellite ? 0.95 : 0.62;
      cx.fillStyle = bright ? PAPER : INK;
      cx.fill();
      if (satellite) {
        cx.strokeStyle = 'rgba(11,29,47,.6)';
        cx.lineWidth = 3;
        cx.strokeText(name, x + 8, y);
      }
      cx.fillText(name, x + 8, y);
      cx.globalAlpha = 1;
    }
  };

  /** The route with its stops. `big` scales everything, for canvases that are larger than a screen. */
  const drawRoute = ({ trip, at, index, shown, photo, dots = false }, light, big, tight, satellite) => {
    const { ms, curve } = trip;
    const bright = satellite || isLight(inkOn(light.land));
    const pen = bright ? PAPER : INK;
    const all = shown >= ms.length;
    if (curve.length) {
      // Dotted where the trip still goes, a line where it has been.
      if (all) stroke(curve.flat(), 2.6 * big, pen, [0.1, 7.5 * big]);
      const part = curve[at.i] ? curve[at.i].slice(0, Math.floor(at.f * STEPS) + 1) : [];
      const done = [...curve.slice(0, at.i).flat(), ...part, at.ll];
      if (done.length > 1) {
        // The same thread as on the page beside it.
        stroke(done, 7.8 * big, INK);
        stroke(done, 4.4 * big, threadFor(trip.colour ?? colourAt(ms[at.i]?.colour ?? 0)));
      }
    }
    const boxes = [];
    /** Where the name of a stop goes, and the room it takes: below it, or else above, right or left. */
    const nameFor = (m, on, [x, y], r, way = 0) => {
      const px = (on ? 21 : 14) * big;
      const half = m.place.length * px * 0.29;
      const at = y + [r + px * 0.95, -r - px * 0.85, 0, 0][way];
      const mid = x + [0, 0, r + half + px * 0.4, -r - half - px * 0.4][way];
      return { px, at, mid, box: [mid - half, at - px * 0.6, mid + half, at + px * 0.6] };
    };
    const touch = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const order = [...ms.keys()].filter((i) => i < shown).sort((a, b) => (b === index) - (a === index));
    const spots = [];
    const names = [];
    // The current moment claims its room first, but is drawn last, on top.
    for (const i of order) {
      const on = i === index;
      const p = visible(point(ms[i])) && proj(point(ms[i]));
      if (!p) continue;
      const print = (dots ? 4 : on ? (tight ? 30 : 40) : ms.length > 24 ? 4 : tight ? 14 : 19) * big;
      const full = ms[i].photos[0] ? print : Math.min(print, (on ? 13 : 9) * big); // the room it takes
      const crowded = !on && boxes.some(([x, y, r]) => Math.hypot(x - p[0], y - p[1]) < r + full + 3 * big);
      const r = crowded ? 4 * big : full;
      boxes.push([p[0], p[1], r]);
      if (on) names.push(nameFor(ms[i], on, p, r).box);
      spots.push({ m: ms[i], on, r: crowded ? r : print, named: on || (!crowded && print > 10 * big) });
    }
    for (const { m, on, r, named } of spots.reverse()) {
      const p = stop(point(m), m.id, m.photos[0] && photo(m.photos[0]), r);
      if (!p || !named) continue;
      const ways = on ? [0] : [0, 1, 2, 3];
      const free = ({ box }) =>
        !names.some((q) => touch(box, q)) &&
        !boxes.some(([x, y, s]) => (x !== p[0] || y !== p[1]) && touch(box, [x - s, y - s, x + s, y + s]));
      const name = ways.map((way) => nameFor(m, on, p, p[2], way)).find((n) => on || free(n));
      if (!name) continue;
      names.push(name.box);
      label(m.place, name.mid, name.at, name.px, on, bright);
    }
    if (at.f > 0.002 && at.f < 0.998 && visible(at.ll)) {
      const [x, y] = proj(at.ll);
      circle(cx, x, y, 7 * big);
      cx.fillStyle = pen;
      cx.fill();
    }
  };
  const drawTrips = ({ trips, active, photo }, home, tight) => {
    trips.forEach((trip, i) => {
      if (!trip.curve?.length) return;
      const on = i === active;
      stroke(trip.curve.flat(), on ? 6 : 4.4, PAPER);
      stroke(trip.curve.flat(), on ? 2.8 : 1.8, INK);
    });
    if (!home) return;
    const front = [...trips.keys()].slice(0, 30).sort((a, b) => (a === active) - (b === active));
    for (const i of front) {
      const trip = trips[i];
      const m = trip.ms.find((x) => x.photos.length) || trip.ms[0];
      const r = i === active ? (tight ? 30 : 42) : tight ? 15 : 22;
      stop(point(m), 'trip:' + trip.name, m.photos[0] && photo(m.photos[0]), r, true);
    }
  };

  return {
    size,
    aim,
    project: (ll) => (visible(ll) ? proj(ll) : null),
    unproject: (xy) => proj.invert(xy),
    radius: (id) => sizes.get(id) || 0,
    /** Is this point on the photo that hangs next to a trip? */
    onTile: (id, x, y) => {
      const at = tiles.get(id);
      return !!at && Math.max(Math.abs(at[0] - x), Math.abs(at[1] - y)) < at[2];
    },
    outlines,
    /**
     * One picture. scene: { clock, trips, active, trip, at, index, shown, pin, photo }, light: colours of the hour.
     * `picture()` may paint the ball itself, for the satellite view. Returns true while something still grows.
     */
    paint: (
      scene,
      { light, seconds = 0, home = false, clear = true, big = 1, tight = small(), picture = null, night = null },
    ) => {
      step = seconds;
      busy = false;
      const close = !!(scene.trip && scene.at);
      const sun = sunAt(scene.clock);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.textAlign = 'start';
      tiles.clear();
      if (clear) cx.clearRect(0, 0, W, H);
      if (picture) cx.drawImage(picture(), 0, 0, W, H);
      else drawMap(scene, light, sun, close, night ?? +!close);
      // On the way in they would all lie on top of each other.
      if (close && scene.trip.towns && cam.k > scene.trip.k * 0.7) drawTowns(scene.trip.towns, scene.trip.ms, light, !!picture);
      if (close) drawRoute(scene, light, big, tight, !!picture);
      else drawTrips(scene, home, tight);
      if (scene.pin) stop(scene.pin, 'pin', null, 24);
      return busy;
    },
  };
};

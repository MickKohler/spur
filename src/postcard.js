// A postcard in the size of a photo print (15 x 10 cm at 300 dpi). The stamp on its back is a code that holds the whole trip.
import { hasTime, point, tripStats, utc } from './state.js';
import { altitude, colourAt, css, lightAt, sunAt } from './light.js';
import { Painter, photosReady } from './paint.js';
import { openPhoto } from './photos.js';
import { centre } from './globe.js';
import { distance } from './geo.js';
import { photoSrc } from './storage.js';
import { CREDIT } from './sample.js';
import { date, locale, t } from './i18n.js';

export const W = 1800;
export const H = 1200;
const PAPER = '#fffaf0';
const INK = '#0d2340';
const FAINT = 'rgba(13,35,64,.72)';
const EDGE = 66; // the white border of a print

/** Wraps text and shortens it to `max` lines. */
export const wrapText = (measure, text, width, max) => {
  const lines = [];
  for (const part of text.split('\n')) {
    lines.push('');
    for (const word of part.split(/\s+/)) {
      const next = lines.at(-1) ? lines.at(-1) + ' ' + word : word;
      if (measure(next) <= width || !lines.at(-1)) lines[lines.length - 1] = next;
      else lines.push(word);
    }
  }
  if (lines.length <= max) return lines;
  const cut = lines.slice(0, max);
  while (cut[max - 1] && measure(cut[max - 1] + ' …') > width) cut[max - 1] = cut[max - 1].replace(/\s*\S+$/, '');
  cut[max - 1] += ' …';
  return cut;
};
const fonts = () =>
  Promise.all(
    ['700 100px "Spur Display"', '500 40px "Spur Display"', '500 40px "Spur Text"', '600 30px "Spur Text"'].map((f) =>
      document.fonts.load(f),
    ),
  );
const paper = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const lightOf = (m) => lightAt(altitude(point(m), sunAt(utc(m))));
const words = (m) => m.text || m.msg?.text || m.chat?.map((c) => c.text).join('\n') || '';

/** The trip on the globe, as large as `canvas`. */
export const paintTrip = (canvas, trip, index, { x, y, r, room, big }) => {
  const w = canvas.width;
  const h = canvas.height;
  const c = centre(trip.ms);
  let extent = 0.03;
  for (const m of trip.ms) extent = Math.max(extent, 2 * distance(c, point(m)));
  const k = Math.min(18, Math.max(1, room / r / extent));
  const painter = Painter(canvas);
  painter.size(w, h, 1);
  painter.aim({ lon: c[0], lat: c[1], k }, { x, y, r });
  const m = trip.ms[index];
  const last = trip.ms.length - 1;
  painter.paint(
    { clock: utc(m), trips: [], trip, at: { ll: point(trip.ms[last]), i: last, f: 0 }, index, shown: Infinity, photo: photoSrc },
    { light: lightOf(m), clear: false, big, tight: false },
  );
};
const ground = (canvas, colour) => {
  const g = canvas.getContext('2d');
  g.fillStyle = colour;
  g.fillRect(0, 0, canvas.width, canvas.height);
  return g;
};
/** Only the map, cut out like a small picture. */
const mapOf = (trip, index, w, h, options) => {
  const canvas = paper(w, h);
  ground(canvas, css(lightOf(trip.ms[index]).sea));
  paintTrip(canvas, trip, index, options);
  return canvas;
};

/* ---------- Front ---------- */
/** A print with a white border: the photo, or the map if there is none, and below it what it shows. */
export const drawFront = async (trip, index) => {
  await fonts();
  const m = trip.ms[index];
  const canvas = paper(W, H);
  const g = ground(canvas, PAPER);
  const src = m.photos[0] ?? null;
  const [photo] = await Promise.all([
    src && openPhoto(photoSrc(src)).catch(() => null),
    photosReady(trip.ms.filter((x) => x.photos[0]).map((x) => photoSrc(x.photos[0]))),
  ]);
  const [w, h] = [W - 2 * EDGE, 872];
  const inset = photo && trip.ms.length > 1 ? 316 : 0;
  if (photo) {
    const k = Math.max(w / photo.width, h / photo.height);
    g.save();
    g.beginPath();
    g.rect(EDGE, EDGE, w, h);
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(photo, EDGE + (w - photo.width * k) / 2, EDGE + (h - photo.height * k) / 2, photo.width * k, photo.height * k);
    g.restore();
    photo.close?.();
  } else g.drawImage(mapOf(trip, index, w, h, { x: w / 2, y: h * 0.47, r: 470, room: 640, big: 1.9 }), EDGE, EDGE);
  if (inset) {
    const plain = { ...trip, ms: trip.ms.map((x) => ({ ...x, photos: [], place: '' })) };
    const map = mapOf(plain, index, inset, inset, { x: inset / 2, y: inset / 2, r: inset / 2, room: inset * 0.66, big: 0.8 });
    const [x, y] = [W - EDGE - inset, H - EDGE - inset];
    g.fillStyle = PAPER;
    g.fillRect(x - 14, y - 14, inset + 14, inset + 14);
    g.drawImage(map, x, y);
  }
  const width = w - (inset && inset + 60);
  g.fillStyle = INK;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const write = (size) => {
    g.font = `700 ${size}px "Spur Display"`;
    if ('letterSpacing' in g) g.letterSpacing = `${-size * 0.03}px`;
    return wrapText((x) => g.measureText(x).width, trip.name, width, 2);
  };
  let size = 104;
  while (size > 72 && write(size).length > 1) size -= 4;
  const lines = write(size);
  const below = 1060 - (lines.length > 1 ? 30 : 0);
  lines.forEach((l, i) => g.fillText(l, EDGE, below + i * size));
  const { km, days } = tripStats(trip);
  const line = [
    date(trip.ms[0].t, { month: 'long', year: 'numeric' }),
    t('days', days),
    km > 20 && t('km', km.toLocaleString(locale())),
  ]
    .filter(Boolean)
    .join(', ');
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.font = '500 38px "Spur Text"';
  g.fillText(line, EDGE + 3, H - EDGE);
  const credit = photo && CREDIT[src];
  if (credit) {
    const start = EDGE + 3 + g.measureText(line).width + 40;
    g.font = '400 22px "Spur Text"';
    g.fillStyle = FAINT;
    g.fillText(`${t('photo')}: ${credit[0]}, CC BY 2.0`, start, H - EDGE);
  }
  return canvas;
};

/* ---------- Back ---------- */
/** A stamp with its teeth, its rim in the colour of the trip. `grid` is the code. */
const drawStamp = (g, grid, right, top, colour) => {
  const quiet = 4;
  const n = grid.length + 2 * quiet;
  const unit = Math.max(3, Math.floor(430 / n));
  const code = n * unit;
  const frame = 34;
  const size = code + 2 * frame;
  const x = right - size;
  const tooth = size / 15;
  g.beginPath();
  g.rect(x, top, size, size);
  // half circles bitten out of the edge
  for (let i = 0; i < 15; i++) {
    const c = (i + 0.5) * tooth;
    for (const [px, py] of [
      [x + c, top],
      [x + c, top + size],
      [x, top + c],
      [x + size, top + c],
    ]) {
      g.moveTo(px + tooth * 0.3, py);
      g.arc(px, py, tooth * 0.3, 0, Math.PI * 2, true);
    }
  }
  g.fillStyle = colour;
  g.fill('evenodd');
  g.fillStyle = '#fff';
  g.fillRect(x + frame, top + frame, code, code);
  g.fillStyle = INK;
  const [ox, oy] = [x + frame + quiet * unit, top + frame + quiet * unit];
  grid.forEach((row, j) => {
    // one rectangle per run, so that no hairlines appear between the modules
    for (let i = 0; i < row.length; i++) {
      if (!row[i]) continue;
      let e = i;
      while (row[e + 1]) e++;
      g.fillRect(ox + i * unit, oy + j * unit, (e - i + 1) * unit, unit);
      i = e;
    }
  });
  return { x, size };
};
/** Only the stamp, for the page itself. */
export const stampOf = (grid, colour) => {
  const canvas = paper(600, 600);
  const { size } = drawStamp(canvas.getContext('2d'), grid, 560, 20, colour);
  const cut = paper(size + 16, size + 16);
  cut.getContext('2d').drawImage(canvas, 560 - size - 8, 12, size + 16, size + 16, 0, 0, size + 16, size + 16);
  return cut;
};
/** The postmark keeps clear of the code, otherwise nobody could scan it. */
const drawPostmark = (g, m, x, y, r) => {
  g.save();
  g.translate(x, y);
  g.rotate(-0.16);
  g.strokeStyle = g.fillStyle = FAINT;
  g.lineWidth = 5;
  for (const radius of [r, r * 0.66]) {
    g.beginPath();
    g.arc(0, 0, radius, 0, 7);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${r * 0.25}px "Spur Text"`;
  g.fillText(date(m.t, { day: '2-digit', month: '2-digit', year: '2-digit' }), 0, -r * 0.14);
  if (hasTime(m)) g.fillText(m.t.slice(11, 16), 0, r * 0.18);
  const name = m.place.toUpperCase().slice(0, 18);
  g.font = `700 ${r * 0.22}px "Spur Text"`;
  const total = [...name].reduce((n, c) => n + g.measureText(c).width + r * 0.035, 0);
  let a = -Math.PI / 2 - total / (r * 0.83) / 2;
  for (const c of name) {
    const w = (g.measureText(c).width + r * 0.035) / (r * 0.83);
    g.save();
    g.rotate(a + w / 2 + Math.PI / 2);
    g.fillText(c, 0, -r * 0.83);
    g.restore();
    a += w;
  }
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    for (let k = 0; k <= 28; k++) {
      const px = -r * 1.15 - k * 5;
      const py = -r * 0.42 + i * r * 0.28 + Math.sin(k / 4.4) * 7;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  }
  g.restore();
};

export const drawBack = async (trip, index, { grid, address }) => {
  await fonts();
  const m = trip.ms[index];
  const canvas = paper(W, H);
  const g = ground(canvas, PAPER);
  g.strokeStyle = 'rgba(13,35,64,.3)';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(W * 0.53, 120);
  g.lineTo(W * 0.53, H - 120);
  g.stroke();
  // what was written
  g.fillStyle = INK;
  g.textBaseline = 'alphabetic';
  const left = 100;
  const width = W * 0.53 - left - 150;
  const text = words(m) || trip.name;
  let size = 78;
  let lines;
  do {
    g.font = `500 ${size}px "Spur Display"`;
    if ('letterSpacing' in g) g.letterSpacing = `${-size * 0.015}px`;
    lines = wrapText((s) => g.measureText(s).width, text, width, 60);
    size -= 3;
  } while (lines.length * size * 1.28 > H - 420 && size > 30);
  size += 3;
  lines = lines.slice(0, Math.floor((H - 380) / (size * 1.28)));
  let y = 120 + size;
  for (const l of lines) {
    g.fillText(l, left, y);
    y += size * 1.28;
  }
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.font = '700 46px "Spur Display"';
  g.fillText(m.place, left, H - 150);
  g.font = '500 34px "Spur Text"';
  g.fillText(
    `${date(m.t, { day: 'numeric', month: 'long', year: 'numeric' })}${hasTime(m) ? `, ${t('clock', m.t.slice(11, 16))}` : ''}`,
    left,
    H - 102,
  );
  // stamp, postmark, address
  const right = W - 90;
  if (grid) {
    const stamp = drawStamp(g, grid, right, 90, trip.colour ?? colourAt(1));
    drawPostmark(g, m, stamp.x - 118, 240, 104);
    g.font = '600 32px "Spur Text"';
    g.textAlign = 'right';
    wrapText((s) => g.measureText(s).width, t('scanStamp'), 680, 2).forEach((l, i) =>
      g.fillText(l, right, 90 + stamp.size + 64 + i * 42),
    );
    g.textAlign = 'left';
  }
  g.strokeStyle = 'rgba(13,35,64,.3)';
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(W * 0.53 + 80, H - 290 + i * 84);
    g.lineTo(right, H - 290 + i * 84);
    g.stroke();
  }
  g.font = '500 24px "Spur Text"';
  g.fillStyle = FAINT;
  g.fillText(address, W * 0.53 + 80, H - 62);
  return canvas;
};

/* ---------- To print ---------- */
export const toJpeg = (canvas) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(Error('blob'))), 'image/jpeg', 0.92));
/** Both sides as one PDF, 15 x 10 cm. Pictures go in as they are, so this stays small and simple. */
export const toPdf = async (sides) => {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [];
  let length = 0;
  const add = (x) => {
    const bytes = typeof x === 'string' ? encoder.encode(x) : x;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (n, ...content) => {
    offsets[n] = length;
    add(`${n} 0 obj\n`);
    content.forEach(add);
    add('\nendobj\n');
  };
  const [w, h] = [425.2, 283.46]; // points
  add('%PDF-1.4\n');
  object(1, '<</Type/Catalog/Pages 2 0 R>>');
  object(2, `<</Type/Pages/Count ${sides.length}/Kids[${sides.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  for (const [i, side] of sides.entries()) {
    const n = 3 + i * 3;
    const jpeg = new Uint8Array(await side.arrayBuffer());
    const draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`;
    object(
      n,
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Contents ${n + 1} 0 R/Resources<</XObject<</P ${n + 2} 0 R>>>>>>`,
    );
    object(n + 1, `<</Length ${draw.length}>>stream\n${draw}\nendstream`);
    object(
      n + 2,
      `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>stream\n`,
      jpeg,
      '\nendstream',
    );
  }
  const start = length;
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let n = 1; n < offsets.length; n++) add(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  add(`trailer<</Size ${offsets.length}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
};

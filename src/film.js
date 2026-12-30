// A trip as an upright film. It is drawn and recorded on the device, while somebody watches.
import { point, utc } from './state.js';
import { altitude, atmosphere, css, inkOn, mix, sunAt } from './light.js';
import { Painter, preloadPhoto } from './paint.js';
import { centre, curveThrough, positionAt } from './globe.js';
import { HOUR, distance } from './geo.js';
import { wrapText } from './postcard.js';
import { photoSrc } from './storage.js';
import { CREDIT } from './sample.js';
import { date, t } from './i18n.js';

export const W = 1080;
export const H = 1920;
const MOST = 7; // stops in one film
const OPEN = 2.1;
const TRAVEL = 1.25;
const CLOSE = 2.6;
const GLOBE = { x: W / 2, y: 660, r: 430 };

const words = (m) => m.text || m.msg?.text || m.chat?.[0]?.text || '';
const clamp = (v) => Math.max(0, Math.min(1, v));
const soft = (f) => f * f * (3 - 2 * f);
const ease = (f) => (f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2);

/** Which kind of film this browser can record, or null. MP4 first, because every messenger takes it. */
export const filmType = () =>
  (globalThis.MediaRecorder &&
    HTMLCanvasElement.prototype.captureStream &&
    ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((x) =>
      MediaRecorder.isTypeSupported(x),
    )) ||
  null;

/** The stops that make it into the film: first and last, and in between those with the most to tell. */
const pickStops = (ms) => {
  if (ms.length <= MOST) return ms;
  const worth = (m) => Math.min(120, words(m).length) + (m.photos.length ? 60 : 0);
  const inner = ms
    .slice(1, -1)
    .sort((a, b) => worth(b) - worth(a))
    .slice(0, MOST - 2);
  return ms.filter((m, i) => i === 0 || i === ms.length - 1 || inner.includes(m));
};
const loadImage = (src) =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

/** Prepares everything and returns { seconds, draw(second) }. */
export const plan = async (canvas, whole) => {
  [canvas.width, canvas.height] = [W, H];
  const g = canvas.getContext('2d');
  const ms = pickStops(whole.ms);
  const c = centre(ms);
  let extent = 0.05;
  for (const m of ms) extent = Math.max(extent, 2 * distance(c, point(m)));
  const near = Math.min(12, Math.max(1.5, 1350 / GLOBE.r / extent));
  const trip = { name: whole.name, ms, curve: curveThrough(ms), k: near };
  const painter = Painter(canvas);
  painter.size(W, H, 1);
  await Promise.all(
    ['700 90px "Spur Display"', '500 50px "Spur Display"', '600 40px "Spur Text"'].map((f) => document.fonts.load(f)),
  );
  const pictures = await Promise.all(ms.map((m) => (m.photos[0] ? loadImage(photoSrc(m.photos[0])) : null)));
  // The small round pictures on the map come from their own store.
  const sources = ms.filter((m) => m.photos[0]).map((m) => photoSrc(m.photos[0]));
  for (let i = 0; i < 40 && sources.some((src) => !preloadPhoto(src)); i++) await new Promise((ready) => setTimeout(ready, 50));

  // When each stop is reached, and how long there is to read
  let clock = OPEN;
  const stops = ms.map((m, i) => {
    if (i) clock += TRAVEL;
    const from = clock;
    clock += 1.3 + Math.min(2.3, words(m).length * 0.022);
    return { m, from, to: clock, picture: pictures[i] };
  });
  const seconds = clock + CLOSE;

  const writeLines = (text, font, size, x, y, width, max, height = 1.24) => {
    g.font = font(size);
    if ('letterSpacing' in g) g.letterSpacing = `${-size * 0.02}px`;
    const lines = wrapText((s) => g.measureText(s).width, text, width, max);
    lines.forEach((l, i) => g.fillText(l, x, y + i * size * height));
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    return y + lines.length * size * height;
  };
  const display = (weight) => (size) => `${weight} ${size}px "Spur Display"`;
  const plain = (size) => `600 ${size}px "Spur Text"`;

  let before = 0;
  const draw = (now) => {
    // Where the journey is: 0 at the first stop, 1 at the second
    let p = 0;
    stops.forEach((s, i) => {
      if (i && now > stops[i - 1].to) p = i - 1 + clamp((now - stops[i - 1].to) / TRAVEL);
    });
    const at = positionAt(trip, p, utc, (W / GLOBE.r) * 0.9);
    const opening = ease(clamp(now / OPEN));
    const closing = ease(clamp((now - clock) / (CLOSE * 0.7)));
    const wide = 1.02;
    const k = wide * ((at.f ? Math.min(near, at.k) : near) / wide) ** (opening * (1 - closing));
    const home = (a, b) => a + (b - a) * closing;
    const cam = { lon: home(at.ll[0], c[0]), lat: home(at.ll[1], c[1]), k };
    const height = altitude(at.ll, sunAt(at.time));
    const air = atmosphere(height);

    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, css(air.top));
    sky.addColorStop(0.5, css(air.middle));
    sky.addColorStop(1, css(air.low));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    painter.aim(cam, GLOBE);
    const index = Math.round(p);
    const shown = now < OPEN * 0.8 ? 0 : index + 1;
    painter.paint(
      { clock: at.time, trips: [], active: -1, trip, at, index: now < clock + 0.4 ? index : -1, shown, photo: photoSrc },
      { air, seconds: now - before, clear: false, big: 2.05, tight: true, night: 1 - opening * (1 - closing) },
    );
    before = now;

    // The words stand on sky, so the globe fades into it.
    const mist = g.createLinearGradient(0, 930, 0, 1240);
    const ground = mix(air.middle, air.low, 0.55);
    mist.addColorStop(0, `rgba(${ground.map(Math.round)},0)`);
    mist.addColorStop(1, `rgba(${ground.map(Math.round)},1)`);
    g.fillStyle = mist;
    g.fillRect(0, 930, W, H - 930);
    const ink = inkOn(ground);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';

    const wall = new Date(at.time + at.offset * HOUR).toISOString();
    const running = clamp((now - OPEN * 0.7) / 0.4) * (1 - clamp((now - clock) / 0.4));
    if (running > 0) {
      g.globalAlpha = running;
      g.fillStyle = inkOn(mix(air.top, air.middle, 0.2));
      g.font = plain(44);
      g.textAlign = 'right';
      g.fillText(wall.slice(11, 16), W - 80, 130);
      g.textAlign = 'left';
    }

    const title = (1 - clamp((now - OPEN * 0.62) / 0.4)) * clamp(now / 0.35);
    if (title > 0) {
      g.globalAlpha = title;
      g.fillStyle = ink;
      const y = writeLines(trip.name, display(700), 118, 80, 1380, W - 160, 3, 1.04);
      g.font = plain(46);
      g.fillText(date(whole.ms[0].t, { month: 'long', year: 'numeric' }), 84, y - 20);
    }

    for (const s of stops) {
      const show = soft(clamp((now - s.from + 0.25) / 0.45)) * (1 - soft(clamp((now - s.to + 0.1) / 0.35)));
      if (show <= 0) continue;
      const { m, picture } = s;
      g.save();
      g.globalAlpha = show;
      g.translate(0, (1 - show) * 46);
      let y = 1310;
      if (picture) {
        const box = [80, 1010, W - 160, 470];
        const zoom = 1 + 0.05 * clamp((now - s.from) / (s.to - s.from));
        const scale = Math.max(box[2] / picture.width, box[3] / picture.height) * zoom;
        const [w, h] = [picture.width * scale, picture.height * scale];
        g.save();
        g.beginPath();
        if (g.roundRect) g.roundRect(...box, 54);
        else g.rect(...box);
        g.shadowColor = 'rgba(10,14,70,.4)';
        g.shadowBlur = 50;
        g.shadowOffsetY = 20;
        g.fillStyle = '#fff';
        g.fill();
        g.shadowColor = 'transparent';
        g.clip();
        g.drawImage(picture, box[0] + (box[2] - w) / 2, box[1] + (box[3] - h) / 2, w, h);
        const credit = CREDIT[m.photos[0]];
        if (credit) {
          g.font = '400 20px "Spur Text"';
          g.fillStyle = '#fff';
          g.shadowColor = '#000';
          g.shadowBlur = 8;
          g.fillText(`${t('photo')}: ${credit[0]}, CC BY 2.0`, box[0] + 34, box[1] + box[3] - 26);
        }
        g.restore();
        y = 1580;
      }
      g.fillStyle = ink;
      writeLines(m.place, display(700), 92, 78, y, W - 150, 1);
      g.font = plain(36);
      g.fillText(date(m.t, { weekday: 'long', day: 'numeric', month: 'long' }), 82, y + 54);
      const text = words(m);
      const size = picture ? (text.length > 110 ? 40 : 46) : text.length > 150 ? 50 : 60;
      writeLines(text, display(500), size, 82, y + 54 + size * 1.75, W - 164, picture ? 4 : 8);
      g.restore();
    }

    const end = soft(clamp((now - clock - 0.5) / 0.7));
    if (end > 0) {
      g.globalAlpha = end;
      g.fillStyle = ink;
      const y = writeLines(t('hero'), display(700), 86, 80, 1370, W - 150, 4, 1.06);
      g.font = '800 64px "Spur Display"';
      g.fillText('spur', 80, y + 70);
      g.font = plain(34);
      g.fillText('mickkohler.github.io/spur', 82, y + 126);
    }
    g.globalAlpha = 1;
  };
  return { seconds, draw };
};

/** Plays the film on `canvas` once and records it. onTime(0 to 1) runs along. `signal` stops it early. */
export const recordFilm = async (canvas, trip, { onTime = () => {}, signal } = {}) => {
  const { seconds, draw } = await plan(canvas, trip);
  const type = filmType();
  draw(0);
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9_000_000 });
  const parts = [];
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const stopped = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start(500);
  const begin = performance.now();
  await new Promise((resolve) => {
    const frame = () => {
      const now = (performance.now() - begin) / 1000;
      if (signal?.aborted || now >= seconds) return resolve();
      draw(now);
      onTime(now / seconds);
      requestAnimationFrame(frame);
    };
    frame();
  });
  if (!signal?.aborted) draw(seconds);
  recorder.stop();
  await stopped;
  stream.getTracks().forEach((track) => track.stop());
  return signal?.aborted ? null : new Blob(parts, { type: type.split(';')[0] });
};

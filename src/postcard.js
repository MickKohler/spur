// A moment as a postcard (1080 x 1350), drawn in the light of its hour.
import { S, point, utc } from './state.js';
import { altitude, atmosphere, css, mix, sunAt } from './light.js';
import { drawStamp } from './globe.js';
import { lightbox, toast } from './dom.js';
import { downloads, photoSrc } from './storage.js';
import { CREDIT } from './sample.js';
import { date, t } from './i18n.js';
import { saveFile } from './home.js';

const W = 1080;
const H = 1350;
const PAD = 54;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
/** Wraps text and shortens it to `max` lines. */
export const wrapText = (measure, text, width, max) => {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const next = lines.at(-1) ? lines.at(-1) + ' ' + word : word;
    if (measure(next) <= width || !lines.at(-1)) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  if (lines.length <= max) return lines;
  const cut = lines.slice(0, max);
  while (cut[max - 1] && measure(cut[max - 1] + ' …') > width) cut[max - 1] = cut[max - 1].replace(/\s*\S+$/, '');
  cut[max - 1] += ' …';
  return cut;
};

export const drawPostcard = async (trip, m) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [W, H];
  const g = canvas.getContext('2d');
  await Promise.all(
    ['700 100px "Spur Display"', '500 40px "Spur Text"', '600 30px "Spur Text"'].map((f) => document.fonts.load(f)),
  );
  const height = altitude(point(m), sunAt(utc(m)));
  const air = atmosphere(height);
  const night = height < -4;
  const ground = g.createLinearGradient(0, 0, W * 0.35, H);
  const lift = night ? 0 : 0.35;
  ground.addColorStop(0, css(mix(air.top, [255, 255, 255], lift)));
  ground.addColorStop(0.6, css(mix(air.middle, [255, 255, 255], lift)));
  ground.addColorStop(1, css(mix(air.low, night ? air.top : [255, 255, 255], 0.4)));
  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  const cloud = g.createRadialGradient(W, H * 0.75, 0, W, H * 0.75, 700);
  const [r0, g0, b0] = air.glow.map(Math.round);
  cloud.addColorStop(0, `rgba(${r0},${g0},${b0},.7)`);
  cloud.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);
  g.fillStyle = cloud;
  g.fillRect(0, 0, W, H);

  const text = m.text || m.msg?.text || m.chat?.[0]?.text || '';
  const photo = m.photos.length ? await loadImage(photoSrc(m.photos[0])) : null;
  const edge = 44;
  const photoHeight = photo ? 780 : 0;
  if (photo) {
    const box = [edge, edge, W - 2 * edge, photoHeight - edge];
    const k = Math.max(box[2] / photo.width, box[3] / photo.height);
    const [w, h] = [photo.width * k, photo.height * k];
    g.save();
    g.beginPath();
    g.roundRect(...box, 64);
    g.shadowColor = 'rgba(10,14,70,.45)';
    g.shadowBlur = 60;
    g.shadowOffsetY = 24;
    g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    g.drawImage(photo, box[0] + (box[2] - w) / 2, box[1] + (box[3] - h) / 2, w, h);
    g.restore();
  }
  g.fillStyle = night ? '#fff' : '#101a45';
  g.textBaseline = 'alphabetic';
  g.font = '700 100px "Spur Display"';
  g.letterSpacing = '-4px';
  const size = Math.min(photo ? 168 : 250, ((W - 2 * PAD) / g.measureText(m.place).width) * 100);
  g.font = `700 ${size}px "Spur Display"`;
  g.letterSpacing = `${-size * 0.04}px`;
  let y = photoHeight + (photo ? 40 : 120) + size * 0.85;
  g.fillText(m.place, PAD, y);
  g.letterSpacing = '0px';
  y += 56;
  g.font = '600 31px "Spur Text"';
  g.fillText(date(m.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), PAD, y);

  const r = photo ? 112 : 210;
  const lineSize = photo ? 37 : 60;
  const width = photo ? W - 2 * PAD - 2 * r - 50 : W - 2 * PAD;
  y += lineSize + 26;
  g.font = `500 ${lineSize}px "Spur Text"`;
  const room = photo ? H - PAD - y : H - PAD - 2 * r - 40 - y;
  const lines = Math.max(1, Math.floor(room / (lineSize * 1.32)) + 1);
  for (const row of text ? wrapText((s) => g.measureText(s).width, text, width, lines) : []) {
    g.fillText(row, PAD, y);
    y += lineSize * 1.32;
  }
  drawStamp(g, W - PAD - r, H - PAD - r, r, trip, m, air);

  const credit = CREDIT[m.photos[0]];
  if (credit) {
    g.font = '400 19px "Spur Text"';
    g.fillStyle = '#fff';
    g.shadowColor = '#000';
    g.shadowBlur = 8;
    g.textAlign = 'right';
    g.fillText(`${t('photo')}: ${credit[0]}, CC BY 2.0`, W - edge - 40, photoHeight - 28);
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(Error('blob'))), 'image/jpeg', 0.92));
};

export const showPostcard = async (trip, m) => {
  let blob;
  try {
    blob = await drawPostcard(trip, m);
  } catch {
    return toast(t('postcardBad'));
  }
  const canSave = S.solo || downloads;
  const url = URL.createObjectURL(blob);
  const box = lightbox(
    url,
    canSave ? `<button class="go" data-save>${t('postcardSave')}</button>` : `<span>${t('postcardHint')}</span>`,
  );
  const button = box.querySelector('[data-save]');
  if (!button) return;
  const filename = `spur-${m.place.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.jpg`;
  button.onclick = async () => {
    const file = new File([blob], filename, { type: 'image/jpeg' });
    try {
      if (S.solo && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] }))
        await navigator.share({ files: [file] });
      else await saveFile(blob, filename);
    } catch {}
  };
};

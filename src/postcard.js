// Ein Moment als Postkarte (1080 x 1350), gezeichnet im Licht seines Augenblicks.
import { S, point, utc } from './state.js';
import { altitude, css, inkOn, palette, sunAt } from './light.js';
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
/** Bricht Text um und kürzt ihn auf `max` Zeilen. */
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
  await Promise.all([
    document.fonts.load('900 100px "Spur Big"'),
    document.fonts.load('500 40px "Spur Text"'),
    document.fonts.load('700 30px "Spur Text"'),
  ]);
  const colors = palette(altitude(point(m), sunAt(utc(m))));
  const ink = inkOn(colors.sky);
  g.fillStyle = css(colors.sky);
  g.fillRect(0, 0, W, H);

  const text = m.text || m.msg?.text || m.chat?.[0]?.text || '';
  const photo = m.photos.length ? await loadImage(photoSrc(m.photos[0])) : null;

  // Der Ortsname füllt die ganze Breite, das Foto bekommt den Platz, der übrig bleibt.
  const name = m.place.toUpperCase();
  g.textBaseline = 'alphabetic';
  g.font = '900 100px "Spur Big"';
  const size = Math.min(480, ((W - 2 * PAD) / g.measureText(name).width) * 100);
  g.font = `900 ${size}px "Spur Big"`;
  const capHeight = g.measureText('H').actualBoundingBoxAscent;
  const accent = Math.max(0, g.measureText(name).actualBoundingBoxAscent - capHeight);
  const photoHeight = photo ? Math.round(Math.min(860, H - capHeight - accent - 2 * PAD - 320)) : 0;
  if (photo) {
    const k = Math.max(W / photo.width, photoHeight / photo.height);
    const [w, h] = [photo.width * k, photo.height * k];
    g.save();
    g.beginPath();
    g.rect(0, 0, W, photoHeight);
    g.clip();
    g.drawImage(photo, (W - w) / 2, (photoHeight - h) / 2, w, h);
    g.restore();
  }
  g.fillStyle = ink;
  let y = photoHeight + PAD + accent + capHeight;
  g.fillText(name, PAD - size * 0.02, y);

  y += 58;
  g.font = '700 30px "Spur Text"';
  g.fillText(date(m.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), PAD, y);

  const r = photoHeight ? Math.min(118, (H - y - PAD) / 2.3) : 210;
  const lineSize = photoHeight ? 38 : 58;
  const width = photoHeight ? W - 2 * PAD - 2 * r - 50 : W - 2 * PAD;
  y += lineSize + 26;
  g.font = `500 ${lineSize}px "Spur Text"`;
  const room = photoHeight ? H - PAD - y : H - PAD - 2 * r - 40 - y;
  const lines = Math.max(1, Math.floor(room / (lineSize * 1.3)) + 1);
  for (const row of text ? wrapText((s) => g.measureText(s).width, text, width, lines) : []) {
    g.fillText(row, PAD, y);
    y += lineSize * 1.3;
  }
  drawStamp(g, W - PAD - r, H - PAD - r, r, trip, m, colors);

  const credit = CREDIT[m.photos[0]];
  if (credit) {
    g.font = '400 19px "Spur Text"';
    g.fillStyle = '#fff';
    g.shadowColor = '#000';
    g.shadowBlur = 6;
    g.textAlign = 'right';
    g.fillText(`${t('photo')}: ${credit[0]}, CC BY 2.0`, W - 18, photoHeight - 16);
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

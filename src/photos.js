// Reads photos and scales them down.
import { timeFromName } from './cluster.js';

const loadScript = (src) =>
  new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.append(s);
  });

export const isImage = (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);

/** Time, time zone and place from the photo's metadata. */
export const readPhoto = async (file) => {
  let x = {};
  try {
    globalThis.exifr || (await loadScript('lib/exifr.umd.js'));
    const pick = ['DateTimeOriginal', 'OffsetTimeOriginal', 'GPSLatitude', 'GPSLongitude', 'GPSLatitudeRef', 'GPSLongitudeRef'];
    x = (await globalThis.exifr.parse(file, { reviveValues: false, gps: true, pick })) || {};
  } catch {}
  const d = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(x.DateTimeOriginal || '');
  const o = /^([+-])(\d\d):(\d\d)/.exec(x.OffsetTimeOriginal || '');
  const placed = Number.isFinite(x.latitude) && Number.isFinite(x.longitude) && (x.latitude || x.longitude);
  return {
    file,
    t: d ? `${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}` : timeFromName(file.name),
    o: o ? (o[1] === '-' ? -1 : 1) * (+o[2] + o[3] / 60) : null,
    lat: placed ? x.latitude : null,
    lon: placed ? x.longitude : null,
  };
};

/** Smaller, and without the metadata a camera writes. Photos from a chat are small already and stay as they are. */
export const shrink = async (file, asIs = false) => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  if (asIs && k === 1 && file.size < 700000) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(Error('blob'))), 'image/jpeg', 0.84));
};

/** Runs `work` on up to four items at a time and keeps the order. A failed item becomes null. */
export const inParallel = async (items, work) => {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i]).catch(() => null);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return results;
};

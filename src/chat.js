// Reads chat exports: WhatsApp, Telegram, Instagram, Messenger. Everything happens in the browser, the chat is never uploaded.

/** Opens a ZIP without loading all of it: exports with media often have several hundred MB. */
export const unzip = async (file) => {
  const read = async (from, to) => new DataView(await file.slice(from, to).arrayBuffer());
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await read(tailStart, file.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('zip');
  const count = tail.getUint16(e + 10, true);
  const dirSize = tail.getUint32(e + 12, true);
  const dirStart = tail.getUint32(e + 16, true);
  const dir = await read(dirStart, dirStart + dirSize);
  const entries = [];
  for (let n = count, p = 0; n--;) {
    const method = dir.getUint16(p + 10, true);
    const size = dir.getUint32(p + 20, true);
    const [nameLength, extraLength, commentLength] = [28, 30, 32].map((k) => dir.getUint16(p + k, true));
    const start = dir.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, nameLength));
    entries.push({
      name: name.split('/').pop(),
      bytes: async () => {
        const head = await read(start, start + 30);
        const from = start + 30 + head.getUint16(26, true) + head.getUint16(28, true);
        const body = file.slice(from, from + size);
        const stream = method ? body.stream().pipeThrough(new DecompressionStream('deflate-raw')) : body.stream();
        return new Uint8Array(await new Response(stream).arrayBuffer());
      },
    });
    p += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
};
// A message begins with its date and time. Phones write them in many ways: "[02.04.26, 23:10:11]", "4/2/26, 11:10 PM -",
// "2.4.2026 klo 23.10 -", "2. 4. 2026 23:10 -". Copied from WhatsApp Web or a phone, the time may come first and the year be missing.
const DATE = String.raw`(\d{1,4})[./-] ?(\d{1,2})(?:[./-] ?(\d{1,4}))?\.?`;
const TIME = String.raw`(\d{1,2})[:.](\d\d)(?:[:.]\d\d)?(?: ?([ap]\.? ?m\.?))?`;
const DATE_FIRST = RegExp(`^(\\[?)${DATE},? (?:um |klo |at |kl\\.? )?${TIME}(?:\\]| -| \u2013|:) (.*)$`, 'i');
const TIME_FIRST = RegExp(`^(\\[)${TIME}, ${DATE}\\] (.*)$`, 'i');
/** One line as [day or month, month or day, year, hours, minutes, am or pm, the rest], or null. */
const split = (l) => {
  if (!/^\[?\d/.test(l)) return null;
  let m = DATE_FIRST.exec(l);
  // Without a year it only counts in brackets, or every "3.4 12:30 - ok" would be a message.
  if (m && (m[4] || (m[1] && m[2].length < 3))) return m.slice(2);
  m = TIME_FIRST.exec(l);
  return m && [...m.slice(5, 8), ...m.slice(2, 5), m[8]];
};
// What a page puts between the messages, when somebody copies more than the messages.
const BETWEEN =
  /^(?:heute|gestern|today|yesterday|(?:mon|diens|donners|frei|sams|sonn)tag|mittwoch|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2}[./]\d{1,2}[./]\d{2,4}|\d{1,2}[:.]\d\d(?: ?[ap]m)?|bearbeitet|edited)$/i;
/** Is the month the first number? The order in which the messages stand tells it, and how the dates are written. */
const monthFirst = (dates) => {
  const wrong = (month, day) => {
    let n = 0;
    let before = 0;
    let way = 0;
    for (const x of dates) {
      if (+x[month] > 12) n += 1e6;
      const at = (+x[2] || 0) * 400 + x[month] * 32 + +x[day];
      if (before && at < before) n += 1000;
      if (before) way += Math.abs(at - before);
      before = at;
    }
    return n + Math.min(900, way / 400);
  };
  const [normal, us] = [wrong(1, 0), wrong(0, 1)];
  if (Math.abs(us - normal) > 1e-9) return us < normal;
  return (
    dates.some((x) => /^[ap]m$/i.test(x[5])) && dates.every((x) => !/^0/.test(x[0]) && !/^0/.test(x[1]) && x[2]?.length !== 4)
  );
};
const KINDS = 'opus|m4a|ogg|aac|jpe?g|png|heic|webp|gif|mp4|mov|pdf|vcf|docx?|xlsx?|pptx?|zip';
// "<Anhang: 0001-PHOTO.jpg>", "IMG-1.jpg (Datei angehängt)", "2015-PHOTO-1.jpg <attached>", in whatever language
const FILE = RegExp(
  `< ?[^<>:]{3,24}: ?([^<>]+?\\.(?:${KINDS})) ?>|^([^\\n<>:"/|?*]{1,160}\\.(?:${KINDS})) [(<][^()<>]{4,28}[)>]`,
  'i',
);
// Exported without media, a photo leaves these words behind.
const LEFT_OUT =
  /<?(?:(Medien|Media|Bild|Foto|image|photo)|Video(?:notiz| note)?|Audio|Sticker|GIF|Dokument|document|Kontaktkarte|Contact card) (?:ausgeschlossen|weggelassen|omitted)>?/i;
const DELETED = /^(?:Du hast diese Nachricht gelöscht|You deleted this message)\.?$/i;
const NOISE =
  /^(?:Diese Nachricht wurde gelöscht|This message was deleted)|Ende-zu-Ende-verschlüsselt|end-to-end encrypted|^(?:Verpasster|Missed) |^(?:Sprachanruf|Videoanruf|Voice call|Video call)(?:$|[.,] )|^(?:UMFRAGE|POLL|EVENT):|^null$|(?:Live-Standort|Live location) |^[^\n]{1,120}\.(?:pdf|docx?|xlsx?|pptx?|zip) •/i;
const EDITED = / ?<(?:Diese Nachricht wurde bearbeitet|This message was edited)\.?>/gi;
const SPOT = /(?:maps\.google\.com\/\?q=|google\.com\/maps[^ ]*?[?@=]|maps\.apple\.com[^ ]*?ll=)(-?\d+\.\d+),(-?\d+\.\d+)/;

/**
 * Reads an export into [{ u, who, text, file, photo, at, own }]. `file` is an attachment, `photo` says that a picture was sent,
 * `at` is a shared location, `own` marks messages that only you can have written.
 * toUtc(y, m, d, h, min): times in an export are in the time zone the phone had when exporting.
 * Copied messages can lack the year. Then it is the last time that this date has come by.
 */
export const parse = (txt, toUtc = (y, m, d, h, i) => new Date(y, m - 1, d, h, i).getTime(), now = Date.now()) => {
  const raw = [];
  let before = '';
  for (const l of txt
    .replace(/[\u00ad\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .split(/\r?\n/)) {
    const m = split(l);
    if (m) raw.push(m);
    else if (raw.length && !(TIME_FIRST.test(before) && BETWEEN.test(l.trim()))) raw.at(-1)[6] += '\n' + l;
    if (m) before = l;
  }
  const us = monthFirst(raw.filter((m) => m[0].length < 3));
  const out = [];
  for (const m of raw) {
    let [a, b, c, h, i, ap, rest] = m;
    const k = rest.indexOf(': ');
    if (k < 1 || k > 60) continue;
    let y, mo, d;
    if (a.length === 4) [y, mo, d] = [a, b, c];
    else [y, mo, d] = us ? [c, a, b] : [c, b, a];
    h = +h;
    if (ap) {
      h %= 12;
      if (/p/i.test(ap)) h += 12;
    }
    if (y === undefined) {
      y = new Date(now).getFullYear();
      if (toUtc(y, +mo, +d, h, +i) > now + 864e5) y--;
    }
    y = +y < 100 ? 2000 + +y : +y;
    const said = rest.slice(k + 2).trim();
    const f = FILE.exec(said);
    const g = SPOT.exec(said);
    const gone = LEFT_OUT.exec(said);
    const own = DELETED.test(said);
    // What remains next to a photo is its caption.
    const text = said.replace(FILE, '').replace(LEFT_OUT, '').replace(EDITED, '').trim();
    const file = f ? (f[1] || f[2]).trim() : null;
    out.push({
      u: toUtc(y, +mo, +d, h, +i),
      who: rest.slice(0, k).replace(/^~ ?/, ''),
      text: g || own || NOISE.test(text) || /^\S+\.vcf/i.test(text) ? '' : text,
      file,
      photo: file ? /\.(jpe?g|png|heic)$/i.test(file) : !!gone?.[1],
      at: g ? [+g[1], +g[2]] : null,
      ...(own && { own }),
    });
  }
  return out;
};

/** Instagram and Messenger write every byte of UTF-8 as a letter of its own. */
const repair = (s) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt()));
  } catch {
    return s;
  }
};
const fileOf = (path) => path?.split('/').pop() || null;
/** The JSON exports of Telegram, Instagram and Messenger, in the same form as parse() returns. */
export const parseJson = (source) => {
  const data = JSON.parse(source);
  return Object.assign(fromJson(data), { title: data.name || repair(data.title || '') });
};
const fromJson = (data) => {
  const plain = { file: null, photo: false, at: null };
  // Telegram: { name, messages: [{ date_unixtime, from, text, photo, file, media_type, location_information }] }
  if (Array.isArray(data.messages) && data.messages.some((m) => m.date_unixtime))
    return data.messages
      .filter((m) => m.type === 'message' && m.from)
      .map((m) => {
        const spot = m.location_information;
        const voice = m.media_type === 'voice_message';
        return {
          ...plain,
          u: m.date_unixtime * 1000,
          who: m.from,
          text: [m.text ?? '']
            .flat()
            .map((x) => x.text ?? x)
            .join('')
            .trim(),
          file: fileOf(m.photo || (voice ? m.file : null)),
          photo: !!m.photo,
          at: spot ? [spot.latitude, spot.longitude] : null,
        };
      });
  // Instagram, Messenger: { participants, messages: [{ sender_name, timestamp_ms, content, photos: [{ uri }], audio_files }] }
  if (Array.isArray(data.messages) && data.messages.some((m) => m.timestamp_ms))
    return data.messages
      .filter((m) => m.sender_name)
      .map((m) => ({
        ...plain,
        u: m.timestamp_ms,
        who: repair(m.sender_name),
        // "Liked a message", "Ben sent an attachment." and the like were not written by anybody
        text: /^(?:Liked a message|Reacted .* to your message|.* sent an attachment\.)/.test(m.content || '')
          ? ''
          : repair(m.content || ''),
        file: fileOf(m.photos?.[0]?.uri || m.audio_files?.[0]?.uri),
        photo: !!m.photos?.length,
      }))
      .sort((a, b) => a.u - b.u);
  return [];
};

/** Everyone in the chat, the most talkative first. */
export const people = (messages) => {
  const count = new Map();
  for (const m of messages) count.set(m.who, (count.get(m.who) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).map(([name]) => name);
};
/** "WhatsApp Chat mit Anna.zip" -> "Anna" */
export const chatName = (file) => /(?:mit|with|-) (.+?)(?: ?\(\d+\))?\.(?:txt|zip)$/i.exec(file || '')?.[1] ?? null;
/** Works out which of them is you, or returns null: by a message only you could delete, by the name of the chat, or by last time. */
export const whoAmI = (messages, title, before = null) => {
  const own = messages.find((m) => m.own);
  if (own) return own.who;
  const names = people(messages);
  if (names.length === 2 && names.includes(title)) return names.find((n) => n !== title);
  return names.includes(before) ? before : null;
};

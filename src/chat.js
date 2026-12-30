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
const LINE =
  /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),? (?:um )?(\d{1,2}):(\d\d)(?::\d\d)?\s*([AaPp])?\.?\s?[Mm]?\.?(?:\]| -|:) (.*)$/;
const FILE =
  /<(?:Anhang|attached): ([^>]+)>|([\w-]+\.(?:opus|m4a|ogg|jpe?g|webp|mp4|pdf|vcf)) \((?:Datei angehängt|file attached)\)/i;
// Exported without media, a photo leaves these words behind.
const LEFT_OUT =
  /<?(?:(Medien|Media|Bild|Foto|image|photo)|Video(?:notiz| note)?|Audio|Sticker|GIF|Dokument|document|Kontaktkarte|Contact card) (?:ausgeschlossen|weggelassen|omitted)>?/i;
const DELETED = /^(?:Du hast diese Nachricht gelöscht|You deleted this message)\.?$/i;
const NOISE =
  /^(?:Diese Nachricht wurde gelöscht|This message was deleted)|Ende-zu-Ende-verschlüsselt|end-to-end encrypted|^(?:Verpasster|Missed) |^(?:UMFRAGE|POLL|EVENT):|^null$|(?:Live-Standort|Live location) /i;
const EDITED = / ?<(?:Diese Nachricht wurde bearbeitet|This message was edited)\.?>/gi;
const SPOT = /(?:maps\.google\.com\/\?q=|google\.com\/maps[^ ]*?[?@=]|maps\.apple\.com[^ ]*?ll=)(-?\d+\.\d+),(-?\d+\.\d+)/;

/**
 * Reads an export into [{ u, who, text, file, photo, at, own }]. `file` is an attachment, `photo` says that a picture was sent,
 * `at` is a shared location, `own` marks messages that only you can have written.
 * toUtc(y, m, d, h, min): times in an export are in the time zone the phone had when exporting.
 */
export const parse = (txt, toUtc = (y, m, d, h, i) => new Date(y, m - 1, d, h, i).getTime()) => {
  const raw = [];
  for (const l of txt
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .split(/\r?\n/)) {
    const m = LINE.exec(l);
    if (m) raw.push(m);
    else if (raw.length) raw.at(-1)[7] += '\n' + l;
  }
  const us = !raw.some((m) => +m[1] > 12) && raw.some((m) => +m[2] > 12);
  const out = [];
  for (const m of raw) {
    let [, a, b, c, h, i, ap, rest] = m;
    const k = rest.indexOf(': ');
    if (k < 1 || k > 60) continue;
    let y, mo, d;
    if (a.length === 4) [y, mo, d] = [a, b, c];
    else [y, mo, d] = us ? [c, a, b] : [c, b, a];
    y = +y < 100 ? 2000 + +y : +y;
    h = +h;
    if (ap) {
      h %= 12;
      if (/p/i.test(ap)) h += 12;
    }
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

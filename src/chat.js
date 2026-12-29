// WhatsApp-Export lesen. Alles passiert im Browser, der Chat wird nirgends hochgeladen.

/** Öffnet ein ZIP, ohne es ganz in den Speicher zu laden: Exporte mit Medien werden oft mehrere hundert MB groß. */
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
  /(?:<(?:Anhang|attached): ([^>]+)>|([\w-]+\.(?:opus|m4a|ogg|jpe?g|webp|mp4|pdf)) \((?:Datei angehängt|file attached)\))/i;
const NOISE =
  /^<?(Medien (ausgeschlossen|weggelassen)|Media omitted|(Bild|Video|Audio|Sticker|GIF|Dokument|image|video|audio|sticker|document)[^.]{0,20}(weggelassen|omitted))>?$|Diese Nachricht wurde gelöscht|Du hast diese Nachricht gelöscht|You deleted this message|This message was deleted|^Verpasster|^Missed|^null$/i;
// toUtc(y,m,d,h,min): Exportzeiten stehen in der Zeitzone des Handys beim Export.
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
  const us = !raw.some((m) => +m[1] > 12) && raw.some((m) => +m[2] > 12),
    out = [];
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
    let text = rest.slice(k + 2).trim();
    const f = FILE.exec(text),
      g = /(?:maps\.google\.com\/\?q=|google\.com\/maps[^ ]*?[?@=]|maps\.apple\.com[^ ]*?ll=)(-?\d+\.\d+),(-?\d+\.\d+)/.exec(
        text,
      );
    out.push({
      u: toUtc(y, +mo, +d, h, +i),
      who: rest.slice(0, k),
      text:
        f || g || NOISE.test(text)
          ? ''
          : text.replace(/ ?<Diese Nachricht wurde bearbeitet\.?>| ?<This message was edited>/g, ''),
      file: f ? (f[1] || f[2]).trim() : null,
      at: g ? [+g[1], +g[2]] : null,
    });
  }
  return out;
};
// Wie erzählenswert ist eine Nachricht? Einfache, nachvollziehbare Regeln statt KI.
export const score = (t, place = '') => {
  if (!t || t.length < 14 || /https?:|www\.|@\d{6}|\b\d{6,}\b|IBAN/i.test(t)) return -9;
  let s = Math.min(4, t.length / 32) - (t.length > 320 ? 3 : 0);
  if (/\b(ich|ick|mir|mich|wir|uns|hab|bin|i|me|my|we|us|i'm|i've)\b/i.test(t)) s += 1.2;
  if (/!{1,}|\b[A-ZÄÖÜ]{3,}\b/.test(t)) s += 0.9;
  if (/\p{Extended_Pictographic}/u.test(t)) s += 0.6;
  if (
    /\b(grad|gerade|heute|endlich|hier|plötzlich|nie|noch nie|krass|unfassbar|verpasst|verlaufen|geschafft|angekommen|schön|gegessen|gesehen|regnet|sonne|kilometer|km|just|today|finally|here|suddenly|never|crazy|missed|lost|made it|arrived|beautiful|ate|saw|raining|sun)\b/i.test(
      t,
    )
  )
    s += 1.5;
  if (place && t.toLowerCase().includes(place.toLowerCase())) s += 1.5;
  if (/\?\s*$/.test(t)) s -= 1.8;
  if (
    /^((mach|schick|bring|komm|meld|ruf)e? (ich|gleich|mich|dich|später)|(will|i'll|i will) (do|send|bring|call))/i.test(t) &&
    t.length < 60
  )
    s -= 3;
  if (t.length < 24) s -= 0.6;
  if (
    /^(ok|okay|ja|jo|nein|ne|haha|danke|passt|klar|yes|no|thanks|sure|lol|good night|good morning|gn8|gute nacht|guten morgen|alles klar)\b/i.test(
      t,
    ) &&
    t.length < 45
  )
    s -= 2.5;
  if (/\b(überweis\w*|passwort|pin|paypal|miete|rechnung|termin|password|rent|invoice|appointment|transfer)\b/i.test(t)) s -= 3;
  return s;
};
export const DEMO = {
  de: {
    me: 'Ich',
    to: 'Jonas',
    text: `01.04.26, 21:40 - Ich: hast du den Schlüssel?
02.04.26, 15:02 - Jonas: und?? gelandet?
02.04.26, 15:31 - Ich: Ja
02.04.26, 16:20 - Ich: Hab grad an einem Automaten heißen Kaffee in der DOSE gezogen. Ich ziehe hierher
02.04.26, 16:21 - Jonas: haha
02.04.26, 16:48 - Ich: Ok gute Nacht
06.04.26, 02:58 - Ich: Der Zug hatte 40 Sekunden Verspätung und der Schaffner hat sich entschuldigt. Zweimal
06.04.26, 03:10 - Jonas: überweist du mir noch die 23 Euro?
06.04.26, 03:12 - Ich: mach ich heute abend
06.04.26, 22:35 - Ich: Bin um FÜNF aufgestanden. Freiwillig. Hier ist noch kein Mensch, nur eine Katze die mich verfolgt
06.04.26, 22:36 - Ich: https://example.com/route
06.04.26, 22:52 - Ich: Sie ist immer noch da
09.04.26, 13:55 - Ich: Der Koch hat mir gezeigt dass ich die Suppe falsch esse. Ich esse sie jetzt lauter
09.04.26, 14:02 - Jonas: foto?
12.04.26, 01:40 - Ich: Rufe später an, will das hier nicht tippen. War ein stiller Morgen heute`,
  },
  en: {
    me: 'Me',
    to: 'Jonas',
    text: `01/04/2026, 21:40 - Me: do you have the key?
02/04/2026, 15:02 - Jonas: so?? landed?
02/04/2026, 15:31 - Me: Yes
02/04/2026, 16:20 - Me: Just got hot coffee in a CAN out of a vending machine. I am moving here
02/04/2026, 16:21 - Jonas: haha
02/04/2026, 16:48 - Me: Ok good night
06/04/2026, 02:58 - Me: The train was 40 seconds late today and the conductor apologised. Twice
06/04/2026, 03:10 - Jonas: can you send me the 23 euros?
06/04/2026, 03:12 - Me: will do it later
06/04/2026, 22:35 - Me: I got up at FIVE. Voluntarily. Nobody here yet, just a cat that is following me
06/04/2026, 22:36 - Me: https://example.com/route
06/04/2026, 22:52 - Me: She is still there
09/04/2026, 13:55 - Me: The cook just showed me that I am eating my soup wrong. I am eating it louder now
09/04/2026, 14:02 - Jonas: photo?
12/04/2026, 01:40 - Me: I will call later, I do not want to type this. It was a quiet morning here
29/04/2026, 09:00 - Jonas: back?`,
  },
};

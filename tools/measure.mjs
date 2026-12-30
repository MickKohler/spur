// How well does Spur find trips among everyday messages? Prints the numbers used in the README and on the page behind Spur.
//
// Needs the NUS SMS Corpus (Chen and Kan, 2013), which is not part of this project:
//   https://github.com/kite1988/nus-sms-corpus, file smsCorpus_en_xml_2015.03.09_all.zip, unzipped
//   node tools/measure.mjs path/to/smsCorpus_en_2015.03.09_all.xml
//
// 1. Everyday life: 46 people with real messages over months. Every trip reported here is a false alarm, unless somebody really travelled.
// 2. Needles in hay: the same everyday messages, with a made-up trip of three stops hidden in them. The trips are written by hand,
//    so this shows that noise does not get in the way. It does not show how strangers write about their travels.
import { readFileSync } from 'node:fs';
import { nearestIn, normalize, readCities } from '../src/places.js';
import { indexPlaces } from '../src/mentions.js';
import { assemble } from '../src/assemble.js';
import { SUGGEST_AWAY, habit, judge } from '../src/story.js';

const root = new URL('..', import.meta.url);
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const source = process.argv[2];
if (!source) {
  console.log('Usage: node tools/measure.mjs path/to/smsCorpus_en_2015.03.09_all.xml');
  process.exit(1);
}

/* ---------- Reading ---------- */
const entity = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (s) => s.replace(/&(\w+);/g, (all, name) => entity[name] ?? all).replace(/<#>/g, '5');
const people = new Map();
for (const [, body] of readFileSync(source, 'utf8').matchAll(/<message id="\d+">([\s\S]*?)<\/message>/g)) {
  const text = plain(/<text>([\s\S]*?)<\/text>/.exec(body)?.[1] ?? '');
  const who = /<srcNumber>(.*?)<\/srcNumber>/.exec(body)?.[1];
  const when = /<messageProfile[^>]* time="(\d{4})\.(\d+)\.(\d+)\s+(\d+):(\d+)/.exec(body);
  if (!people.has(who)) people.set(who, []);
  people.get(who).push({
    u: when ? Date.UTC(+when[1], when[2] - 1, +when[3], +when[4], +when[5]) : null,
    who: 'me',
    text,
    file: null,
    photo: false,
    at: null,
  });
}
// The most talkative first, as in the first measurement: the order decides which trip is hidden where.
const everyone = [...people.values()].filter((ms) => ms.length >= 150).sort((a, b) => b.length - a.length);
const timed = everyone.map((ms) => ms.filter((m) => m.u).sort((a, b) => a.u - b.u));

const cities = readCities(readFileSync(new URL('cities.csv', root), 'utf8'));
const index = indexPlaces(cities);
const read = (messages, origin = null) =>
  assemble({ messages, me: 'me', index, nameOf: (lat, lon) => nearestIn(cities, lat, lon), origin });

/* ---------- 1. Everyday life ---------- */
let messages = 0;
let months = 0;
let alarms = 0;
let listeners = 0;
let picked = 0;
for (const ms of everyone) {
  const usual = habit(ms.map((m) => m.text));
  for (const m of ms) if (judge(m.text, { usual }).s >= SUGGEST_AWAY) picked++;
}
for (const ms of timed) {
  if (ms.length < 100) continue;
  listeners++;
  messages += ms.length;
  months += (ms.at(-1).u - ms[0].u) / DAY / 30;
  for (const trip of read(ms).trips) {
    alarms++;
    if (process.argv.includes('--list'))
      console.log('  ', [...new Set(trip.moments.map((m) => m.place.name))].join(', '), '|', trip.moments[0].clue);
  }
}
const total = everyone.reduce((n, ms) => n + ms.length, 0);
console.log(`Everyday life: ${listeners} people, ${messages} messages, ${Math.round(months)} months, ${alarms} trips reported`);
console.log(`Filter alone: would suggest ${((picked / total) * 100).toFixed(1)} % of ${total} everyday messages`);

/* ---------- 2. Needles in hay ---------- */
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const one = (list) => list[Math.floor(random() * list.length)];
const say = {
  de: [
    (p) => `Gelandet in ${p}`,
    (p) => `sind jetzt in ${p}`,
    (p) => `bin in ${p.toLowerCase()} angekommen`,
    (p) => `Im Zug nach ${p}`,
    (p) => `Grüße aus ${p}`,
    (p) => `${p}!!`,
    (p) => `Hallo aus ${p} 👋`,
    (p) => `grad in ${p} aus dem Bus gefallen`,
    (p) => `weiter gehts nach ${p}`,
  ],
  en: [
    (p) => `Landed in ${p}`,
    (p) => `we are in ${p} now`,
    (p) => `just arrived in ${p.toLowerCase()}`,
    (p) => `On the train to ${p}`,
    (p) => `Greetings from ${p}`,
    (p) => `${p}!!`,
    (p) => `made it to ${p}`,
    (p) => `heading to ${p} now`,
  ],
};
const tours = [
  ['de', 'Lissabon', 'Lagos', 'Sagres'],
  ['de', 'Oslo', 'Bergen', 'Tromsø'],
  ['en', 'Hanoi', 'Hoi An', 'Da Nang'],
  ['de', 'Neapel', 'Bari', 'Matera'],
  ['en', 'Lima', 'Cusco', 'Arequipa'],
  ['de', 'Athen', 'Naxos', 'Chania'],
  ['en', 'Seville', 'Granada', 'Ronda'],
  ['de', 'Marrakesch', 'Essaouira', 'Agadir'],
  ['de', 'Tiflis', 'Batumi', 'Kutaisi'],
  ['en', 'Kyoto', 'Osaka', 'Hiroshima'],
];
const stories = JSON.parse(readFileSync(new URL('tests/fixtures/messages.json', root), 'utf8')).filter(
  (m) => m.story && !/lissabon|lisbon|frankfurt/i.test(m.text),
);
const mine = (u, text) => ({ u, who: 'me', text, file: null, photo: false, at: null });
const named = (place, name) => [place.name, place.de, place.en].some((n) => n && normalize(n) === normalize(name));
let hidden = 0;
let found = 0;
let stops = 0;
let stopsFound = 0;
let told = 0;
let toldFound = 0;
let hosts = 0;
let time = 0;
for (const hay of timed) {
  if (hay.length < 300 || hay.at(-1).u - hay[0].u < 60 * DAY) continue;
  hosts++;
  for (let k = 0; k < 3; k++) {
    const [lang, ...route] = one(tours);
    const chat = [...hay];
    const tales = stories
      .filter((m) => m.lang === lang)
      .map((m) => [random(), m.text])
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1]);
    let u = hay[0].u + random() * (hay.at(-1).u - hay[0].u - 20 * DAY) + 9 * HOUR;
    const begin = u;
    const said = [];
    for (const place of route) {
      chat.push(mine(u, one(say[lang])(place)));
      for (let n = 0; n < 2; n++) {
        const tale = tales.pop();
        said.push(tale);
        chat.push(mine(u + (3 + n * 20 + random() * 6) * HOUR, tale));
      }
      u += (2 + Math.floor(random() * 2)) * DAY;
    }
    if (random() < 0.5) chat.push(mine(u, lang === 'de' ? 'wieder zuhause' : 'back home'));
    chat.sort((a, b) => a.u - b.u);
    const start = performance.now();
    const { trips } = read(chat, [8, 50]);
    time += performance.now() - start;
    const moments = trips.filter((x) => x.moments.some((m) => m.u > begin - DAY && m.u < u + 2 * DAY)).flatMap((x) => x.moments);
    const suggested = moments.flatMap((m) => m.options.filter((x) => x.on).map((x) => x.text));
    hidden++;
    if (moments.length) found++;
    stops += route.length;
    stopsFound += route.filter((p) => moments.some((m) => named(m.place, p))).length;
    told += said.length;
    toldFound += said.filter((s) => suggested.some((x) => x.includes(s))).length;
  }
}
const share = (a, b) => `${a} of ${b} (${Math.round((a / b) * 100)} %)`;
console.log(`Hidden trips: found ${share(found, hidden)} in the messages of ${hosts} people`);
console.log(`Their stops: ${share(stopsFound, stops)}, their stories: ${share(toldFound, told)}`);
console.log(`Reading one chat takes ${Math.round(time / hidden)} ms`);

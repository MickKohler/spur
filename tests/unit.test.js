import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import jsqr from 'jsqr';
import { distance, kilometres, offsetFor, threadPath, wrapLon, zoneOf } from '../src/geo.js';
import { CREAM, INK, altitude, colourAt, colourFor, contrast, inkOn, lightAt, skyAbove, sunAt, threadFor } from '../src/light.js';
import { chatName, parse, parseJson, people, whoAmI } from '../src/chat.js';
import { SUGGEST, SUGGEST_AWAY, judge } from '../src/story.js';
import { nearestIn, normalize, readCities } from '../src/places.js';
import { WELL_KNOWN, cityNames, moreplaces } from '../src/names.js';
import { indexPlaces, mentionsIn, whichOne } from '../src/mentions.js';
import { assemble } from '../src/assemble.js';
import { SAMPLE, sampleClock } from '../src/samplechat.js';
import { fillPlaces, timeFromName, toMoments, toQuestions, toTrips } from '../src/cluster.js';
import { decodeTrip, encodeTrip } from '../src/link.js';
import { squeeze, unsqueeze } from '../src/squeeze.js';
import { qrCode } from '../src/qr.js';
import { pickLatest, pickMoment, wallClock } from '../src/now.js';
import { hasTime } from '../src/state.js';
import { pickTowns } from '../src/towns.js';
import { dictionaries } from '../src/i18n.js';
import { about } from '../src/abouttext.js';
import { CREDIT, sampleMoments } from '../src/sample.js';
import { groupTrips } from '../src/state.js';
import { current as stampIsCurrent } from '../tools/stamp.mjs';

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const root = new URL('..', import.meta.url);
const file = (path) => readFileSync(new URL(path, root), 'utf8');
const wall = (y, m, d, h, i) => [y, m, d, h, i].join('-');
const close = (a, b, eps) => assert.ok(Math.abs(a - b) < eps, `${a} instead of ${b}`);

const OLD_LINK = '#t=AQK6hnngj5DQBjwBALSieaS5ODwBAEp8awzJpLKGYxmUyGd_f_o4fntx5zOLyJvOWZaXrOOISY7iLUGFBg';
const trips = inflateRawSync(
  readFileSync(new URL('tests/fixtures/WhatsApp Chat - Anna.zip', root)).subarray(30 + '_chat.txt'.length),
).toString();

const listed = new Set(cityNames.keys()); // reading the list takes names out of the map
const cities = readCities(file('cities.csv'));
const index = indexPlaces(cities);
const nameOf = (lat, lon) => nearestIn(cities, lat, lon);
const read = (messages, more = {}) => assemble({ messages, me: 'me', index, nameOf, origin: [8.4, 49], ...more });
/** say('2026-06-01T10:00', 'text') is a message of your own, in UTC */
const say = (time, text, more = {}) => ({
  u: Date.parse(time + ':00Z'),
  who: 'me',
  text,
  file: null,
  photo: false,
  at: null,
  ...more,
});
const chosen = (result) =>
  result.trips.map((t) => t.moments.map((m) => [m.place.de || m.place.name, m.options.filter((x) => x.on).map((x) => x.text)]));

/* ---------- Earth, sun, time ---------- */
test('Distances', () => {
  close(kilometres([13.405, 52.52], [2.3522, 48.8566]), 878, 5); // Berlin to Paris
  close(distance([0, 0], [180, 0]), Math.PI, 1e-9);
  assert.equal(wrapLon(190), -170);
  assert.equal(wrapLon(-540), -180);
});

test('Time zones with daylight saving', () => {
  assert.equal(offsetFor(zoneOf('FR'), '2025-05-01T10:00', 2), 2);
  assert.equal(offsetFor(zoneOf('FR'), '2025-01-01T10:00', 2), 1);
  assert.equal(offsetFor(zoneOf('IN'), '2025-01-01T10:00', 77), 5.5);
  assert.equal(offsetFor(zoneOf('AU', -33.9, 151.2), '2025-01-01T10:00', 151), 11);
  assert.equal(offsetFor(undefined, '2025-01-01T10:00', -75), -5);
});

test('Height of the sun', () => {
  const june = sunAt(Date.UTC(2025, 5, 21, 12));
  close(june[1], 23.44, 0.05);
  close(june[0], 0, 1.5);
  close(sunAt(Date.UTC(2025, 2, 20, 9, 1))[1], 0, 0.1); // equinox
  // Midnight sun in Raftsund, deep night in Tokyo
  assert.ok(altitude([14.98, 68.38], sunAt(Date.UTC(2025, 5, 23, 21, 52))) > 0);
  assert.ok(altitude([139.7, 35.69], sunAt(Date.UTC(2026, 3, 2, 14, 10))) < -30);
  assert.ok(Number.isFinite(skyAbove()));
});

test('Text stays readable at every height of the sun', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let alt = -40; alt <= 80; alt += 0.25) {
    const { sky } = lightAt(alt);
    const c = contrast(sky, rgb(inkOn(sky)));
    assert.ok(c >= 4.5, `contrast ${c.toFixed(2)} at ${alt} degrees`);
  }
  // Pure black or white is only the way out where the sky changes sides, which has to be quick.
  const hours = Array.from({ length: 880 }, (_, i) => -14 + i * 0.05);
  const hard = hours.filter((alt) => ![INK, CREAM].includes(inkOn(lightAt(alt).sky))).length;
  assert.ok(hard / hours.length < 0.03, `hard text at ${((hard / hours.length) * 100).toFixed(1)} % of all heights`);
  for (let i = 0; i < 6; i++) assert.ok(contrast(rgb(colourAt(i)), rgb(INK)) >= 4.5, `ink on ${colourAt(i)}`);
});

test('A trip keeps its colour, and three in a row differ', () => {
  const m = (trip, t) => ({ trip, t, o: 0 });
  const names = ['Porto', 'Oslo', 'Rom', 'Kreta', 'Wien', 'Bali', 'Prag', 'Island', 'Jakobsweg', 'Interrail'];
  const all = groupTrips(names.map((name, i) => m(name, `2024-${String(i + 1).padStart(2, '0')}-10T10:00`)));
  all.slice(2).forEach((x, i) => assert.equal(new Set([x.colour, all[i].colour, all[i + 1].colour]).size, 3, x.name));
  assert.equal(groupTrips([m('Porto', '2024-01-10T10:00')])[0].colour, colourAt(colourFor('Porto')));
  // The examples, as they are shown.
  assert.equal(new Set(groupTrips(sampleMoments('de')).map((x) => x.colour)).size, 3);
});

test('Home page: an anniversary first, then the same time of day', () => {
  const m = (t, z, text = 'Zwanzig Minuten allein auf dem Berg') => ({ t, z, text, chat: [] });
  const trips = [{ name: 'A', ms: [m('2024-04-07T05:48', 'Asia/Tokyo'), m('2025-06-18T22:10', 'Europe/Oslo')] }];
  const noon = Date.UTC(2026, 5, 18, 10);
  assert.deepEqual([pickMoment(trips, noon).index, pickMoment(trips, noon).years], [1, 1]);
  const dawn = Date.UTC(2026, 8, 1, 20, 41); // 05:41 in Tokyo
  assert.equal(wallClock('Asia/Tokyo', dawn), '2026-09-02T05:41');
  assert.deepEqual([pickMoment(trips, dawn).index, pickMoment(trips, dawn).clock], [0, '05:41']);
  assert.equal(pickMoment([{ name: 'A', ms: [m('2024-04-07T12:00', null)] }], dawn), null);
});

test('The trip somebody is on comes first, an old one does not', () => {
  const trip = (name, ...days) => ({ name, ms: days.map((d) => ({ t: `2026-12-${d}T12:00`, place: d })) });
  const now = Date.UTC(2026, 11, 31, 10);
  const trips = [trip('Advent', '05', '08'), trip('Weihnachten', '24', '28'), trip('Skifahren', '20', '22')];
  assert.deepEqual([pickLatest(trips, now).trip, pickLatest(trips, now).index], ['Weihnachten', 1]);
  assert.equal(pickLatest([trips[0]], now), null);
});

test('No time is claimed that nobody has given', () => {
  assert.equal(hasTime({ t: '2026-12-24T12:00', chat: [] }), false);
  assert.equal(hasTime({ t: '2026-12-24T12:00', chat: [{ w: '12:04', text: 'hi' }] }), true);
  assert.equal(hasTime({ t: '2026-12-24T18:30' }), true);
});

test('The thread can be seen on every ground it crosses', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const noon = lightAt(40);
  for (let i = 0; i < 6; i++) {
    const thread = rgb(threadFor(colourAt(i)));
    for (const [name, ground] of Object.entries({ country: rgb(colourAt(i)), land: noon.land, sea: noon.sea, page: noon.sky })) {
      const apart = Math.hypot(...thread.map((v, k) => v - ground[k]));
      assert.ok(apart > 90, `${threadFor(colourAt(i))} on the ${name} of ${colourAt(i)}: ${apart.toFixed(0)}`);
    }
  }
});

test('The thread is one line without a kink that meets every stop', () => {
  const heights = [40, 190, 520, 610];
  const legs = threadPath(13, heights, [8, -8, 4]);
  assert.equal(legs.length, 3);
  const numbers = legs.map((d) => d.match(/-?[\d.]+/g).map(Number));
  numbers.forEach((n, i) => {
    assert.deepEqual(
      [n.slice(0, 2), n.slice(-2)],
      [
        [13, heights[i]],
        [13, heights[i + 1]],
      ],
    );
    if (!i) return;
    const before = numbers[i - 1];
    const slope = (a, b) => (b[0] - a[0]) / (b[1] - a[1]);
    const [into, out] = [slope(before.slice(-4, -2), before.slice(-2)), slope(n.slice(0, 2), n.slice(2, 4))];
    assert.ok(Math.abs(into - out) < 0.01, `kink at stop ${i}: ${into} and ${out}`);
  });
});

test('Names around a trip: large places first, with room between them, and never a stop itself', () => {
  const cities = readCities(file('cities.csv'));
  const stops = [
    { lat: 48.93, lon: 8.96 },
    { lat: 48.52, lon: 9.05 },
  ];
  const towns = pickTowns(cities, stops, 0.003, 0.03);
  assert.ok(towns.length > 8 && towns.some((c) => c.name === 'Karlsruhe') && !towns.some((c) => c.name === 'Tübingen'));
  for (const [i, a] of towns.entries())
    for (const b of towns.slice(i + 1)) assert.ok(distance([a.lon, a.lat], [b.lon, b.lat]) >= 0.003, `${a.name}, ${b.name}`);
});

/* ---------- Reading a chat ---------- */
test('WhatsApp: German, iOS, US and ISO lines', () => {
  const [first, ...rest] = parse(
    '12.04.26, 08:15 - Mia K: Hallo\nzweite Zeile\n12.04.26, 08:16 - Nachrichten sind verschlüsselt.',
    wall,
  );
  assert.equal(rest.length, 0);
  assert.deepEqual([first.u, first.who, first.text], ['2026-4-12-8-15', 'Mia K', 'Hallo\nzweite Zeile']);
  const us = parse('4/28/26, 8:15\u202fPM - Mia: hi\n4/28/26, 12:05\u202fAM - Al: x', wall);
  assert.deepEqual(
    us.map((m) => m.u),
    ['2026-4-28-20-15', '2026-4-28-0-5'],
  );
  assert.equal(parse('[2026-04-12, 08:15:33] Mia: iso', wall)[0].u, '2026-4-12-8-15');
  assert.equal(parse('12.04.26, 08:15 - Mia: Preis: 5 Euro', wall)[0].text, 'Preis: 5 Euro');
  assert.deepEqual(
    parse('28.04.26, 08:15 - Mia: Standort: https://maps.google.com/?q=35.01,135.77', wall)[0].at,
    [35.01, 135.77],
  );
  assert.deepEqual(parse('kein Chat', wall), []);
});

test('WhatsApp: the many ways phones write a date', () => {
  const april = '2026-4-13-23-10';
  for (const line of [
    '[13.04.26, 23:10:11] Mia: hi',
    '13.04.26, 23:10 - Mia: hi',
    '4/13/26, 11:10 PM - Mia: hi',
    '\u200e[13/04/2026, 11:10:11\u202fp.m.] Mia: hi',
    '13/4/26, 11:10 p. m. - Mia: hi',
    '[13.04.26 23.10.11] Mia: hi',
    '13.4.2026 klo 23.10 - Mia: hi',
    '13.04.2026 kl. 23.10 - Mia: hi',
    '13. 4. 2026, 23:10 - Mia: hi',
    '2026-04-13, 23:10 - Mia: hi',
    '[2026/04/13, 23:10:11] Mia: hi',
    // copied from WhatsApp Web
    '[23:10, 13.4.2026] Mia: hi',
    '[11:10 PM, 4/13/2026] Mia: hi',
    '[11:10 pm, 13/04/2026] Mia: hi',
    '[23.10, 13.4.2026] Mia: hi',
  ]) {
    const [m, ...rest] = parse(line, wall);
    assert.deepEqual([m?.u, m?.who, m?.text, rest.length], [april, 'Mia', 'hi', 0], line);
  }
  // Neither number says which one is the month. Then the order of the messages does, or the way it is written.
  const dates = (...days) =>
    parse(days.map((d) => `${d}, 10:00 - Mia: hi`).join('\n'), wall).map((m) => m.u.split('-').slice(1, 3).join('-'));
  assert.deepEqual(dates('02.04.26', '05.04.26', '12.04.26', '01.05.26'), ['4-2', '4-5', '4-12', '5-1']);
  assert.deepEqual(dates('4/2/26', '4/5/26', '4/12/26', '5/1/26'), ['4-2', '4-5', '4-12', '5-1']);
  assert.equal(parse('4/2/26, 11:10 PM - Mia: hi', wall)[0].u, '2026-4-2-23-10');
  assert.equal(parse('4/2/26, 11:10 p. m. - Mia: hi', wall)[0].u, '2026-2-4-23-10');
  // Copied on a phone, the year is missing: the last time this date has come by.
  const utc = (y, m, d, h, i) => Date.UTC(y, m - 1, d, h, i);
  const copied = parse('[30.12., 23:10] Mia: hi\n[2.1., 08:00] Al: ok', utc, Date.UTC(2026, 0, 5));
  assert.deepEqual(
    copied.map((m) => new Date(m.u).toISOString().slice(0, 16)),
    ['2025-12-30T23:10', '2026-01-02T08:00'],
  );
  // Whoever copies a whole page from WhatsApp Web gets its dividers as well.
  const page = parse(
    '[23:10, 13.4.2026] Mia: Erste Zeile\nzweite Zeile\n23:10\nGESTERN\n[08:00, 14.4.2026] Al: ok\n14.4.2026',
    wall,
  );
  assert.deepEqual(
    page.map((m) => m.text),
    ['Erste Zeile\nzweite Zeile', 'ok'],
  );
  // Dates in the middle of a message do not start a new one.
  for (const line of [
    '3.4. 12:30 Abfahrt: Gleis 5',
    '12.5. um 18:30 bei uns: Pizza',
    '2026-04-13 23:10:00',
    '10:30 Treffen: Bahnhof',
  ])
    assert.equal(parse(`13.04.26, 23:10 - Mia: Plan\n${line}`, wall)[0].text, `Plan\n${line}`);
});

test('WhatsApp: attachments in other languages and older versions', () => {
  const one = (text) => parse(`13.04.26, 23:10 - Mia: ${text}`, wall)[0];
  for (const text of [
    '< attached: 0042-PHOTO.jpg >',
    '\u200e<pi\u00e8ce jointe : 0042-PHOTO.jpg>',
    '0042-PHOTO.jpg <\u200eattached>',
    '0042-PHOTO.jpg (archivo adjunto)',
  ])
    assert.deepEqual([one(text).file, one(text).photo, one(text).text], ['0042-PHOTO.jpg', true, ''], text);
  assert.deepEqual(
    [one('Ticket Rom Bari.pdf (Datei angeh\u00e4ngt)').text, one('Ticket Rom Bari.pdf \u2022 \u200e2 Seiten').text],
    ['', ''],
  );
  assert.equal(one('Sprachanruf. \u200e7 Min.').text, '');
  assert.equal(one('Voice call, \u200eNo answer').text, '');
  assert.equal(one('Sprachanruf war super').text, 'Sprachanruf war super');
});

test('WhatsApp: photos keep their caption, voice notes their file', () => {
  const one = (line) => parse(line, wall)[0];
  const ios = one('\u200e[12.04.26, 08:15:33] Mia: Blick vom Dach \u200e<Anhang: 00012-PHOTO-2026-04-12-08-15-33.jpg>');
  assert.deepEqual([ios.text, ios.file, ios.photo], ['Blick vom Dach', '00012-PHOTO-2026-04-12-08-15-33.jpg', true]);
  const android = one('12.04.26, 08:15 - Mia: IMG-20260412-WA0003.jpg (Datei angehängt)\nBlick vom Dach');
  assert.deepEqual([android.text, android.file], ['Blick vom Dach', 'IMG-20260412-WA0003.jpg']);
  const voice = one('[12.04.26, 08:15:33] Mia: \u200e<attached: 00013-AUDIO.opus>');
  assert.deepEqual([voice.text, voice.file, voice.photo], ['', '00013-AUDIO.opus', false]);
  for (const gone of ['<Medien ausgeschlossen>', '\u200eBild weggelassen', '<Media omitted>', 'image omitted']) {
    const m = one(`12.04.26, 08:15 - Mia: ${gone}`);
    assert.deepEqual([m.text, m.photo], ['', true], gone);
  }
  assert.equal(one('12.04.26, 08:15 - Mia: \u200eNachrichten und Anrufe sind Ende-zu-Ende-verschlüsselt.').text, '');
});

test('Spur usually knows which one is you', () => {
  const chat = (...lines) => parse(lines.map((l) => `12.04.26, 08:15 - ${l}`).join('\n'), wall);
  const both = chat('Mia: hi', 'Ben: hi', 'Ben: na');
  assert.deepEqual(people(both), ['Ben', 'Mia']);
  assert.equal(chatName('WhatsApp Chat - Mia.zip'), 'Mia');
  assert.equal(chatName('WhatsApp Chat mit Mia (2).txt'), 'Mia');
  assert.equal(whoAmI(both, 'Mia'), 'Ben');
  assert.equal(whoAmI(both, null), null);
  assert.equal(whoAmI(both, null, 'Mia'), 'Mia', 'the name from last time');
  assert.equal(whoAmI(chat('Mia: hi', 'Ben: Du hast diese Nachricht gelöscht', 'Al: hi'), 'Gruppe'), 'Ben');
});

test('Telegram, Instagram and Messenger exports', () => {
  // Written after the documented formats, not yet checked with exports of real people.
  const telegram = parseJson(
    JSON.stringify({
      name: 'Mia',
      type: 'personal_chat',
      messages: [
        { type: 'service', date_unixtime: '1780000000', actor: 'Mia', action: 'phone_call' },
        { type: 'message', date_unixtime: '1780000060', from: 'Ben', text: ['Gelandet in ', { type: 'bold', text: 'Oslo' }] },
        { type: 'message', date_unixtime: '1780000120', from: 'Ben', text: '', photo: 'photos/photo_1@01.jpg' },
        {
          type: 'message',
          date_unixtime: '1780000180',
          from: 'Mia',
          text: '',
          location_information: { latitude: 59.9, longitude: 10.7 },
        },
      ],
    }),
  );
  assert.deepEqual(
    telegram.map((m) => [m.who, m.text, m.file, m.photo, m.at]),
    [
      ['Ben', 'Gelandet in Oslo', null, false, null],
      ['Ben', '', 'photo_1@01.jpg', true, null],
      ['Mia', '', null, false, [59.9, 10.7]],
    ],
  );
  assert.deepEqual([telegram[0].u, telegram.title, whoAmI(telegram, telegram.title)], [1780000060000, 'Mia', 'Ben']);
  const instagram = parseJson(
    JSON.stringify({
      participants: [{ name: 'Zo\u00c3\u00ab' }, { name: 'Ben' }],
      title: 'Zo\u00c3\u00ab',
      messages: [
        { sender_name: 'Ben', timestamp_ms: 1780000120000, photos: [{ uri: 'messages/inbox/zoe_1/photos/7.jpg' }] },
        { sender_name: 'Ben', timestamp_ms: 1780000060000, content: 'Sch\u00c3\u00b6n hier \u00f0\u009f\u0098\u008a' },
        { sender_name: 'Zo\u00c3\u00ab', timestamp_ms: 1780000000000, content: 'Liked a message' },
      ],
    }),
  );
  assert.deepEqual(
    instagram.map((m) => [m.who, m.text, m.file]),
    [
      ['Zoë', '', null],
      ['Ben', 'Schön hier 😊', null],
      ['Ben', '', '7.jpg'],
    ],
  );
  assert.equal(whoAmI(instagram, instagram.title), 'Ben');
  assert.deepEqual([...parseJson('{"hello": 1}')], []);
});

test('Picking: stories before chores', () => {
  // A set written by hand, half of it stories. It guards against mistakes, it does not prove how well this works for others.
  const rows = JSON.parse(file('tests/fixtures/messages.json'));
  const hit = rows.filter((r) => judge(r.text).s >= SUGGEST_AWAY);
  const right = hit.filter((r) => r.story).length;
  const stories = rows.filter((r) => r.story).length;
  assert.ok(right / hit.length >= 0.97, `precision ${right / hit.length}`);
  assert.ok(right / stories >= 0.94, `recall ${right / stories}`);
  const { s, why } = judge('Bin um FÜNF aufgestanden. Hier ist noch kein Mensch, nur eine Katze');
  assert.ok(s >= SUGGEST);
  assert.ok(why.includes('scene') && why.includes('now'), why.join());
});

test('Never suggested: love, illness, quarrels, money, passwords', () => {
  for (const text of [
    'Ich vermisse dich so sehr, hier am Strand ist es nur halb so schön ohne dich',
    'Musste heute ins Krankenhaus, die Ärztin meinte es wird wieder',
    'Wir haben uns gestern wieder so gestritten, direkt am Hafen vor allen Leuten',
    'Kannst du mir bitte 40 Euro auf Paypal schicken, stehe hier am Bahnhof',
    'Das WLAN Passwort im Hostel ist sonne123, endlich Internet am Meer',
    'I miss you so much, the sunset here is beautiful without you',
    'Look at this https://example.com/beach it is beautiful here',
  ])
    assert.equal(judge(text).secret, true, text);
});

/* ---------- Places in messages ---------- */
const where = (text) => {
  const [m] = mentionsIn(text, index);
  return m ? (({ de, name }) => de || name)(whichOne(m.options, [], [8.4, 49], m.ground)) : null;
};
test('Places: where somebody was', () => {
  for (const [text, place] of [
    ['Gelandet in Lissabon!! 28 Grad', 'Lissabon'],
    ['bin in porto', 'Porto'],
    ['Grüße aus Sagres', 'Sagres'],
    ['sind jetzt in Nazaré', 'Nazaré'],
    ['Im Zug nach Kyoto', 'Kyoto'],
    ['in Essen angekommen', 'Essen'],
    ['Lissabon 😍', 'Lissabon'],
    ['sind auf Kreta angekommen', 'Kreta'],
    ['just landed in New York', 'New York'],
    ['made it to Hiroshima', 'Hiroshima'],
    ['bin in LA', 'Los Angeles'],
    ['Ich war heute in Nara', 'Nara'],
    ['grad in San Sebastián, essen Pintxos', 'San Sebastián'],
  ])
    assert.equal(where(text), place, text);
});
test('Places: where nobody was', () => {
  for (const text of [
    'Wann kommst du nach Karlsruhe?',
    'Warst du schon mal in Tokio?',
    'ich wohne in Berlin',
    'Mama ist in Hamburg',
    'letztes Jahr in Rom',
    'nach Essen suchen',
    'im Regen',
    'in der Halle',
    'wir treffen uns in Halle 5',
    'Fliegen nächste Woche nach Bali',
    'have a great trip to India',
    'in nice weather',
    'NUS office',
    'went to Rome in 2019',
    'ich bin in 5 minuten da',
  ])
    assert.equal(where(text), null, text);
});
test('Places: German words that are also villages, and regions with their article', () => {
  const strong = (text) => mentionsIn(text, index).filter((m) => !m.weak);
  for (const text of [
    'Ich bin an Corona erkrankt',
    'Bin mit Corona im Bett',
    'Der Dritte im Bunde ist auch da',
    'Die Frau in Rot sitzt immer noch da',
    'Wir sitzen auf Matten und trinken Tee',
    'Stehe gerade in Schlangen an',
    'Ich hab das in Java geschrieben',
    'Es ist heiß wie in der Sahara',
    'Mein Porte\u00admon\u00adnaie liegt im Porte\u00admon\u00adnaie',
    'Der Verein hat seinen Sitz im Salto',
    'Asbest ist gefährlich',
  ])
    assert.deepEqual(
      strong(text).map((m) => m.key),
      [],
      text,
    );
  const where = (text) => {
    const [m] = strong(text);
    const place = m && whichOne(m.options, [], [8.4, 49], m.ground);
    return place && `${m.kind} ${place.de || place.name}`;
  };
  for (const [text, expected] of [
    ['Sind an der Ostsee angekommen', 'here Ostsee'],
    ['Wir sind gerade am Chiemsee', 'here Chiemsee'],
    ['Heute im Elsass, morgen wieder arbeiten', 'here Elsass'],
    ['Wir sind in den Alpen', 'here Alpen'],
    ['Sitzen hier in Bayern im Biergarten', 'here Bayern'],
    ['Sind auf Langeoog angekommen', 'here Langeoog'],
    ['Endlich in Sachsen', 'here Sachsen'],
    ['Auf dem Weg in die Toskana', 'heading Toskana'],
    ['Wir fahren an die Nordsee', 'heading Nordsee'],
    ['Landed in Lebanon', 'here Libanon'],
    ['We are in Utah now', 'here Utah'],
  ])
    assert.equal(where(text), expected, text);
});

test('Places: popular destinations lie in the right country', () => {
  const destinations = JSON.parse(file('tests/fixtures/destinations.json'));
  const wrong = [];
  for (const [country, names] of Object.entries(destinations))
    for (const name of names.split(', '))
      for (const origin of [
        [8.4, 49], // from Germany
        [-95, 40], // from the US
      ]) {
        const options = index.names.get(normalize(name));
        if (!options || whichOne(options, [], origin).country !== country) wrong.push(`${name} (${country})`);
      }
  assert.deepEqual(wrong, []);
});

test('Places: every other spelling belongs to a place in the list', () => {
  assert.deepEqual([...cityNames.keys()], [], 'names without a city');
  const inList = new Set(cities.map((c) => `${c.name}|${c.country}`));
  assert.deepEqual(
    [...WELL_KNOWN].filter((x) => !inList.has(x)),
    [],
    'famous, but not in the list',
  );
  assert.ok(listed.size > 80);
  for (const p of moreplaces) assert.ok(Math.abs(p.lat) < 90 && Math.abs(p.lon) <= 180 && p.country.length === 2, p.de);
  assert.equal(normalize('Færøerne, Đà Lạt & São Paulo'), 'færoerne da lat sao paulo');
});

/* ---------- Trips from a chat ---------- */
test('The sample chat turns into exactly the example trip', () => {
  for (const lang of ['de', 'en']) {
    const { me, text } = SAMPLE[lang];
    const result = read(parse(text, sampleClock), { me });
    const demo = sampleMoments(lang).filter((m) => m.id.startsWith('demo-j'));
    assert.equal(result.trips.length, 1);
    assert.deepEqual(
      result.trips[0].moments.map((m) => [
        m.place[lang] || m.place.name,
        m.t,
        m.o,
        m.photos.map((p) => 'demo/' + p.file),
        m.options.filter((x) => x.on).map((x) => x.text),
      ]),
      demo.map((m) => [m.place, m.t, m.o, m.photos, m.chat.map((c) => c.text)]),
      lang,
    );
  }
});

test('A plan tells where the next story happened, going home ends the trip', () => {
  const result = read([
    say('2026-06-01T09:00', 'Moin, bin am Flughafen, das Taxi hat 40 Minuten gebraucht'),
    say('2026-06-01T15:00', 'Gelandet in Neapel!'),
    say('2026-06-01T19:00', 'Hier hupen alle, sogar die Oma auf dem Roller'),
    say('2026-06-03T09:00', 'Morgen früh nach Matera'),
    say('2026-06-04T20:00', 'Wir schlafen heute in einer Höhle mit WLAN'),
    say('2026-06-08T21:00', 'wieder zuhause'),
    say('2026-06-09T12:00', 'Heute im Büro hat der Drucker gebrannt, wir standen alle draußen im Regen'),
  ]);
  assert.deepEqual(chosen(result), [
    [
      ['Neapel', ['Hier hupen alle, sogar die Oma auf dem Roller']],
      ['Matera', ['Wir schlafen heute in einer Höhle mit WLAN']],
    ],
  ]);
});

test('Short chats, the way people paste them', () => {
  const wrong = [];
  const oslo = {
    id: 'x',
    trip: 'Oslo',
    place: 'Oslo',
    lat: 59.91,
    lon: 10.75,
    t: '2019-01-01T10:00',
    o: 1,
    photos: [],
    chat: [],
  };
  const keptBefore = [{ m: oslo, u: Date.UTC(2019, 0, 1, 9) }];
  const chats = JSON.parse(file('tests/fixtures/short-chats.json'));
  for (const { name, me, places, guess = false, chat } of chats) {
    const messages = parse(chat.join('\n'), undefined, Date.UTC(2026, 6, 1));
    const { trips } = read(messages, { me, origin: [8.4, 49] });
    const found = [...new Set(trips.flatMap((x) => x.moments.map((m) => m.place.de || m.place.name)))];
    if (found.join() !== places.join() || trips.some((x) => x.guess) !== guess)
      wrong.push(`${name}: ${found.join(', ') || 'nothing'}`);
    // Trips that are already kept change nothing about it.
    const again = read(messages, { me, origin: [8.4, 49], known: keptBefore }).trips;
    if (JSON.stringify(again) !== JSON.stringify(trips)) wrong.push(`${name}: different next to another trip`);
  }
  assert.deepEqual(wrong, []);
  // What the page behind Spur admits.
  const none = chats.filter((x) => x.trip === false);
  const guessed = none.filter((x) => x.guess).length;
  assert.ok(about.de.choices.some(([, why]) => why.includes(`In ${guessed} von ${none.length} kurzen Chats ohne Reise`)));
  assert.ok(about.en.choices.some(([, why]) => why.includes(`In ${guessed} of ${none.length} short chats without a trip`)));
});

test('Three trips in two thousand messages', () => {
  // The fixture is a ZIP. Its only file is stored compressed, so Node's zlib opens it here; the app reads ZIPs itself.
  const result = read(
    parse(trips, (y, m, d, h, i) => Date.UTC(y, m - 1, d, h - 2, i)),
    { me: 'Mick K.' },
  );
  assert.ok(result.read > 2000);
  assert.deepEqual(
    result.trips.map((t) => [...new Set(t.moments.map((m) => m.place.de || m.place.name))]),
    [
      ['Lissabon', 'Lagos', 'Sagres'],
      ['Neapel', 'Matera'],
      ['Bergen', 'Stavanger'],
    ],
  );
  const lagos = result.trips[0].moments.find((m) => m.place.name === 'Lagos');
  assert.equal(lagos.place.country, 'PT', 'nobody takes a train from Lisbon to Nigeria');
  const all = chosen(result)
    .flat()
    .flatMap((m) => m[1]);
  assert.ok(all.includes('ich hab grad einen Delfin gesehen\nund der hat mich auch gesehen'), 'one story in two messages');
  assert.ok(!all.some((x) => /Vorlesung|Wäsche|Paket|https/.test(x)));
});

test("Other people's messages are never looked at", () => {
  const story = 'Bin um fünf aufgestanden und stand ganz allein auf dem Berg in der Sonne';
  const result = read([
    say('2026-06-01T09:00', 'Gelandet in Lissabon', { who: 'Anna' }),
    say('2026-06-01T12:00', story, { who: 'Anna' }),
    say('2026-06-02T12:00', 'ok'),
  ]);
  assert.equal(result.trips.length, 0);
});

test('A place you name every month is home, not a trip', () => {
  const at = ['01', '02', '03', '04', '05', '06'].map((m) => say(`2026-${m}-10T09:00`, 'bin wieder in Karlsruhe angekommen'));
  const result = read([
    ...at,
    say('2026-06-20T09:00', 'Gelandet in Oslo'),
    say('2026-06-20T20:00', 'Es ist elf und immer noch hell draußen, alle sitzen am Wasser'),
  ]);
  assert.equal(result.home.name, 'Karlsruhe');
  assert.deepEqual(
    chosen(result).map((t) => t[0][0]),
    ['Oslo'],
  );
});

test('Messages join the moments you already keep, and nothing is added twice', () => {
  const paris = {
    id: 'p',
    trip: 'Frankreich',
    place: 'Paris',
    lat: 48.86,
    lon: 2.35,
    t: '2026-06-01T12:00',
    o: 2,
    text: '',
    msg: null,
    chat: [],
    photos: ['x'],
  };
  const known = [{ m: paris, u: Date.UTC(2026, 5, 1, 10) }];
  const story = 'Stehe endlich unter dem Eiffelturm und mir ist schlecht vor Aufregung, hier sind 5000 Leute';
  const [trip] = read([say('2026-06-01T10:20', story)], { known }).trips;
  assert.equal(trip.joins, 'Frankreich');
  assert.equal(trip.moments[0].into, paris);
  assert.equal(trip.moments[0].options[0].text, story);
  const again = read([say('2026-06-01T10:20', story)], { known: [{ ...known[0], m: { ...paris, chat: [{ text: story }] } }] });
  assert.equal(again.trips.flatMap((t) => t.moments.flatMap((m) => m.options)).length, 0);
});

test('A trip can be named by hand, a shared location counts as proof', () => {
  const story = 'Heute nur am Meer gesessen und nichts gemacht. War der beste Tag bisher';
  const messages = [say('2026-06-04T15:00', story)];
  assert.equal(read(messages).trips.length, 0);
  const place = { name: 'Faro', lat: 37.02, lon: -7.93, country: 'PT' };
  assert.deepEqual(chosen(read(messages, { extra: [{ place, from: '2026-06-03', to: '2026-06-06' }] })), [[['Faro', [story]]]]);
  const [trip] = read([say('2026-05-09T07:00', '', { at: [-36.8485, 174.7633] }), say('2026-05-09T09:00', story)]).trips;
  assert.deepEqual([trip.moments[0].place.name, trip.moments[0].o], ['Auckland', 12]);
});

/* ---------- Photos ---------- */
test('Photos become moments and trips', () => {
  const p = (t, lat = null, lon = null) => ({ t, lat, lon });
  const all = fillPlaces([
    p('2025-05-01T11:30', 48.86, 2.34),
    p('2025-05-01T10:00', 48.86, 2.29),
    p('2025-05-01T13:00'),
    p('2025-08-04T18:20', -33.86, 151.2),
    p('2025-06-15T12:00'),
    p(null),
  ]);
  const placed = all.filter((x) => x.lat !== null);
  assert.deepEqual([all.length, placed.length], [5, 4]); // one has no time, one is too far from any place
  const moments = toMoments(placed);
  assert.deepEqual(
    moments.map((g) => g.length),
    [3, 1],
  );
  assert.equal(toTrips(moments).length, 2);
  assert.equal(toMoments([p('2025-05-01T10:00', 48, 2), p('2025-05-01T15:00', 48, 2)]).length, 2);
});

test('Photos without a place take it from the moments you keep, or are asked about once', () => {
  const photo = (t) => ({ t, lat: null, lon: null });
  const moments = [{ t: '2026-06-04T22:00', lat: 40.67, lon: 16.6 }];
  const [near, far] = fillPlaces([photo('2026-06-05T09:00'), photo('2026-07-20T09:00')], moments);
  assert.deepEqual([near.lat, near.borrowed, far.lat], [40.67, true, null]);
  const days = ['2026-07-20T09:00', '2026-07-21T10:00', '2026-07-21T18:00', '2026-09-01T10:00'].map(photo);
  assert.deepEqual(
    toQuestions(days).map((g) => g.length),
    [3, 1],
  );
  assert.equal(timeFromName('IMG_20260402_231005.jpg'), '2026-04-02T23:10');
  assert.equal(timeFromName('IMG-20260402-WA0003.jpg'), '2026-04-02T12:00');
  assert.equal(timeFromName('Foto 2026-04-02 23.10.05.jpg'), '2026-04-02T23:10');
  assert.equal(timeFromName('DSC01234.jpg'), null);
});

/* ---------- A trip in a link and in a stamp ---------- */
const japan = {
  name: 'Japan, erster Versuch',
  from: 'Mick',
  stops: sampleMoments('de')
    .filter((m) => m.id.startsWith('demo-j'))
    .map((m) => ({
      place: m.place,
      lat: m.lat,
      lon: m.lon,
      t: m.t,
      o: m.o,
      texts: m.chat.map((c) => ({ w: c.w, text: c.text })),
    })),
};
test('A trip travels in a link and comes back whole', () => {
  const { link, mark, code, size } = encodeTrip(japan);
  assert.ok(size < 330, `${size} bytes`);
  for (const hash of [link, mark + code]) {
    const back = decodeTrip(hash);
    assert.deepEqual([back.name, back.from, back.stops.length], [japan.name, 'Mick', 5]);
    back.stops.forEach((s, i) => {
      const old = japan.stops[i];
      assert.deepEqual([s.place, s.t, s.o, s.texts], [old.place, old.t, old.o, old.texts]);
      assert.ok(kilometres([s.lon, s.lat], [old.lon, old.lat]) < 0.6, 'close, but not exact');
    });
  }
  const odd = {
    name: 'Zeile\nzwei 🙂',
    from: '',
    stops: [
      { place: 'Fidschi', lat: -17.8, lon: 178, t: '2026-01-01T00:05', o: 12, texts: [{ w: '23:50', text: 'a\nb' }] },
      { place: 'Apia', lat: -13.8, lon: -171.8, t: '2025-12-31T06:00', o: -11.5, texts: [] },
    ],
  };
  const back = decodeTrip(encodeTrip(odd).link);
  assert.deepEqual(
    [back.name, back.stops[0].texts, back.stops[1].t, back.stops[1].o],
    [odd.name, odd.stops[0].texts, '2025-12-31T06:00', -11.5],
  );
});
test('The numbers on the page behind Spur are true', () => {
  for (const [lang, bytes] of [
    ['de', '292 Byte'],
    ['en', '282 bytes'],
  ]) {
    const ms = sampleMoments(lang).filter((m) => m.id.startsWith('demo-j'));
    const stops = ms.map((m) => ({ ...m, texts: m.chat.map((c) => ({ w: c.w, text: c.text })) }));
    assert.equal(`${encodeTrip({ name: ms[0].trip, stops }).size} ${bytes.split(' ')[1]}`, bytes);
    assert.ok(about[lang].numbers.some(([, text]) => text.includes(bytes)));
  }
  assert.deepEqual(Object.keys(about.de), Object.keys(about.en));
});
test('The stamp in the README opens the example trip', () => {
  // Read from docs/scan.jpg with a scanner. Whoever changes the format has to print a new one.
  const trip = decodeTrip(
    '#T:F6069RIPYJVLHVUJ0ED40EFT.XF8L7A6083R/7Y55YJ0ED40SFDN:D066A60S.QCYXW0NJ0E950LS0/GD/SYR/N-E68RCR4QD6P0GL0MY.RIX7-BA2:OR5-J*I*ADS1M4KQPM-VM3M:IR1QG-YT-PD.8PIJ4SDXBT9R2JTPVEBGPE6CS06OGEX*SEUHF6JFG51Z1IAIS0P5FG9HRS3*WK4FO8U.R9.XQA1805I4U/U8XKILSI/3-2O0GSJPBGQ-*16VK1XS2Y-U6SAE0RC830563D5H3SEHUQ9*BTIXD0FBRO.D1.SASHC.8IABOISU-LX56:G4P3.CK-RMGXPJABPH8HQATB*8-7A4H6:*AZYPA3BPR2-K3*2ED4G/QIH3N/EXE8XERTNC1Z:6LC.1LYNX.BWSVSHV9JLWEP/BIJH',
  );
  assert.deepEqual([trip.name, trip.from, trip.stops.length], ['Japan, first attempt', 'Mick', 5]);
  assert.match(trip.stops[2].texts[0].text, /a cat and a man with a broom/);
});

test('Links that were sent once keep working', () => {
  // Written down when the format was finished. If this fails, the format has changed and needs a new version number.
  const back = decodeTrip(OLD_LINK);
  assert.deepEqual(
    [back.name, back.stops.map((s) => s.place).join(), back.stops[1].texts[0].text],
    ['Probe', 'Porto,Sagres', 'Weiter geht es nicht.'],
  );
});
test('Damaged or foreign links are refused', () => {
  const { link } = encodeTrip(japan);
  assert.equal(decodeTrip('#irgendwas'), null);
  for (const bad of ['#t=', '#t=AAAA', link.slice(0, 60), link.replace('#t=A', '#t=B'), '#T:abc', '#t=%%%'])
    assert.throws(() => decodeTrip(bad), undefined, bad);
});
test('The compressor returns what it was given', () => {
  let seed = 5;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const bytes = Uint8Array.from({ length: 1 + Math.floor(next() * 400) }, () => next() * (i % 2 ? 256 : 90));
    assert.deepEqual(unsqueeze(squeeze(bytes)), bytes);
  }
});
test('Every size of stamp can be read by a scanner', () => {
  const scan = (grid, scale = 4) => {
    const n = (grid.length + 8) * scale;
    const pixels = new Uint8ClampedArray(n * n * 4).fill(255);
    grid.forEach((row, y) =>
      row.forEach((on, x) => {
        if (!on) return;
        for (let a = 0; a < scale; a++)
          for (let b = 0; b < scale; b++)
            pixels.fill(
              0,
              (((y + 4) * scale + a) * n + (x + 4) * scale + b) * 4,
              (((y + 4) * scale + a) * n + (x + 4) * scale + b) * 4 + 3,
            );
      }),
    );
    return (jsqr.default || jsqr)(pixels, n, n)?.data;
  };
  const address = 'https://mickkohler.github.io/spur/#T:';
  const signs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*-./:';
  for (const length of [0, 11, 90, 222, 460, 700, 1100]) {
    const dense = Array.from({ length }, (_, i) => signs[(i * i + 7 * i) % 41]).join('');
    assert.equal(scan(qrCode(address, dense)), address + dense, `${length} signs`);
  }
  const { mark, code } = encodeTrip(japan);
  const stamp = qrCode('https://mickkohler.github.io/spur/' + mark, code);
  assert.ok(stamp.length <= 73, `${stamp.length} modules`);
  assert.equal(decodeTrip(scan(stamp).replace(/^.*(?=#)/, '')).name, japan.name);
  assert.equal(qrCode(address, 'A'.repeat(9000)), null);
});

/* ---------- Housekeeping ---------- */
test('Both languages have the same texts, and every text exists', () => {
  assert.deepEqual(Object.keys(dictionaries.de).sort(), Object.keys(dictionaries.en).sort());
  for (const key of Object.keys(dictionaries.de)) assert.equal(typeof dictionaries.de[key], typeof dictionaries.en[key], key);
  const code =
    readdirSync(new URL('src', root))
      .map((f) => file('src/' + f))
      .join('\n') + file('index.html');
  for (const [, key] of code.matchAll(/\bt\('(\w+)'/g)) if (!key.endsWith('_')) assert.ok(key in dictionaries.de, key);
  for (const [, key] of code.matchAll(/data-[tl]="(\w+)"/g)) assert.ok(key in dictionaries.de, key);
});

test('Every example photo names its author', () => {
  for (const m of sampleMoments('de')) for (const photo of m.photos) assert.ok(CREDIT[photo], photo);
  assert.deepEqual(
    sampleMoments('de').map((m) => m.id),
    sampleMoments('en').map((m) => m.id),
  );
});

test('The satellite view has a picture for every tile it asks for, and for the places people live in', () => {
  const tiles = JSON.parse(file('sat/tiles.json'));
  const files = readdirSync(new URL('sat', root)).filter((f) => /^[mf]\d+-\d+\.webp$/.test(f));
  assert.deepEqual(files.map((f) => f.replace('.webp', '')).sort(), [...tiles].sort());
  const has = new Set(tiles);
  const missing = readCities(file('cities.csv'))
    .slice(0, 2000)
    .filter(({ lat, lon }) => !has.has(`f${Math.floor((lon + 180) / 5) % 72}-${Math.floor((90 - lat) / 5)}`));
  assert.deepEqual(
    missing.map((c) => c.name),
    [],
  );
});

test('The offline version is stamped', () => assert.ok(stampIsCurrent, 'run: npm run stamp'));

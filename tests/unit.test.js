import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, kilometres, offsetFor, wrapLon, zoneOf } from '../src/geo.js';
import { altitude, contrast, inkOn, palette, sunAt } from '../src/light.js';
import { DEMO, parse, score } from '../src/chat.js';
import { matchMessages } from '../src/match.js';
import { fillPlaces, toMoments, toTrips } from '../src/cluster.js';
import { dictionaries } from '../src/i18n.js';
import { readFileSync, readdirSync } from 'node:fs';
import { CREDIT, sampleMoments } from '../src/sample.js';

const wall = (y, m, d, h, i) => [y, m, d, h, i].join('-');
const close = (a, b, eps) => assert.ok(Math.abs(a - b) < eps, `${a} statt ${b}`);

test('Entfernungen', () => {
  close(kilometres([13.405, 52.52], [2.3522, 48.8566]), 878, 5); // Berlin, Paris
  close(distance([0, 0], [180, 0]), Math.PI, 1e-9);
  assert.equal(wrapLon(190), -170);
  assert.equal(wrapLon(-540), -180);
});

test('Zeitzonen mit Sommerzeit', () => {
  assert.equal(offsetFor(zoneOf('FR'), '2025-05-01T10:00', 2), 2);
  assert.equal(offsetFor(zoneOf('FR'), '2025-01-01T10:00', 2), 1);
  assert.equal(offsetFor(zoneOf('IN'), '2025-01-01T10:00', 77), 5.5);
  assert.equal(offsetFor(zoneOf('AU', -33.9, 151.2), '2025-01-01T10:00', 151), 11);
  assert.equal(offsetFor(undefined, '2025-01-01T10:00', -75), -5);
});

test('Sonnenstand', () => {
  const june = sunAt(Date.UTC(2025, 5, 21, 12));
  close(june[1], 23.44, 0.05);
  close(june[0], 0, 1.5);
  close(sunAt(Date.UTC(2025, 2, 20, 9, 1))[1], 0, 0.1); // Tagundnachtgleiche
  // Mitternachtssonne im Raftsund, tiefe Nacht in Tokio
  assert.ok(altitude([14.98, 68.38], sunAt(Date.UTC(2025, 5, 23, 21, 52))) > 0);
  assert.ok(altitude([139.7, 35.69], sunAt(Date.UTC(2026, 3, 2, 14, 10))) < -30);
});

test('Schrift bleibt bei jedem Sonnenstand lesbar', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let alt = -40; alt <= 80; alt += 0.5) {
    const { sky } = palette(alt);
    const c = contrast(sky, rgb(inkOn(sky)));
    assert.ok(c >= 4.5, `Kontrast ${c.toFixed(2)} bei ${alt} Grad`);
  }
});

test('WhatsApp: deutsche, iOS-, US- und ISO-Zeilen', () => {
  assert.deepEqual(
    parse('12.04.26, 08:15 - Mia K: Hallo\nzweite Zeile\n12.04.26, 08:16 - Nachrichten sind verschlüsselt.', wall),
    [{ u: '2026-4-12-8-15', who: 'Mia K', text: 'Hallo\nzweite Zeile', file: null, at: null }],
  );
  const [ios] = parse('\u200e[12.04.26, 08:15:33] Mia: \u200e<Anhang: 00012-AUDIO.opus>', wall);
  assert.equal(ios.file, '00012-AUDIO.opus');
  const us = parse('4/28/26, 8:15\u202fPM - Mia: hi\n4/28/26, 12:05\u202fAM - Al: x', wall);
  assert.deepEqual(
    us.map((m) => m.u),
    ['2026-4-28-20-15', '2026-4-28-0-5'],
  );
  assert.equal(parse('[2026-04-12, 08:15:33] Mia: iso', wall)[0].u, '2026-4-12-8-15');
  assert.equal(parse('12.04.26, 08:15 - Mia: Preis: 5 Euro', wall)[0].text, 'Preis: 5 Euro');
  assert.equal(parse('12.04.26, 08:15 - Mia: <Medien ausgeschlossen>', wall)[0].text, '');
  assert.deepEqual(
    parse('28.04.26, 08:15 - Mia: Standort: https://maps.google.com/?q=35.01,135.77', wall)[0].at,
    [35.01, 135.77],
  );
  assert.deepEqual(parse('kein Chat', wall), []);
});

test('Auswahl: Erlebnisse vor Alltag', () => {
  for (const good of [
    'Bin um FÜNF aufgestanden. Hier ist noch kein Mensch',
    'We just missed the last ferry and slept on the beach!!',
  ])
    assert.ok(score(good) > 1.6, good);
  for (const bad of [
    'ok danke',
    'überweist du mir noch die Miete?',
    'https://example.com/x',
    'ok thanks',
    'mach ich heute abend',
    'IBAN DE12 3456',
  ])
    assert.ok(score(bad) < 1.6, bad);
});

test('Nachrichten landen beim nächsten Moment, fremde nie', () => {
  const moment = (id, day) => ({ m: { id, place: 'X', o: 9, chat: [] }, u: Date.UTC(2026, 3, day, 3) });
  const say = (who, day, h, text) => ({ who, u: Date.UTC(2026, 3, day, h), text, file: null });
  const text = 'Ich habe heute zum ersten Mal Schnee am Meer gesehen';
  const groups = matchMessages([say('Ich', 2, 5, text), say('Jonas', 2, 5, text + ' auch'), say('Ich', 20, 5, text)], 'Ich', [
    moment('a', 2),
    moment('b', 6),
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].m.id, 'a');
  assert.deepEqual(
    groups[0].options.map((o) => [o.text, o.w, o.on]),
    [[text, '14:00', true]],
  );
  // Beim zweiten Einlesen kommt nichts doppelt.
  const again = { ...moment('a', 2) };
  again.m = { ...again.m, chat: [{ text }] };
  assert.equal(matchMessages([say('Ich', 2, 5, text)], 'Ich', [again]).length, 0);
});

test('Das Chat-Beispiel funktioniert in beiden Sprachen', () => {
  for (const lang of ['de', 'en']) {
    const { me, text } = DEMO[lang];
    const messages = parse(text, (y, m, d, h, i) => Date.UTC(y, m - 1, d, h - 2, i));
    const moments = sampleMoments(lang).filter((m) => m.id.startsWith('demo-j'));
    const groups = matchMessages(
      messages,
      me,
      moments.map((m) => ({ m, u: Date.parse(m.t + ':00Z') - m.o * 3600e3 })),
    );
    const chosen = groups.flatMap((g) => g.options.filter((o) => o.on).map((o) => o.text));
    assert.ok(chosen.length >= 5, lang + ': ' + chosen.length);
    assert.ok(!chosen.some((x) => /23 Euro|23 euros|https/.test(x)));
  }
});

test('Fotos werden zu Momenten und Reisen', () => {
  const p = (t, lat = null, lon = null) => ({ t, lat, lon });
  const placed = fillPlaces([
    p('2025-05-01T11:30', 48.86, 2.34),
    p('2025-05-01T10:00', 48.86, 2.29),
    p('2025-05-01T13:00'),
    p('2025-08-04T18:20', -33.86, 151.2),
    p('2025-06-15T12:00'),
    p(null),
  ]);
  assert.equal(placed.length, 4); // eines ohne Zeit, eines zu weit weg von jedem Ort
  const moments = toMoments(placed);
  assert.deepEqual(
    moments.map((g) => g.length),
    [3, 1],
  );
  assert.equal(toTrips(moments).length, 2);
  assert.equal(toMoments([p('2025-05-01T10:00', 48, 2), p('2025-05-01T15:00', 48, 2)]).length, 2);
});

test('Beide Sprachen haben dieselben Texte', () => {
  assert.deepEqual(Object.keys(dictionaries.de).sort(), Object.keys(dictionaries.en).sort());
  for (const key of Object.keys(dictionaries.de)) assert.equal(typeof dictionaries.de[key], typeof dictionaries.en[key], key);
});

test('Jedes Beispielfoto nennt seinen Urheber', () => {
  for (const m of sampleMoments('de')) for (const photo of m.photos) assert.ok(CREDIT[photo], photo);
  assert.deepEqual(
    sampleMoments('de').map((m) => m.id),
    sampleMoments('en').map((m) => m.id),
  );
});

test('Der Offline-Speicher kennt jedes Modul', () => {
  const root = new URL('..', import.meta.url);
  const worker = readFileSync(new URL('sw.js', root), 'utf8');
  for (const file of readdirSync(new URL('src', root))) assert.ok(worker.includes(`'src/${file}'`), file);
});

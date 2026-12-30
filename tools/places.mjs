// Which places is Spur sure about in a list of sentences? Prints them one by one, to be checked by a person.
//
//   node tools/places.mjs sentences.txt      (one sentence per line)
//
// The German number in the README comes from the sentences people wrote for Common Voice (public domain):
//   https://github.com/common-voice/common-voice, server/data/de/sentence-collector.txt
import { readFileSync } from 'node:fs';
import { readCities } from '../src/places.js';
import { indexPlaces, mentionsIn, whichOne } from '../src/mentions.js';

if (!process.argv[2]) {
  console.log('Usage: node tools/places.mjs sentences.txt');
  process.exit(1);
}
const index = indexPlaces(readCities(readFileSync(new URL('../cities.csv', import.meta.url), 'utf8')));
const sentences = readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean);
let sure = 0;
for (const text of sentences) {
  const [m] = mentionsIn(text, index);
  if (!m || m.weak) continue;
  const place = whichOne(m.options, [], [8.4, 49], m.ground);
  console.log(`${place.de || place.name} (${place.country}) | ${text}`);
  sure++;
}
console.log(`${sentences.length} sentences, sure about a place in ${sure} of them`);

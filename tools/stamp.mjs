// Writes the list of files for offline use into sw.js, and a version made from their contents.
// So a visitor always gets all files of one version, never a mix. `--check` only compares, for the tests.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const files = (folder, pattern) =>
  readdirSync(new URL(folder, root))
    .filter((f) => pattern.test(f))
    .sort()
    .map((f) => `${folder}/${f}`);

const shell = [
  'index.html',
  'app.css',
  'manifest.webmanifest',
  'icon.svg',
  ...files('src', /\.js$/),
  ...files('lib', /\.js$/),
  ...files('fonts', /\.woff2$/),
  'world-lo.json',
  'world.json',
  'lights.json',
  'cities.csv',
  'earth/thumb.jpg',
];
const hash = createHash('sha256');
for (const path of shell) hash.update(path).update(read(path));
const version = hash.digest('hex').slice(0, 10);

const old = read('sw.js').toString();
const next = old.replace(
  /\/\* stamp \*\/[\s\S]*?\/\* end \*\//,
  `/* stamp */\nconst VERSION = '${version}';\nconst SHELL = [\n${shell.map((f) => `  '${f}',\n`).join('')}];\n/* end */`,
);
export const current = next === old;
if (process.argv[1]?.endsWith('stamp.mjs')) {
  if (process.argv.includes('--check')) {
    console.log(current ? 'sw.js is up to date' : 'sw.js is out of date, run: npm run stamp');
    process.exitCode = current ? 0 : 1;
  } else {
    writeFileSync(new URL('sw.js', root), next);
    console.log(version, shell.length, 'files');
  }
}

// The first seconds on the page: what Spur does, shown with the sample chat instead of explained.
import { small, still } from './dom.js';
import { S, demoMoments, setFlag } from './state.js';
import { mapReady } from './globe.js';
import { runRiver, running, skip } from './river.js';
import { parse } from './chat.js';
import { SAMPLE, sampleClock } from './samplechat.js';
import { lang, t } from './i18n.js';

// Which lines of the sample chat run by, and the three that stay: at night, at dawn, in the morning.
const LINES = [0, 1, 3, 5, 7, 10, 11, 12, 14, 15, 16, 17, 18, 24, 25, 26, 30, 31, 33, 34, 35];
const KEPT = { 11: 'demo-j1', 24: 'demo-j3', 33: 'demo-j5' };

const wait = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

/** Plays the opening unless somebody prefers to have it still. Resolves when the page behind it may appear. */
export const playOpening = async () => {
  if (still || running()) return;
  const body = document.body.classList;
  body.add('opening');
  // It begins at night, so the first words are light before the first picture is drawn.
  document.documentElement.style.setProperty('--ink', '#ffffff');
  const demo = demoMoments();
  const moments = Object.values(KEPT).map((id) => demo.find((m) => m.id === id));
  const messages = parse(SAMPLE[lang].text, sampleClock);
  const rows = LINES.map((i) => {
    const { who, text } = messages[i];
    return { text, who: who === SAMPLE[lang].me ? '' : who, stop: moments.findIndex((m) => m.id === KEPT[i]) };
  });
  await wait(Promise.all([mapReady, document.fonts?.load('600 30px "Spur Display"')]), 3000);
  await runRiver({
    rows,
    moments,
    k: small() ? 3.1 : 3.6,
    seconds: 4.4,
    lead: 1.8,
    focus: small() ? 0.62 : 0.45,
    leave: t('skip'),
  });
  S.seen = true;
  setFlag('spur-seen', true);
  body.remove('opening');
};
export { skip as skipOpening };

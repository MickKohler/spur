// Messages run by, the good ones find their place on the globe. Used by the opening and whenever a chat is read.
import { small, still } from './dom.js';
import { point, utc } from './state.js';
import { curveThrough, layout, onScreen, onTick, positionAt, redraw, scene, setFollow } from './globe.js';
import { dissolve, hurry } from './fx.js';
import { photosReady } from './paint.js';
import { colourAt } from './light.js';
import { photoSrc } from './storage.js';

const EVENTS = ['pointerdown', 'keydown', 'wheel'];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let stop = null;
export const running = () => !!stop;
/** Ends it at once. */
export const skip = () => stop?.();

/**
 * rows: [{ text, who, stop }], where `stop` is the index of the moment a kept message belongs to, otherwise -1.
 * moments: the stops, `seconds`: time from the first kept message to the last, `lead`: time before the first one lets go,
 * `focus`: height on the page at which that happens, `leave`: text of the button that skips it.
 */
export const runRiver = async ({ rows, moments, k, seconds, lead = 2, rest = 600, focus = 0.45, leave = '' }) => {
  if (still || stop || !moments.length) return;
  let over = false;
  let finish;
  const finished = new Promise((resolve) => (finish = resolve));
  stop = () => {
    if (over) return;
    over = true;
    hurry();
    finish();
  };
  photosReady(moments.filter((m) => m.photos[0]).map((m) => photoSrc(m.photos[0]))); // so that they are there when the words arrive
  const trip = { name: 'river', ms: moments, curve: curveThrough(moments), k };
  let p = 0;
  let goal = 0;
  const place = () => {
    const at = positionAt(trip, p, utc);
    // Neighbours stay in one picture, a far jump goes over the whole globe.
    scene.at = { ...at, k: Math.min(k, Math.max(at.k, 1)) };
    scene.clock = at.time;
  };
  scene.trip = trip;
  layout();
  scene.shown = 0;
  scene.index = -1;
  place();
  setFollow(
    () => ({ lon: scene.at.ll[0] - (small() ? 0 : 9 / k), lat: scene.at.ll[1] - (small() ? 18 : 4) / k, k: scene.at.k }),
    0,
  );
  redraw();

  const river = document.createElement('div');
  river.className = 'river';
  river.ariaHidden = 'true';
  river.append(document.createElement('div'));
  const lines = rows.map(({ text, who, stop: index }) => {
    const row = document.createElement('p');
    if (who) {
      const name = document.createElement('small');
      name.textContent = who;
      row.append(name);
    }
    const words = document.createElement('span');
    words.textContent = text;
    row.append(words);
    if (index >= 0) row.className = 'keep';
    river.firstChild.append(row);
    return { row, words, index };
  });
  document.body.append(river);
  const button = document.createElement('button');
  button.className = 't leave';
  button.textContent = leave;
  if (leave) document.body.append(button);
  const kept = lines.filter((l) => l.index >= 0);
  const middle = (l) => l.row.offsetTop + l.row.offsetHeight / 2;
  const line = innerHeight * focus - river.getBoundingClientRect().top;
  const speed = Math.max(90, (middle(kept.at(-1)) - middle(kept[0])) / seconds);
  let y = line - middle(kept[0]) + speed * lead;
  const landed = [];
  const hop = Math.min(1.25, seconds / Math.max(1, kept.length - 1)); // seconds from stop to stop
  const end = onTick((now, step) => {
    y -= speed * step;
    river.firstChild.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
    if (p !== goal) {
      p = Math.min(goal, p + (step / hop) * Math.max(1, goal - p));
      place();
    }
    for (const l of kept) {
      if (l.gone || y + middle(l) > line) continue;
      l.gone = true;
      goal = l.index;
      const ms = Math.min(1250, hop * 1000);
      landed.push(
        dissolve(l.words, () => onScreen(point(moments[l.index])), { ms, colour: colourAt(moments[l.index].colour ?? 0) }).then(
          () => {
            if (over) return;
            scene.shown = Math.max(scene.shown, l.index + 1);
            scene.index = l.index;
            redraw();
          },
        ),
      );
      if (l === kept.at(-1))
        Promise.all(landed)
          .then(() => pause(rest))
          .then(stop);
    }
  });
  for (const type of EVENTS) addEventListener(type, stop, { passive: true });
  await finished;
  end();
  for (const type of EVENTS) removeEventListener(type, stop);
  button.remove();
  river.classList.add('out');
  setTimeout(() => river.remove(), 700);
  stop = null;
  scene.trip = scene.at = null;
  scene.shown = Infinity;
  layout();
};

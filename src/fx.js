// Words turn into light: a text dissolves into sparks that fly to a place on the globe.
import { small, still } from './dom.js';

let canvas = null;
let cx = null;
let scale = 1;
let sparks = [];
let rings = [];
let running = false;
let last = 0;

const open = () => {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'fx';
    canvas.ariaHidden = 'true';
    cx = canvas.getContext('2d');
  }
  document.body.append(canvas);
  scale = Math.min(small() ? 2 : 1.5, devicePixelRatio || 1);
  canvas.width = innerWidth * scale;
  canvas.height = innerHeight * scale;
};

/** Points along the letters of an element, as they are laid out on the page. */
const pointsOf = (element, most) => {
  const box = element.getBoundingClientRect();
  const paper = document.createElement('canvas');
  paper.width = Math.ceil(box.width);
  paper.height = Math.ceil(box.height);
  if (!paper.width || !paper.height) return [];
  const g = paper.getContext('2d', { willReadFrequently: true });
  const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode;
    const style = getComputedStyle(node.parentElement);
    g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    g.textBaseline = 'middle';
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const r = range.getBoundingClientRect();
      g.fillText(word[0], r.left - box.left, r.top - box.top + r.height / 2);
    }
  }
  const { data } = g.getImageData(0, 0, paper.width, paper.height);
  const points = [];
  for (let y = 0; y < paper.height; y += 2)
    for (let x = (y / 2) % 2; x < paper.width; x += 2)
      if (data[(y * paper.width + x) * 4 + 3] > 110) points.push([box.left + x, box.top + y]);
  // An even sample keeps the shape of the letters.
  const every = Math.max(1, points.length / most);
  return Array.from({ length: Math.min(most, points.length) }, (_, i) => points[Math.floor(i * every)]);
};

const flow = (f) => (f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2);
const tick = (now) => {
  const step = Math.min(0.05, (now - last) / 1000);
  last = now;
  cx.setTransform(scale, 0, 0, scale, 0, 0);
  // Old light fades instead of vanishing, which leaves a short trail.
  cx.globalCompositeOperation = 'destination-out';
  cx.fillStyle = `rgba(0,0,0,${1 - Math.exp(-step * 17)})`;
  cx.fillRect(0, 0, innerWidth, innerHeight);
  cx.globalCompositeOperation = 'lighter';
  const goals = new Map();
  sparks = sparks.filter((s) => {
    const f = (now - s.begin) / s.ms;
    if (f >= 1) {
      s.landed();
      return false;
    }
    if (!goals.has(s.goal)) goals.set(s.goal, s.goal());
    const to = goals.get(s.goal);
    if (!to) return true;
    const e = f <= 0 ? 0 : flow(f);
    const out = 1 - e;
    // a wide arc, bundled at the end
    const x = out * out * s.x + 2 * out * e * (s.x * 0.55 + to[0] * 0.45 + s.bend[0]) + e * e * to[0];
    const y = out * out * s.y + 2 * out * e * (s.y * 0.55 + to[1] * 0.45 + s.bend[1]) + e * e * to[1];
    const size = f <= 0 ? 1.5 : 1.5 + Math.sin(Math.PI * f) * 1.3;
    cx.fillStyle = f <= 0 ? s.ink : s.color;
    cx.fillRect(x - size / 2, y - size / 2, size, size);
    return true;
  });
  cx.globalCompositeOperation = 'source-over';
  rings = rings.filter((r) => {
    const f = (now - r.begin) / 900;
    if (f >= 1) return false;
    if (f < 0) return true;
    const to = r.goal();
    if (!to) return true;
    cx.beginPath();
    cx.arc(to[0], to[1], 8 + 62 * (1 - (1 - f) ** 3), 0, 7);
    cx.lineWidth = 3 * (1 - f);
    cx.strokeStyle = `rgba(255,255,255,${0.85 * (1 - f)})`;
    cx.stroke();
    return true;
  });
  if (sparks.length || rings.length) return requestAnimationFrame(tick);
  running = false;
  canvas.remove();
};
const run = () => {
  if (running) return;
  running = true;
  open();
  last = performance.now();
  requestAnimationFrame(tick);
};

const WARM = ['#ffd9a0', '#ffb37a', '#ff7f7f', '#ff5f8f', '#fff3d6'];
/**
 * Dissolves `element` and lets it fly to `goal()`, a function that returns [x, y] on the page, or null while the place is hidden.
 * Resolves when most of it has arrived.
 */
export const dissolve = (element, goal, { ms = 1250, most = small() ? 700 : 1300 } = {}) =>
  new Promise((resolve) => {
    if (still || document.hidden) {
      element.style.opacity = 0;
      return resolve();
    }
    const points = pointsOf(element, most);
    if (!points.length) return resolve();
    run();
    const ink = getComputedStyle(element).color;
    const left = Math.min(...points.map((p) => p[0]));
    const width = Math.max(1, Math.max(...points.map((p) => p[0])) - left);
    const begin = performance.now();
    let arrived = 0;
    let done = false;
    const landed = () => {
      if (++arrived < points.length * 0.55 || done) return;
      done = true;
      rings.push({ goal, begin: performance.now() });
      resolve();
    };
    for (const [x, y] of points) {
      const swirl = Math.random() * Math.PI * 2;
      const reach = 40 + Math.random() * 90;
      sparks.push({
        x,
        y,
        goal,
        ink,
        landed,
        // The text comes undone in reading direction.
        begin: begin + ((x - left) / width) * 260 + Math.random() * 180,
        ms: ms * (0.75 + Math.random() * 0.5),
        bend: [Math.cos(swirl) * reach, Math.sin(swirl) * reach - 60],
        color: WARM[(Math.random() * WARM.length) | 0],
      });
    }
    element.style.opacity = 0;
  });
/** Everything lands at once, for when somebody does not want to wait. */
export const hurry = () => {
  const rest = sparks;
  sparks = [];
  rest.forEach((s) => s.landed());
};

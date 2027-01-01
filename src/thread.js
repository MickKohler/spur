// The thread that runs down the page from stop to stop, the same one as on the map: dotted where the trip still goes,
// and a bright cord where it has been. It swings to the side the way led, west or east.
import { threadPath, wrapLon } from './geo.js';
import { small } from './dom.js';
import { threadFor } from './light.js';

const NS = 'http://www.w3.org/2000/svg';
const make = (name, attributes = {}) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
  return e;
};
let svg = null;
let done = [];
let nodes = [];
let lengths = [0]; // how long the thread is at each stop
/** Lays the thread along the cards. `more`: a button after the last stop, where the trip can go on. */
export const layThread = (page, cards, { ms, colour }, more, choose) => {
  svg?.remove();
  svg = null;
  if (!cards.length) return;
  const x = small() ? 11 : 13;
  const middle = (e) => {
    let y = e.offsetHeight / 2;
    for (let p = e; p && p !== page; p = p.offsetParent) y += p.offsetTop;
    return y;
  };
  const first = (h) => middle(h) - h.offsetHeight / 2 + parseFloat(getComputedStyle(h).lineHeight) / 2;
  // Beside the name of the place: a heading, or a field while the trip is edited.
  const heights = cards.map((c) => (c.querySelector('h2') ? first(c.querySelector('h2')) : middle(c.querySelector('input'))));
  if (more) heights.push(middle(more));
  const swing = heights.slice(1).map((y, i) => {
    const east = ms[i + 1]?.lat != null && ms[i].lat != null ? wrapLon(ms[i + 1].lon - ms[i].lon) : 0;
    const side = Math.abs(east) < 0.01 ? (i % 2 ? 1 : -1) : Math.sign(east);
    return side * Math.min(small() ? 6 : 8, (y - heights[i]) * 0.05);
  });
  svg = make('svg', { class: 'thread', 'aria-hidden': 'true', width: x * 2, height: heights.at(-1) + 20 });
  svg.style.left = `${cards[0].offsetLeft}px`;
  svg.style.setProperty('--thread', threadFor(colour));
  const legs = threadPath(x, heights, swing);
  const walked = legs.slice(0, cards.length - 1);
  lengths = [0];
  for (const d of walked) lengths.push(lengths.at(-1) + make('path', { d }).getTotalLength());
  if (legs.length) svg.append(make('path', { class: 'ahead', d: legs.join('') }));
  // Without the jumps in between, so that it can be drawn in one go.
  const whole = walked.map((d, i) => (i ? d.replace(/^M[^C]+/, '') : d)).join('');
  done = whole ? ['cord', 'core'].map((name) => make('path', { class: name, d: whole })) : [];
  svg.append(...done);
  nodes = cards.map((_, i) => {
    const node = make('circle', { cx: x, cy: heights[i], r: 6.5 });
    node.addEventListener('click', () => choose(i));
    return node;
  });
  svg.append(...nodes);
  page.append(svg);
};
/** p = 2.4: the thread has been drawn 40 % of the way from the third to the fourth stop. `here`: the stop in focus. */
export const pullThread = (p, here = Math.round(p)) => {
  if (!svg) return;
  const i = Math.max(0, Math.min(lengths.length - 1, Math.floor(p)));
  const length = lengths[i] + ((lengths[i + 1] ?? lengths[i]) - lengths[i]) * Math.max(0, p - i);
  for (const line of done) {
    line.style.strokeDasharray = `${length.toFixed(1)} 99999`;
    line.style.visibility = length > 0.5 ? '' : 'hidden';
  }
  nodes.forEach((n, k) => {
    n.classList.toggle('been', k <= p + 0.02);
    n.classList.toggle('here', k === here);
  });
};

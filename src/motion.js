// Movement between views: a photo flies from where it was to where it will be.
import { still } from './dom.js';

let from = null;
/** Remembers where a photo is right now. `morphTo` picks it up in the next view. */
export const morphFrom = (image, radius) => {
  if (still || !image) return;
  from = { rect: image.getBoundingClientRect(), src: image.currentSrc || image.src, radius };
};
export const morphTo = (image, radius) => {
  const start = from;
  from = null;
  if (!start || !image) return;
  const end = image.getBoundingClientRect();
  if (!end.width) return;
  const ghost = new Image();
  ghost.src = start.src;
  ghost.className = 'ghost';
  const box = (r, corner) => ({
    left: r.left + 'px',
    top: r.top + 'px',
    width: r.width + 'px',
    height: r.height + 'px',
    borderRadius: corner + 'px',
  });
  Object.assign(ghost.style, box(end, radius));
  document.body.append(ghost);
  image.style.opacity = 0;
  const done = () => {
    image.style.opacity = '';
    ghost.remove();
  };
  ghost
    .animate([box(start.rect, start.radius), box(end, radius)], { duration: 620, easing: 'cubic-bezier(.22,1,.3,1)' })
    .finished.then(done, done);
};

// Small helpers for the interface.
import { t } from './i18n.js';

export const $ = (id) => document.getElementById(id);
export const $$ = (selector) => [...document.querySelectorAll(selector)];
/** One column instead of two. The same condition stands in app.css. A phone on its side has room for two. */
export const small = () => innerWidth <= 560 || (innerWidth <= 760 && innerHeight > 500);
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Everything from users or files goes through here before it becomes HTML. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';');

let timer;
let local = false;
/** Message at the bottom. `hold` keeps it up, `action` = { label, run } shows a button, `here`: only makes sense in this view. */
export const toast = (text, { hold = false, action = null, ms = 4500, here = false } = {}) => {
  local = here;
  const box = $('toast');
  box.querySelector('span').textContent = text;
  const button = box.querySelector('button');
  button.hidden = !action;
  button.textContent = action?.label || '';
  button.onclick = () => {
    hideToast();
    action?.run();
  };
  // An open dialog covers everything else, so the message has to join it on the top layer.
  // Browsers without popovers do not even know the selector.
  if (box.showPopover) {
    if (box.matches(':popover-open')) box.hidePopover();
    if (document.querySelector('dialog[open]')) box.showPopover();
  }
  box.classList.add('on');
  clearTimeout(timer);
  if (!hold) timer = setTimeout(hideToast, ms);
};
export const hideToast = () => {
  clearTimeout(timer);
  $('toast').classList.remove('on');
};

/** Somebody goes on to another view. */
export const leaveToast = () => local && hideToast();

export const panel = (html) => {
  const p = $('panel');
  p.innerHTML = html;
  p.scrollTop = 0;
  return p;
};
/** After a page change the new heading gets the focus, so that screen readers announce it. */
export const focusTitle = () => {
  const h = $('panel').querySelector('h1');
  if (!h) return;
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
};

let picked;
export const pickFiles = (id, then) => {
  picked = then;
  $(id).value = '';
  $(id).click();
};
for (const id of ['files', 'chatfile', 'backupfile'])
  $(id).onchange = (e) => e.target.files.length && picked([...e.target.files]);

const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
/** All photos of a place, one after the other: swipe, arrow keys, buttons, or a click on the photo for the next one. */
export const gallery = (photos, title = '') => {
  const box = $('zoom');
  const back = document.activeElement;
  const many = photos.length > 1;
  const slides = photos.map(
    (src, i) =>
      `<div><img alt="${esc(title)}${many ? ` ${i + 1}` : ''}" src="${esc(src)}" ${i > 1 ? 'loading="lazy"' : ''}></div>`,
  );
  const turn = (id, label, d) => `<button class="turn" id="${id}" aria-label="${t(label)}">${ARROW(d)}</button>`;
  box.innerHTML = `<div class="row" tabindex="-1" autofocus>${slides.join('')}</div><div class="acts">${
    many
      ? `${turn('z-back', 'photoBack', 'M14.5 5.5 8 12l6.5 6.5')}<output></output>${turn('z-on', 'photoOn', 'M9.5 5.5 16 12l-6.5 6.5')}`
      : ''
  }<button class="t" data-close>${t('postcardClose')}</button></div>`;
  box.showModal();
  const row = box.firstElementChild;
  let at = 0;
  let goal = null; // where a button or key is taking it right now
  const show = (i) => {
    at = i;
    if (!many) return;
    box.querySelector('output').textContent = `${i + 1} / ${photos.length}`;
    // Not `disabled`: that would take the focus away, and the arrow keys with it.
    $('z-back').ariaDisabled = i === 0;
    $('z-on').ariaDisabled = i === photos.length - 1;
  };
  const go = (i) => {
    const next = (goal = Math.max(0, Math.min(photos.length - 1, i)));
    row.scrollTo({ left: next * row.clientWidth, behavior: still ? 'auto' : 'smooth' });
    show(next);
  };
  // A swipe has come to rest: say which photo it is now.
  // Older iPhones have no event for that, so a short silence has to do.
  let rest;
  row.onscroll = () => {
    clearTimeout(rest);
    rest = setTimeout(() => {
      const now = Math.round(row.scrollLeft / row.clientWidth);
      // On a slow device the way there can falter. That is not yet the end of it.
      if (!row.clientWidth || (goal !== null && now !== goal)) return;
      goal = null;
      show(now);
    }, 120);
  };
  for (const type of ['touchstart', 'wheel', 'pointerdown']) row.addEventListener(type, () => (goal = null), { passive: true });
  box.onclick = (e) => {
    if (e.target.closest('#z-back')) go(at - 1);
    else if (e.target.closest('#z-on')) go(at + 1);
    else if (e.target.tagName === 'IMG' && at < photos.length - 1) go(at + 1);
    else if (!e.target.closest('.acts') || 'close' in e.target.dataset) box.close();
  };
  const keys = (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    go(at + by);
  };
  document.addEventListener('keydown', keys);
  box.onclose = () => {
    box.innerHTML = '';
    document.removeEventListener('keydown', keys);
    back?.focus?.();
  };
  show(0);
};

/** A small sheet in the middle of the screen. */
export const sheet = (html) => {
  const box = $('add');
  box.innerHTML = html;
  box.showModal();
  // No short form here: a handler that returns false would cancel the click, and with it every form.
  box.onclick = (e) => {
    if (e.target === box) box.close();
  };
  return box;
};

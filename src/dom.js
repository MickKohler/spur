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

/** Full-screen view for photos and postcards. */
export const lightbox = (src, buttons = '') => {
  const box = $('zoom');
  const back = document.activeElement;
  box.innerHTML = `<img alt="" src="${esc(src)}"><div class="acts">${buttons}<button class="t" data-close>${t('postcardClose')}</button></div>`;
  box.showModal();
  box.onclick = (e) => {
    if (e.target === box || e.target.tagName === 'IMG' || 'close' in e.target.dataset) box.close();
  };
  box.onclose = () => {
    box.innerHTML = '';
    back?.focus?.();
  };
  return box;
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

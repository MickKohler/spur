// Kleine Helfer für die Oberfläche.
import { t } from './i18n.js';

export const $ = (id) => document.getElementById(id);
export const $$ = (selector) => [...document.querySelectorAll(selector)];
export const small = () => innerWidth <= 760;
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Alles, was von Nutzern oder aus Dateien kommt, läuft hier durch, bevor es HTML wird. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt() + ';');

let timer;
/** Meldung am unteren Rand. `hold` bleibt stehen, `action` = { label, run } zeigt einen Knopf. */
export const toast = (text, { hold = false, action = null, ms = 4500 } = {}) => {
  const box = $('toast');
  box.querySelector('span').textContent = text;
  const button = box.querySelector('button');
  button.hidden = !action;
  button.textContent = action?.label || '';
  button.onclick = () => {
    hideToast();
    action?.run();
  };
  box.classList.add('on');
  clearTimeout(timer);
  if (!hold) timer = setTimeout(hideToast, ms);
};
export const hideToast = () => {
  clearTimeout(timer);
  $('toast').classList.remove('on');
};

export const panel = (html) => {
  const p = $('panel');
  p.innerHTML = html;
  p.scrollTop = 0;
  return p;
};
/** Nach einem Seitenwechsel steht der Fokus auf der neuen Überschrift, damit Screenreader sie vorlesen. */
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

/** Großansicht für Fotos und Postkarten. */
export const lightbox = (src, buttons = '') => {
  const box = $('zoom');
  const back = document.activeElement;
  box.innerHTML = `<img alt="" src="${esc(src)}"><div class="acts">${buttons}<button class="t" data-close>${t('postcardClose')}</button></div>`;
  box.showModal();
  box.onclick = (e) => (e.target === box || e.target.tagName === 'IMG' || 'close' in e.target.dataset) && box.close();
  box.onclose = () => {
    box.innerHTML = '';
    back?.focus?.();
  };
  return box;
};

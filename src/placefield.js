// A text field that finds places while you type.
import { esc } from './dom.js';
import { countryName, label, search } from './places.js';
import { t } from './i18n.js';

let count = 0;
export const placeField = (value = '', placeholder = 'where') => {
  const id = `place-${++count}`;
  return `<span class="where"><input value="${esc(value)}" placeholder="${t(placeholder)}" aria-label="${t('place')}" role="combobox" aria-expanded="false" aria-controls="${id}" aria-autocomplete="list" autocomplete="off"><ul id="${id}" role="listbox" aria-label="${t('place')}" hidden></ul></span>`;
};

/** onType(text) runs with every letter, onPick({ name, lat, lon, country }) when a place is chosen. */
export const bindPlaceField = (box, { onPick, onType = () => {} }) => {
  const input = box.querySelector('input');
  const list = box.querySelector('ul');
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', false);
  };
  input.oninput = async () => {
    const query = input.value;
    onType(query);
    const hits = await search(query);
    if (input.value !== query) return;
    list.innerHTML = hits
      .map(
        (c, i) =>
          `<li role="presentation"><button type="button" role="option" data-c="${i}">${esc(label(c))} <small>${esc(countryName(c.country))}</small></button></li>`,
      )
      .join('');
    list.hidden = !hits.length;
    input.setAttribute('aria-expanded', !list.hidden);
    list.querySelectorAll('button').forEach((b) => {
      b.onclick = () => {
        const { lat, lon, country } = hits[b.dataset.c];
        const name = label(hits[b.dataset.c]);
        input.value = name;
        close();
        input.focus();
        onPick({ name, lat, lon, country });
      };
    });
  };
  const buttons = () => [...list.querySelectorAll('button')];
  input.onkeydown = (e) => {
    if (list.hidden) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      buttons()[0].click();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      buttons()[0].focus();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  list.onkeydown = (e) => {
    const all = buttons();
    const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') (e.preventDefault(), all[Math.min(all.length - 1, i + 1)].focus());
    if (e.key === 'ArrowUp') (e.preventDefault(), (all[i - 1] || input).focus());
    if (e.key === 'Escape') (e.stopPropagation(), close(), input.focus());
  };
  input.onblur = () => setTimeout(() => !list.contains(document.activeElement) && close(), 200);
  return input;
};

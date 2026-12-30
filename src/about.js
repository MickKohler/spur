// Why Spur is the way it is.
import { $, focusTitle, panel } from './dom.js';
import { S } from './state.js';
import { layout, scene } from './globe.js';
import { t } from './i18n.js';

export const showAbout = () => {
  S.view = 'about';
  document.body.className = 'about';
  $('dial').hidden = true;
  $('plus').hidden = true;
  scene.trip = scene.at = null;
  panel(`<h1>${t('about')}</h1>`);
  layout();
  focusTitle();
};

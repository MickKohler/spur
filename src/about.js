// Behind Spur: the bet, the filter to try out, what was measured, what it costs and what is still open.
import { $, $$, esc, focusTitle, panel, small, toast } from './dom.js';
import { S, canWrite, point } from './state.js';
import { layout, scene, setFollow, setTap } from './globe.js';
import { skyAbove } from './light.js';
import { SUGGEST, SUGGEST_AWAY, judge } from './story.js';
import { indexPlaces, mentionsIn, whichOne } from './mentions.js';
import { allCities, label } from './places.js';
import { STEPS, steps } from './steps.js';
import { about } from './abouttext.js';
import { lang, t } from './i18n.js';
import { go } from './router.js';

const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
let index = null;

const verdict = (text, words) => {
  const { s, why, against, secret } = judge(text);
  if (secret) return `<p><b>${words.never}</b></p>`;
  const good = s >= SUGGEST_AWAY;
  const reasons = good || (s > 0 && why.length) ? why.map((w) => t('why_' + w)) : [];
  const doubts = (against.length ? against : ['none']).map((a) => words['against_' + a]);
  const answer = s >= SUGGEST ? words.yes : good ? words.yes : s > 0.4 ? words.maybe : words.no;
  const because = good ? reasons : s > 0.4 ? [...reasons, ...(against.length ? doubts : [])] : doubts;
  return `<p><b>${answer}</b> ${esc(upper(because.slice(0, 4).join(', ')))}${because.length ? '.' : ''}</p>`;
};

const clockTime = (ms) => {
  const min = Math.round(ms / 6e4);
  if (min < 1) return `${Math.max(1, Math.round(ms / 1000))} s`;
  return min < 60 ? `${min} min` : min < 2880 ? `${Math.round(min / 60)} h` : t('days', Math.round(min / 1440));
};
const visit = (words) => {
  const done = steps();
  return STEPS.map((name) => [
    words.steps[name],
    done[name] ? words.after(clockTime(done[name] - done.start)) : words.notYet,
    !!done[name],
  ]);
};

export const showAbout = () => {
  const words = about[lang];
  S.view = 'about';
  document.body.className = 'about';
  $('dial').hidden = true;
  $('plus').hidden = !canWrite();
  Object.assign(scene, { trip: null, at: null, pin: null, trips: [], clock: Date.now(), sky: skyAbove(), shown: Infinity });
  setTap(() => {});
  panel(`<article class="essay"><h1>${words.title}</h1>${words.lead.map((p) => `<p class="big">${p}</p>`).join('')}
    <section class="try"><h2>${words.tryTitle}</h2><p>${words.tryWhy}</p>
      <textarea id="b-text" maxlength="400" aria-label="${words.tryLabel}">${esc(words.tryStart)}</textarea>
      <div id="b-answer" aria-live="polite"></div>
      <div class="ways">${words.tryMore.map((x, i) => `<button class="t" data-try="${i}">${esc(x)}</button>`).join('')}</div></section>
    <section><h2>${words.numbersTitle}</h2><dl class="figures">${words.numbers.map(([n, x]) => `<div><dt>${n}</dt><dd>${x}</dd></div>`).join('')}</dl><p class="note">${words.numbersNote}</p></section>
    <section><h2>${words.choicesTitle}</h2>${words.choices.map(([h, x]) => `<h3>${h}</h3><p>${x}</p>`).join('')}</section>
    <section><h2>${words.beforeTitle}</h2><div class="before">${words.before.map(([src, x]) => `<figure><img src="${src}" alt="" loading="lazy" width="960" height="600"><figcaption>${x}</figcaption></figure>`).join('')}</div></section>
    <section><h2>${words.openTitle}</h2>${words.open.map(([h, x]) => `<h3>${h}</h3><p>${x}</p>`).join('')}<p>${words.openNote}</p></section>
    <section><h2>${words.stepsTitle}</h2><p>${words.stepsWhy}</p><ul class="steps">${visit(words)
      .map(([name, when, done]) => `<li class="${done ? 'done' : ''}"><span>${name}</span><span>${when}</span></li>`)
      .join('')}</ul><button class="t" id="b-copy">${words.copy}</button></section>
    <div class="ways end"><button class="go" id="b-go">${words.go}</button></div><p class="note">${words.end}</p></article>`);
  layout();
  const whole = () => setFollow(() => ({ lon: 8, lat: 26, k: 1 }), 1500);
  whole();
  focusTitle();

  // The filter answers while you write, and the globe shows the place it understood.
  let latest = 0;
  const answer = async () => {
    const mine = ++latest;
    const text = $('b-text').value;
    const box = $('b-answer');
    box.innerHTML = verdict(text, words);
    index ??= indexPlaces(await allCities());
    if (mine !== latest || S.view !== 'about') return;
    const [m] = mentionsIn(text, index);
    const place = m && whichOne(m.options, [], null, m.ground);
    box.innerHTML = `${verdict(text, words)}<p>${place ? esc(words.here(label(place))) : words.nowhere}</p>`;
    scene.pin = place ? point(place) : null;
    if (place) setFollow(() => ({ lon: place.lon, lat: place.lat - (small() ? 0 : 2), k: place.area === 2 ? 2.2 : 3.2 }), 1500);
    else whole();
  };
  let typing;
  $('b-text').oninput = () => {
    clearTimeout(typing);
    typing = setTimeout(answer, 220);
  };
  $$('[data-try]').forEach((b) => {
    b.onclick = () => {
      $('b-text').value = words.tryMore[b.dataset.try];
      answer();
    };
  });
  answer();
  $('b-go').onclick = () => go.read();
  $('b-copy').onclick = async () => {
    const lines = visit(words).map(([name, when]) => `${name}: ${when}`);
    try {
      await navigator.clipboard.writeText(['Spur', ...lines].join('\n'));
      toast(words.copied);
    } catch {
      toast(lines.join('\n'), { ms: 9000 });
    }
  };
};

// WhatsApp import: open the file, pick yourself, check the suggestions, insert.
import { $, $$, esc, focusTitle, panel, pickFiles, toast } from './dom.js';
import { S, demoMoments, demoOn, ownMoments, utc } from './state.js';
import { HOUR, kilometres } from './geo.js';
import { cam, flyTo, layout, scene, setFollow, setTap } from './globe.js';
import { DEMO, parse, unzip } from './chat.js';
import { matchMessages } from './match.js';
import { hush, voiceFromFile } from './audio.js';
import { nameNear, utcOffset } from './places.js';
import { save, tripNameTaken } from './storage.js';
import { date, lang, locale, t } from './i18n.js';
import { go } from './router.js';

const form = (html) => {
  hush();
  S.view = 'write';
  document.body.className = 'write';
  $('dial').hidden = true;
  $('plus').hidden = true;
  setFollow(null);
  setTap(() => {});
  scene.trip = scene.at = null;
  panel(`<form id="form">${html}</form>`);
  $('form').onsubmit = (e) => e.preventDefault();
  focusTitle();
  layout();
  if (cam.k > 4) flyTo({ k: 1.2 });
};

export const chatIntro = () => {
  const ready = ownMoments().length > 0;
  form(`<h1>${t('chatTitle')}</h1><p class="lede">${t('chatLede')}</p>
    <ol class="how">${t('chatHow')
      .map((x) => `<li>${x}</li>`)
      .join('')}</ol>
    <p class="lede">${t('chatPrivacy')}</p>
    ${ready ? '' : `<p class="lede"><b>${t('photosFirst')}</b> ${t('photosFirstWhy')}</p>`}
    <div class="acts gap"><button type="button" class="t" id="${ready ? 'c-demo' : 'c-file'}">${t(ready ? 'chatDemo' : 'chatOpen')}</button></div>
    <div class="foot"><button type="button" class="go" id="${ready ? 'c-file' : 'c-demo'}">${t(ready ? 'chatOpen' : 'chatDemo')}</button><button type="button" class="t" id="c-no">${t('back')}</button></div>`);
  $('c-no').onclick = () => go.home();
  $('c-file').onclick = () => pickFiles('chatfile', ([f]) => readChat(f));
  $('c-demo').onclick = () => {
    const demo = DEMO[lang];
    const messages = parse(demo.text, (y, m, d, h, i) => Date.UTC(y, m - 1, d, h - 2, i));
    const last = demoMoments().at(-1).trip;
    review({ messages, me: demo.me, to: demo.to, files: [], moments: demoMoments().filter((m) => m.trip === last), demo: true });
  };
};

export const readChat = async (file) => {
  toast(t('chatReading'), { hold: true });
  let text;
  let files = [];
  try {
    if (/\.zip$/i.test(file.name) || /zip/.test(file.type)) {
      files = await unzip(file);
      const entry = files.find((f) => /_chat\.txt$/i.test(f.name)) || files.find((f) => /\.txt$/i.test(f.name));
      text = new TextDecoder().decode(await entry.bytes());
    } else text = await file.text();
  } catch {
    return toast(t('chatBad'));
  }
  const messages = parse(text);
  if (!messages.length) return toast(t('chatNone'));
  $('toast').classList.remove('on');
  const count = new Map();
  for (const m of messages) count.set(m.who, (count.get(m.who) || 0) + 1);
  const people = [...count]
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name)
    .slice(0, 40);
  const title = /(?:mit|with|-) (.+?)(?: \(\d+\))?\.(?:txt|zip)$/i.exec(file.name)?.[1];
  form(`<h1>${t('whoAreYou')}</h1><p class="lede">${t('whoLede', messages.length.toLocaleString(locale()))}</p>
    <div class="who">${people.map((p, i) => `<button type="button" data-w="${i}">${esc(p)}</button>`).join('')}</div>
    <div class="acts"><button type="button" class="t" id="c-no">${t('cancel')}</button></div>`);
  $('c-no').onclick = () => go.home();
  $$('[data-w]').forEach(
    (b) =>
      (b.onclick = async () => {
        const me = people[b.dataset.w];
        const to = people.length === 2 ? people.find((p) => p !== me) : title || t('theGroup');
        const moments = [...ownMoments(), ...(await fromLocations(messages, me))];
        review({ messages, me, to, files, moments });
      }),
  );
};

/** Locations you shared in the chat become new moments, unless there already is one. */
const fromLocations = async (messages, me) => {
  const known = ownMoments().map((m) => ({ u: utc(m), ll: [m.lon, m.lat], trip: m.trip }));
  const fresh = [];
  for (const x of messages) {
    if (x.who !== me || !x.at) continue;
    const ll = [x.at[1], x.at[0]];
    if ([...known, ...fresh].some((k) => Math.abs(k.u - x.u) < 6 * HOUR && kilometres(k.ll, ll) < 20)) continue;
    fresh.push({ u: x.u, ll });
  }
  const moments = [];
  let trip = null;
  let last = -Infinity;
  for (const { u, ll } of fresh.sort((a, b) => a.u - b.u)) {
    const guess = new Date(u).toISOString().slice(0, 16);
    const o = await utcOffset(ll[1], ll[0], guess);
    const place = (await nameNear(ll[1], ll[0])) || t('underway');
    const near = known.filter((k) => Math.abs(k.u - u) < 240 * HOUR).sort((a, b) => Math.abs(a.u - u) - Math.abs(b.u - u))[0];
    if (near) trip = near.trip;
    else if (u - last > 240 * HOUR) {
      trip = place;
      if (tripNameTaken(trip)) trip += ', ' + date(guess, { month: 'long', year: 'numeric' });
    }
    last = u;
    moments.push({
      fresh: true,
      trip,
      place,
      lat: ll[1],
      lon: ll[0],
      o,
      t: new Date(u + o * HOUR).toISOString().slice(0, 16),
      text: '',
      msg: null,
      chat: [],
      photos: [],
      voice: null,
      shared: false,
    });
  }
  return moments;
};

const review = (job, shift = 0) => {
  const { messages, me, moments, demo } = job;
  const groups = matchMessages(
    messages,
    me,
    moments.map((m) => ({ m, u: utc(m) })),
    shift,
  );
  if (!groups.length && !shift) {
    toast(t('chatNoMatch'));
    return go.home();
  }
  const chosen = () => groups.reduce((n, g) => n + g.options.filter((o) => o.on).length, 0);
  form(`<h1>${t('youWrote')}</h1><p class="lede">${t('youWroteLede')}</p>
    ${groups
      .map(
        (g, i) =>
          `<fieldset class="pick2"><legend>${esc(g.m.place)}, ${esc(date(g.m.t, { day: 'numeric', month: 'long' }))}</legend>${g.options
            .map(
              (o, j) =>
                `<button type="button" data-q="${i},${j}" aria-pressed="${o.on}"><i></i><time>${o.w}</time><span>${o.spot ? t('sharedSpot') : o.text ? esc(o.text) : t('voiceNote')}</span></button>`,
            )
            .join('')}</fieldset>`,
      )
      .join('')}
    ${demo ? '' : `<p class="line slim">${t('shiftA')} <input id="c-shift" type="number" min="-14" max="14" step="1" value="${shift}" aria-label="${t('shiftLabel')}"> ${t('shiftB')}</p>`}
    <div class="foot"><button class="go" id="c-ok"></button><button type="button" class="t" id="c-no">${t('cancel')}</button></div>`);
  const update = () => {
    $('c-ok').textContent = t('insert', chosen());
    $('c-ok').disabled = !chosen();
  };
  update();
  $('c-no').onclick = () => go.home();
  if ($('c-shift')) $('c-shift').onchange = (e) => review(job, Math.max(-14, Math.min(14, Math.round(+e.target.value || 0))));
  $$('[data-q]').forEach((b) => {
    b.onclick = () => {
      const [i, j] = b.dataset.q.split(',').map(Number);
      const option = groups[i].options[j];
      option.on = !option.on;
      b.setAttribute('aria-pressed', option.on);
      // A moment holds one voice note.
      if (option.on && !option.text && !option.spot)
        groups[i].options.forEach((o, k) => {
          if (o === option || o.text || o.spot || !o.on) return;
          o.on = false;
          document.querySelector(`[data-q="${i},${k}"]`).setAttribute('aria-pressed', false);
        });
      update();
    };
  });
  $('form').onsubmit = async (e) => {
    e.preventDefault();
    $('c-ok').disabled = true;
    $('c-ok').textContent = t('inserting');
    await insert(job, groups);
  };
};

const insert = async ({ to, files }, groups) => {
  let done = 0;
  let bad = 0;
  let first = null;
  for (const g of groups) {
    const picked = g.options.filter((o) => o.on);
    if (!picked.length) continue;
    const { fresh, ...m } = g.m;
    const next = { ...m, chat: [...(m.chat || []), ...picked.filter((o) => o.text).map((o) => ({ w: o.w, to, text: o.text }))] };
    const voice = picked.find((o) => !o.text && !o.spot);
    if (voice)
      try {
        next.voice = await voiceFromFile(await files.find((f) => f.name === voice.file).bytes());
      } catch {
        bad++;
      }
    done += picked.length;
    if (m.demo) {
      Object.assign(g.m, { chat: next.chat });
      first ??= g.m;
      continue;
    }
    const saved = await save(next, fresh ? null : g.m);
    if (!saved) return go.home();
    first ??= saved;
  }
  if (first.demo && !demoOn()) S.showDemo = true;
  const all = first.demo ? demoMoments() : ownMoments();
  const ms = all.filter((m) => m.trip === first.trip).sort((a, b) => utc(a) - utc(b));
  go.trip(
    first.trip,
    Math.max(
      0,
      ms.findIndex((m) => m.id === first.id),
    ),
  );
  toast([t('inserted', done - bad), bad && t('voiceBadN', bad)].filter(Boolean).join(' '), { ms: 6000 });
};

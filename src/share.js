// Sending a trip: a link that holds all of it, and a postcard with that link as its stamp. And opening one that arrives.
import { $, esc, toast } from './dom.js';
import { S } from './state.js';
import { curveThrough } from './globe.js';
import { decodeTrip, encodeTrip } from './link.js';
import { qrCode } from './qr.js';
import { drawBack, drawFront, toJpeg, toPdf } from './postcard.js';
import { canSave, saveFile } from './files.js';
import { openTrip } from './trip.js';
import { step } from './steps.js';
import { t } from './i18n.js';

const NAME = 'spur-name';
// Inside claude.ai the page has no address of its own, so links lead to the public one.
const HOME = 'https://mickkohler.github.io/spur/';
const address = () =>
  S.solo && /^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : HOME;
const remembered = () => {
  try {
    return localStorage.getItem(NAME) || '';
  } catch {
    return '';
  }
};

const texts = (m) => {
  const w = m.t.slice(11, 16);
  return [
    m.text && { w, text: m.text },
    m.msg && { w, text: m.msg.text },
    ...(m.chat || []).map((c) => ({ w: c.w, text: c.text })),
  ].filter(Boolean);
};
/** Names of the people you wrote to stay with you. */
export const forLink = (trip, from) => ({
  name: trip.name,
  from,
  stops: trip.ms.map((m) => ({ place: m.place, lat: m.lat, lon: m.lon, t: m.t, o: m.o, texts: texts(m) })),
});

/** Shows a trip that came with the address. Resolves to false if there is none. */
export const openLink = async (hash) => {
  if (!/^#[tT][=:]/.test(hash)) return false;
  try {
    const trip = decodeTrip(hash);
    S.sent = {
      name: trip.name || t('underway'),
      from: trip.from,
      ms: trip.stops.map((s, i) => ({
        id: 'sent-' + i,
        sent: true,
        trip: trip.name || t('underway'),
        place: s.place,
        lat: s.lat,
        lon: s.lon,
        t: s.t,
        o: s.o,
        text: '',
        msg: null,
        chat: s.texts.map((x) => ({ ...x, to: '' })),
        photos: [],
        voice: null,
        shared: true,
      })),
    };
  } catch {
    S.sent = null;
    toast(t('linkBad'), { ms: 7000 });
    return false;
  }
  openTrip(S.sent.name);
  return true;
};

export const showSend = (trip, start = 0) => {
  const box = $('send');
  const back = document.activeElement;
  let index = start;
  let from = S.sent ? S.sent.from : remembered();
  let link = '';
  let sides = [];
  let turn = 0;
  const ms = trip.ms;
  trip = { ...trip, curve: trip.curve || curveThrough(ms) };
  box.innerHTML = `<div class="stagecard"><button class="flip" aria-label="${t('turnCard')}"><span class="card3d"><span class="side front"></span><span class="side rear"></span></span></button>
      ${ms.length > 1 ? `<div class="pickside"><button class="round" data-by="-1" aria-label="${t('before')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg></button><output></output><button class="round" data-by="1" aria-label="${t('after')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg></button></div>` : ''}</div>
    <div class="sendbox"><h2>${t('sendTitle')}</h2><p id="s-why"></p>
      <input id="s-from" maxlength="40" placeholder="${t('sender')}" aria-label="${t('sender')}" value="${esc(from)}" autocomplete="given-name">
      <div class="ways"><button class="go" id="s-link">${t(navigator.share && matchMedia('(pointer:coarse)').matches ? 'shareLink' : 'copyLink')}</button>${canSave() ? `<button class="soft" id="s-card">${t('saveCard')}</button>` : ''}</div>
      <p class="note">${t('sendPhotos')}</p></div><button class="round" id="s-close" aria-label="${t('postcardClose')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11m0-11-11 11"/></svg></button>`;
  const encode = () => {
    const e = encodeTrip(forLink(trip, from.trim()));
    link = address() + e.link;
    $('s-link').dataset.link = link;
    const grid = qrCode(address() + e.mark, e.code);
    $('s-why').textContent = grid ? t('sendWhy', new Set(ms.map((m) => m.place)).size) : t('sendTooLong');
    return grid;
  };
  let grid = encode();
  let drawing = 0;
  const draw = async (front) => {
    const mine = ++drawing;
    try {
      const next = [
        front ? await drawFront(trip, index) : sides[0],
        await drawBack(trip, index, { grid, address: address().replace(/^https?:\/\/|\/$/g, '') }),
      ];
      if (mine !== drawing || !box.open) return;
      sides = next;
      box.querySelector('.front').replaceChildren(sides[0]);
      box.querySelector('.rear').replaceChildren(sides[1]);
      const place = box.querySelector('output');
      if (place) place.textContent = ms[index].place;
    } catch (e) {
      console.error(e);
      if (box.open) toast(t('cardBad'));
    }
  };
  const flip = (to) => {
    turn = to;
    box.querySelector('.card3d').style.transform = `rotateY(${turn * 180}deg)`;
  };
  box.showModal();
  draw(true).then(() => box.open && setTimeout(() => turn === 0 && flip(1), 1100));
  box.querySelector('.flip').onclick = () => flip(turn + 1);
  box.querySelectorAll('[data-by]').forEach((b) => {
    b.onclick = () => {
      index = (index + +b.dataset.by + ms.length) % ms.length;
      draw(true);
    };
  });
  let typing;
  $('s-from').oninput = (e) => {
    from = e.target.value;
    try {
      localStorage.setItem(NAME, from);
    } catch {}
    clearTimeout(typing);
    typing = setTimeout(() => {
      grid = encode();
      draw(false);
    }, 250);
  };
  $('s-link').onclick = async () => {
    encode();
    step('send');
    if (navigator.share && matchMedia('(pointer:coarse)').matches)
      try {
        return await navigator.share({ title: trip.name, url: link });
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    try {
      await navigator.clipboard.writeText(link);
      toast(t('copied'));
    } catch {
      prompt(t('copyLink'), link);
    }
  };
  if ($('s-card'))
    $('s-card').onclick = async () => {
      if (sides.length < 2) return;
      step('send');
      const name = `spur-${trip.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}`;
      try {
        const files = await Promise.all(sides.map(toJpeg));
        const pictures = files.map((f, i) => new File([f], `${name}-${i + 1}.jpg`, { type: 'image/jpeg' }));
        if (S.solo && matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: pictures }))
          return await navigator.share({ files: pictures });
        await saveFile(await toPdf(files), `${name}.pdf`);
      } catch (e) {
        if (e.name !== 'AbortError') toast(t('cardBad'));
      }
    };
  $('s-close').onclick = () => box.close();
  box.onclick = (e) => {
    if (e.target === box) box.close();
  };
  box.onclose = () => {
    box.innerHTML = '';
    back?.focus?.();
  };
};

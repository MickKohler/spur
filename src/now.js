// A reason to come back: the place where it is as late right now as it was in one of your moments.
import { date, t } from './i18n.js';

const minutes = (time) => +time.slice(11, 13) * 60 + +time.slice(14, 16);
/** What the clock shows in a time zone right now, as "2026-04-02T23:10". */
export const wallClock = (zone, now) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};
const words = (m) => m.text || m.msg?.text || m.chat?.[0]?.text || '';

/** Picks the moment for the home page: first an anniversary, then the same time of day. Pure, `now` can be set. */
export const pickMoment = (trips, now = Date.now()) => {
  const all = trips.flatMap((trip) => trip.ms.map((m, index) => ({ m, index, trip: trip.name })).filter((x) => words(x.m)));
  const today = new Date(now - new Date(now).getTimezoneOffset() * 6e4).toISOString();
  const years = (m) => +today.slice(0, 4) - +m.t.slice(0, 4);
  const anniversary = all.find(({ m }) => m.t.slice(5, 10) === today.slice(5, 10) && years(m) > 0);
  if (anniversary) return { ...anniversary, years: years(anniversary.m) };
  let best = null;
  for (const x of all) {
    if (!x.m.z) continue;
    let clock;
    try {
      clock = wallClock(x.m.z, now);
    } catch {
      continue;
    }
    const d = Math.abs(minutes(clock) - minutes(x.m.t));
    const gap = Math.min(d, 1440 - d);
    if (gap <= 60 && (!best || gap < best.gap)) best = { ...x, clock: clock.slice(11), gap };
  }
  return best;
};

/** The same as words for the page, or null. */
export const remember = (trips) => {
  const hit = pickMoment(trips);
  if (!hit) return null;
  const { m, trip, index, years, clock } = hit;
  const day = date(m.t, { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    trip,
    index,
    text: words(m),
    title: years ? t('yearsAgo', years, m.place) : t('nowThere', m.place, clock),
    line: years ? t('yearsAgoLine') : t('nowThereLine', day),
  };
};

// Turns a chat into trips: where you were, what you told from there, and why Spur thinks so.
// Pure functions, see tests/. Only your own messages are ever looked at.
import { HOUR, kilometres, offsetFor, zoneOf } from './geo.js';
import { mentionsIn, whichOne } from './mentions.js';
import { SUGGEST, SUGGEST_AWAY, habit, judge } from './story.js';

const DAY = 24 * HOUR;
const REACH = 18 * HOUR; // a message this close to a moment you already keep belongs to it
const APART = 10 * DAY; // longer without a trace means a new trip
const PER_STAY = 4;
const PER_TRIP = 18;
const BACK_HOME =
  /(?:wieder|endlich|zurück|gut) (?:zu ?hause|daheim|in der heimat)|zu ?hause angekommen|back home|home again|home sweet home/i;

export const isImage = (name) => /\.(jpe?g|png|webp|heic)$/i.test(name || '') && !/sticker|^stk/i.test(name);
export const isVoice = (name) => /\.(opus|m4a|ogg|mp3)$/i.test(name || '');
const at = (p) => [p.lon, p.lat];
const same = (a, b) => kilometres(at(a), at(b)) < 15;

/** Hours from UTC at a place, at a moment in UTC. */
export const offsetAt = (place, u) => {
  const guess = new Date(u + Math.round(place.lon / 15) * HOUR).toISOString();
  return offsetFor(zoneOf(place.country, place.lat, place.lon), guess, place.lon);
};

/** Every sign of where you were: places in messages, shared locations, and moments you already keep. */
const collect = (mine, index, known, extra, nameOf, few, usual) => {
  const clues = known.map(({ m, u }) => {
    const { lat, lon, place: name } = m;
    return {
      u,
      weight: 5,
      kind: 'here',
      place: { name, lat, lon, country: nameOf(lat, lon)?.country, rank: 0, area: 0 },
      known: m,
    };
  });
  // "I was in Lisbon from the 3rd to the 9th", said by hand.
  for (const { place, from, to } of extra)
    for (const [day, hour] of [
      [from, 6],
      [to, 20],
    ]) {
      const p = { ...place, rank: 0, area: 0 };
      const noon = Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
      clues.push({ u: noon - offsetAt(p, noon) * HOUR, weight: 5, kind: 'here', place: p, said: true });
    }
  mine.forEach((x) => {
    if (x.at) {
      const [lat, lon] = x.at;
      const city = nameOf(lat, lon);
      if (city) clues.push({ u: x.u, weight: 4, kind: 'here', place: { ...city, lat, lon, rank: 0, area: 0 }, x });
    }
    // Among a handful of messages, a place in the middle of a story is where the story happened.
    const told = few && judge(x.text, { usual }).s >= SUGGEST_AWAY ? 0.4 : 0;
    for (const m of mentionsIn(x.text, index, few).slice(0, 2)) clues.push({ ...m, weight: m.weight + told, u: x.u, x });
  });
  return clues.sort((a, b) => a.u - b.u);
};

/** Decides which of several places with one name is meant, and drops what does not fit. */
const settle = (clues, origin) => {
  const strong = clues.filter((c) => !c.weak);
  for (const c of strong) c.place ??= whichOne(c.options, [], origin);
  for (const c of clues) {
    if (!c.options) continue;
    const near = strong.filter((o) => o !== c && o.key !== c.key && Math.abs(o.u - c.u) < 12 * DAY && o.place.area < 2);
    const choice = whichOne(
      c.options,
      near.map((o) => at(o.place)),
      origin,
      c.ground,
    );
    c.fits = !c.weak || near.some((o) => kilometres(at(o.place), at(choice)) < 600);
    c.next = choice;
  }
  for (const c of clues) if (c.next) c.place = c.next;
  const fits = clues.filter((c) => c.fits !== false);
  // "Landed in Japan" says little about where, once "in Kyoto" is known. But it proves that somebody really was there.
  const coarse = new Set();
  for (const area of [2, 1])
    for (const c of fits.filter((c) => c.place.area === area)) {
      const finer = fits.filter(
        (o) =>
          o.place.area < area &&
          Math.abs(o.u - c.u) < (area === 2 ? 10 : 5) * DAY &&
          (area === 2
            ? o.place.country === c.place.country
            : o.kind === 'here' && kilometres(at(o.place), at(c.place)) < (c.place.reach ?? 130)),
      );
      if (!finer.length) continue;
      coarse.add(c);
      finer.reduce((a, b) => (Math.abs(b.u - c.u) < Math.abs(a.u - c.u) ? b : a)).weight += c.weight;
    }
  return fits.filter((c, i) => {
    // A plan adds nothing once you got there.
    if (coarse.has(c)) return false;
    const after = (hours) => fits.slice(i + 1).filter((o) => o.u - c.u < hours * HOUR && o.kind === 'here');
    if (c.kind === 'heading') {
      const there = after(48).find((o) => same(o.place, c.place));
      if (there) there.weight += c.weight; // on the way, then there: that fits together
      return !there;
    }
    if (c.kind === 'soon') {
      const travelling = fits.some((o) => o !== c && o.kind !== 'soon' && c.u - o.u > -6 * HOUR && c.u - o.u < 6 * DAY);
      return travelling && !after(36).length;
    }
    return true;
  });
};

const toStays = (clues) => {
  const stays = [];
  const arrival = { here: 0, heading: 2.5 * HOUR, soon: 14 * HOUR };
  for (const c of clues.map((c) => ({ ...c, u: c.u + arrival[c.kind] })).sort((a, b) => a.u - b.u)) {
    const last = stays.at(-1);
    if (last && same(last.place, c.place) && c.u - last.until < APART) {
      last.weight += c.weight;
      last.days.add(Math.floor(c.u / DAY));
      last.until = c.u;
    } else stays.push({ place: c.place, u: c.u, until: c.u, weight: c.weight, clue: c, days: new Set([Math.floor(c.u / DAY)]) });
  }
  // A village called "Schlangen" is not a stop, only because somebody waited "in Schlangen" while travelling.
  return stays.filter((s) => !s.clue.weak || s.weight >= 1.2);
};

/** A place that comes up in at least three different months is home, not a trip. */
const findHome = (clues) => {
  const seen = [];
  for (const c of clues) {
    if (c.place.area || c.known || c.said) continue;
    let entry = seen.find((s) => same(s.place, c.place));
    if (!entry) seen.push((entry = { place: c.place, months: new Set(), n: 0 }));
    entry.months.add(new Date(c.u).toISOString().slice(0, 7));
    entry.n++;
  }
  return seen.filter((s) => s.months.size >= 3 && s.n >= 4).sort((a, b) => b.months.size - a.months.size || b.n - a.n)[0]?.place;
};

/** People tell a story in several short messages. Sent within three minutes, they are one. */
const toUnits = (messages, me, usual) => {
  const units = [];
  let run = [];
  const close = () => {
    const parts = run;
    run = [];
    if (!parts.length) return;
    const singles = parts.map((x) => ({ u: x.u, text: x.text, ...judge(x.text, { usual, photo: x.photo }) }));
    const told = singles.filter((s) => s.text && !s.secret && s.s > -1.5);
    if (told.length > 1) {
      const text = told.map((s) => s.text).join('\n');
      const all = { u: told[0].u, text, ...judge(text, { usual, photo: parts.some((x) => x.photo) }) };
      if (text.length < 420 && all.s > Math.max(...told.map((s) => s.s)) + 0.3) {
        units.push(all, ...singles.filter((s) => !told.includes(s)));
        return;
      }
    }
    units.push(...singles);
  };
  for (const x of messages) {
    const mine = x.who === me;
    if (run.length && (!mine || x.u - run.at(-1).u > 3 * 6e4 || run.length === 4)) close();
    if (mine && x.text) run.push(x);
  }
  close();
  return units;
};

/** Joins stays into trips: a long break or a word about being home again begins a new one. */
const toTrips = (stays, breaks) => {
  const trips = [];
  for (const s of stays) {
    const last = trips.at(-1);
    const before = last?.at(-1);
    if (before && s.u - before.until < APART && !breaks.some((b) => b > before.until && b < s.u)) last.push(s);
    else trips.push([s]);
  }
  return trips;
};

/** Is there enough proof that somebody really was there? `few`: of a handful of messages less is asked. */
const isProven = (trip, few) => {
  const good = trip.filter((s) => s.weight >= 1.2);
  return (few && good.length) || good.length > 1 || trip.some((s) => s.weight >= 2.8 || (s.days.size > 1 && s.weight >= 2.4));
};

/** The best of the hints that prove nothing. */
const bestGuess = (trips) => {
  const weightOf = (t) => t.reduce((n, s) => n + s.weight, 0);
  const hints = trips.map((t) => t.filter((s) => s.weight >= 0.5)).filter((t) => t.length);
  return hints.length ? hints.reduce((a, b) => (weightOf(b) > weightOf(a) ? b : a)) : null;
};

/**
 * messages: result of chat.parse, me: your name in the chat, index: result of indexPlaces,
 * known: moments you already keep as [{ m, u }], extra: stays named by hand as [{ place, from, to }], nameOf(lat, lon): nearest city, origin: [lon, lat] you probably travel from.
 */
export const assemble = ({ messages, me, index, known = [], extra = [], nameOf = () => null, origin = null }) => {
  const all = messages;
  const mine = all.filter((x) => x.who === me);
  const usual = habit(mine.map((x) => x.text).filter(Boolean));
  // Somebody handed over a handful of messages, most likely because of the trip in them.
  const few = mine.length < 150 && mine.length > 0 && mine.at(-1).u - mine[0].u < 60 * DAY;
  const hints = collect(mine, index, known, extra, nameOf, few, usual);
  // A name that merely comes up only counts if this chat has nothing better.
  const better = hints.some((c) => !c.bare && !c.known);
  const clues = settle(better ? hints.filter((c) => !c.bare) : hints, origin);
  const home = findHome(clues);
  const away = clues.filter((c) => c.known || c.said || !home || kilometres(at(c.place), at(home)) > 40);
  const breaks = [
    ...mine.filter((x) => BACK_HOME.test(x.text) && !x.text.includes('?') && x.text.length < 160).map((x) => x.u),
    ...clues.filter((c) => !away.includes(c) && c.kind === 'here').map((c) => c.u),
  ].sort((a, b) => a - b);

  const units = toUnits(all, me, usual);
  const media = mine.filter((x) => isImage(x.file) || isVoice(x.file));
  let free = -Infinity; // end of the trip before
  const toTrip = (stays, guess) => {
    // Whatever you wrote before you got there was written somewhere else.
    const { clue } = stays[0];
    const begin = Math.max(free, (clue.x?.u ?? (clue.said ? clue.u : clue.u - REACH)) - HOUR);
    const last = stays.at(-1).until;
    const back = breaks.find((b) => b > last && b < last + 21 * DAY);
    const said = clues.some((c) => c.said && c.u === last);
    let end = said ? last + 6 * HOUR : (back ?? last + 2 * DAY);
    // Without a word about going home, the trip lasts as long as there is something to tell.
    if (!back && !said)
      for (const x of units) if (x.u > last && x.u < end && x.s >= SUGGEST) end = Math.max(end, x.u + 1.5 * DAY);
    end = Math.min(end, last + 21 * DAY);
    free = end;

    const groups = new Map();
    const kept = known.filter((k) => k.u > begin - REACH && k.u < end + REACH);
    const groupFor = (u) => {
      const close = kept
        .map((k) => ({ ...k, gap: Math.abs(k.u - u) }))
        .filter((k) => k.gap < REACH)
        .sort((a, b) => a.gap - b.gap)[0];
      let stay = stays[0];
      // An hour before you name a place, you are usually there already.
      for (const s of stays) if (s.u - HOUR <= u) stay = s;
      const { place } = stay;
      const o = offsetAt(place, u);
      const day = Math.floor((u + o * HOUR - 4 * HOUR) / DAY);
      const key = close ? 'm' + close.m.id : `${stays.indexOf(stay)}:${day}`;
      if (!groups.has(key)) groups.set(key, { stay, place, o, into: close?.m || null, options: [], photos: [], voices: [] });
      return groups.get(key);
    };
    const inside = (x) => x.u >= begin && x.u <= end;
    for (const x of units.filter(inside)) {
      if (x.secret) continue;
      const g = groupFor(x.u);
      const names = [g.place.de, g.place.en, g.place.name].filter(Boolean);
      const named = names.some((n) => x.text.toLowerCase().includes(n.toLowerCase()));
      const kept =
        g.into && (g.into.text === x.text || g.into.msg?.text === x.text || g.into.chat?.some((c) => c.text === x.text));
      if (!kept)
        g.options.push({ ...x, s: x.s + (named ? 1 : 0), why: named ? ['place', ...x.why.filter((w) => w !== 'place')] : x.why });
    }
    for (const x of media.filter(inside)) {
      const g = groupFor(x.u);
      (isImage(x.file) ? g.photos : g.voices).push({ file: x.file, u: x.u });
    }

    // A shared location is a stop of its own, even without a word.
    for (const stay of stays)
      if (stay.clue.x?.at && ![...groups.values()].some((g) => g.stay === stay)) groupFor(stay.u).stays = true;

    let moments = [...groups.values()].map((g) => {
      const options = g.options
        .filter((x) => x.s > -1.5 && x.text.length > 7)
        .sort((a, b) => b.s - a.s)
        .slice(0, 8);
      options.forEach((x, i) => (x.on = (i === 0 && x.s >= SUGGEST_AWAY) || (i === 1 && x.s >= SUGGEST + 0.4)));
      return { ...g, options, best: options[0]?.s ?? -9 };
    });
    // Every stay is shown at least once, even if only the message that gave it away is left.
    for (const stay of stays) {
      const here = moments.filter((g) => g.stay === stay);
      if (!here.length || here.some((g) => g.into || g.photos.length || g.voices.length || g.options[0]?.on)) continue;
      const g = here.reduce((a, b) => (b.best > a.best ? b : a));
      if (g.options[0]) g.options[0].on = true;
      g.stays = true;
    }
    const content = (g) => g.options.some((x) => x.on) || g.photos.length || g.voices.length;
    moments = moments.filter((g) => content(g) || g.stays);
    const weightOf = (g) => g.best + (g.photos.length ? 2 : 0) + (g.voices.length ? 1 : 0) + (g.into || g.stays ? 9 : 0);
    const allowed = new Set();
    for (const stay of stays)
      moments
        .filter((g) => g.stay === stay)
        .sort((a, b) => weightOf(b) - weightOf(a))
        .forEach((g, i) => (g.into || i < PER_STAY) && allowed.add(g));
    moments = moments.filter((g) => allowed.has(g));
    moments = new Set([...moments].sort((a, b) => weightOf(b) - weightOf(a)).slice(0, PER_TRIP));
    moments = [...moments].map((g) => {
      const first = g.options.find((x) => x.on)?.u ?? g.photos[0]?.u ?? g.voices[0]?.u ?? g.stay.u;
      const { place, o, into, options, photos, voices } = g;
      const hint = g.stay.clue.x?.text;
      const wall = (u) => new Date(u + o * HOUR).toISOString();
      return {
        place,
        o,
        into,
        photos: photos.slice(0, 12),
        voice: voices[0]?.file ?? null,
        u: into ? known.find((k) => k.m === into).u : first,
        t: into ? into.t : wall(first).slice(0, 16),
        options: options.map((x) => ({ ...x, w: wall(x.u).slice(11, 16) })).sort((a, b) => a.u - b.u),
        clue: hint && !judge(hint).secret ? hint : null,
        spot: !!g.stay.clue.x?.at,
      };
    });
    moments.sort((a, b) => a.u - b.u);
    const strength = stays.reduce((n, s) => n + Math.min(4, s.weight), 0);
    return {
      moments,
      sure: strength >= 3.5 || stays.length > 2,
      guess,
      joins: known.find((k) => k.u > begin - 3 * DAY && k.u < end + 3 * DAY)?.m.trip,
    };
  };

  const found = toTrips(toStays(away), breaks);
  let trips = found
    .filter((t) => isProven(t, few))
    .map((t) => toTrip(t, false))
    .filter((t) => t.moments.length);
  // Nothing certain in a handful of messages: then the best hint is offered as a guess.
  const guess = !trips.length && few && bestGuess(found.filter((t) => !isProven(t, few)));
  if (guess) {
    free = -Infinity;
    trips = [toTrip(guess, true)].filter((t) => t.moments.length);
  }
  return { trips, home: home || null, read: messages.length, mine: mine.length };
};

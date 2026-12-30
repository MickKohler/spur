// Finds the places a message talks about, and whether its author was there. Pure functions, see tests/.
import { kilometres } from './geo.js';
import { moreplaces } from './names.js';
import { normalize } from './places.js';

const any = (...words) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join('|')})(?![\\p{L}\\p{N}])`, 'iu');

const RANK = [600, 150, 60]; // places outside the city list, by kind: spot, region, country
const LONGEST = 5; // words in a name

/** name -> places with that name */
export const indexPlaces = (cities) => {
  const names = new Map();
  const words = new Set();
  const add = (key, p) => {
    if (key.length < 2) return;
    const list = names.get(key);
    if (!list) names.set(key, [p]);
    else if (list.length < 12 && !list.includes(p)) list.push(p);
  };
  for (const p of moreplaces) {
    const place = { ...p, rank: RANK[p.area], named: true };
    for (const n of new Set([p.de, p.en, ...p.also])) {
      add(normalize(n), place);
      if (p.word) words.add(normalize(n));
    }
  }
  for (const p of cities) {
    add(p.key, p);
    if (p.word) words.add(p.key);
    for (const key of p.keys || []) add(key, p);
  }
  return { names, words };
};

// Words in front of a place name.
const IN = new Set(['in', 'auf', 'bei', 'near', 'on', 'around', 'durch', 'through']);
const AT = new Set(['an', 'at']); // only with an article: "an der Ostsee", but nobody travels in "an Corona erkrankt"
const TO = new Set(['nach', 'to', 'richtung', 'towards', 'into']);
const FROM = new Set(['aus', 'von', 'ab', 'from', 'leaving']);
const LIKE = new Set(['wie', 'like', 'als', 'than']);
const ARTICLE = new Set(['der', 'die', 'den', 'dem', 'das', 'the']);
// Preposition and article in one word. Cities have no article: one is "in Essen" and "im Harz", never "im Essen".
const MERGED = new Map(
  Object.entries({ im: 'in', am: 'an', beim: 'bei', ins: 'nach', ans: 'nach', zum: 'nach', zur: 'nach', vom: 'von' }),
);
// Villages by name, but people mean something else, unless they have just arrived there.
const UNLIKELY = new Set(
  'corona,java,sari,rot,rosa,orange,blau,gelb,weiss,schwarz,grun,braun,sand,wolken,bann,matten,alle,bah,hart'.split(','),
);

const ARRIVED = any(
  'angekommen|gelandet|eingecheckt|angelegt|gestrandet',
  'landed|arrived|checked in|made it to|got to|reached|stranded',
);
const GREETING = any('gr(?:ü|ue)(?:ß|ss)e|gru(?:ß|ss)|hallo|servus|moin', 'greetings|hello|hi|hey|love');
const PRESENT = any(
  'bin|sitzen?|steh(?:e|en)?|lieg(?:e|en)?|jetzt|gerade|grade|grad|endlich|hier|heute|soeben|immer noch|wir (?:\\p{L}+ ){0,3}sind|sind (?:\\p{L}+ ){0,2}wir|sind (?:gut|wieder|noch|schon|heil|also|nun|eben|da|mittlerweile|inzwischen)',
  "i(?:'|’)?m|we(?:'|’)?re|now|just|finally|here|today|tonight|still|sitting|standing",
);
const MOVING = any(
  "fahr\\p{L}*|flieg\\p{L}*|flug|zug|bus|fähre|unterwegs|weiter|los|geht(?:(?:'|’)?s| es)|nachtzug|im auto",
  '(?:on|my|our) way|heading|driving|flying|flight|train|bus|ferry|off to|moving on|next stop',
);
// Nobody takes a train from Lisbon to Lagos in Nigeria.
const GROUND = any('zug|nachtzug|bus|fähre|auto|mietwagen|rad|fahrrad|roller', 'train|bus|ferry|car|drive|driving|bike|scooter');
const TOMORROW = any('morgen(?: früh| mittag| abend)?', 'tomorrow|tmr');
const PLANNED = any(
  'nächste[nrsm]?|demnächst|irgendwann|möchte|würde|wollen|will|willst|wollt|könnte[nt]?|sollte[nt]?|überleg\\p{L}*|plan\\p{L}*|buch\\p{L}*|gebucht|flüge|tickets?|angebot|billig|im (?:sommer|winter|herbst|frühling|frühjahr|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)|wenn',
  'next|someday|want|wanna|would|could|should|plan\\p{L}*|book\\p{L}*|flights|cheap|in (?:summer|winter|autumn|spring|january|february|march|april|may|june|july|august|september|october|november|december)|if|when',
);
const PAST = any(
  'war(?:en|st)? (?:mal|schon|noch nie|letzte[nrs]?|damals|früher)|letzte[nrs]? (?:jahr|sommer|winter|woche|monat|mal)|damals|früher|vor \\d+ jahren|vorletzte[nrs]?',
  'last (?:year|summer|winter|week|month|time)|years ago|used to|back then|when i was|have you|ever been',
);
const WENT = any('war(?:en)?|gewesen', 'was|were|went|that time|once');
const JUST = any('heute|gerade|grade|grad|gestern|eben|vorhin|endlich', 'today|just|yesterday|finally|this morning|tonight');
const LIVING = any(
  'wohn\\p{L}*|leb(?:t|en|e)|komm(?:t|en|e)? aus|geboren|aufgewachsen|arbeite(?:t|st)?|(?:wir|sie) arbeiten|studier\\p{L}*',
  'lives?|living|born|grew up|works? in|stud(?:y|ies|ying)',
);
const OTHERS = any(
  '(?:er|sie|mama|papa|oma|opa|mein\\p{L}* \\p{L}+|jemand|die) (?:ist|war|sind|waren|fährt|fliegt|geht|hat)',
  '(?:he|she|they|mum|mom|dad|my \\p{L}+|someone) (?:is|was|are|were|goes|went|has)',
);
const NOT = any(
  '(?:nicht|nie|kein\\p{L}*)(?: \\p{L}+)?(?= (?:in|auf|nach))|gute reise|guten flug|viel spa(?:ß|ss)|schönen urlaub',
  'not (?:\\p{L}+ )?(?:in|to)|(?:have|enjoy) (?:\\p{L}+ ){0,3}(?:trip|flight|time|stay|holiday)|(?:people|weather|news|job|office|company) in',
);
const FIRST = any("ich|i|i(?:'|’)?m|wir|we|we(?:'|’)?re|uns|us|mich|mir|me");
const SECOND = any('du|dich|dir|ihr|euch|bist|seid|hast|habt|warst|you|your|u|ya');

const SHORTCUT = new Set(['la', 'sf', 'kl', 'uk', 'nyc', 'usa']);
const best = (options) => Math.min(...options.map((p) => p.rank));
const capital = (word) => word[0] !== word[0].toLowerCase();

/**
 * The places in a message, strongest first: [{ key, options, weight, kind, weak }]
 * kind: "here" (was there), "heading" (on the way), "soon" (tomorrow). `weak` needs other evidence nearby.
 */
export const mentionsIn = (text, { names, words }) => {
  const found = [];
  if (!text || text.length > 900) return found;
  // The full stop in "St. Moritz" does not end a sentence.
  for (const [sentence] of text.replace(/(?<!\p{L})(st|mt)\. /giu, '$1 ').matchAll(/[^.!?\n]+[.!?]*/g)) {
    const tokens = sentence.match(/[\p{L}\p{N}]+/gu);
    if (!tokens) continue;
    const short = tokens.length <= 3 && text.length < 40;
    for (let i = 0; i < tokens.length; i++) {
      const before = tokens[i - 1]?.toLowerCase();
      const merged = MERGED.get(before);
      const article = ARTICLE.has(before) || !!merged;
      const lead = merged ?? (article ? tokens[i - 2]?.toLowerCase() : before);
      let role = IN.has(lead) || (article && AT.has(lead)) ? 'in' : TO.has(lead) ? 'to' : FROM.has(lead) ? 'from' : null;
      // "in der Toskana" is where somebody is, "in die Toskana" where they go.
      if (role === 'in' && before === 'die') role = 'to';
      if (!role && !short) continue;
      // "heiß wie in der Sahara", "feels like in Spain"
      if (role && LIKE.has(tokens[i - (article && !merged ? 3 : 2)]?.toLowerCase())) continue;
      let key;
      let options;
      let n = Math.min(LONGEST, tokens.length - i);
      for (; n; n--) {
        key = normalize(tokens.slice(i, i + n).join(' '));
        options = names.get(key);
        if (options) break;
      }
      if (!options) continue;
      // "in der Schweiz", but not "in der Halle"
      if (article) options = options.filter((p) => p.named);
      if (!options.length) continue;
      // "LA" is a city, "la" is not, and "NUS" is some abbreviation.
      const loud = tokens[i].length < 5 && tokens[i] === tokens[i].toUpperCase() && /\p{L}/u.test(tokens[i]);
      if (SHORTCUT.has(key) ? !loud : n === 1 && loud && text !== text.toUpperCase()) continue;
      const arrived = ARRIVED.test(sentence);
      if (UNLIKELY.has(key) && !arrived) continue;
      // "in Jordan's car"
      if (/^s$/i.test(tokens[i + n] || '') && /['’]s/i.test(sentence)) continue;
      const big = capital(tokens[i]);
      const word = words.has(key);
      const rank = best(options);
      // "in Essen angekommen", but not "nach Essen suchen", "im Regen" or "in Halle 5"
      const going = role === 'to' && (arrived || MOVING.test(sentence));
      const greeting = role === 'from' && GREETING.test(sentence) && tokens.length < 9;
      const alone = !role && n === tokens.length;
      const inside = lead === 'in' && role === 'in';
      if (word) {
        const clear = big ? inside || going || greeting || alone : before === 'in' && arrived;
        if (!clear || /^\d/.test(tokens[i + n] || '')) continue;
      }
      if (!role && (!big || (word ? !alone : rank > (alone ? 30000 : 9000)))) continue;
      // "auf Langeoog" is an island, "auf Matten" is not: small places after such words need company.
      // In German every noun starts big, so "Asbest ist gefährlich" is no journey either.
      const vague = !arrived && !inside && (role === 'in' || (!role && !alone));
      const sure = arrived && (inside || role === 'to') && (big || !word);
      const weak = rank > 3000 && (word || vague || !big) ? !sure : word && !sure && (going || alone);

      let weight = role === 'in' ? 0.9 : role === 'to' ? 0.5 : role === 'from' ? 0 : 1.2;
      let kind = role === 'to' ? 'heading' : 'here';
      const first = FIRST.test(sentence);
      if (arrived) [weight, kind] = [weight + 2, 'here'];
      if (role === 'from') weight = greeting ? 3 : -1;
      if (role === 'in' && PRESENT.test(sentence)) weight += 0.9;
      if (role === 'in' && first) weight += 0.4;
      if (kind === 'heading' && MOVING.test(sentence)) weight += 0.8;
      if (kind === 'heading' && PRESENT.test(sentence)) weight += 0.3;
      if (kind === 'heading' && TOMORROW.test(sentence)) [kind, weight] = ['soon', 0.9];
      else if (PLANNED.test(sentence) && !arrived) weight -= 2;
      if (WENT.test(sentence) && !JUST.test(sentence) && !arrived) weight -= 1;
      if (PAST.test(sentence) || NOT.test(sentence)) weight -= 3;
      if (LIVING.test(sentence)) weight -= 3;
      if (OTHERS.test(sentence) && !first) weight -= 2.5;
      if (SECOND.test(sentence)) weight -= first ? 0.6 : 2.5;
      if (/\?/.test(sentence)) weight -= 3;
      if (weight > 0) found.push({ key, options, weight, kind, weak, ground: GROUND.test(sentence) });
      i += n - 1;
    }
  }
  return found.sort((a, b) => b.weight - a.weight);
};

/** Of all places with this name, the one that is well known and fits the other evidence. */
export const whichOne = (options, near, origin, ground = false) => {
  const cost = (p) => {
    const here = [p.lon, p.lat];
    const away = near.length ? Math.min(...near.map((ll) => kilometres(ll, here))) : 0;
    // The metropolis next door is meant more often than the village of the same name.
    const metropolis = p.rank < 100 && away < 3500 ? 0.5 : 1;
    const context = Math.min(ground && away > 1500 ? 30 : 10, (away / 250) * metropolis);
    const travel = origin && !near.length ? kilometres(origin, here) / 2500 : 0;
    return Math.log2(p.rank + 2) + context + travel;
  };
  return options.reduce((a, b) => (cost(b) < cost(a) ? b : a));
};

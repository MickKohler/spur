// Tells messages that tell something from messages that only arrange something.
// Rules with a reason each, instead of AI: every suggestion can be explained, and nothing leaves the browser.

const any = (...words) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join('|')})(?![\\p{L}\\p{N}])`, 'iu');

// Never suggested, however well it is told.
const CODE = /https?:|www\.|\S@\S+\.\w|@\d{5}|(?<!\d)\d{6,}(?!\d)|\bIBAN\b|<\w+>/i;
const PRIVATE = any(
  'lieb(?:e|st)? (?:dich|mich)|ich liebe|vermiss\\w*|schatz\\w*|baby|babe|küss\\w*|kuss|sexy?|nackt|geil auf|hass\\w*|heul\\w*|gestritten|streit|trennung|getrennt|schluss gemacht',
  'arzt|ärztin|krankenhaus|klinik|befund|schwanger|periode|kotz\\w*|durchfall|therapie|beerdigung|gestorben',
  'überweis\\w*|konto|miete|gehalt|rechnung|passwort|pin|paypal|schulden|geheim\\w*',
  'love (?:you|u|ya)|luv u|miss (?:you|u|ya)|my love|kiss\\w*|hugs?|naked|horny|fuck\\w*|hate (?:you|u|him|her)|broke up|cheated|crying',
  'doctor|hospital|clinic|pregnant|therapy|funeral|died|throwing up|diarrh\\w*',
  'transfer|bank account|rent|salary|invoice|password|venmo|debt|secret',
);
const CHAIN = any('forward (?:this|to)|send (?:this|dis) (?:to|msg)|pass (?:this|it) on|weiterleiten|weitersagen|kettenbrief');

const FIRST = any(
  "ich|ick|i(?:'|’)?m|i(?:'|’)?ve|i(?:'|’)?ll|mir|mich|mein\\w*|wir|uns|unser\\w*|i|me|my|we(?:'|’)?re|we|us|our",
);
const SECOND = any("du|dir|dich|dein\\w*|ihr|euch|euer\\w*|you(?:'|’)?re|you|your|u|ur|ya");
const TOLD = any(
  'habe?n?|hatten?|war(?:en)?|wurden?|gab|kam(?:en)?|ging(?:en)?|sah(?:en)?|stand(?:en)?|bin (?:ich )?\\p{L}+(?:t|en)|(?:auf|an|ab|ein|aus|ver|ge|be|er)\\p{L}{2,}(?:t|en)',
  'was|were|had|got|saw|ate|found|lost|met|took|went|came|made|said|told|stood|sat|slept|woke|walked|climbed|missed|\\p{L}{3,}ed',
);
const NOW = any(
  'gerade|grade|grad|jetzt|heute|endlich|hier|plötzlich|soeben|noch nie|immer noch|erste[nrs]? (?:mal|tag|nacht|morgen|abend)|draußen|vor mir|neben mir|über mir',
  'just|right now|now|today|tonight|finally|here|suddenly|never|still|first (?:time|day|night|morning)|outside|in front of me|next to me',
);
// What you can see, hear, smell or taste. A star stands for any ending, a leading tilde for German compounds.
const SCENE = new RegExp(
  `(?<!\\p{L})(?:${`
sonne* sonnig* regnet* geregnet regen schnee* geschneit nebel* wolke* gewitter* wind windig* sturm* stürm* himmel stern sterne* mond
licht* dunkel* warm* kalt kalte* heiß* nass* laut* leise* leer leere* riesig* winzig* steil* schön* hell helle* bunt* klar klare*
meer strand* ~strand welle* ~berg berge* gipfel* wald ~wald fluss ~fluss insel* ~insel fjord* wüste* küste* ~küste klippe* hügel* ~brücke
~turm ~kirche tempel* ~tempel ~markt gasse* ~gasse ~platz ~hafen ~bahnhof burg altstadt dach ~treppe stufe stufen vulkan* wasserfall* höhle*
~zug nachtzug bus ~bus busfahr* fähre* ~boot ~schiff gleis* fahrrad rad roller* tuk* taxi* zelt* hostel* rucksack* koffer* schaffner* fahrer* leuchtturm*
gegessen essen isst esse getrunken kaffee* suppe* nudel* brot* fisch* eis bier* wein käse* frühstück* abendessen koch köchin scharf lecker* geschmeckt hunger* rakija*
katze* hund hunde* vogel vögel möwe* kuh kühe ziege* affe affen wal wale delfin* mücke*
oma opa kinder leute mensch* fremde* musik singt singen gesungen tanz* getanzt lacht lachen gelacht geklatscht barfuß verlaufen verloren verpasst verschlafen
gewandert wander* geklettert geschwommen getaucht gesurft gefroren gelaufen gefallen geklaut oper schloss museum* palast* ruine* garten hochzeit* sonnenaufgang* sonnenuntergang* sonnenbrand aussicht ausgang
sun sunny sunset* sunrise* sunburn* rain rains raining rained snow* fog foggy cloud clouds cloudy storm* wind windy sky star stars moon moonlight light lights dark warm cold hot wet loud quiet* empty crowded huge tiny steep beautiful* bright
sea ocean beach* waves mountain* summit forest* river* lake* island* desert coast* cliff* hill hills valley* bridge* tower* church* temple* market* alley* harbour harbor station castle* rooftop* stairs volcano* waterfall* cave caves lighthouse*
train trains bus ferry boat* ship bike* scooter* tent hostel* backpack* suitcase* conductor driver exits sandwich
ate eating food drank coffee* soup* noodle* bread fish beer* wine cheese breakfast cook cooked spicy delicious hungry
cat cats dog dogs bird birds gull* cow cows goat* monkey* whale* dolphin* mosquito*
grandma stranger strangers music singing sang dancing danced laughed laughing clapped barefoot opera palace museum* ruins garden lost overslept hiked hiking climbed climbing swam swimming dived surfed fell wedding view sleeping toothbrush`
    .trim()
    .split(/\s+/)
    .map((w) => (w[0] === '~' ? `\\p{L}*${w.slice(1)}(?:e?[nsr])?` : w.endsWith('*') ? `${w.slice(0, -1)}\\p{L}*` : w))
    .join('|')})(?!\\p{L})`,
  'giu',
);
// Whoever compares, describes.
const LIKE = any(
  '(?:sieht|sehen) (?:\\p{L}+ )?aus wie|(?:klingt|riecht|schmeckt|fühlt sich) (?:\\p{L}+ )?(?:an )?wie|als (?:ob|würde|wäre)',
  '(?:look|feel|smell|sound|taste)(?:s|ed)? like|as if',
);
const MEASURE =
  /(?<![\d:])\d[\d.,]*\s?(?:km|m|kilometer|meter|höhenmeter|grad|°|stunden?|std|min(?:uten)?|tage?|stufen|mal|kg|hours?|hrs?|minutes?|mins?|days?|degrees|steps|times|metres|meters|miles|kilometres)(?!\p{L})/iu;
const EMPHASIS = /(?<!\p{L})\p{Lu}{3,}(?!\p{L})|!{2,}/u;
const ARRANGE = any(
  'treff\\w*|verabred\\w*|bis (?:gleich|morgen|später|dann|nachher|bald)|meld\\w* (?:mich|dich)|ruf\\w* (?:dich|mich|an|später|gleich|kurz)|schick\\w* (?:mir|dir|mal|es)|hol\\w* (?:dich|mich|ab)|bring\\w* (?:mir|mit|was)|kannst|könntest|könnt|sag bescheid|bescheid|termin|bin gleich|gleich da|mach ich|mache ich|erledig\\w*',
  'meet\\w*|see (?:you|u|ya)|cya|ttyl|call\\w*|text me|let me know|send\\w*|bring|pick (?:me|you|u|him|her)|on my way|omw|be there|will do|can (?:you|u)|could you|please|pls|plz|appointment|meeting|class|lesson|exam|homework|work(?:ing)?|later',
);
const CLOCK = any(
  '(?:um|ab|bis|gegen) \\d{1,2}(?::\\d\\d)?(?: uhr)?|\\d{1,2}(?::\\d\\d)? uhr',
  '(?:at|by|around|ard|about|till|until) \\d{1,2}(?:[:.]\\d\\d)?(?: ?[ap]m)?|\\d{1,2}(?:[:.]\\d\\d)? ?[ap]m',
);
const REPLY =
  /^(?:ok(?:ay|ie)?|ja+|jo+|jap|nein|ne+|nö|ha(?:ha)+|hehe|danke|passt|klar|alles klar|stimmt|genau|echt|cool|super|gut|yes|yeah|yup|yep|no+|nope|thanks|thx|sure|lol|good (?:night|morning)|great|nice|gn8|gute nacht|guten morgen|hi|hey|hallo|hello|moin|sorry)(?!\p{L})/iu;
const PLAN = any(
  'morgen|nächste[nrsm]?|demnächst|irgendwann|vielleicht|will|werde|wollen|sollen|müssen|muss|würde|hoffentlich',
  'tomorrow|tmr|next|someday|maybe|will|gonna|going to|want to|wanna|need to|have to|should|would|hopefully',
);

const count = (text, pattern) => (text.match(new RegExp(pattern.source, 'giu')) || []).length;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const median = (list) => (list.length ? [...list].sort((a, b) => a - b)[list.length >> 1] : 0);

/** What is normal for this person. A long message says more if somebody usually writes three words. */
export const habit = (texts) => ({ letters: clamp(median(texts.map((x) => x.length)), 18, 80) });

// From here on a message counts as told. While travelling less is enough, because more is worth keeping.
export const SUGGEST = 2.6;
export const SUGGEST_AWAY = 1.7;
const NEVER = { s: -9, why: [], against: [], secret: true };

/** How much of a story is it? `why` holds the reasons for it, `against` those against it, strongest first. */
export const judge = (text, { place = '', usual = { letters: 32 }, photo = false } = {}) => {
  const clean = (text || '').trim();
  if (CODE.test(clean) || CHAIN.test(clean) || PRIVATE.test(clean)) return NEVER;
  const letters = clean.replace(/[^\p{L}\p{N}]/gu, '').length;
  if (letters < 9) return { s: photo ? 0.5 : -9, why: photo ? ['photo'] : [], against: ['short'] };
  const reasons = [];
  const doubts = [];
  let s = 0;
  const add = (points, reason) => {
    s += points;
    if (reason) (points > 0 ? reasons : doubts).push([points, reason]);
  };
  const first = FIRST.test(clean);
  const longer = clamp(Math.log2(clean.length / Math.max(24, usual.letters)), -1.5, 1.9);
  add(longer * 0.75, longer > 0.9 && 'long');
  if (clean.length > 420) add(first ? -1.5 : -9);
  if (place && clean.toLowerCase().includes(place.toLowerCase())) add(1.3, 'place');
  if (TOLD.test(clean)) add(first ? 1 : 0.7, 'told');
  if (NOW.test(clean)) add(0.9, 'now');
  const scenes = new Set((clean.toLowerCase().match(SCENE) || []).map((w) => w.slice(0, 4))).size;
  if (scenes) add(Math.min(2, 0.5 + scenes * 0.45), 'scene');
  if (LIKE.test(clean)) add(1.1, scenes ? null : 'scene');
  if (MEASURE.test(clean)) add(0.8, 'exact');
  if (EMPHASIS.test(clean) && /\p{Ll}/u.test(clean)) add(0.5, 'feel');
  if (/\p{Extended_Pictographic}/u.test(clean)) add(0.25);
  if (photo) add(1.2, 'photo');
  if (first) add(0.3);
  const yours = count(clean, SECOND) - count(clean, FIRST);
  if (SECOND.test(clean)) add(scenes > 1 ? -0.4 : !first ? -1.8 : yours > 0 ? -1.4 : -0.4, 'you');
  if (/\?\s*$/.test(clean)) add(-2.2, 'question');
  else if (clean.includes('?')) add(-0.7, 'question');
  if (ARRANGE.test(clean)) add(-1.6, 'arrange');
  if (CLOCK.test(clean)) add(scenes ? -0.3 : -1.4, 'arrange');
  if (PLAN.test(clean)) add(-0.9, 'plan');
  if (REPLY.test(clean)) add(clean.length < 45 ? -2 : -0.6, 'reply');
  if (clean.split(/\s+/).length < 5) add(-0.8, 'short');
  return {
    s: Math.round(s * 100) / 100,
    why: reasons.sort((a, b) => b[0] - a[0]).map((r) => r[1]),
    against: [...new Set(doubts.sort((a, b) => a[0] - b[0]).map((r) => r[1]))],
  };
};

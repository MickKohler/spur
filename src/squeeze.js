// Compresses short texts far better than ZIP, because it already knows how people write from a trip.
// It guesses every next bit from what came before and stores only how wrong the guess was (context mixing, as in lpaq).
// Whole numbers only: every browser has to come to exactly the same guess. Pure functions, see tests/.

// What the model has read before it starts. Part of the format: changing a single letter breaks every link ever sent.
// The 400 most common words of German and English, the most common last, then a few sentences.
const PRIMER = `jemanden einzige sorgen hinter ging neue verrückt mom arbeiten wurden dran gerne treffen vorbei runter fast kenne draußen hätten sterben stehen polizei augen eure jungs auto tür bisschen seiner ahnung weit bereit vielen minuten eins toll meinst dinge bald ende darauf all freunde letzte glück später kleine gehe kopf bekommen namen fahren baby männer stadt uhr gab dad jeden eigentlich gib echt sieh mag sage komme mache frage vergessen deinem kennen egal sehe deiner fall lieber würden dank könnten denken ihrem daran bruder dazu seinen wahr wusste kind kam jahren verstehe siehst halten darüber konnte gern warst jeder verdammt hilfe sache hatten gefunden beide sprechen beim allein halt fertig brauche wann sohn problem einmal jahre bevor sofort niemand warten familie heißt dabei herr fragen ihrer seid arbeit musik sonst steht junge moment gegen brauchen genug ganze bringen glauben eines kinder nehmen stimmt rein erst darf getan andere schnell habt unter welt zusammen bleiben angst essen menschen machst warte unser guten freund deinen drei viele denke haus abend sollen hin mädchen sollten hause wegen diesem geh dafür davon sieht hören vom ordnung richtig ihren recht sagt gleich seit geben weiter dort sei ins gar meinem ach natürlich lange wirst gute diesen finden nacht helfen anderen meiner sag her hör ohne möchte gehört selbst dieses sir wieso musst besser dachte passiert mach paar gemacht raus mutter keinen durch geld jemand unsere sagte sollte liebe wohl reden gesehen tag gerade glaube schön vater leute morgen klar lass zur waren genau könnte zwei hätte seine gott meinen hallo lassen zurück dieser macht kannst leid wurde bis nun frau gesagt sicher weißt wollte wäre ganz damit wollen kommt heute dein kommen willst weil zeit hatte leben einfach des tut würde weg viel kein hey wirklich nie werde soll müssen deine wissen okay gibt über komm einer euch diese ihre wer einem vielleicht sehen gehen zum ihm tun mann denn alle sehr danke machen sagen wieder können los vor warum hab immer bitte also bei mehr etwas geht ihnen will werden muss man nichts nach oder keine weiß alles doch bist mein wird meine aus dann ihn jetzt mal sein als schon auch gut kann dem hast uns einen sich dir nur noch bin habe nein ihr dich wenn von war sind für haben hier hat eine aber dass auf mich den wie mit mir ein was wir der und die nicht ist das sie ich. hurt waiting least daughter number story shall set important comes word against fun party ain close anyway four quite dear chance sleep afraid body making mine somebody asked makes inside point means different deal minutes hands check times easy taking hit aren shut eyes whatever its knows far drink five happen gave change kid everybody forget crazy pay minute death under exactly stuff late kids part person water working second young thinking eat sit doctor beautiful probably having hand music watch year later worry each soon heart die true says wants case business turn excuse police lost until face hope anyone open ago gotta friends few problem couldn looks play phone saying end gone school myself alone hard wanna run everyone tonight bring meet matter tomorrow guess days wife since while use start whole men yet haven took bit pretty also brother such door happy hold knew idea used called head ready once heard both huh actually miss live seen most move already wouldn room baby without real family saw job yourself together boy trying morning hell mom best friend wasn mind many dead went woman try son looking car care getting next found talking else show same own ask remember hear understand another listen today three might bad world wrong mother may came happened enough dad left stay course being through every house coming kind wanted thanks fine someone girl believe nice hello done lot big which isn old made guy father guys feel ever place name doesn around money does leave years long keep always things new told everything better last those great put night home thought than away talk won after call stop wait other before must maybe again their work god day sir nothing life find still anything into first help these thing sure doing much even two any thank off give sorry said mean should love please little because over people only never very make down way more too has something need didn could hey say some man really tell gonna our been had then take were where them would look back okay time going when yes his let from why who good did see think want got will yeah how her well come one now him about out right she get like they here there just all but with can know don are not was your have for this what that and the you. Von Berlin nach Paris, London und Rom. Lissabon, Tokio, Wien, Prag, Barcelona, Kopenhagen, Oslo, Stockholm, Hamburg, München, Köln. Italien, Spanien, Portugal, Frankreich, Norwegen, Schweden, Griechenland, Kroatien, Japan, Vietnam, Thailand, Neuseeland. Sommer 2025, Juli 2026, die erste Reise, mit dem Rad, mit dem Zug nach Hause. Ich bin gerade angekommen und es ist einfach unfassbar schön hier. Wir haben heute den ganzen Tag am Strand gesessen und nichts gemacht. Der Zug hatte zwei Stunden Verspätung, dann sind wir gelaufen. Haben den letzten Bus verpasst und schlafen jetzt im Zelt. Das Wasser ist so klar, dass man den Boden sieht. Es regnet seit drei Tagen, aber morgen soll die Sonne wieder scheinen. Leute, ich hab grad den besten Kaffee meines Lebens getrunken. Sind um fünf aufgestanden, um den Sonnenaufgang zu sehen, und waren ganz allein auf dem Berg. Eine alte Frau hat uns zum Essen eingeladen, obwohl wir kein Wort miteinander reden konnten. Ich will nie wieder nach Hause. Gestern Abend, heute Morgen, um Mitternacht, nach zwanzig Minuten, fünf Kilometer, über den Dächern der Stadt, an der Küste, in den Bergen, auf der Fähre, neben dem Bahnhof. Danach hat jemand Musik gemacht und alle haben getanzt. Mein Rucksack ist noch in Frankfurt, ich nicht. Ich glaube, wir haben uns verlaufen. Hier ist es um elf noch hell. Kein Mensch weiß, wann die nächste Fähre fährt. Das war der schönste Tag der ganzen Reise. North to south, by bike, by train, the long way home. Summer 2025, July 2026, the first trip. I just arrived and it is so beautiful here that I do not know what to say. We spent the whole day at the beach and did nothing at all. The train was two hours late, so we walked. We missed the last bus and now we are sleeping in a tent. The water is so clear that you can see the ground. It has been raining for three days, but the sun should be back tomorrow. Guys, I just had the best coffee of my life. Got up at five to watch the sunrise and had the whole mountain to ourselves. An old woman invited us for dinner, although we could not understand each other. I never want to go home. Last night, this morning, at midnight, after twenty minutes, five kilometres, above the roofs of the city, on the coast, in the mountains, on the ferry, next to the station. Then somebody started to play music and everybody was dancing. My backpack is still in Frankfurt, I am not. I think we got lost. It is still light at eleven. Nobody knows when the next ferry leaves. This was the best day of the whole trip. `;

const CURVE = [
  1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4024, 4050,
  4068, 4079, 4085, 4089, 4092, 4093, 4094,
];
const squash = (d) => {
  if (d > 2047) return 4095;
  if (d < -2047) return 0;
  const w = d & 127;
  const i = (d >> 7) + 16;
  return (CURVE[i] * (128 - w) + CURVE[i + 1] * w + 64) >> 7;
};
const stretch = new Int16Array(4096);
for (let x = -2047, next = 0; x <= 2047; x++) {
  const v = squash(x);
  for (; next <= v; next++) stretch[next] = x;
  if (x === 2047) stretch.fill(2047, next);
}

const ORDERS = 7; // no context, the last 1 to 5 bytes, the current word
const SIZE = 1 << 18;
const PACE = Int32Array.from({ length: 24 }, (_, n) => Math.floor(65536 / (n + 1.25)));

class Model {
  odds = Array.from({ length: ORDERS }, () => new Uint16Array(SIZE).fill(32768));
  seen = Array.from({ length: ORDERS }, () => new Uint8Array(SIZE));
  weights = Array.from({ length: ORDERS + 1 }, () => new Int32Array(ORDERS).fill(Math.floor(65536 * 0.34)));
  slot = new Int32Array(ORDERS);
  input = new Int32Array(ORDERS);
  hash = new Int32Array(ORDERS);
  last = 0; // the last four bytes
  older = 0; // the one before them
  word = 0;
  bits = 1; // the current byte so far, with a leading one
  guess = 2048;
  set = 0;
  constructor() {
    this.look();
  }
  /** Where each context keeps its experience, and what all of them together expect next. */
  look() {
    let known = 0;
    for (let i = 0; i < ORDERS; i++) {
      const slot = (Math.imul(this.hash[i] + Math.imul(this.bits, 0x2f0b4c47), 0x9e3779b1) >>> 14) & (SIZE - 1);
      this.slot[i] = slot;
      const n = this.seen[i][slot];
      this.input[i] = n ? Math.floor((stretch[this.odds[i][slot] >> 4] * (n > 3 ? 10 : n > 1 ? 11 : 13)) / 10) : 0;
      if (n) known++;
    }
    this.set = known;
    const w = this.weights[known];
    let sum = 0;
    for (let i = 0; i < ORDERS; i++) sum += Math.floor((w[i] * this.input[i]) / 65536);
    this.guess = Math.max(1, Math.min(4094, squash(sum)));
  }
  learn(bit) {
    const error = ((bit << 12) - this.guess) * 14;
    const w = this.weights[this.set];
    for (let i = 0; i < ORDERS; i++) {
      w[i] += (this.input[i] * error + 0x2000) >> 14;
      const slot = this.slot[i];
      const n = this.seen[i][slot];
      const p = this.odds[i][slot];
      this.odds[i][slot] = Math.max(32, Math.min(65503, p + Math.floor((((bit ? 65535 : 0) - p) * PACE[n]) / 65536)));
      if (n < 23) this.seen[i][slot]++;
    }
    this.bits = (this.bits << 1) | bit;
    if (this.bits > 255) {
      const c = this.bits & 255;
      this.bits = 1;
      this.older = this.last >>> 24;
      this.last = (this.last << 8) | c;
      const letter = c > 127 || (c > 64 && c < 91) || (c > 96 && c < 123);
      this.word = letter ? Math.imul(this.word + (c | 32) + 1, 0x2c9277b5) : 0;
      const h = this.hash;
      h[0] = 0;
      h[1] = Math.imul((this.last & 0xff) + 0x101, 0x3d4d51cb);
      h[2] = Math.imul((this.last & 0xffff) + 0x20003, 0x5bd1e995);
      h[3] = Math.imul((this.last & 0xffffff) + 0x3000005, 0x1b873593);
      h[4] = Math.imul(this.last ^ 0x40000007, 0x85ebca6b | 0);
      h[5] = Math.imul(Math.imul(this.last, 0x2545f491) + this.older + 5, 0x27d4eb2f);
      h[6] = Math.imul(this.word + Math.imul(this.last & 0xff, 7) + 6, 0x165667b1);
    }
    this.look();
  }
  read(bytes) {
    for (const c of bytes) for (let k = 7; k >= 0; k--) this.learn((c >> k) & 1);
  }
}
const primed = () => {
  const model = new Model();
  model.read(new TextEncoder().encode(PRIMER));
  return model;
};

const middle = (low, high, guess) => {
  const range = high - low;
  return low + Math.floor(range / 4096) * guess + Math.floor(((range % 4096) * guess) / 4096);
};
export const squeeze = (bytes) => {
  const model = primed();
  const out = [(bytes.length & 127) | (bytes.length > 127 ? 128 : 0)];
  if (bytes.length > 127) out.push(((bytes.length >> 7) & 127) | (bytes.length > 16383 ? 128 : 0));
  if (bytes.length > 16383) out.push(bytes.length >> 14);
  let low = 0;
  let high = 0xffffffff;
  for (const c of bytes)
    for (let k = 7; k >= 0; k--) {
      const bit = (c >> k) & 1;
      const mid = middle(low, high, model.guess);
      if (bit) high = mid;
      else low = mid + 1;
      model.learn(bit);
      while (Math.floor(low / 2 ** 24) === Math.floor(high / 2 ** 24)) {
        out.push(Math.floor(high / 2 ** 24));
        low = (low * 256) % 2 ** 32;
        high = ((high * 256) % 2 ** 32) + 255;
      }
    }
  // The shortest number inside the last interval ends the text.
  for (let n = 1; n <= 4; n++) {
    const unit = 2 ** (32 - 8 * n);
    const value = Math.ceil(low / unit) * unit;
    if (value > high && n < 4) continue;
    for (let k = 0; k < n; k++) out.push(Math.floor(value / 2 ** (24 - 8 * k)) % 256);
    break;
  }
  return Uint8Array.from(out);
};
export const unsqueeze = (data) => {
  let at = 0;
  let length = 0;
  for (let k = 0; k < 3; k++) {
    const b = data[at++];
    length += (b & 127) * 128 ** k;
    if (b < 128) break;
  }
  if (!length || length > 60000) throw Error('size');
  const model = primed();
  const out = new Uint8Array(length);
  let low = 0;
  let high = 0xffffffff;
  let x = 0;
  for (let k = 0; k < 4; k++) x = x * 256 + (data[at++] ?? 0);
  for (let i = 0; i < length; i++) {
    let c = 0;
    for (let k = 0; k < 8; k++) {
      const mid = middle(low, high, model.guess);
      const bit = x <= mid ? 1 : 0;
      if (bit) high = mid;
      else low = mid + 1;
      model.learn(bit);
      c = c * 2 + bit;
      while (Math.floor(low / 2 ** 24) === Math.floor(high / 2 ** 24)) {
        low = (low * 256) % 2 ** 32;
        high = ((high * 256) % 2 ** 32) + 255;
        x = ((x * 256) % 2 ** 32) + (data[at++] ?? 0);
      }
    }
    out[i] = c;
    if (at > data.length + 8) throw Error('damaged');
  }
  return out;
};

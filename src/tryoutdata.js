// The trips of the version for trying out. Made up, like the examples they partly come from.
import { sampleMoments } from './sample.js';

const DAY = 864e5;
export const tryoutMoments = (lang, now = Date.now()) => {
  const L = (de, en) => (lang === 'de' ? de : en);
  /** A date as many days from today, so that one trip is always a year old and another has just begun. */
  const on = (days, years = 0) => {
    const d = new Date(now - new Date(now).getTimezoneOffset() * 6e4);
    d.setUTCFullYear(d.getUTCFullYear() + years);
    return new Date(d.getTime() + days * DAY).toISOString().slice(0, 10);
  };
  const m = (trip, place, lat, lon, t, o, z, more = {}) => ({
    trip,
    place,
    lat,
    lon,
    t,
    o,
    z,
    text: '',
    msg: null,
    chat: [],
    photos: [],
    voice: null,
    shared: false,
    ...more,
  });
  const wrote = (w, to, de, en) => ({ chat: [{ w, to, text: L(de, en) }] });
  const coast = L('East Coast im Sommer', 'East Coast in summer');
  const naples = L('Neapel und Matera', 'Naples and Matera');
  const rhine = L('Kurz rüber ins Elsass', 'A few days in Alsace');
  const iceland = L('Island im Regen', 'Iceland in the rain');
  const york = 'America/New_York';
  const own = [
    m(rhine, 'Karlsruhe', 49.009, 8.404, `${on(-3)}T12:00`, 1, 'Europe/Berlin', {
      text: L(
        'Früher losgekommen als gedacht. Also nur zehn Minuten zu spät.',
        'Left earlier than planned. So only ten minutes late.',
      ),
    }),
    m(rhine, L('Straßburg', 'Strasbourg'), 48.573, 7.752, `${on(-2)}T19:40`, 1, 'Europe/Paris', {
      ...wrote(
        '19:40',
        L('Mama', 'Mum'),
        'Hab auf Französisch bestellt und etwas völlig anderes bekommen. War super',
        'Ordered in French and got something completely different. It was great',
      ),
    }),
    m(rhine, 'Colmar', 48.079, 7.358, `${on(-1)}T12:00`, 1, 'Europe/Paris'),

    m(naples, L('Neapel', 'Naples'), 40.851, 14.268, `${on(0, -1)}T21:05`, 1, 'Europe/Rome', {
      ...wrote(
        '21:05',
        'Anna',
        'Der Pizzabäcker hat mich ausgelacht, weil ich nach Besteck gefragt habe',
        'The pizza baker laughed at me because I asked for a knife and fork',
      ),
    }),
    m(naples, L('Pompeji', 'Pompeii'), 40.75, 14.49, `${on(1, -1)}T10:20`, 1, 'Europe/Rome', {
      text: L(
        'Ein Bäcker hat vor 2000 Jahren seinen Ofen angelassen. Seitdem prüfe ich den Herd dreimal.',
        'A baker left his oven on 2,000 years ago. I check the stove three times now.',
      ),
    }),
    m(naples, 'Matera', 40.666, 16.604, `${on(3, -1)}T22:30`, 1, 'Europe/Rome', {
      ...wrote('22:30', 'Anna', 'Wir schlafen heute in einer Höhle mit WLAN', 'We are sleeping in a cave with wifi tonight'),
    }),

    m(coast, 'New York', 40.713, -74.006, '2025-08-03T12:00', -4, york, {
      text: L(
        'Erster Bagel, sofort süchtig. Den Jetlag mit einem zweiten bekämpft.',
        'First bagel, hooked at once. Fought the jet lag with a second one.',
      ),
    }),
    m(coast, 'Philadelphia', 39.953, -75.165, '2025-08-06T12:00', -4, york),
    m(coast, 'Washington', 38.907, -77.037, '2025-08-08T20:15', -4, york, {
      ...wrote(
        '20:15',
        L('die Jungs', 'the guys'),
        'Alles hier sieht aus wie im Film, nur dass keiner rennt',
        'Everything here looks like in a film, except that nobody is running',
      ),
    }),
    m(coast, 'Boston', 42.36, -71.058, '2025-08-11T18:30', -4, york, {
      text: L(
        'Zum ersten Mal Hummer gegessen. Danach gegoogelt, wie man Hummer isst.',
        'Ate lobster for the first time. Then looked up how to eat lobster.',
      ),
    }),

    m(iceland, 'Reykjavík', 64.147, -21.94, '2025-03-08T18:05', 0, 'Atlantic/Reykjavik', {
      by: 'Lea',
      ...wrote(
        '18:05',
        '',
        'Der Wind hat mir die Autotür aus der Hand gerissen. Willkommen auf Island',
        'The wind tore the car door out of my hand. Welcome to Iceland',
      ),
    }),
    m(iceland, 'Vík', 63.419, -19.006, '2025-03-10T15:30', 0, 'Atlantic/Reykjavik', {
      by: 'Lea',
      ...wrote(
        '15:30',
        '',
        'Schwarzer Strand, weißes Meer, und ich in einer knallgelben Regenjacke',
        'Black beach, white sea, and me in a bright yellow raincoat',
      ),
    }),
    m(iceland, 'Akureyri', 65.683, -18.1, '2025-03-13T23:40', 0, 'Atlantic/Reykjavik', {
      by: 'Lea',
      ...wrote(
        '23:40',
        '',
        'Nordlichter!! Ich stehe im Schlafanzug auf der Straße und bin nicht die Einzige',
        'Northern lights!! I am standing in the street in my pyjamas and I am not the only one',
      ),
    }),
  ];
  // The three examples as trips of one's own, so that they can be changed as well.
  const examples = sampleMoments(lang).map(({ id, demo, colour, ...rest }) => ({ ...rest, shared: false }));
  return [...own, ...examples].map((x, i) => ({ id: `try-${i}`, ...x }));
};

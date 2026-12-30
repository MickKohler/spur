// Example trips: made-up text, photos from Flickr under CC BY 2.0. Never saved.
export const CREDIT = {
  'demo/porto4.jpg': ['Jose A.', 'https://www.flickr.com/photos/sky_hlv/19480045681'],
  'demo/aveiro25.jpg': ['FLÁVIA PESSOA', 'https://www.flickr.com/photos/flapessoa/9778069903'],
  'demo/tram29.jpg': ['Jenny Poole', 'https://www.flickr.com/photos/jenniferpoole/4926432754'],
  'demo/tram25.jpg': ['Pedro Ribeiro Simões', 'https://www.flickr.com/photos/pedrosimoes7/16485639182'],
  'demo/hamburg0.jpg': ['pedrik', 'https://www.flickr.com/photos/pedrik/16768243915'],
  'demo/oslo2.jpg': ['Espen Klem', 'https://www.flickr.com/photos/eklem/5107707760'],
  'demo/finse4.jpg': ['bjaglin', 'https://www.flickr.com/photos/bjaglin/455573578/'],
  'demo/bergen25.jpg': ['tomislav medak', 'https://www.flickr.com/photos/tomislavmedak/2987344911'],
  'demo/lofoten3.jpg': ['Roderick Eime', 'https://www.flickr.com/photos/rodeime/12739392993'],
  'demo/lofoten15.jpg': ['DavideGorla', 'https://www.flickr.com/photos/66321334@N00/2455683430'],
  'demo/tokyo18.jpg': ['Dick Thomas Johnson', 'https://www.flickr.com/photos/31029865@N06/16480768132'],
  'demo/tokyo7.jpg': ['carlbob', 'https://www.flickr.com/photos/carlbob/4086813961'],
  'demo/fuji12.jpg': ['Edward Dalmulder', 'https://www.flickr.com/photos/edwarddalmulder/3529020819'],
  'demo/kyoto12.jpg': ['syvwlch', 'https://www.flickr.com/photos/27164521@N00/2615324527'],
  'demo/osaka23.jpg': ['George Alexander Ishida Newman', 'https://www.flickr.com/photos/takoyaki_king/12286664704'],
  'demo/hiro14.jpg': ['James Trosh', 'https://www.flickr.com/photos/troshy/3082571699'],
};

const peaks = (s) =>
  Array.from({ length: 44 }, (_, i) => +(0.25 + 0.7 * Math.abs(Math.sin(i * s) * Math.cos(i * s * 0.37 + s))).toFixed(2));
const files = (...names) => names.map((n) => `demo/${n}.jpg`);

export const sampleMoments = (lang) => {
  const L = (de, en) => (lang === 'de' ? de : en);
  const A = L('Mit dem Rad ans Ende Europas', 'By bike to the end of Europe');
  const B = L('Nordwärts, bis es hell bleibt', 'North until it stays light');
  const J = L('Japan, erster Versuch', 'Japan, first attempt');
  const m = (id, trip, place, lat, lon, t, o, more) => ({
    id: 'demo-' + id,
    demo: true,
    z: { [A]: 'Europe/Lisbon', [B]: 'Europe/Oslo', [J]: 'Asia/Tokyo' }[trip],
    colour: { [A]: 2, [B]: 1, [J]: 0 }[trip],
    trip,
    place,
    lat,
    lon,
    t,
    o,
    text: '',
    msg: null,
    chat: [],
    photos: [],
    voice: null,
    shared: true,
    ...more,
  });
  const told = (w, de, en) => [{ w, to: L('die Jungs', 'the guys'), text: L(de, en) }];
  return [
    m('p1', A, 'Porto', 41.141, -8.613, '2024-09-12T18:55', 1, {
      photos: files('porto4'),
      text: L(
        'Das Rad hat den Flug überlebt, der Gepäckträger nicht. Mit zwei Kabelbindern und viel Optimismus geht es morgen los.',
        'The bike survived the flight, the rack did not. Two cable ties and a lot of optimism, and off we go tomorrow.',
      ),
    }),
    m('p2', A, 'Aveiro', 40.641, -8.654, '2024-09-14T13:05', 1, {
      photos: files('aveiro25'),
      msg: {
        to: L('Mama', 'Mum'),
        text: L(
          'Mir gehts super!! Nur mein Hintern spricht nicht mehr mit mir. 78 km heute, alles Gegenwind',
          'Doing great!! Only my backside is no longer speaking to me. 78 km today, all of it headwind',
        ),
      },
    }),
    m('p3', A, 'Nazaré', 39.603, -9.068, '2024-09-17T17:10', 1, {
      voice: { gen: 'waves', dur: 14, peaks: peaks(0.31) },
      text: L('Man hört sie, bevor man sie sieht.', 'You hear them before you see them.'),
    }),
    m('p4', A, L('Lissabon', 'Lisbon'), 38.711, -9.13, '2024-09-21T18:50', 1, {
      photos: files('tram29', 'tram25'),
      text: L(
        'Oben am Hügel angekommen und beschlossen: Ab jetzt nehme ich die Bahn. Kurz danach fuhr sie mir vor der Nase weg.',
        'Made it to the top of the hill and decided: from now on I take the tram. Then it left right in front of me.',
      ),
      shared: false,
    }),
    m('p5', A, 'Sagres', 37.009, -8.943, '2024-09-26T19:20', 1, {
      text: L(
        'Weiter geht es nicht. Vor mir nur noch Wasser, und alle auf der Klippe werden im selben Moment still. Als die Sonne weg war, hat jemand geklatscht, und dann alle.',
        'This is as far as it goes. Nothing but water ahead, and everyone on the cliff goes quiet at the same moment. When the sun was gone, somebody clapped, and then everybody did.',
      ),
    }),
    m('n1', B, 'Hamburg', 53.553, 10.006, '2025-06-14T05:35', 2, {
      photos: files('hamburg0'),
      msg: {
        to: L('die WG', 'my flatmates'),
        text: L(
          'Zug ist da. ICH bin auch da. Das ist heute um halb sechs die eigentliche Sensation',
          'The train is here. I am here TOO. At half past five in the morning, that is the real news',
        ),
      },
    }),
    m('n2', B, 'Oslo', 59.88, 10.7, '2025-06-15T22:05', 2, {
      photos: files('oslo2'),
      text: L(
        'Kurz nach zehn und ich lese noch ohne Lampe. Mein Körper hat keine Ahnung, was hier los ist.',
        'Just past ten and I am still reading without a lamp. My body has no idea what is going on.',
      ),
    }),
    m('n3', B, 'Flåm', 60.863, 7.114, '2025-06-17T11:15', 2, {
      photos: files('finse4'),
      voice: { gen: 'train', dur: 12, peaks: peaks(0.83) },
      text: L(
        'Sieben Stunden Zug und kein einziges Mal aufs Handy geschaut.',
        'Seven hours on the train and I did not look at my phone once.',
      ),
    }),
    m('n4', B, 'Bergen', 60.393, 5.324, '2025-06-18T16:20', 2, {
      photos: files('bergen25'),
      voice: { gen: 'rain', dur: 13, peaks: peaks(0.57) },
      text: L('Zehn Minuten Sonne. Dann wieder das hier.', 'Ten minutes of sun. Then back to this.'),
      shared: false,
    }),
    m('n5', B, 'Raftsund', 68.38, 14.98, '2025-06-23T23:52', 2, {
      photos: files('lofoten3'),
      text: L(
        'Acht Minuten vor Mitternacht. Keiner geht schlafen, weil keiner weiß, wann.',
        'Eight minutes to midnight. Nobody goes to bed, because nobody knows when.',
      ),
    }),
    m('n6', B, 'Reine', 67.932, 13.089, '2025-06-25T10:20', 2, {
      photos: files('lofoten15'),
      msg: {
        to: L('die WG', 'my flatmates'),
        text: L('Könnt ihr mein Zimmer untervermieten? Für immer?', 'Can you sublet my room? Forever?'),
      },
    }),
    // This trip is what Spur makes of the chat in samplechat.js.
    m('j1', J, L('Tokio', 'Tokyo'), 35.69, 139.692, '2026-04-02T23:10', 9, {
      photos: files('tokyo18', 'tokyo7'),
      chat: told(
        '23:10',
        'Leute ich hab grad 40 Minuten den Ausgang vom Bahnhof gesucht. Shinjuku hat über 200 davon',
        'Guys I just spent 40 minutes looking for the way out of the station. Shinjuku has more than 200 of them',
      ),
    }),
    m('j2', J, 'Shizuoka', 34.983, 138.383, '2026-04-06T09:32', 9, {
      photos: files('fuji12'),
      chat: told(
        '09:32',
        'Rechte Fensterseite, hatten alle gesagt. Ich saß links und habe eine Stunde lang eine Lärmschutzwand gesehen. Dann hat mir ein Herr seinen Platz angeboten.',
        'Window seat on the right, they all said. I sat on the left and watched a noise barrier for an hour. Then a gentleman offered me his seat.',
      ),
    }),
    m('j3', J, 'Kyoto', 35.021, 135.754, '2026-04-07T05:48', 9, {
      photos: files('kyoto12'),
      chat: told(
        '05:48',
        'Um fünf aufgestanden. Zwanzig Minuten lang gehörte der ganze Berg mir, einer Katze und einem Mann mit Besen.',
        'Got up at five. For twenty minutes the whole mountain belonged to me, a cat and a man with a broom.',
      ),
    }),
    m('j4', J, 'Osaka', 34.694, 135.502, '2026-04-09T20:40', 9, {
      photos: files('osaka23'),
      chat: told(
        '20:40',
        'Der Koch hat mir gezeigt, dass ich die Suppe falsch esse. Ich esse sie jetzt lauter.',
        'The cook showed me that I am eating my soup wrong. I am eating it louder now.',
      ),
      shared: false,
    }),
    m('j5', J, 'Hiroshima', 34.4, 132.45, '2026-04-12T08:15', 9, {
      photos: files('hiro14'),
      chat: told(
        '08:15',
        'Lange auf der Brücke gestanden. Eine Schulklasse singt am Fluss. Ich schreibe das später richtig auf.',
        'Stood on the bridge for a long time. A school class is singing by the river. I will write this down properly later.',
      ),
      shared: false,
    }),
  ];
};

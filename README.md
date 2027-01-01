# Spur

Your travel diary is in your chats. Spur reads a chat you choose, finds the trips in it and puts your messages on a globe, in the places where you wrote them.

**[Open Spur](https://mickkohler.github.io/spur/)** (English and German, no account) or **[try it filled with trips](https://mickkohler.github.io/spur/?try)**, where nothing you change is kept

![A chat runs past. Some messages fly to Japan, and the country takes on the colour of the trip](docs/opening.webp)

## Why

I wanted all my trips in one place: a globe with the photos, messages and notes from each of them. Filling that in by hand is a lot of work, and most of it is already written. You come home with maybe 800 photos. Maybe eleven of them you sent to somebody, with a few sentences. Spur assumes that those eleven are the ones you want to remember.

## How it works

You open an exported chat, or copy messages in WhatsApp Web and paste them. Spur looks at what you wrote yourself. From lines like "On the train, we are almost in Shizuoka" it works out where you were and when you came home, and it picks the messages that tell something. Each pick comes with a reason, and you can leave out what you don't want.

![What Spur found in the example chat, with a reason for the pick](docs/found.jpg)

Then you scroll through the trip. Page and map take on the light of the hour, worked out from the height of the sun, and the countries you went through take on the colour of the trip.

![A stop on a bike trip through Portugal](docs/trip.jpg)

A trip can be sent as a link, a short film or a postcard. The stamp on the postcard is a code that holds every stop and every word, 282 bytes for the example. This one is real, so point your phone at it:

<img src="docs/scan.jpg" alt="A postcard from Kyoto. Its stamp is a code that contains the trip" width="760">

The trip sits behind the `#` in the address, and browsers never send that part to a server.

Later the home page brings things back: a year ago today in Naples, or a place where it is about the same time right now as when you wrote from there.

![The home page a year after a trip to Naples](docs/home.jpg)

Spur reads exports from WhatsApp, Telegram, Instagram and Messenger. On Android you can share a chat straight to it. Photos can come with the chat or later. Phones remove the location before a web page gets a picture, so Spur sorts photos in by their time.

It also works without a chat. "Create a trip yourself" takes the places one after the other, by name or with a tap on the map, each with a date, text, photos and a voice note. Trips found in a chat can be edited in the same view.

![Four phone screens: the opening, the home page a year later, a stop in Kyoto, a trip somebody sent](docs/phone.jpg)

## How well it works

| | |
|---|---|
| Finding trips | 72 made-up trips were hidden among the real everyday messages of 24 people. Spur found all 72, 215 of their 216 stops and 81 % of their stories. |
| False alarms | 8 in 849 months of everyday messages with nothing hidden. At least one of them was a real trip to Japan. |
| Short chats | With a handful of pasted messages, 1 of 9 made-up trips came out right at first. After five rounds of fixes it was 7 of 8, in chats that nothing had been tuned for. |
| German words | In 39,447 spoken German sentences Spur was sure about 243 places, and all 243 exist. The first attempt had still turned "an Corona erkrankt" (down with Covid) into a trip to Corona, California. |
| Time | About 0.1 s for a chat with a few thousand messages |
| Privacy | A content security policy keeps the page from talking to other servers, and every click test fails if it tries. |

The everyday messages are the [NUS SMS Corpus](https://github.com/kite1988/nus-sms-corpus) (Chen and Kan, 2013), the German sentences come from [Common Voice](https://github.com/common-voice/common-voice), and the 243 places were checked by reading them. The hidden trips were made up, so Spur will miss more of the real ones. `node tools/measure.mjs` and `node tools/places.mjs` repeat both.

## Decisions

- Spur only reads your own messages. The other person never agreed to be in your diary. Their "How is Porto?" would be a good hint, but it stays unread.
- It uses rules and no AI model. That keeps the chat on the device, and every pick can be explained. Irony and dialect go over its head.
- When it is unsure about a short chat, it guesses and says so, because an empty page would probably end the visit. In 4 of 19 short chats without a trip the guess was wrong.
- There is no server and no account. Links never expire, but your phone and your laptop know nothing about each other.
- It never suggests messages about love, illness, quarrels or money, although some of the best stories are among them.
- It does not track you, so you get places and no line along the road.

## What I don't know yet

Nobody outside the project has used Spur. The biggest question is whether anybody exports a private chat because a page says that it stays in the browser. (You can check: switch off the internet, and it still works.) The second is whether they come back. If fewer than three in ten open their trip again after a week, the idea is wrong. And WhatsApp can change or remove its export at any time.

The next step is watching five people try it with their own chats. For that, the page "Behind Spur" in the menu counts five steps in the browser of whoever tests. They can copy them and send them by hand.

What may come after that, and why there are no accounts, is in [IDEAS.md](IDEAS.md).

## How it is built

There is no framework and no build step. Code, maps and fonts are about 380 KB together, the example photos come after that.

- `src/mentions.js` tells "landed in Lisbon" from "are you in Lisbon?", "mum is in Hamburg" and "nach Essen suchen" (Essen is a city, and German for food). `src/assemble.js` turns such hints into trips: "tomorrow to Matera" puts the next evening's story there, a train cannot reach Lagos in Nigeria, and a place you name every month is home. A test keeps 998 popular destinations in the right country, because Bali is also a town in India.
- `src/squeeze.js` packs a trip into its 282 bytes. It predicts each bit from what came before, after reading a page of travel talk. For texts this short it needs a third less than ZIP. `src/qr.js` writes the code. Locations are rounded to about 300 m.
- `src/paint.js` draws the globe for the page, the postcard and the film. It only computes the coast in view, about fifty times less work per frame on a slow phone. A test compares the result with the complete map, pixel by pixel.
- `src/fx.js` samples the letters of a message where they stand on the page and lets them fly to a place on the turning globe.

## Run it

```bash
npm start
```

Then open <http://localhost:8123>. What you add stays in your browser (IndexedDB), works offline and can be saved as a backup.

```bash
npm install
npm test
npm run e2e
```

`npm run e2e` clicks through the app in Chrome, on a large screen and on a phone. `BROWSER=firefox` and `BROWSER=webkit` try the others, and on GitHub all three run with every push. After changing a file, `npm run stamp` renews the offline version. A test reminds you.

| Files | |
|---|---|
| `src/chat.js`, `src/story.js`, `src/mentions.js`, `src/names.js`, `src/assemble.js`, `src/cluster.js` | From a chat or photos to trips. Pure functions, tested without a browser. |
| `src/read.js`, `src/drafts.js`, `src/river.js`, `src/fx.js` | Reading, watching, correcting, keeping |
| `src/link.js`, `src/squeeze.js`, `src/qr.js`, `src/share.js`, `src/postcard.js`, `src/film.js` | Sending |
| `src/globe.js`, `src/paint.js`, `src/earth.js`, `src/light.js`, `src/geo.js` | Camera, drawing, satellite view in WebGL2, sun and colours, time zones |
| `src/home.js`, `src/opening.js`, `src/now.js`, `src/trip.js`, `src/plan.js`, `src/write.js`, `src/about.js` | The views, `plan.js` for creating and editing a whole trip |
| `src/thread.js`, `src/towns.js` | The thread that links the stops on the page and on the map, and the names of towns around a trip |
| `src/state.js`, `src/storage.js`, `src/files.js`, `src/steps.js` | Data, saving, undo, backups |
| `src/tryout.js`, `src/tryoutdata.js` | The version for trying out, with made-up trips and a database of its own |
| `src/desktop.js` | The icon, when Spur is installed as an app from Claude |

## Known limits

- Exports differ by phone and language. German, English, iOS and US styles of WhatsApp are covered by tests with made-up data, Telegram, Instagram and Messenger only after their documented formats.
- Messages pasted from WhatsApp Web are read in the format that public tools describe. Nobody has tried it with a real account yet.
- iMessage and Signal have no export that Spur could read.
- Spur understands German and English messages.
- Safari deletes what a page has stored after seven days without a visit, unless the page is on the home screen. Spur says so and offers a backup.
- Satellite detail ends at about 540 m per pixel: bays, rivers and city outlines yes, streets no. Zooming to streets would need a foreign server that learns which places somebody looks at.
- Voice notes are limited to about one minute.

## Credits

- Everyday messages for measuring: Tao Chen and Min-Yen Kan (2013), [Creating a Live, Public Short Message Service Corpus: The NUS SMS Corpus](http://link.springer.com/article/10.1007%2Fs10579-012-9197-9). Not part of this repository.
- Satellite image: contains modified Copernicus Sentinel data 2019 (Sentinel-2 L2A 120m Mosaic, AWS Open Data), combined from eight to twelve days of the year to get rid of clouds, so it is always daytime there. Remote islands from single Sentinel-2 scenes of 2021 (Element 84, AWS Open Data). Polar regions: NASA Blue Marble. Sea floor and borders: Natural Earth.
- City lights on the night side of the map: points calculated from GeoNames population figures. Not a measurement.
- Example photos: Flickr, CC BY 2.0, compressed again and otherwise unchanged, authors named under each photo and in `src/sample.js`. The example trips are made up.
- Places: GeoNames (CC BY 4.0). Everyday words among place names: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0). Fonts: Funnel Display and Funnel Sans (OFL). Libraries: d3-geo, topojson-client, exifr.

An idea by Mick Kohler, built with Claude Code. Code licensed under [MIT](LICENSE); data, photos and fonts keep their own licences.

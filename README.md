# Spur

**You already wrote your travel diary. Spur finds it in your chats and puts it on a globe.** In English and German.

### [Open Spur →](https://mickkohler.github.io/spur/)

No account, no upload. It starts with an example, your own chat takes about a minute.

![Messages leave a chat, turn into light and land where they were written](docs/opening.webp)

## The bet

Journal apps ask you to write while you travel. The camera simply keeps everything. And afterwards nobody ever picks the good ones.

Out of eight hundred photos you sent maybe eleven, and a few sentences with them. At that moment you decided what was worth telling. **Sending is choosing.** Spur bets that this is your diary, and that it only needs to be found.

## What happens

|  |  |
|---|---|
| ![What was found, with a reason for each message](docs/found.jpg) | **1. Open a chat.** Export it from your phone, or simply copy the messages from WhatsApp Web and paste them. Spur reads them in your browser and looks at your own messages only. It works out where you were ("On the train, we are almost in Shizuoka"), when you were back home, and which messages tell something. Every suggestion comes with its reason. |
| ![A trip on the globe](docs/trip.jpg) | **2. Ride along.** One scroll moves the camera, the clock and the light. The colours come from the real height of the sun at that hour, so Kyoto at 05:48 looks like dawn. |
| ![A postcard whose stamp holds the whole trip](docs/stamp.jpg) | **3. Send it.** The stamp on the postcard *is* the trip: a code with every stop and every word, 282 bytes for the example. Scan it, and the trip opens. There is no server in between. Or send a link, or a film made on your device. Whoever gets a trip can keep it next to their own, with your name on it. Stamps are for collecting. |
| ![A year ago today in Naples](docs/home.jpg) | **4. Come back.** The home page reminds you of an anniversary, or of a place where it is about the same time right now as when you wrote from there. |

### Try the stamp

This postcard holds the whole example trip. Point your phone at it.

<img src="docs/scan.jpg" alt="A postcard from Kyoto. Its stamp is a code that contains the trip" width="760">

The trip sits behind the `#` in the address. Browsers never send that part to a server.

### What it reads

Exports from WhatsApp, Telegram, Instagram and Messenger, or messages pasted from WhatsApp Web. On Android you can share a chat straight to Spur. Photos join in, together with the chat or later. Phones remove the location before a web page gets the picture, so a photo finds its place by its time, next to what you wrote.

![Four phone screens: the opening, the home page a year later, a stop in Kyoto, a trip somebody sent](docs/phone.jpg)

## Measured

| Question | Result |
|---|---|
| Does it find a trip among everyday messages? | 72 of 72 hidden trips, 215 of 216 stops, 81 % of their stories |
| Does it invent trips? | 8 reported in 849 months of everyday life with nothing hidden. At least one was real: somebody actually went to Japan. |
| Does it take German words for places? | In 39,447 spoken German sentences it is sure about a place 243 times, and all 243 are names of places. The first run still turned "an Corona erkrankt" (down with Covid) into a trip to Corona, California. |
| Are a few pasted messages enough? | At first, hardly: 1 of 9 trips in made-up chats came out right. After five rounds of fixes it was 7 of 8, in a batch that nothing had been tuned for. |
| How long does it take? | About 0.1 s for a chat with a few thousand messages |
| Does anything leave the browser? | No. A content security policy forbids it, and every click test fails on any request that is not for Spur's own files. |

Everyday life is the [NUS SMS Corpus](https://github.com/kite1988/nus-sms-corpus) (Chen and Kan, 2013), real text messages from 46 people. The hidden trips are made up, so with real travellers Spur will miss more than this suggests. The German sentences come from [Common Voice](https://github.com/common-voice/common-voice), all 243 finds were checked by reading them. Repeat both with `node tools/measure.mjs` and `node tools/places.mjs`.

## Decisions, and what they cost

| Decision | Why | Price |
|---|---|---|
| Only your own messages | The other person never agreed to be in your diary. | "How is Porto?" would have been a good hint. Spur looks away. |
| Rules instead of AI | The chat stays on the device, and every pick can be explained. | Irony and dialect are lost on it. |
| A guess beats an empty page | Whoever pastes ten messages and gets nothing is probably gone. | In 4 of 19 short chats without a trip, Spur guesses one. It says that it is a guess. |
| No server, no account | Nothing to leak, nothing to pay, links never expire. | Phone and laptop know nothing about each other. |
| No GPS in the background | It costs battery and trust, and you would have to think of it beforehand. | Stops instead of a line along the road. |
| Never suggest love, illness, quarrels or money | A diary should not ambush anybody. | Some of the best stories are among them. |
| Deleting waits seven seconds | A memory cannot be re-created. | None so far. |

## Not proven yet

Nobody outside the project has tested Spur. These are the assumptions, riskiest first:

1. **Trust.** Does anybody export a private chat because a page says that it stays in the browser? The page offers proof: switch off the internet, it still works.
2. **Value.** Does somebody keep their first trip and open it again a week later? If fewer than three in ten do, the idea is wrong.
3. **Access.** WhatsApp can change its export at any time. With advanced chat privacy switched on, it is already gone. Pasting from WhatsApp Web is the second way in, but only brings along what somebody selects.

The next step is five people, one chat each, and watching without helping. For that, the page ["Behind Spur"](https://mickkohler.github.io/spur/) (in the menu) counts five steps in the browser of whoever tests. They can copy them and send them by hand. Nothing is collected.

**North star:** trips opened again more than seven days after they were made.
**Guardrails:** time from file to first kept trip, share of suggestions that people take out.

## Under the hood

- **Places without tracking.** `src/mentions.js` tells "landed in Lisbon" from "are you in Lisbon?", "mum is in Hamburg" and "nach Essen suchen" (Essen is a city, and German for food). `src/assemble.js` turns such signs into stays and trips: "tomorrow to Matera" places the next evening's story there, a train cannot reach Lagos in Nigeria, and a place you name every month is home. A test keeps 998 popular destinations in the right country, because Bali is also a town in India.
- **A trip in 282 bytes.** `src/squeeze.js` predicts each bit from what came before, having read a page of travel talk first. For such short texts it needs a third less than ZIP. `src/qr.js` writes the code itself, `src/link.js` the format. Locations are rounded to about 300 m.
- **Words turn into light.** `src/fx.js` samples the letters of a message as they are laid out on the page and lets them fly to a point on the turning globe.
- **One painter, three stages.** `src/paint.js` draws the globe for the page, the postcard and the film. It only computes the coast in view, about fifty times less work per frame on a slow phone. A test compares it with the complete map, pixel by pixel.
- **No build step, no framework.** Modules as the browser loads them, four small libraries. Code, maps and fonts together are about 380 KB on the way to you, the example photos come after that.

## Run it

```bash
npm start
```

Then open <http://localhost:8123>. Everything you add stays in your browser (IndexedDB), works offline and can be saved as a backup.

```bash
npm install
npm test
npm run e2e
```

`npm run e2e` clicks through the app on a large screen and on a phone, in Chrome. `BROWSER=firefox` and `BROWSER=webkit` try the others, on GitHub all three run with every push. After changing a file, `npm run stamp` renews the offline version; a test reminds you.

| Files | Job |
|---|---|
| `src/chat.js`, `src/story.js`, `src/mentions.js`, `src/names.js`, `src/assemble.js`, `src/cluster.js` | From a chat or photos to trips. Pure functions, tested without a browser. |
| `src/read.js`, `src/drafts.js`, `src/river.js`, `src/fx.js` | Reading, watching, correcting, keeping |
| `src/link.js`, `src/squeeze.js`, `src/qr.js`, `src/share.js`, `src/postcard.js`, `src/film.js` | Sending |
| `src/globe.js`, `src/paint.js`, `src/earth.js`, `src/light.js`, `src/geo.js` | Camera, drawing, satellite view in WebGL2, sun, time zones |
| `src/home.js`, `src/opening.js`, `src/now.js`, `src/trip.js`, `src/write.js`, `src/about.js` | The views |
| `src/state.js`, `src/storage.js`, `src/files.js`, `src/steps.js` | Data, saving, undo, backups |

## Known limits

- Exports differ by phone and language. German, English, iOS and US styles of WhatsApp are covered by tests with made-up data, Telegram, Instagram and Messenger only after their documented formats.
- Messages pasted from WhatsApp Web are read in the format that public tools describe. Nobody has tried it with a real account yet.
- iMessage and Signal have no export that Spur could read.
- Spur understands German and English messages.
- Safari deletes what a page has stored after seven days without a visit, unless the page is on the home screen. Spur says so and offers a backup.
- Satellite detail ends at about 1.6 km per pixel: fjords yes, streets no.
- Voice notes are limited to about one minute.

## Credits

- Everyday messages for measuring: Tao Chen and Min-Yen Kan (2013), [Creating a Live, Public Short Message Service Corpus: The NUS SMS Corpus](http://link.springer.com/article/10.1007%2Fs10579-012-9197-9). Not part of this repository.
- Satellite image: contains modified Copernicus Sentinel data 2019 (Sentinel-2 L2A 120m Mosaic, AWS Open Data), combined from several dates to reduce clouds. Polar regions: NASA Blue Marble. Sea floor and borders: Natural Earth.
- City lights at night: NASA image, sharpened with points calculated from GeoNames population figures. Not a measurement.
- Example photos: Flickr, CC BY 2.0, compressed again and otherwise unchanged, authors named under each photo and in `src/sample.js`. The example trips are made up.
- Places: GeoNames (CC BY 4.0). Everyday words among place names: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0). Fonts: Funnel Display and Funnel Sans (OFL). Libraries: d3-geo, topojson-client, exifr.

An idea by Mick Kohler, built with Claude Code. Code licensed under [MIT](LICENSE); data, photos and fonts keep their own licences.

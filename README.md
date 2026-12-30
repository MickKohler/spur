# Spur

**A travel journal on a globe that builds itself from your photos and chats.** In English and German.

### [Open Spur →](https://mickkohler.github.io/spur/)

No login. It opens with example trips; anything you add stays in your browser.

![A trip through Japan at night, satellite view](docs/trip-night.jpg)

## The problem

Almost everyone wants to remember their trips. Almost nobody keeps a diary on the road. But the most honest entries already exist: they are the messages you sent to friends and family. They are just buried in a chat, without a place.

**The idea:** drop in your photos and a WhatsApp export. Photos know where and when. Messages know what it felt like. Spur puts both on the map, in the right spot, at the right hour.

|  |  |
|---|---|
| ![Start page](docs/home.jpg) | ![Choosing messages from a chat](docs/chat.jpg) |
| ![A postcard made from a moment](docs/postcard.jpg) | ![Phone view](docs/phone.jpg) |

## What it does

- **Read photos.** Place and time come from the files. They become moments, moments become trips.
- **Read a chat.** Spur suggests what sounds like an experience and skips "ok", links and rent. You tick what stays. Voice notes and shared locations come along.
- **Ride along.** Scroll or pull the sun, and fly the route. Globe and page take on the real daylight of that moment.
- **Map or satellite.** A colourful map, or a cloud-reduced image of the Earth built from Sentinel-2 data.
- **Private by default.** Every moment is shared one by one, or never.
- **Postcards.** Any moment becomes an image to send.

## Product decisions

| Decision | Why |
|---|---|
| Only your own messages are ever suggested or stored | The other person never agreed to be in your diary. |
| Rules instead of AI for picking messages | The chat never leaves the browser, and every pick can be explained (`src/chat.js`, `score`). |
| No GPS tracking | It costs battery and trust. The photos already know the way. |
| No likes, no followers | They turn a diary into a stage. |
| Deleting waits seven seconds | A memory cannot be re-created, so there is an undo instead of an "Are you sure?" |

**Hypothesis, not yet tested with users:** someone with photos and a chat export has a journal they want to look at again in under two minutes.
**North star:** trips opened again more than seven days after they were made.
**Guardrails:** time from import to first finished trip; share of suggested messages that people untick.

## Design

- One scroll moves everything. Cards glide past, and the camera, the clock and the light follow along.
- All colours come from the calculated height of the sun, so every card has the light of its own hour.
- The slider at the bottom is that sun. It sets and turns into a moon as the trip goes on.
- Writing is a sentence ("I was in … on … on the trip …"), not a form.
- A photo you tap flies to its place in the next view instead of jumping.
- Checked with axe for WCAG AA. Motion is off for people who ask their system for less of it.

The first version looked like a printed travel poster. It is still in the history of `main`.

## Run it

No build step, no account, no tracking.

```bash
npm start
```

Then open <http://localhost:8123>. A self-hosted copy keeps everything in your browser (IndexedDB), works offline and can save backups. Sharing with other people currently only works in the version on claude.ai.

```bash
npm install
npm test
npm run e2e
```

## Code

| File | Job |
|---|---|
| `src/state.js` | Data model and what is visible to whom |
| `src/storage.js` | claude.ai database or IndexedDB, undo, backups |
| `src/globe.js`, `src/earth.js` | Camera and drawing, satellite globe in WebGL2 |
| `src/light.js`, `src/geo.js` | Sun, colours, distances, time zones |
| `src/chat.js`, `src/match.js`, `src/cluster.js` | WhatsApp parser, matching, photos to trips |
| `src/motion.js` | Photos that fly between views |
| `src/home.js`, `src/trip.js`, `src/write.js`, `src/chatimport.js`, `src/postcard.js` | The views |

## Known limits

- Satellite detail ends at about 1.6 km per pixel: fjords yes, streets no.
- WhatsApp export formats differ by phone and language. German, English, iOS and US styles are covered by tests with made-up data.
- Photos sent through messengers usually lose their location. Use the originals.
- Voice notes are limited to about one minute.

## Credits

- Satellite image: contains modified Copernicus Sentinel data 2019 (Sentinel-2 L2A 120m Mosaic, AWS Open Data), combined from several dates to reduce clouds. Polar regions: NASA Blue Marble. Sea floor and borders: Natural Earth.
- City lights at night: NASA image, sharpened with points calculated from GeoNames population figures. Not a measurement.
- Example photos: Flickr, CC BY 2.0, authors named under each photo and in `src/sample.js`. The example trips are made up.
- Places: GeoNames (CC BY 4.0). Fonts: Funnel Display and Funnel Sans (OFL). Libraries: d3-geo, topojson-client, exifr.

Built with Claude Code. Code licensed under [MIT](LICENSE); data, photos and fonts keep their own licences.

# Spur

Ein Reisetagebuch auf einem Globus, das sich aus Fotos und Chats selbst zusammensetzt.

**Problem:** Fast alle wollen sich an Reisen erinnern, kaum jemand schreibt unterwegs Tagebuch. Die ehrlichsten Einträge gibt es aber schon: als Nachrichten an Freunde und Familie.

**Hypothese:** Wer seine eigenen Fotos und Chats einliest, hat in unter zwei Minuten ein Tagebuch, das er sich wieder ansieht. (Noch nicht mit Nutzern geprüft.)

**North Star:** Reisen, die nach mehr als sieben Tagen noch einmal geöffnet werden.
**Leitplanken:** Zeit vom Import bis zur ersten fertigen Reise; Anteil vorgeschlagener Nachrichten, die jemand abwählt.

## Entscheidungen
- **Nur eigene Nachrichten.** Texte anderer werden nie vorgeschlagen oder gespeichert. Sie haben nicht zugestimmt.
- **Privat ist Standard.** Jeder Moment wird einzeln freigegeben.
- **Regeln statt KI bei der Auswahl.** Der Chat verlässt den Browser nicht, und jede Auswahl ist erklärbar (`chat.js`, `score`).
- **Licht als Gestaltung.** Farben folgen dem berechneten Sonnenstand von Ort und Zeit.

## Gestrichen
- Automatisches GPS-Tracking: kostet Akku und Vertrauen, die Fotos kennen den Weg schon.
- Likes und Follower: machen aus einem Tagebuch eine Bühne.

## Gestaltung
- Der Inhalt bestimmt das Layout: Mit Foto führt das Bild, ohne Foto wird der Text groß.
- Ortsnamen füllen immer die ganze Spalte, wie auf Reiseplakaten. Einträge stehen als Logbuch mit Uhrzeit.
- Schreiben ist ein Satz („Ich war in … am … auf der Reise …“), kein Formular.
- Das Zeitband unten zeigt die berechneten Himmelsfarben der ganzen Reise.

## Technik
Statische Seite ohne Build. Auf claude.ai speichert sie in dessen Datenbank, überall sonst in IndexedDB im Browser (dann ohne Teilen).
Start: `python3 -m http.server` im Ordner.
`earth.js` zeichnet die Satellitenkugel in WebGL2: Grundbild plus Kacheln, rund 1,6 km pro Pixel.

## Quellen
- Satellitenbild: enthält veränderte Copernicus-Sentinel-Daten 2019 (Sentinel-2 L2A 120m Mosaic, AWS Open Data). Aus mehreren Aufnahmen je Ort zusammengesetzt, um Wolken zu verringern. Polgebiete: NASA Blue Marble. Meeresboden und Grenzen: Natural Earth.
- Nachtlichter: NASA-Nachtbild, geschärft mit berechneten Lichtpunkten aus GeoNames-Einwohnerzahlen. Keine Messung.
- Beispielfotos: Flickr, CC BY 2.0, Urheber stehen unter jedem Bild und in `sample.js`.
- Orte: GeoNames über all-the-cities.

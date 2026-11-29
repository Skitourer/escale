<img src="icon.svg" alt="" width="72" align="right">

# Escale

[Français](README.fr.md)

**Plan a train journey, simply, and stop wherever you like.**

Escale finds trains between two cities and lets you add stopovers: a night in
Frankfurt, a 4-hour break in Munich. For travellers who prefer the train to the plane and
find multi-country trips hard to plan. Simple by default, with options to turn on when a
journey needs them. It works wherever Transitous has timetables, around the world; the
map opens on Europe, where coverage is best for now.

👉 **[Open the app](https://skitourer.github.io/escale/)**

<p>
  <img src="docs/screenshot-en-results.png" alt="Itineraries for each segment, with a 'Stop here' button on transfer stations" width="45%">
  <img src="docs/screenshot-en-timeline.png" alt="Day-by-day timeline of a journey with a night in Munich" width="45%">
</p>

An installable web app (PWA) with no server: it calls the open
[Transitous](https://transitous.org) API directly (MOTIS routing over the open GTFS/NeTEx data
of transport operators). Available in 15 languages: English, French, German, Spanish,
Italian, Polish, Dutch, Portuguese, Romanian, Czech, Swedish, Greek, Ukrainian, Arabic and
Chinese.

## Features

- Station search with suggestions, including "Paris (all stations)" for cities with
  several main-line stations; cities are also found by their usual name ("Rome" for
  Roma).
- Favourite stations (the star in a field) and recent ones, offered when a field is
  touched before typing.
- Departure or arrival from **my location** (the crosshair in each field) or from **a
  point tapped on the map**: the nearest station is chosen.
- Stopovers added **before** searching ("Add a stopover") or **after** ("Stop here" on a
  transfer station, an intermediate stop or a point on the map).
- A stopover can have up to three possible cities ("a night in Munich or Berlin"): each
  is searched and the one reaching the next point first is kept, the others a tap away.
- For each stopover: a night there (leave the next day at a chosen time), a 2 to 24-hour
  break, or just passing through.
- Search chained segment by segment: choosing another train re-plans the rest.
- Warning on long waits at a station (over 90 minutes); a night on a platform comes
  with a button to spend it in town instead.
- Each operator's name links to where its tickets are sold.
- Map of the actual train routes, coloured by train type, with an optional layer of
  railway lines (OpenRailwayMap).
- Day-by-day journey timeline, with the journey's emissions compared with plane and car
  (order of magnitude, ADEME Impact CO2 factors).
- Journeys saved on the device with their trains, readable offline; shared by link, or
  added to any calendar (.ics file: each train, night and break).
- Station names of Japan, China, Korea and Taiwan, and Japanese train names, shown in
  the app's language with the original:
  "Ōji (王子)", "Limited Express Azusa (特急あずさ) 5"; Cyrillic, Greek, Georgian and
  Armenian names spelled in Latin letters: "Kyiv-Pasazhyrskyi (Київ-Пасажирський)";
  Korean trains and operators too: "KTX-Sancheon 317", "Korail".
- "Covered countries" box: a map and the list of countries where Transitous has
  timetables.
- "About and credits" box: Escale is only an interface to
  [Transitous](https://transitous.org/), which does the real work.
- Options: trains only, minimum transfer time, maximum number of transfers.
- Travel with a **bike** (each train says whether it takes bikes) or with **reduced mobility**
  (step-free transfers, 30-minute connections, warning on trains flagged not accessible).
  Off by default, remembered on the device. Night trains can be preferred, and operators
  avoided.

## Quick start

```bash
npm ci                            # development tools (Node 22)
npx playwright install chromium   # browser for end-to-end tests
npm start                         # http://localhost:8000
npm run check                     # format, types, unit and end-to-end tests
```

Without installing anything: `python3 -m http.server 8000`.

## Documentation

- [Contributing](CONTRIBUTING.md), including translations.
- [Security policy](SECURITY.md).
- [Visual identity](docs/brand.md): mark, colours, icons (`npm run icons`).
- Decisions: [tooling](docs/adr/0001-javascript-tooling.md),
  [continuous integration](docs/adr/0002-continuous-integration.md),
  [ES modules](docs/adr/0003-es-modules.md),
  [internationalisation](docs/adr/0004-internationalisation.md),
  [travel modules](docs/adr/0005-travel-modules.md),
  [all stations](docs/adr/0006-all-stations.md),
  [covered countries map](docs/adr/0007-coverage-map.md),
  [station names](docs/adr/0008-station-names.md),
  [carbon comparison](docs/adr/0009-carbon.md).
- Publishing: GitHub Pages from `main` (Settings → Pages → Deploy from branch → `main` /
  root). The app can then be installed from the phone's browser ("Add to Home Screen").
- `npm run screenshot -- <language>` regenerates the screenshots with fictitious
  timetables.
- `npm run station-names -- <jp|cn|kr|tw>` refreshes a country's station names from
  Wikidata.
- The `Refresh data` workflow runs both commands monthly and opens a pull request when
  the data changed.
- `npm run coverage` refreshes the covered countries from Transitous' feed definitions.

## Stability

Since version 1.0, share links, saved journeys and the preferences kept on the device
keep working across updates; a change that would break them means a version 2.

## Limits

- No prices or booking: no open source provides them.
- Rail coverage depends on the data each country publishes; some cross-border trains may
  be missing.
- The Transitous API is free for open-source, non-commercial projects, on a best-effort
  basis ([terms](https://transitous.org/api/)).

## Privacy

- No account, no tracking, no analytics; saved journeys, favourite and recent stations
  stay on the device.
- Searches go straight from the browser to the Transitous API; the page also loads map
  tiles from OpenStreetMap, Leaflet from cdnjs and, when the "Railways" layer is on,
  railway tiles from OpenRailwayMap. Fonts are served by the app itself.
- Your location is read only when you tap the crosshair, sent once to Transitous as a
  box of about 10 km to find the nearest station, and never stored.

## Ideas

- Couchette and sleeper details, when operators publish them.

## Licence

MIT. Developed with the help of Claude (Anthropic). Timetables © Transitous contributors
and operators; map © OpenStreetMap contributors.

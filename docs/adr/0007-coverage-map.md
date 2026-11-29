# ADR 0007: Covered countries map

[Français](0007-coverage-map.fr.md) · Status: accepted · Date: 2026-11-29

## Context

Travellers should know where Escale can find trains. Transitous publishes no coverage
API, but its feed definitions (one file per country or region, CC0) list every data
source, with disabled ones marked.

## Decision

- `npm run coverage` (by hand, now and then) reads the feed definitions on GitHub and
  writes `data/coverage.json`: the countries with at least one timetable source in use
  (GTFS or NeTEx; realtime, bike sharing and disabled sources ignored; `eu.json`, the
  pan-European operators, is no country). The generation date is shown to users.
- It also writes `data/countries.json`: Natural Earth 1:110m outlines (public domain),
  reduced to the ISO code and coordinates rounded to 0.01° (159 kB, 48 kB compressed).
- A "Covered countries" box draws them with Leaflet, without tiles, covered countries
  coloured; country names come from the browser (`Intl.DisplayNames`), in every language
  for free. Files are fetched on first opening and cached offline by the service worker.
- The box says that coverage is not always complete and links to Transitous' sources
  page.

## Consequences

- Two committed data files to refresh; a stale list only lags behind Transitous.
- "Covered" means "has timetables", not "all trains": a country may share only city
  transport.
- Microstates (Monaco, Andorra…) have no outline at this scale; they are in the list.

## Rejected alternatives

- Fetching the feed definitions from the browser: 170 requests to GitHub per opening.
- Finer outlines (1:50m): about 4 MB for little gain on a small map.

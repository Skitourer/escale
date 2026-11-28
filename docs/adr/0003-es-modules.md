# ADR 0003: ES modules without a bundler

[Français](0003-es-modules.fr.md) · Status: accepted · Date: 2026-11-28

## Context

All the code was one inline script in `index.html`: impossible to type-check or unit-test.

## Decision

- Native ES modules in `src/`, loaded with `<script type="module">`; styles in
  `styles.css`. No bundler: the files on GitHub Pages are the files in the repository.
- Pure business logic (time zones, stays, itinerary choice, polylines, share links, API
  URLs) lives in modules without DOM access, unit-tested with an 80 % coverage floor.
- Leaflet stays a global script from cdnjs, typed with `@types/leaflet`.
- Saved journeys and share links keep their format (`points`, `stays`, `"nuit"`), so
  existing links keep working; a unit test checks the encoding against the first version.

## Consequences

- A few more HTTP requests on first load; HTTP/2 and the service worker cache make it
  negligible for this size. Each new file must be added to `SHELL` in `sw.js`.

## Rejected alternatives

- Vite or esbuild: a build step for no measurable gain at this size; revisit if the app
  needs dependencies from npm at runtime.

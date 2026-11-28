# ADR 0001: JavaScript tooling

[Français](0001-javascript-tooling.fr.md) · Status: accepted · Date: 2026-11-28

## Context

Escale is a static PWA with no build step. `AGENTS.md` requires prettier, `tsc --checkJs`
in strict mode, vitest, Playwright, and gitleaks in a pre-commit hook.

## Decision

- npm manages **development tools only**; the app is still served as is, nothing from
  `node_modules` reaches users. Exact versions and a lockfile; Node 22 (`.node-version`).
- TypeScript 6.0, the last compiler written in JavaScript, with two configurations: DOM
  for app and tests (`tsconfig.json`), WebWorker for `sw.js` (`tsconfig.sw.json`).
- Playwright runs offline: a fixture serves Leaflet 1.9.4 from `node_modules` and blocks
  every other external request. Projects: Pixel 7 (mobile first) and Desktop Chrome.
- A small Node static server (`scripts/serve.js`) for `npm start` and Playwright, so
  commands work the same on Windows and Linux.
- pre-commit (run with `uvx`) for gitleaks, prettier and type checking.

## Consequences

- The inline script of `index.html` is not type-checked or unit-tested until it is split
  into ES modules (roadmap v0.2, item 3); vitest passes with no tests until then. Done in
  [ADR 0003](0003-es-modules.md).
- npm 10 fails to resolve vitest's optional peers when adding packages; use
  `npx npm@11 install` to add dependencies. `npm ci` works with npm 10.

## Rejected alternatives

- ESLint: not needed for now (`AGENTS.md`).
- TypeScript 7 (native port): too recent for JSDoc checking; revisit later.
- husky or lefthook: pre-commit runs gitleaks from its official hook.
- `python -m http.server` for tests: not available under that name everywhere.

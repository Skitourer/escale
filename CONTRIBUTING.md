# Contributing

[Français](CONTRIBUTING.fr.md)

Thanks for your interest in Escale. Agent and contributor conventions live in
[AGENTS.md](AGENTS.md); this page is the short version.

## Run locally

Requires Node 22 and [uv](https://docs.astral.sh/uv/) (for pre-commit).

```bash
npm ci                            # development tools
npx playwright install chromium   # browser for end-to-end tests
npm start                         # then open http://localhost:8000
uvx pre-commit install            # hooks: gitleaks, prettier, type check
```

Before opening a pull request, run `npm run check` (format, types, unit and end-to-end
tests, including an accessibility audit with axe: WCAG 2.1 AA, both themes and
right-to-left). Tooling choices: [ADR 0001](docs/adr/0001-javascript-tooling.md).

## Workflow

1. Open or pick an issue with clear acceptance criteria.
2. Create a short branch named `<type>/<short-description>` (e.g. `fix/stopover-date`).
3. Write commits with [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `ci`, `build`, `chore`).
4. Open a pull request against `main`: one topic, `Closes #<issue>`, why, what was
   verified, what a human must test. PRs are squash-merged.

## Rules

- Code, comments, commits and PRs in English. User-facing texts are never hard-coded:
  they live in `locales/` (see Translations below).
- Use the glossary in [AGENTS.md](AGENTS.md) (journey, stopover, stay, segment…).
- Keep requests to the Transitous API user-triggered; no scraping.
- Never commit secrets or personal data; tests and examples use fictitious data.

## Translations

Escale is available in 15 languages. Each one is a file in `locales/` (i18next JSON v4;
English, `en.json`, is the source). To fix a translation, edit the file and open a pull
request; `npm test` checks that every key, plural form, `{{placeholder}}` and HTML tag of
the English source is present. Native speakers' reviews are very welcome: apart from
French, translations were written with an AI assistant.

To add a language: copy `en.json`, translate it, add the language to `LANGUAGES` in
`src/i18n.js` and to `SHELL` in `sw.js`.

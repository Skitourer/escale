# Contributing

[Français](CONTRIBUTING.fr.md)

Thanks for your interest in Escale. Agent and contributor conventions live in
[AGENTS.md](AGENTS.md); this page is the short version.

## Run locally

```bash
python -m http.server 8000   # then open http://localhost:8000
```

## Workflow

1. Open or pick an issue with clear acceptance criteria.
2. Create a short branch named `<type>/<short-description>` (e.g. `fix/stopover-date`).
3. Write commits with [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `ci`, `build`, `chore`).
4. Open a pull request against `main`: one topic, `Closes #<issue>`, why, what was
   verified, what a human must test. PRs are squash-merged.

## Rules

- Code, comments, commits and PRs in English; user-facing texts in French for now
  (moving to translation resources is planned).
- Use the glossary in [AGENTS.md](AGENTS.md) (journey, stopover, stay, segment…).
- Keep requests to the Transitous API user-triggered; no scraping.
- Never commit secrets or personal data; tests and examples use fictitious data.

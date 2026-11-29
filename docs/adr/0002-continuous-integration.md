# ADR 0002: Continuous integration and releases

[Français](0002-continuous-integration.fr.md) · Status: accepted · Date: 2026-11-28

## Context

`AGENTS.md` requires CI running the same checks as local tools, a full-history secret
scan, static security analysis, weekly grouped dependency updates, and release-please
with a dedicated bot identity.

## Decision

- `ci.yml` on every pull request and on `main`: format, types, unit tests,
  `npm audit`; end-to-end tests (offline Chromium); gitleaks on the full history
  (official Docker image).
- `codeql.yml`: JavaScript/TypeScript and Actions, on pull requests, `main` and weekly.
- Dependabot: npm and GitHub Actions, weekly, one grouped PR each.
- Actions pinned by commit SHA (version in a comment); Dependabot keeps them current.
- Workflows get a read-only token; jobs that need more declare it.
- `release-please.yml` uses a token from a dedicated GitHub App, so release PRs trigger
  CI and the default token never needs write access. The job is skipped until the app
  exists.
- `refresh-data.yml` (added 2026-11-29) reuses that app once a month to regenerate
  `data/` (`npm run coverage`, `npm run station-names`) and open a pull request when it
  changed; a country failing does not stop the others.

## Consequences

Setting up the release bot (once): create a GitHub App owned by the account
(Settings → Developer settings → GitHub Apps), no webhook, permissions _Contents_ and
_Pull requests_ read and write, install it on this repository only. Then, in the
repository: variable `RELEASE_APP_CLIENT_ID` and secret `RELEASE_APP_PRIVATE_KEY`.

## Rejected alternatives

- `GITHUB_TOKEN` for release-please: its PRs do not trigger CI, and it would require
  letting Actions create pull requests.
- gitleaks GitHub Action: the Docker image is enough and needs no licence key.

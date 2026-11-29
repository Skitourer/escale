# ADR 0002 : intégration continue et releases

[English](0002-continuous-integration.md) · Statut : acceptée · Date : 2026-11-28

## Contexte

`AGENTS.md` impose une CI qui lance les mêmes vérifications que les outils locaux, une
recherche de secrets sur tout l'historique, une analyse de sécurité statique, des mises à
jour de dépendances groupées chaque semaine, et release-please avec une identité de bot
dédiée.

## Décision

- `ci.yml` sur chaque pull request et sur `main` : formatage, types, tests unitaires,
  `npm audit` ; tests de bout en bout (Chromium hors ligne) ; gitleaks sur tout
  l'historique (image Docker officielle).
- `codeql.yml` : JavaScript/TypeScript et Actions, sur les pull requests, `main` et
  chaque semaine.
- Dependabot : npm et GitHub Actions, chaque semaine, une PR groupée pour chacun.
- Actions épinglées par SHA de commit (version en commentaire) ; Dependabot les tient à
  jour.
- Les workflows reçoivent un jeton en lecture seule ; les jobs qui ont besoin de plus le
  déclarent.
- `release-please.yml` utilise un jeton d'une GitHub App dédiée : les PR de release
  déclenchent la CI et le jeton par défaut n'a jamais besoin d'écrire. Le job est ignoré
  tant que l'app n'existe pas.
- `refresh-data.yml` (ajouté le 2026-11-29) réutilise cette app une fois par mois pour
  régénérer `data/` (`npm run coverage`, `npm run station-names`) et ouvrir une pull
  request s'il y a des changements ; un pays en échec n'arrête pas les autres.

## Conséquences

Mise en place du bot de release (une fois) : créer une GitHub App sur le compte
(Settings → Developer settings → GitHub Apps), sans webhook, permissions _Contents_ et
_Pull requests_ en lecture et écriture, installée sur ce seul dépôt. Puis, dans le
dépôt : variable `RELEASE_APP_CLIENT_ID` et secret `RELEASE_APP_PRIVATE_KEY`.

## Alternatives écartées

- `GITHUB_TOKEN` pour release-please : ses PR ne déclenchent pas la CI, et il faudrait
  autoriser Actions à créer des pull requests.
- Action GitHub de gitleaks : l'image Docker suffit et ne demande pas de clé de licence.

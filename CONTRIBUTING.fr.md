# Contribuer

[English](CONTRIBUTING.md)

Merci de votre intérêt pour Escale. Les conventions des agents et contributeurs sont dans
[AGENTS.md](AGENTS.md) ; cette page en est la version courte.

## Lancer en local

```bash
python -m http.server 8000   # puis ouvrir http://localhost:8000
```

## Méthode de travail

1. Ouvrir ou choisir un ticket avec des critères d'acceptation clairs.
2. Créer une branche courte nommée `<type>/<description-courte>` (ex. `fix/stopover-date`).
3. Rédiger les commits en [Conventional Commits](https://www.conventionalcommits.org/fr/)
   (`feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `ci`, `build`, `chore`).
4. Ouvrir une pull request vers `main` : un seul sujet, `Closes #<ticket>`, pourquoi, ce
   qui a été vérifié, ce qu'un humain doit tester. Les PR sont fusionnées en squash.

## Règles

- Code, commentaires, commits et PR en anglais ; textes de l'interface en français pour
  l'instant (passage à des ressources de traduction prévu).
- Utiliser le glossaire d'[AGENTS.md](AGENTS.md) (voyage, étape, séjour, tronçon…).
- Les requêtes à l'API Transitous restent déclenchées par l'utilisateur ; pas d'aspiration.
- Ne jamais committer de secrets ni de données personnelles ; tests et exemples utilisent
  des données fictives.

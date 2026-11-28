# ADR 0001 : outillage JavaScript

[English](0001-javascript-tooling.md) · Statut : acceptée · Date : 2026-11-28

## Contexte

Escale est une PWA statique, sans étape de build. `AGENTS.md` impose prettier,
`tsc --checkJs` en mode strict, vitest, Playwright, et gitleaks en hook pre-commit.

## Décision

- npm ne gère **que les outils de développement** ; l'appli est toujours servie telle
  quelle, rien de `node_modules` n'arrive aux utilisateurs. Versions exactes et lockfile ;
  Node 22 (`.node-version`).
- TypeScript 6.0, dernier compilateur écrit en JavaScript, avec deux configurations : DOM
  pour l'appli et les tests (`tsconfig.json`), WebWorker pour `sw.js` (`tsconfig.sw.json`).
- Playwright fonctionne hors ligne : une fixture sert Leaflet 1.9.4 depuis `node_modules`
  et bloque toute autre requête externe. Projets : Pixel 7 (mobile d'abord) et Desktop
  Chrome.
- Un petit serveur statique Node (`scripts/serve.js`) pour `npm start` et Playwright, pour
  que les commandes marchent pareil sous Windows et Linux.
- pre-commit (lancé avec `uvx`) pour gitleaks, prettier et la vérification des types.

## Conséquences

- Le script inline d'`index.html` n'est ni vérifié par TypeScript ni testé unitairement
  tant qu'il n'est pas découpé en modules ES (feuille de route v0.2, point 3) ; vitest
  passe sans tests d'ici là. Fait dans [ADR 0003](0003-es-modules.fr.md).
- npm 10 échoue à résoudre les peers optionnels de vitest lors d'un ajout de paquet ;
  utiliser `npx npm@11 install` pour ajouter des dépendances. `npm ci` fonctionne avec
  npm 10.

## Alternatives écartées

- ESLint : pas nécessaire pour l'instant (`AGENTS.md`).
- TypeScript 7 (portage natif) : trop récent pour la vérification JSDoc ; à revoir.
- husky ou lefthook : pre-commit lance gitleaks depuis son hook officiel.
- `python -m http.server` pour les tests : pas disponible sous ce nom partout.

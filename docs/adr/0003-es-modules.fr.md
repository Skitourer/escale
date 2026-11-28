# ADR 0003 : modules ES sans bundler

[English](0003-es-modules.md) · Statut : acceptée · Date : 2026-11-28

## Contexte

Tout le code tenait dans un script inline d'`index.html` : impossible à vérifier par
TypeScript ou à tester unitairement.

## Décision

- Modules ES natifs dans `src/`, chargés par `<script type="module">` ; styles dans
  `styles.css`. Pas de bundler : les fichiers publiés sur GitHub Pages sont ceux du
  dépôt.
- La logique métier pure (fuseaux horaires, séjours, choix du trajet, tracés, liens de
  partage, URL de l'API) vit dans des modules sans accès au DOM, testés unitairement
  avec un plancher de couverture de 80 %.
- Leaflet reste un script global chargé depuis cdnjs, typé avec `@types/leaflet`.
- Les voyages enregistrés et les liens de partage gardent leur format (`points`,
  `stays`, `"nuit"`) : les liens existants continuent de marcher ; un test unitaire
  compare l'encodage avec la première version.

## Conséquences

- Quelques requêtes HTTP de plus au premier chargement ; négligeable à cette taille
  grâce à HTTP/2 et au cache du service worker. Chaque nouveau fichier doit être ajouté
  à `SHELL` dans `sw.js`.

## Alternatives écartées

- Vite ou esbuild : une étape de build sans gain mesurable à cette taille ; à revoir si
  l'appli a besoin de dépendances npm à l'exécution.

# ADR 0007 : carte des pays couverts

[English](0007-coverage-map.md) · Statut : acceptée · Date : 2026-11-29

## Contexte

Les voyageurs doivent savoir où Escale peut trouver des trains. Transitous ne publie pas
d'API de couverture, mais ses définitions de sources (un fichier par pays ou région, CC0)
listent chaque source de données, celles désactivées étant signalées.

## Décision

- `npm run coverage` (à la main, de temps en temps) lit les définitions de sources sur
  GitHub et écrit `data/coverage.json` : les pays ayant au moins une source d'horaires en
  service (GTFS ou NeTEx ; temps réel, vélos en libre-service et sources désactivées
  ignorés ; `eu.json`, les opérateurs paneuropéens, n'est pas un pays). La date de
  génération est affichée.
- Il écrit aussi `data/countries.json` : les contours Natural Earth au 1:110m (domaine
  public), réduits au code ISO et à des coordonnées arrondies à 0,01° (159 ko, 48 ko
  compressés).
- Un encart « Pays couverts » les dessine avec Leaflet, sans tuiles, les pays couverts en
  couleur ; les noms de pays viennent du navigateur (`Intl.DisplayNames`), dans toutes
  les langues sans traduction. Les fichiers sont chargés à la première ouverture et
  gardés hors ligne par le service worker.
- L'encart précise que la couverture n'est pas toujours complète et renvoie à la page des
  sources de Transitous.

## Conséquences

- Deux fichiers de données versionnés à rafraîchir ; une liste ancienne est seulement en
  retard sur Transitous.
- « Couvert » veut dire « a des horaires », pas « tous les trains » : un pays peut ne
  partager que ses transports urbains.
- Les micro-États (Monaco, Andorre…) n'ont pas de contour à cette échelle ; ils sont dans
  la liste.

## Alternatives écartées

- Lire les définitions de sources depuis le navigateur : 170 requêtes à GitHub à chaque
  ouverture.
- Des contours plus fins (1:50m) : environ 4 Mo pour peu de gain sur une petite carte.

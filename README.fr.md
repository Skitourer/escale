<img src="icon.svg" alt="" width="72" align="right">

# Escale

[English](README.md)

**Planifier un voyage en train, simplement, et s'arrêter où l'on veut.**

Escale cherche les trains entre deux villes et laisse ajouter des étapes : une
nuit à Francfort, une pause de 4 h à Munich. Pour les voyageurs qui préfèrent le train à
l'avion et trouvent difficile d'organiser un trajet à travers plusieurs pays. Simple par
défaut, avec des options à activer quand le voyage le demande. L'appli fonctionne partout où
Transitous a des horaires, dans le monde entier ; la carte s'ouvre sur l'Europe, où la
couverture est la meilleure pour l'instant.

👉 **[Ouvrir l'appli](https://skitourer.github.io/escale/)**

<p>
  <img src="docs/screenshot-fr-results.png" alt="Trajets de chaque tronçon, avec un bouton « Étape ici » sur les gares de correspondance" width="45%">
  <img src="docs/screenshot-fr-timeline.png" alt="Frise jour par jour d'un voyage avec une nuit à Munich" width="45%">
</p>

Application web installable (PWA), sans serveur : elle interroge directement l'API ouverte
[Transitous](https://transitous.org) (moteur MOTIS, données ouvertes GTFS/NeTEx des
opérateurs de transport). Disponible en 15 langues : anglais, français, allemand, espagnol, italien,
polonais, néerlandais, portugais, roumain, tchèque, suédois, grec, ukrainien, arabe et
chinois.

## Fonctions

- Recherche de gares avec suggestions, dont « Paris (toutes gares) » pour les villes à
  plusieurs grandes gares ; les villes se trouvent aussi par leur nom usuel (« Rome »
  pour Roma).
- Gares favorites (l'étoile dans un champ) et récentes, proposées quand on touche un
  champ avant de taper.
- Départ ou arrivée depuis **ma position** (la cible dans chaque champ) ou depuis **un
  point touché sur la carte** : la gare la plus proche est choisie.
- Étapes ajoutées **avant** la recherche (« Ajouter une étape ») ou **après** (« Étape
  ici » sur une gare de correspondance, un arrêt intermédiaire ou un point de la carte).
- Une étape peut avoir jusqu'à trois villes possibles (« nuit à Munich ou à Berlin ») :
  chacune est cherchée et celle qui arrive le plus tôt au point suivant est retenue, les
  autres à un geste.
- Pour chaque étape : nuit sur place (départ le lendemain à l'heure choisie), pause de 2 à
  24 h, ou simple passage.
- Recherche enchaînée tronçon par tronçon : choisir un autre train recalcule la suite.
- Alerte sur les longues attentes en gare (plus de 90 min) ; une nuit sur le quai propose
  un bouton pour la passer en ville.
- Le nom de chaque opérateur mène à sa billetterie.
- Carte du parcours réel des trains, couleur par type de train, avec une couche
  facultative des voies ferrées (OpenRailwayMap).
- Frise du voyage jour par jour, avec les émissions du voyage comparées à l'avion et à la
  voiture (ordre de grandeur, facteurs ADEME Impact CO2).
- Voyages enregistrés sur l'appareil avec leurs trains, consultables hors ligne ; partagés
  par lien ou ajoutés à n'importe quel agenda (fichier .ics : chaque train, nuit et
  pause).
- Noms des gares du Japon, de Chine, de Corée et de Taïwan, et des trains japonais, dans
  la langue de l'appli avec l'original :
  « Ōji (王子) », « Express limité Azusa (特急あずさ) 5 » ; noms en cyrillique, grec,
  géorgien et arménien transcrits en lettres latines : « Kyiv-Pasazhyrskyi
  (Київ-Пасажирський) » ; trains et opérateurs coréens aussi : « KTX-Sancheon 317 »,
  « Korail ».
- Encart « Pays couverts » : une carte et la liste des pays où Transitous a des
  horaires.
- Encart « À propos et crédits » : Escale n'est qu'une interface vers
  [Transitous](https://transitous.org/), qui fait le vrai travail.
- Options : train uniquement, correspondance minimale, nombre maximal de correspondances.
- Voyager avec un **vélo** (chaque train indique s'il accepte les vélos) ou en **mobilité réduite**
  (correspondances sans marches, 30 min de correspondance, alerte sur les trains signalés
  non accessibles). Désactivé par défaut, mémorisé sur l'appareil. On peut aussi préférer
  les trains de nuit et éviter des opérateurs.

## Démarrage rapide

```bash
npm ci                            # outils de développement (Node 22)
npx playwright install chromium   # navigateur des tests de bout en bout
npm start                         # http://localhost:8000
npm run check                     # formatage, types, tests unitaires et de bout en bout
```

Sans rien installer : `python3 -m http.server 8000`.

## Documentation

- [Contribuer](CONTRIBUTING.fr.md), y compris les traductions.
- [Politique de sécurité](SECURITY.fr.md).
- [Identité visuelle](docs/brand.fr.md) : symbole, couleurs, icônes (`npm run icons`).
- Décisions : [outillage](docs/adr/0001-javascript-tooling.fr.md),
  [intégration continue](docs/adr/0002-continuous-integration.fr.md),
  [modules ES](docs/adr/0003-es-modules.fr.md),
  [internationalisation](docs/adr/0004-internationalisation.fr.md),
  [options de voyage](docs/adr/0005-travel-modules.fr.md),
  [toutes gares](docs/adr/0006-all-stations.fr.md),
  [carte des pays couverts](docs/adr/0007-coverage-map.fr.md),
  [noms de gares](docs/adr/0008-station-names.fr.md),
  [comparaison carbone](docs/adr/0009-carbon.fr.md).
- Publication : GitHub Pages depuis `main` (Settings → Pages → Deploy from branch →
  `main` / racine). L'appli s'installe ensuite depuis le navigateur du téléphone
  (« Ajouter à l'écran d'accueil »).
- `npm run screenshot -- <langue>` régénère les captures avec des horaires fictifs.
- `npm run station-names -- <jp|cn|kr|tw>` met à jour les noms de gares d'un pays depuis
  Wikidata.
- Le workflow `Refresh data` lance ces deux commandes chaque mois et ouvre une pull
  request si les données ont changé.
- `npm run coverage` met à jour les pays couverts à partir des définitions de sources de
  Transitous.

## Stabilité

Depuis la version 1.0, les liens de partage, les voyages enregistrés et les préférences
gardées sur l'appareil continuent de fonctionner d'une mise à jour à l'autre ; un
changement qui les casserait signifierait une version 2.

## Limites

- Pas de prix ni de réservation : aucune source ouverte ne les fournit.
- La couverture ferroviaire dépend des données publiées par chaque pays ; certains trains
  transfrontaliers peuvent manquer.
- L'API Transitous est gratuite pour les projets open source non commerciaux, sur la base
  du meilleur effort ([conditions](https://transitous.org/api/)).

## Vie privée

- Ni compte, ni pistage, ni statistiques ; les voyages enregistrés, les gares favorites et
  récentes restent sur l'appareil.
- Les recherches vont directement du navigateur à l'API Transitous ; la page charge aussi
  les tuiles de la carte depuis OpenStreetMap, Leaflet depuis cdnjs et, quand la couche
  « Voies ferrées » est active, les tuiles ferroviaires depuis OpenRailwayMap. Les
  polices sont servies par l'appli elle-même.
- Votre position n'est lue que lorsque vous touchez la cible, envoyée une seule fois à
  Transitous sous la forme d'un carré d'environ 10 km pour trouver la gare la plus proche,
  et jamais conservée.

## Pistes

- Détails couchette et voiture-lit, quand les opérateurs les publient.

## Licence

MIT. Développé avec l'aide de Claude (Anthropic). Horaires © contributeurs Transitous et
opérateurs ; carte © contributeurs OpenStreetMap.

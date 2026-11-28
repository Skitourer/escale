# Escale

**Planifier un voyage en train à travers l'Europe, simplement, et s'arrêter où l'on veut.**

Escale cherche les trains entre deux villes européennes et laisse ajouter des étapes : une nuit à Francfort, une pause de 4 h à Munich. Simple par défaut, avec des options à activer selon le voyage (étapes, et bientôt vélo, train de nuit, accessibilité).

👉 **[Ouvrir l'appli](https://skitourer.github.io/escale/)**

Application web installable sur téléphone (PWA), sans serveur : elle interroge directement l'API ouverte [Transitous](https://transitous.org) (moteur MOTIS, données GTFS/NeTEx des opérateurs européens).

## Fonctions

- Recherche de gares avec suggestions.
- Étapes ajoutées **avant** la recherche (bouton « Ajouter une étape ») ou **après** (bouton « Étape ici » sur une gare de correspondance, un arrêt intermédiaire ou un point de la carte).
- Pour chaque étape : nuit sur place (départ le lendemain à l'heure choisie), pause de 2 à 24 h, ou simple passage.
- Recherche enchaînée tronçon par tronçon : changer de train sur un tronçon recalcule automatiquement la suite.
- Alerte sur les longues attentes en gare (plus de 90 min).
- Carte du parcours réel des trains, couleur par type de train.
- Frise du voyage jour par jour.
- Voyages enregistrés sur l'appareil et partage par lien.
- Options : train uniquement, correspondance minimale, nombre maximal de correspondances.

## Lancer en local

Sans rien installer :

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```

Pour développer (Node 22) :

```bash
npm ci                                # outils de développement
npx playwright install chromium       # navigateur des tests de bout en bout
npm start                             # http://localhost:8000
npm run check                         # formatage, types, tests
uvx pre-commit install                # hooks : gitleaks, prettier, types
```

Choix de l'outillage : [ADR 0001](docs/adr/0001-javascript-tooling.fr.md).

## Publier sur GitHub Pages

Settings → Pages → Deploy from branch → `main` / racine. L'appli est alors installable depuis le navigateur du téléphone (« Ajouter à l'écran d'accueil »).

## Limites

- Pas de prix ni de réservation : aucune source ouverte ne les fournit.
- La couverture ferroviaire dépend des données publiées par chaque pays ; certains trains transfrontaliers peuvent manquer.
- L'API Transitous est gratuite pour les projets open source non commerciaux, sur la base du meilleur effort ([conditions](https://transitous.org/api/)).

## Pistes

- Plusieurs options par étape (ex. « nuit à Munich ou à Berlin, la plus rapide »).
- Liens directs vers la billetterie de chaque opérateur.
- Gares favorites et préférences (trains de nuit, couchettes).

## Contribuer

Voir [CONTRIBUTING.fr.md](CONTRIBUTING.fr.md) ; signaler une faille de sécurité : [SECURITY.fr.md](SECURITY.fr.md).

## Licence

MIT. Développé avec l'aide de Claude (Anthropic). Horaires © contributeurs Transitous et opérateurs ; carte © contributeurs OpenStreetMap.

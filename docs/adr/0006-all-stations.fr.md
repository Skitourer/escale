# ADR 0006 : ville « toutes gares »

[English](0006-all-stations.md) · Statut : acceptée · Date : 2026-11-29

## Contexte

Dans les villes à plusieurs grandes gares (Paris, Lyon, Bruxelles…), le voyageur ne
devrait pas avoir à choisir la bonne dès le départ, comme sur les sites des opérateurs
(« Paris (toutes gares) »). Une requête d'itinéraire Transitous part d'un seul arrêt ou
d'une coordonnée.

## Décision

- Les suggestions proposent « <ville> (toutes gares) » quand au moins deux grandes gares
  (grandes lignes, grande vitesse, nuit ou TER ; pas métro ni tram) partagent la ville
  reconnue dans le texte tapé (`areas[].default` avec `matched`).
- Le lieu garde ses gares (`stations`, 6 au plus, par `importance`) dans les voyages
  enregistrés et les liens de partage ; les liens qui n'en ont pas fonctionnent toujours.
- Un tronçon qui touche une ville envoie une requête par couple de gares, en parallèle,
  6 au plus (décision du propriétaire) : si les deux extrémités sont des villes, les gares
  les moins importantes sont retirées d'abord. Les réponses sont fusionnées (doublons
  retirés, les 8 arrivées les plus tôt gardées) ; chaque trajet affiche ses gares réelles.

## Conséquences

- Jusqu'à 6 requêtes au lieu d'une pour ces tronçons, toujours déclenchées par
  l'utilisateur.
- Le regroupement dépend du nom de ville dans les données Transitous ; une ville peut être
  scindée ou manquée.

## Alternatives écartées

- Partir des coordonnées du centre-ville : une seule requête, mais la marche ou le métro
  jusqu'à chaque gare fausse le classement (une gare éloignée du centre est pénalisée).

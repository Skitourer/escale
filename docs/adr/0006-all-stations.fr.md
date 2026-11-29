# ADR 0006 : ville « toutes gares »

[English](0006-all-stations.md) · Statut : acceptée · Date : 2026-11-29

## Contexte

Dans les villes à plusieurs grandes gares (Paris, Lyon, Bruxelles…), le voyageur ne
devrait pas avoir à choisir la bonne dès le départ, comme sur les sites des opérateurs
(« Paris (toutes gares) »). Une requête d'itinéraire Transitous part d'un seul arrêt ou
d'une coordonnée.

## Décision

- Les suggestions proposent « <ville> (toutes gares) » pour une ville trouvée de deux
  façons : la recherche par nom renvoie au moins deux grandes gares (grandes lignes,
  grande vitesse, nuit ou TER ; pas métro ni tram) d'une ville dont le nom commence par le
  texte tapé (« Paris ») ; sinon une recherche de villes (`type=PLACE`, dès 3 lettres, une
  requête de plus) la trouve par son nom dans la langue de l'utilisateur (« Rome », dont
  les gares s'appellent « Roma … »). Le champ `matched` de Transitous est inutilisable : il
  vaut faux même pour la ville tapée.
- La recherche par nom ne liste pas toutes les gares (pour « Paris », seulement Est et
  Nord, plusieurs fois), donc pendant la saisie une requête `map/stops` par ville (gardée
  pour la session) cherche les grandes gares dans un rayon d'environ 10 km ; elles sont
  proposées après la ville, avant les autres résultats. Des arrêts à moins de 400 m sont
  une seule gare (chaque source la liste à nouveau) ; les gares listées par le plus de
  sources passent en premier, 6 au plus, nommées d'après la ville ou leur arrêt grandes
  lignes. Avec une seule gare trouvée, le lieu devient cette gare ; en cas d'échec, les
  gares de la recherche par nom restent. Les gares retenues sont listées sous le champ.
- Le lieu garde ses gares (`stations`, 6 au plus) dans les voyages enregistrés et les liens
  de partage ; les liens qui n'en ont pas fonctionnent toujours.
- Un tronçon qui touche une ville envoie une requête par couple de gares, en parallèle,
  6 au plus (décision du propriétaire) : si les deux extrémités sont des villes, les gares
  les moins importantes sont retirées d'abord. Les réponses sont fusionnées (doublons
  retirés, les 8 arrivées les plus tôt gardées) ; chaque trajet affiche ses gares réelles.

## Conséquences

- Jusqu'à deux requêtes de plus quand une ville est tapée (recherche de villes, puis ses
  gares, quelques centaines de ko pour Paris), et jusqu'à 6 requêtes d'itinéraire au lieu
  d'une pour ses tronçons, toutes déclenchées par l'utilisateur.
- Le regroupement dépend du nom de ville dans les données Transitous ; une ville peut être
  scindée ou manquée.

## Alternatives écartées

- Partir des coordonnées du centre-ville : une seule requête, mais la marche ou le métro
  jusqu'à chaque gare fausse le classement (une gare éloignée du centre est pénalisée).

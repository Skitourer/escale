# ADR 0005 : options de voyage (vélo, mobilité réduite)

[English](0005-travel-modules.md) · Statut : acceptée · Date : 2026-11-29

## Contexte

Escale doit rester simple par défaut, avec des options que le voyageur active quand un
voyage le demande. Les deux premières : voyager avec un vélo et avec une mobilité réduite.

## Décision

- Chaque option est un module décrit dans `src/modules.js` : un identifiant, une icône,
  les paramètres qu'il ajoute à la requête Transitous, une correspondance minimale
  facultative, et un test qui signale les trajets qui ne lui conviennent pas. Un nouveau
  module ne demande aucun autre changement que ses textes.
- Vélo : pas de filtre. Chaque train est affiché avec ce que l'opérateur déclare (vélo
  accepté, refusé, ou à vérifier quand le flux ne dit rien) ; le trajet proposé par défaut
  évite les trains qui refusent le vélo. Une première version utilisait
  `requireBikeTransport=true`, mais beaucoup de flux laissent `bikes_allowed` vide : des
  trains qui acceptent les vélos disparaissaient (signalé par le propriétaire : TER
  Saint-Nazaire–Nantes).
- Mobilité réduite : `pedestrianProfile=WHEELCHAIR` calcule les parties à pied sans
  marches ; MOTIS ne filtre pas les trains, donc ceux signalés `NOT_ACCESSIBLE` reçoivent
  une alerte. La correspondance minimale passe à 30 minutes sauf si l'utilisateur en a
  saisi une (décision du propriétaire).
- Options désactivées par défaut, dans « Options de recherche » ; une pastille sous le
  bouton de recherche indique ce qui est actif. Elles sont mémorisées sur l'appareil et
  enregistrées dans les voyages sauvegardés et les liens de partage (`opts.modules`) ;
  ouvrir un lien garde les options de l'appareil.

## Conséquences

- Les données d'accessibilité sont incomplètes dans certains pays ; les textes le disent
  et renvoient vers les services d'assistance des opérateurs.

## Alternatives écartées

- Filtrer sur la donnée vélo (`requireBikeTransport`) : cache les trains dont la donnée
  manque.
- Interrupteurs sur l'écran principal : plus visibles, mais contraires à « simple par
  défaut ».
- Masquer les trains non accessibles : cacherait des trajets dont la donnée manque
  simplement ; une alerte laisse le voyageur décider.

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
- Vélo : `requireBikeTransport=true` ne garde que les trains qui acceptent les vélos.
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

- Interrupteurs sur l'écran principal : plus visibles, mais contraires à « simple par
  défaut ».
- Masquer les trains non accessibles : cacherait des trajets dont la donnée manque
  simplement ; une alerte laisse le voyageur décider.

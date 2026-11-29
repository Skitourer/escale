# ADR 0009 : comparaison carbone

[English](0009-carbon.md) · Statut : acceptée · Date : 2026-11-29

## Contexte

Les voyageurs qui choisissent le train aiment voir ce qu'ils économisent. Les chiffres
doivent venir d'une source publique et citable, sans requête à l'exécution.

## Décision

- Facteurs en g CO2e par voyageur-km tirés d'Impact CO2 de l'ADEME (Base Empreinte,
  Licence Ouverte 2.0), lus une fois le 2026-11-29 et écrits dans `src/carbon.js` avec
  leur source : TGV 2,3, Intercités 5,8 (grandes lignes et trains de nuit), TER 22,9
  (régionaux et modes inconnus), RER 6,6, autocar 33,1 ; avion 224,2 sous 1 000 km,
  184,3 jusqu'à 3 500 km, 166,5 au-delà ; voiture essence ou diesel avec une personne
  110,6.
- Les trains comptent le long de leur tracé ; l'avion et la voiture entre l'origine et la
  destination à vol d'oiseau, les routes 1,3 fois plus longues.
- Une ligne discrète sous le résumé de la frise ; son infobulle précise qu'il s'agit d'un
  ordre de grandeur avec des facteurs français.

## Conséquences

- L'électricité française est peu carbonée : les chiffres du train sont sous-estimés
  ailleurs, la comparaison reste parlante (un ordre de grandeur entre train et avion).
- Facteurs à mettre à jour à la main quand l'ADEME les révise.

## Alternatives écartées

- Moyennes de l'AEE (UE-27) : publiées seulement sous forme de graphique, sans chiffres
  citables.
- Appeler l'API Impact CO2 à l'exécution : une requête par voyage, et une clé d'API est
  exigée au-delà d'un usage anonyme léger.

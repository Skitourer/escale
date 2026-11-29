# ADR 0008 : noms de gares dans la langue de l'appli

[English](0008-station-names.md) · Statut : acceptée · Date : 2026-11-29

## Contexte

Transitous donne les noms de gares tels que les opérateurs les publient : au Japon,
souvent en japonais seulement, quelle que soit la langue (`language`) demandée. Les
voyageurs qui ne lisent pas cette écriture ne peuvent pas suivre leur trajet. Le
propriétaire ne veut ni service tiers à l'exécution ni IA.

## Décision

- `npm run station-names -- <pays>` (à la main) demande à Wikidata (libellés sous CC0)
  les gares du pays et écrit `data/names/<pays>.json` (nom d'origine, position à 0,001°,
  nom latin tiré du libellé anglais, sinon du français) et un fichier
  `data/names/<pays>.<langue>.json` par langue de l'appli, avec seulement les noms qui
  diffèrent du nom latin.
- Quand un nom est dans l'écriture du pays et dans ses limites, l'appli charge une fois le
  fichier du pays et celui de la langue de l'utilisateur (173 ko + quelques ko compressés
  pour le Japon), puis affiche « Ōji (王子) » : le nom dans la langue de l'utilisateur,
  sinon le nom latin, avec l'original, utile pour lire les panneaux sur place.
- Un arrêt correspond à une gare de même nom d'origine à moins de 800 m ; sinon le nom
  d'origine reste. Les fichiers se chargent à la demande et sont gardés hors ligne après
  le premier usage.
- Les noms de trains japonais n'ont pas besoin de données : les trains nommés s'écrivent
  en kana, transcrits en lettres latines par une table Hepburn, et la catégorie (特急,
  快速…) est traduite par les textes de l'appli : « 特急あずさ5号 » se lit « Express
  limité Azusa (特急あずさ) 5 ».
- Les alphabets n'ont pas besoin de dictionnaire : les noms en cyrillique, grec, géorgien
  et arménien sont transcrits en lettres latines selon le système officiel de chaque pays
  (Ukraine 2010, Bulgarie 2009, alphabet latin serbe, Macédoine du Nord, OACI pour le
  russe, ELOT 743, Géorgie 2002, BGN/PCGN pour l'arménien), choisi selon l'écriture, les
  lettres propres à une langue, puis le lieu de l'arrêt : « Kyiv-Pasazhyrskyi
  (Київ-Пасажирський) ». Les lecteurs ukrainiens et grecs gardent leur écriture. Le
  coréen (hangeul) suit la romanisation révisée, celle des panneaux coréens, pour les noms
  de trains et les gares absentes du dictionnaire.
- Les opérateurs nommés dans leur écriture reçoivent leur nom latin officiel depuis une
  courte liste (China Railway, Korail, JR East…), sinon une transcription si possible.
- Pays dotés d'un dictionnaire : Japon (11 807 gares), Chine (12 747), Corée (1 614),
  Taïwan (664). Chacun est reconnu par son écriture et des cadres tracés autour, pour que
  le nord-est de la Chine ne soit pas pris pour le Japon ; les lecteurs chinois gardent
  les noms chinois en Chine et à Taïwan. Les lecteurs français ont les noms français
  quand Wikidata les connaît (« Pékin-Sud »).

## Conséquences

- À Tokyo, 81 % des noms de gares sont trouvés ; les petits arrêts absents de Wikidata
  gardent leur nom d'origine. Les noms de trains mêlant kanji et kana restent tels quels ;
  les opérateurs sont déjà en lettres latines dans les sources japonaises.
- Fichiers de données à rafraîchir de temps en temps ; la requête doit rester sous la
  limite de 60 s de Wikidata.

## Alternatives écartées

- Interroger OpenStreetMap ou Wikidata en direct : une requête tierce par gare affichée.
- Traduction automatique (en ligne ou dans le navigateur) : IA, et les noms propres sont
  mal rendus.
- Translittération seule : bien pour les alphabets, impossible pour les kanji sans un gros
  dictionnaire.

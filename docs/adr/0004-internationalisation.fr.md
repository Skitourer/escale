# ADR 0004 : internationalisation

[English](0004-internationalisation.md) · Statut : acceptée · Date : 2026-11-28

## Contexte

Les textes de l'interface étaient écrits en dur en français. `AGENTS.md` impose des
ressources de traduction pour qu'une nouvelle langue ne demande aucun changement de code.
Langues demandées : les principales langues de l'UE, l'arabe, le chinois et l'ukrainien,
pas le russe.

## Décision

- Un fichier JSON par langue dans `locales/`, au format i18next JSON v4 (clés
  imbriquées, variables `{{nom}}`, suffixes de pluriel `_one`/`_few`/`_many`/`_other`) :
  standard, lisible, et pris en charge par les plateformes de traduction (Weblate,
  Crowdin).
- Un petit traducteur (`src/i18n.js`, une centaine de lignes, sans dépendance) avec
  `Intl.PluralRules` pour les pluriels et `Intl` pour les dates ; l'anglais sert de
  secours pour les clés manquantes.
- Langue : choix de l'utilisateur (enregistré sur l'appareil), sinon langues du
  navigateur, sinon anglais.
- 15 langues : en, fr, de, es, it, pl, nl, pt, ro, cs, sv, el, uk, ar, zh.
- Droite à gauche : `dir="rtl"` pour l'arabe, propriétés CSS logiques, valeurs isolées
  par `<bdi>` ou par des isolants Unicode pour que les noms de gares latins et les
  horaires gardent leur ordre.
- Les noms de gares viennent de Transitous dans la langue choisie quand ils existent.

## Conséquences

- Un test unitaire vérifie que chaque fichier a les clés, formes de pluriel, variables et
  balises de l'anglais. Les traductions autres que le français demandent une relecture
  par des locuteurs natifs.

## Alternatives écartées

- Bibliothèque i18next : même format de fichier, mais une dépendance à l'exécution
  (~40 ko) sans bundler, pour des fonctions dont Escale n'a pas besoin.
- Traductions dans des modules JavaScript : plus difficiles pour les traducteurs et les
  plateformes.

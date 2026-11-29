# Identité visuelle

[English](brand.md)

Sobre et reconnaissable : un symbole, deux couleurs, les polices déjà utilisées par
l'appli.

<p>
  <img src="../icon.svg" alt="Icône Escale" width="96">
  <img src="../icons/maskable-192.png" alt="Icône adaptative" width="96">
  <img src="../icons/monochrome-192.png" alt="Icône monochrome" width="96" style="background:#1d2433;border-radius:50%">
</p>

## Symbole

Un repère de carte qui porte l'avant d'un train, avec ses rails : **le train qui s'arrête
où l'on veut**. Le repère ambre est l'étape ; le train dit comment on y va. Lisible à
16 px (favicon), il garde ses détails dans l'icône monochrome (train découpé dans le
repère).

## Couleurs

| Rôle           | Hex       | Usage                                                                   |
| -------------- | --------- | ----------------------------------------------------------------------- |
| Bleu de marque | `#0b4f78` | fond de l'icône, corps du train, couleur de thème, barre d'état (clair) |
| Ambre d'étape  | `#f0c04a` | le repère et le pare-brise uniquement                                   |
| Clair          | `#eef1ef` | phares ; fond de l'appli (clair)                                        |
| Nuit           | `#0e141a` | fond de l'appli et barre d'état (sombre)                                |

L'ambre est réservé aux étapes : dans l'appli il marque déjà les nuits et les boutons
« Étape ici » (`--night`), si bien que l'icône et l'interface racontent la même chose. Le
corps du train est toujours bleu de marque, en thème clair comme sombre.

## Typographie

- Nom : **ESCALE**, Barlow Condensed 700, en capitales, léger espacement ; le A dans le
  bleu d'accent (dans l'en-tête de l'appli, à côté de `icons/mark.svg`).
- Texte : Inter. Horaires : JetBrains Mono.

## Icônes

| Fichier                | Rôle                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `icon.svg`             | favicon et icône `any` (carré arrondi)                                                                 |
| `icons/mark.svg`       | le symbole seul, sans fond (en-tête de l'appli)                                                        |
| `icons/maskable.svg`   | icône adaptative Android : pleine page, symbole dans la zone sûre de 80 %                              |
| `icons/monochrome.svg` | icônes à thème d'Android 13+ (mode sombre, Material You) : blanc sur transparent, le système le colore |
| `icons/*.png`          | exports en 192 et 512 px ; `apple-touch-icon.png` (180 px) pour iOS                                    |

Les SVG sont les sources. Après en avoir modifié un, lancer `npm run icons` pour exporter
les PNG.

## À éviter

- Pas de dégradé, d'ombre ni de contour sur le symbole.
- Ne pas recolorer le repère autrement qu'en ambre (sauf dans l'icône monochrome).
- Pas de drapeau européen ni de cercle d'étoiles : c'est l'emblème officiel de l'UE, il
  laisserait croire à une appli officielle.
- Garder les proportions du symbole ; lui laisser au moins un quart de sa hauteur
  d'espace libre.

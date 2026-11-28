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

Une ligne de trajet entre deux gares, l'étape en ambre au milieu, et un croissant de lune
au-dessus : **une nuit en route**, l'idée d'Escale. Lisible à 16 px (favicon).

## Couleurs

| Rôle           | Hex                                                         | Usage                                                   |
| -------------- | ----------------------------------------------------------- | ------------------------------------------------------- |
| Bleu de marque | `#0b4f78`                                                   | fond de l'icône, couleur de thème, barre d'état (clair) |
| Ambre d'étape  | `#f0c04a` (interface sombre) / `#e0a91f` (interface claire) | étape et croissant uniquement                           |
| Clair          | `#eef1ef`                                                   | gares et ligne sur le bleu ; fond de l'appli (clair)    |
| Nuit           | `#0e141a`                                                   | fond de l'appli et barre d'état (sombre)                |

L'ambre est réservé aux étapes : dans l'appli il marque déjà les nuits (`--night`), si
bien que l'icône et l'interface racontent la même chose.

## Typographie

- Nom : **ESCALE**, Barlow Condensed 700, en capitales, léger espacement ; le A dans le
  bleu d'accent (dans l'en-tête de l'appli, à côté du symbole).
- Texte : Inter. Horaires : JetBrains Mono.

## Icônes

| Fichier                | Rôle                                                                                                   |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `icon.svg`             | favicon et icône `any` (carré arrondi)                                                                 |
| `icons/maskable.svg`   | icône adaptative Android : pleine page, symbole dans la zone sûre de 80 %                              |
| `icons/monochrome.svg` | icônes à thème d'Android 13+ (mode sombre, Material You) : blanc sur transparent, le système le colore |
| `icons/*.png`          | exports en 192 et 512 px ; `apple-touch-icon.png` (180 px) pour iOS                                    |

Les SVG sont les sources. Après en avoir modifié un, lancer `npm run icons` pour exporter
les PNG.

## À éviter

- Pas de dégradé, d'ombre ni de contour sur le symbole.
- Ne pas recolorer le croissant ni l'étape autrement qu'en ambre (sauf dans l'icône
  monochrome).
- Garder les proportions du symbole ; lui laisser au moins un quart de sa hauteur
  d'espace libre.

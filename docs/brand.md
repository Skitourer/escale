# Visual identity

[Français](brand.fr.md)

Sober and recognisable: one mark, two colours, the app's existing typefaces.

<p>
  <img src="../icon.svg" alt="Escale icon" width="96">
  <img src="../icons/maskable-192.png" alt="Maskable icon" width="96">
  <img src="../icons/monochrome-192.png" alt="Monochrome icon" width="96" style="background:#1d2433;border-radius:50%">
</p>

## Mark

A journey line between two stations, the stopover in amber in the middle, and a crescent
above it: **a night on the way**, the idea behind Escale. It reads at 16 px (favicon).

## Colours

| Token          | Hex                                        | Use                                               |
| -------------- | ------------------------------------------ | ------------------------------------------------- |
| Brand blue     | `#0b4f78`                                  | icon background, theme colour, status bar (light) |
| Stopover amber | `#f0c04a` (dark UI) / `#e0a91f` (light UI) | stopover and crescent only                        |
| Light          | `#eef1ef`                                  | stations and line on blue; app background (light) |
| Night          | `#0e141a`                                  | app background and status bar (dark)              |

Amber is reserved for stopovers: in the app it already marks nights (`--night`), so the
icon and the interface tell the same story.

## Typography

- Name: **ESCALE**, Barlow Condensed 700, uppercase, slight letter spacing; the A in the
  accent blue (in the app header, next to the mark).
- Text: Inter. Times: JetBrains Mono.

## Icons

| File                   | Purpose                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `icon.svg`             | favicon and `any` icon (rounded square)                                                       |
| `icons/maskable.svg`   | Android adaptive icon: full-bleed, mark inside the 80 % safe zone                             |
| `icons/monochrome.svg` | Android 13+ themed icons (dark mode, Material You): white on transparent, the system tints it |
| `icons/*.png`          | exports at 192 and 512 px; `apple-touch-icon.png` (180 px) for iOS                            |

SVG files are the sources. After changing one, run `npm run icons` to export the PNGs.

## Don'ts

- No gradients, shadows or outlines on the mark.
- Do not recolour the crescent or the stopover in anything but amber (except in the
  monochrome icon).
- Keep the mark's proportions; give it at least a quarter of its height as free space.

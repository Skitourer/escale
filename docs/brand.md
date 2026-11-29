# Visual identity

[Français](brand.fr.md)

Sober and recognisable: one mark, two colours, the app's existing typefaces.

<p>
  <img src="../icon.svg" alt="Escale icon" width="96">
  <img src="../icons/maskable-192.png" alt="Maskable icon" width="96">
  <img src="../icons/monochrome-192.png" alt="Monochrome icon" width="96" style="background:#1d2433;border-radius:50%">
</p>

## Mark

A map pin holding the front of a train, with its rails: **the train that stops where you
choose**. The amber pin is the stopover; the train says how you get there. It reads at
16 px (favicon) and keeps its details in the monochrome icon (train cut out of the pin).

## Colours

| Role           | Hex       | Use                                                           |
| -------------- | --------- | ------------------------------------------------------------- |
| Brand blue     | `#0b4f78` | icon background, train body, theme colour, status bar (light) |
| Stopover amber | `#f0c04a` | the pin and the windscreen only                               |
| Light          | `#eef1ef` | headlights; app background (light)                            |
| Night          | `#0e141a` | app background and status bar (dark)                          |

Amber is reserved for stopovers: in the app it already marks nights and "Stop here"
buttons (`--night`), so the icon and the interface tell the same story. The train body is
always the brand blue, in light and dark themes alike.

## Typography

- Name: **ESCALE**, Barlow Condensed 700, uppercase, slight letter spacing; the A in the
  accent blue (in the app header, next to `icons/mark.svg`).
- Text: Inter. Times: JetBrains Mono.

## Icons

| File                   | Purpose                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `icon.svg`             | favicon and `any` icon (rounded square)                                                       |
| `icons/mark.svg`       | the mark alone, without background (app header)                                               |
| `icons/maskable.svg`   | Android adaptive icon: full-bleed, mark inside the 80 % safe zone                             |
| `icons/monochrome.svg` | Android 13+ themed icons (dark mode, Material You): white on transparent, the system tints it |
| `icons/*.png`          | exports at 192 and 512 px; `apple-touch-icon.png` (180 px) for iOS                            |

SVG files are the sources. After changing one, run `npm run icons` to export the PNGs.

## Don'ts

- No gradients, shadows or outlines on the mark.
- Do not recolour the pin in anything but amber (except in the monochrome icon).
- No European flag or circle of stars: it is the official emblem of the EU and would
  suggest an official app.
- Keep the mark's proportions; give it at least a quarter of its height as free space.

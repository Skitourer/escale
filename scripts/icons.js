/**
 * Exports the PNG icons from the SVG sources (icon.svg, icons/*.svg).
 * Android and iOS need PNGs for installed apps; SVG stays the source of truth.
 * Usage: npm run icons
 */
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);

/** @type {[source: string, size: number, output: string][]} [source SVG, size in pixels, output PNG] */
const EXPORTS = [
  ["icon.svg", 192, "icons/icon-192.png"],
  ["icon.svg", 512, "icons/icon-512.png"],
  ["icons/maskable.svg", 192, "icons/maskable-192.png"],
  ["icons/maskable.svg", 512, "icons/maskable-512.png"],
  ["icons/monochrome.svg", 192, "icons/monochrome-192.png"],
  ["icons/monochrome.svg", 512, "icons/monochrome-512.png"],
  // iOS rounds the corners itself and ignores transparency: use the full-bleed version.
  ["icons/maskable.svg", 180, "icons/apple-touch-icon.png"],
];

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
});
try {
  const page = await browser.newPage();
  for (const [source, size, output] of EXPORTS) {
    const svg = await readFile(new URL(source, root), "utf8");
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" width="${size}" height="${size}">`,
    );
    await page
      .locator("img")
      .evaluate((image) => /** @type {HTMLImageElement} */ (image).decode());
    await page.screenshot({
      path: fileURLToPath(new URL(output, root)),
      omitBackground: true,
    });
    console.log(`${output} (${size} px)`);
  }
} finally {
  await browser.close();
}

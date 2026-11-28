/** The web app manifest must offer every icon Android needs, and the files must exist. */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../../", import.meta.url);
/** @type {{ icons: { src: string, sizes: string, type: string, purpose: string }[], theme_color: string }} */
const manifest = JSON.parse(
  readFileSync(new URL("manifest.webmanifest", root), "utf8"),
);

describe("web app manifest", () => {
  it.each(["any", "maskable", "monochrome"])(
    "offers %s icons at 192 and 512 px",
    (purpose) => {
      const sizes = manifest.icons
        .filter((icon) => icon.purpose === purpose)
        .map((icon) => icon.sizes);
      expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    },
  );

  it("points to files that exist", () => {
    for (const icon of manifest.icons)
      expect(existsSync(new URL(icon.src, root)), icon.src).toBe(true);
  });

  it("uses the brand blue as theme colour", () => {
    expect(manifest.theme_color).toBe("#0b4f78");
  });
});

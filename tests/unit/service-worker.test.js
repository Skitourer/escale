/** The offline shell must list every file the app loads, or the app breaks offline. */
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

const root = new URL("../../", import.meta.url);
const serviceWorker = readFileSync(new URL("sw.js", root), "utf8");
const shellBlock = /const SHELL = \[([^\]]*)\]/.exec(serviceWorker)?.[1] ?? "";
const shell = [...shellBlock.matchAll(/"\.\/([^"]*)"/g)].map(
  (match) => match[1],
);

/** @param {string} folder */
const filesIn = (folder) =>
  readdirSync(new URL(folder + "/", root), { withFileTypes: true })
    // Subfolders (data/names: one dictionary per country) load on demand.
    .filter((entry) => entry.isFile())
    .map((entry) => `${folder}/${entry.name}`);

it("caches every module, translation and asset of the app", () => {
  const expected = [
    "",
    "index.html",
    "styles.css",
    // Fonts of the first screen; other scripts' files are cached when first used.
    "fonts/fonts.css",
    "fonts/inter-latin.woff2",
    "fonts/barlow-condensed-latin-700.woff2",
    "fonts/jetbrains-mono-latin.woff2",
    "manifest.webmanifest",
    "icon.svg",
    "icons/apple-touch-icon.png",
    "icons/mark.svg",
    ...filesIn("src"),
    ...filesIn("locales"),
    ...filesIn("data"),
  ];
  expect([...shell].sort()).toEqual(expected.sort());
});

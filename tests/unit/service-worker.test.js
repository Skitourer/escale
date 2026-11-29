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
  readdirSync(new URL(folder + "/", root)).map((name) => `${folder}/${name}`);

it("caches every module, translation and asset of the app", () => {
  const expected = [
    "",
    "index.html",
    "styles.css",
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

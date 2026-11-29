/**
 * Serves Leaflet from node_modules instead of cdnjs, for tests and screenshots that run
 * offline. The npm copy is not byte for byte the cdnjs one, so the page is given the
 * integrity values of the local files: the browser's integrity check still runs.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const leafletDist = fileURLToPath(
  new URL("../node_modules/leaflet/dist/", import.meta.url),
);

/**
 * Subresource Integrity value of a local Leaflet file.
 * @param {string} localName
 */
async function integrityOf(localName) {
  const content = await readFile(leafletDist + localName);
  return `sha512-${createHash("sha512").update(content).digest("base64")}`;
}

/**
 * @param {import("@playwright/test").Page} page
 * @param {string} origin Origin of the local server.
 */
export async function serveLeafletLocally(page, origin) {
  await page.route(
    (url) =>
      url.origin === origin &&
      (url.pathname === "/" || url.pathname === "/index.html"),
    async (route) => {
      const response = await route.fetch();
      const html = (await response.text())
        .replace(
          /(leaflet\.min\.css"\s+integrity=")[^"]+/,
          `$1${await integrityOf("leaflet.css")}`,
        )
        .replace(
          /(leaflet\.min\.js"\s+integrity=")[^"]+/,
          `$1${await integrityOf("leaflet.js")}`,
        );
      await route.fulfill({ response, body: html });
    },
  );
  await page.route(
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/*",
    async (route) => {
      const fileName =
        new URL(route.request().url()).pathname.split("/").pop() ?? "";
      const localName = fileName.replace(".min.", ".");
      await route.fulfill({
        body: await readFile(leafletDist + localName),
        contentType: localName.endsWith(".css")
          ? "text/css"
          : "text/javascript",
        // Loaded with crossorigin="anonymous", as the integrity check requires.
        headers: { "access-control-allow-origin": "*" },
      });
    },
  );
}

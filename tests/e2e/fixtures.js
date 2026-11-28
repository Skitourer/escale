/** Playwright fixture that keeps tests offline: only the local server is reachable. */
import { test as base } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const leafletDist = fileURLToPath(
  new URL("../../node_modules/leaflet/dist/", import.meta.url),
);

export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    // Leaflet comes from cdnjs in production; serve the same version from node_modules.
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
        });
      },
    );
    // Everything else outside the local server (API, tiles, fonts) is blocked.
    await page.route(
      (url) =>
        !url.href.startsWith(baseURL ?? "") &&
        url.hostname !== "cdnjs.cloudflare.com",
      (route) => route.abort(),
    );
    await use(page);
  },
});

export { expect } from "@playwright/test";

/** Playwright fixture that keeps tests offline: only the local server is reachable. */
import { test as base } from "@playwright/test";
import { readFile } from "node:fs/promises";
import {
  geocodeResponse,
  mapStopsResponse,
  planResponse,
} from "./fake-transitous.js";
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
    await page.route("https://api.transitous.org/api/**", async (route) => {
      const url = new URL(route.request().url());
      const body = url.pathname.endsWith("/plan")
        ? planResponse(url)
        : url.pathname.endsWith("/map/stops")
          ? mapStopsResponse()
          : geocodeResponse(url);
      await route.fulfill({ json: body });
    });
    // Everything else outside the local server (tiles, fonts) is blocked.
    await page.route(
      (url) =>
        !url.href.startsWith(baseURL ?? "") &&
        url.hostname !== "cdnjs.cloudflare.com" &&
        url.hostname !== "api.transitous.org",
      (route) => route.abort(),
    );
    await use(page);
  },
});

export { expect } from "@playwright/test";

/**
 * Chooses Alpha Central → Omega Terminus from the suggestions: the app starts empty.
 * @param {import("@playwright/test").Page} page
 */
export async function chooseJourney(page) {
  for (const [label, text, name] of [
    ["Gare de départ", "Alpha", "Alpha Central"],
    ["Gare d'arrivée", "Omega", "Omega Terminus"],
  ]) {
    await page.getByLabel(label).fill(text);
    await page.getByRole("listbox").getByRole("option", { name }).click();
  }
}

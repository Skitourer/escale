/**
 * Regenerates docs/screenshot-<language>-results.png and -timeline.png: a journey with a
 * night in Munich, on a phone.
 * Timetables are fictitious and served locally; no request leaves the machine.
 * Usage: npm run screenshot [-- <language>]
 */
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = 4174;
const language = process.argv[2] ?? "fr";
/** @param {string} part */
const output = (part) =>
  fileURLToPath(
    new URL(`../docs/screenshot-${language}-${part}.png`, import.meta.url),
  );
const leafletDist = new URL("../node_modules/leaflet/dist/", import.meta.url);

const munich = {
  name: "München Hbf",
  stopId: "munich",
  lat: 48.1402,
  lon: 11.5586,
  tz: "Europe/Berlin",
};
const strasbourg = {
  name: "Strasbourg",
  stopId: "strasbourg",
  lat: 48.5851,
  lon: 7.7346,
  tz: "Europe/Paris",
};
const montpellier = {
  name: "Montpellier Saint-Roch",
  stopId: "es-RENFE-Larga-Distancia-y-AVE_87173",
  lat: 43.6048,
  lon: 3.8805,
  tz: "Europe/Paris",
};
const warsaw = {
  name: "Warszawa Centralna",
  stopId: "pl-PKP-Intercity_33605_parent",
  lat: 52.2289,
  lon: 21.0031,
  tz: "Europe/Warsaw",
};
const vienna = {
  name: "Wien Hbf",
  stopId: "vienna",
  lat: 48.185,
  lon: 16.3767,
  tz: "Europe/Vienna",
};

/**
 * @param {string} mode
 * @param {string} displayName
 * @param {object} from
 * @param {object} to
 * @param {string} start
 * @param {string} end
 */
function leg(mode, displayName, from, to, start, end) {
  return {
    mode,
    displayName,
    tripId: displayName,
    startTime: start,
    endTime: end,
    duration: (Date.parse(end) - Date.parse(start)) / 1000,
    from,
    to,
    agencyName: displayName.startsWith("TGV")
      ? "SNCF"
      : displayName.startsWith("ICE")
        ? "DB"
        : "ÖBB",
  };
}

/** @param {ReturnType<typeof leg>[]} legs */
const itinerary = (legs) => ({
  startTime: legs[0].startTime,
  endTime: legs[legs.length - 1].endTime,
  transfers: legs.length - 1,
  legs,
});

/** @param {URL} url */
function plan(url) {
  const date = url.searchParams.get("time")?.slice(0, 10) ?? "2026-12-08";
  if (url.searchParams.get("fromPlace") === montpellier.stopId) {
    return {
      itineraries: [
        itinerary([
          leg(
            "HIGHSPEED_RAIL",
            "TGV INOUI 6204",
            montpellier,
            strasbourg,
            `${date}T05:29:00Z`,
            `${date}T11:02:00Z`,
          ),
          leg(
            "HIGHSPEED_RAIL",
            "ICE 1281",
            strasbourg,
            munich,
            `${date}T11:52:00Z`,
            `${date}T15:58:00Z`,
          ),
        ]),
        itinerary([
          leg(
            "HIGHSPEED_RAIL",
            "TGV INOUI 6210",
            montpellier,
            strasbourg,
            `${date}T07:29:00Z`,
            `${date}T13:02:00Z`,
          ),
          leg(
            "HIGHSPEED_RAIL",
            "ICE 1285",
            strasbourg,
            munich,
            `${date}T13:52:00Z`,
            `${date}T17:58:00Z`,
          ),
        ]),
      ],
    };
  }
  return {
    itineraries: [
      itinerary([
        leg(
          "LONG_DISTANCE",
          "RJX 63",
          munich,
          vienna,
          `${date}T07:27:00Z`,
          `${date}T11:30:00Z`,
        ),
        leg(
          "NIGHT_RAIL",
          "EN 406",
          vienna,
          warsaw,
          `${date}T12:25:00Z`,
          `${date}T20:40:00Z`,
        ),
      ]),
    ],
  };
}

const server = spawn(
  process.execPath,
  [fileURLToPath(new URL("serve.js", import.meta.url))],
  {
    env: { ...process.env, PORT: String(PORT) },
    stdio: "ignore",
  },
);
try {
  await new Promise((resolve) => setTimeout(resolve, 500));
  const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH || undefined;
  const browser = await chromium.launch({ executablePath });
  // A tall phone screen, so that the panel needs no scrolling and elements are not clipped.
  const page = await browser.newPage({
    ...devices["Pixel 7"],
    viewport: { width: 412, height: 2400 },
    locale: language,
  });
  await page.route(
    (url) => url.hostname !== "localhost",
    async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "api.transitous.org")
        return route.fulfill({ json: plan(url) });
      if (url.hostname === "cdnjs.cloudflare.com") {
        const name = url.pathname.split("/").pop()?.replace(".min.", ".") ?? "";
        return route.fulfill({
          path: fileURLToPath(new URL(name, leafletDist)),
        });
      }
      return route.abort();
    },
  );
  const journey = {
    v: 1,
    points: [montpellier, munich, warsaw].map(
      ({ stopId, name, lat, lon, tz }) => ({ id: stopId, name, lat, lon, tz }),
    ),
    stays: [{ type: "nuit", dep: "08:00" }],
    date: "2026-12-08",
    time: "06:00",
  };
  const link = Buffer.from(JSON.stringify(journey)).toString("base64url");
  await page.goto(`http://localhost:${PORT}/?v=${link}`);
  await page.locator(".seg").nth(1).locator(".it.sel").waitFor();
  await page.locator("#frise").waitFor();
  await page.evaluate(() =>
    document.querySelectorAll(".toast").forEach((element) => element.remove()),
  );
  // The map needs online tiles; show the panel alone, without its scroll container.
  await page.addStyleTag({
    content:
      "#map { display: none !important; } body { display: block !important; height: auto !important; } #panel { overflow: visible !important; }",
  });
  const results = await page.locator("#results").boundingBox();
  if (!results) throw new Error("No results to capture");
  await page.screenshot({ path: output("results"), clip: results });
  await page.locator("#frise").screenshot({ path: output("timeline") });
  await browser.close();
  console.log(`Saved ${output("results")} and ${output("timeline")}`);
} finally {
  server.kill();
}

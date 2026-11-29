/**
 * Regenerates data/coverage.json (countries where Transitous has timetables, from its
 * feed definitions, CC0) and data/countries.json (Natural Earth 1:110m outlines, public
 * domain, reduced). Run by hand now and then; it reads GitHub, not the Transitous API.
 * Usage: npm run coverage
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { coveredCountries, reduceCountries } from "./coverage-data.js";

const FEEDS_LISTING =
  "https://api.github.com/repos/public-transport/transitous/contents/feeds";
const FEED_FILE =
  "https://raw.githubusercontent.com/public-transport/transitous/main/feeds/";
const NATURAL_EARTH =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson";

/** @param {string} url */
async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

/** @param {string} name File name in data/. */
const output = (name) =>
  fileURLToPath(new URL(`../data/${name}`, import.meta.url));

/** @type {{ name: string }[]} */
const listing = await getJson(FEEDS_LISTING);
const files = [];
// One file after the other: a few hundred small requests, no hurry.
for (const { name } of listing.filter((entry) => entry.name.endsWith(".json")))
  files.push({ name, feed: await getJson(FEED_FILE + name) });
const countries = coveredCountries(files);
await writeFile(
  output("coverage.json"),
  JSON.stringify(
    {
      source: "https://github.com/public-transport/transitous/tree/main/feeds",
      generated: new Date().toISOString().slice(0, 10),
      countries,
    },
    null,
    2,
  ) + "\n",
);
await writeFile(
  output("countries.json"),
  JSON.stringify(reduceCountries(await getJson(NATURAL_EARTH))),
);
console.log(
  `${countries.length} countries covered, ${files.length} feeds read`,
);

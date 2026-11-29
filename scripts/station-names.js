/**
 * Regenerates the station name dictionary of a country from Wikidata (labels are CC0):
 * data/names/<country>.json (native names, positions, Latin names) and
 * data/names/<country>.<language>.json (names that differ from the Latin one).
 * Run by hand now and then; one query to Wikidata, none to Transitous.
 * Usage: npm run station-names -- jp
 */
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { LANGUAGES, buildDictionary } from "./station-names-data.js";

/**
 * Countries with a dictionary: native label languages, preferred first, and Wikidata
 * item. Naming the item directly keeps the query under Wikidata's 60-second limit (a
 * lookup by ISO code did not).
 * @type {Record<string, { natives: string[], item: string }>}
 */
const COUNTRIES = {
  jp: { natives: ["ja"], item: "Q17" },
  cn: { natives: ["zh-hans", "zh-cn", "zh"], item: "Q148" },
  tw: { natives: ["zh-tw", "zh-hant", "zh"], item: "Q865" },
  kr: { natives: ["ko"], item: "Q884" },
};

const country = process.argv[2] ?? "";
const settings = COUNTRIES[country];
if (!settings) {
  console.error(`Usage: npm run station-names -- <${Object.keys(COUNTRIES)}>`);
  process.exit(1);
}
const { natives } = settings;

// Railway stations (Q55488 and its subclasses: metro, tram stops…) of the country, with
// their position and labels in the native language and the app's languages.
const query = `SELECT ?s ?coord ?label WHERE {
  ?s wdt:P31/wdt:P279* wd:Q55488; wdt:P17 wd:${settings.item}; wdt:P625 ?coord.
  ?s rdfs:label ?label.
  FILTER(LANG(?label) IN (${[...new Set([...natives, ...LANGUAGES])].map((code) => `"${code}"`).join(",")}))
}`;
const url = new URL("https://query.wikidata.org/sparql");
url.searchParams.set("query", query);
const response = await fetch(url, {
  headers: {
    Accept: "application/sparql-results+json",
    // Wikidata asks automated clients to say who they are.
    "User-Agent":
      "escale-station-names/1.0 (https://github.com/Skitourer/escale)",
  },
});
if (!response.ok) throw new Error(`Wikidata: HTTP ${response.status}`);
// A few labels hold raw control characters, which JSON.parse refuses.
const text = (await response.text()).replace(/[\u0000-\u001f]/g, " ");
/** @type {{ results: { bindings: { s: { value: string }, coord: { value: string }, label: { value: string, "xml:lang": string } }[] } }} */
const answer = JSON.parse(text);

/** @type {Map<string, import("./station-names-data.js").WikidataStation>} */
const stations = new Map();
for (const { s, coord, label } of answer.results.bindings) {
  // "Point(139.73 35.75)": longitude first.
  const [lon, lat] = coord.value.slice(6, -1).split(" ").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  const station = stations.get(s.value) ?? { native: "", lat, lon, labels: {} };
  station.labels[label["xml:lang"]] = label.value;
  stations.set(s.value, station);
}
for (const station of stations.values())
  station.native =
    natives.map((code) => station.labels[code]).find(Boolean) ?? "";

// Wikidata answers in no particular order: sorting by item number keeps the files
// identical from one run to the next, so the monthly refresh only shows real changes.
/** @param {string} uri "http://www.wikidata.org/entity/Q12345" */
const itemNumber = (uri) => Number(uri.slice(uri.lastIndexOf("Q") + 1));
const { common, byLanguage } = buildDictionary(
  [...stations.entries()]
    .sort(([a], [b]) => itemNumber(a) - itemNumber(b))
    .map(([, station]) => station)
    .filter((station) => station.native),
);
const folder = fileURLToPath(new URL("../data/names/", import.meta.url));
await mkdir(folder, { recursive: true });
await writeFile(`${folder}${country}.json`, JSON.stringify(common));
for (const [code, labels] of Object.entries(byLanguage))
  await writeFile(`${folder}${country}.${code}.json`, JSON.stringify(labels));
console.log(`${common.native.length} stations written for ${country}`);

/**
 * Pure helpers for `npm run station-names`: a dictionary of station names in the app's
 * languages, built from Wikidata labels, for countries whose stations are named in
 * another script (Japanese first).
 */
import { nativeKey } from "../src/station-names.js";

/** Languages of the app (see src/i18n.js), English first as the fallback source. */
export const LANGUAGES = [
  "en",
  "fr",
  "de",
  "es",
  "it",
  "pl",
  "nl",
  "pt",
  "ro",
  "cs",
  "sv",
  "el",
  "uk",
  "ar",
  "zh",
];

/**
 * Words meaning "station" around a label ("Ōji Station", "Bahnhof Ōji", "王子站"): the
 * app shows names, and the word would repeat what every result already says.
 * @type {Record<string, RegExp>}
 */
const STATION_WORDS = {
  en: /\s+(?:railway |railroad |metro |subway |train )?station$/i,
  fr: /^gare (?:de |du |des |d')?/i,
  de: /^bahnhof\s+|\s+bahnhof$/i,
  es: /^estación (?:de )?/i,
  it: /^stazione (?:di )?/i,
  pl: /^stacja (?:kolejowa )?/i,
  nl: /^station\s+|\s+station$/i,
  pt: /^estação (?:de )?/i,
  ro: /^gara /i,
  cs: /^(?:stanice|nádraží) /i,
  sv: /\s+station$/i,
  el: /^σταθμός /i,
  uk: /^(?:станція|вокзал) /i,
  ar: /^محطة /,
  zh: /(?:火?车站|車站|站)$/,
};

/**
 * A Wikidata label without the word "station" nor a trailing disambiguation in
 * brackets ("Ōji Station (Tokyo)" → "Ōji").
 * @param {string} label
 * @param {string} language
 */
export function bareLabel(label, language) {
  const withoutBrackets = label.replace(/\s*[(（][^)）]*[)）]$/, "");
  const stationWord = STATION_WORDS[language];
  return (
    stationWord ? withoutBrackets.replace(stationWord, "") : withoutBrackets
  ).trim();
}

/**
 * @typedef {object} WikidataStation
 * @property {string} native Label in the country's language ("王子駅").
 * @property {number} lat
 * @property {number} lon
 * @property {Record<string, string>} labels Labels by language code.
 */

/**
 * Dictionary files: `common` holds each station's native key, position and Latin name
 * (from the English label, else the French one); `byLanguage`
 * holds, per language, only the names that differ from the Latin one.
 * @param {WikidataStation[]} stations
 */
export function buildDictionary(stations) {
  /** @type {{ native: string, lat: number, lon: number, latin: string }[]} */
  const kept = [];
  /** @type {Record<string, Record<string, string>>} */
  const byLanguage = Object.fromEntries(LANGUAGES.map((code) => [code, {}]));
  /** @type {Map<string, Record<string, string>>} */
  const labelsOf = new Map();
  for (const station of stations) {
    // English first: in China or Korea the French label is often an exonym ("Pékin"),
    // kept for French readers; in Japan both are the same romanisation.
    const latin =
      (station.labels.en && bareLabel(station.labels.en, "en")) ||
      (station.labels.fr && bareLabel(station.labels.fr, "fr"));
    const native = nativeKey(station.native);
    if (!latin || !native) continue;
    const index = String(kept.length);
    kept.push({ native, lat: station.lat, lon: station.lon, latin });
    labelsOf.set(index, station.labels);
    for (const code of LANGUAGES) {
      const label =
        station.labels[code] && bareLabel(station.labels[code], code);
      // The same name as the native one (Chinese often) or the Latin one adds nothing.
      if (label && label !== latin && nativeKey(label) !== native)
        byLanguage[code][index] = label;
    }
  }
  return {
    common: {
      native: kept.map((station) => station.native),
      // 0.001° (about 100 m) is precise enough to tell namesakes apart.
      lat: kept.map((station) => Math.round(station.lat * 1000)),
      lon: kept.map((station) => Math.round(station.lon * 1000)),
      latin: kept.map((station) => station.latin),
    },
    byLanguage,
  };
}

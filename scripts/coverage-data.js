/**
 * Pure helpers for `npm run coverage`: which countries Transitous has timetables for, and
 * light country outlines for the coverage map.
 */

/**
 * @typedef {object} FeedSource One source of a Transitous feed definition.
 * @property {string} [spec] "gtfs" (or none), "netex", "gtfs-rt", "gbfs", "siri"…
 * @property {boolean} [skip] Disabled by Transitous (expired, broken…).
 */

/** Specs that carry timetables; realtime, bike sharing and SIRI only add to them. */
const TIMETABLE_SPECS = new Set(["gtfs", "netex"]);

/**
 * Country of a feed definition file: "fr.json" and "ca-qc.json" are France and Canada;
 * "eu.json" gathers pan-European operators and is no country.
 * @param {string} fileName
 * @returns {string | null} ISO 3166-1 alpha-2 code, in capitals.
 */
export function countryOfFeedFile(fileName) {
  const match = /^([a-z]{2})(?:-[a-z0-9]+)?\.json$/.exec(fileName);
  if (!match || match[1] === "eu") return null;
  return match[1].toUpperCase();
}

/**
 * Whether a feed definition has at least one timetable source in use.
 * @param {{ sources?: FeedSource[] }} feed
 */
export function hasTimetables(feed) {
  return (feed.sources ?? []).some(
    (source) => !source.skip && TIMETABLE_SPECS.has(source.spec ?? "gtfs"),
  );
}

/**
 * Countries with timetables, sorted.
 * @param {{ name: string, feed: { sources?: FeedSource[] } }[]} files
 * @returns {string[]}
 */
export function coveredCountries(files) {
  const countries = new Set();
  for (const { name, feed } of files) {
    const country = countryOfFeedFile(name);
    if (country && hasTimetables(feed)) countries.add(country);
  }
  return [...countries].sort();
}

/**
 * @typedef {number[][]} Ring
 * @typedef {{ type: "Polygon", coordinates: Ring[] } | { type: "MultiPolygon", coordinates: Ring[][] }} Geometry
 * @typedef {{ type: "Feature", properties: Record<string, unknown>, geometry: Geometry }} Feature
 */

/** Coordinates rounded to 0.01° (about 1 km): plenty for a small overview map. */
const COORDINATE_DECIMALS = 2;

/** @param {Ring} ring */
function roundRing(ring) {
  const factor = 10 ** COORDINATE_DECIMALS;
  /** @type {Ring} */
  const rounded = [];
  for (const [lon, lat] of ring) {
    const point = [
      Math.round(lon * factor) / factor,
      Math.round(lat * factor) / factor,
    ];
    const previous = rounded.at(-1);
    if (!previous || previous[0] !== point[0] || previous[1] !== point[1])
      rounded.push(point);
  }
  return rounded;
}

/**
 * Natural Earth countries reduced to what the map needs: the ISO code ("EH" variant,
 * because the plain one is -99 for France and Norway) and rounded outlines, without
 * Antarctica.
 * @param {{ features: Feature[] }} naturalEarth
 */
export function reduceCountries(naturalEarth) {
  return {
    type: "FeatureCollection",
    features: naturalEarth.features
      .filter((feature) => feature.properties.ISO_A2_EH !== "AQ")
      .map((feature) => ({
        type: "Feature",
        properties: { code: String(feature.properties.ISO_A2_EH) },
        geometry:
          feature.geometry.type === "Polygon"
            ? {
                type: "Polygon",
                coordinates: feature.geometry.coordinates.map(roundRing),
              }
            : {
                type: "MultiPolygon",
                coordinates: feature.geometry.coordinates.map((polygon) =>
                  polygon.map(roundRing),
                ),
              },
      })),
  };
}

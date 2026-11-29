/**
 * "City (all stations)": groups the main-line stations of a city so that a journey can
 * start or end at any of them, as on rail operators' sites. Pure module.
 */

/** Agreed with the owner: at most 6 plan requests per segment. */
export const MAX_STATION_REQUESTS = 6;

/** Modes of trains that leave from main-line stations (metro, tram and suburban excluded). */
const MAIN_LINE_MODES = new Set([
  "HIGHSPEED_RAIL",
  "LONG_DISTANCE",
  "NIGHT_RAIL",
  "REGIONAL_RAIL",
  "REGIONAL_FAST_RAIL",
  "RAIL",
]);

/** @typedef {import("./types.js").GeocodeMatch} GeocodeMatch */
/** @typedef {import("./types.js").Place} Place */
/** @typedef {import("./types.js").Station} Station */

/** @param {GeocodeMatch} match */
function isMainLineStation(match) {
  return (match.modes ?? []).some((mode) => MAIN_LINE_MODES.has(mode));
}

/**
 * City areas the typed text matched, e.g. "Paris" for Paris Gare de Lyon.
 * @param {GeocodeMatch} match
 */
function matchedCity(match) {
  const city = (match.areas ?? []).find((area) => area.default);
  return city?.matched ? city.name : null;
}

/** @param {GeocodeMatch} match */
const importanceOf = (match) => match.importance ?? 0;

/**
 * One "all stations" place per city with at least two main-line stations among the
 * matches, most important stations first, at most MAX_STATION_REQUESTS of them.
 * @param {GeocodeMatch[]} matches
 * @returns {Place[]}
 */
export function cityGroups(matches) {
  /** @type {Map<string, GeocodeMatch[]>} */
  const groups = new Map();
  for (const match of matches) {
    const city = matchedCity(match);
    if (match.type !== "STOP" || !city || !isMainLineStation(match)) continue;
    const key = `${match.country ?? ""}|${city}`;
    groups.set(key, [...(groups.get(key) ?? []), match]);
  }
  return [...groups.values()]
    .filter((stations) => stations.length >= 2)
    .map((stations) => {
      const ranked = [...stations]
        .sort((a, b) => importanceOf(b) - importanceOf(a))
        .slice(0, MAX_STATION_REQUESTS);
      const first = ranked[0];
      const city = /** @type {string} */ (matchedCity(first));
      /** @type {Place} */
      const place = {
        id: `city:${first.country ?? ""}:${city}`,
        name: city,
        lat: average(ranked.map((station) => station.lat)),
        lon: average(ranked.map((station) => station.lon)),
        stations: ranked.map(({ id, name, lat, lon, tz }) => ({
          id,
          name,
          lat,
          lon,
          ...(tz ? { tz } : {}),
        })),
      };
      if (first.tz) place.tz = first.tz;
      if (first.country) place.country = first.country;
      return place;
    });
}

/** @param {number[]} values */
function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Stations to search from or to: the city's stations, or the place itself.
 * @param {Place} place
 * @returns {Station[]}
 */
export function stationsOf(place) {
  return place.stations?.length ? place.stations : [place];
}

/**
 * Station pairs to request for a segment, at most MAX_STATION_REQUESTS. When both ends
 * are cities, the least important stations of the larger side are dropped first.
 * @param {Place} from
 * @param {Place} to
 */
export function stationPairs(from, to) {
  let origins = stationsOf(from);
  let destinations = stationsOf(to);
  while (origins.length * destinations.length > MAX_STATION_REQUESTS) {
    if (origins.length >= destinations.length) origins = origins.slice(0, -1);
    else destinations = destinations.slice(0, -1);
  }
  return origins.flatMap((origin) =>
    destinations.map((destination) => ({ from: origin, to: destination })),
  );
}

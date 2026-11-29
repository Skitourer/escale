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
 * Lower case without accents, to compare what the user typed with city names.
 * @param {string} text
 */
function simplify(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * City of a station (its default area, e.g. "Paris" for Paris Gare de Lyon) when it
 * starts with the typed text. Transitous' own `matched` flag is false even then, as seen
 * in a real answer for "Paris".
 * @param {GeocodeMatch} match
 * @param {string} query
 */
function matchedCity(match, query) {
  const city = (match.areas ?? []).find((area) => area.default)?.name;
  return city && simplify(city).startsWith(simplify(query)) ? city : null;
}

/** @param {GeocodeMatch} match */
const importanceOf = (match) => match.importance ?? 0;

/**
 * One "all stations" place per city with at least two main-line stations among the
 * matches, most important stations first, at most MAX_STATION_REQUESTS of them.
 * @param {GeocodeMatch[]} matches
 * @param {string} query Text typed by the user.
 * @returns {Place[]}
 */
export function cityGroups(matches, query) {
  /** @type {Map<string, GeocodeMatch[]>} */
  const groups = new Map();
  for (const match of matches) {
    const city = matchedCity(match, query);
    if (match.type !== "STOP" || !city || !isMainLineStation(match)) continue;
    const key = `${match.country ?? ""}|${city}`;
    const group = groups.get(key) ?? [];
    if (!group.some((other) => other.id === match.id))
      groups.set(key, [...group, match]);
  }
  return [...groups.values()]
    .filter((stations) => stations.length >= 2)
    .map((stations) => {
      const ranked = [...stations]
        .sort((a, b) => importanceOf(b) - importanceOf(a))
        .slice(0, MAX_STATION_REQUESTS);
      const first = ranked[0];
      const city = /** @type {string} */ (matchedCity(first, query));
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

/** @typedef {import("./types.js").MapStop} MapStop */

/**
 * Main-line stations of a city from a map/stops answer: one entry per station (platforms
 * share a parent), most important first, at most MAX_STATION_REQUESTS.
 * @param {MapStop[]} stops
 * @returns {Station[]}
 */
export function pickCityStations(stops) {
  /** @type {Map<string, MapStop>} */
  const byStation = new Map();
  for (const stop of stops) {
    if (!(stop.modes ?? []).some((mode) => MAIN_LINE_MODES.has(mode))) continue;
    const key = stop.parentId ?? stop.stopId;
    const known = byStation.get(key);
    if (!known || (stop.importance ?? 0) > (known.importance ?? 0))
      byStation.set(key, stop);
  }
  return [...byStation.values()]
    .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0))
    .slice(0, MAX_STATION_REQUESTS)
    .map(({ stopId, name, lat, lon, tz }) => ({
      id: stopId,
      name,
      lat,
      lon,
      ...(tz ? { tz } : {}),
    }));
}

/**
 * The city with its complete station list, the single station when only one was found,
 * or the city unchanged when the list is empty.
 * @param {Place} city
 * @param {Station[]} stations
 * @returns {Place}
 */
export function withStations(city, stations) {
  if (stations.length === 0) return city;
  if (stations.length === 1) {
    const [only] = stations;
    return { ...only, ...(city.country ? { country: city.country } : {}) };
  }
  return { ...city, stations };
}

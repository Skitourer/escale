/**
 * "City (all stations)": groups the main-line stations of a city so that a journey can
 * start or end at any of them, as on rail operators' sites. Pure module.
 */

import { latinName } from "./transliterate.js";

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

/**
 * The town to offer as "all stations" from a place search: the first answer (the
 * geocoder ranks European towns first) when its name starts with the typed text. Its
 * stations are still to be found (map search).
 * @param {GeocodeMatch[]} places
 * @param {string} query
 * @returns {Place | null}
 */
export function townFromPlaces(places, query) {
  const [first] = places;
  if (!first || first.type !== "PLACE") return null;
  if (!simplify(first.name).startsWith(simplify(query))) return null;
  return {
    id: `city:${first.country ?? ""}:${first.name}`,
    name: first.name,
    lat: first.lat,
    lon: first.lon,
    ...(first.tz ? { tz: first.tz } : {}),
    ...(first.country ? { country: first.country } : {}),
    stations: [],
  };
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
 * Stops closer than this are one station: feeds place the same station a few hundred
 * metres apart (Paris Saint-Lazare and Haussmann Saint-Lazare), while Paris Nord and
 * Paris Est, the closest distinct main-line stations seen, are 470 m apart.
 */
const SAME_STATION_METRES = 400;

const LONG_DISTANCE_MODES = new Set([
  "HIGHSPEED_RAIL",
  "LONG_DISTANCE",
  "NIGHT_RAIL",
]);

/** Mean Earth radius (IUGG), for distances. */
const EARTH_RADIUS_METRES = 6371008;

/**
 * Distance in metres, flat-Earth approximation: exact enough within a city.
 * @param {{ lat: number, lon: number }} a
 * @param {{ lat: number, lon: number }} b
 */
function metresBetween(a, b) {
  const radians = Math.PI / 180;
  const x =
    (b.lon - a.lon) * radians * Math.cos(((a.lat + b.lat) / 2) * radians);
  const y = (b.lat - a.lat) * radians;
  return EARTH_RADIUS_METRES * Math.hypot(x, y);
}

/**
 * Transitous prefixes every stop id with its feed name ("de-DELFI_000008700011").
 * @param {MapStop} stop
 */
const feedOf = (stop) => stop.stopId.split("_")[0];

/** @param {MapStop} stop */
const servesLongDistance = (stop) =>
  (stop.modes ?? []).some((mode) => LONG_DISTANCE_MODES.has(mode));

/** @param {MapStop[]} cluster */
const feedCount = (cluster) => new Set(cluster.map(feedOf)).size;

/**
 * Groups stops into stations: each stop joins the first station (by importance) within
 * SAME_STATION_METRES. Every feed lists the same station again (Paris Saint-Lazare
 * comes from 5 feeds, under 4 names).
 * @param {MapStop[]} stops
 * @returns {MapStop[][]}
 */
function clusterStops(stops) {
  /** @type {MapStop[][]} */
  const clusters = [];
  const byImportance = [...stops].sort(
    (a, b) => (b.importance ?? 0) - (a.importance ?? 0),
  );
  for (const stop of byImportance) {
    const cluster = clusters.find(
      ([first]) => metresBetween(first, stop) < SAME_STATION_METRES,
    );
    if (cluster) cluster.push(stop);
    else clusters.push([stop]);
  }
  return clusters;
}

/**
 * Main stations first. A station listed by many feeds is a hub: Paris Saint-Lazare is in
 * 5 feeds, the suburban-only Nation in 1, although the geocoder rates both alike. Then
 * long-distance service, then importance.
 * @param {MapStop[]} a
 * @param {MapStop[]} b
 */
function compareClusters(a, b) {
  return (
    feedCount(b) - feedCount(a) ||
    Number(b.some(servesLongDistance)) - Number(a.some(servesLongDistance)) ||
    (b[0].importance ?? 0) - (a[0].importance ?? 0)
  );
}

/**
 * "ROMA TERMINI" as "Roma Termini": some feeds write every name in capitals.
 * @param {string} name
 */
function readableCase(name) {
  if (name !== name.toUpperCase() || name === name.toLowerCase()) return name;
  return name
    .toLowerCase()
    .replace(
      /(^|[\s\-.'(/])(\p{L})/gu,
      (_, before, letter) => before + letter.toUpperCase(),
    );
}

/**
 * Readable name of a station: one that names the city ("Paris-Nord" rather than
 * "Magenta", an RER stop next to it), else the name of its long-distance stop ("Roma
 * Ostiense" rather than "Porta San Paolo", the suburban stop next to it), not in
 * capitals, not abbreviated, the base of other names ("Paris Gare de Lyon" rather than
 * "Paris-Gare-de-Lyon", given "Paris Gare de Lyon Hall 1 - 2"), the shortest.
 * @param {MapStop[]} cluster
 * @param {string} cityName
 */
function stationName(cluster, cityName) {
  const city = simplify(cityName);
  const names = [...new Set(cluster.map((stop) => stop.name))];
  const longDistanceNames = new Set(
    cluster.filter(servesLongDistance).map((stop) => stop.name),
  );
  /**
   * Comparable form in Latin letters: the city may be named "Kyiv" and its stations
   * "Київ-…", and feeds mix both scripts.
   * @param {string} name
   */
  const spelled = (name) =>
    simplify(latinName(name, cluster[0], "")).replace(/\.$/, "");
  /** @param {string} name */
  const namesCity = (name) =>
    simplify(name).includes(city) || spelled(name).includes(city);
  /**
   * A name cut in the middle of a word of another one ("Kyiv-Pas" for
   * "Київ-Пасажирський") is an abbreviation.
   * @param {string} name
   */
  const isAbbreviation = (name) =>
    names.some((other) => {
      const [short, long] = [spelled(name), spelled(other)];
      return (
        long.length > short.length &&
        long.startsWith(short) &&
        /\p{L}/u.test(long[short.length])
      );
    });
  /** @param {string} name */
  const score = (name) =>
    (namesCity(name) ? 0 : longDistanceNames.has(name) ? 2 : 4) +
    (name === name.toUpperCase() ? 1 : 0);
  /** @param {string} name */
  const longerVariants = (name) =>
    names.filter((other) => other.startsWith(`${name} `)).length;
  const [best] = names.sort(
    (a, b) =>
      score(a) - score(b) ||
      Number(isAbbreviation(a)) - Number(isAbbreviation(b)) ||
      longerVariants(b) - longerVariants(a) ||
      a.length - b.length,
  );
  return readableCase(best);
}

/**
 * Stop to plan from: one with long-distance trains if any, then the most important.
 * @param {MapStop[]} cluster
 */
function plannedStop(cluster) {
  return (
    cluster.find(servesLongDistance) ?? /** @type {MapStop} */ (cluster[0])
  );
}

/**
 * Main-line stations of a city from a map/stops answer, one entry per station (stops
 * close together are merged), main stations first, at most MAX_STATION_REQUESTS.
 * @param {MapStop[]} stops
 * @param {string} cityName
 * @returns {Station[]}
 */
export function pickCityStations(stops, cityName) {
  return clusterStops(stops.filter(isMainLineStop))
    .sort(compareClusters)
    .slice(0, MAX_STATION_REQUESTS)
    .map((cluster) => toStation(cluster, cityName));
}

/** @param {MapStop} stop */
const isMainLineStop = (stop) =>
  (stop.modes ?? []).some((mode) => MAIN_LINE_MODES.has(mode));

/**
 * @param {MapStop[]} cluster Stops of one station.
 * @param {string} cityName
 * @returns {Station}
 */
function toStation(cluster, cityName) {
  const { stopId, lat, lon, tz } = plannedStop(cluster);
  return {
    id: stopId,
    name: stationName(cluster, cityName),
    lat,
    lon,
    ...(tz ? { tz } : {}),
  };
}

/**
 * The main-line station closest to a point (the traveller's position, a tap on the
 * map), or null when none is among the stops.
 * @param {MapStop[]} stops Stops around the point.
 * @param {{ lat: number, lon: number }} point
 * @returns {Station | null}
 */
export function nearestStation(stops, point) {
  /** @param {MapStop[]} cluster */
  const distance = (cluster) =>
    Math.min(...cluster.map((stop) => metresBetween(stop, point)));
  const [nearest] = clusterStops(stops.filter(isMainLineStop)).sort(
    (a, b) => distance(a) - distance(b),
  );
  // No city to name the station after: any name will do, the readable rules still apply.
  return nearest ? toStation(nearest, "") : null;
}

/**
 * Whether a place is one of the city's stations (the same station from another feed),
 * so that it is not suggested twice.
 * @param {{ lat: number, lon: number }} place
 * @param {Station[]} cityStations
 */
export function isCityStation(place, cityStations) {
  return cityStations.some(
    (station) => metresBetween(station, place) < SAME_STATION_METRES,
  );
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

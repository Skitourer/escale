/**
 * Validation of journeys coming from outside the app (share links, device storage).
 * Anything that does not match the expected shape is rejected, so that untrusted data
 * never reaches the page or the time zone functions.
 */

import { isModuleId, normaliseModules } from "./modules.js";

/**
 * @typedef {object} SavedJourney
 * @property {number} v Format version.
 * @property {(import("./types.js").Place | null)[]} points
 * @property {import("./types.js").Stay[]} stays
 * @property {string} date
 * @property {string} time
 * @property {import("./types.js").SearchOptions} [opts]
 * @property {(string | null)[]} [sel]
 * @property {string} [name]
 * @property {number} [saved]
 * @property {import("./types.js").Itinerary[]} [trips] The chosen train of each
 *   segment, kept with saved journeys (never in share links) to show them offline.
 */

const FORMAT_VERSION = 1;
const MAX_PLACES = 12;
/** Same cap as MAX_STATION_REQUESTS in cities.js. */
const MAX_CITY_STATIONS = 6;
/** Same cap as MAX_CHOICES in choices.js. */
const MAX_CHOICES = 3;
const MAX_TEXT_LENGTH = 300;
const MAX_TRANSFER_MINUTES = 120;
const MAX_TRANSFERS = 10;
const MINUTES_PER_DAY = 1440;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Generous caps for a saved itinerary, far above real ones. */
const MAX_LEGS = 30;
const MAX_STOPS_PER_LEG = 300;
const MAX_GEOMETRY_LENGTH = 200_000;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Error raised when a journey has an unexpected shape. */
export class InvalidJourneyError extends Error {}

/**
 * @param {boolean} condition
 * @param {string} reason
 * @returns {asserts condition}
 */
function check(condition, reason) {
  if (!condition) throw new InvalidJourneyError(reason);
}

/** @param {unknown} value */
const isRecord = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** @param {unknown} value */
const isText = (value) =>
  typeof value === "string" &&
  value.length > 0 &&
  value.length <= MAX_TEXT_LENGTH;

/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 */
const isNumberBetween = (value, min, max) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;

/** @param {string} timeZone */
function isTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {unknown} value
 * @returns {import("./types.js").Place | null}
 */
export function parsePlace(value) {
  if (value === null) return null;
  check(isRecord(value), "place is not an object");
  const place = /** @type {Record<string, unknown>} */ (value);
  check(isText(place.id) && isText(place.name), "place without id or name");
  check(
    isNumberBetween(place.lat, -90, 90) &&
      isNumberBetween(place.lon, -180, 180),
    "place without coordinates",
  );
  /** @type {import("./types.js").Place} */
  const parsed = {
    id: /** @type {string} */ (place.id),
    name: /** @type {string} */ (place.name),
    lat: /** @type {number} */ (place.lat),
    lon: /** @type {number} */ (place.lon),
  };
  if (place.tz !== undefined) {
    check(
      isText(place.tz) && isTimeZone(/** @type {string} */ (place.tz)),
      "unknown time zone",
    );
    parsed.tz = /** @type {string} */ (place.tz);
  }
  if (place.country !== undefined) {
    check(isText(place.country), "invalid country");
    parsed.country = /** @type {string} */ (place.country);
  }
  if (place.stations !== undefined) {
    check(
      Array.isArray(place.stations) &&
        place.stations.length >= 2 &&
        place.stations.length <= MAX_CITY_STATIONS,
      "invalid city stations",
    );
    parsed.stations = place.stations.map((station) => {
      check(isRecord(station) && station.stations === undefined, "nested city");
      const { id, name, lat, lon, tz } =
        /** @type {import("./types.js").Place} */ (parsePlace(station));
      return { id, name, lat, lon, ...(tz ? { tz } : {}) };
    });
  }
  if (place.choices !== undefined) {
    check(
      Array.isArray(place.choices) &&
        place.choices.length >= 2 &&
        place.choices.length <= MAX_CHOICES,
      "invalid stopover choices",
    );
    parsed.choices = place.choices.map((choice) => {
      check(isRecord(choice) && choice.choices === undefined, "nested choices");
      return /** @type {import("./types.js").Place} */ (parsePlace(choice));
    });
  }
  return parsed;
}

/**
 * @param {unknown} value
 * @returns {import("./types.js").Stay}
 */
function parseStay(value) {
  check(isRecord(value), "stay is not an object");
  const stay = /** @type {Record<string, unknown>} */ (value);
  if (stay.type === "nuit") {
    check(
      typeof stay.dep === "string" && TIME.test(stay.dep),
      "invalid night departure time",
    );
    return { type: "nuit", dep: /** @type {string} */ (stay.dep) };
  }
  check(
    stay.type === "pause" &&
      Number.isInteger(stay.min) &&
      isNumberBetween(stay.min, 0, MINUTES_PER_DAY),
    "invalid stay",
  );
  return { type: "pause", min: /** @type {number} */ (stay.min) };
}

/**
 * @param {unknown} value
 * @returns {import("./types.js").SearchOptions}
 */
function parseOptions(value) {
  check(isRecord(value), "options are not an object");
  const options = /** @type {Record<string, unknown>} */ (value);
  check(typeof options.trainOnly === "boolean", "invalid train-only option");
  check(
    isNumberBetween(options.minTransfer, 0, MAX_TRANSFER_MINUTES),
    "invalid minimum transfer time",
  );
  check(
    Number.isInteger(options.maxTransfers) &&
      isNumberBetween(options.maxTransfers, 0, MAX_TRANSFERS),
    "invalid maximum transfers",
  );
  /** @type {import("./types.js").SearchOptions} */
  const parsed = {
    trainOnly: /** @type {boolean} */ (options.trainOnly),
    minTransfer: /** @type {number} */ (options.minTransfer),
    maxTransfers: /** @type {number} */ (options.maxTransfers),
  };
  // Travel modules were added in 0.3; older links simply have none.
  if (options.modules !== undefined) {
    check(
      Array.isArray(options.modules) &&
        options.modules.every((id) => typeof id === "string" && isModuleId(id)),
      "unknown travel module",
    );
    parsed.modules = normaliseModules(
      /** @type {string[]} */ (options.modules),
    );
  }
  return parsed;
}

/** @param {unknown} value */
const isDateTime = (value) =>
  typeof value === "string" &&
  value.length <= 40 &&
  Number.isFinite(Date.parse(value));

/** @param {unknown} value */
function isHttpsUrl(value) {
  if (!isText(value)) return false;
  try {
    return new URL(/** @type {string} */ (value)).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * @param {unknown} value
 * @returns {import("./types.js").StopPoint}
 */
function parseStop(value) {
  check(isRecord(value), "stop is not an object");
  const stop = /** @type {Record<string, unknown>} */ (value);
  check(isText(stop.name), "stop without name");
  check(
    isNumberBetween(stop.lat, -90, 90) && isNumberBetween(stop.lon, -180, 180),
    "stop without coordinates",
  );
  /** @type {import("./types.js").StopPoint} */
  const parsed = {
    name: /** @type {string} */ (stop.name),
    lat: /** @type {number} */ (stop.lat),
    lon: /** @type {number} */ (stop.lon),
  };
  if (stop.stopId !== undefined) {
    check(isText(stop.stopId), "invalid stop id");
    parsed.stopId = /** @type {string} */ (stop.stopId);
  }
  if (stop.tz !== undefined) {
    check(
      isText(stop.tz) && isTimeZone(/** @type {string} */ (stop.tz)),
      "unknown time zone",
    );
    parsed.tz = /** @type {string} */ (stop.tz);
  }
  for (const key of /** @type {const} */ (["arrival", "departure"])) {
    if (stop[key] === undefined) continue;
    check(isDateTime(stop[key]), "invalid stop time");
    parsed[key] = /** @type {string} */ (stop[key]);
  }
  return parsed;
}

/** Optional texts of a leg, copied when valid. */
const LEG_TEXTS = /** @type {const} */ ([
  "displayName",
  "routeShortName",
  "tripShortName",
  "tripId",
  "agencyName",
  "reservation",
]);

/**
 * @param {unknown} value
 * @returns {import("./types.js").Leg}
 */
function parseLeg(value) {
  check(isRecord(value), "leg is not an object");
  const leg = /** @type {Record<string, unknown>} */ (value);
  check(isText(leg.mode), "leg without mode");
  check(
    isDateTime(leg.startTime) && isDateTime(leg.endTime),
    "leg without times",
  );
  /** @type {import("./types.js").Leg} */
  const parsed = {
    mode: /** @type {string} */ (leg.mode),
    startTime: /** @type {string} */ (leg.startTime),
    endTime: /** @type {string} */ (leg.endTime),
    duration: isNumberBetween(leg.duration, 0, 1e7)
      ? /** @type {number} */ (leg.duration)
      : 0,
    from: parseStop(leg.from),
    to: parseStop(leg.to),
  };
  for (const key of LEG_TEXTS) {
    if (leg[key] === undefined) continue;
    check(isText(leg[key]), `invalid ${key}`);
    parsed[key] = /** @type {string} */ (leg[key]);
  }
  // Ticket links: kept when they are plain https addresses, dropped otherwise, so that
  // an odd address in a feed never loses a saved journey.
  for (const key of /** @type {const} */ (["agencyUrl", "agencyFareUrl"])) {
    if (isHttpsUrl(leg[key])) parsed[key] = /** @type {string} */ (leg[key]);
  }
  for (const key of /** @type {const} */ (["realTime", "bikesAllowed"])) {
    if (leg[key] === undefined) continue;
    check(typeof leg[key] === "boolean", `invalid ${key}`);
    parsed[key] = /** @type {boolean} */ (leg[key]);
  }
  if (leg.wheelchairAccessible !== undefined) {
    check(
      leg.wheelchairAccessible === "ACCESSIBLE" ||
        leg.wheelchairAccessible === "NOT_ACCESSIBLE",
      "invalid accessibility",
    );
    parsed.wheelchairAccessible = leg.wheelchairAccessible;
  }
  if (leg.intermediateStops !== undefined) {
    check(
      Array.isArray(leg.intermediateStops) &&
        leg.intermediateStops.length <= MAX_STOPS_PER_LEG,
      "invalid intermediate stops",
    );
    parsed.intermediateStops = leg.intermediateStops.map(parseStop);
  }
  if (leg.legGeometry !== undefined) {
    check(isRecord(leg.legGeometry), "invalid geometry");
    const geometry = /** @type {Record<string, unknown>} */ (leg.legGeometry);
    check(
      typeof geometry.points === "string" &&
        geometry.points.length <= MAX_GEOMETRY_LENGTH &&
        (geometry.precision === undefined ||
          (Number.isInteger(geometry.precision) &&
            isNumberBetween(geometry.precision, 1, 10))),
      "invalid geometry",
    );
    parsed.legGeometry = {
      points: geometry.points,
      ...(geometry.precision !== undefined
        ? { precision: /** @type {number} */ (geometry.precision) }
        : {}),
    };
  }
  return parsed;
}

/**
 * @param {unknown} value
 * @returns {import("./types.js").Itinerary}
 */
function parseItinerary(value) {
  check(isRecord(value), "itinerary is not an object");
  const itinerary = /** @type {Record<string, unknown>} */ (value);
  check(
    isDateTime(itinerary.startTime) && isDateTime(itinerary.endTime),
    "itinerary without times",
  );
  check(
    Array.isArray(itinerary.legs) &&
      itinerary.legs.length > 0 &&
      itinerary.legs.length <= MAX_LEGS,
    "invalid legs",
  );
  return {
    startTime: /** @type {string} */ (itinerary.startTime),
    endTime: /** @type {string} */ (itinerary.endTime),
    transfers: isNumberBetween(itinerary.transfers, 0, MAX_LEGS)
      ? /** @type {number} */ (itinerary.transfers)
      : 0,
    legs: itinerary.legs.map(parseLeg),
  };
}

/**
 * Returns a clean copy of a journey, or throws InvalidJourneyError.
 * @param {unknown} value
 * @returns {SavedJourney}
 */
export function parseJourney(value) {
  check(isRecord(value), "journey is not an object");
  const journey = /** @type {Record<string, unknown>} */ (value);
  check(journey.v === FORMAT_VERSION, "unknown format version");
  check(
    Array.isArray(journey.points) &&
      journey.points.length >= 2 &&
      journey.points.length <= MAX_PLACES,
    "invalid places",
  );
  check(
    Array.isArray(journey.stays) &&
      journey.stays.length === journey.points.length - 2,
    "invalid stays",
  );
  check(
    typeof journey.date === "string" && DATE.test(journey.date),
    "invalid date",
  );
  check(
    typeof journey.time === "string" &&
      (journey.time === "" || TIME.test(journey.time)),
    "invalid time",
  );
  /** @type {SavedJourney} */
  const parsed = {
    v: FORMAT_VERSION,
    points: journey.points.map(parsePlace),
    stays: journey.stays.map(parseStay),
    date: journey.date,
    time: journey.time,
  };
  if (journey.opts !== undefined) parsed.opts = parseOptions(journey.opts);
  if (journey.name !== undefined) {
    check(isText(journey.name), "invalid name");
    parsed.name = /** @type {string} */ (journey.name);
  }
  if (journey.saved !== undefined) {
    check(
      isNumberBetween(journey.saved, 0, Number.MAX_SAFE_INTEGER),
      "invalid save date",
    );
    parsed.saved = /** @type {number} */ (journey.saved);
  }
  if (journey.trips !== undefined) {
    check(
      Array.isArray(journey.trips) &&
        journey.trips.length === journey.points.length - 1,
      "invalid trips",
    );
    parsed.trips = journey.trips.map(parseItinerary);
  }
  return parsed;
}

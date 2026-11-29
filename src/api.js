/** Transitous (MOTIS 2) API client: https://transitous.org/api/ */

import { cityGroups, townFromPlaces } from "./cities.js";
import { cleanItineraries } from "./itinerary.js";
import { moduleParameters } from "./modules.js";

const API_BASE = "https://api.transitous.org/api";
const PLAN_PATH = "/v5/plan";
const GEOCODE_PATH = "/v1/geocode";
const MAP_STOPS_PATH = "/v1/map/stops";
/**
 * Half size of the box searched around a city, in degrees: about 10 km, enough for the
 * stations of Paris or Berlin without reaching the next towns' main stations.
 */
const CITY_BOX = { lat: 0.09, lon: 0.13 };
export const MAX_SUGGESTIONS = 8;
/** 36 hours: long enough for two night trains in one segment. */
const MAX_TRAVEL_MINUTES = 2160;
/** Rail and the urban modes needed to cross a city between two stations. */
const TRAIN_ONLY_MODES = "RAIL,SUBWAY,TRAM,FERRY";

/** Error with the HTTP status of a failed request. */
export class ApiError extends Error {
  /**
   * @param {"geocode" | "plan"} operation
   * @param {number} status
   */
  constructor(operation, status) {
    super(`${operation} failed with HTTP ${status}`);
    this.operation = operation;
    this.status = status;
  }
}

/**
 * Trains only: "RAIL" also includes metro, which brought "Paraíso" (São Paulo metro) and
 * "Parilly" (Lyon metro) for "Paris" and pushed main stations out of the 10 results.
 */
const TRAIN_STOP_MODES =
  "HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_RAIL,SUBURBAN";

/** Rough centre of Europe: ranks European stations above namesakes elsewhere (Paris, Brazil). */
const EUROPE_BIAS = "50.1,9.7";

/**
 * Station search request. Asks for stops only: with all types, the 10 results were mostly
 * streets and towns worldwide, and the few stops left were often unrelated bus stops.
 * @param {{ text: string, language: string, railOnly: boolean }} request
 */
export function geocodeUrl({ text, language, railOnly }) {
  const url = new URL(API_BASE + GEOCODE_PATH);
  url.searchParams.set("text", text);
  url.searchParams.set("language", language);
  url.searchParams.set("type", "STOP");
  if (railOnly) url.searchParams.set("mode", TRAIN_STOP_MODES);
  url.searchParams.set("place", EUROPE_BIAS);
  return url;
}

/**
 * Town search request: stations carry local names ("Roma Termini"), so "Rome" is only
 * found as a place, named in the user's language.
 * @param {{ text: string, language: string }} request
 */
export function placesUrl({ text, language }) {
  const url = new URL(API_BASE + GEOCODE_PATH);
  url.searchParams.set("text", text);
  url.searchParams.set("language", language);
  url.searchParams.set("type", "PLACE");
  url.searchParams.set("place", EUROPE_BIAS);
  return url;
}

/** Shortest text for which towns are searched too: shorter ones match too many. */
const MIN_TOWN_QUERY_LENGTH = 3;

/**
 * @param {URL} url
 * @param {AbortSignal | undefined} signal
 * @returns {Promise<import("./types.js").GeocodeMatch[]>}
 */
async function geocode(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ApiError("geocode", response.status);
  return response.json();
}

/**
 * Towns matching the text; a failure only loses the town, stations are still listed.
 * @param {{ text: string, language: string }} request
 * @param {AbortSignal | undefined} signal
 */
async function searchPlaces(request, signal) {
  if (request.text.length < MIN_TOWN_QUERY_LENGTH) return [];
  try {
    return await geocode(placesUrl(request), signal);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error;
    console.warn("Town search unavailable", error);
    return [];
  }
}

/**
 * @param {{ fromId: string, toId: string, departureMs: number, options: import("./types.js").SearchOptions, language: string }} request
 */
export function planUrl({ fromId, toId, departureMs, options, language }) {
  const url = new URL(API_BASE + PLAN_PATH);
  url.searchParams.set("fromPlace", fromId);
  url.searchParams.set("toPlace", toId);
  url.searchParams.set("time", new Date(departureMs).toISOString());
  url.searchParams.set("numItineraries", "6");
  url.searchParams.set("maxTravelTime", String(MAX_TRAVEL_MINUTES));
  url.searchParams.set("maxTransfers", String(options.maxTransfers));
  url.searchParams.set("minTransferTime", String(options.minTransfer));
  url.searchParams.set("language", language);
  if (options.trainOnly) url.searchParams.set("transitModes", TRAIN_ONLY_MODES);
  for (const [name, value] of Object.entries(
    moduleParameters(options.modules ?? []),
  )) {
    url.searchParams.set(name, value);
  }
  return url;
}

/**
 * Keeps stations only: rail stations first, then the most important ones.
 * @param {import("./types.js").GeocodeMatch[]} matches
 */
export function rankStations(matches) {
  /** @param {import("./types.js").GeocodeMatch} match */
  const servesRail = (match) =>
    (match.modes || []).some((mode) =>
      /RAIL|LONG_DISTANCE|SUBURBAN/.test(mode),
    );
  const seen = new Set();
  return matches
    .filter((match) => {
      // The geocoder can return the same stop several times (Paris Est three times).
      if (match.type !== "STOP" || seen.has(match.id)) return false;
      seen.add(match.id);
      return true;
    })
    .sort(
      (a, b) =>
        Number(servesRail(b)) - Number(servesRail(a)) ||
        (b.importance ?? 0) - (a.importance ?? 0),
    )
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * @param {Parameters<typeof geocodeUrl>[0] & { signal?: AbortSignal }} request
 */
export async function searchStations({ signal, ...request }) {
  const [matches, places] = await Promise.all([
    geocode(geocodeUrl(request), signal),
    searchPlaces(request, signal),
  ]);
  return {
    cities: cityGroups(matches, request.text),
    town: townFromPlaces(places, request.text),
    stations: rankStations(matches),
  };
}

/**
 * @param {Parameters<typeof planUrl>[0]} request
 * @returns {Promise<import("./types.js").Itinerary[]>}
 */
export async function searchItineraries(request) {
  const response = await fetch(planUrl(request));
  if (!response.ok) throw new ApiError("plan", response.status);
  const body = await response.json();
  return cleanItineraries(body.itineraries || []);
}

/**
 * Stations around a city centre. The name search does not list them all (for "Paris" it
 * only returned Est and Nord, many times over), the map search does.
 * @param {{ lat: number, lon: number, language: string }} request
 */
export function cityStationsUrl({ lat, lon, language }) {
  return stopsAroundUrl({ lat, lon, language }, CITY_BOX);
}

/** Half size of the box searched around a position: about 5 km each way. */
const NEARBY_BOX = { lat: 0.045, lon: 0.065 };

/**
 * Train stops in a box around a point.
 * @param {{ lat: number, lon: number, language: string }} request
 * @param {{ lat: number, lon: number }} box Half size, in degrees.
 */
function stopsAroundUrl({ lat, lon, language }, box) {
  const url = new URL(API_BASE + MAP_STOPS_PATH);
  url.searchParams.set(
    "min",
    `${(lat - box.lat).toFixed(4)},${(lon - box.lon).toFixed(4)}`,
  );
  url.searchParams.set(
    "max",
    `${(lat + box.lat).toFixed(4)},${(lon + box.lon).toFixed(4)}`,
  );
  url.searchParams.set("modes", TRAIN_STOP_MODES);
  url.searchParams.set("language", language);
  return url;
}

/**
 * Train stops within about 5 km of a point (position, tap on the map).
 * @param {{ lat: number, lon: number, language: string }} request
 */
export function nearbyStopsUrl(request) {
  return stopsAroundUrl(request, NEARBY_BOX);
}

/**
 * @param {URL} url
 * @param {AbortSignal | undefined} signal
 * @returns {Promise<import("./types.js").MapStop[]>}
 */
async function searchStops(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ApiError("geocode", response.status);
  return response.json();
}

/**
 * @param {Parameters<typeof nearbyStopsUrl>[0] & { signal?: AbortSignal }} request
 */
export function searchNearbyStops({ signal, ...request }) {
  return searchStops(nearbyStopsUrl(request), signal);
}

/**
 * @param {Parameters<typeof cityStationsUrl>[0] & { signal?: AbortSignal }} request
 * @returns {Promise<import("./types.js").MapStop[]>}
 */
export function searchCityStations({ signal, ...request }) {
  return searchStops(cityStationsUrl(request), signal);
}

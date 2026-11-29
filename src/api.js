/** Transitous (MOTIS 2) API client: https://transitous.org/api/ */

import { cityGroups } from "./cities.js";
import { cleanItineraries } from "./itinerary.js";
import { moduleParameters } from "./modules.js";

const API_BASE = "https://api.transitous.org/api";
const PLAN_PATH = "/v5/plan";
const GEOCODE_PATH = "/v1/geocode";
const MAX_SUGGESTIONS = 8;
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
  const response = await fetch(geocodeUrl(request), { signal });
  if (!response.ok) throw new ApiError("geocode", response.status);
  /** @type {import("./types.js").GeocodeMatch[]} */
  const matches = await response.json();
  return {
    cities: cityGroups(matches, request.text),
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

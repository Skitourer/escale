/** Formatting of durations, dates and transport modes for display. */

import { trainName } from "./itinerary.js";
import { splitDuration } from "./time.js";

const LOCALE = "fr-FR";

/** @type {Record<string, string>} */
const MODE_LABELS = {
  HIGHSPEED_RAIL: "Grande vitesse",
  LONG_DISTANCE: "Grandes lignes",
  NIGHT_RAIL: "Train de nuit",
  REGIONAL_RAIL: "Régional",
  REGIONAL_FAST_RAIL: "Régional",
  SUBURBAN: "Banlieue",
  SUBWAY: "Métro",
  METRO: "Métro",
  TRAM: "Tram",
  BUS: "Bus",
  COACH: "Car",
  FERRY: "Ferry",
  WALK: "À pied",
};

/**
 * "1 h 05" or "45 min".
 * @param {number} ms
 */
export function formatDuration(ms) {
  const { hours, minutes } = splitDuration(ms);
  return hours
    ? `${hours} h ${String(minutes).padStart(2, "0")}`
    : `${minutes} min`;
}

/**
 * "mardi 8 décembre".
 * @param {string} date "YYYY-MM-DD"
 */
export function formatDay(date) {
  return new Date(date + "T12:00:00Z").toLocaleDateString(LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/**
 * "8 décembre".
 * @param {string} date "YYYY-MM-DD"
 */
export function formatDayWithoutWeekday(date) {
  return new Date(date + "T12:00:00Z").toLocaleDateString(LOCALE, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/**
 * Train name, or the mode label when the API gives no name.
 * @param {import("./types.js").Leg} leg
 */
export function legLabel(leg) {
  return trainName(leg) || MODE_LABELS[leg.mode] || leg.mode;
}

export const LANGUAGE = "fr";

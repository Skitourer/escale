/** Formatting of durations, dates and transport modes for display. */

import { trainName } from "./itinerary.js";
import { splitDuration } from "./time.js";

/** @typedef {import("./i18n.js").Translator} Translator */

/**
 * "1 h 05" or "45 min" (pattern from the translations).
 * @param {number} ms
 * @param {Translator} i18n
 */
export function formatDuration(ms, i18n) {
  const { hours, minutes } = splitDuration(ms);
  return hours
    ? i18n.t("duration.hoursMinutes", {
        hours,
        minutes: String(minutes).padStart(2, "0"),
      })
    : i18n.t("duration.minutes", { minutes });
}

/**
 * Weekday, day and month, e.g. "Tuesday 8 December".
 * @param {string} date "YYYY-MM-DD"
 * @param {string} language
 */
export function formatDay(date, language) {
  return new Date(date + "T12:00:00Z").toLocaleDateString(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/**
 * Day and month, e.g. "8 December".
 * @param {string} date "YYYY-MM-DD"
 * @param {string} language
 */
export function formatDayWithoutWeekday(date, language) {
  return new Date(date + "T12:00:00Z").toLocaleDateString(language, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/**
 * Train name, or the mode label when the API gives no name.
 * @param {import("./types.js").Leg} leg
 * @param {Translator} i18n
 */
export function legLabel(leg, i18n) {
  const label = i18n.t(`mode.${leg.mode}`);
  return trainName(leg) || (label === `mode.${leg.mode}` ? leg.mode : label);
}

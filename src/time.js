/** Time zone and duration helpers. Every function is pure. */

const MINUTE = 60_000;
const DAY = 86_400_000;

/** Arrivals before this local hour count as the same night (a night stay leaves the same day). */
const NIGHT_CUTOFF_HOUR = 4;

/**
 * @param {Intl.DateTimeFormat} format
 * @param {number} ms
 * @returns {Record<string, string>}
 */
function partsOf(format, ms) {
  return Object.fromEntries(
    format.formatToParts(new Date(ms)).map((part) => [part.type, part.value]),
  );
}

/**
 * Offset of a time zone from UTC at a given instant, in milliseconds.
 * @param {number} ms
 * @param {string} timeZone
 */
export function timeZoneOffset(ms, timeZone) {
  const parts = partsOf(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    ms,
  );
  const asUtc = Date.UTC(
    +parts.year,
    +parts.month - 1,
    +parts.day,
    +parts.hour,
    +parts.minute,
    +parts.second,
  );
  return asUtc - ms;
}

/**
 * Converts a local date and time in a time zone to a UTC timestamp.
 * @param {string} date "2026-12-08"
 * @param {string} time "08:00"
 * @param {string} timeZone "Europe/Berlin"
 */
export function zonedToUtc(date, time, timeZone) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  // Two passes handle instants close to a daylight saving change.
  const firstPass = guess - timeZoneOffset(guess, timeZone);
  return guess - timeZoneOffset(firstPass, timeZone);
}

/**
 * Local calendar date, hour and "HH:MM" of an instant in a time zone.
 * @param {number} ms
 * @param {string} timeZone
 */
export function localParts(ms, timeZone) {
  const parts = partsOf(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }),
    ms,
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: +parts.hour,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/**
 * @param {string} date "YYYY-MM-DD"
 * @param {number} days
 */
export function addDays(date, days) {
  const noon = new Date(date + "T12:00:00Z");
  noon.setUTCDate(noon.getUTCDate() + days);
  return noon.toISOString().slice(0, 10);
}

/**
 * Local "HH:MM" of an ISO date-time.
 * @param {string} isoDateTime
 * @param {string} timeZone
 */
export function localTime(isoDateTime, timeZone) {
  return localParts(Date.parse(isoDateTime), timeZone).time;
}

/**
 * Number of calendar days between two instants, seen from one time zone.
 * @param {string} isoStart
 * @param {string} isoEnd
 * @param {string} timeZone
 */
export function calendarDaysBetween(isoStart, isoEnd, timeZone) {
  const start = localParts(Date.parse(isoStart), timeZone).date;
  const end = localParts(Date.parse(isoEnd), timeZone).date;
  return Math.round((Date.parse(end) - Date.parse(start)) / DAY);
}

/**
 * Splits a duration into whole hours and remaining minutes.
 * @param {number} ms
 */
export function splitDuration(ms) {
  const totalMinutes = Math.round(ms / MINUTE);
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

/**
 * Departure time of the next segment after a stay at a stopover.
 * @param {number} arrivalMs
 * @param {import("./types.js").Stay} stay
 * @param {string} timeZone Time zone of the stopover.
 */
export function departureAfterStay(arrivalMs, stay, timeZone) {
  if (stay.type === "nuit") {
    const arrival = localParts(arrivalMs, timeZone);
    const day =
      arrival.hour < NIGHT_CUTOFF_HOUR
        ? arrival.date
        : addDays(arrival.date, 1);
    return zonedToUtc(day, stay.dep || "08:00", timeZone);
  }
  return arrivalMs + (stay.min || 0) * MINUTE;
}

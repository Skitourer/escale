/**
 * A journey as an iCalendar file (RFC 5545), to add its trains and stopovers to any
 * calendar app. Pure module: times are absolute (UTC), so each calendar shows them in
 * its own time zone.
 */

/** @typedef {import("./types.js").Itinerary} Itinerary */
/** @typedef {import("./types.js").Leg} Leg */
/** @typedef {import("./types.js").Place} Place */
/** @typedef {import("./types.js").Stay} Stay */

/**
 * @typedef {object} CalendarEvent
 * @property {string} uid Stable identifier: importing the file twice updates the events.
 * @property {number} startMs
 * @property {number} endMs
 * @property {string} summary
 * @property {string} [location]
 */

/**
 * @typedef {object} CalendarTexts
 * @property {(leg: Leg) => string} train Name of the train of a leg.
 * @property {(place: string) => string} night "Night in {{place}}".
 * @property {(place: string) => string} pause "Break in {{place}}".
 */

/** @param {Leg} leg */
const isRide = (leg) => leg.mode !== "WALK" && leg.mode !== "BIKE";

/**
 * One event per train, and one per night or break between segments.
 * @param {Itinerary[]} chosen The selected itinerary of each segment, in order.
 * @param {Place[]} places Origin, stopovers, destination.
 * @param {Stay[]} stays Stay at each stopover.
 * @param {CalendarTexts} texts
 * @returns {CalendarEvent[]}
 */
export function calendarEvents(chosen, places, stays, texts) {
  /** @type {CalendarEvent[]} */
  const events = [];
  chosen.forEach((itinerary, index) => {
    for (const leg of itinerary.legs.filter(isRide)) {
      const startMs = Date.parse(leg.startTime);
      events.push({
        uid: `${leg.tripId ?? "train"}-${startMs}`,
        startMs,
        endMs: Date.parse(leg.endTime),
        summary: `${texts.train(leg)} · ${leg.from.name} → ${leg.to.name}`,
        location: leg.from.name,
      });
    }
    const next = chosen[index + 1];
    const stay = stays[index];
    const place = places[index + 1];
    if (!next || !stay || !place) return;
    const isNight = stay.type === "nuit";
    if (!isNight && stay.min <= 0) return;
    const startMs = Date.parse(itinerary.endTime);
    events.push({
      uid: `stay-${index + 1}-${startMs}`,
      startMs,
      endMs: Date.parse(next.startTime),
      summary: isNight ? texts.night(place.name) : texts.pause(place.name),
      location: place.name,
    });
  });
  return events.sort((a, b) => a.startMs - b.startMs);
}

/**
 * Text value escaped for iCalendar: backslash, comma, semicolon and line breaks.
 * @param {string} text
 */
function escapeText(text) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/[,;]/g, (character) => `\\${character}`)
    .replace(/\r?\n/g, "\\n");
}

/** @param {number} ms UTC date-time as iCalendar writes it: 20261208T052900Z. */
function utcStamp(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
}

/** RFC 5545 limits lines to 75 octets; longer ones continue after CRLF and a space. */
const MAX_LINE_OCTETS = 75;

/**
 * A content line folded every 75 octets, never inside a character.
 * @param {string} line
 */
function fold(line) {
  const encoder = new TextEncoder();
  const parts = [];
  let current = "";
  let size = 0;
  for (const character of line) {
    const octets = encoder.encode(character).length;
    // Continuation lines start with a space, which counts.
    const limit = parts.length === 0 ? MAX_LINE_OCTETS : MAX_LINE_OCTETS - 1;
    if (size + octets > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += character;
    size += octets;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/**
 * The iCalendar file of a journey.
 * @param {CalendarEvent[]} events
 * @param {number} nowMs When the file is made (DTSTAMP).
 */
export function toIcs(events, nowMs) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Escale//Escale//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${escapeText(event.uid)}@escale`,
      `DTSTAMP:${utcStamp(nowMs)}`,
      `DTSTART:${utcStamp(event.startMs)}`,
      `DTEND:${utcStamp(event.endMs)}`,
      `SUMMARY:${escapeText(event.summary)}`,
      ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

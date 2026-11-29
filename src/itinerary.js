/** Pure rules on itineraries and legs returned by Transitous. */

const MINUTE = 60_000;

/** Itineraries arriving within this margin are compared on transfers instead. */
const ARRIVAL_TIE_MARGIN = 30 * MINUTE;

/** Waits longer than this at a station are flagged (often a night on a platform). */
export const LONG_WAIT_THRESHOLD = 90 * MINUTE;

/** @typedef {import("./types.js").Leg} Leg */
/** @typedef {import("./types.js").Itinerary} Itinerary */

/**
 * Colour family of a transport mode, used by CSS classes and the map.
 * @param {string} mode
 */
export function modeFamily(mode) {
  if (mode === "HIGHSPEED_RAIL") return "hsr";
  if (mode === "LONG_DISTANCE" || mode === "NIGHT_RAIL") return "ld";
  if (/RAIL|SUBURBAN|METRO|SUBWAY|TRAM/.test(mode)) return "reg";
  if (/BUS|COACH/.test(mode)) return "bus";
  return "other";
}

/**
 * Legs on a vehicle (walking and cycling excluded).
 * @param {Itinerary} itinerary
 */
export function transitLegs(itinerary) {
  return itinerary.legs.filter(
    (leg) => leg.mode !== "WALK" && leg.mode !== "BIKE",
  );
}

/**
 * Name of the train of a leg, or null if the API gives none.
 * @param {Leg} leg
 */
export function trainName(leg) {
  return (
    leg.displayName ||
    [leg.routeShortName, leg.tripShortName].filter(Boolean).join(" ") ||
    null
  );
}

/**
 * Short name for chips: drops a trailing train number ("TGV INOUI 12188" -> "TGV INOUI").
 * Written without a backtracking regular expression: names come from the API.
 * @param {string} name
 */
export function shortTrainName(name) {
  const words = name.trim().split(" ");
  const last = words[words.length - 1];
  const isTrainNumber =
    last.length >= 3 &&
    [...last].every((character) => character >= "0" && character <= "9");
  return words.length > 1 && isTrainNumber
    ? words.slice(0, -1).join(" ").trimEnd()
    : name;
}

/**
 * Removes duplicates and itineraries without any vehicle, sorted by departure.
 * @param {Itinerary[]} itineraries
 */
export function cleanItineraries(itineraries) {
  const seen = new Set();
  return itineraries
    .filter((itinerary) => {
      const legs = transitLegs(itinerary);
      const key =
        itinerary.startTime +
        itinerary.endTime +
        legs.map((leg) => leg.tripId).join();
      if (seen.has(key) || legs.length === 0) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}

/**
 * Default itinerary: earliest arrival; within 30 minutes, fewer transfers wins.
 * @param {Itinerary[]} itineraries
 */
export function bestItineraryIndex(itineraries) {
  let best = 0;
  itineraries.forEach((itinerary, index) => {
    const current = itineraries[best];
    const arrival = Date.parse(itinerary.endTime);
    const bestArrival = Date.parse(current.endTime);
    const clearlyEarlier = arrival < bestArrival - ARRIVAL_TIE_MARGIN;
    const tieWithFewerTransfers =
      Math.abs(arrival - bestArrival) <= ARRIVAL_TIE_MARGIN &&
      itinerary.transfers < current.transfers;
    if (clearlyEarlier || tieWithFewerTransfers) best = index;
  });
  return best;
}

/** Local hours counted as night at a station: from midnight to 5 a.m. */
const NIGHT_START_HOUR = 0;
const NIGHT_END_HOUR = 5;
/** A wait covering at least this much of the night is a night spent at the station. */
const NIGHT_SPENT = 2 * 60 * MINUTE;

/**
 * Night time, in ms, within a wait at a station, measured in the station's own time zone.
 * @param {number} startMs
 * @param {number} endMs
 * @param {string} timeZone
 */
export function nightWithin(startMs, endMs, timeZone) {
  const hourOf = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "numeric",
    hourCycle: "h23",
  });
  let night = 0;
  // Minute by minute would be exact; quarter hours are plenty for a suggestion.
  const step = 15 * MINUTE;
  for (let time = startMs; time < endMs; time += step) {
    const hour = Number(hourOf.format(time));
    if (hour >= NIGHT_START_HOUR && hour < NIGHT_END_HOUR)
      night += Math.min(step, endMs - time);
  }
  return night;
}

/**
 * Longest wait between two vehicles, if it exceeds the threshold, with whether it
 * means spending the night at the station (then a night in town is worth suggesting).
 * @param {Itinerary} itinerary
 * @returns {{ durationMs: number, station: string, stop: import("./types.js").StopPoint, overnight: boolean } | null}
 */
export function longestWait(itinerary) {
  const legs = transitLegs(itinerary);
  /** @type {{ durationMs: number, arrival: Leg, departure: Leg } | null} */
  let longest = null;
  for (let index = 1; index < legs.length; index++) {
    const durationMs =
      Date.parse(legs[index].startTime) - Date.parse(legs[index - 1].endTime);
    if (!longest || durationMs > longest.durationMs)
      longest = {
        durationMs,
        arrival: legs[index - 1],
        departure: legs[index],
      };
  }
  if (!longest || longest.durationMs < LONG_WAIT_THRESHOLD) return null;
  const stop = longest.arrival.to;
  const night = nightWithin(
    Date.parse(longest.arrival.endTime),
    Date.parse(longest.departure.startTime),
    stop.tz ?? "UTC",
  );
  return {
    durationMs: longest.durationMs,
    station: stop.name,
    stop,
    overnight: night >= NIGHT_SPENT,
  };
}

/**
 * Decodes an encoded polyline (Google algorithm, precision 7 by default in MOTIS).
 * @param {string} encoded
 * @param {number} [precision]
 * @returns {[number, number][]}
 */
export function decodePolyline(encoded, precision = 7) {
  const factor = 10 ** precision;
  /** @type {[number, number][]} */
  const points = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  while (index < encoded.length) {
    for (const coordinate of [0, 1]) {
      let result = 0;
      let shift = 0;
      let byte;
      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (coordinate === 0) latitude += delta;
      else longitude += delta;
    }
    points.push([latitude / factor, longitude / factor]);
  }
  return points;
}

/** Itineraries shown per segment when several station pairs were searched. */
const MAX_MERGED_ITINERARIES = 8;

/**
 * Merges the answers for several station pairs: duplicates removed, the earliest
 * arrivals kept, sorted by departure.
 * @param {Itinerary[][]} lists
 */
export function mergeItineraries(lists) {
  const earliestArrivals = cleanItineraries(lists.flat())
    .sort((a, b) => Date.parse(a.endTime) - Date.parse(b.endTime))
    .slice(0, MAX_MERGED_ITINERARIES);
  return earliestArrivals.sort(
    (a, b) => Date.parse(a.startTime) - Date.parse(b.startTime),
  );
}

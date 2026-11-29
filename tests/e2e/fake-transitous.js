/**
 * Fake Transitous API for end-to-end tests. Every segment is served by two fictitious
 * trains with a transfer at "Gamma Junction", whatever the stations asked for.
 */

const HOUR = 3_600_000;

/**
 * @param {string} name
 * @param {string} stopId
 */
function station(name, stopId) {
  return {
    name,
    stopId,
    lat: 48 + stopId.length / 10,
    lon: 10,
    tz: "Europe/Berlin",
  };
}

/**
 * @param {number} departureMs
 * @param {string} fromId
 * @param {string} toId
 * @param {number} variant
 */
function itinerary(departureMs, fromId, toId, variant) {
  const start = departureMs + variant * 2 * HOUR;
  const from = station(`Station ${fromId.slice(0, 6)}`, fromId);
  const to = station(`Station ${toId.slice(0, 6)}`, toId);
  const junction = station("Gamma Junction", "gamma");
  const legs = [
    {
      mode: "HIGHSPEED_RAIL",
      displayName: `Fast ${100 + variant}`,
      tripId: `fast-${start}`,
      startTime: new Date(start).toISOString(),
      endTime: new Date(start + 3 * HOUR).toISOString(),
      duration: 3 * 3600,
      from,
      to: junction,
      intermediateStops: [station("Delta", "delta")],
      // The first fast train refuses bikes, the second takes them.
      bikesAllowed: variant === 1,
      // The fast train is flagged not accessible, to show the reduced-mobility warning.
      wheelchairAccessible: "NOT_ACCESSIBLE",
    },
    {
      mode: "REGIONAL_RAIL",
      displayName: `Local ${200 + variant}`,
      tripId: `local-${start}`,
      startTime: new Date(start + 3.5 * HOUR).toISOString(),
      endTime: new Date(start + 5 * HOUR).toISOString(),
      duration: 1.5 * 3600,
      from: junction,
      to,
      // Bike carriage not declared, like many regional feeds.
      wheelchairAccessible: "ACCESSIBLE",
    },
  ];
  return {
    startTime: legs[0].startTime,
    endTime: legs[1].endTime,
    transfers: 1,
    legs,
  };
}

/**
 * Answer for GET /api/v5/plan.
 * @param {URL} url
 */
export function planResponse(url) {
  const departureMs = Date.parse(url.searchParams.get("time") ?? "");
  const fromId = url.searchParams.get("fromPlace") ?? "from";
  const toId = url.searchParams.get("toPlace") ?? "to";
  return {
    itineraries: [0, 1].map((variant) =>
      itinerary(departureMs, fromId, toId, variant),
    ),
  };
}

/** Answer for GET /api/v1/geocode. */
export function geocodeResponse() {
  return [
    {
      type: "STOP",
      id: "alpha",
      name: "Alpha Central",
      lat: 47,
      lon: 8,
      tz: "Europe/Zurich",
      modes: ["REGIONAL_RAIL"],
    },
    { type: "ADDRESS", id: "street", name: "Alpha Street", lat: 47, lon: 8 },
  ];
}

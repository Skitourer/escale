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
  const from = station(`Station ${fromId.slice(0, 14)}`, fromId);
  const to = station(`Station ${toId.slice(0, 14)}`, toId);
  const junction = station("Gamma Junction", "gamma");
  const legs = [
    {
      mode: "HIGHSPEED_RAIL",
      displayName: `Fast ${100 + variant}`,
      agencyName: "SNCF VOYAGEURS",
      tripId: `fast-${fromId}-${start}`,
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
      tripId: `local-${fromId}-${start}`,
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
  if (fromId === "oji")
    return { itineraries: [japaneseItinerary(departureMs)] };
  if (fromId === "nightville")
    return { itineraries: [platformNightItinerary(departureMs)] };
  if (fromId === "seoul")
    return { itineraries: [koreanItinerary(departureMs)] };
  return {
    itineraries: [0, 1].map((variant) =>
      itinerary(departureMs, fromId, toId, variant),
    ),
  };
}

/**
 * A fictitious city with three main-line stations and a metro stop.
 * @param {string} id
 * @param {number} importance
 * @param {string[]} modes
 */
function testvilleStop(id, importance, modes = ["LONG_DISTANCE"]) {
  return {
    type: "STOP",
    id: `testville-${id}`,
    name: `Testville ${id}`,
    lat: 48 + importance,
    lon: 2,
    tz: "Europe/Paris",
    country: "FR",
    modes,
    importance,
    // Like the real API: `matched` is false even for the typed city.
    areas: [{ name: "Testville", default: true, matched: false }],
  };
}

/**
 * Answer for GET /api/v1/geocode.
 * @param {URL} url
 */
export function geocodeResponse(url) {
  if (url.searchParams.get("type") === "PLACE") {
    // Only "Rome" is known as a town; its stations are those of the map search.
    return url.searchParams.get("text")?.startsWith("Rom")
      ? [
          {
            type: "PLACE",
            id: "node/1",
            name: "Rome",
            lat: 48,
            lon: 2,
            tz: "Europe/Rome",
            country: "IT",
          },
        ]
      : [];
  }
  if (url.searchParams.get("text")?.startsWith("Testville")) {
    return [
      testvilleStop("North", 0.9),
      testvilleStop("South", 0.7),
      testvilleStop("East", 0.5, ["REGIONAL_RAIL"]),
      testvilleStop("Market", 0.3, ["SUBWAY"]),
    ];
  }
  if (url.searchParams.get("text")?.startsWith("Київ")) {
    return [
      {
        type: "STOP",
        id: "kyiv",
        name: "Київ-Пасажирський",
        lat: 50.4404,
        lon: 30.4888,
        tz: "Europe/Kyiv",
        country: "UA",
        modes: ["LONG_DISTANCE"],
      },
    ];
  }
  if (url.searchParams.get("text")?.startsWith("Nightville")) {
    return [
      {
        type: "STOP",
        id: "nightville",
        name: "Nightville",
        lat: 47.5,
        lon: 8,
        tz: "Europe/Berlin",
        country: "DE",
        modes: ["LONG_DISTANCE"],
      },
    ];
  }
  if (url.searchParams.get("text")?.startsWith("서울")) {
    return [
      {
        type: "STOP",
        id: "seoul",
        name: "서울",
        lat: 37.5547,
        lon: 126.9707,
        tz: "Asia/Seoul",
        country: "KR",
        modes: ["HIGHSPEED_RAIL"],
      },
    ];
  }
  if (url.searchParams.get("text")?.startsWith("王子")) {
    // A Japanese station, named in Japanese as in Japanese feeds.
    return [
      {
        type: "STOP",
        id: "oji",
        name: "王子",
        lat: 35.7531,
        lon: 139.7378,
        tz: "Asia/Tokyo",
        country: "JP",
        modes: ["SUBURBAN"],
      },
    ];
  }
  if (url.searchParams.get("text")?.startsWith("Omega")) {
    return [
      {
        type: "STOP",
        id: "omega",
        name: "Omega Terminus",
        lat: 52,
        lon: 21,
        tz: "Europe/Warsaw",
        modes: ["LONG_DISTANCE"],
      },
    ];
  }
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

/**
 * Answer for GET /api/v1/map/stops around Testville: four main-line stations (one also
 * listed as a platform of its parent), a metro stop and a bus stop.
 */
export function mapStopsResponse() {
  /**
   * @param {string} id
   * @param {number} importance
   * @param {string[]} modes
   * @param {number} kilometresNorth Position: stations are about 1 km apart.
   * @param {string} [parentId]
   */
  const stop = (id, importance, modes, kilometresNorth, parentId) => ({
    name: `Testville ${id}`,
    stopId: `testville-${id}`,
    ...(parentId ? { parentId } : {}),
    lat: 48 + kilometresNorth / 111,
    lon: 2,
    tz: "Europe/Paris",
    importance,
    modes,
  });
  return [
    stop("North", 0.9, ["LONG_DISTANCE"], 4),
    stop("North platform 3", 0.2, ["LONG_DISTANCE"], 4, "testville-North"),
    stop("South", 0.7, ["HIGHSPEED_RAIL"], 0),
    stop("East", 0.5, ["REGIONAL_RAIL"], 2),
    stop("West", 0.4, ["REGIONAL_RAIL"], 3),
    stop("Market", 0.3, ["SUBWAY"], 1),
    stop("Bus station", 0.6, ["BUS"], 5),
  ];
}

/**
 * A Japanese train as Japanese feeds name it, from Ōji to Shinjuku.
 * @param {number} departureMs
 */
function japaneseItinerary(departureMs) {
  const tokyo = { tz: "Asia/Tokyo" };
  const leg = {
    mode: "REGIONAL_RAIL",
    displayName: "特急あずさ5号",
    tripId: `azusa-${departureMs}`,
    startTime: new Date(departureMs).toISOString(),
    endTime: new Date(departureMs + HOUR).toISOString(),
    duration: 3600,
    from: {
      name: "王子",
      stopId: "oji",
      lat: 35.7531,
      lon: 139.7378,
      ...tokyo,
    },
    to: {
      name: "新宿",
      stopId: "shinjuku",
      lat: 35.6896,
      lon: 139.7006,
      ...tokyo,
    },
  };
  return {
    startTime: leg.startTime,
    endTime: leg.endTime,
    transfers: 0,
    legs: [leg],
  };
}

/**
 * A Korean train as Korail names it, from Seoul to a stop missing from the dictionary.
 * @param {number} departureMs
 */
function koreanItinerary(departureMs) {
  const seoul = { tz: "Asia/Seoul" };
  const leg = {
    mode: "HIGHSPEED_RAIL",
    displayName: "KTX-산천 317",
    agencyName: "코레일",
    tripId: `ktx-${departureMs}`,
    startTime: new Date(departureMs).toISOString(),
    endTime: new Date(departureMs + 2 * HOUR).toISOString(),
    duration: 7200,
    from: {
      name: "서울",
      stopId: "seoul",
      lat: 37.5547,
      lon: 126.9707,
      ...seoul,
    },
    to: { name: "별래", stopId: "byeollae", lat: 37.66, lon: 127.2, ...seoul },
  };
  return {
    startTime: leg.startTime,
    endTime: leg.endTime,
    transfers: 0,
    legs: [leg],
  };
}

/**
 * A journey with a night on the platform at Gamma Junction: arrival 14 hours after the
 * departure (late evening), next train 9 hours later (early morning).
 * @param {number} departureMs
 */
function platformNightItinerary(departureMs) {
  const junction = station("Gamma Junction", "gamma");
  const arrival = departureMs + 14 * HOUR;
  const nextDeparture = arrival + 9 * HOUR;
  const legs = [
    {
      mode: "LONG_DISTANCE",
      displayName: "Late 300",
      tripId: `late-${departureMs}`,
      startTime: new Date(departureMs).toISOString(),
      endTime: new Date(arrival).toISOString(),
      duration: 14 * 3600,
      from: station("Nightville", "nightville"),
      to: junction,
    },
    {
      mode: "REGIONAL_RAIL",
      displayName: "Early 400",
      tripId: `early-${departureMs}`,
      startTime: new Date(nextDeparture).toISOString(),
      endTime: new Date(nextDeparture + HOUR).toISOString(),
      duration: 3600,
      from: junction,
      to: station("Omega Terminus", "omega"),
    },
  ];
  return {
    startTime: legs[0].startTime,
    endTime: legs[1].endTime,
    transfers: 1,
    legs,
  };
}

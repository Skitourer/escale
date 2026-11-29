import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  cityStationsUrl,
  geocodeUrl,
  nearbyStopsUrl,
  placesUrl,
  planUrl,
  rankStations,
  searchItineraries,
  searchStations,
} from "../../src/api.js";

/** @typedef {import("../../src/types.js").GeocodeMatch} GeocodeMatch */

afterEach(() => vi.unstubAllGlobals());

describe("request URLs", () => {
  it("asks for rail stops near Europe when trains only", () => {
    const url = geocodeUrl({ text: "Alpha", language: "de", railOnly: true });
    expect(url.pathname).toBe("/api/v1/geocode");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      text: "Alpha",
      language: "de",
      type: "STOP",
      mode: "HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_RAIL,SUBURBAN",
      place: "50.1,9.7",
    });
  });

  it("asks for towns near Europe first, in the user's language", () => {
    const url = placesUrl({ text: "Rome", language: "fr" });
    expect(url.pathname).toBe("/api/v1/geocode");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      text: "Rome",
      language: "fr",
      type: "PLACE",
      place: "50.1,9.7",
    });
  });

  it("asks for every kind of stop when coaches are allowed", () => {
    const url = geocodeUrl({ text: "Alpha", language: "fr", railOnly: false });
    expect(url.searchParams.get("type")).toBe("STOP");
    expect(url.searchParams.has("mode")).toBe(false);
  });

  it("builds the plan request with train-only modes", () => {
    const url = planUrl({
      fromId: "a",
      toId: "b",
      departureMs: Date.parse("2026-12-08T07:00:00Z"),
      options: { trainOnly: true, minTransfer: 15, maxTransfers: 4 },
      language: "fr",
    });
    expect(url.pathname).toBe("/api/v5/plan");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      fromPlace: "a",
      toPlace: "b",
      time: "2026-12-08T07:00:00.000Z",
      maxTransfers: "4",
      minTransferTime: "15",
      transitModes: "RAIL,SUBWAY,TRAM,FERRY",
    });
  });

  it("omits transit modes when coaches are allowed", () => {
    const url = planUrl({
      fromId: "a",
      toId: "b",
      departureMs: 0,
      options: { trainOnly: false, minTransfer: 0, maxTransfers: 6 },
      language: "fr",
    });
    expect(url.searchParams.has("transitModes")).toBe(false);
  });
});

describe("travel modules in the plan request", () => {
  it("adds wheelchair routing, and no bike filter", () => {
    const url = planUrl({
      fromId: "a",
      toId: "b",
      departureMs: 0,
      options: {
        trainOnly: true,
        minTransfer: 30,
        maxTransfers: 6,
        modules: ["bike", "wheelchair"],
      },
      language: "fr",
    });
    expect(url.searchParams.has("requireBikeTransport")).toBe(false);
    expect(url.searchParams.get("pedestrianProfile")).toBe("WHEELCHAIR");
  });
});

describe("nearbyStopsUrl", () => {
  it("asks for train stops within about 5 km of a position", () => {
    const url = nearbyStopsUrl({ lat: 48.85, lon: 2.35, language: "fr" });
    expect(url.pathname).toBe("/api/v1/map/stops");
    expect(url.searchParams.get("min")).toBe("48.8050,2.2850");
    expect(url.searchParams.get("max")).toBe("48.8950,2.4150");
  });
});

describe("cityStationsUrl", () => {
  it("asks for train stations in a box of about 10 km around the city", () => {
    const url = cityStationsUrl({ lat: 48.86, lon: 2.35, language: "fr" });
    expect(url.pathname).toBe("/api/v1/map/stops");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      min: "48.7700,2.2200",
      max: "48.9500,2.4800",
      modes: "HIGHSPEED_RAIL,LONG_DISTANCE,NIGHT_RAIL,REGIONAL_RAIL,SUBURBAN",
    });
  });
});

describe("rankStations duplicates", () => {
  it("lists a stop returned several times once", () => {
    /** @type {GeocodeMatch[]} */
    const matches = [
      {
        type: "STOP",
        id: "east",
        name: "East",
        lat: 0,
        lon: 0,
        modes: ["HIGHSPEED_RAIL"],
      },
      {
        type: "STOP",
        id: "east",
        name: "East",
        lat: 0,
        lon: 0,
        modes: ["HIGHSPEED_RAIL"],
      },
    ];
    expect(rankStations(matches)).toHaveLength(1);
  });
});

describe("rankStations by importance", () => {
  it("puts the most important rail stations first", () => {
    /** @type {GeocodeMatch[]} */
    const matches = [
      {
        type: "STOP",
        id: "small",
        name: "Small",
        lat: 0,
        lon: 0,
        modes: ["REGIONAL_RAIL"],
        importance: 0.1,
      },
      {
        type: "STOP",
        id: "main",
        name: "Main",
        lat: 0,
        lon: 0,
        modes: ["LONG_DISTANCE"],
        importance: 0.9,
      },
    ];
    expect(rankStations(matches).map((match) => match.id)).toEqual([
      "main",
      "small",
    ]);
  });
});

describe("rankStations", () => {
  it("keeps stops only, rail first", () => {
    /** @type {GeocodeMatch[]} */
    const matches = [
      {
        type: "STOP",
        id: "bus",
        name: "Bus stop",
        lat: 0,
        lon: 0,
        modes: ["BUS"],
      },
      { type: "ADDRESS", id: "street", name: "Street", lat: 0, lon: 0 },
      {
        type: "STOP",
        id: "rail",
        name: "Station",
        lat: 0,
        lon: 0,
        modes: ["REGIONAL_RAIL"],
      },
    ];
    expect(rankStations(matches).map((match) => match.id)).toEqual([
      "rail",
      "bus",
    ]);
  });
});

describe("searchItineraries", () => {
  it("raises an ApiError with the HTTP status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 503 })),
    );
    const request = {
      fromId: "a",
      toId: "b",
      departureMs: 0,
      options: { trainOnly: true, minTransfer: 0, maxTransfers: 6 },
      language: "fr",
    };
    await expect(searchItineraries(request)).rejects.toMatchObject({
      status: 503,
    });
    await expect(searchItineraries(request)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("successful requests", () => {
  it("returns ranked stations", async () => {
    const body = [{ type: "STOP", id: "a", name: "Alpha", lat: 0, lon: 0 }];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
    await expect(
      searchStations({ text: "Alp", language: "fr", railOnly: true }),
    ).resolves.toEqual({ cities: [], town: null, stations: body });
  });

  it("adds the town found by name, without asking for towns on two letters", async () => {
    const rome = {
      type: "PLACE",
      id: "node/1",
      name: "Rome",
      lat: 41.9,
      lon: 12.5,
      country: "IT",
    };
    const fetchMock = vi.fn((/** @type {URL} */ url) =>
      Promise.resolve(
        Response.json(url.searchParams.get("type") === "PLACE" ? [rome] : []),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const found = await searchStations({
      text: "Rom",
      language: "fr",
      railOnly: true,
    });
    expect(found.town).toMatchObject({ name: "Rome", country: "IT" });

    fetchMock.mockClear();
    await searchStations({ text: "Ro", language: "fr", railOnly: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("still lists stations when the town search fails", async () => {
    const body = [{ type: "STOP", id: "a", name: "Alpha", lat: 0, lon: 0 }];
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn((/** @type {URL} */ url) =>
        Promise.resolve(
          url.searchParams.get("type") === "PLACE"
            ? new Response("", { status: 503 })
            : Response.json(body),
        ),
      ),
    );
    await expect(
      searchStations({ text: "Alp", language: "fr", railOnly: true }),
    ).resolves.toEqual({ cities: [], town: null, stations: body });
  });

  it("returns cleaned itineraries and tolerates a missing list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({})));
    const request = {
      fromId: "a",
      toId: "b",
      departureMs: 0,
      options: { trainOnly: true, minTransfer: 0, maxTransfers: 6 },
      language: "fr",
    };
    await expect(searchItineraries(request)).resolves.toEqual([]);
  });

  it("reports geocoding failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 500 })),
    );
    await expect(
      searchStations({ text: "Alp", language: "fr", railOnly: true }),
    ).rejects.toMatchObject({
      operation: "geocode",
      status: 500,
    });
  });
});

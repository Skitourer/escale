import { describe, expect, it } from "vitest";
import { InvalidJourneyError, parseJourney } from "../../src/journey.js";

const valid = {
  v: 1,
  points: [
    { id: "alpha", name: "Alpha", lat: 45, lon: 5, tz: "Europe/Paris" },
    { id: "beta", name: "Beta", lat: 46, lon: 6 },
    null,
  ],
  stays: [{ type: "nuit", dep: "08:30" }],
  date: "2026-12-08",
  time: "07:00",
  opts: { trainOnly: true, minTransfer: 15, maxTransfers: 6 },
  name: "Alpha → Beta",
  saved: 1_790_000_000_000,
};

/**
 * @param {(journey: any) => void} change
 */
function variant(change) {
  const copy = structuredClone(valid);
  change(copy);
  return copy;
}

describe("parseJourney", () => {
  it("accepts a valid journey and returns a clean copy", () => {
    const withExtra = variant((journey) => {
      journey.points[0].onerror = "alert(1)";
      journey.unexpected = true;
    });
    expect(parseJourney(withExtra)).toEqual(valid);
  });

  it("accepts breaks and an empty departure time", () => {
    const journey = variant((copy) => {
      copy.stays = [{ type: "pause", min: 240 }];
      copy.time = "";
      delete copy.opts;
    });
    expect(parseJourney(journey).stays).toEqual([{ type: "pause", min: 240 }]);
  });

  it("accepts travel modules and links made before they existed", () => {
    const withModules = variant((copy) => {
      copy.opts.modules = ["wheelchair", "bike"];
    });
    expect(parseJourney(withModules).opts?.modules).toEqual([
      "bike",
      "wheelchair",
    ]);
    expect(parseJourney(valid).opts?.modules).toBeUndefined();
  });

  it("accepts a city with its stations", () => {
    const withCity = variant((copy) => {
      copy.points[1] = {
        id: "city:FR:Testville",
        name: "Testville",
        lat: 48,
        lon: 2,
        stations: [
          { id: "north", name: "Testville North", lat: 48.1, lon: 2 },
          {
            id: "south",
            name: "Testville South",
            lat: 47.9,
            lon: 2,
            tz: "Europe/Paris",
          },
        ],
      };
    });
    expect(parseJourney(withCity).points[1]?.stations).toHaveLength(2);
  });

  it.each([
    [
      "markup in a night departure time",
      (/** @type {any} */ j) =>
        (j.stays[0].dep = '"><img src=x onerror=alert(1)>'),
    ],
    [
      "an unknown time zone",
      (/** @type {any} */ j) => (j.points[0].tz = "Mars/Olympus"),
    ],
    [
      "a missing station name",
      (/** @type {any} */ j) => delete j.points[1].name,
    ],
    [
      "coordinates out of range",
      (/** @type {any} */ j) => (j.points[0].lat = 123),
    ],
    [
      "a stay count that does not match",
      (/** @type {any} */ j) => j.stays.push({ type: "pause", min: 0 }),
    ],
    [
      "an unknown stay type",
      (/** @type {any} */ j) => (j.stays[0] = { type: "camping" }),
    ],
    ["a malformed date", (/** @type {any} */ j) => (j.date = "8/12/2026")],
    ["an impossible time", (/** @type {any} */ j) => (j.time = "25:00")],
    ["an unknown version", (/** @type {any} */ j) => (j.v = 2)],
    ["invalid options", (/** @type {any} */ j) => (j.opts.maxTransfers = 99)],
    ["a too long name", (/** @type {any} */ j) => (j.name = "x".repeat(301))],
    [
      "too many places",
      (/** @type {any} */ j) => (j.points = Array(13).fill(null)),
    ],
  ])("rejects %s", (_, change) => {
    expect(() => parseJourney(variant(change))).toThrow(InvalidJourneyError);
  });

  it("rejects values that are not journeys", () => {
    expect(() => parseJourney(null)).toThrow(InvalidJourneyError);
    expect(() => parseJourney([valid])).toThrow(InvalidJourneyError);
  });
});

describe("parseJourney with saved trains", () => {
  /** @param {string} name @param {number} lat */
  const stop = (name, lat) => ({ name, lat, lon: 5, tz: "Europe/Paris" });
  /** @param {string} from @param {string} to */
  const trip = (from, to) => ({
    startTime: "2026-12-08T07:00:00Z",
    endTime: "2026-12-08T09:00:00Z",
    transfers: 0,
    legs: [
      {
        mode: "HIGHSPEED_RAIL",
        startTime: "2026-12-08T07:00:00Z",
        endTime: "2026-12-08T09:00:00Z",
        duration: 7200,
        displayName: "TGV 6204",
        agencyName: "SNCF",
        from: stop(from, 45),
        to: stop(to, 46),
        intermediateStops: [stop("Gamma", 45.5)],
        legGeometry: { points: "_p~iF~ps|U", precision: 5 },
        wheelchairAccessible: "ACCESSIBLE",
      },
    ],
  });
  const withTrips = {
    ...valid,
    trips: [trip("Alpha", "Beta"), trip("Beta", "Omega")],
  };

  it("keeps one train per segment, field by field", () => {
    const parsed = parseJourney({
      ...withTrips,
      trips: [
        { ...trip("Alpha", "Beta"), extra: "dropped" },
        trip("Beta", "Omega"),
      ],
    });
    expect(parsed.trips).toHaveLength(2);
    expect(parsed.trips?.[0].legs[0]).toMatchObject({
      displayName: "TGV 6204",
      from: { name: "Alpha" },
      legGeometry: { points: "_p~iF~ps|U", precision: 5 },
    });
    expect(parsed.trips?.[0]).not.toHaveProperty("extra");
  });

  it("keeps https ticket links only", () => {
    const linked = trip("Alpha", "Beta");
    Object.assign(linked.legs[0], {
      agencyUrl: "https://www.sncf.com/",
      agencyFareUrl: "javascript:alert(1)",
    });
    const [first] = /** @type {import("../../src/types.js").Itinerary[]} */ (
      parseJourney({ ...withTrips, trips: [linked, trip("Beta", "Omega")] })
        .trips
    );
    expect(first.legs[0].agencyUrl).toBe("https://www.sncf.com/");
    expect(first.legs[0]).not.toHaveProperty("agencyFareUrl");
  });

  it("rejects trains that do not fit the journey or are malformed", () => {
    expect(() => parseJourney({ ...valid, trips: [trip("A", "B")] })).toThrow(
      InvalidJourneyError,
    );
    const broken = trip("Alpha", "Beta");
    broken.legs[0].startTime = "not a date";
    expect(() =>
      parseJourney({ ...withTrips, trips: [broken, trip("Beta", "Omega")] }),
    ).toThrow(InvalidJourneyError);
    const badStop = trip("Alpha", "Beta");
    badStop.legs[0].from = { name: "", lat: 0, lon: 0, tz: "Europe/Paris" };
    expect(() =>
      parseJourney({ ...withTrips, trips: [badStop, trip("Beta", "Omega")] }),
    ).toThrow(InvalidJourneyError);
  });
});

describe("parseJourney with stopover choices", () => {
  const munich = { id: "munich", name: "München Hbf", lat: 48.1, lon: 11.6 };
  const berlin = { id: "berlin", name: "Berlin Hbf", lat: 52.5, lon: 13.4 };

  it("keeps two or three possible cities for a stopover", () => {
    const parsed = parseJourney({
      ...valid,
      points: [valid.points[0], { ...munich, choices: [munich, berlin] }, null],
    });
    expect(parsed.points[1]?.choices?.map((choice) => choice.id)).toEqual([
      "munich",
      "berlin",
    ]);
  });

  it("rejects one city alone, too many, or choices inside choices", () => {
    for (const choices of [
      [munich],
      [munich, berlin, munich, berlin],
      [munich, { ...berlin, choices: [munich, berlin] }],
    ])
      expect(() =>
        parseJourney({
          ...valid,
          points: [valid.points[0], { ...munich, choices }, null],
        }),
      ).toThrow(InvalidJourneyError);
  });
});

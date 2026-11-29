import { describe, expect, it } from "vitest";
import {
  bestItineraryIndex,
  cleanItineraries,
  decodePolyline,
  longestWait,
  nightWithin,
  mergeItineraries,
  modeFamily,
  shortTrainName,
  trainName,
  transitLegs,
} from "../../src/itinerary.js";

/** @typedef {import("../../src/types.js").Leg} Leg */
/** @typedef {import("../../src/types.js").Itinerary} Itinerary */

/**
 * Fictitious leg between two fictitious stations.
 * @param {Partial<Leg>} fields
 * @returns {Leg}
 */
function leg(fields) {
  return {
    mode: "REGIONAL_RAIL",
    startTime: "2026-12-08T08:00:00Z",
    endTime: "2026-12-08T09:00:00Z",
    duration: 3600,
    from: { name: "Alpha", lat: 45, lon: 5 },
    to: { name: "Beta", lat: 46, lon: 6 },
    ...fields,
  };
}

/**
 * @param {string} startTime
 * @param {string} endTime
 * @param {number} transfers
 * @param {Leg[]} [legs]
 * @returns {Itinerary}
 */
function itinerary(startTime, endTime, transfers, legs) {
  return {
    startTime,
    endTime,
    transfers,
    legs: legs ?? [leg({ startTime, endTime, tripId: startTime })],
  };
}

describe("modeFamily", () => {
  it.each([
    ["HIGHSPEED_RAIL", "hsr"],
    ["NIGHT_RAIL", "ld"],
    ["LONG_DISTANCE", "ld"],
    ["REGIONAL_RAIL", "reg"],
    ["TRAM", "reg"],
    ["COACH", "bus"],
    ["FERRY", "other"],
  ])("%s is %s", (mode, family) => {
    expect(modeFamily(mode)).toBe(family);
  });
});

describe("train names", () => {
  it("prefers the display name, then route and trip names", () => {
    expect(trainName(leg({ displayName: "Express 123" }))).toBe("Express 123");
    expect(
      trainName(leg({ routeShortName: "RE", tripShortName: "4711" })),
    ).toBe("RE 4711");
    expect(trainName(leg({}))).toBeNull();
  });

  it("drops trailing train numbers in chips", () => {
    expect(shortTrainName("Express 12188")).toBe("Express");
    expect(shortTrainName("RE 5")).toBe("RE 5");
    expect(shortTrainName("12188")).toBe("12188");
    expect(shortTrainName("TGV  12188")).toBe("TGV");
  });

  it("handles hostile names in linear time", () => {
    const name = "A" + " ".repeat(100_000) + "x";
    const start = performance.now();
    expect(shortTrainName(name)).toBe(name);
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe("cleanItineraries", () => {
  it("removes duplicates and walk-only itineraries, sorted by departure", () => {
    const late = itinerary("2026-12-08T10:00:00Z", "2026-12-08T12:00:00Z", 0);
    const early = itinerary("2026-12-08T08:00:00Z", "2026-12-08T11:00:00Z", 1);
    const walkOnly = itinerary(
      "2026-12-08T09:00:00Z",
      "2026-12-08T09:30:00Z",
      0,
      [leg({ mode: "WALK" })],
    );
    expect(cleanItineraries([late, early, walkOnly, { ...late }])).toEqual([
      early,
      late,
    ]);
  });
});

describe("bestItineraryIndex", () => {
  it("picks the earliest arrival", () => {
    const itineraries = [
      itinerary("2026-12-08T06:00:00Z", "2026-12-08T14:00:00Z", 0),
      itinerary("2026-12-08T07:00:00Z", "2026-12-08T12:00:00Z", 3),
    ];
    expect(bestItineraryIndex(itineraries)).toBe(1);
  });

  it("prefers fewer transfers when arrivals are within 30 minutes", () => {
    const itineraries = [
      itinerary("2026-12-08T06:00:00Z", "2026-12-08T12:00:00Z", 3),
      itinerary("2026-12-08T07:00:00Z", "2026-12-08T12:25:00Z", 1),
    ];
    expect(bestItineraryIndex(itineraries)).toBe(1);
  });
});

describe("nightWithin", () => {
  it("counts the hours between midnight and 5 a.m., local time", () => {
    const hour = 3_600_000;
    expect(
      nightWithin(
        Date.parse("2026-12-08T22:00:00Z"),
        Date.parse("2026-12-09T06:00:00Z"),
        "UTC",
      ),
    ).toBe(5 * hour);
    // Same instants in Tokyo (UTC+9): 07:00 → 15:00, no night.
    expect(
      nightWithin(
        Date.parse("2026-12-08T22:00:00Z"),
        Date.parse("2026-12-09T06:00:00Z"),
        "Asia/Tokyo",
      ),
    ).toBe(0);
  });
});

describe("longestWait", () => {
  const first = leg({
    endTime: "2026-12-08T20:00:00Z",
    to: { name: "Gamma", lat: 47, lon: 7 },
  });
  const second = leg({
    startTime: "2026-12-09T05:00:00Z",
    endTime: "2026-12-09T07:00:00Z",
  });

  it("reports waits of 90 minutes or more", () => {
    const result = longestWait(
      itinerary(first.startTime, second.endTime, 1, [
        first,
        leg({ mode: "WALK" }),
        second,
      ]),
    );
    expect(result).toMatchObject({
      durationMs: 9 * 3_600_000,
      station: "Gamma",
      stop: { name: "Gamma" },
    });
  });

  it("tells a night at the station, in the station's time zone", () => {
    const night = longestWait(
      itinerary(first.startTime, second.endTime, 1, [
        first,
        { ...second, startTime: "2026-12-09T03:00:00Z" },
      ]),
    );
    // 20:00 → 03:00 UTC: the whole night, wherever Gamma is (UTC here).
    expect(night?.overnight).toBe(true);
    const afternoon = longestWait(
      itinerary(first.startTime, second.endTime, 1, [
        { ...first, endTime: "2026-12-08T12:00:00Z" },
        { ...second, startTime: "2026-12-08T15:00:00Z" },
      ]),
    );
    expect(afternoon?.overnight).toBe(false);
  });

  it("ignores short connections", () => {
    const quick = leg({
      startTime: "2026-12-08T20:30:00Z",
      endTime: "2026-12-08T22:00:00Z",
    });
    expect(
      longestWait(itinerary(first.startTime, quick.endTime, 1, [first, quick])),
    ).toBeNull();
  });

  it("lists only vehicle legs", () => {
    expect(
      transitLegs(
        itinerary("a", "b", 0, [
          leg({ mode: "WALK" }),
          leg({ mode: "BIKE" }),
          first,
        ]),
      ),
    ).toEqual([first]);
  });
});

describe("decodePolyline", () => {
  it("decodes the reference example at precision 5", () => {
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@", 5)).toEqual([
      [38.5, -120.2],
      [40.7, -120.95],
      [43.252, -126.453],
    ]);
  });

  it("uses precision 7 by default", () => {
    expect(decodePolyline("_p~iF~ps|U")).toEqual([[0.385, -1.202]]);
  });
});

describe("mergeItineraries", () => {
  it("merges answers for several stations: no duplicates, earliest arrivals, by departure", () => {
    const fromNorth = itinerary(
      "2026-12-08T09:00:00Z",
      "2026-12-08T13:00:00Z",
      0,
    );
    const fromSouth = itinerary(
      "2026-12-08T08:00:00Z",
      "2026-12-08T12:00:00Z",
      0,
    );
    expect(
      mergeItineraries([[fromNorth], [fromSouth, { ...fromNorth }]]),
    ).toEqual([fromSouth, fromNorth]);
  });

  it("keeps the eight earliest arrivals", () => {
    const many = Array.from({ length: 10 }, (_, hour) =>
      itinerary(
        `2026-12-08T0${hour}:00:00Z`.replace("T010", "T10"),
        `2026-12-08T${String(10 + hour).padStart(2, "0")}:00:00Z`,
        0,
      ),
    );
    expect(mergeItineraries([many])).toHaveLength(8);
  });
});

import { describe, expect, it } from "vitest";
import {
  MAX_AVOIDED,
  addAvoided,
  isAvoided,
  operatorsOf,
  withoutAvoided,
} from "../../src/preferences.js";
import { preferNightTrain } from "../../src/modules.js";

/**
 * @param {string} end Arrival time.
 * @param {string} mode
 * @param {string} [agencyName]
 * @returns {import("../../src/types.js").Itinerary}
 */
const itinerary = (end, mode, agencyName) => ({
  startTime: "2026-12-08T20:00:00Z",
  endTime: end,
  transfers: 0,
  legs: [
    {
      mode,
      startTime: "2026-12-08T20:00:00Z",
      endTime: end,
      duration: 0,
      from: { name: "A", lat: 0, lon: 0 },
      to: { name: "B", lat: 0, lon: 0 },
      ...(agencyName ? { agencyName } : {}),
    },
  ],
});

describe("preferNightTrain", () => {
  const fast = itinerary("2026-12-09T06:00:00Z", "HIGHSPEED_RAIL");
  const night = itinerary("2026-12-09T08:30:00Z", "NIGHT_RAIL");
  const lateNight = itinerary("2026-12-09T10:00:00Z", "NIGHT_RAIL");

  it("prefers a night train arriving at most 3 hours later", () => {
    expect(preferNightTrain([fast, night], 0)).toBe(1);
  });

  it("keeps the choice when the night train is too late", () => {
    expect(preferNightTrain([fast, lateNight], 0)).toBe(0);
  });
});

describe("avoided operators", () => {
  const flix = itinerary("2026-12-09T06:00:00Z", "RAIL", "FlixTrain-de");
  const db = itinerary("2026-12-09T07:00:00Z", "RAIL", "DB Fernverkehr AG");

  it("matches names without case, as part of the operator's name", () => {
    expect(isAvoided("FlixTrain-de", ["flix"])).toBe(true);
    expect(isAvoided("DB Fernverkehr AG", ["flix"])).toBe(false);
    expect(isAvoided(undefined, ["flix"])).toBe(false);
  });

  it("leaves avoided operators out, unless nothing would remain", () => {
    expect(withoutAvoided([flix, db], ["flix"])).toEqual({
      itineraries: [db],
      allAvoided: false,
    });
    expect(withoutAvoided([flix], ["flix"])).toEqual({
      itineraries: [flix],
      allAvoided: true,
    });
    expect(withoutAvoided([flix], []).allAvoided).toBe(false);
  });

  it("adds names once, trimmed, and keeps the list short", () => {
    expect(addAvoided(["Flix"], " flix ")).toEqual(["Flix"]);
    expect(addAvoided([], "  ")).toEqual([]);
    const many = Array.from({ length: 12 }, (_, index) => `Op ${index}`).reduce(
      addAvoided,
      /** @type {string[]} */ ([]),
    );
    expect(many).toHaveLength(MAX_AVOIDED);
  });

  it("lists the operators seen, sorted", () => {
    expect(operatorsOf([db, flix, db])).toEqual([
      "DB Fernverkehr AG",
      "FlixTrain-de",
    ]);
  });
});

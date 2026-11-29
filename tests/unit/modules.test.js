import { describe, expect, it } from "vitest";
import {
  DEFAULT_MIN_TRANSFER,
  isModuleId,
  moduleParameters,
  normaliseModules,
  preferSuitable,
  suggestedMinTransfer,
  undeclaredLegs,
  unsuitableFor,
} from "../../src/modules.js";

/** @typedef {import("../../src/types.js").Leg} Leg */

/**
 * @param {Partial<Leg>} fields
 * @returns {Leg}
 */
const leg = (fields) => ({
  mode: "LONG_DISTANCE",
  startTime: "2026-12-08T08:00:00Z",
  endTime: "2026-12-08T10:00:00Z",
  duration: 7200,
  from: { name: "Alpha", lat: 0, lon: 0 },
  to: { name: "Beta", lat: 1, lon: 1 },
  ...fields,
});

describe("module ids", () => {
  it("knows bike and wheelchair only", () => {
    expect(isModuleId("bike")).toBe(true);
    expect(isModuleId("wheelchair")).toBe(true);
    expect(isModuleId("scooter")).toBe(false);
  });

  it("normalises order, drops duplicates and unknown ids", () => {
    expect(normaliseModules(["wheelchair", "scooter", "bike", "bike"])).toEqual(
      ["bike", "wheelchair"],
    );
  });
});

describe("moduleParameters", () => {
  it("adds wheelchair routing but never filters trains on bike data", () => {
    expect(moduleParameters([])).toEqual({});
    expect(moduleParameters(["bike"])).toEqual({});
    expect(moduleParameters(["bike", "wheelchair"])).toEqual({
      pedestrianProfile: "WHEELCHAIR",
    });
  });
});

describe("suggestedMinTransfer", () => {
  it("raises the transfer time to 30 minutes for reduced mobility", () => {
    expect(
      suggestedMinTransfer({
        current: 15,
        chosenByUser: false,
        active: ["wheelchair"],
      }),
    ).toBe(30);
  });

  it("goes back to the default when the module is turned off", () => {
    expect(
      suggestedMinTransfer({ current: 30, chosenByUser: false, active: [] }),
    ).toBe(DEFAULT_MIN_TRANSFER);
    expect(
      suggestedMinTransfer({
        current: 30,
        chosenByUser: false,
        active: ["bike"],
      }),
    ).toBe(DEFAULT_MIN_TRANSFER);
  });

  it("keeps a value the user typed", () => {
    expect(
      suggestedMinTransfer({
        current: 10,
        chosenByUser: true,
        active: ["wheelchair"],
      }),
    ).toBe(10);
  });
});

describe("unsuitableFor", () => {
  it("flags trains not wheelchair accessible when the module is on", () => {
    const train = leg({ wheelchairAccessible: "NOT_ACCESSIBLE" });
    expect(unsuitableFor(train, ["wheelchair"])).toEqual(["wheelchair"]);
    expect(unsuitableFor(train, [])).toEqual([]);
    expect(
      unsuitableFor(leg({ wheelchairAccessible: "ACCESSIBLE" }), [
        "wheelchair",
      ]),
    ).toEqual([]);
  });

  it("flags trains that refuse bikes, but not unknown ones", () => {
    expect(unsuitableFor(leg({ bikesAllowed: false }), ["bike"])).toEqual([
      "bike",
    ]);
    expect(unsuitableFor(leg({}), ["bike", "wheelchair"])).toEqual([]);
  });
});

describe("undeclaredLegs", () => {
  it("lists trains whose bike carriage is not declared", () => {
    const yes = leg({ bikesAllowed: true });
    const no = leg({ bikesAllowed: false });
    const unknown = leg({});
    expect(undeclaredLegs([yes, no, unknown], "bike")).toEqual([unknown]);
  });

  it("is empty for modules that do not report unknown data", () => {
    expect(undeclaredLegs([leg({})], "wheelchair")).toEqual([]);
  });
});

describe("preferSuitable", () => {
  /**
   * @param {string} id
   * @param {Partial<Leg>} fields
   * @returns {import("../../src/types.js").Itinerary}
   */
  const itinerary = (id, fields) => ({
    startTime: id,
    endTime: id,
    transfers: 0,
    legs: [leg(fields)],
  });
  const first = () => 0;

  it("picks the best itinerary among those with no refusing train", () => {
    const refused = itinerary("a", { bikesAllowed: false });
    const unknown = itinerary("b", {});
    expect(preferSuitable([refused, unknown], ["bike"], first)).toBe(1);
  });

  it("falls back to all itineraries when every one has a refusing train", () => {
    const refused = itinerary("a", { bikesAllowed: false });
    expect(preferSuitable([refused, refused], ["bike"], () => 1)).toBe(1);
  });

  it("changes nothing without options", () => {
    const refused = itinerary("a", { bikesAllowed: false });
    expect(preferSuitable([refused, itinerary("b", {})], [], first)).toBe(0);
  });
});

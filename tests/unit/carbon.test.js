import { describe, expect, it } from "vitest";
import {
  journeyCarbon,
  kilometresBetween,
  rideKilometres,
} from "../../src/carbon.js";

const paris = { name: "Paris", lat: 48.8566, lon: 2.3522 };
const lyon = { name: "Lyon", lat: 45.764, lon: 4.8357 };

/**
 * @param {string} mode
 * @param {{ name: string, lat: number, lon: number }} from
 * @param {{ name: string, lat: number, lon: number }} to
 * @returns {import("../../src/types.js").Leg}
 */
const ride = (mode, from, to) => ({
  mode,
  startTime: "2026-12-08T07:00:00Z",
  endTime: "2026-12-08T09:00:00Z",
  duration: 7200,
  from,
  to,
});

/** @param {import("../../src/types.js").Leg[]} legs */
const itinerary = (legs) => ({
  startTime: legs[0].startTime,
  endTime: legs[legs.length - 1].endTime,
  transfers: legs.length - 1,
  legs,
});

describe("kilometresBetween", () => {
  it("measures great-circle distances", () => {
    expect(kilometresBetween(paris, lyon)).toBeCloseTo(391.5, 0);
  });
});

describe("rideKilometres", () => {
  it("follows the drawn route when there is one", () => {
    // Two points about 111 km apart along a meridian (precision 5).
    const leg = {
      ...ride("HIGHSPEED_RAIL", paris, lyon),
      legGeometry: { points: "_ibE_seK_ibE?", precision: 5 },
    };
    expect(rideKilometres(leg)).toBeCloseTo(111.2, 0);
    expect(rideKilometres(ride("HIGHSPEED_RAIL", paris, lyon))).toBeCloseTo(
      391.5,
      0,
    );
  });
});

describe("journeyCarbon", () => {
  it("compares the trains with a flight and a car trip, per traveller", () => {
    const carbon = journeyCarbon([
      itinerary([ride("HIGHSPEED_RAIL", paris, lyon)]),
    ]);
    // 391.5 km: TGV 2.3 g/km, short flight 224.2 g/km, car 110.6 g/km × 1.3 for roads.
    expect(carbon?.trainKg).toBeCloseTo(0.9, 1);
    expect(carbon?.planeKg).toBeCloseTo(87.9, 0);
    expect(carbon?.carKg).toBeCloseTo(56.4, 0);
  });

  it("weighs regional trains more than high-speed ones, and needs a ride", () => {
    const regional = journeyCarbon([
      itinerary([ride("REGIONAL_RAIL", paris, lyon)]),
    ]);
    expect(regional?.trainKg).toBeCloseTo(9, 0);
    expect(journeyCarbon([itinerary([ride("WALK", paris, lyon)])])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import {
  MAX_STATION_REQUESTS,
  cityGroups,
  stationPairs,
  stationsOf,
} from "../../src/cities.js";

/** @typedef {import("../../src/types.js").GeocodeMatch} GeocodeMatch */

/**
 * Fictitious station of a fictitious city.
 * @param {string} id
 * @param {Partial<GeocodeMatch>} fields
 * @returns {GeocodeMatch}
 */
const station = (id, fields = {}) => ({
  type: "STOP",
  id,
  name: `Testville ${id}`,
  lat: 48,
  lon: 2,
  tz: "Europe/Paris",
  country: "FR",
  modes: ["LONG_DISTANCE"],
  areas: [{ name: "Testville", default: true, matched: true }],
  importance: 0.5,
  ...fields,
});

describe("cityGroups", () => {
  it("groups the main-line stations of the matched city, most important first", () => {
    const [city] = cityGroups([
      station("north", { importance: 0.4, lat: 49 }),
      station("south", { importance: 0.9, lat: 47 }),
    ]);
    expect(city).toMatchObject({
      id: "city:FR:Testville",
      name: "Testville",
      lat: 48,
      country: "FR",
    });
    expect(city.stations?.map((entry) => entry.id)).toEqual(["south", "north"]);
  });

  it("needs at least two main-line stations", () => {
    expect(cityGroups([station("only")])).toEqual([]);
    expect(
      cityGroups([station("a"), station("metro", { modes: ["SUBWAY"] })]),
    ).toEqual([]);
  });

  it("ignores cities the typed text did not match", () => {
    const elsewhere = {
      areas: [{ name: "Testville", default: true, matched: false }],
    };
    expect(
      cityGroups([station("a", elsewhere), station("b", elsewhere)]),
    ).toEqual([]);
  });

  it("keeps cities of different countries apart and caps the stations", () => {
    const many = Array.from({ length: 8 }, (_, index) =>
      station(`s${index}`, { importance: index / 10 }),
    );
    const groups = cityGroups([
      ...many,
      station("x", { country: "CA" }),
      station("y", { country: "CA" }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].stations).toHaveLength(MAX_STATION_REQUESTS);
    expect(groups[0].stations?.[0].id).toBe("s7");
  });
});

describe("stationPairs", () => {
  /** @param {string} id */
  const place = (id) => ({ id, name: id, lat: 0, lon: 0 });
  /** @param {number} count */
  const city = (count) => ({
    ...place("city"),
    stations: Array.from({ length: count }, (_, index) => place(`c${index}`)),
  });

  it("is a single pair between two stations", () => {
    expect(stationPairs(place("a"), place("b"))).toEqual([
      { from: place("a"), to: place("b") },
    ]);
    expect(stationsOf(place("a"))).toEqual([place("a")]);
  });

  it("covers every station of one city", () => {
    expect(stationPairs(city(3), place("b"))).toHaveLength(3);
  });

  it("never exceeds the request cap, dropping the least important stations", () => {
    const pairs = stationPairs(city(4), city(3));
    expect(pairs.length).toBeLessThanOrEqual(MAX_STATION_REQUESTS);
    expect(pairs.map((pair) => pair.from.id)).not.toContain("c3");
    expect(stationPairs(city(7), place("b"))).toHaveLength(
      MAX_STATION_REQUESTS,
    );
  });
});

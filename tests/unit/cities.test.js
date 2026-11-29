import { describe, expect, it } from "vitest";
import {
  MAX_STATION_REQUESTS,
  cityGroups,
  pickCityStations,
  stationPairs,
  stationsOf,
  withStations,
} from "../../src/cities.js";

/** @typedef {import("../../src/types.js").GeocodeMatch} GeocodeMatch */

/**
 * Station of a fictitious city. Transitous sets `matched: false` even for the typed city.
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
  areas: [{ name: "Testville", default: true, matched: false }],
  importance: 0.5,
  ...fields,
});

describe("cityGroups", () => {
  it("groups the main-line stations of the typed city, most important first", () => {
    const [city] = cityGroups(
      [
        station("north", { importance: 0.4, lat: 49 }),
        station("south", { importance: 0.9, lat: 47 }),
      ],
      "Testville",
    );
    expect(city).toMatchObject({
      id: "city:FR:Testville",
      name: "Testville",
      lat: 48,
      country: "FR",
    });
    expect(city.stations?.map((entry) => entry.id)).toEqual(["south", "north"]);
  });

  it("needs at least two main-line stations", () => {
    expect(cityGroups([station("only")], "Testville")).toEqual([]);
    expect(
      cityGroups(
        [station("a"), station("metro", { modes: ["SUBWAY"] })],
        "Testville",
      ),
    ).toEqual([]);
  });

  it("only offers a city whose name starts with the typed text", () => {
    expect(cityGroups([station("a"), station("b")], "Other")).toEqual([]);
    expect(cityGroups([station("a"), station("b")], "testv")).toHaveLength(1);
  });

  it("ignores accents and case", () => {
    const zurich = {
      areas: [{ name: "Zürich", default: true, matched: false }],
    };
    expect(
      cityGroups([station("a", zurich), station("b", zurich)], "zurich"),
    ).toHaveLength(1);
  });

  it("keeps cities of different countries apart and caps the stations", () => {
    const many = Array.from({ length: 8 }, (_, index) =>
      station(`s${index}`, { importance: index / 10 }),
    );
    const groups = cityGroups(
      [
        ...many,
        station("x", { country: "CA" }),
        station("y", { country: "CA" }),
      ],
      "Testville",
    );
    expect(groups).toHaveLength(2);
    expect(groups[0].stations).toHaveLength(MAX_STATION_REQUESTS);
    expect(groups[0].stations?.[0].id).toBe("s7");
  });

  it("groups the real answer for 'Paris': a duplicate once, metro abroad left out", () => {
    /**
     * @param {string} id
     * @param {string} name
     * @param {string[]} modes
     * @param {string} city
     * @param {string} country
     */
    const real = (id, name, modes, city, country) =>
      station(id, {
        name,
        modes,
        country,
        areas: [{ name: city, default: true, matched: false }],
      });
    const answer = [
      real(
        "de-DELFI_000008700011",
        "Paris-Est",
        ["HIGHSPEED_RAIL", "BUS"],
        "Paris",
        "FR",
      ),
      real(
        "paris_nord",
        "Paris Nord",
        ["HIGHSPEED_RAIL", "LONG_DISTANCE"],
        "Paris",
        "FR",
      ),
      real("br-sao-paulo_18861", "Paraíso", ["SUBWAY"], "São Paulo", "BR"),
      real(
        "de-DELFI_000008700011",
        "Paris Est",
        ["HIGHSPEED_RAIL", "BUS"],
        "Paris",
        "FR",
      ),
    ];
    const groups = cityGroups(answer, "Paris");
    expect(groups).toHaveLength(1);
    expect(groups[0].stations?.map((entry) => entry.id).sort()).toEqual([
      "de-DELFI_000008700011",
      "paris_nord",
    ]);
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

describe("pickCityStations", () => {
  /**
   * @param {string} id
   * @param {number} importance
   * @param {string[]} modes
   * @param {string} [parentId]
   * @returns {import("../../src/types.js").MapStop}
   */
  const stop = (id, importance, modes, parentId) => ({
    name: id,
    stopId: id,
    ...(parentId ? { parentId } : {}),
    lat: 48,
    lon: 2,
    importance,
    modes,
  });

  it("keeps main-line stations, one per parent, most important first, at most 6", () => {
    const stops = [
      stop("north", 0.9, ["LONG_DISTANCE"]),
      stop("north-platform", 0.95, ["LONG_DISTANCE"], "north"),
      stop("metro", 0.99, ["SUBWAY"]),
      ...Array.from({ length: 7 }, (_, index) =>
        stop(`small${index}`, index / 100, ["REGIONAL_RAIL"]),
      ),
    ];
    const picked = pickCityStations(stops);
    expect(picked).toHaveLength(MAX_STATION_REQUESTS);
    expect(picked[0].id).toBe("north-platform");
    expect(picked.map((station) => station.id)).not.toContain("metro");
    expect(picked.map((station) => station.id)).not.toContain("north");
  });
});

describe("withStations", () => {
  const city = {
    id: "city:FR:Testville",
    name: "Testville",
    lat: 48,
    lon: 2,
    country: "FR",
  };
  const north = { id: "north", name: "North", lat: 48.1, lon: 2 };
  const south = { id: "south", name: "South", lat: 47.9, lon: 2 };

  it("uses the complete list when there are several stations", () => {
    expect(withStations(city, [north, south]).stations).toEqual([north, south]);
  });

  it("falls back to the single station, or keeps the city when nothing was found", () => {
    expect(withStations(city, [north])).toEqual({ ...north, country: "FR" });
    expect(withStations(city, [])).toBe(city);
  });
});

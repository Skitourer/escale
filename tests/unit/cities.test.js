import { describe, expect, it } from "vitest";
import {
  MAX_STATION_REQUESTS,
  cityGroups,
  isCityStation,
  nearestStation,
  pickCityStations,
  stationPairs,
  stationsOf,
  townFromPlaces,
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
   * Stop in the shape of a map/stops answer; ids start with their feed name.
   * @param {string} stopId
   * @param {string} name
   * @param {[number, number]} position
   * @param {number} importance
   * @param {string[]} modes
   * @returns {import("../../src/types.js").MapStop}
   */
  const stop = (stopId, name, [lat, lon], importance, modes) => ({
    stopId,
    name,
    lat,
    lon,
    importance,
    modes,
  });
  // Positions, names and modes simplified from the real answer for Paris.
  /** @type {[number, number]} */
  const saintLazare = [48.8763, 2.3253];
  /** @type {[number, number]} */
  const haussmann = [48.8754, 2.3276];
  /** @type {[number, number]} */
  const nord = [48.8809, 2.3553];
  /** @type {[number, number]} */
  const est = [48.8768, 2.3592];
  /** @type {[number, number]} */
  const nation = [48.8484, 2.3959];

  it("merges the same station listed by several feeds, under its readable name", () => {
    const picked = pickCityStations(
      [
        stop("normandy_1", "Paris Saint-Lazare", saintLazare, 0.0095, [
          "REGIONAL_RAIL",
        ]),
        stop("brittany_1", "Gare de Paris Saint-Lazare", saintLazare, 0.0095, [
          "REGIONAL_RAIL",
        ]),
        stop("idfm_1", "Haussmann Saint-Lazare", haussmann, 0.0095, [
          "REGIONAL_RAIL",
        ]),
        stop("idfm_2", "Gare Saint-Lazare", saintLazare, 0.0095, ["SUBWAY"]),
      ],
      "Paris",
    );
    expect(picked).toEqual([
      {
        id: "normandy_1",
        name: "Paris Saint-Lazare",
        lat: saintLazare[0],
        lon: saintLazare[1],
      },
    ]);
  });

  it("keeps stations 470 m apart separate, and plans from a long-distance stop", () => {
    const picked = pickCityStations(
      [
        stop("idfm_3", "Magenta", nord, 0.006, ["REGIONAL_RAIL"]),
        stop("eurostar_1", "Paris-Nord", nord, 0.0057, ["HIGHSPEED_RAIL"]),
        stop("sncf_2", "Paris Nord", nord, 0.0057, ["REGIONAL_RAIL"]),
        stop("ter_2", "Paris Nord (FR)", nord, 0.0057, ["REGIONAL_RAIL"]),
        stop("delfi_1", "PARIS EST", est, 0.0045, ["HIGHSPEED_RAIL"]),
        stop("sncf_1", "Paris Est", est, 0.0045, ["REGIONAL_RAIL"]),
      ],
      "Paris",
    );
    expect(picked.map(({ id, name }) => ({ id, name }))).toEqual([
      { id: "eurostar_1", name: "Paris Nord" },
      { id: "delfi_1", name: "Paris Est" },
    ]);
  });

  it("names a station after its long-distance stop, without capitals, when the city is named otherwise", () => {
    /** @type {[number, number]} */
    const ostiense = [41.8722, 12.4836];
    const picked = pickCityStations(
      [
        stop("lazio_1", "Porta San Paolo", ostiense, 0.01, ["REGIONAL_RAIL"]),
        stop("trenitalia_1", "ROMA OSTIENSE", ostiense, 0.005, [
          "LONG_DISTANCE",
        ]),
      ],
      "Rome",
    );
    expect(picked.map((station) => station.name)).toEqual(["Roma Ostiense"]);
  });

  it("recognises the city in another script and prefers full names to abbreviations", () => {
    /** @type {[number, number]} */
    const kyivStation = [50.4404, 30.4888];
    const picked = pickCityStations(
      [
        stop("uz_1", "Kyiv-Pas", kyivStation, 0.01, ["LONG_DISTANCE"]),
        stop("uz_2", "Київ-Пасажирський", kyivStation, 0.01, ["REGIONAL_RAIL"]),
      ],
      "Kyiv",
    );
    expect(picked.map((station) => station.name)).toEqual([
      "Київ-Пасажирський",
    ]);
  });

  it("ranks hubs listed by many feeds above busy suburban stops, at most 6", () => {
    const hub = stop("normandy_1", "Paris Saint-Lazare", saintLazare, 0.0095, [
      "REGIONAL_RAIL",
    ]);
    const stops = [
      stop("idfm_9", "Nation", nation, 0.02, ["REGIONAL_RAIL"]),
      hub,
      { ...hub, stopId: "brittany_1" },
      stop("idfm_8", "Metro only", est, 0.5, ["SUBWAY"]),
      ...Array.from({ length: 7 }, (_, index) =>
        stop(
          `small${index}_1`,
          `Small ${index}`,
          [48 + index / 10, 2],
          index / 1000,
          ["REGIONAL_RAIL"],
        ),
      ),
    ];
    const picked = pickCityStations(stops, "Paris");
    expect(picked).toHaveLength(MAX_STATION_REQUESTS);
    expect(picked.map((station) => station.name).slice(0, 2)).toEqual([
      "Paris Saint-Lazare",
      "Nation",
    ]);
    expect(picked.map((station) => station.name)).not.toContain("Metro only");
  });
});

describe("nearestStation", () => {
  /**
   * @param {string} stopId
   * @param {string} name
   * @param {number} lat
   * @param {string[]} modes
   * @returns {import("../../src/types.js").MapStop}
   */
  const stop = (stopId, name, lat, modes) => ({
    stopId,
    name,
    lat,
    lon: 2,
    importance: 0.5,
    modes,
  });

  it("picks the closest main-line station, not a closer metro stop", () => {
    const station = nearestStation(
      [
        stop("a_1", "Far Central", 48.03, ["LONG_DISTANCE"]),
        stop("b_1", "Near Halt", 48.01, ["REGIONAL_RAIL"]),
        stop("c_1", "Metro", 48.001, ["SUBWAY"]),
      ],
      { lat: 48, lon: 2 },
    );
    expect(station).toMatchObject({ id: "b_1", name: "Near Halt" });
  });

  it("finds nothing among stops without trains", () => {
    expect(
      nearestStation([stop("c_1", "Metro", 48, ["SUBWAY"])], {
        lat: 48,
        lon: 2,
      }),
    ).toBeNull();
  });
});

describe("isCityStation", () => {
  const stations = [
    { id: "north", name: "Paris-Nord", lat: 48.8809, lon: 2.3553 },
  ];

  it("recognises the same station from another feed, not a namesake elsewhere", () => {
    expect(isCityStation({ lat: 48.881, lon: 2.3555 }, stations)).toBe(true);
    expect(isCityStation({ lat: 27.6, lon: 76.6 }, stations)).toBe(false);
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

describe("townFromPlaces", () => {
  /** @type {GeocodeMatch} */
  const rome = {
    type: "PLACE",
    id: "node/72959652",
    name: "Rome",
    lat: 41.89,
    lon: 12.48,
    tz: "Europe/Rome",
    country: "IT",
  };

  it("offers the first town as a city whose stations are still to find", () => {
    expect(townFromPlaces([rome], "rome")).toEqual({
      id: "city:IT:Rome",
      name: "Rome",
      lat: 41.89,
      lon: 12.48,
      tz: "Europe/Rome",
      country: "IT",
      stations: [],
    });
  });

  it("ignores towns whose name does not start with the typed text", () => {
    expect(townFromPlaces([rome], "roma")).toBeNull();
    expect(townFromPlaces([], "rome")).toBeNull();
    expect(townFromPlaces([{ ...rome, type: "STOP" }], "rome")).toBeNull();
  });
});

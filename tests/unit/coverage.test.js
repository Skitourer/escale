import { describe, expect, it } from "vitest";
import {
  countryOfFeedFile,
  coveredCountries,
  hasTimetables,
  reduceCountries,
} from "../../scripts/coverage-data.js";
import { countryNames } from "../../src/coverage.js";

describe("countryOfFeedFile", () => {
  it("reads the country of national and regional feed files", () => {
    expect(countryOfFeedFile("fr.json")).toBe("FR");
    expect(countryOfFeedFile("ca-qc.json")).toBe("CA");
  });

  it("gives no country for pan-European feeds or other files", () => {
    expect(countryOfFeedFile("eu.json")).toBeNull();
    expect(countryOfFeedFile("README.md")).toBeNull();
  });
});

describe("hasTimetables", () => {
  it("counts GTFS and NeTEx sources in use, not realtime, bikes or skipped ones", () => {
    expect(hasTimetables({ sources: [{}] })).toBe(true);
    expect(hasTimetables({ sources: [{ spec: "netex" }] })).toBe(true);
    expect(
      hasTimetables({
        sources: [{ spec: "gtfs-rt" }, { spec: "gbfs" }, { skip: true }],
      }),
    ).toBe(false);
    expect(hasTimetables({})).toBe(false);
  });
});

describe("coveredCountries", () => {
  it("lists each country once, sorted", () => {
    expect(
      coveredCountries([
        { name: "fr.json", feed: { sources: [{}] } },
        { name: "ca-on.json", feed: { sources: [{}] } },
        { name: "ca-qc.json", feed: { sources: [{}] } },
        { name: "eu.json", feed: { sources: [{}] } },
        { name: "lu.json", feed: { sources: [{ skip: true }] } },
      ]),
    ).toEqual(["CA", "FR"]);
  });
});

describe("reduceCountries", () => {
  it("keeps the code, rounds outlines and drops Antarctica", () => {
    const reduced = reduceCountries({
      features: [
        {
          type: "Feature",
          properties: { ISO_A2: "-99", ISO_A2_EH: "FR", NAME: "France" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [2.3456, 48.8566],
                [2.3461, 48.8571],
                [3, 49],
              ],
            ],
          },
        },
        {
          type: "Feature",
          properties: { ISO_A2_EH: "AQ" },
          geometry: { type: "MultiPolygon", coordinates: [] },
        },
      ],
    });
    expect(reduced.features).toEqual([
      {
        type: "Feature",
        properties: { code: "FR" },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [2.35, 48.86],
              [3, 49],
            ],
          ],
        },
      },
    ]);
  });
});

describe("countryNames", () => {
  it("names countries in the user's language, in its alphabetical order", () => {
    expect(countryNames(["DE", "AT", "FR"], "fr")).toEqual([
      { code: "DE", name: "Allemagne" },
      { code: "AT", name: "Autriche" },
      { code: "FR", name: "France" },
    ]);
  });
});

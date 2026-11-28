import { describe, expect, it } from "vitest";
import { decodeJourney, encodeJourney } from "../../src/share.js";

const journey = {
  v: 1,
  points: [
    { id: "x", name: "Zürich – Gare de l'Est « test » 🚆", lat: 1, lon: 2 },
  ],
  stays: [{ type: "nuit", dep: "08:00" }],
  date: "2026-12-08",
};

/**
 * Encoding used by the first version of the app; links already shared must keep working.
 * @param {unknown} value
 */
function legacyEncode(value) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(value))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

describe("share links", () => {
  it("round-trips non-ASCII names", () => {
    expect(decodeJourney(encodeJourney(journey))).toEqual(journey);
  });

  it("produces URL-safe text", () => {
    expect(encodeJourney(journey)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("is identical to the first version's encoding", () => {
    expect(encodeJourney(journey)).toBe(legacyEncode(journey));
    expect(decodeJourney(legacyEncode(journey))).toEqual(journey);
  });

  it("rejects unreadable links", () => {
    expect(() => decodeJourney("not*base64")).toThrow();
  });
});

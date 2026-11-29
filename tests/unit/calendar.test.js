import { describe, expect, it } from "vitest";
import { calendarEvents, toIcs } from "../../src/calendar.js";

/**
 * @param {string} from
 * @param {string} to
 * @param {string} start
 * @param {string} end
 * @returns {import("../../src/types.js").Leg}
 */
const leg = (from, to, start, end) =>
  /** @type {import("../../src/types.js").Leg} */ ({
    mode: "HIGHSPEED_RAIL",
    displayName: `TGV ${from}`,
    tripId: `trip-${from}`,
    startTime: start,
    endTime: end,
    from: { name: from, lat: 0, lon: 0 },
    to: { name: to, lat: 0, lon: 0 },
  });

/**
 * @param {import("../../src/types.js").Leg[]} legs
 * @returns {import("../../src/types.js").Itinerary}
 */
const itinerary = (legs) =>
  /** @type {import("../../src/types.js").Itinerary} */ ({
    startTime: legs[0].startTime,
    endTime: legs[legs.length - 1].endTime,
    legs,
  });

/** @param {string} name */
const place = (name) => ({ id: name, name, lat: 0, lon: 0 });
const texts = {
  train: (/** @type {import("../../src/types.js").Leg} */ ride) =>
    ride.displayName ?? "",
  night: (/** @type {string} */ name) => `Nuit à ${name}`,
  pause: (/** @type {string} */ name) => `Pause à ${name}`,
};

describe("calendarEvents", () => {
  const first = itinerary([
    leg("Paris", "Munich", "2026-12-08T06:00:00Z", "2026-12-08T12:00:00Z"),
    {
      ...leg(
        "Munich",
        "Munich",
        "2026-12-08T12:00:00Z",
        "2026-12-08T12:05:00Z",
      ),
      mode: "WALK",
    },
  ]);
  const second = itinerary([
    leg("Munich", "Vienna", "2026-12-09T07:00:00Z", "2026-12-09T11:00:00Z"),
  ]);

  it("lists the trains and the night between them, walks left out", () => {
    const events = calendarEvents(
      [first, second],
      [place("Paris"), place("Munich"), place("Vienna")],
      [{ type: "nuit", dep: "08:00" }],
      texts,
    );
    expect(events.map((event) => event.summary)).toEqual([
      "TGV Paris · Paris → Munich",
      "Nuit à Munich",
      "TGV Munich · Munich → Vienna",
    ]);
    expect(events[1]).toMatchObject({
      startMs: Date.parse("2026-12-08T12:05:00Z"),
      endMs: Date.parse("2026-12-09T07:00:00Z"),
      location: "Munich",
    });
  });

  it("adds a break, but not a mere change of train", () => {
    const places = [place("Paris"), place("Munich"), place("Vienna")];
    expect(
      calendarEvents(
        [first, second],
        places,
        [{ type: "pause", min: 240 }],
        texts,
      )
        .map((event) => event.summary)
        .includes("Pause à Munich"),
    ).toBe(true);
    expect(
      calendarEvents(
        [first, second],
        places,
        [{ type: "pause", min: 0 }],
        texts,
      ),
    ).toHaveLength(2);
  });
});

describe("toIcs", () => {
  const ics = toIcs(
    [
      {
        uid: "trip-1",
        startMs: Date.parse("2026-12-08T05:29:00Z"),
        endMs: Date.parse("2026-12-08T11:02:00Z"),
        summary:
          "TGV INOUI 6204 · Montpellier, Saint-Roch → Strasbourg; quai 3",
        location: "Montpellier Saint-Roch",
      },
    ],
    Date.parse("2026-11-29T12:00:00Z"),
  );

  it("writes a valid calendar with UTC times and escaped text", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261208T052900Z\r\n");
    expect(ics).toContain("DTEND:20261208T110200Z\r\n");
    expect(ics).toContain("DTSTAMP:20261129T120000Z\r\n");
    expect(ics).toContain("UID:trip-1@escale\r\n");
    // Long lines are folded: unfold before reading the summary.
    expect(ics.replace(/\r\n /g, "")).toContain(
      String.raw`Montpellier\, Saint-Roch → Strasbourg\; quai 3`,
    );
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("folds lines longer than 75 octets without cutting a character", () => {
    const long = toIcs(
      [
        {
          uid: "u",
          startMs: 0,
          endMs: 0,
          summary: "のぞみ".repeat(20),
        },
      ],
      0,
    );
    const encoder = new TextEncoder();
    for (const line of long.split("\r\n"))
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    expect(long.replace(/\r\n /g, "")).toContain(
      `SUMMARY:${"のぞみ".repeat(20)}`,
    );
  });
});

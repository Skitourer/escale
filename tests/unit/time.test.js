import { describe, expect, it } from "vitest";
import {
  addDays,
  calendarDaysBetween,
  departureAfterStay,
  localParts,
  localTime,
  splitDuration,
  timeZoneOffset,
  zonedToUtc,
} from "../../src/time.js";

describe("zonedToUtc", () => {
  it("converts winter and summer local times", () => {
    expect(
      new Date(
        zonedToUtc("2026-12-08", "08:00", "Europe/Berlin"),
      ).toISOString(),
    ).toBe("2026-12-08T07:00:00.000Z");
    expect(
      new Date(
        zonedToUtc("2026-07-01", "08:00", "Europe/Berlin"),
      ).toISOString(),
    ).toBe("2026-07-01T06:00:00.000Z");
  });

  it("handles the day of a daylight saving change", () => {
    expect(
      new Date(zonedToUtc("2026-03-29", "08:00", "Europe/Paris")).toISOString(),
    ).toBe("2026-03-29T06:00:00.000Z");
    expect(
      new Date(zonedToUtc("2026-10-25", "08:00", "Europe/Paris")).toISOString(),
    ).toBe("2026-10-25T07:00:00.000Z");
  });

  it("supports time zones east of Central Europe", () => {
    expect(
      new Date(zonedToUtc("2026-12-08", "08:00", "Europe/Kyiv")).toISOString(),
    ).toBe("2026-12-08T06:00:00.000Z");
  });
});

describe("timeZoneOffset", () => {
  it("returns the offset in milliseconds", () => {
    expect(
      timeZoneOffset(Date.parse("2026-12-08T12:00:00Z"), "Europe/Lisbon"),
    ).toBe(0);
    expect(
      timeZoneOffset(Date.parse("2026-12-08T12:00:00Z"), "Europe/Athens"),
    ).toBe(2 * 3_600_000);
  });
});

describe("localParts and localTime", () => {
  it("gives the local date, hour and time", () => {
    expect(
      localParts(Date.parse("2026-12-08T23:30:00Z"), "Europe/Warsaw"),
    ).toEqual({
      date: "2026-12-09",
      hour: 0,
      time: "00:30",
    });
    expect(localTime("2026-12-08T06:29:00+01:00", "Europe/Paris")).toBe(
      "06:29",
    );
  });
});

describe("addDays", () => {
  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("calendarDaysBetween", () => {
  it("counts days in the arrival time zone", () => {
    expect(
      calendarDaysBetween(
        "2026-12-08T20:00:00Z",
        "2026-12-09T07:00:00Z",
        "Europe/Warsaw",
      ),
    ).toBe(1);
    expect(
      calendarDaysBetween(
        "2026-12-08T08:00:00Z",
        "2026-12-08T18:00:00Z",
        "Europe/Warsaw",
      ),
    ).toBe(0);
  });
});

describe("splitDuration", () => {
  it("rounds to the minute", () => {
    expect(splitDuration(95 * 60_000 + 20_000)).toEqual({
      hours: 1,
      minutes: 35,
    });
    expect(splitDuration(45 * 60_000)).toEqual({ hours: 0, minutes: 45 });
  });
});

describe("departureAfterStay", () => {
  it("leaves the next morning after an evening arrival", () => {
    const arrival = Date.parse("2026-12-08T19:00:00Z");
    const departure = departureAfterStay(
      arrival,
      { type: "nuit", dep: "09:15" },
      "Europe/Berlin",
    );
    expect(new Date(departure).toISOString()).toBe("2026-12-09T08:15:00.000Z");
  });

  it("leaves the same day after an arrival before 04:00", () => {
    const arrival = Date.parse("2026-12-09T01:30:00Z"); // 02:30 in Berlin
    const departure = departureAfterStay(
      arrival,
      { type: "nuit", dep: "08:00" },
      "Europe/Berlin",
    );
    expect(new Date(departure).toISOString()).toBe("2026-12-09T07:00:00.000Z");
  });

  it("adds the break length", () => {
    const arrival = Date.parse("2026-12-08T10:00:00Z");
    expect(
      departureAfterStay(arrival, { type: "pause", min: 240 }, "Europe/Berlin"),
    ).toBe(arrival + 240 * 60_000);
    expect(
      departureAfterStay(arrival, { type: "pause", min: 0 }, "Europe/Berlin"),
    ).toBe(arrival);
  });
});

import { describe, expect, it } from "vitest";
import { ticketUrl } from "../../src/tickets.js";

/**
 * @param {Partial<import("../../src/types.js").Leg>} fields
 * @returns {import("../../src/types.js").Leg}
 */
const leg = (fields) =>
  /** @type {import("../../src/types.js").Leg} */ ({
    mode: "HIGHSPEED_RAIL",
    startTime: "2026-12-08T07:00:00Z",
    endTime: "2026-12-08T09:00:00Z",
    duration: 7200,
    from: { name: "A", lat: 0, lon: 0 },
    to: { name: "B", lat: 0, lon: 0 },
    ...fields,
  });

describe("ticketUrl", () => {
  it("prefers the fare page the operator gives in its feed", () => {
    expect(
      ticketUrl(
        leg({
          agencyName: "SNCF VOYAGEURS",
          agencyFareUrl: "https://example.org/fares",
        }),
      ),
    ).toBe("https://example.org/fares");
  });

  it("knows the ticket offices of the main operators, as the feeds name them", () => {
    expect(ticketUrl(leg({ agencyName: "SNCF VOYAGEURS" }))).toBe(
      "https://www.sncf-connect.com/",
    );
    expect(ticketUrl(leg({ agencyName: "DB Fernverkehr AG" }))).toBe(
      "https://www.bahn.de/",
    );
    expect(
      ticketUrl(leg({ agencyName: "OEBB Personenverkehr AG Kundenservice" })),
    ).toBe("https://tickets.oebb.at/");
    expect(ticketUrl(leg({ agencyName: "PKP Intercity" }))).toBe(
      "https://www.intercity.pl/",
    );
  });

  it("falls back to the operator's website, https only", () => {
    expect(
      ticketUrl(
        leg({
          agencyName: "Small Railway",
          agencyUrl: "https://small.example/",
        }),
      ),
    ).toBe("https://small.example/");
    expect(
      ticketUrl(
        leg({ agencyName: "Small Railway", agencyUrl: "javascript:alert(1)" }),
      ),
    ).toBeNull();
    expect(
      ticketUrl(
        leg({
          agencyName: "Small Railway",
          agencyUrl: "http://small.example/",
        }),
      ),
    ).toBeNull();
    expect(ticketUrl(leg({}))).toBeNull();
  });
});

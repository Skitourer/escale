import { describe, expect, it } from "vitest";
import {
  MAX_CHOICES,
  addChoice,
  bestOption,
  choicesOf,
  removeChoice,
  showChoice,
} from "../../src/choices.js";

/** @param {string} id */
const place = (id) => ({ id, name: id, lat: 0, lon: 0 });

describe("stopover choices", () => {
  it("adds cities once, up to three, keeping the shown one", () => {
    const two = addChoice(place("munich"), place("berlin"));
    expect(two.id).toBe("munich");
    expect(choicesOf(two).map((p) => p.id)).toEqual(["munich", "berlin"]);
    expect(addChoice(two, place("berlin"))).toBe(two);
    const full = [place("vienna"), place("prague")].reduce(addChoice, two);
    expect(choicesOf(full)).toHaveLength(MAX_CHOICES);
  });

  it("shows another city, and becomes a plain place again with one left", () => {
    const two = addChoice(place("munich"), place("berlin"));
    expect(showChoice(two, place("berlin"))).toMatchObject({
      id: "berlin",
      choices: two.choices,
    });
    const one = removeChoice(two, "berlin");
    expect(one).toEqual(place("munich"));
    expect(removeChoice(two, "munich").id).toBe("berlin");
  });

  it("keeps the option arriving first", () => {
    expect(
      bestOption([
        { arrivalMs: 20, name: "late" },
        { arrivalMs: 10, name: "early" },
      ])?.name,
    ).toBe("early");
    expect(bestOption([])).toBeNull();
  });
});

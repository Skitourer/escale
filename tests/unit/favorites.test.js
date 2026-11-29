import { describe, expect, it } from "vitest";
import {
  MAX_FAVORITES,
  MAX_RECENTS,
  addRecent,
  isFavorite,
  savedPlaces,
  toggleFavorite,
} from "../../src/favorites.js";

/** @param {string} id */
const place = (id) => ({ id, name: id, lat: 0, lon: 0 });

describe("toggleFavorite", () => {
  it("stars a place first, unstars it, and keeps the list short", () => {
    const starred = toggleFavorite([place("a")], place("b"));
    expect(starred.map((p) => p.id)).toEqual(["b", "a"]);
    expect(isFavorite(starred, place("b"))).toBe(true);
    expect(toggleFavorite(starred, place("b")).map((p) => p.id)).toEqual(["a"]);
    const many = Array.from({ length: 8 }, (_, i) => place(`p${i}`)).reduce(
      toggleFavorite,
      /** @type {import("../../src/types.js").Place[]} */ ([]),
    );
    expect(many).toHaveLength(MAX_FAVORITES);
  });
});

describe("addRecent", () => {
  it("puts the place first once, and keeps the last ones only", () => {
    const recents = ["a", "b", "c", "b"].map(place).reduce(addRecent, []);
    expect(recents.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(addRecent(recents, place("d"))).toHaveLength(MAX_RECENTS);
  });
});

describe("savedPlaces", () => {
  it("lists favourites, then recent places not already starred", () => {
    expect(
      savedPlaces([place("a")], [place("a"), place("b")]).map(
        ({ place: { id }, saved }) => `${saved}:${id}`,
      ),
    ).toEqual(["favorite:a", "recent:b"]);
  });
});

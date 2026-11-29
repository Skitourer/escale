import { describe, expect, it } from "vitest";
import {
  indexByNative,
  nameCountry,
  nativeKey,
  translatedName,
} from "../../src/station-names.js";
import {
  bareLabel,
  buildDictionary,
} from "../../scripts/station-names-data.js";

/** Ōji station in Tokyo. */
const oji = { lat: 35.753, lon: 139.738 };

describe("nativeKey", () => {
  it("keeps the Japanese name only, without the word for station nor brackets", () => {
    expect(nativeKey("王子駅")).toBe("王子");
    expect(nativeKey("新小岩 Shin-Koiwa")).toBe("新小岩");
    expect(nativeKey("向原(東京都)")).toBe("向原");
  });

  it("keeps 駅前, which names a bus stop in front of the station", () => {
    expect(nativeKey("王子駅前")).toBe("王子駅前");
  });
});

describe("nameCountry", () => {
  it("picks the country by script and place, keeping neighbours apart", () => {
    expect(nameCountry("王子", oji)).toBe("jp");
    expect(nameCountry("北京南", { lat: 39.86, lon: 116.38 })).toBe("cn");
    // Harbin lies west of Hokkaido: China, not Japan.
    expect(nameCountry("哈尔滨", { lat: 45.76, lon: 126.63 })).toBe("cn");
    expect(nameCountry("台北", { lat: 25.05, lon: 121.52 })).toBe("tw");
    expect(nameCountry("서울", { lat: 37.55, lon: 126.97 })).toBe("kr");
    expect(nameCountry("Ōji", oji)).toBeNull();
  });

  it("needs nothing for readers of the original", () => {
    expect(nameCountry("北京南", { lat: 39.86, lon: 116.38 }, "zh")).toBeNull();
    expect(nameCountry("王子", oji, "zh")).toBe("jp");
  });
});

describe("nativeKey for Chinese and Korean", () => {
  it("drops their words for station", () => {
    expect(nativeKey("北京南站")).toBe("北京南");
    expect(nativeKey("台北車站")).toBe("台北");
    expect(nativeKey("서울역")).toBe("서울");
  });
});

describe("translatedName", () => {
  const dictionary = {
    common: {
      native: ["王子", "大島", "大島"],
      lat: [35753, 35689, 34500],
      lon: [139738, 139835, 135000],
      latin: ["Ōji", "Ōjima", "Ōshima"],
    },
    labels: { 0: "Оджі" },
  };
  const index = indexByNative(dictionary);

  it("gives the name in the user's language, then the Latin one, with the original", () => {
    expect(translatedName("王子駅", oji, dictionary, index)).toBe(
      "Оджі (王子)",
    );
    expect(
      translatedName(
        "大島",
        { lat: 35.6895, lon: 139.8355 },
        dictionary,
        index,
      ),
    ).toBe("Ōjima (大島)");
  });

  it("keeps the original name when no station of that name is close", () => {
    expect(
      translatedName("大島", { lat: 40, lon: 140 }, dictionary, index),
    ).toBe("大島");
    expect(translatedName("飛鳥山", oji, dictionary, index)).toBe("飛鳥山");
  });
});

describe("bareLabel", () => {
  it("drops the word for station and a trailing disambiguation", () => {
    expect(bareLabel("Ōji Station (Tokyo)", "en")).toBe("Ōji");
    expect(bareLabel("Bahnhof Ōji", "de")).toBe("Ōji");
    expect(bareLabel("王子站", "zh")).toBe("王子");
    expect(bareLabel("Ōji", "fr")).toBe("Ōji");
  });
});

describe("buildDictionary", () => {
  it("keeps the Latin name in common and only names that differ by language", () => {
    const { common, byLanguage } = buildDictionary([
      {
        native: "王子駅",
        lat: 35.7531,
        lon: 139.7378,
        labels: {
          fr: "Ōji",
          en: "Ōji Station",
          uk: "Оджі",
          zh: "王子站",
        },
      },
      { native: "", lat: 0, lon: 0, labels: { fr: "Nowhere" } },
    ]);
    expect(common).toEqual({
      native: ["王子"],
      lat: [35753],
      lon: [139738],
      latin: ["Ōji"],
    });
    expect(byLanguage.uk).toEqual({ 0: "Оджі" });
    expect(byLanguage.en).toEqual({});
    expect(byLanguage.zh).toEqual({});
  });
});

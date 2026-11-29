import { describe, expect, it } from "vitest";
import { japaneseTrainName, romanizeKana } from "../../src/japanese.js";

describe("romanizeKana", () => {
  it("spells hiragana and katakana in Hepburn, capitalised", () => {
    expect(romanizeKana("のぞみ")).toBe("Nozomi");
    expect(romanizeKana("はやぶさ")).toBe("Hayabusa");
    expect(romanizeKana("サンダーバード")).toBe("Sandābādo");
  });

  it("handles small ya-yu-yo, doubled consonants and n", () => {
    expect(romanizeKana("しゃりょう")).toBe("Sharyou");
    expect(romanizeKana("はっさく")).toBe("Hassaku");
    expect(romanizeKana("まっちゃ")).toBe("Matcha");
    expect(romanizeKana("しんかんせん")).toBe("Shinkansen");
  });

  it("gives up on kanji", () => {
    expect(romanizeKana("成田エクスプレス")).toBeNull();
  });
});

describe("japaneseTrainName", () => {
  /** @param {string} serviceType */
  const translate = (serviceType) =>
    ({ limitedExpress: "Express limité", local: "Omnibus" })[serviceType] ??
    serviceType;

  it("translates the category, spells the name and keeps the original and number", () => {
    expect(japaneseTrainName("のぞみ243号", translate)).toBe(
      "Nozomi (のぞみ) 243",
    );
    expect(japaneseTrainName("特急あずさ5号", translate)).toBe(
      "Express limité Azusa (特急あずさ) 5",
    );
    expect(japaneseTrainName("普通", translate)).toBe("Omnibus (普通)");
  });

  it("leaves names it cannot improve unchanged", () => {
    expect(japaneseTrainName("成田エクスプレス", translate)).toBe(
      "成田エクスプレス",
    );
    expect(japaneseTrainName("TGV INOUI 12188", translate)).toBe(
      "TGV INOUI 12188",
    );
  });
});

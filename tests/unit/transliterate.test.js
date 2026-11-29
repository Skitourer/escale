import { describe, expect, it } from "vitest";
import {
  latinName,
  tableFor,
  transliteratedName,
} from "../../src/transliterate.js";

const kyiv = { lat: 50.45, lon: 30.52 };
const sofia = { lat: 42.7, lon: 23.32 };
const belgrade = { lat: 44.81, lon: 20.46 };
const skopje = { lat: 42, lon: 21.43 };
const moscow = { lat: 55.75, lon: 37.62 };
const athens = { lat: 37.98, lon: 23.72 };

/** @param {string} name @param {{ lat: number, lon: number }} point */
const spelled = (name, point) => transliteratedName(name, point, "fr");

describe("transliteratedName", () => {
  it("follows Ukraine's national system", () => {
    expect(spelled("Київ-Пасажирський", kyiv)).toBe(
      "Kyiv-Pasazhyrskyi (Київ-Пасажирський)",
    );
    expect(spelled("Запоріжжя", kyiv)).toBe("Zaporizhzhia (Запоріжжя)");
    expect(spelled("Одеса-Головна", kyiv)).toBe(
      "Odesa-Holovna (Одеса-Головна)",
    );
    expect(spelled("Згурівка", kyiv)).toBe("Zghurivka (Згурівка)");
    expect(spelled("Йосипівка", kyiv)).toBe("Yosypivka (Йосипівка)");
  });

  it("follows the Bulgarian, Serbian, Macedonian and ICAO systems by place and letters", () => {
    expect(spelled("София", sofia)).toBe("Sofia (София)");
    expect(spelled("Щастливец", sofia)).toBe("Shtastlivets (Щастливец)");
    expect(spelled("Београд Центар", belgrade)).toBe(
      "Beograd Centar (Београд Центар)",
    );
    expect(spelled("Скопје", skopje)).toBe("Skopje (Скопје)");
    expect(spelled("Москва Ярославская", moscow)).toBe(
      "Moskva Iaroslavskaia (Москва Ярославская)",
    );
  });

  it("follows ELOT 743 for Greek, accents dropped and capitals kept", () => {
    expect(spelled("Θεσσαλονίκη", athens)).toBe("Thessaloniki (Θεσσαλονίκη)");
    expect(spelled("Πειραιάς", athens)).toBe("Peiraias (Πειραιάς)");
    expect(spelled("ΛΑΡΙΣΑ", athens)).toBe("LARISA (ΛΑΡΙΣΑ)");
  });

  it("spells Georgian and Armenian, capitalised", () => {
    expect(spelled("თბილისი", { lat: 41.7, lon: 44.8 })).toBe(
      "Tbilisi (თბილისი)",
    );
    expect(spelled("Երևան", { lat: 40.18, lon: 44.51 })).toBe(
      "Yerevan (Երևան)",
    );
  });

  it("leaves Latin names, and scripts the user reads, unchanged", () => {
    expect(spelled("Paris Nord", kyiv)).toBe("Paris Nord");
    expect(transliteratedName("Київ", kyiv, "uk")).toBe("Київ");
    expect(transliteratedName("Αθήνα", athens, "el")).toBe("Αθήνα");
    expect(transliteratedName("Αθήνα", athens, "uk")).toBe("Athina (Αθήνα)");
  });
});

describe("tableFor", () => {
  it("tells Cyrillic languages apart by their own letters first", () => {
    expect(tableFor("Їжакевичі", moscow)).toBe("uk");
    expect(tableFor("Ђевђелија", belgrade)).toBe("sr");
    expect(tableFor("Ѓорче Петров", belgrade)).toBe("mk");
    expect(tableFor("Paris", kyiv)).toBeNull();
  });
});

describe("latinName", () => {
  it("gives the Latin spelling alone, for city and area names", () => {
    expect(latinName("Київ", kyiv, "fr")).toBe("Kyiv");
    expect(latinName("Paris", kyiv, "fr")).toBe("Paris");
  });
});

import { describe, expect, it } from "vitest";
import {
  createTranslator,
  pickLanguage,
  textDirection,
} from "../../src/i18n.js";

const english = {
  greeting: "Hello {{name}}",
  stops_one: "{{count}} stop",
  stops_other: "{{count}} stops",
  bold: "<b>{{value}}</b> done",
  nested: { only: "English only" },
};
const polish = {
  greeting: "Cześć {{name}}",
  stops_one: "{{count}} przystanek",
  stops_few: "{{count}} przystanki",
  stops_many: "{{count}} przystanków",
  stops_other: "{{count}} przystanku",
};

describe("pickLanguage", () => {
  it("matches the base language of browser preferences", () => {
    expect(pickLanguage(["pt-BR", "en"])).toBe("pt");
    expect(pickLanguage(["zh-Hans-CN"])).toBe("zh");
    expect(pickLanguage(["ja", "uk-UA"])).toBe("uk");
  });

  it("falls back to English", () => {
    expect(pickLanguage(["ja", "ko"])).toBe("en");
    expect(pickLanguage([])).toBe("en");
  });

  it("does not offer Russian", () => {
    expect(pickLanguage(["ru-RU"])).toBe("en");
  });
});

describe("textDirection", () => {
  it("is right-to-left for Arabic only", () => {
    expect(textDirection("ar")).toBe("rtl");
    expect(textDirection("fr")).toBe("ltr");
    expect(textDirection("unknown")).toBe("ltr");
  });
});

describe("createTranslator", () => {
  it("interpolates values", () => {
    expect(
      createTranslator("pl", polish, english).t("greeting", { name: "Ala" }),
    ).toBe("Cześć Ala");
  });

  it("chooses the plural form of the language", () => {
    const i18n = createTranslator("pl", polish, english);
    expect(i18n.t("stops", { count: 1 })).toBe("1 przystanek");
    expect(i18n.t("stops", { count: 3 })).toBe("3 przystanki");
    expect(i18n.t("stops", { count: 5 })).toBe("5 przystanków");
  });

  it("falls back to English, then to the key", () => {
    const i18n = createTranslator("pl", polish, english);
    expect(i18n.t("nested.only")).toBe("English only");
    expect(i18n.t("missing.key")).toBe("missing.key");
  });

  it("escapes and isolates values in HTML, keeping the message markup", () => {
    const i18n = createTranslator("en", english, english);
    expect(i18n.html("bold", { value: "<script>" })).toBe(
      "<b><bdi>&lt;script&gt;</bdi></b> done",
    );
  });

  it("isolates values in right-to-left plain text", () => {
    const i18n = createTranslator(
      "ar",
      { greeting: "مرحبا {{name}}" },
      english,
    );
    expect(i18n.t("greeting", { name: "Ala" })).toBe("مرحبا ⁨Ala⁩");
    expect(i18n.direction).toBe("rtl");
  });

  it("leaves unknown placeholders untouched", () => {
    expect(createTranslator("en", english, english).t("greeting")).toBe(
      "Hello {{name}}",
    );
  });
});

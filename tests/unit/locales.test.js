/** Every translation must match the English source: same keys, plural forms, placeholders and markup. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "../../src/i18n.js";

/** @typedef {import("../../src/i18n.js").Messages} Messages */

/** @param {string} code */
function load(code) {
  return /** @type {Messages} */ (
    JSON.parse(
      readFileSync(
        new URL(`../../locales/${code}.json`, import.meta.url),
        "utf8",
      ),
    )
  );
}

/**
 * @param {Messages} messages
 * @param {string} [prefix]
 * @returns {Map<string, string>}
 */
function flatten(messages, prefix = "") {
  const entries = new Map();
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix + key;
    if (typeof value === "string") entries.set(path, value);
    else
      for (const [nested, text] of flatten(value, path + "."))
        entries.set(nested, text);
  }
  return entries;
}

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

/**
 * @param {string} text
 * @param {RegExp} pattern
 */
const matches = (text, pattern) =>
  [...text.matchAll(pattern)].map((match) => match[0]).sort();
const placeholders = (/** @type {string} */ text) =>
  matches(text, /\{\{\w+\}\}/g);
const tags = (/** @type {string} */ text) => matches(text, /<\/?[a-z]+/g);

const english = flatten(load("en"));
const pluralBases = new Set(
  [...english.keys()]
    .filter((key) => PLURAL_SUFFIX.test(key))
    .map((key) => key.replace(PLURAL_SUFFIX, "")),
);
const singularKeys = [...english.keys()].filter(
  (key) => !PLURAL_SUFFIX.test(key),
);

describe.each(LANGUAGES.map((language) => language.code))(
  "locale %s",
  (code) => {
    const messages = flatten(load(code));
    const categories = new Intl.PluralRules(code).resolvedOptions()
      .pluralCategories;

    it("has every key of the English source and no other", () => {
      const expected = [
        ...singularKeys,
        ...[...pluralBases].flatMap((base) =>
          categories.map((category) => `${base}_${category}`),
        ),
      ];
      expect([...messages.keys()].sort()).toEqual(expected.sort());
    });

    it("keeps the placeholders and markup of the English source", () => {
      for (const key of singularKeys) {
        const source = /** @type {string} */ (english.get(key));
        const translation = /** @type {string} */ (messages.get(key));
        expect(placeholders(translation), key).toEqual(placeholders(source));
        expect(tags(translation), key).toEqual(tags(source));
      }
    });

    it("uses only known placeholders in plural forms", () => {
      for (const base of pluralBases) {
        const allowed = new Set(
          placeholders(/** @type {string} */ (english.get(`${base}_other`))),
        );
        for (const category of categories) {
          const translation = /** @type {string} */ (
            messages.get(`${base}_${category}`)
          );
          for (const placeholder of placeholders(translation))
            expect(allowed, `${base}_${category}`).toContain(placeholder);
        }
      }
    });
  },
);

it("offers the main EU languages plus Arabic, Chinese and Ukrainian, but not Russian", () => {
  const codes = LANGUAGES.map((language) => language.code);
  expect(codes).toEqual(
    expect.arrayContaining([
      "en",
      "fr",
      "de",
      "es",
      "it",
      "pl",
      "nl",
      "pt",
      "ro",
      "cs",
      "sv",
      "el",
      "ar",
      "zh",
      "uk",
    ]),
  );
  expect(codes).not.toContain("ru");
});

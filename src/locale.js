/** Loads translations and applies them to the static page. */

import { DEFAULT_LANGUAGE, createTranslator, pickLanguage } from "./i18n.js";

const LANGUAGE_ITEM = "escale.language";

/** @param {string} language */
async function fetchMessages(language) {
  const response = await fetch(
    new URL(`../locales/${language}.json`, import.meta.url),
  );
  if (!response.ok) throw new Error(`Missing translations for ${language}`);
  return /** @type {import("./i18n.js").Messages} */ (await response.json());
}

/** Language chosen by the user, or the best match with the browser preferences. */
export function preferredLanguage() {
  let saved = null;
  try {
    saved = localStorage.getItem(LANGUAGE_ITEM);
  } catch {
    // Storage unavailable (private browsing): fall back to the browser languages.
  }
  return pickLanguage([...(saved ? [saved] : []), ...navigator.languages]);
}

/** @param {string} language */
export function saveLanguage(language) {
  try {
    localStorage.setItem(LANGUAGE_ITEM, language);
  } catch {
    // Not saved: the language is still applied for this visit.
  }
}

/** @param {string} language */
export async function loadTranslator(language) {
  const fallback = await fetchMessages(DEFAULT_LANGUAGE);
  const messages =
    language === DEFAULT_LANGUAGE ? fallback : await fetchMessages(language);
  return createTranslator(language, messages, fallback);
}

/**
 * Translates elements marked with data-i18n (text), data-i18n-html (trusted markup) and
 * data-i18n-<attribute> (attribute value).
 * @param {import("./i18n.js").Translator} i18n
 */
export function translatePage(i18n) {
  document.documentElement.lang = i18n.language;
  document.documentElement.dir = i18n.direction;
  for (const element of document.querySelectorAll("*")) {
    for (const attribute of element.getAttributeNames()) {
      if (!attribute.startsWith("data-i18n")) continue;
      const key = /** @type {string} */ (element.getAttribute(attribute));
      if (attribute === "data-i18n") element.textContent = i18n.t(key);
      else if (attribute === "data-i18n-html")
        element.innerHTML = i18n.html(key);
      else
        element.setAttribute(attribute.slice("data-i18n-".length), i18n.t(key));
    }
  }
}

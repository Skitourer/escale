/**
 * Translation of user-facing texts. Messages use the i18next JSON v4 format (nested keys,
 * `{{name}}` placeholders, plural suffixes such as `_one` and `_other`), which translation
 * platforms such as Weblate read directly. Every function here is pure.
 */

/** @typedef {{ [key: string]: string | Messages }} Messages */
/** @typedef {Record<string, string | number>} Params */

/** Supported languages, with their name in their own language. */
export const LANGUAGES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "fr", name: "Français", dir: "ltr" },
  { code: "de", name: "Deutsch", dir: "ltr" },
  { code: "es", name: "Español", dir: "ltr" },
  { code: "it", name: "Italiano", dir: "ltr" },
  { code: "pl", name: "Polski", dir: "ltr" },
  { code: "nl", name: "Nederlands", dir: "ltr" },
  { code: "pt", name: "Português", dir: "ltr" },
  { code: "ro", name: "Română", dir: "ltr" },
  { code: "cs", name: "Čeština", dir: "ltr" },
  { code: "sv", name: "Svenska", dir: "ltr" },
  { code: "el", name: "Ελληνικά", dir: "ltr" },
  { code: "uk", name: "Українська", dir: "ltr" },
  { code: "ar", name: "العربية", dir: "rtl" },
  { code: "zh", name: "中文", dir: "ltr" },
];

export const DEFAULT_LANGUAGE = "en";

/**
 * First supported language among the user's preferences ("pt-BR" matches "pt").
 * @param {readonly string[]} preferences
 */
export function pickLanguage(preferences) {
  const supported = LANGUAGES.map((language) => language.code);
  for (const preference of preferences) {
    const base = preference.toLowerCase().split("-")[0];
    if (supported.includes(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}

/** @param {string} language */
export function textDirection(language) {
  return (
    LANGUAGES.find((candidate) => candidate.code === language)?.dir ?? "ltr"
  );
}

/**
 * @param {Messages} messages
 * @param {string} key Dotted path, e.g. "route.origin".
 * @returns {string | undefined}
 */
function lookup(messages, key) {
  /** @type {string | Messages | undefined} */
  let node = messages;
  for (const part of key.split(".")) {
    if (node === undefined || typeof node === "string") return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

/**
 * @param {string} value
 */
function escapeHtml(value) {
  /** @type {Record<string, string>} */
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

/**
 * @param {string} language
 * @param {Messages} messages
 * @param {Messages} fallbackMessages English messages, used for missing keys.
 */
export function createTranslator(language, messages, fallbackMessages) {
  const plurals = new Intl.PluralRules(language);
  const direction = textDirection(language);

  /**
   * @param {string} key
   * @param {Params} params
   */
  function message(key, params) {
    const sources = [messages, fallbackMessages];
    if (typeof params.count === "number") {
      const pluralKey = `${key}_${plurals.select(params.count)}`;
      for (const source of sources) {
        const found =
          lookup(source, pluralKey) ?? lookup(source, `${key}_other`);
        if (found !== undefined) return found;
      }
    }
    for (const source of sources) {
      const found = lookup(source, key);
      if (found !== undefined) return found;
    }
    return key;
  }

  /**
   * @param {string} template
   * @param {(value: string) => string} render
   * @param {Params} params
   */
  function interpolate(template, render, params) {
    return template.replace(/\{\{(\w+)\}\}/g, (placeholder, name) =>
      name in params ? render(String(params[name])) : placeholder,
    );
  }

  return {
    language,
    direction,
    /**
     * Plain text. In right-to-left languages, values are isolated so that Latin station
     * names and times do not reorder the sentence around them.
     * @param {string} key
     * @param {Params} [params]
     */
    t(key, params = {}) {
      const isolate =
        direction === "rtl"
          ? (/** @type {string} */ value) => `⁨${value}⁩`
          : String;
      return interpolate(message(key, params), isolate, params);
    },
    /**
     * HTML: the message may contain markup (trusted, from the repository); values are
     * escaped and isolated with <bdi>.
     * @param {string} key
     * @param {Params} [params]
     */
    html(key, params = {}) {
      return interpolate(
        message(key, params),
        (value) => `<bdi>${escapeHtml(value)}</bdi>`,
        params,
      );
    },
  };
}

/** @typedef {ReturnType<typeof createTranslator>} Translator */

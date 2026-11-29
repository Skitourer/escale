/**
 * Japanese train names for travellers who do not read Japanese: kana spelled in Latin
 * letters (Hepburn) and service categories translated ("特急あずさ5号" → "Limited
 * Express Azusa (特急あずさ) 5"). Pure module, no data: named trains are written in kana.
 */

/** Hepburn spelling of each hiragana; katakana are mapped onto hiragana first. */
const KANA = Object.fromEntries(
  [
    "あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso",
    "たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho",
    "まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa ゐi ゑe をo",
    "がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo",
    "ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔvu",
    "ぁa ぃi ぅu ぇe ぉo",
  ]
    .join(" ")
    .split(" ")
    .map((pair) => [pair[0], pair.slice(1)]),
);

/** Small ya, yu, yo after an i-kana: "きょ" is "kyo", "しゃ" is "sha". */
const SMALL_Y = { ゃ: "a", ゅ: "u", ょ: "o" };

/** Long vowel mark (katakana "ー"): a macron on the previous vowel. */
const MACRON = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };

const KATAKANA_TO_HIRAGANA = 0x60;

/** @param {string} character */
const toHiragana = (character) => {
  const code = character.charCodeAt(0);
  return code >= 0x30a1 && code <= 0x30f6
    ? String.fromCharCode(code - KATAKANA_TO_HIRAGANA)
    : character;
};

/** Hiragana, katakana and the long vowel mark only. */
const ALL_KANA = /^[\u3041-\u3096\u30a1-\u30fa\u30fc]+$/;

/**
 * Kana in Latin letters, capitalised ("のぞみ" → "Nozomi", "サンダーバード" →
 * "Sandābādo"), or null when the text holds anything else (kanji stay as they are).
 * @param {string} text
 */
export function romanizeKana(text) {
  if (!ALL_KANA.test(text)) return null;
  const kana = [...text].map(toHiragana);
  let latin = "";
  let doubleNext = false;
  for (const character of kana) {
    if (character === "っ") {
      doubleNext = true;
      continue;
    }
    if (character === "ん") {
      latin += "n";
      continue;
    }
    if (character === "ー") {
      const vowel = /** @type {keyof typeof MACRON} */ (latin.at(-1) ?? "");
      latin = MACRON[vowel] ? latin.slice(0, -1) + MACRON[vowel] : latin;
      continue;
    }
    const smallY = SMALL_Y[/** @type {keyof typeof SMALL_Y} */ (character)];
    if (smallY) {
      // "ki" + "ゃ" → "kya"; "shi"/"chi"/"ji" + "ゃ" → "sha"/"cha"/"ja".
      latin = /(sh|ch|j)i$/.test(latin)
        ? latin.slice(0, -1) + smallY
        : latin.slice(0, -1) + "y" + smallY;
      continue;
    }
    let syllable = KANA[character] ?? "";
    if (doubleNext) {
      // "っち" is "tchi" in Hepburn, other doubled consonants simply repeat.
      syllable = (syllable.startsWith("ch") ? "t" : syllable[0]) + syllable;
      doubleNext = false;
    }
    latin += syllable;
  }
  return latin.charAt(0).toUpperCase() + latin.slice(1);
}

/**
 * Service categories at the start of a train name, longest first, with the translation
 * key of each (the meanings follow JR's own English names).
 * @type {[string, string][]}
 */
const SERVICE_TYPES = [
  ["各駅停車", "local"],
  ["快速急行", "rapidExpress"],
  ["区間快速", "sectionRapid"],
  ["特別快速", "specialRapid"],
  ["新快速", "specialRapid"],
  ["各停", "local"],
  ["普通", "local"],
  ["快速", "rapid"],
  ["準急", "semiExpress"],
  ["急行", "express"],
  ["特急", "limitedExpress"],
];

/**
 * A Japanese train name made readable: category translated, kana in Latin letters, the
 * original kept for station boards, the number at the end ("のぞみ243号" → "Nozomi
 * (のぞみ) 243"). Names it cannot improve come back unchanged.
 * @param {string} name
 * @param {(serviceType: string) => string} translateType Translation of a category key.
 */
export function japaneseTrainName(name, translateType) {
  const match = /^(.*?)\s*(\d+)\s*号?$/.exec(name.trim());
  const base = (match ? match[1] : name).trim();
  const number = match ? match[2] : "";
  const service = SERVICE_TYPES.find(([word]) => base.startsWith(word));
  const rest = service ? base.slice(service[0].length).trim() : base;
  const romanized = rest ? romanizeKana(rest) : "";
  if (!service && !romanized) return name;
  const readable = [
    service ? translateType(service[1]) : "",
    romanized ?? rest,
  ].filter(Boolean);
  return [...readable, `(${base})`, number].filter(Boolean).join(" ");
}

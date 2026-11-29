/**
 * Station and train names in Cyrillic, Greek, Georgian, Armenian or Korean spelled in Latin
 * letters, with each country's official system, so that travellers who do not read the
 * script can follow their journey. Pure module, no data. Names are spelled, not
 * translated: "Київ-Пасажирський" → "Kyiv-Pasazhyrskyi (Київ-Пасажирський)".
 */

import { hasHangul, romanizeHangul } from "./korean.js";

/**
 * @typedef {object} Table
 * @property {Record<string, string>} letters Lower-case letter → Latin.
 * @property {Record<string, string>} [initial] Spelling at the start of a word.
 * @property {[string, string][]} [groups] Letter groups spelled as a whole, first.
 * @property {[string, string][]} [final] Letter groups spelled apart at a word's end.
 * @property {boolean} [unicase] Script without capitals: words are capitalised.
 */

/** @param {string} pairs "аa бb вv…": each pair is one letter then its spelling. */
const letters = (pairs) =>
  Object.fromEntries(
    pairs.split(" ").map((pair) => {
      const [letter, ...spelling] = [...pair];
      return [letter, spelling.join("")];
    }),
  );

const COMMON_CYRILLIC =
  "аa бb вv дd еe жzh зz кk лl мm нn оo пp рr сs тt уu фf цts чch шsh";

/** @type {Record<string, Table>} */
export const TABLES = {
  // Ukraine: national system (Cabinet resolution 55, 2010).
  uk: {
    letters: letters(
      `${COMMON_CYRILLIC} гh ґg єie иy іi їi йi хkh щshch юiu яia ь ’ '`,
    ),
    initial: letters("єye їyi йy юyu яya"),
    groups: [["зг", "zgh"]],
  },
  // Bulgaria: Streamlined System (Transliteration Act, 2009).
  bg: {
    letters: letters(`${COMMON_CYRILLIC} гg иi йy хh щsht ъa ьy юyu яya`),
    final: [["ия", "ia"]],
  },
  // Serbia, Montenegro, Bosnia: the official Latin alphabet.
  sr: {
    letters: letters(
      "аa бb вv гg дd ђđ еe жž зz иi јj кk лl љlj мm нn њnj оo пp рr сs тt ћć уu фf хh цc чč џdž шš",
    ),
  },
  // North Macedonia: official romanisation.
  mk: {
    letters: letters(
      "аa бb вv гg дd ѓgj еe жzh зz ѕdz иi јj кk лl љlj мm нn њnj оo пp рr сs тt ќkj уu фf хh цc чch џdj шsh",
    ),
  },
  // Russia and others: ICAO (passports, 2013).
  ru: {
    letters: letters(
      `${COMMON_CYRILLIC} гg ёe иi йi хkh щshch ъie ыy ь эe юiu яia`,
    ),
  },
  // Greece, Cyprus: ELOT 743.
  el: {
    letters: letters(
      "αa βv γg δd εe ζz ηi θth ιi κk λl μm νn ξx οo πp ρr σs ςs τt υy φf χch ψps ωo",
    ),
    groups: [
      ["ου", "ou"],
      ["αυ", "av"],
      ["ευ", "ev"],
      ["ηυ", "iv"],
      ["γγ", "ng"],
    ],
  },
  // Georgia: national system (2002).
  ka: {
    letters: letters(
      "აa ბb გg დd ეe ვv ზz თt იi კk' ლl მm ნn ოo პp' ჟzh რr სs ტt' უu ფp ქk ღgh ყq' შsh ჩch ცts ძdz წts' ჭch' ხkh ჯj ჰh",
    ),
    unicase: true,
  },
  // Armenia: BGN/PCGN (1981).
  hy: {
    letters: letters(
      "աa բb գg դd եe զz էe ըy թt' ժzh իi լl խkh ծts կk հh ձdz ղgh ճch մm յy նn շsh ոo չch' պp ջj ռr սs վv տt րr ցts' ւw փp' քk' օo ֆf",
    ),
    initial: letters("եye ոvo"),
    groups: [
      ["ու", "u"],
      ["և", "ev"],
    ],
  },
};

const SCRIPTS = {
  cyrillic: /[\u0400-\u04ff]/,
  greek: /[\u0370-\u03ff\u1f00-\u1fff]/,
  georgian: /[\u10a0-\u10ff]/,
  armenian: /[\u0530-\u058f]/,
};

/**
 * Rough bounds of the countries writing Cyrillic, smallest first where they overlap.
 * @type {[string, { south: number, west: number, north: number, east: number }][]}
 */
const CYRILLIC_COUNTRIES = [
  ["mk", { south: 40.8, west: 20.4, north: 42.4, east: 23.1 }],
  ["bg", { south: 41.2, west: 22.3, north: 44.3, east: 28.7 }],
  ["sr", { south: 42.2, west: 15.7, north: 46.2, east: 23.1 }],
  ["uk", { south: 44.3, west: 22.1, north: 52.4, east: 40.3 }],
];

/**
 * Which table spells a name: by script, and for Cyrillic by the letters only one
 * language uses, then by where the stop is.
 * @param {string} name
 * @param {{ lat: number, lon: number }} point
 * @returns {string | null} Key of TABLES.
 */
export function tableFor(name, { lat, lon }) {
  if (SCRIPTS.greek.test(name)) return "el";
  if (SCRIPTS.georgian.test(name)) return "ka";
  if (SCRIPTS.armenian.test(name)) return "hy";
  if (!SCRIPTS.cyrillic.test(name)) return null;
  const lower = name.toLowerCase();
  if (/[ґєії]/.test(lower)) return "uk";
  if (/[ѓќѕ]/.test(lower)) return "mk";
  if (/[ђћ]/.test(lower)) return "sr";
  const country = CYRILLIC_COUNTRIES.find(
    ([, box]) =>
      lat >= box.south &&
      lat <= box.north &&
      lon >= box.west &&
      lon <= box.east,
  )?.[0];
  if (/[јљњџ]/.test(lower)) return country === "mk" ? "mk" : "sr";
  return country ?? "ru";
}

/**
 * One word in Latin letters, keeping its capitals ("КИЇВ" → "KYIV", "Київ" → "Kyiv").
 * @param {string} word
 * @param {Table} table
 */
function spellWord(word, table) {
  // Greek accents are dropped ("ά" is "α" here); Cyrillic "й" and "ї" are letters of
  // their own and must stay whole.
  let lower = (
    table === TABLES.el
      ? word.normalize("NFD").replace(/\p{M}/gu, "")
      : word.normalize("NFC")
  ).toLowerCase();
  let latin = "";
  let start = true;
  while (lower) {
    const ending = table.final?.find(([letters]) => lower === letters);
    const group =
      ending ??
      (table.groups ?? []).find(([letters]) => lower.startsWith(letters));
    if (group) {
      latin += group[1];
      lower = lower.slice(group[0].length);
    } else {
      const letter = lower[0];
      latin +=
        (start ? table.initial?.[letter] : undefined) ??
        table.letters[letter] ??
        letter;
      lower = lower.slice(1);
    }
    start = false;
  }
  const isUpper = word === word.toUpperCase() && word !== word.toLowerCase();
  if (isUpper && [...word].length > 1) return latin.toUpperCase();
  const startsUpper = table.unicase || word[0] !== word[0].toLowerCase();
  return startsUpper ? latin.charAt(0).toUpperCase() + latin.slice(1) : latin;
}

/**
 * A name in Latin letters only ("Kyiv"), or the name unchanged when its script needs no
 * spelling or the user reads it.
 * @param {string} name
 * @param {{ lat: number, lon: number }} point
 * @param {string} language App language: Ukrainian readers keep Cyrillic, Greek readers
 *   keep Greek.
 */
export function latinName(name, point, language) {
  // Korean signs use the Revised Romanization; no app language reads Hangul.
  if (hasHangul(name)) return romanizeHangul(name);
  const tableKey = tableFor(name, point);
  if (!tableKey) return name;
  if (language === "uk" && SCRIPTS.cyrillic.test(name)) return name;
  if (language === "el" && tableKey === "el") return name;
  const table = TABLES[tableKey];
  // Words are runs of letters; spaces, hyphens, digits and brackets stay as they are.
  return name.replace(/[\p{L}\p{M}'’]+/gu, (word) => spellWord(word, table));
}

/**
 * A name in Latin letters followed by the original ("Kyiv (Київ)"), to read station
 * boards on site; the name unchanged when it needs no spelling.
 * @param {string} name
 * @param {{ lat: number, lon: number }} point
 * @param {string} language
 */
export function transliteratedName(name, point, language) {
  const latin = latinName(name, point, language);
  return latin === name ? name : `${latin} (${name})`;
}

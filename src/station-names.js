/**
 * Station names in the app's language for countries that name stations in another
 * script (Japan, Korea, Taiwan, China), from a dictionary built out of Wikidata
 * (`npm run station-names`). Pure module.
 */

/**
 * @typedef {{ south: number, west: number, north: number, east: number }} Box
 * @typedef {object} NameCountry
 * @property {string} code Dictionary file name (data/names/<code>.json).
 * @property {RegExp} script Characters that call for the dictionary.
 * @property {Box[]} boxes Where the country is; boxes avoid its neighbours (north-east
 *   China lies west of Hokkaido, Kinmen next to Xiamen is left out).
 * @property {string[]} readers App languages whose readers keep the original names.
 */

/** Han ideographs (Chinese, and the kanji of Japanese). */
const HAN = "\\u3400-\\u9fff";

/** @type {NameCountry[]} */
export const NAME_COUNTRIES = [
  {
    code: "jp",
    // Kana and kanji.
    script: new RegExp(`[\\u3040-\\u30ff${HAN}]`),
    boxes: [
      { south: 30, west: 129.5, north: 41.5, east: 146 },
      { south: 41.5, west: 139, north: 46, east: 146 },
      { south: 24, west: 122.9, north: 30, east: 131.5 },
    ],
    readers: [],
  },
  {
    code: "kr",
    // Hangul syllables and letters.
    script: /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/,
    boxes: [{ south: 33, west: 124.5, north: 38.7, east: 131 }],
    readers: [],
  },
  {
    code: "tw",
    script: new RegExp(`[${HAN}]`),
    boxes: [{ south: 21.8, west: 119.9, north: 25.4, east: 122.1 }],
    readers: ["zh"],
  },
  {
    code: "cn",
    script: new RegExp(`[${HAN}]`),
    boxes: [{ south: 18, west: 73, north: 54, east: 135.1 }],
    readers: ["zh"],
  },
];

/** A station of the dictionary and a stop with the same name must be this close. */
const SAME_PLACE_METRES = 800;

/**
 * Comparable form of a native name: the part before any Latin transcription, without
 * brackets nor the word for station ("新小岩 Shin-Koiwa" → "新小岩", "王子駅" → "王子",
 * "北京南站" → "北京南", "서울역" → "서울", "向原(東京都)" → "向原"). "駅前" (in front of
 * the station: a bus stop) is kept.
 * @param {string} name
 */
export function nativeKey(name) {
  return (
    name
      .replace(/[A-Za-z].*$/, "")
      .replace(/[(（][^)）]*[)）]/g, "")
      .replace(/\s+/g, "")
      // The word for station: Japanese, Chinese (both scripts) and Korean.
      .replace(/(?:駅|火?车站|車站|站|역)$/, "")
  );
}

/**
 * The country whose dictionary a name needs, if any: the first one, in the order above,
 * whose script the name uses and whose boxes hold the stop.
 * @param {string} name
 * @param {{ lat: number, lon: number }} point
 * @param {string} [language] App language: readers of the original need nothing.
 */
export function nameCountry(name, { lat, lon }, language = "") {
  const country = NAME_COUNTRIES.find(
    ({ script, boxes }) =>
      script.test(name) &&
      boxes.some(
        (box) =>
          lat >= box.south &&
          lat <= box.north &&
          lon >= box.west &&
          lon <= box.east,
      ),
  );
  return country && !country.readers.includes(language) ? country.code : null;
}

/**
 * @typedef {object} NameDictionary
 * @property {{ native: string[], lat: number[], lon: number[], latin: string[] }} common
 *   Positions in thousandths of a degree.
 * @property {Record<string, string>} labels Names in the user's language, by index, when
 *   they differ from the Latin one.
 */

/**
 * Index of the dictionary by native name, built once per dictionary.
 * @param {NameDictionary} dictionary
 */
export function indexByNative(dictionary) {
  /** @type {Map<string, number[]>} */
  const index = new Map();
  dictionary.common.native.forEach((native, position) => {
    const list = index.get(native) ?? [];
    list.push(position);
    index.set(native, list);
  });
  return index;
}

/**
 * The name to show for a stop: "Ōji (王子)" when the dictionary knows a station of that
 * name nearby, the original name otherwise.
 * @param {string} name Name from Transitous.
 * @param {{ lat: number, lon: number }} point
 * @param {NameDictionary} dictionary
 * @param {Map<string, number[]>} index From indexByNative.
 */
export function translatedName(name, point, dictionary, index) {
  const key = nativeKey(name);
  const { common, labels } = dictionary;
  let best = -1;
  let bestDistance = SAME_PLACE_METRES;
  for (const position of index.get(key) ?? []) {
    const distance = metresBetween(point, {
      lat: common.lat[position] / 1000,
      lon: common.lon[position] / 1000,
    });
    if (distance < bestDistance) {
      best = position;
      bestDistance = distance;
    }
  }
  if (best < 0) return name;
  const label = labels[String(best)] ?? common.latin[best];
  return `${label} (${key})`;
}

/**
 * Distance in metres, flat-Earth approximation: exact enough within a city.
 * @param {{ lat: number, lon: number }} a
 * @param {{ lat: number, lon: number }} b
 */
function metresBetween(a, b) {
  const radians = Math.PI / 180;
  const x =
    (b.lon - a.lon) * radians * Math.cos(((a.lat + b.lat) / 2) * radians);
  const y = (b.lat - a.lat) * radians;
  return 6371008 * Math.hypot(x, y);
}

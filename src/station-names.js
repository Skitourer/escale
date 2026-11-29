/**
 * Station names in the app's language for countries that name stations in another
 * script (Japanese first), from a dictionary built out of Wikidata
 * (`npm run station-names`). Pure module.
 */

/** Countries with a dictionary, and the script that calls for it. */
export const NAME_COUNTRIES = [
  {
    code: "jp",
    // Kana and the CJK ideographs used in Japanese names.
    script: /[぀-ヿ㐀-鿿]/,
    // Rough bounds, so that a name in Chinese characters in China does not load it.
    bounds: { south: 24, west: 122, north: 46, east: 154 },
  },
];

/** A station of the dictionary and a stop with the same name must be this close. */
const SAME_PLACE_METRES = 800;

/**
 * Comparable form of a native name: the part before any Latin transcription, without
 * brackets nor the word for station ("新小岩 Shin-Koiwa" → "新小岩", "王子駅" → "王子",
 * "向原(東京都)" → "向原"). "駅前" (in front of the station: a bus stop) is kept.
 * @param {string} name
 */
export function nativeKey(name) {
  return name
    .replace(/[A-Za-z].*$/, "")
    .replace(/[(（][^)）]*[)）]/g, "")
    .replace(/\s+/g, "")
    .replace(/駅$/, "");
}

/**
 * The country whose dictionary a name needs, if any.
 * @param {string} name
 * @param {{ lat: number, lon: number }} point
 */
export function nameCountry(name, { lat, lon }) {
  return (
    NAME_COUNTRIES.find(
      ({ script, bounds }) =>
        script.test(name) &&
        lat >= bounds.south &&
        lat <= bounds.north &&
        lon >= bounds.west &&
        lon <= bounds.east,
    )?.code ?? null
  );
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

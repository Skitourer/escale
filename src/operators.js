/**
 * Rail operators named in their own script by their feeds, with the Latin name they use
 * themselves (proper names, the same in every language). Pure module.
 */
import { latinName } from "./transliterate.js";

/** Native name → official Latin name, as on each operator's English website. */
const OPERATORS = new Map([
  ["中国国家铁路集团有限公司", "China Railway"],
  ["中国铁路", "China Railway"],
  ["코레일", "Korail"],
  ["한국철도공사", "Korail"],
  ["에스알", "SR"],
  ["國營臺灣鐵路股份有限公司", "Taiwan Railway"],
  ["臺灣鐵路管理局", "Taiwan Railway"],
  ["台灣高速鐵路股份有限公司", "Taiwan High Speed Rail"],
  ["東日本旅客鉄道", "JR East"],
  ["東海旅客鉄道", "JR Central"],
  ["西日本旅客鉄道", "JR West"],
  ["北海道旅客鉄道", "JR Hokkaido"],
  ["四国旅客鉄道", "JR Shikoku"],
  ["九州旅客鉄道", "JR Kyushu"],
  ["東京地下鉄", "Tokyo Metro"],
]);

/** Han ideographs, which Chinese readers read as they are. */
const HAN = /[\u3400-\u9fff]/;

/**
 * The operator's name for the user: its official Latin name when known, else spelled
 * in Latin letters when its script allows (Hangul, Cyrillic…), else unchanged.
 * @param {string} name
 * @param {{ lat: number, lon: number }} point Where the train runs.
 * @param {string} language App language.
 */
export function operatorName(name, point, language) {
  if (language === "zh" && HAN.test(name)) return name;
  return OPERATORS.get(name.trim()) ?? latinName(name, point, language);
}

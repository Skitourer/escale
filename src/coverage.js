/** Countries covered by Transitous, named for the coverage box. Pure module. */

/**
 * Country names in the user's language, in that language's alphabetical order. The
 * browser knows the names (Intl), so no translation is needed.
 * @param {string[]} codes ISO 3166-1 alpha-2 codes.
 * @param {string} language
 * @returns {{ code: string, name: string }[]}
 */
export function countryNames(codes, language) {
  const names = new Intl.DisplayNames([language], { type: "region" });
  const collator = new Intl.Collator(language);
  return codes
    .map((code) => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => collator.compare(a.name, b.name));
}

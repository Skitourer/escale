/**
 * Favourite stations (starred by the traveller) and recent ones (last chosen), offered
 * when a station field is touched before typing. Pure module; storage is in storage.js.
 */

/** @typedef {import("./types.js").Place} Place */

/** Short lists, so that the suggestions stay a glance. */
export const MAX_FAVORITES = 5;
export const MAX_RECENTS = 3;

/**
 * @param {readonly Place[]} favorites
 * @param {Place} place
 */
export function isFavorite(favorites, place) {
  return favorites.some((favorite) => favorite.id === place.id);
}

/**
 * The list with the place starred (first) or unstarred.
 * @param {readonly Place[]} favorites
 * @param {Place} place
 * @returns {Place[]}
 */
export function toggleFavorite(favorites, place) {
  return isFavorite(favorites, place)
    ? favorites.filter((favorite) => favorite.id !== place.id)
    : [place, ...favorites].slice(0, MAX_FAVORITES);
}

/**
 * The list with the place as the most recent one.
 * @param {readonly Place[]} recents
 * @param {Place} place
 * @returns {Place[]}
 */
export function addRecent(recents, place) {
  return [place, ...recents.filter((recent) => recent.id !== place.id)].slice(
    0,
    MAX_RECENTS,
  );
}

/**
 * What to offer in an empty field: favourites, then recent places not starred.
 * @param {readonly Place[]} favorites
 * @param {readonly Place[]} recents
 * @returns {{ place: Place, saved: "favorite" | "recent" }[]}
 */
export function savedPlaces(favorites, recents) {
  return [
    ...favorites.map((place) => ({
      place,
      saved: /** @type {const} */ ("favorite"),
    })),
    ...recents
      .filter((place) => !isFavorite(favorites, place))
      .map((place) => ({ place, saved: /** @type {const} */ ("recent") })),
  ];
}

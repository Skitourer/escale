/**
 * A stopover with several possible cities ("a night in Munich or Berlin"): the search
 * tries each and keeps the one that reaches the next point first. Pure module.
 */

/** @typedef {import("./types.js").Place} Place */

/** Each extra city costs two more searches: three at most. */
export const MAX_CHOICES = 3;

/**
 * A place without its list of choices.
 * @param {Place} place
 * @returns {Place}
 */
export function single(place) {
  const { choices: _choices, ...rest } = place;
  return rest;
}

/**
 * The cities of a stopover: its choices, or the place alone.
 * @param {Place} place
 * @returns {Place[]}
 */
export function choicesOf(place) {
  return place.choices?.length ? place.choices : [single(place)];
}

/**
 * The stopover with one more possible city (ignored if already there or full); the
 * shown city stays the same.
 * @param {Place} place
 * @param {Place} added
 * @returns {Place}
 */
export function addChoice(place, added) {
  const current = choicesOf(place);
  if (
    current.length >= MAX_CHOICES ||
    current.some((choice) => choice.id === added.id)
  )
    return place;
  return { ...single(place), choices: [...current, single(added)] };
}

/**
 * The stopover without one of its cities; back to a plain place when one is left.
 * @param {Place} place
 * @param {string} id
 * @returns {Place}
 */
export function removeChoice(place, id) {
  const left = choicesOf(place).filter((choice) => choice.id !== id);
  if (left.length === 0) return place;
  const shown = left.find((choice) => choice.id === place.id) ?? left[0];
  return left.length === 1 ? shown : { ...shown, choices: left };
}

/**
 * The stopover showing one of its cities, choices kept.
 * @param {Place} place
 * @param {Place} shown
 * @returns {Place}
 */
export function showChoice(place, shown) {
  return place.choices?.length
    ? { ...single(shown), choices: place.choices }
    : single(shown);
}

/**
 * The option that reaches the next point first.
 * @template {{ arrivalMs: number }} T
 * @param {T[]} options
 * @returns {T | null}
 */
export function bestOption(options) {
  return options.reduce(
    (best, option) =>
      best === null || option.arrivalMs < best.arrivalMs ? option : best,
    /** @type {T | null} */ (null),
  );
}

/**
 * Operators the traveller prefers to avoid: their trains are left out of the results,
 * unless every itinerary uses one. Pure module.
 */

/** @typedef {import("./types.js").Itinerary} Itinerary */

/** At most this many avoided operators: a short list stays readable. */
export const MAX_AVOIDED = 8;

/** @param {string} name Operator name compared without case or extra spaces. */
const comparable = (name) => name.trim().toLocaleLowerCase();

/**
 * Whether an operator is avoided: the avoided name is contained in it ("Flix" avoids
 * "FlixTrain-de").
 * @param {string | undefined} operator
 * @param {readonly string[]} avoided
 */
export function isAvoided(operator, avoided) {
  if (!operator) return false;
  const name = comparable(operator);
  return avoided.some((entry) => name.includes(comparable(entry)));
}

/**
 * Itineraries without avoided operators; all of them, flagged, when none is left.
 * @param {Itinerary[]} itineraries
 * @param {readonly string[]} avoided
 * @returns {{ itineraries: Itinerary[], allAvoided: boolean }}
 */
export function withoutAvoided(itineraries, avoided) {
  if (avoided.length === 0) return { itineraries, allAvoided: false };
  const kept = itineraries.filter((itinerary) =>
    itinerary.legs.every((leg) => !isAvoided(leg.agencyName, avoided)),
  );
  return kept.length > 0
    ? { itineraries: kept, allAvoided: false }
    : { itineraries, allAvoided: itineraries.length > 0 };
}

/**
 * The list with one more operator, ignoring empty names and duplicates.
 * @param {readonly string[]} avoided
 * @param {string} operator
 * @returns {string[]}
 */
export function addAvoided(avoided, operator) {
  const name = operator.trim();
  if (!name || avoided.some((entry) => comparable(entry) === comparable(name)))
    return [...avoided];
  return [...avoided, name].slice(0, MAX_AVOIDED);
}

/**
 * Operators of the given itineraries, sorted, to suggest while typing.
 * @param {readonly Itinerary[]} itineraries
 */
export function operatorsOf(itineraries) {
  const names = new Set();
  for (const itinerary of itineraries)
    for (const leg of itinerary.legs)
      if (leg.agencyName) names.add(leg.agencyName);
  return [...names].sort((a, b) => a.localeCompare(b));
}

/**
 * Optional travel modules the user can turn on ("options" in the UI). Each one adds
 * request parameters for Transitous and may flag legs that do not suit it. Pure module.
 */

/** @typedef {"bike" | "wheelchair" | "nightTrains"} ModuleId */

/**
 * @typedef {object} TravelModule
 * @property {ModuleId} id
 * @property {string} icon
 * @property {Record<string, string>} planParameters Added to the plan request (MOTIS API).
 * @property {number} [minTransferMinutes] Suggested minimum transfer time when on.
 * @property {(leg: import("./types.js").Leg) => boolean} [isUnsuitable] Leg the operator declares unsuitable.
 * @property {(leg: import("./types.js").Leg) => boolean} [isConfirmed] Leg the operator declares suitable;
 *   when set, legs neither confirmed nor unsuitable are reported as "to check".
 */

/** Minimum transfer time when nothing else is chosen (matches the form default). */
export const DEFAULT_MIN_TRANSFER = 15;

/** @type {TravelModule[]} */
export const TRAVEL_MODULES = [
  {
    id: "bike",
    icon: "🚲",
    // No requireBikeTransport filter: many feeds leave GTFS bikes_allowed empty (e.g. TER
    // Saint-Nazaire–Nantes, which do take bikes), and the filter dropped those trains.
    // Every train is shown and flagged instead.
    planParameters: {},
    isUnsuitable: (leg) => leg.bikesAllowed === false,
    isConfirmed: (leg) => leg.bikesAllowed === true,
  },
  {
    id: "wheelchair",
    icon: "♿",
    // Step-free walking paths for transfers and first/last mile; trips are not filtered.
    planParameters: { pedestrianProfile: "WHEELCHAIR" },
    // Agreed with the user: more time to reach the next platform and the assistance staff.
    minTransferMinutes: 30,
    isUnsuitable: (leg) => leg.wheelchairAccessible === "NOT_ACCESSIBLE",
  },
  {
    id: "nightTrains",
    icon: "🌙",
    // Changes only which itinerary is chosen by default (see preferNightTrain).
    planParameters: {},
  },
];

/** A night train is preferred when it arrives at most this much after the best one. */
const NIGHT_TRAIN_MARGIN = 3 * 60 * 60 * 1000;

/**
 * Default itinerary with the night trains preference: the earliest-arriving itinerary
 * with a night train, if it arrives at most 3 hours after the current choice; else the
 * current choice.
 * @param {import("./types.js").Itinerary[]} itineraries
 * @param {number} chosen Index chosen by the other rules.
 */
export function preferNightTrain(itineraries, chosen) {
  const limit = Date.parse(itineraries[chosen].endTime) + NIGHT_TRAIN_MARGIN;
  let best = chosen;
  itineraries.forEach((itinerary, index) => {
    const hasNightTrain = itinerary.legs.some(
      (leg) => leg.mode === "NIGHT_RAIL",
    );
    const arrival = Date.parse(itinerary.endTime);
    if (!hasNightTrain || arrival > limit) return;
    const bestHasNight = itineraries[best].legs.some(
      (leg) => leg.mode === "NIGHT_RAIL",
    );
    if (!bestHasNight || arrival < Date.parse(itineraries[best].endTime))
      best = index;
  });
  return best;
}

/** @param {string} id */
export function isModuleId(id) {
  return TRAVEL_MODULES.some((module) => module.id === id);
}

/**
 * Modules in their canonical order, unknown ids dropped.
 * @param {readonly string[]} ids
 * @returns {ModuleId[]}
 */
export function normaliseModules(ids) {
  return TRAVEL_MODULES.filter((module) => ids.includes(module.id)).map(
    (module) => module.id,
  );
}

/**
 * Plan request parameters for the active modules.
 * @param {readonly ModuleId[]} ids
 */
export function moduleParameters(ids) {
  return Object.assign(
    {},
    ...TRAVEL_MODULES.filter((module) => ids.includes(module.id)).map(
      (module) => module.planParameters,
    ),
  );
}

/**
 * Minimum transfer time to show after the modules change. The value follows the modules
 * only while the user has not typed one of their own.
 * @param {{ current: number, chosenByUser: boolean, active: readonly ModuleId[] }} state
 */
export function suggestedMinTransfer({ current, chosenByUser, active }) {
  if (chosenByUser) return current;
  const suggestions = TRAVEL_MODULES.filter((module) =>
    active.includes(module.id),
  ).map((module) => module.minTransferMinutes ?? DEFAULT_MIN_TRANSFER);
  return Math.max(DEFAULT_MIN_TRANSFER, ...suggestions);
}

/**
 * Active modules a leg does not suit (e.g. a train flagged not wheelchair accessible).
 * @param {import("./types.js").Leg} leg
 * @param {readonly ModuleId[]} active
 * @returns {ModuleId[]}
 */
export function unsuitableFor(leg, active) {
  return TRAVEL_MODULES.filter(
    (module) => active.includes(module.id) && module.isUnsuitable?.(leg),
  ).map((module) => module.id);
}

/**
 * Trains of an itinerary whose suitability for a module is not declared by the operator.
 * Empty for modules that do not report unknown data.
 * @param {import("./types.js").Leg[]} vehicleLegs
 * @param {ModuleId} id
 */
export function undeclaredLegs(vehicleLegs, id) {
  const module = TRAVEL_MODULES.find((candidate) => candidate.id === id);
  const isConfirmed = module?.isConfirmed;
  if (!module || !isConfirmed) return [];
  return vehicleLegs.filter(
    (leg) => !isConfirmed(leg) && !module.isUnsuitable?.(leg),
  );
}

/**
 * Default itinerary: the best one among those with no unsuitable train, or the best of all
 * when every itinerary has one.
 * @param {import("./types.js").Itinerary[]} itineraries
 * @param {readonly ModuleId[]} active
 * @param {(itineraries: import("./types.js").Itinerary[]) => number} pickBest
 */
export function preferSuitable(itineraries, active, pickBest) {
  const suitable = itineraries.filter((itinerary) =>
    itinerary.legs.every((leg) => unsuitableFor(leg, active).length === 0),
  );
  if (suitable.length === 0) return pickBest(itineraries);
  return itineraries.indexOf(suitable[pickBest(suitable)]);
}

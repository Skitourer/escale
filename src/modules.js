/**
 * Optional travel modules the user can turn on ("options" in the UI). Each one adds
 * request parameters for Transitous and may flag legs that do not suit it. Pure module.
 */

/** @typedef {"bike" | "wheelchair"} ModuleId */

/**
 * @typedef {object} TravelModule
 * @property {ModuleId} id
 * @property {string} icon
 * @property {Record<string, string>} planParameters Added to the plan request (MOTIS API).
 * @property {number} [minTransferMinutes] Suggested minimum transfer time when on.
 * @property {(leg: import("./types.js").Leg) => boolean} [isUnsuitable] Leg the traveller should check.
 */

/** Minimum transfer time when nothing else is chosen (matches the form default). */
export const DEFAULT_MIN_TRANSFER = 15;

/** @type {TravelModule[]} */
export const TRAVEL_MODULES = [
  {
    id: "bike",
    icon: "🚲",
    // Only trips that allow bike carriage (GTFS bikes_allowed).
    planParameters: { requireBikeTransport: "true" },
    isUnsuitable: (leg) => leg.bikesAllowed === false,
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
];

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

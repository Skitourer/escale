/** Journeys saved on the device (localStorage). */

const STORAGE_ITEM = "escale.trips.v1"; // gitleaks:allow (localStorage item name, not a secret)
const MAX_SAVED_JOURNEYS = 20;

/**
 * @typedef {object} SavedJourney
 * @property {number} v Format version.
 * @property {(import("./types.js").Place | null)[]} points
 * @property {import("./types.js").Stay[]} stays
 * @property {string} date
 * @property {string} time
 * @property {import("./types.js").SearchOptions} [opts]
 * @property {(string | null)[]} [sel]
 * @property {string} [name]
 * @property {number} [saved]
 */

/** @returns {SavedJourney[]} */
export function readSavedJourneys() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_ITEM) ?? "[]") || [];
  } catch {
    // Private browsing or corrupted data: behave as if nothing was saved.
    return [];
  }
}

/**
 * @param {SavedJourney[]} journeys
 * @returns {boolean} false when the browser refuses to store data.
 */
export function writeSavedJourneys(journeys) {
  try {
    localStorage.setItem(
      STORAGE_ITEM,
      JSON.stringify(journeys.slice(0, MAX_SAVED_JOURNEYS)),
    );
    return true;
  } catch {
    return false;
  }
}

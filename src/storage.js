/** Journeys saved on the device (localStorage). */

import { parseJourney } from "./journey.js";

/** @typedef {import("./journey.js").SavedJourney} SavedJourney */

const STORAGE_ITEM = "escale.trips.v1"; // gitleaks:allow (localStorage item name, not a secret)
const MAX_SAVED_JOURNEYS = 20;

/**
 * Saved journeys; entries that do not have the expected shape are skipped.
 * @returns {SavedJourney[]}
 */
export function readSavedJourneys() {
  /** @type {unknown} */
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_ITEM) ?? "[]");
  } catch {
    // Private browsing or corrupted data: behave as if nothing was saved.
    return [];
  }
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((entry) => {
    try {
      return [parseJourney(entry)];
    } catch {
      return [];
    }
  });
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

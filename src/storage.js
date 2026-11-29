/** Journeys saved on the device (localStorage). */

import { parseJourney, parsePlace } from "./journey.js";
import { normaliseModules } from "./modules.js";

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

const MODULES_ITEM = "escale.modules";

/**
 * Travel modules the user keeps on between visits (bike, wheelchair).
 * @returns {import("./modules.js").ModuleId[]}
 */
export function readModulePreference() {
  try {
    const stored = JSON.parse(localStorage.getItem(MODULES_ITEM) ?? "[]");
    return Array.isArray(stored)
      ? normaliseModules(stored.filter((id) => typeof id === "string"))
      : [];
  } catch {
    // Storage unavailable or corrupted: no module is on.
    return [];
  }
}

/** @param {import("./modules.js").ModuleId[]} modules */
export function writeModulePreference(modules) {
  try {
    localStorage.setItem(MODULES_ITEM, JSON.stringify(modules));
  } catch {
    // Not saved: the modules still apply to this visit.
  }
}

const RAILWAYS_ITEM = "escale.railways";

/** Whether the railway lines layer is shown on the map (off by default). */
export function readRailwayPreference() {
  try {
    return localStorage.getItem(RAILWAYS_ITEM) === "shown";
  } catch {
    // Storage unavailable: the layer starts hidden.
    return false;
  }
}

/** @param {boolean} shown */
export function writeRailwayPreference(shown) {
  try {
    localStorage.setItem(RAILWAYS_ITEM, shown ? "shown" : "hidden");
  } catch {
    // Not saved: the choice still applies to this visit.
  }
}

const FAVORITES_ITEM = "escale.favorites";
const RECENTS_ITEM = "escale.recents";

/**
 * Places kept under a storage item; entries that do not have the expected shape are
 * skipped.
 * @param {string} item
 * @returns {import("./types.js").Place[]}
 */
function readPlaces(item) {
  /** @type {unknown} */
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(item) ?? "[]");
  } catch {
    // Storage unavailable or corrupted: no place is kept.
    return [];
  }
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((entry) => {
    try {
      const place = parsePlace(entry);
      return place ? [place] : [];
    } catch {
      return [];
    }
  });
}

/**
 * @param {string} item
 * @param {import("./types.js").Place[]} places
 */
function writePlaces(item, places) {
  try {
    localStorage.setItem(item, JSON.stringify(places));
  } catch {
    // Not saved: the list still applies to this visit.
  }
}

/** Starred stations, most recently starred first. */
export const readFavorites = () => readPlaces(FAVORITES_ITEM);
/** @param {import("./types.js").Place[]} places */
export const writeFavorites = (places) => writePlaces(FAVORITES_ITEM, places);
/** Last chosen stations, most recent first. */
export const readRecents = () => readPlaces(RECENTS_ITEM);
/** @param {import("./types.js").Place[]} places */
export const writeRecents = (places) => writePlaces(RECENTS_ITEM, places);

const AVOIDED_ITEM = "escale.avoidedOperators";

/** Operators the traveller avoids; anything else than short names is dropped. */
export function readAvoidedOperators() {
  try {
    const stored = JSON.parse(localStorage.getItem(AVOIDED_ITEM) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter(
          (name) =>
            typeof name === "string" && name.length > 0 && name.length <= 80,
        )
      : [];
  } catch {
    // Storage unavailable or corrupted: no operator is avoided.
    return [];
  }
}

/** @param {string[]} names */
export function writeAvoidedOperators(names) {
  try {
    localStorage.setItem(AVOIDED_ITEM, JSON.stringify(names));
  } catch {
    // Not saved: the list still applies to this visit.
  }
}

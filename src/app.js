/** Escale user interface: journey form, chained search segment by segment, results. */

import {
  ApiError,
  MAX_SUGGESTIONS,
  searchCityStations,
  searchItineraries,
  searchNearbyStops,
  searchStations,
} from "./api.js";
import { byId, escapeHtml, inputById, toast } from "./dom.js";
import {
  formatDay,
  formatDayWithoutWeekday,
  formatDuration,
  legLabel,
} from "./format.js";
import { LANGUAGES } from "./i18n.js";
import {
  bestItineraryIndex,
  mergeItineraries,
  longestWait,
  modeFamily,
  shortTrainName,
  trainName,
  transitLegs,
} from "./itinerary.js";
import {
  loadTranslator,
  preferredLanguage,
  saveLanguage,
  translatePage,
} from "./locale.js";
import { createCoverageMap, createJourneyMap } from "./map.js";
import { calendarEvents, toIcs } from "./calendar.js";
import { VERSION } from "./version.js";
import { journeyCarbon } from "./carbon.js";
import { countryNames } from "./coverage.js";
import { ticketUrl } from "./tickets.js";
import { indexByNative, nameCountry, translatedName } from "./station-names.js";
import { japaneseTrainName } from "./japanese.js";
import { latinName, transliteratedName } from "./transliterate.js";
import { operatorName } from "./operators.js";
import { parseJourney } from "./journey.js";
import {
  isCityStation,
  nearestStation,
  pickCityStations,
  stationPairs,
  withStations,
} from "./cities.js";
import { decodeJourney, encodeJourney } from "./share.js";
import {
  TRAVEL_MODULES,
  normaliseModules,
  preferNightTrain,
  preferSuitable,
  suggestedMinTransfer,
  undeclaredLegs,
  unsuitableFor,
} from "./modules.js";
import {
  addRecent,
  isFavorite,
  savedPlaces,
  toggleFavorite,
} from "./favorites.js";
import {
  MAX_CHOICES,
  addChoice,
  bestOption,
  choicesOf,
  removeChoice,
  showChoice,
} from "./choices.js";
import { addAvoided, operatorsOf, withoutAvoided } from "./preferences.js";
import {
  readAvoidedOperators,
  writeAvoidedOperators,
  readFavorites,
  readRecents,
  writeFavorites,
  writeRecents,
  readModulePreference,
  readRailwayPreference,
  readSavedJourneys,
  writeModulePreference,
  writeRailwayPreference,
  writeSavedJourneys,
} from "./storage.js";
import {
  addDays,
  calendarDaysBetween,
  departureAfterStay,
  localParts,
  localTime,
  zonedToUtc,
} from "./time.js";

/** @typedef {import("./types.js").Place} Place */
/** @typedef {import("./types.js").Station} Station */
/** @typedef {import("./types.js").GeocodeMatch} GeocodeMatch */
/** @typedef {import("./types.js").Stay} Stay */
/** @typedef {import("./types.js").StopPoint} StopPoint */
/** @typedef {import("./types.js").Itinerary} Itinerary */
/** @typedef {import("./types.js").Leg} Leg */
/** @typedef {import("./types.js").SearchOptions} SearchOptions */
/** @typedef {import("./journey.js").SavedJourney} SavedJourney */
/** @typedef {import("./i18n.js").Params} Params */

/**
 * @typedef {object} Segment
 * @property {Place} from
 * @property {Place} to
 * @property {number} departureMs
 * @property {Itinerary[] | null} itineraries
 * @property {number} selected Index of the chosen itinerary.
 * @property {boolean} loading
 * @property {{ key: string, params?: Params }} [error] Translation key of the error.
 * @property {StopoverOption[]} [options] When `to` is a stopover with several possible
 *   cities: what each gives, to show the comparison and switch without a new search.
 */

/**
 * One possible city of a stopover, searched up to the next point.
 * @typedef {object} StopoverOption
 * @property {Place} place
 * @property {Segment} arriving Segment to the city.
 * @property {Segment} leaving Segment from the city to the next point.
 * @property {number} arrivalMs Arrival at the next point.
 */

const HOME_TIME_ZONE =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
const DEFAULT_DEPARTURE_TIME = "07:00";
const DEFAULT_NIGHT_DEPARTURE = "08:00";
const SUGGESTION_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 2;
/** Walks shorter than this are not listed. */
const MIN_LISTED_WALK_MINUTES = 3;
/** Break lengths offered for a stopover, in hours. */
const BREAK_HOURS = [2, 4, 8];

/** @returns {Stay} */
const nightStay = () => ({ type: "nuit", dep: DEFAULT_NIGHT_DEPARTURE });

/* ---------- State ---------- */
// places[0] is the origin, the last one the destination; stays[i] is the stay at places[i + 1].
/** @type {(Place | null)[]} */
let places = [null, null];
/** @type {Stay[]} */
let stays = [];
/** @type {Segment[]} */
let segments = [];
/** Incremented by each search, so that answers of an outdated search are ignored. */
let searchRun = 0;
/** Travel modules turned on (bike, wheelchair); remembered on the device. */
let activeModules = readModulePreference();
/** Whether the user typed a minimum transfer time; otherwise it follows the modules. */
let minTransferChosenByUser = false;
/** Last status message, kept as a key so that it follows a change of language. */
/** @type {{ key: string, params?: Params, isError?: boolean, busy?: boolean } | null} */
let status = null;
let i18n = await loadTranslator(preferredLanguage());

/** @param {Place | StopPoint | null | undefined} place */
const timeZoneOf = (place) => place?.tz || HOME_TIME_ZONE;

const arrow = () => i18n.t("common.arrow");

/**
 * Name shown for a place: "Paris (all stations)" for a city, else the station name.
 * @param {Place} place
 */
const placeLabel = (place) =>
  place.stations?.length
    ? i18n.t("route.allStations", { city: place.name })
    : place.name;

/**
 * A city stands for all its stations; a station is one place to leave from.
 * @typedef {{ place: Place, kind: "city" | "station", label: string, detail: string, saved?: "favorite" | "recent" }} Suggestion
 */

/** Icons of places the traveller keeps: a star for favourites, a clock for recent ones. */
const SAVED_ICONS = {
  favorite:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
  recent:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
};

/**
 * Star of the favourite button: outlined, filled when the station is a favourite.
 * @param {boolean} filled
 */
const STAR_ICON = (filled) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>`;

/**
 * A kept place offered in an empty field.
 * @param {{ place: Place, saved: "favorite" | "recent" }} kept
 * @returns {Suggestion}
 */
const savedSuggestion = ({ place, saved }) => ({
  place,
  kind: place.stations?.length ? "city" : "station",
  label: placeLabel(place),
  detail: place.country ?? "",
  saved,
});

/**
 * Remembers a chosen place among the recent ones.
 * @param {Place} place
 */
function rememberPlace(place) {
  writeRecents(addRecent(readRecents(), place));
}

/** Small icons telling a city (buildings) from a station (train front) in the list. */
const KIND_ICONS = {
  city: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 21V10l5-3v14M8 21V4l7 3v14M15 21V11l6 2v8M2 21h20"/></svg>',
  station:
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l-2-4M15 21l2-4"/><circle cx="9" cy="14" r=".6" fill="currentColor"/><circle cx="15" cy="14" r=".6" fill="currentColor"/></svg>',
};

/** @param {Place} city "All stations" place. @returns {Suggestion} */
const citySuggestion = (city) => ({
  place: city,
  kind: "city",
  label: placeLabel(city),
  detail: city.country ?? "",
});

/**
 * @param {Station} station One of the city's stations.
 * @param {Place} city
 * @returns {Suggestion}
 */
const cityStationSuggestion = (station, city) => ({
  place: { ...station, ...(city.country ? { country: city.country } : {}) },
  kind: "station",
  label: station.name,
  detail: [city.name, city.country].filter(Boolean).join(" · "),
});

/** @param {GeocodeMatch} match @returns {Suggestion} */
function matchSuggestion(match) {
  const area = latinName(
    (match.areas || []).find((candidate) => candidate.default)?.name || "",
    match,
    i18n.language,
  );
  return {
    place: {
      id: match.id,
      name: match.name,
      lat: match.lat,
      lon: match.lon,
      tz: match.tz,
      country: match.country,
    },
    kind: "station",
    label: match.name,
    detail: [area !== match.name ? area : "", match.country]
      .filter(Boolean)
      .join(" · "),
  };
}

/**
 * Main-line stations of each city, fetched once: the map search is large (several
 * hundred kB for Paris), so typing and choosing the city share one request.
 * @type {Map<string, Promise<Station[]>>}
 */
const cityStationsCache = new Map();

/** @param {Place} city */
function stationsOfCity(city) {
  let stations = cityStationsCache.get(city.id);
  if (!stations) {
    stations = searchCityStations({
      lat: city.lat,
      lon: city.lon,
      language: i18n.language,
    })
      .then((stops) => pickCityStations(stops, city.name))
      .then(async (picked) => {
        await localizeNames(picked);
        return picked;
      });
    // A failure is not cached: the next attempt asks again.
    stations.catch(() => cityStationsCache.delete(city.id));
    cityStationsCache.set(city.id, stations);
  }
  return stations;
}

/**
 * Station name dictionaries (see src/station-names.js), by country and language, loaded
 * on the first name that needs one.
 * @type {Map<string, Promise<{ dictionary: import("./station-names.js").NameDictionary, index: Map<string, number[]> }>>}
 */
const nameDictionaries = new Map();

/** @param {string} country */
function nameDictionary(country) {
  const key = `${country}.${i18n.language}`;
  let loaded = nameDictionaries.get(key);
  if (!loaded) {
    loaded = Promise.all(
      [`data/names/${country}.json`, `data/names/${key}.json`].map(
        async (path) => {
          const response = await fetch(path);
          if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
          return response.json();
        },
      ),
    ).then(([common, labels]) => {
      const dictionary = { common, labels };
      return { dictionary, index: indexByNative(dictionary) };
    });
    // A failure is not cached: the next name asks again.
    loaded.catch(() => nameDictionaries.delete(key));
    nameDictionaries.set(key, loaded);
  }
  return loaded;
}

/**
 * Shows station names in the app's language where the dictionary knows them ("Ōji
 * (王子)"); names stay as they are otherwise, or when the dictionary cannot be loaded.
 * @param {{ name: string, lat: number, lon: number }[]} named Changed in place.
 */
async function localizeNames(named) {
  await Promise.all(
    named.map(async (item) => {
      const country = nameCountry(item.name, item);
      if (!country) {
        // Alphabets need no dictionary: spelled in Latin letters on the spot.
        item.name = transliteratedName(item.name, item, i18n.language);
        return;
      }
      try {
        const { dictionary, index } = await nameDictionary(country);
        const translated = translatedName(item.name, item, dictionary, index);
        // Not in the dictionary: spelled in Latin letters when the script allows
        // (Korean), else kept as it is (kanji, hanzi).
        item.name =
          translated !== item.name
            ? translated
            : transliteratedName(item.name, item, i18n.language);
      } catch (error) {
        console.warn("Station names unavailable", error);
      }
    }),
  );
}

/** @param {Itinerary[]} itineraries */
const namedStopsOf = (itineraries) =>
  itineraries.flatMap((itinerary) =>
    itinerary.legs.flatMap((leg) => [
      leg.from,
      leg.to,
      ...(leg.intermediateStops ?? []),
    ]),
  );

const journeyMap = createJourneyMap(
  "map",
  stopoverButton,
  () => i18n,
  (point, role) => chooseFromMap(point, role),
  { read: readRailwayPreference, write: writeRailwayPreference },
);

/* ---------- Station input ---------- */

/** The usual "my location" crosshair. */
const LOCATE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>';

/** Position requests give up after this long (indoors, GPS can take a while). */
const POSITION_TIMEOUT_MS = 15000;

/** @returns {Promise<GeolocationPosition>} */
function currentPosition() {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: POSITION_TIMEOUT_MS,
      // A position from the last minutes is precise enough to find a station.
      maximumAge: 5 * 60 * 1000,
    }),
  );
}

/**
 * Fills a station field with the main-line station nearest to the traveller. The
 * position is only used for one map search, never stored.
 * @param {number} index
 */
async function fillWithNearestStation(index) {
  if (!("geolocation" in navigator)) {
    setStatus("status.locationDenied", {}, true);
    return;
  }
  setStatus("status.locating", {}, false, true);
  try {
    const { coords } = await currentPosition();
    const station = await findNearestStation({
      lat: coords.latitude,
      lon: coords.longitude,
    });
    if (!station) return;
    places[index] = station;
    rememberPlace(station);
    invalidateFrom(Math.max(0, index - 1));
    renderRoute();
    renderMap();
  } catch (error) {
    if (error instanceof GeolocationPositionError) {
      setStatus("status.locationDenied", {}, true);
      return;
    }
    const { key, params } = describeError(error);
    setStatus(key, params, true);
  }
}

/**
 * The main-line station nearest to a point (one map search), with its status shown;
 * null when there is none within about 5 km.
 * @param {{ lat: number, lon: number }} point
 */
async function findNearestStation(point) {
  setStatus("status.findingStation", {}, false, true);
  const stops = await searchNearbyStops({ ...point, language: i18n.language });
  const station = nearestStation(stops, point);
  if (station) await localizeNames([station]);
  if (station) setStatus(null);
  else setStatus("status.noStationNearby", {}, true);
  return station;
}

/**
 * A point picked on the map becomes the departure, the arrival, or a night stopover
 * before the arrival.
 * @param {{ lat: number, lon: number }} point
 * @param {import("./map.js").PointRole} role
 */
async function chooseFromMap(point, role) {
  try {
    const station = await findNearestStation(point);
    if (!station) return;
    rememberPlace(station);
    if (role === "stopover") {
      insertStopover(places.length - 1, station, nightStay());
    } else {
      const index = role === "departure" ? 0 : places.length - 1;
      places[index] = station;
      invalidateFrom(Math.max(0, index - 1));
      renderRoute();
    }
    renderMap();
  } catch (error) {
    const { key, params } = describeError(error);
    setStatus(key, params, true);
  }
}

/**
 * Under a stopover's field: its other possible cities, each removable, and a link to add
 * one (three at most). A plain stopover only shows the link.
 * @param {number} index
 * @param {Place} place
 */
function choicesLine(index, place) {
  const line = document.createElement("div");
  line.className = "choices";
  const others = (place.choices ?? []).filter(
    (choice) => choice.id !== place.id,
  );
  if (others.length) {
    const or = document.createElement("span");
    or.textContent = i18n.t("route.choicesOr");
    line.appendChild(or);
  }
  for (const other of others) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "choice-chip";
    chip.innerHTML = `<bdi>${escapeHtml(other.name)}</bdi> <span aria-hidden="true">×</span>`;
    chip.setAttribute(
      "aria-label",
      i18n.t("route.removeChoice", { name: other.name }),
    );
    chip.addEventListener("click", () => {
      places[index] = removeChoice(place, other.id);
      invalidateFrom(Math.max(0, index - 1));
      renderRoute();
      renderMap();
    });
    line.appendChild(chip);
  }
  if (choicesOf(place).length < MAX_CHOICES) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "link-button add-choice";
    add.textContent = i18n.t("route.addChoice");
    add.addEventListener("click", () => {
      addingChoiceAt = index;
      renderRoute();
      document.getElementById(`pt-${index}`)?.focus();
    });
    line.appendChild(add);
  }
  return line;
}

/** Index of the stopover whose field is being used to add another possible city. */
let addingChoiceAt = -1;

/** @param {number} index */
function stationField(index) {
  const wrapper = document.createElement("div");
  wrapper.className = "field";
  const isFirst = index === 0;
  const isLast = index === places.length - 1;
  const adding = addingChoiceAt === index;
  // While adding a city, the field starts empty; the stopover keeps its place meanwhile.
  const place = adding ? null : places[index];
  const placeholder = escapeHtml(
    i18n.t(
      adding
        ? "route.choicePlaceholder"
        : isFirst
          ? "route.origin"
          : isLast
            ? "route.destination"
            : "route.stopover",
    ),
  );
  const locateLabel = escapeHtml(i18n.t("route.locate"));
  const starred = place ? isFavorite(readFavorites(), place) : false;
  const starLabel = escapeHtml(
    i18n.t(starred ? "route.favoriteRemove" : "route.favoriteAdd"),
  );
  // The star only shows once a station is chosen.
  const star = place
    ? `<button type="button" class="favorite" aria-pressed="${starred}" aria-label="${starLabel}" title="${starLabel}">${STAR_ICON(starred)}</button>`
    : "";
  wrapper.innerHTML = `<div class="input-row${place ? " with-favorite" : ""}"><input type="text" id="pt-${index}" autocomplete="off" spellcheck="false" dir="auto" placeholder="${placeholder}" aria-label="${placeholder}" value="${escapeHtml(place ? placeLabel(place) : "")}">${star}<button type="button" class="locate" aria-label="${locateLabel}" title="${locateLabel}">${LOCATE_ICON}</button></div>`;
  wrapper.querySelector(".favorite")?.addEventListener("click", () => {
    if (!place) return;
    writeFavorites(toggleFavorite(readFavorites(), place));
    renderRoute();
    document.getElementById(`pt-${index}`)?.focus();
  });
  /** @type {HTMLButtonElement} */ (
    wrapper.querySelector(".locate")
  ).addEventListener("click", () => fillWithNearestStation(index));
  const input = /** @type {HTMLInputElement} */ (
    wrapper.querySelector("input")
  );
  /** @type {AbortController | null} */
  let pendingRequest = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let typingTimer;
  /** @type {HTMLUListElement | null} */
  let list = null;
  /** @type {Suggestion[]} */
  let suggestions = [];
  let active = -1;

  const close = () => {
    list?.remove();
    list = null;
    active = -1;
  };
  /**
   * @param {{ place: Place }} suggestion
   * @param {boolean} [fromKeyboard] Gives the focus back to the redrawn field (not on a
   *   tap, which would reopen a phone's keyboard).
   */
  const choose = ({ place: chosen }, fromKeyboard = false) => {
    const previous = places[index];
    places[index] = adding && previous ? addChoice(previous, chosen) : chosen;
    addingChoiceAt = -1;
    rememberPlace(chosen);
    close();
    invalidateFrom(Math.max(0, index - 1));
    // Redrawn, so that the field shows the chosen place and its favourite star.
    renderRoute();
    if (fromKeyboard) document.getElementById(`pt-${index}`)?.focus();
    renderMap();
    if (chosen.stations?.length) completeCityStations(index, chosen);
  };
  const show = () => {
    close();
    if (suggestions.length === 0) return;
    const listElement = document.createElement("ul");
    listElement.className = "suggest";
    listElement.setAttribute("role", "listbox");
    suggestions.forEach((suggestion, suggestionIndex) => {
      const item = document.createElement("li");
      item.setAttribute("role", "option");
      const kindName = i18n.t(`suggest.${suggestion.saved ?? suggestion.kind}`);
      const detail = [kindName, suggestion.detail].filter(Boolean).join(" · ");
      item.className = [
        `kind-${suggestion.kind}`,
        suggestionIndex === active ? "on" : "",
      ]
        .filter(Boolean)
        .join(" ");
      if (suggestion.saved) item.classList.add(`saved-${suggestion.saved}`);
      const icon = suggestion.saved
        ? SAVED_ICONS[suggestion.saved]
        : KIND_ICONS[suggestion.kind];
      item.innerHTML = `${icon}<bdi class="name">${escapeHtml(suggestion.label)}</bdi><small><bdi>${escapeHtml(detail)}</bdi></small>`;
      item.addEventListener("mousedown", (event) => {
        event.preventDefault();
        choose(suggestion);
      });
      listElement.appendChild(item);
    });
    wrapper.appendChild(listElement);
    list = listElement;
  };
  /** Favourites and recent places, offered while the field is empty. */
  const showSaved = () => {
    suggestions = savedPlaces(readFavorites(), readRecents()).map(
      savedSuggestion,
    );
    active = -1;
    show();
  };
  input.addEventListener("focus", () => {
    if (!input.value.trim()) showSaved();
  });
  input.addEventListener("input", () => {
    clearTimeout(typingTimer);
    const query = input.value.trim();
    if (!query) {
      showSaved();
      return;
    }
    // Typing: the kept places give way at once, before the search answers.
    if (suggestions.some((suggestion) => suggestion.saved)) {
      suggestions = [];
      close();
    }
    if (query.length < MIN_QUERY_LENGTH) {
      suggestions = [];
      close();
      return;
    }
    typingTimer = setTimeout(async () => {
      pendingRequest?.abort();
      pendingRequest = new AbortController();
      try {
        const found = await searchStations({
          text: query,
          language: i18n.language,
          railOnly: inputById("trainOnly").checked,
          signal: pendingRequest.signal,
        });
        await localizeNames(found.stations);
        // City names in Latin letters only: "Kyiv (all stations)", not "Kyiv (Київ) (…)".
        for (const city of [
          ...found.cities,
          ...(found.town ? [found.town] : []),
        ])
          city.name = latinName(city.name, city, i18n.language);
        const others = found.stations.map(matchSuggestion);
        suggestions = [...found.cities.map(citySuggestion), ...others];
        active = -1;
        show();
        // A city found by its stations' names comes first ("Paris"); otherwise a town
        // found by its own name, in the user's language ("Rome").
        const city = found.cities[0] ?? found.town;
        if (city) {
          // The name search lists few stations of a city (only Paris Est and Nord for
          // "Paris"), the rest were namesakes far away: list the city's own instead.
          const request = pendingRequest;
          const stations = await stationsOfCity(city).catch((error) => {
            console.warn("City stations unavailable for suggestions", error);
            return null;
          });
          // Skipped when a newer query was typed, a suggestion chosen or the field left.
          if (
            !stations ||
            stations.length === 0 ||
            request.signal.aborted ||
            input.value.trim() !== query ||
            document.activeElement !== input
          )
            return;
          const cityEntry =
            stations.length >= 2
              ? [citySuggestion(withStations(city, stations))]
              : [];
          suggestions = [
            ...cityEntry,
            ...found.cities
              .filter((other) => other !== city)
              .map(citySuggestion),
            ...stations.map((station) => cityStationSuggestion(station, city)),
            ...others.filter((other) => !isCityStation(other.place, stations)),
          ].slice(0, MAX_SUGGESTIONS);
          active = Math.min(active, suggestions.length - 1);
          show();
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        const { key, params } = describeError(error);
        setStatus(key, params, true);
      }
    }, SUGGESTION_DELAY_MS);
  });
  input.addEventListener("keydown", (event) => {
    if (!list) return;
    if (event.key === "ArrowDown") {
      active = Math.min(suggestions.length - 1, active + 1);
      show();
      event.preventDefault();
    } else if (event.key === "ArrowUp") {
      active = Math.max(0, active - 1);
      show();
      event.preventDefault();
    } else if (event.key === "Enter" && active >= 0) {
      choose(suggestions[active], true);
      event.preventDefault();
    } else if (event.key === "Escape") close();
  });
  // Delay so that a click on a suggestion is handled before the list disappears.
  input.addEventListener("blur", () =>
    setTimeout(() => {
      close();
      // Left without choosing: the stopover stays as it was.
      if (adding && addingChoiceAt === index && !input.value.trim()) {
        addingChoiceAt = -1;
        renderRoute();
      }
    }, 150),
  );
  if (!isFirst && !isLast && place)
    wrapper.appendChild(choicesLine(index, place));
  if (place?.stations?.length) {
    const list = document.createElement("small");
    list.className = "city-stations";
    list.innerHTML = `${i18n.html("route.stationCount", { count: place.stations.length })} · ${place.stations.map((station) => `<bdi>${escapeHtml(station.name)}</bdi>`).join(", ")}`;
    wrapper.appendChild(list);
  }
  return wrapper;
}

/**
 * Replaces the provisional stations of a chosen city (from the name search) with all its
 * main-line stations (map search). On failure the provisional ones stay: the journey can
 * still be searched from them.
 * @param {number} index
 * @param {Place} city
 */
async function completeCityStations(index, city) {
  try {
    const stations = await stationsOfCity(city);
    if (places[index] !== city) return;
    places[index] = withStations(city, stations);
    invalidateFrom(Math.max(0, index - 1));
    renderRoute();
    renderMap();
  } catch (error) {
    console.warn(
      "City stations unavailable, keeping the stations found by name",
      error,
    );
  }
}

/**
 * Stay selector of the stopover at places[index].
 * @param {number} index
 */
function stayControl(index) {
  const stay = stays[index - 1];
  const box = document.createElement("div");
  box.className = "stay";
  const breaks = BREAK_HOURS.map(
    (hours) =>
      `<option value="${hours * 60}">${escapeHtml(i18n.t("stay.break", { hours }))}</option>`,
  ).join("");
  box.innerHTML = `
    <select id="stay-${index}" aria-label="${escapeHtml(i18n.t("stay.label"))}">
      <option value="nuit">${escapeHtml(i18n.t("stay.night"))}</option>
      ${breaks}
      <option value="1440">${escapeHtml(i18n.t("stay.fullDay"))}</option>
      <option value="0">${escapeHtml(i18n.t("stay.passThrough"))}</option>
    </select>
    <span ${stay.type === "nuit" ? "" : "hidden"}>${escapeHtml(i18n.t("stay.nextMorning"))} <input type="time" id="stay-dep-${index}" value="${escapeHtml(stay.type === "nuit" ? stay.dep : DEFAULT_NIGHT_DEPARTURE)}"></span>`;
  const select = /** @type {HTMLSelectElement} */ (box.querySelector("select"));
  const nextMorning = /** @type {HTMLSpanElement} */ (
    box.querySelector("span")
  );
  const departure = /** @type {HTMLInputElement} */ (
    box.querySelector("input")
  );
  select.value = stay.type === "nuit" ? "nuit" : String(stay.min);
  select.addEventListener("change", () => {
    stays[index - 1] =
      select.value === "nuit"
        ? { type: "nuit", dep: departure.value || DEFAULT_NIGHT_DEPARTURE }
        : { type: "pause", min: +select.value };
    nextMorning.hidden = select.value !== "nuit";
    invalidateFrom(index);
  });
  departure.addEventListener("change", () => {
    const current = stays[index - 1];
    if (current.type === "nuit") {
      current.dep = departure.value || DEFAULT_NIGHT_DEPARTURE;
      invalidateFrom(index);
    }
  });
  return box;
}

function renderRoute() {
  const root = byId("route");
  root.innerHTML = "";
  places.forEach((_, index) => {
    const isEnd = index === 0 || index === places.length - 1;
    const row = document.createElement("div");
    row.className = "pt " + (isEnd ? "end" : "stop");
    const dot = document.createElement("div");
    dot.className = "dot";
    dot.textContent = isEnd ? "" : String(index);
    const column = stationField(index);
    if (!isEnd) column.appendChild(stayControl(index));
    row.append(dot, column);
    if (isEnd) {
      row.appendChild(document.createElement("span"));
    } else {
      const remove = document.createElement("button");
      remove.className = "icon-btn";
      remove.type = "button";
      remove.title = i18n.t("route.remove");
      remove.setAttribute("aria-label", i18n.t("route.remove"));
      remove.textContent = "✕";
      remove.addEventListener("click", () => {
        places.splice(index, 1);
        stays.splice(index - 1, 1);
        segments.splice(index - 1);
        renderAll();
      });
      row.appendChild(remove);
    }
    root.appendChild(row);
  });
}

/**
 * @param {number} at Index in places.
 * @param {Place | null} place
 * @param {Stay} stay
 */
function insertStopover(at, place, stay) {
  places.splice(at, 0, place);
  stays.splice(at - 1, 0, stay);
  segments.splice(at - 1);
  renderRoute();
}

/* ---------- Chained search ---------- */

/** @returns {SearchOptions} */
function searchOptions() {
  return {
    trainOnly: inputById("trainOnly").checked,
    minTransfer: Math.max(0, +inputById("minTransfer").value || 0),
    maxTransfers: Math.max(0, +inputById("maxTransfers").value || 6),
    modules: activeModules,
  };
}

/**
 * Departure time of segment `index`: the chosen time for the first one, otherwise the
 * arrival of the previous segment plus the stay.
 * @param {number} index
 */
function departureFor(index) {
  if (index === 0) {
    return zonedToUtc(
      inputById("date").value,
      inputById("time").value || DEFAULT_DEPARTURE_TIME,
      timeZoneOf(places[0]),
    );
  }
  const previous = segments[index - 1];
  if (!previous?.itineraries?.length) return null;
  const arrivalMs = Date.parse(previous.itineraries[previous.selected].endTime);
  return departureAfterStay(
    arrivalMs,
    stays[index - 1],
    timeZoneOf(places[index]),
  );
}

/** @param {number} index */
function invalidateFrom(index) {
  if (segments.length > index) {
    segments.splice(index);
    renderResults();
    renderMap();
  }
}

/**
 * @param {unknown} error
 * @returns {{ key: string, params?: Params }}
 */
function describeError(error) {
  if (error instanceof ApiError) {
    return {
      key: error.operation === "geocode" ? "errors.geocode" : "errors.plan",
      params: { status: error.status },
    };
  }
  return { key: "errors.network" };
}

/**
 * Itineraries between two places; for a city "all stations", one request per station
 * pair (at most MAX_STATION_REQUESTS), merged. Fails only if every request fails.
 * @param {Place} from
 * @param {Place} to
 * @param {number} departureMs
 * @param {SearchOptions} options
 */
async function searchSegment(from, to, departureMs, options) {
  const answers = await Promise.allSettled(
    stationPairs(from, to).map((pair) =>
      searchItineraries({
        fromId: pair.from.id,
        toId: pair.to.id,
        departureMs,
        options,
        language: i18n.language,
      }),
    ),
  );
  const lists = answers.flatMap((answer) =>
    answer.status === "fulfilled" ? [answer.value] : [],
  );
  if (lists.length === 0) {
    throw /** @type {PromiseRejectedResult} */ (answers[0]).reason;
  }
  const merged = lists.length === 1 ? lists[0] : mergeItineraries(lists);
  const { itineraries, allAvoided } = withoutAvoided(merged, avoidedOperators);
  // Every itinerary uses an avoided operator: all are shown, and the traveller is told.
  if (allAvoided) toast(i18n.t("preferences.allAvoided"));
  await localizeNames(namedStopsOf(itineraries));
  localizeTrainNames(itineraries);
  return itineraries;
}

/**
 * Train names made readable in the app's language: Japanese ones ("のぞみ243号" →
 * "Nozomi (のぞみ) 243"), and those in Cyrillic, Greek, Georgian or Armenian spelled in
 * Latin letters; other names stay as they are.
 * @param {Itinerary[]} itineraries Changed in place.
 */
function localizeTrainNames(itineraries) {
  for (const leg of itineraries.flatMap(transitLegs)) {
    if (leg.agencyName)
      leg.agencyName = operatorName(leg.agencyName, leg.from, i18n.language);
    const name = trainName(leg);
    if (!name) continue;
    leg.displayName =
      nameCountry(name, leg.from) === "jp"
        ? japaneseTrainName(name, (serviceType) =>
            i18n.t(`trainTypes.${serviceType}`),
          )
        : transliteratedName(name, leg.from, i18n.language);
  }
}

/**
 * Searches each possible city of the stopover reached by segment `index`, up to the next
 * point, and keeps the one arriving there first. Fills segments `index` and `index + 1`.
 * @param {number} index
 * @param {number} departureMs
 * @param {SearchOptions} options
 * @param {number} run The search this belongs to.
 * @returns {Promise<boolean>} Whether a city worked.
 */
async function compareChoices(index, departureMs, options, run) {
  const from = /** @type {Place} */ (places[index]);
  const stopover = /** @type {Place} */ (places[index + 1]);
  const next = /** @type {Place} */ (places[index + 2]);
  segments[index] = {
    from,
    to: stopover,
    departureMs,
    itineraries: null,
    selected: 0,
    loading: true,
  };
  renderResults();
  /** @type {StopoverOption[]} */
  const found = [];
  for (const place of choicesOf(stopover)) {
    setStatus(
      "status.searching",
      { from: from.name, to: place.name },
      false,
      true,
    );
    try {
      const arrivingList = await searchSegment(
        from,
        place,
        departureMs,
        options,
      );
      if (run !== searchRun || arrivingList.length === 0) continue;
      /** @type {Segment} */
      const arriving = {
        from,
        to: place,
        departureMs,
        itineraries: arrivingList,
        selected: defaultChoice(arrivingList),
        loading: false,
      };
      const leavingMs = departureAfterStay(
        Date.parse(arrivingList[arriving.selected].endTime),
        stays[index],
        timeZoneOf(place),
      );
      const leavingList = await searchSegment(place, next, leavingMs, options);
      if (run !== searchRun || leavingList.length === 0) continue;
      /** @type {Segment} */
      const leaving = {
        from: place,
        to: next,
        departureMs: leavingMs,
        itineraries: leavingList,
        selected: defaultChoice(leavingList),
        loading: false,
      };
      found.push({
        place,
        arriving,
        leaving,
        arrivalMs: Date.parse(leavingList[leaving.selected].endTime),
      });
    } catch (error) {
      // A city whose search fails is left out; the others still compete.
      console.warn("Stopover city not searched", place.name, error);
    }
  }
  const best = bestOption(found);
  if (!best) {
    segments[index] = {
      ...segments[index],
      loading: false,
      error: { key: "status.noItinerary" },
    };
    renderResults();
    setStatus("status.noItinerary", {}, true);
    return false;
  }
  showStopoverOption(index, best, found);
  return true;
}

/**
 * Shows one city of a stopover with several: the place and its two segments.
 * @param {number} index Segment reaching the stopover.
 * @param {StopoverOption} option
 * @param {StopoverOption[]} all Every city searched, kept for the comparison.
 */
function showStopoverOption(index, option, all) {
  const stopover = showChoice(
    /** @type {Place} */ (places[index + 1]),
    option.place,
  );
  places[index + 1] = stopover;
  segments[index] = { ...option.arriving, to: stopover, options: all };
  segments[index + 1] = { ...option.leaving, from: stopover };
}

/**
 * Which city of the stopover was kept, and how the others compare at the next point,
 * each with a button to take it instead.
 * @param {number} index
 * @param {Segment} segment
 */
function choicesComparison(index, segment) {
  const box = document.createElement("div");
  box.className = "choice-note";
  const options = segment.options ?? [];
  const shown = options.find((option) => option.place.id === segment.to.id);
  const intro = document.createElement("p");
  intro.innerHTML = i18n.html("results.choiceKept", { place: segment.to.name });
  box.appendChild(intro);
  for (const option of options) {
    if (option === shown) continue;
    const row = document.createElement("p");
    const gap = shown ? option.arrivalMs - shown.arrivalMs : 0;
    const key =
      gap > 0
        ? "results.choiceLater"
        : gap < 0
          ? "results.choiceEarlier"
          : "results.choiceSame";
    row.innerHTML = i18n.html(key, {
      place: option.place.name,
      duration: formatDuration(Math.abs(gap), i18n),
    });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn small";
    button.textContent = i18n.t("results.chooseChoice", {
      place: option.place.name,
    });
    button.addEventListener("click", () => chooseStopoverOption(index, option));
    row.append(" ", button);
    box.appendChild(row);
  }
  return box;
}

/**
 * The traveller picks another city of a stopover: no new search up to the next point,
 * the rest of the journey is searched again.
 * @param {number} index
 * @param {StopoverOption} option
 */
function chooseStopoverOption(index, option) {
  const all = segments[index]?.options ?? [option];
  showStopoverOption(index, option, all);
  segments.splice(index + 2);
  renderRoute();
  renderMap();
  if (index + 2 < places.length - 1) searchFrom(index + 2);
  else renderResults();
}

/**
 * Itinerary chosen by default: the best suitable one for the travel options, a night
 * train instead when that option is on and it arrives at most 3 hours later.
 * @param {Itinerary[]} itineraries
 */
function defaultChoice(itineraries) {
  const chosen = preferSuitable(itineraries, activeModules, bestItineraryIndex);
  return activeModules.includes("nightTrains")
    ? preferNightTrain(itineraries, chosen)
    : chosen;
}

/** Operators the traveller avoids (see preferences.js), kept on the device. */
let avoidedOperators = readAvoidedOperators();

/** The avoided operators as removable chips, and the operators seen as suggestions. */
function renderAvoided() {
  const list = byId("avoidList");
  list.innerHTML = "";
  for (const operator of avoidedOperators) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "avoid-chip";
    chip.innerHTML = `<bdi>${escapeHtml(operator)}</bdi> <span aria-hidden="true">×</span>`;
    chip.setAttribute("aria-label", i18n.t("preferences.remove", { operator }));
    chip.addEventListener("click", () => {
      setAvoided(avoidedOperators.filter((name) => name !== operator));
    });
    list.appendChild(chip);
  }
  const seen = operatorsOf(
    segments.flatMap((segment) => segment?.itineraries ?? []),
  );
  byId("operatorList").innerHTML = seen
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
}

/** @param {string[]} names */
function setAvoided(names) {
  avoidedOperators = names;
  writeAvoidedOperators(names);
  renderAvoided();
  renderModules();
  invalidateFrom(0);
}

/** @param {number} start Index of the first segment to (re)compute. */
async function searchFrom(start) {
  if (places.some((place) => !place)) {
    setStatus("status.chooseStations", {}, true);
    return;
  }
  const chosenPlaces = /** @type {Place[]} */ (places);
  if (!inputById("date").value) {
    setStatus("status.chooseDate", {}, true);
    return;
  }
  const run = ++searchRun;
  const options = searchOptions();
  segments.splice(start);
  for (let index = start; index < chosenPlaces.length - 1; index++) {
    const departureMs = departureFor(index);
    if (departureMs == null) break;
    const from = chosenPlaces[index];
    const to = chosenPlaces[index + 1];
    // A stopover with several cities: both of its segments are searched per city.
    if (to.choices?.length && index + 2 < chosenPlaces.length) {
      const compared = await compareChoices(index, departureMs, options, run);
      if (run !== searchRun || !compared) return;
      index++;
      renderResults();
      renderMap();
      continue;
    }
    segments[index] = {
      from,
      to,
      departureMs,
      itineraries: null,
      selected: 0,
      loading: true,
    };
    renderResults();
    setStatus(
      "status.searching",
      { from: from.name, to: to.name },
      false,
      true,
    );
    try {
      const itineraries = await searchSegment(from, to, departureMs, options);
      if (run !== searchRun) return;
      segments[index] = {
        ...segments[index],
        itineraries,
        // With options on, avoid by default the itineraries with a train that refuses them.
        selected: itineraries.length ? defaultChoice(itineraries) : 0,
        loading: false,
      };
      if (itineraries.length === 0) {
        segments[index].error = { key: "status.noItinerary" };
        renderResults();
        renderMap();
        setStatus(null);
        return;
      }
    } catch (error) {
      if (run !== searchRun) return;
      segments[index] = {
        ...segments[index],
        loading: false,
        error: describeError(error),
      };
      renderResults();
      // Saved trains are better than nothing when timetables are out of reach.
      if (showOfflineCopy()) return;
      setStatus("status.serviceDown", {}, true);
      return;
    }
    renderResults();
    renderMap();
  }
  if (run === searchRun) setStatus(null);
}

/**
 * Trains saved with the journey last opened, shown when timetables cannot be fetched
 * (offline, service down), as long as the journey is unchanged.
 * @type {{ trips: Itinerary[], saved: number, key: string } | null}
 */
let offlineCopy = null;

/** What the saved trains depend on: places, stays and date. */
const journeyKey = () =>
  JSON.stringify([
    places.map((place) => place?.id ?? null),
    stays,
    inputById("date").value,
  ]);

/**
 * Shows the saved trains instead of a search, with the date they were saved.
 * @returns {boolean} Whether they could be shown (the journey still matches them).
 */
function showOfflineCopy() {
  if (!offlineCopy || offlineCopy.key !== journeyKey()) return false;
  searchRun++;
  segments = offlineCopy.trips.map((trip, index) => ({
    from: /** @type {Place} */ (places[index]),
    to: /** @type {Place} */ (places[index + 1]),
    departureMs: departureFor(index) ?? Date.parse(trip.startTime),
    itineraries: [trip],
    selected: 0,
    loading: false,
  }));
  renderAll();
  setStatus("status.offlineSaved", {
    date: new Intl.DateTimeFormat(i18n.language, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(offlineCopy.saved)),
  });
  return true;
}

/**
 * The operator's name, linked to where its tickets are sold when known.
 * @param {Leg} leg
 * @param {string} operator
 */
function operatorHtml(leg, operator) {
  const name = `<bdi>${escapeHtml(operator)}</bdi>`;
  const url = ticketUrl(leg);
  if (!url) return name;
  const title = escapeHtml(i18n.t("results.tickets", { operator }));
  return `<a class="tickets" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" title="${title}">${name} ↗</a>`;
}

/* ---------- Results ---------- */

/**
 * @param {string | null} key Translation key, or null to clear the status.
 * @param {Params} [params]
 * @param {boolean} [isError]
 * @param {boolean} [busy] Shows a spinner.
 */
function setStatus(key, params, isError, busy) {
  status = key ? { key, params, isError, busy } : null;
  renderStatus();
}

function renderStatus() {
  const element = byId("status");
  element.className = "status" + (status?.isError ? " err" : "");
  element.innerHTML = status
    ? (status.busy ? '<span class="spinner"></span>' : "") +
      i18n.html(status.key, status.params)
    : "";
}

/**
 * @param {string} isoDateTime
 * @param {string} timeZone
 */
const timeHtml = (isoDateTime, timeZone) =>
  `<bdi>${localTime(isoDateTime, timeZone)}</bdi>`;

/**
 * @param {Segment} segment
 * @param {number} segmentIndex
 * @param {number} itineraryIndex
 */
function itineraryCard(segment, segmentIndex, itineraryIndex) {
  const itineraries = /** @type {Itinerary[]} */ (segment.itineraries);
  const itinerary = itineraries[itineraryIndex];
  const departureZone = timeZoneOf(segment.from);
  const arrivalZone = timeZoneOf(segment.to);
  const extraDays = calendarDaysBetween(
    itinerary.startTime,
    itinerary.endTime,
    arrivalZone,
  );
  const isSelected = itineraryIndex === segment.selected;
  const card = document.createElement("div");
  card.className = "it" + (isSelected ? " sel" : "");
  const chips = transitLegs(itinerary)
    .map(
      (leg) =>
        `<span class="chip ${modeFamily(leg.mode)}"><bdi>${escapeHtml(shortTrainName(legLabel(leg, i18n)))}</bdi></span>`,
    )
    .join("");
  const duration = formatDuration(
    Date.parse(itinerary.endTime) - Date.parse(itinerary.startTime),
    i18n,
  );
  card.innerHTML = `
    <button type="button" class="it-top" aria-pressed="${isSelected}">
      <span class="times">${timeHtml(itinerary.startTime, departureZone)} ${arrow()} ${timeHtml(itinerary.endTime, arrivalZone)}${extraDays > 0 ? `<sup>+${extraDays}</sup>` : ""}</span>
      <span class="meta">${escapeHtml(duration)} · ${i18n.html("results.transfers", { count: itinerary.transfers })}</span>
    </button>
    ${stationsLine(segment, itinerary)}<div class="chips">${chips}</div>
    ${longWaitWarning(itinerary)}${moduleWarnings(itinerary)}`;
  const choose = () => {
    if (segment.selected === itineraryIndex) return;
    segment.selected = itineraryIndex;
    renderResults();
    renderMap();
    searchFrom(segmentIndex + 1);
  };
  // The times row is the button (keyboard, screen readers); a click anywhere on the card
  // outside its own buttons and links chooses it too.
  card.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(".legs, .wait button, a")) choose();
  });
  const wait = longestWait(itinerary);
  if (wait?.overnight)
    card
      .querySelector(".wait")
      ?.appendChild(
        stopoverButton(wait.stop, segmentIndex, i18n.t("map.nightHere")),
      );
  if (isSelected) card.appendChild(legList(itinerary, segmentIndex));
  return card;
}

/**
 * Trains that do not suit an active module (e.g. flagged not wheelchair accessible), and
 * for the bike whether every train is declared to take bikes or some are to be checked.
 * @param {Itinerary} itinerary
 */
function moduleWarnings(itinerary) {
  const vehicleLegs = transitLegs(itinerary);
  const warnings = vehicleLegs.flatMap((leg) =>
    unsuitableFor(leg, activeModules).map(
      (module) =>
        `<div class="wait">${i18n.html(`modules.${module}.unsuitable`, { train: legLabel(leg, i18n) })}</div>`,
    ),
  );
  const statuses = TRAVEL_MODULES.filter(
    (module) => module.isConfirmed && activeModules.includes(module.id),
  ).flatMap((module) => {
    if (vehicleLegs.some((leg) => module.isUnsuitable?.(leg))) return [];
    const undeclared = undeclaredLegs(vehicleLegs, module.id);
    const text =
      undeclared.length === 0
        ? i18n.html(`modules.${module.id}.accepted`)
        : i18n.html(`modules.${module.id}.toCheck`, {
            trains: undeclared.map((leg) => legLabel(leg, i18n)).join(", "),
          });
    return [
      `<div class="module-status${undeclared.length === 0 ? " ok" : ""}"><span aria-hidden="true">${module.icon}</span> ${text}</div>`,
    ];
  });
  return warnings.join("") + statuses.join("");
}

/**
 * Actual stations of an itinerary when the segment starts or ends at a city "all
 * stations" (e.g. "Paris Gare de Lyon → Lyon Part-Dieu").
 * @param {Segment} segment
 * @param {Itinerary} itinerary
 */
function stationsLine(segment, itinerary) {
  if (!segment.from.stations?.length && !segment.to.stations?.length) return "";
  const vehicleLegs = transitLegs(itinerary);
  const first = vehicleLegs[0];
  const last = vehicleLegs[vehicleLegs.length - 1];
  if (!first || !last) return "";
  return `<div class="stations"><bdi>${escapeHtml(first.from.name)}</bdi> ${arrow()} <bdi>${escapeHtml(last.to.name)}</bdi></div>`;
}

/** @param {Itinerary} itinerary */
function longWaitWarning(itinerary) {
  const wait = longestWait(itinerary);
  if (!wait) return "";
  // A night on a platform: say so, a button next to it offers a night in town.
  const text = i18n.html(
    wait.overnight ? "results.nightWait" : "results.longWait",
    {
      duration: formatDuration(wait.durationMs, i18n),
      station: wait.station,
    },
  );
  return `<div class="wait"><span>${text}</span></div>`;
}

/**
 * Button that turns a station into a night stopover.
 * @param {StopPoint} stop
 * @param {number} segmentIndex
 * @param {string} [text]
 */
function stopoverButton(stop, segmentIndex, text) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn small night";
  button.textContent = text || i18n.t("results.stopoverHere");
  button.title = i18n.t("results.addStopoverTitle", { name: stop.name });
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    addStopoverFromResult(stop, segmentIndex);
  });
  return button;
}

/**
 * @param {StopPoint} stop
 * @param {number} segmentIndex
 */
function addStopoverFromResult(stop, segmentIndex) {
  /** @type {Place} */
  const place = {
    id: stop.stopId ?? "",
    name: stop.name,
    lat: stop.lat,
    lon: stop.lon,
    tz: stop.tz,
  };
  insertStopover(segmentIndex + 1, place, nightStay());
  toast(i18n.t("results.nightAdded", { name: stop.name }));
  searchFrom(segmentIndex);
}

/**
 * Detailed legs of the chosen itinerary.
 * @param {Itinerary} itinerary
 * @param {number} segmentIndex
 */
function legList(itinerary, segmentIndex) {
  const list = document.createElement("ul");
  list.className = "legs";
  const vehicleLegs = transitLegs(itinerary);
  itinerary.legs.forEach((leg) => {
    if (leg.mode === "WALK") {
      const minutes = Math.round(leg.duration / 60);
      if (minutes >= MIN_LISTED_WALK_MINUTES) {
        const walk = document.createElement("li");
        walk.className = "walk";
        walk.textContent = i18n.t("results.walk", {
          minutes,
          station: leg.to.name,
        });
        list.appendChild(walk);
      }
      return;
    }
    const item = document.createElement("li");
    item.className = "leg";
    const details = [
      `<bdi>${escapeHtml(legLabel(leg, i18n))}</bdi>`,
      leg.agencyName ? operatorHtml(leg, leg.agencyName) : "",
      leg.reservation === "COMPULSORY"
        ? escapeHtml(i18n.t("results.reservationRequired"))
        : "",
      leg.realTime ? escapeHtml(i18n.t("results.realTime")) : "",
    ]
      .filter(Boolean)
      .join(" · ");
    item.innerHTML = `
      <div class="t">${timeHtml(leg.startTime, timeZoneOf(leg.from))}</div>
      <div class="s"><b><bdi>${escapeHtml(leg.from.name)}</bdi></b></div>
      <div></div>
      <div class="train"><i style="background:var(--m-${modeFamily(leg.mode)})"></i>${details}</div>
      <div></div><div class="inter"></div>
      <div class="t">${timeHtml(leg.endTime, timeZoneOf(leg.to))}</div>
      <div class="s stopline"><b><bdi>${escapeHtml(leg.to.name)}</bdi></b></div>`;
    const intermediate = /** @type {HTMLElement} */ (
      item.querySelector(".inter")
    );
    const stops = leg.intermediateStops ?? [];
    if (stops.length) {
      const disclosure = document.createElement("details");
      disclosure.innerHTML = `<summary>${i18n.html("results.stops", { count: stops.length })}</summary><ul></ul>`;
      const stopList = /** @type {HTMLUListElement} */ (
        disclosure.querySelector("ul")
      );
      stops.forEach((stop) => {
        const row = document.createElement("li");
        const time = stop.arrival || stop.departure;
        row.innerHTML = `<span>${time ? timeHtml(time, timeZoneOf(stop)) + " " : ""}<bdi>${escapeHtml(stop.name)}</bdi></span>`;
        row.appendChild(
          stopoverButton(stop, segmentIndex, i18n.t("results.stopover")),
        );
        stopList.appendChild(row);
      });
      intermediate.appendChild(disclosure);
    }
    const isLastVehicle = leg === vehicleLegs[vehicleLegs.length - 1];
    if (!isLastVehicle) {
      /** @type {HTMLElement} */ (item.querySelector(".stopline")).appendChild(
        stopoverButton(leg.to, segmentIndex),
      );
    }
    list.appendChild(item);
  });
  return list;
}

function renderResults() {
  const root = byId("results");
  root.innerHTML = "";
  segments.forEach((segment, index) => {
    if (!segment) return;
    const box = document.createElement("section");
    box.className = "seg";
    const departure = localParts(segment.departureMs, timeZoneOf(segment.from));
    const segmentNumber =
      segments.length > 1 || places.length > 2
        ? i18n.html("results.segment", { number: index + 1 }) + " · "
        : "";
    const when = i18n.html("results.from", {
      day: formatDayWithoutWeekday(departure.date, i18n.language),
      time: departure.time,
    });
    box.innerHTML = `<div class="seg-h"><h2><bdi>${escapeHtml(segment.from.name)}</bdi> ${arrow()} <bdi>${escapeHtml(segment.to.name)}</bdi></h2>
      <span class="label">${segmentNumber}${when}</span></div>`;
    if (segment.loading) {
      const loading = document.createElement("div");
      loading.className = "empty";
      loading.innerHTML =
        '<span class="spinner"></span>' + i18n.html("results.loading");
      box.appendChild(loading);
    } else if (segment.error) {
      const error = document.createElement("div");
      error.className = "status err";
      error.textContent = i18n.t(segment.error.key, segment.error.params);
      box.appendChild(error);
    } else {
      const list = document.createElement("div");
      list.className = "itins";
      (segment.itineraries ?? []).forEach((_, itineraryIndex) =>
        list.appendChild(itineraryCard(segment, index, itineraryIndex)),
      );
      if (segment.options && segment.options.length > 1)
        box.appendChild(choicesComparison(index, segment));
      box.appendChild(list);
    }
    root.appendChild(box);
  });
  renderTimeline();
  // Operators of the new results become suggestions in "Avoid operators".
  renderAvoided();
}

/* ---------- Day-by-day timeline ---------- */

function renderTimeline() {
  const box = byId("frise");
  const complete =
    segments.length === places.length - 1 &&
    segments.every((segment) => segment?.itineraries?.length);
  if (!complete) {
    box.hidden = true;
    return;
  }
  const chosen = segments.map(
    (segment) =>
      /** @type {Itinerary[]} */ (segment.itineraries)[segment.selected],
  );
  const start = Date.parse(chosen[0].startTime);
  const end = Date.parse(chosen[chosen.length - 1].endTime);
  const trainCount = chosen.reduce(
    (total, itinerary) => total + transitLegs(itinerary).length,
    0,
  );
  const nightCount = stays.filter((stay) => stay.type === "nuit").length;
  /** @type {Map<string, { time: string, html: string, sleep?: boolean }[]>} */
  const days = new Map();
  /**
   * @param {string} date
   * @param {{ time: string, html: string, sleep?: boolean }} row
   */
  const addRow = (date, row) => {
    const rows = days.get(date) ?? [];
    rows.push(row);
    days.set(date, rows);
  };
  chosen.forEach((itinerary, index) => {
    transitLegs(itinerary).forEach((leg) => {
      const departure = localParts(
        Date.parse(leg.startTime),
        timeZoneOf(leg.from),
      );
      const arrivalZone = timeZoneOf(leg.to);
      const nextDay =
        calendarDaysBetween(leg.startTime, leg.endTime, arrivalZone) > 0;
      addRow(departure.date, {
        time: `<bdi>${departure.time}</bdi> ${arrow()} ${timeHtml(leg.endTime, arrivalZone)}${nextDay ? "⁺¹" : ""}`,
        html: `<bdi>${escapeHtml(leg.from.name)}</bdi> ${arrow()} <b><bdi>${escapeHtml(leg.to.name)}</bdi></b> <span style="color:var(--muted)"><bdi>${escapeHtml(legLabel(leg, i18n))}</bdi></span>`,
      });
    });
    if (index < chosen.length - 1) {
      const stay = stays[index];
      const place = /** @type {Place} */ (places[index + 1]);
      const arrival = Date.parse(itinerary.endTime);
      const nextDeparture = Date.parse(chosen[index + 1].startTime);
      const date = localParts(arrival, timeZoneOf(place)).date;
      const params = {
        place: place.name,
        duration: formatDuration(nextDeparture - arrival, i18n),
      };
      if (stay.type === "nuit") {
        addRow(date, {
          sleep: true,
          time: i18n.html("timeline.night"),
          html: i18n.html("timeline.nightAt", params),
        });
      } else if (stay.min > 0) {
        addRow(date, {
          sleep: true,
          time: i18n.html("timeline.break"),
          html: i18n.html("timeline.breakAt", params),
        });
      }
    }
  });
  const nights = nightCount
    ? `<span>${i18n.html("timeline.nights", { count: nightCount })}</span>`
    : "";
  let html = `<div class="label">${i18n.html("timeline.title")}</div>
    <div class="summary"><span>${i18n.html("timeline.doorToDoor", { duration: formatDuration(end - start, i18n) })}</span><span>${i18n.html("timeline.trains", { count: trainCount })}</span>${nights}</div>`;
  html += carbonLine(chosen);
  for (const [date, rows] of days) {
    const items = rows
      .map(
        (row) =>
          `<li class="${row.sleep ? "sleep" : ""}"><span class="t">${row.time}</span><span>${row.html}</span></li>`,
      )
      .join("");
    html += `<div class="day"><h3>${escapeHtml(formatDay(date, i18n.language))}</h3><ol>${items}</ol></div>`;
  }
  html += `<div class="actions"><button class="btn small" type="button" id="save">${i18n.html("timeline.save")}</button><button class="btn small" type="button" id="share">${i18n.html("timeline.share")}</button><button class="btn small" type="button" id="calendar">${i18n.html("timeline.calendar")}</button></div>`;
  box.innerHTML = html;
  box.hidden = false;
  byId("save").addEventListener("click", saveJourney);
  byId("share").addEventListener("click", shareJourney);
  byId("calendar").addEventListener("click", () => downloadCalendar(chosen));
}

/**
 * One discreet line comparing the journey's emissions by train, plane and car.
 * @param {Itinerary[]} chosen
 */
function carbonLine(chosen) {
  const carbon = journeyCarbon(chosen);
  if (!carbon) return "";
  const kilograms = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 0,
  });
  /** @param {number} value Small values keep one decimal: "2.5", not "3". */
  const format = (value) =>
    value < 10
      ? new Intl.NumberFormat(i18n.language, {
          maximumFractionDigits: 1,
        }).format(value)
      : kilograms.format(value);
  const title = escapeHtml(i18n.t("timeline.carbonSource"));
  return `<div class="carbon" title="${title}">${i18n.html("timeline.carbon", {
    train: format(carbon.trainKg),
    plane: format(carbon.planeKg),
    car: format(carbon.carKg),
  })}</div>`;
}

/**
 * Downloads the journey as an .ics file: phones and computers open it with their
 * calendar app. Nothing leaves the device.
 * @param {Itinerary[]} chosen Selected itinerary of each segment.
 */
function downloadCalendar(chosen) {
  const events = calendarEvents(
    chosen,
    /** @type {Place[]} */ (places),
    stays,
    {
      train: (leg) => legLabel(leg, i18n),
      night: (place) => i18n.t("calendar.nightAt", { place }),
      pause: (place) => i18n.t("calendar.breakAt", { place }),
    },
  );
  const file = new Blob([toIcs(events, Date.now())], {
    type: "text/calendar;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `escale-${chosen[0].startTime.slice(0, 10)}.ics`;
  link.click();
  // Revoked after the click has started the download.
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

/** Redraws the map; called after every change of places, so it also updates the clear link. */
function renderMap() {
  byId("clearJourney").hidden = journeyIsEmpty();
  journeyMap.render(segments, places);
}

function renderAll() {
  renderRoute();
  renderResults();
  renderMap();
}

/* ---------- Saving and sharing ---------- */

/** @returns {SavedJourney} */
function snapshot() {
  return {
    v: 1,
    points: places,
    stays,
    date: inputById("date").value,
    time: inputById("time").value,
    opts: searchOptions(),
    sel: segments.map(
      (segment) => segment?.itineraries?.[segment.selected]?.startTime ?? null,
    ),
  };
}

/**
 * @param {SavedJourney} journey
 * @param {boolean} searchNow
 */
function restore(journey, searchNow) {
  places = journey.points;
  stays = journey.stays;
  inputById("date").value = journey.date;
  inputById("time").value = journey.time;
  if (journey.opts) {
    inputById("trainOnly").checked = journey.opts.trainOnly;
    inputById("minTransfer").value = String(journey.opts.minTransfer);
    inputById("maxTransfers").value = String(journey.opts.maxTransfers);
    // Keep the modules this device needs (e.g. wheelchair) even if the link lacks them.
    activeModules = normaliseModules([
      ...readModulePreference(),
      ...(journey.opts.modules ?? []),
    ]);
    minTransferChosenByUser =
      journey.opts.minTransfer !==
      suggestedMinTransfer({
        current: 0,
        chosenByUser: false,
        active: activeModules,
      });
    renderModules();
  }
  segments = [];
  renderAll();
  offlineCopy = journey.trips
    ? {
        trips: journey.trips,
        saved: journey.saved ?? Date.now(),
        key: journeyKey(),
      }
    : null;
  if (offlineCopy && !navigator.onLine) {
    showOfflineCopy();
    return;
  }
  if (searchNow && places.every(Boolean)) searchFrom(0);
}

/** Whether the journey has anything the traveller entered. */
const journeyIsEmpty = () =>
  places.every((place) => !place) && places.length === 2;

/**
 * Starts a new journey: stations, stopovers and results are cleared (date, time and
 * options stay). A toast offers to undo, since a tap on the logo is easy to make.
 */
function resetJourney() {
  if (journeyIsEmpty()) return;
  const previous = snapshot();
  const hadResults = segments.length > 0;
  searchRun++; // Answers of a search still running are ignored.
  places = [null, null];
  stays = [];
  segments = [];
  renderAll();
  setStatus("status.welcome");
  // A shared link would bring the old journey back on reload.
  history.replaceState(null, "", location.pathname);
  toast(i18n.t("actions.cleared"), {
    label: i18n.t("actions.undo"),
    run: () => restore(previous, hadResults),
  });
}

function saveJourney() {
  const journey = snapshot();
  journey.name = /** @type {Place[]} */ (places)
    .map((place) => place.name.split(/[ ,(]/)[0])
    .join(" → ");
  journey.saved = Date.now();
  // The chosen trains travel with the journey, to show it without a connection.
  const complete =
    segments.length === places.length - 1 &&
    segments.every((segment) => segment?.itineraries?.length);
  if (complete)
    journey.trips = segments.map(
      (segment) =>
        /** @type {Itinerary[]} */ (segment.itineraries)[segment.selected],
    );
  const others = readSavedJourneys().filter(
    (saved) => saved.name !== journey.name || saved.date !== journey.date,
  );
  const stored = writeSavedJourneys([journey, ...others]);
  toast(i18n.t(stored ? "saved.stored" : "saved.failed"));
  renderSavedJourneys();
}

function renderSavedJourneys() {
  const root = byId("saved");
  const journeys = readSavedJourneys();
  root.innerHTML = journeys.length
    ? ""
    : `<div class="empty">${i18n.html("saved.empty")}</div>`;
  journeys.forEach((journey, index) => {
    const row = document.createElement("div");
    row.className = "saved-item";
    row.innerHTML = `<button class="link" type="button" dir="auto">${escapeHtml(journey.name)}</button><span class="meta"><bdi>${escapeHtml(journey.date)}</bdi></span>`;
    const remove = document.createElement("button");
    remove.className = "icon-btn";
    remove.type = "button";
    remove.textContent = "✕";
    remove.title = i18n.t("saved.delete");
    remove.setAttribute(
      "aria-label",
      i18n.t("saved.deleteNamed", { name: journey.name ?? "" }),
    );
    remove.addEventListener("click", () => {
      const remaining = readSavedJourneys();
      remaining.splice(index, 1);
      writeSavedJourneys(remaining);
      renderSavedJourneys();
    });
    /** @type {HTMLButtonElement} */ (
      row.querySelector(".link")
    ).addEventListener("click", () => {
      restore(journey, true);
      byId("panel").scrollTo({ top: 0, behavior: "smooth" });
    });
    row.appendChild(remove);
    root.appendChild(row);
  });
}

async function shareJourney() {
  const journey = snapshot();
  delete journey.sel;
  const url =
    location.origin + location.pathname + "?v=" + encodeJourney(journey);
  try {
    await navigator.clipboard.writeText(url);
    toast(i18n.t("share.copied"));
  } catch {
    // Clipboard refused (permissions, old browser): let the user copy by hand.
    prompt(i18n.t("share.prompt"), url);
  }
}

/* ---------- Travel modules (options) ---------- */

/** Checkboxes in the options and the summary under the search button. */
function renderModules() {
  const fieldset = byId("modules");
  fieldset.querySelectorAll(".module").forEach((element) => element.remove());
  for (const module of TRAVEL_MODULES) {
    const isOn = activeModules.includes(module.id);
    const row = document.createElement("div");
    row.className = "module";
    row.innerHTML = `<label><input type="checkbox" value="${module.id}" ${isOn ? "checked" : ""}> <span aria-hidden="true">${module.icon}</span> ${i18n.html(`modules.${module.id}.label`)}</label>
      <p class="hint" ${isOn ? "" : "hidden"}>${i18n.html(`modules.${module.id}.notice`)}</p>`;
    /** @type {HTMLInputElement} */ (
      row.querySelector("input")
    ).addEventListener("change", (event) => {
      const input = /** @type {HTMLInputElement} */ (event.target);
      setModule(module.id, input.checked);
    });
    fieldset.appendChild(row);
  }
  const summary = byId("activeModules");
  summary.hidden = activeModules.length === 0 && avoidedOperators.length === 0;
  summary.innerHTML = [
    ...TRAVEL_MODULES.filter((module) => activeModules.includes(module.id)).map(
      (module) =>
        `<span aria-hidden="true">${module.icon}</span> ${i18n.html(`modules.${module.id}.label`)}`,
    ),
    ...(avoidedOperators.length
      ? [
          i18n.html("preferences.avoidSummary", {
            operators: avoidedOperators.join(", "),
          }),
        ]
      : []),
  ].join(" · ");
  summary.title = i18n.t("modules.edit");
}

/**
 * @param {import("./modules.js").ModuleId} id
 * @param {boolean} isOn
 */
function setModule(id, isOn) {
  activeModules = normaliseModules(
    isOn
      ? [...activeModules, id]
      : activeModules.filter((active) => active !== id),
  );
  writeModulePreference(activeModules);
  const minTransfer = inputById("minTransfer");
  minTransfer.value = String(
    suggestedMinTransfer({
      current: +minTransfer.value || 0,
      chosenByUser: minTransferChosenByUser,
      active: activeModules,
    }),
  );
  renderModules();
  invalidateFrom(0);
}

/* ---------- Language ---------- */

function setUpLanguagePicker() {
  const picker = /** @type {HTMLSelectElement} */ (byId("language"));
  picker.innerHTML = LANGUAGES.map(
    (language) =>
      `<option value="${language.code}" lang="${language.code}">${escapeHtml(language.name)}</option>`,
  ).join("");
  picker.value = i18n.language;
  picker.addEventListener("change", async () => {
    saveLanguage(picker.value);
    i18n = await loadTranslator(picker.value);
    translatePage(i18n);
    renderModules();
    renderAll();
    renderSavedJourneys();
    renderStatus();
  });
}

/* ---------- Start ---------- */

byId("addStop").addEventListener("click", () => {
  insertStopover(places.length - 1, null, nightStay());
  document.getElementById("pt-" + (places.length - 2))?.focus();
});
byId("search").addEventListener("click", () => searchFrom(0));
inputById("avoidInput").addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  const input = /** @type {HTMLInputElement} */ (event.target);
  setAvoided(addAvoided(avoidedOperators, input.value));
  input.value = "";
});
// Choosing a suggested operator from the list adds it at once.
inputById("avoidInput").addEventListener("change", (event) => {
  const input = /** @type {HTMLInputElement} */ (event.target);
  if (!input.value.trim()) return;
  setAvoided(addAvoided(avoidedOperators, input.value));
  input.value = "";
});
inputById("minTransfer").addEventListener("input", () => {
  minTransferChosenByUser = true;
});
byId("activeModules").addEventListener("click", () => {
  const options = /** @type {HTMLDetailsElement} */ (
    document.querySelector("details.opts")
  );
  options.open = true;
  byId("modules").scrollIntoView({ behavior: "smooth", block: "center" });
});
byId("clearJourney").addEventListener("click", resetJourney);
byId("home").addEventListener("click", (event) => {
  // The link reloads the app without JavaScript; with it, no reload is needed.
  event.preventDefault();
  resetJourney();
});
byId("swap").addEventListener("click", () => {
  places.reverse();
  stays = stays.slice().reverse();
  segments = [];
  renderAll();
});
["trainOnly", "minTransfer", "maxTransfers", "date", "time"].forEach((id) =>
  byId(id).addEventListener("change", () => invalidateFrom(0)),
);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  journeyMap.applyTheme();
  renderMap();
});

function start() {
  translatePage(i18n);
  setUpLanguagePicker();
  setUpAboutBox();
  setUpCoverageBox();
  byId("version").textContent = `v${VERSION}`;
  renderAvoided();
  inputById("minTransfer").value = String(
    suggestedMinTransfer({
      current: 0,
      chosenByUser: false,
      active: activeModules,
    }),
  );
  renderModules();
  inputById("date").value = addDays(
    localParts(Date.now(), HOME_TIME_ZONE).date,
    1,
  );
  inputById("time").value = DEFAULT_DEPARTURE_TIME;
  const shared = new URLSearchParams(location.search).get("v");
  if (shared) {
    try {
      restore(parseJourney(decodeJourney(shared)), true);
      renderSavedJourneys();
      return;
    } catch {
      // Unreadable or tampered link: start from an empty journey, with the error visible.
      setStatus("status.badLink", {}, true);
      renderAll();
      renderSavedJourneys();
      return;
    }
  }
  renderAll();
  renderSavedJourneys();
  setStatus("status.welcome");
}

/** "About and credits" box: a native dialog, closed by its button, Escape or a click outside. */
function setUpAboutBox() {
  const dialog = /** @type {HTMLDialogElement} */ (byId("about"));
  byId("openAbout").addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

/**
 * "Covered countries" box: a map and the list, built on first opening from two local data
 * files (see `npm run coverage`).
 */
function setUpCoverageBox() {
  const dialog = /** @type {HTMLDialogElement} */ (byId("coverage"));
  /** @type {Promise<void> | null} */
  let built = null;
  byId("openCoverage").addEventListener("click", () => {
    dialog.showModal();
    built ??= buildCoverageBox().catch((error) => {
      built = null;
      byId("coverageList").textContent = i18n.t("coverage.unavailable");
      console.warn("Coverage data unavailable", error);
    });
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

async function buildCoverageBox() {
  const [coverage, outlines] = await Promise.all(
    ["data/coverage.json", "data/countries.json"].map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return response.json();
    }),
  );
  /** @type {string[]} */
  const codes = coverage.countries;
  createCoverageMap(byId("coverageMap"), outlines, new Set(codes));
  byId("coverageList").textContent = countryNames(codes, i18n.language)
    .map((country) => country.name)
    .join(", ");
  byId("coverageUpdated").textContent = i18n.t("coverage.updated", {
    date: new Intl.DateTimeFormat(i18n.language, { dateStyle: "long" }).format(
      new Date(coverage.generated),
    ),
  });
}

start();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  // Without a service worker the app still works online; nothing to report to the user.
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

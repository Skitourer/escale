/** Escale user interface: journey form, chained search segment by segment, results. */

import { ApiError, searchItineraries, searchStations } from "./api.js";
import { byId, escapeHtml, inputById, toast } from "./dom.js";
import {
  LANGUAGE,
  formatDay,
  formatDayWithoutWeekday,
  formatDuration,
  legLabel,
} from "./format.js";
import {
  bestItineraryIndex,
  longestWait,
  modeFamily,
  shortTrainName,
  transitLegs,
} from "./itinerary.js";
import { createJourneyMap } from "./map.js";
import { parseJourney } from "./journey.js";
import { decodeJourney, encodeJourney } from "./share.js";
import { readSavedJourneys, writeSavedJourneys } from "./storage.js";
import {
  addDays,
  calendarDaysBetween,
  departureAfterStay,
  localParts,
  localTime,
  zonedToUtc,
} from "./time.js";

/** @typedef {import("./types.js").Place} Place */
/** @typedef {import("./types.js").Stay} Stay */
/** @typedef {import("./types.js").StopPoint} StopPoint */
/** @typedef {import("./types.js").Itinerary} Itinerary */
/** @typedef {import("./types.js").Leg} Leg */
/** @typedef {import("./types.js").SearchOptions} SearchOptions */
/** @typedef {import("./journey.js").SavedJourney} SavedJourney */

/**
 * @typedef {object} Segment
 * @property {Place} from
 * @property {Place} to
 * @property {number} departureMs
 * @property {Itinerary[] | null} itineraries
 * @property {number} selected Index of the chosen itinerary.
 * @property {boolean} loading
 * @property {string} [error]
 */

const HOME_TIME_ZONE =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
const DEFAULT_DEPARTURE_TIME = "07:00";
const DEFAULT_NIGHT_DEPARTURE = "08:00";
const SUGGESTION_DELAY_MS = 250;
const MIN_QUERY_LENGTH = 2;
/** Walks shorter than this are not listed. */
const MIN_LISTED_WALK_MINUTES = 3;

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

/** @param {Place | StopPoint | null | undefined} place */
const timeZoneOf = (place) => place?.tz || HOME_TIME_ZONE;

const journeyMap = createJourneyMap("map", stopoverButton);

/* ---------- Station input ---------- */

/** @param {number} index */
function stationField(index) {
  const wrapper = document.createElement("div");
  wrapper.className = "field";
  const place = places[index];
  const isFirst = index === 0;
  const isLast = index === places.length - 1;
  const placeholder = isFirst
    ? "Gare de départ"
    : isLast
      ? "Gare d'arrivée"
      : "Ville étape";
  wrapper.innerHTML = `<input type="text" id="pt-${index}" autocomplete="off" spellcheck="false" placeholder="${placeholder}" aria-label="${placeholder}" value="${escapeHtml(place ? place.name : "")}">`;
  const input = /** @type {HTMLInputElement} */ (
    wrapper.querySelector("input")
  );
  /** @type {AbortController | null} */
  let pendingRequest = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let typingTimer;
  /** @type {HTMLUListElement | null} */
  let list = null;
  /** @type {import("./types.js").GeocodeMatch[]} */
  let suggestions = [];
  let active = -1;

  const close = () => {
    list?.remove();
    list = null;
    active = -1;
  };
  /** @param {import("./types.js").GeocodeMatch} match */
  const choose = (match) => {
    places[index] = {
      id: match.id,
      name: match.name,
      lat: match.lat,
      lon: match.lon,
      tz: match.tz,
      country: match.country,
    };
    input.value = match.name;
    close();
    invalidateFrom(Math.max(0, index - 1));
    renderMap();
  };
  const show = () => {
    close();
    if (suggestions.length === 0) return;
    const listElement = document.createElement("ul");
    listElement.className = "suggest";
    listElement.setAttribute("role", "listbox");
    suggestions.forEach((match, matchIndex) => {
      const item = document.createElement("li");
      item.setAttribute("role", "option");
      if (matchIndex === active) item.className = "on";
      const area =
        (match.areas || []).find((candidate) => candidate.default)?.name || "";
      const where = [area !== match.name ? area : "", match.country]
        .filter(Boolean)
        .join(" · ");
      item.innerHTML = `<span>${escapeHtml(match.name)}</span><small>${escapeHtml(where)}</small>`;
      item.addEventListener("mousedown", (event) => {
        event.preventDefault();
        choose(match);
      });
      listElement.appendChild(item);
    });
    wrapper.appendChild(listElement);
    list = listElement;
  };
  input.addEventListener("input", () => {
    clearTimeout(typingTimer);
    const query = input.value.trim();
    if (query.length < MIN_QUERY_LENGTH) {
      suggestions = [];
      close();
      return;
    }
    typingTimer = setTimeout(async () => {
      pendingRequest?.abort();
      pendingRequest = new AbortController();
      try {
        suggestions = await searchStations(
          query,
          LANGUAGE,
          pendingRequest.signal,
        );
        active = -1;
        show();
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        setStatus(errorMessage(error), true);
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
      choose(suggestions[active]);
      event.preventDefault();
    } else if (event.key === "Escape") close();
  });
  // Delay so that a click on a suggestion is handled before the list disappears.
  input.addEventListener("blur", () => setTimeout(close, 150));
  return wrapper;
}

/**
 * Stay selector of the stopover at places[index].
 * @param {number} index
 */
function stayControl(index) {
  const stay = stays[index - 1];
  const box = document.createElement("div");
  box.className = "stay";
  box.innerHTML = `
    <select id="stay-${index}" aria-label="Type d'arrêt">
      <option value="nuit">Nuit sur place</option>
      <option value="120">Pause 2 h</option>
      <option value="240">Pause 4 h</option>
      <option value="480">Pause 8 h</option>
      <option value="1440">24 h</option>
      <option value="0">Simple passage</option>
    </select>
    <span ${stay.type === "nuit" ? "" : "hidden"}>départ le lendemain à <input type="time" id="stay-dep-${index}" value="${escapeHtml(stay.type === "nuit" ? stay.dep : DEFAULT_NIGHT_DEPARTURE)}"></span>`;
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
      remove.title = "Retirer cette étape";
      remove.setAttribute("aria-label", "Retirer cette étape");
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

/** @param {unknown} error */
function errorMessage(error) {
  if (error instanceof ApiError) {
    return error.operation === "geocode"
      ? `Recherche de gare indisponible (${error.status})`
      : `Le calcul d'itinéraire a échoué (${error.status})`;
  }
  return error instanceof Error ? error.message : "Erreur réseau";
}

/** @param {number} start Index of the first segment to (re)compute. */
async function searchFrom(start) {
  if (places.some((place) => !place)) {
    setStatus(
      "Choisissez une gare dans la liste pour chaque point du voyage.",
      true,
    );
    return;
  }
  const chosenPlaces = /** @type {Place[]} */ (places);
  if (!inputById("date").value) {
    setStatus("Indiquez une date de départ.", true);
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
      `<span class="spinner"></span>Recherche ${escapeHtml(from.name)} → ${escapeHtml(to.name)}…`,
    );
    try {
      const itineraries = await searchItineraries({
        fromId: from.id,
        toId: to.id,
        departureMs,
        options,
        language: LANGUAGE,
      });
      if (run !== searchRun) return;
      segments[index] = {
        ...segments[index],
        itineraries,
        selected: itineraries.length ? bestItineraryIndex(itineraries) : 0,
        loading: false,
      };
      if (itineraries.length === 0) {
        segments[index].error =
          "Aucun trajet trouvé sur ce tronçon. Essayez une autre heure, une étape intermédiaire ou d'autoriser les cars.";
        renderResults();
        renderMap();
        setStatus("");
        return;
      }
    } catch (error) {
      if (run !== searchRun) return;
      segments[index] = {
        ...segments[index],
        loading: false,
        error: errorMessage(error),
      };
      renderResults();
      setStatus(
        "Le service d'horaires ne répond pas. Vérifiez la connexion et relancez.",
        true,
      );
      return;
    }
    renderResults();
    renderMap();
  }
  if (run === searchRun) setStatus("");
}

/* ---------- Results ---------- */

/**
 * @param {string} html Trusted HTML (dynamic parts already escaped).
 * @param {boolean} [isError]
 */
function setStatus(html, isError) {
  const status = byId("status");
  status.className = "status" + (isError ? " err" : "");
  status.innerHTML = html || "";
}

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
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-pressed", String(isSelected));
  const chips = transitLegs(itinerary)
    .map(
      (leg) =>
        `<span class="chip ${modeFamily(leg.mode)}">${escapeHtml(shortTrainName(legLabel(leg)))}</span>`,
    )
    .join("");
  const duration = formatDuration(
    Date.parse(itinerary.endTime) - Date.parse(itinerary.startTime),
  );
  card.innerHTML = `
    <div class="it-top">
      <span class="times">${localTime(itinerary.startTime, departureZone)} → ${localTime(itinerary.endTime, arrivalZone)}${extraDays > 0 ? `<sup>+${extraDays}</sup>` : ""}</span>
      <span class="meta">${duration} · ${itinerary.transfers} corresp.</span>
    </div>
    <div class="chips">${chips}</div>
    ${longWaitWarning(itinerary)}`;
  const choose = () => {
    if (segment.selected === itineraryIndex) return;
    segment.selected = itineraryIndex;
    renderResults();
    renderMap();
    searchFrom(segmentIndex + 1);
  };
  card.addEventListener("click", (event) => {
    if (!(event.target instanceof Element && event.target.closest(".legs")))
      choose();
  });
  card.addEventListener("keydown", (event) => {
    if ((event.key === "Enter" || event.key === " ") && event.target === card) {
      event.preventDefault();
      choose();
    }
  });
  if (isSelected) card.appendChild(legList(itinerary, segmentIndex));
  return card;
}

/** @param {Itinerary} itinerary */
function longWaitWarning(itinerary) {
  const wait = longestWait(itinerary);
  if (!wait) return "";
  return `<div class="wait">Attente de ${formatDuration(wait.durationMs)} à ${escapeHtml(wait.station)} : une étape y serait peut-être plus confortable.</div>`;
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
  button.textContent = text || "Étape ici";
  button.title = "Ajouter " + stop.name + " comme étape";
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
  toast(`Nuit à ${stop.name} ajoutée`);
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
        walk.textContent = `À pied ${minutes} min jusqu'à ${leg.to.name}`;
        list.appendChild(walk);
      }
      return;
    }
    const item = document.createElement("li");
    item.className = "leg";
    const details = [
      escapeHtml(legLabel(leg)),
      leg.agencyName ? escapeHtml(leg.agencyName) : "",
      leg.reservation === "COMPULSORY" ? "réservation obligatoire" : "",
      leg.realTime ? "temps réel" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    item.innerHTML = `
      <div class="t">${localTime(leg.startTime, timeZoneOf(leg.from))}</div>
      <div class="s"><b>${escapeHtml(leg.from.name)}</b></div>
      <div></div>
      <div class="train"><i style="background:var(--m-${modeFamily(leg.mode)})"></i>${details}</div>
      <div></div><div class="inter"></div>
      <div class="t">${localTime(leg.endTime, timeZoneOf(leg.to))}</div>
      <div class="s stopline"><b>${escapeHtml(leg.to.name)}</b></div>`;
    const intermediate = /** @type {HTMLElement} */ (
      item.querySelector(".inter")
    );
    const stops = leg.intermediateStops ?? [];
    if (stops.length) {
      const disclosure = document.createElement("details");
      disclosure.innerHTML = `<summary>${stops.length} arrêt${stops.length > 1 ? "s" : ""}</summary><ul></ul>`;
      const stopList = /** @type {HTMLUListElement} */ (
        disclosure.querySelector("ul")
      );
      stops.forEach((stop) => {
        const row = document.createElement("li");
        const time = stop.arrival || stop.departure;
        row.innerHTML = `<span>${time ? localTime(time, timeZoneOf(stop)) + " " : ""}${escapeHtml(stop.name)}</span>`;
        row.appendChild(stopoverButton(stop, segmentIndex, "Étape"));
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
      segments.length > 1 || places.length > 2 ? `Tronçon ${index + 1} · ` : "";
    box.innerHTML = `<div class="seg-h"><h2>${escapeHtml(segment.from.name)} → ${escapeHtml(segment.to.name)}</h2>
      <span class="label">${segmentNumber}${escapeHtml(formatDayWithoutWeekday(departure.date))} dès ${departure.time}</span></div>`;
    if (segment.loading) {
      const loading = document.createElement("div");
      loading.className = "empty";
      loading.innerHTML = '<span class="spinner"></span>Recherche des trains…';
      box.appendChild(loading);
    } else if (segment.error) {
      const error = document.createElement("div");
      error.className = "status err";
      error.textContent = segment.error;
      box.appendChild(error);
    } else {
      const list = document.createElement("div");
      list.className = "itins";
      (segment.itineraries ?? []).forEach((_, itineraryIndex) =>
        list.appendChild(itineraryCard(segment, index, itineraryIndex)),
      );
      box.appendChild(list);
    }
    root.appendChild(box);
  });
  renderTimeline();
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
        time: `${departure.time} → ${localTime(leg.endTime, arrivalZone)}${nextDay ? "⁺¹" : ""}`,
        html: `${escapeHtml(leg.from.name)} → <b>${escapeHtml(leg.to.name)}</b> <span style="color:var(--muted)">${escapeHtml(legLabel(leg))}</span>`,
      });
    });
    if (index < chosen.length - 1) {
      const stay = stays[index];
      const place = /** @type {Place} */ (places[index + 1]);
      const arrival = Date.parse(itinerary.endTime);
      const nextDeparture = Date.parse(chosen[index + 1].startTime);
      const date = localParts(arrival, timeZoneOf(place)).date;
      const onSite = formatDuration(nextDeparture - arrival);
      if (stay.type === "nuit") {
        addRow(date, {
          sleep: true,
          time: "Nuit",
          html: `à <b>${escapeHtml(place.name)}</b> · ${onSite} sur place`,
        });
      } else if (stay.min > 0) {
        addRow(date, {
          sleep: true,
          time: "Pause",
          html: `à <b>${escapeHtml(place.name)}</b> · ${onSite}`,
        });
      }
    }
  });
  const nights = nightCount
    ? `<span><b>${nightCount}</b> nuit${nightCount > 1 ? "s" : ""} en étape</span>`
    : "";
  let html = `<div class="label">Votre voyage</div>
    <div class="summary"><span><b>${formatDuration(end - start)}</b> porte à porte</span><span><b>${trainCount}</b> trains</span>${nights}</div>`;
  for (const [date, rows] of days) {
    const items = rows
      .map(
        (row) =>
          `<li class="${row.sleep ? "sleep" : ""}"><span class="t">${row.time}</span><span>${row.html}</span></li>`,
      )
      .join("");
    html += `<div class="day"><h3>${escapeHtml(formatDay(date))}</h3><ol>${items}</ol></div>`;
  }
  html += `<div class="actions"><button class="btn small" type="button" id="save">Enregistrer ce voyage</button><button class="btn small" type="button" id="share">Copier le lien</button></div>`;
  box.innerHTML = html;
  box.hidden = false;
  byId("save").addEventListener("click", saveJourney);
  byId("share").addEventListener("click", shareJourney);
}

function renderMap() {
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
  }
  segments = [];
  renderAll();
  if (searchNow && places.every(Boolean)) searchFrom(0);
}

function saveJourney() {
  const journey = snapshot();
  journey.name = /** @type {Place[]} */ (places)
    .map((place) => place.name.split(/[ ,(]/)[0])
    .join(" → ");
  journey.saved = Date.now();
  const others = readSavedJourneys().filter(
    (saved) => saved.name !== journey.name || saved.date !== journey.date,
  );
  const stored = writeSavedJourneys([journey, ...others]);
  toast(
    stored
      ? "Voyage enregistré sur cet appareil"
      : "Impossible d'enregistrer : stockage du navigateur indisponible",
  );
  renderSavedJourneys();
}

function renderSavedJourneys() {
  const root = byId("saved");
  const journeys = readSavedJourneys();
  root.innerHTML = journeys.length
    ? ""
    : '<div class="empty">Aucun voyage enregistré. Après une recherche, « Enregistrer ce voyage » le garde sur ce téléphone.</div>';
  journeys.forEach((journey, index) => {
    const row = document.createElement("div");
    row.className = "saved-item";
    row.innerHTML = `<button class="link" type="button">${escapeHtml(journey.name)}</button><span class="meta">${escapeHtml(journey.date)}</span>`;
    const remove = document.createElement("button");
    remove.className = "icon-btn";
    remove.type = "button";
    remove.textContent = "✕";
    remove.title = "Supprimer";
    remove.setAttribute("aria-label", "Supprimer " + journey.name);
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
    toast("Lien copié");
  } catch {
    // Clipboard refused (permissions, old browser): let the user copy by hand.
    prompt("Copiez ce lien :", url);
  }
}

/* ---------- Start ---------- */

byId("addStop").addEventListener("click", () => {
  insertStopover(places.length - 1, null, nightStay());
  document.getElementById("pt-" + (places.length - 2))?.focus();
});
byId("search").addEventListener("click", () => searchFrom(0));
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
      // Unreadable or tampered link: show the example journey, but keep the error visible.
      showExample();
      setStatus("Le lien de voyage est illisible.", true);
      return;
    }
  }
  showExample();
  setStatus(
    "Exemple prêt : Montpellier → Varsovie. Lancez la recherche, puis touchez « Étape ici » sur une gare de correspondance pour y dormir.",
  );
}

/** Example on first launch: Montpellier → Warsaw, the test case of the prototype. */
function showExample() {
  places = [
    {
      id: "es-RENFE-Larga-Distancia-y-AVE_87173",
      name: "Montpellier Saint-Roch",
      lat: 43.6048,
      lon: 3.8805,
      tz: "Europe/Paris",
    },
    {
      id: "pl-PKP-Intercity_33605_parent",
      name: "Warszawa Centralna",
      lat: 52.2289,
      lon: 21.0031,
      tz: "Europe/Warsaw",
    },
  ];
  stays = [];
  renderAll();
  renderSavedJourneys();
}

start();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  // Without a service worker the app still works online; nothing to report to the user.
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

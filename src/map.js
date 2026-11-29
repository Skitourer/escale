/** Map of the journey (Leaflet, loaded as a global script from cdnjs). */

import { escapeHtml } from "./dom.js";
import { legLabel } from "./format.js";
import { decodePolyline, modeFamily, transitLegs } from "./itinerary.js";

/** @typedef {import("./types.js").Place} Place */
/** @typedef {import("./types.js").StopPoint} StopPoint */
/** @typedef {{ itineraries: import("./types.js").Itinerary[] | null, selected: number }} MapSegment */

const EUROPE_CENTER = /** @type {[number, number]} */ ([48.5, 9]);

/** @param {string} name */
function cssVariable(name) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

/** The whole world, as far as the Web Mercator projection goes. */
const WORLD_BOUNDS = /** @type {[[number, number], [number, number]]} */ ([
  [-85.05, -180],
  [85.05, 180],
]);

/**
 * Keeps one Earth on screen: the smallest zoom at which the world (256 px wide at zoom
 * 0, twice as wide at each level) still fills the map, and no panning beyond it.
 * @param {L.Map} map
 */
function keepOneWorld(map) {
  const fit = () => {
    const { x, y } = map.getSize();
    map.setMinZoom(Math.max(0, Math.ceil(Math.log2(Math.max(x, y) / 256))));
  };
  map.setMaxBounds(WORLD_BOUNDS);
  map.options.maxBoundsViscosity = 1;
  fit();
  map.on("resize", fit);
}

function prefersDark() {
  const theme = document.documentElement.dataset.theme;
  return (
    theme === "dark" ||
    (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

/** @typedef {"departure" | "arrival" | "stopover"} PointRole */

/** A rail track seen from above: two rails and sleepers. */
const RAILWAY_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 2v20M16 2v20M5 6h14M5 12h14M5 18h14"/></svg>';

/**
 * A button on the map showing or hiding railway lines (OpenRailwayMap tiles, a light
 * third-party service, so off by default). Its texts are translated with the page
 * (data-i18n attributes).
 * @param {L.Map} map
 * @param {{ read: () => boolean, write: (shown: boolean) => void }} preference
 */
function addRailwayToggle(map, preference) {
  const railways = L.tileLayer(
    "https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png",
    {
      maxZoom: 18,
      noWrap: true,
      className: "railway-tiles",
      attribution:
        '<a href="https://www.openrailwaymap.org/">OpenRailwayMap</a> (CC BY-SA)',
    },
  );
  const Toggle = L.Control.extend({
    onAdd() {
      const button = L.DomUtil.create("button", "railway-toggle");
      button.type = "button";
      button.innerHTML = `${RAILWAY_ICON}<span data-i18n="map.railways"></span>`;
      button.dataset.i18nTitle = "map.railwaysTitle";
      L.DomEvent.disableClickPropagation(button);
      /** @param {boolean} shown */
      const show = (shown) => {
        if (shown) railways.addTo(map);
        else railways.remove();
        button.setAttribute("aria-pressed", String(shown));
      };
      button.addEventListener("click", () => {
        const shown = !map.hasLayer(railways);
        show(shown);
        preference.write(shown);
      });
      show(preference.read());
      return button;
    },
  });
  new Toggle({ position: "topright" }).addTo(map);
}

/**
 * @param {string} elementId
 * @param {(stop: StopPoint, segmentIndex: number) => HTMLButtonElement} createStopoverButton
 * @param {() => import("./i18n.js").Translator} translator Current translator.
 * @param {(point: { lat: number, lon: number }, role: PointRole) => void} onPointChosen
 *   Called when the traveller picks a point of the map as departure, arrival or stopover.
 * @param {{ read: () => boolean, write: (shown: boolean) => void }} railwayPreference
 *   Whether the railway lines layer is shown, remembered on the device.
 */
export function createJourneyMap(
  elementId,
  createStopoverButton,
  translator,
  onPointChosen,
  railwayPreference,
) {
  const element = /** @type {HTMLElement} */ (
    document.getElementById(elementId)
  );
  const map = L.map(element, {
    zoomControl: true,
    attributionControl: true,
  }).setView(EUROPE_CENTER, 5);
  keepOneWorld(map);
  // OpenStreetMap standard tiles; in dark mode a CSS filter inverts them (CARTO now needs a key).
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    noWrap: true,
    // Only the base map is darkened in dark mode, not the railway lines over it.
    className: "base-tiles",
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  addRailwayToggle(map, railwayPreference);
  const layer = L.layerGroup().addTo(map);

  // A tap on the map offers its nearest station; nothing is requested before a choice,
  // so that a stray tap costs nothing.
  map.on("click", (event) => {
    const point = { lat: event.latlng.lat, lon: event.latlng.lng };
    const popup = document.createElement("div");
    popup.className = "map-pick";
    // Otherwise a click on a button reaches the map and opens the popup again.
    L.DomEvent.disableClickPropagation(popup);
    const title = document.createElement("div");
    title.textContent = translator().t("map.pickTitle");
    popup.appendChild(title);
    for (const [role, key] of /** @type {[PointRole, string][]} */ ([
      ["departure", "map.departHere"],
      ["arrival", "map.arriveHere"],
      ["stopover", "map.stopHere"],
    ])) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn small";
      button.textContent = translator().t(key);
      button.addEventListener("click", () => {
        map.closePopup();
        onPointChosen(point, role);
      });
      popup.appendChild(button);
    }
    L.popup().setLatLng(event.latlng).setContent(popup).openOn(map);
  });

  function applyTheme() {
    element.classList.toggle("dark-tiles", prefersDark());
  }
  applyTheme();

  /**
   * @param {MapSegment[]} segments
   * @param {(Place | null)[]} places
   */
  function render(segments, places) {
    layer.clearLayers();
    /** @type {[number, number][]} */
    const bounds = [];
    segments.forEach((segment, segmentIndex) => {
      if (!segment || !segment.itineraries || segment.itineraries.length === 0)
        return;
      const itinerary = segment.itineraries[segment.selected];
      itinerary.legs.forEach((leg) => {
        /** @type {[number, number][]} */
        const path = leg.legGeometry?.points
          ? decodePolyline(leg.legGeometry.points, leg.legGeometry.precision)
          : [
              [leg.from.lat, leg.from.lon],
              [leg.to.lat, leg.to.lon],
            ];
        if (path.length === 0) return;
        const walking = leg.mode === "WALK";
        const style = {
          color: walking
            ? cssVariable("--muted")
            : cssVariable("--m-" + modeFamily(leg.mode)),
          weight: walking ? 3 : 5,
          opacity: 0.9,
          ...(walking ? { dashArray: "4 6" } : {}),
        };
        L.polyline(path, style)
          // Leaflet renders tooltip strings as HTML.
          .bindTooltip(escapeHtml(legLabel(leg, translator())), {
            sticky: true,
          })
          .addTo(layer);
        bounds.push(...path);
      });
      // Transfer stations: a click offers to make them a stopover.
      transitLegs(itinerary)
        .slice(0, -1)
        .forEach((leg) => {
          const marker = L.marker([leg.to.lat, leg.to.lon], {
            title: leg.to.name,
            icon: L.divIcon({
              className: "",
              html: '<div class="map-xfer"></div>',
              iconSize: [10, 10],
              iconAnchor: [5, 5],
            }),
          }).addTo(layer);
          const popup = document.createElement("div");
          popup.innerHTML = `<b>${escapeHtml(leg.to.name)}</b><br><span style="color:var(--muted)">${escapeHtml(translator().t("map.transfer"))}</span><br>`;
          const button = createStopoverButton(leg.to, segmentIndex);
          button.textContent = translator().t("map.nightHere");
          button.addEventListener("click", () => map.closePopup());
          popup.appendChild(button);
          marker.bindPopup(popup);
        });
    });
    places.forEach((place, index) => {
      if (!place) return;
      const isEnd = index === 0 || index === places.length - 1;
      const label = isEnd ? (index === 0 ? "A" : "B") : String(index);
      L.marker([place.lat, place.lon], {
        icon: L.divIcon({
          className: "",
          html: `<div class="map-pin ${isEnd ? "end" : "stop"}">${label}</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
        zIndexOffset: 1000,
        // Leaflet makes markers buttons: they need a name for screen readers.
        title: place.name,
      })
        .bindTooltip(escapeHtml(place.name))
        .addTo(layer);
      bounds.push([place.lat, place.lon]);
    });
    if (bounds.length > 1)
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 9 });
    else if (bounds.length === 1) map.setView(bounds[0], 8);
  }

  return { render, applyTheme };
}

/** Europe, where Escale is meant for; the rest of the world is a pan away. */
const EUROPE_BOUNDS = /** @type {[[number, number], [number, number]]} */ ([
  [35, -11],
  [71, 40],
]);

/**
 * Overview map of the countries Transitous covers: outlines only, no tiles, so that
 * opening it costs no request beyond the two data files.
 * @param {HTMLElement} element
 * @param {GeoJSON.FeatureCollection} outlines Country outlines, `properties.code` set.
 * @param {Set<string>} covered Codes of covered countries.
 */
export function createCoverageMap(element, outlines, covered) {
  const map = L.map(element, { attributionControl: true });
  map.attributionControl.setPrefix(false);
  L.geoJSON(outlines, {
    attribution: "Natural Earth",
    style: (feature) => ({
      color: cssVariable("--surface"),
      weight: 0.6,
      fillOpacity: 1,
      fillColor: covered.has(String(feature?.properties?.code))
        ? cssVariable("--accent")
        : cssVariable("--line"),
    }),
  }).addTo(map);
  map.fitBounds(EUROPE_BOUNDS);
  keepOneWorld(map);
  return map;
}

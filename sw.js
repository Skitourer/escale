// Minimal service worker: keeps the interface available offline.
// Timetables (api.transitous.org) and map tiles always go through the network.
// The WebWorker lib types `self` as a generic worker; this file runs as a service worker.
const worker = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);
const CACHE = "escale-v14";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icons/apple-touch-icon.png",
  "./icons/mark.svg",
  "./src/api.js",
  "./src/app.js",
  "./src/calendar.js",
  "./src/cities.js",
  "./src/coverage.js",
  "./src/dom.js",
  "./src/format.js",
  "./src/i18n.js",
  "./src/itinerary.js",
  "./src/japanese.js",
  "./src/journey.js",
  "./src/locale.js",
  "./src/map.js",
  "./src/korean.js",
  "./src/modules.js",
  "./src/operators.js",
  "./src/share.js",
  "./src/station-names.js",
  "./src/storage.js",
  "./src/time.js",
  "./src/transliterate.js",
  "./src/types.js",
  "./data/coverage.json",
  "./data/countries.json",
  "./locales/en.json",
  "./locales/fr.json",
  "./locales/de.json",
  "./locales/es.json",
  "./locales/it.json",
  "./locales/pl.json",
  "./locales/nl.json",
  "./locales/pt.json",
  "./locales/ro.json",
  "./locales/cs.json",
  "./locales/sv.json",
  "./locales/el.json",
  "./locales/uk.json",
  "./locales/ar.json",
  "./locales/zh.json",
];

worker.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => worker.skipWaiting()),
  );
});

worker.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => worker.clients.claim()),
  );
});

worker.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Network first, cache as a fallback.
  e.respondWith(
    // Revalidate with the server: GitHub Pages lets browsers reuse files for 10 minutes,
    // which kept serving the previous version right after a deployment.
    fetch(e.request, { cache: "no-cache" })
      .then((r) => {
        const copy = r.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return r;
      })
      .catch(() =>
        caches.match(e.request).then((r) => r || caches.match("./index.html")),
      )
      // Offline with an empty cache: answer with a network error rather than undefined.
      .then((r) => r ?? Response.error()),
  );
});

// Service worker minimal : garde l'interface disponible hors connexion.
// Les horaires (api.transitous.org) et les tuiles de carte passent toujours par le réseau.
// The WebWorker lib types `self` as a generic worker; this file runs as a service worker.
const worker = /** @type {ServiceWorkerGlobalScope} */ (
  /** @type {unknown} */ (self)
);
const CACHE = "escale-v1";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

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
  // Réseau d'abord, cache en secours
  e.respondWith(
    fetch(e.request)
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

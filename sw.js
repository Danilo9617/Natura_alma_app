const CACHE_NAME = "natura-alma-v7";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./seed-data.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./src/main.js",
  "./src/utils.js",
  "./src/state.js",
  "./src/metrics.js",
  "./src/api.js",
  "./src/export.js",
  "./src/catalog-parser.js",
  "./src/pdf-reader.js",
  "./src/views.js",
  "./src/modals.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith("/api/") || e.request.method !== "GET") {
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const networkFetch = fetch(e.request)
        .then((res) => {
          if (res && res.status === 200 && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

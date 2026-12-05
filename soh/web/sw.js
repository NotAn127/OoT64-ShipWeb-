// Offline play for ShipWeb.
// Each site build gets its own cache (the workflow stamps the commit into VERSION), so the game's
// files always come from the same build. The core files are stored while installing, and the old
// build's cache is only removed once the new one is complete.
const VERSION = "__SHIPWEB_VERSION__";
const CACHE = "shipweb-" + VERSION;
const CORE = [
    "./",
    "soh.js",
    "soh.wasm",
    "soh.data",
    "extractor-worker.js",
    "soh-extractor.js",
    "soh-extractor.wasm",
    "gamepad-menu.js",
    "manifest.webmanifest",
    "fonts/OcarinaSans.woff2",
    "images/hyrule-blur.jpg",
    "images/zelda-logo.png",
    "images/soh-logo.png",
    "images/sm64-logo.png",
    "images/icons/icon-192.png",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(CORE.map((url) => new Request(url, { cache: "reload" }))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith("shipweb-") && k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET" || request.headers.has("range")) return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // The page itself: newest when online, the stored copy when offline
    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE).then((cache) => cache.put("./", copy));
                    }
                    return response;
                })
                .catch(() => caches.match("./", { cacheName: CACHE }).then((r) => r || caches.match(request)))
        );
        return;
    }

    // Everything else belongs to this build: stored copy first, otherwise download and keep it
    // (this is how the ROM setup's yml files get stored the first time they're used)
    event.respondWith(
        caches.open(CACHE).then((cache) =>
            cache.match(request, { ignoreSearch: true }).then((hit) =>
                hit || fetch(request).then((response) => {
                    if (response.ok && response.type === "basic") cache.put(request, response.clone());
                    return response;
                })
            )
        )
    );
});

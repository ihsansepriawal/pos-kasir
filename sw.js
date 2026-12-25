const VERSION = "47";
const CACHE = `pos-petshop-pwa-v${VERSION}`;
const ASSETS = [
  `./?v=${VERSION}`,
  `./index.html?v=${VERSION}`,
  `./style.css?v=${VERSION}`,
  './liquid-glass.css?v=1',
  './html5-qrcode.min.js?v=2.3.8',
  `./app.js?v=${VERSION}`,
  `./manifest.webmanifest?v=${VERSION}`,
  `./pet-shop-logo-192.png?v=${VERSION}`,
  `./pet-shop-logo-512.png?v=${VERSION}`,
  `./pas-foto.jpg?v=${VERSION}`
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith("http")) return;

  event.respondWith(
    fetch(request, { cache: "no-store" })
      .then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
        if (request.mode === "navigate") {
          return caches.match(`./index.html?v=${VERSION}`, { ignoreSearch: true });
        }
        return new Response("Offline", { status: 503, statusText: "Offline" });
      })
  );
});

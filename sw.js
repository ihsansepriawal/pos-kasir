const CACHE = "pos-petshop-pwa-v25";
const ASSETS = ["./?v=25", "./index.html?v=25", "./style.css?v=25", "./app.js?v=25", "./manifest.webmanifest?v=25", "./pet-shop-logo-192.png?v=3", "./pet-shop-logo-512.png?v=3"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request, { cache: "no-store" }).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(event.request, copy));
    }
    return response;
  }).catch(async () => (await caches.match(event.request, { ignoreSearch: true })) || (await caches.match("./index.html?v=25", { ignoreSearch: true }))));
});

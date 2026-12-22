/* eslint-disable no-restricted-globals */
// Cache the built application only. API responses and personal data never enter Cache Storage.
const manifest = self.__WB_MANIFEST;
const shell = manifest.filter(({ url }) =>
  /index\.html$|static\/|manifest\.json$|logo.*png$|icon\.svg$|favicon\.ico$/.test(
    url,
  ),
);
const urls = new Set(
  shell.map(({ url }) => new URL(url, self.location.href).href),
);
const cacheName =
  "lifeos-shell-" +
  shell.find((asset) => asset.url.endsWith("index.html")).revision;
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll([...urls])),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("lifeos-shell-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    /^\/(api|health)(\/|$)/.test(url.pathname)
  )
    return;
  const route = event.request.mode === "navigate";
  if (!route && !urls.has(url.href)) return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (cache) =>
          (await cache.match(route ? "/index.html" : event.request)) ||
          fetch(event.request),
      ),
  );
});

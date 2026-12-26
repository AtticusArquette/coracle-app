// The service worker. It keeps a copy of the app's own files, so an installed Coracle opens
// quickly and shows itself when the server is away. It never touches /api or /mcp: your cards
// always come from the server.
const CACHE = "coracle-shell-1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || /^\/(api|mcp)(\/|$)/.test(url.pathname)) return;

  if (url.pathname.startsWith("/assets/")) {
    // Names here contain a hash of the contents, so a cached copy can never be out of date.
    event.respondWith(caches.match(request).then((hit) => hit ?? fetchAndKeep(request)));
  } else {
    // The page itself: newest if possible, the last copy if not.
    event.respondWith(fetchAndKeep(request).catch(async () => (await caches.match(request)) ?? Response.error()));
  }
});

async function fetchAndKeep(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

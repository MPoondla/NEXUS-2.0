/* Nexus service worker — NETWORK-FIRST always.
   Fresh code wins every time; cache is only an offline fallback.
   API calls are never cached. Bump VERSION to force-clear old caches. */
const VERSION = "nexus-20261230-gemini-openai1";
const CACHE = VERSION;
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")
      || url.pathname === "/promo.mp4" || e.request.headers.has("range")
      || ["/tools", "/agent", "/memory", "/signin"].includes(url.pathname)) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || new Response("Nexus is offline. Reconnect and refresh.", { status: 503, headers: { "Content-Type": "text/plain" } })))
  );
});

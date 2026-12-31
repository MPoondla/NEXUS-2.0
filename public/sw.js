/* Nexus service worker — NETWORK-FIRST always.
   Fresh code wins every time; cache is only an offline fallback.
   API, private, redirected and query-string responses are never cached.
   Bump VERSION to force-clear old caches. */
const VERSION = "nexus-20261231-clean-home-26-27";
const CACHE = VERSION;
const NEVER_CACHE = ["/tools", "/agent", "/memory", "/signin", "/stocks",
  "/developers", "/view", "/vault-7f3k", "/moonbase-42", "/golden-door-9",
  "/underground-arcade", "/captains-bridge", "/treasure-room-13"];
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  /* Safest: no query-string caching at all (search, sign-in returnTo,
     tokenised and versioned asset URLs all go straight to network). */
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.search
      || url.pathname.startsWith("/api/")
      || url.pathname === "/promo.mp4" || e.request.headers.has("range")
      || NEVER_CACHE.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"))) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const cc = (res.headers.get("cache-control") || "").toLowerCase();
      if (res.ok && res.status === 200 && !res.redirected
          && !cc.includes("no-store") && !cc.includes("private")
          && !res.headers.has("set-cookie")) {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || new Response("Nexus is offline. Reconnect and refresh.", { status: 503, headers: { "Content-Type": "text/plain" } })))
  );
});

/* Nexus service worker — NETWORK-FIRST always.
   Fresh code wins every time; cache is the offline app shell fallback.
   API, private, redirected and query-string responses are never cached.
   Bump VERSION to force-clear old caches. */
const VERSION = "nexus-20261231-aiapp-pwa";
const CACHE = VERSION;
const SHELL = ["/", "/ai", "/download", "/offline", "/ai-app.css", "/ai-app.js",
  "/pwa.js", "/cursor-fx.js", "/manifest.webmanifest",
  "/favicon.png", "/favicon-192.png", "/favicon-512.png",
  "/favicon-maskable-512.png", "/apple-touch-icon.png"];
const NEVER_CACHE = ["/tools", "/agent", "/memory", "/signin", "/stocks",
  "/developers", "/view", "/vault-7f3k", "/moonbase-42", "/golden-door-9",
  "/underground-arcade", "/captains-bridge", "/treasure-room-13"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin
      || url.pathname.startsWith("/api/")
      || url.pathname === "/promo.mp4" || e.request.headers.has("range")
      || NEVER_CACHE.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"))) return;
  /* Navigations: network first, then the cached page, then offline shell. */
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok && res.status === 200 && !res.redirected) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(url.pathname, copy));
      }
      return res;
    }).catch(() => caches.match(url.pathname, { ignoreSearch: true })
      .then((hit) => hit || caches.match("/offline"))));
    return;
  }
  /* Versioned asset URLs (?v=) go straight to network so fresh code wins;
     the unversioned shell copies above are the offline fallback. */
  if (url.search) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const cc = (res.headers.get("cache-control") || "").toLowerCase();
      if (res.ok && res.status === 200 && !res.redirected
          && !cc.includes("no-store") && !cc.includes("private")
          && !res.headers.has("set-cookie")) {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request)
      .then((hit) => hit || new Response("Nexus is offline. Reconnect and refresh.",
        { status: 503, headers: { "Content-Type": "text/plain" } })))
  );
});

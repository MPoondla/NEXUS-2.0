/* Nexus service worker — NETWORK-FIRST always.
   Fresh code wins online; cache is the offline app shell + safe data fallback.
   Private/admin/auth responses are never cached. Bump VERSION to clear old. */
const VERSION = "nexus-20270102-presence-gemini";
const CACHE = VERSION;
const SHELL = ["/", "/ai", "/messages", "/download", "/offline", "/stocks", "/search",
  "/styles.css", "/clean-home.css", "/clean-home.js", "/widget-apps.css",
  "/widget-apps.js", "/app-windows.css", "/app-windows.js", "/earth.css",
  "/earth.js", "/app.js",
  "/ai-app.css", "/ai-app.js", "/messages.css", "/messages.js", "/pwa.js", "/nexus-progress.js", "/nexus-presence.js", "/holiday-theme.js",
  "/responsive.css", "/nexus-identity.css", "/search-bars.css", "/tryit.js", "/why", "/terms",
  "/nexus-apps.js", "/nexus-apps.css", "/nexus-pro-productivity.js",
  "/nexus-pro-media.js", "/nexus-pro-business.js", "/nexus-agent-app.js", "/nexus-throttle.js",
  "/manifest.webmanifest", "/favicon.png", "/favicon-144.png",
  "/favicon-192.png", "/favicon-512.png", "/favicon-maskable-512.png",
  "/apple-touch-icon.png", "/og-image.png", "/promo-poster.jpg"];
const NEVER_CACHE = ["/tools", "/agent", "/memory", "/signin", "/developers",
  "/view", "/vault-7f3k", "/moonbase-42", "/golden-door-9",
  "/underground-arcade", "/captains-bridge", "/treasure-room-13"];
const SAFE_API = /^\/api\/(weather|stocks|geocode|suggest|ai\/models)$/;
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
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin
      || url.pathname === "/promo.mp4" || e.request.headers.has("range")
      || NEVER_CACHE.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"))) return;
  /* Safe public data: network first, last good copy offline (stocks/weather/
     geocode/suggestions/model list). Auth/private APIs are never cached. */
  if (SAFE_API.test(url.pathname)) {
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok && res.status === 200 && !res.redirected
          && !res.headers.has("set-cookie")) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: false })
      .then((hit) => hit || new Response(JSON.stringify({
        error: "Offline and no cached copy yet.", offline: true }),
        { status: 503, headers: { "Content-Type": "application/json" } }))));
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
  /* Navigations: network first, then cached page (query ignored so /ai?q=
     still opens offline), then the offline shell. */
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok && res.status === 200 && !res.redirected) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(url.pathname, copy));
      }
      return res;
    }).catch(() => caches.match(url.pathname, { ignoreSearch: true })
      .then((hit) => hit || caches.match("/", { ignoreSearch: true }))
      .then((hit) => hit || caches.match("/offline"))));
    return;
  }
  /* Assets (incl. versioned ?v=): network first so fresh code wins online;
     cached copy offline. */
  e.respondWith(
    fetch(e.request).then((res) => {
      const cc = (res.headers.get("cache-control") || "").toLowerCase();
      if (res.ok && res.status === 200 && !res.redirected
          && !cc.includes("no-store") && !cc.includes("private")
          && !res.headers.has("set-cookie")) {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })
      .then((hit) => hit || new Response("Nexus is offline. Reconnect and refresh.",
        { status: 503, headers: { "Content-Type": "text/plain" } })))
  );
});

/* ---- Web Push: Nexus Messages notifications ---- */
self.addEventListener("push", (e) => {
  let data = { title: "Nexus Messages", body: "New message", url: "/messages" };
  try { data = { ...data, ...e.data.json() }; } catch {}
  e.waitUntil(self.registration.showNotification(data.title, {
    body: data.body, icon: "/favicon-192.png", badge: "/favicon-192.png",
    tag: data.tag || "nexus-messages", data: { url: data.url || "/messages" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || "/messages";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const client of list) {
      if (new URL(client.url).pathname === "/messages" && "focus" in client) {
        client.navigate?.(url);
        return client.focus();
      }
    }
    return clients.openWindow(url);
  }));
});

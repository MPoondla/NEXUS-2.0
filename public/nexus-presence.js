"use strict";
/* Nexus website presence — "on Nexus now" for the Messages Users list.
   Injected by the server into every Nexus page, so being anywhere on
   the website counts, not only having Messages open. Sends an empty
   heartbeat every ~25s; the server only records last-active time for
   the signed-in Messages account (cookie). No page, title, location
   or browsing data is sent or shown. Guests / signed-out visitors get
   a 401 and this quietly stops until the tab is focused again (in case
   they signed in to Messages in another tab meanwhile). */
(function () {
  if (window.__nexusPresence) return;
  window.__nexusPresence = 1;
  var stopped = false, lastBeat = 0, timer = null;
  function beat(force) {
    var now = Date.now();
    if (!force && now - lastBeat < 10000) return;
    lastBeat = now;
    fetch("/api/messages/presence", {
      method: "POST", credentials: "same-origin", keepalive: true,
      headers: { "Content-Type": "application/json" }, body: "{}",
    }).then(function (r) {
      if (r.status === 401) stopped = true; /* not signed in to Messages */
      else if (r.ok) stopped = false;
    }).catch(function () { /* offline / host waking: next tick retries */ });
  }
  function tick() {
    if (stopped) return;
    /* Hidden tabs beat at half rate (still inside the server's 90s
       window); browsers may throttle further, then presence simply
       expires until the tab is seen again. */
    if (document.hidden && Date.now() - lastBeat < 45000) return;
    beat(false);
  }
  function wake() { stopped = false; beat(true); }
  beat(true);
  timer = setInterval(tick, 25000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) wake();
  });
  window.addEventListener("pageshow", wake);
  window.addEventListener("focus", function () { if (stopped) wake(); });
})();

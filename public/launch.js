/* Nexus Launch layer: guest banner, owner-link hiding, Share Nexus,
   feedback button, aggregate feature beacon, Why-Nexus promo strip (home).
   Aggregate analytics only — no tracking cookies. */
(function () {
  "use strict";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* make OG/Twitter URLs absolute for share crawlers that run JS */
  try {
    ["og:url", "og:image", "twitter:image"].forEach(function (k) {
      var m = document.querySelector('meta[property="' + k + '"],meta[name="' + k + '"]');
      if (m && m.content && m.content.charAt(0) === "/") m.content = location.origin + m.content;
    });
  } catch (e) {}

  function beacon(feature) {
    try {
      fetch("/api/launch/beacon", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feature: feature }), keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  var pageFeature = { "/": "home", "/flagship": "flagship", "/playground": "playground", "/reality": "reality",
    "/store": "store", "/why": "why", "/game": "game", "/thoughtmap": "thoughtmap", "/stocks": "stocks" }[location.pathname];
  if (pageFeature) beacon(pageFeature);

  /* sessionStorage can throw (private mode, blocked storage) — never fatal */
  function sessionGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function sessionSet(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (e) {}
  }

  /* Service worker for shared pages that don't register it themselves
     (the homepage also registers /sw.js; the browser dedupes the same
     registration, and we skip if one already exists for this scope). */
  (function registerServiceWorker() {
    try {
      if (!("serviceWorker" in navigator)) return;
      if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
      var register = function () {
        try {
          var done = function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); };
          if (navigator.serviceWorker.getRegistration) {
            navigator.serviceWorker.getRegistration("/").then(function (reg) {
              if (!reg) done();
            }).catch(done);
          } else done();
        } catch (e) {}
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register);
    } catch (e) {}
  })();

  function inviteLink() { return location.origin + "/?ref=invite"; }
  var shareText = "Nexus — web search, Nexus AI, media, stocks and tools. Guest access, no account needed:";

  /* ---------- floating Share + Feedback ---------- */
  var fab = document.createElement("div");
  fab.className = "nx-launch-fab";
  fab.innerHTML = '<button type="button" id="nxLaunchShare">↗ Share Nexus</button>' +
                  '<button type="button" id="nxLaunchFeedback">Feedback</button>';
  var panel = null;
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function openPanel(html) {
    closePanel();
    panel = document.createElement("div");
    panel.className = "nx-launch-panel";
    panel.setAttribute("role", "dialog");
    panel.innerHTML = html;
    document.body.appendChild(panel);
    return panel;
  }
  document.addEventListener("click", function (e) {
    if (panel && !panel.contains(e.target) && !fab.contains(e.target)) closePanel();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });

  fab.querySelector("#nxLaunchShare").addEventListener("click", function () {
    beacon("share");
    var link = inviteLink();
    var p = openPanel("<h3>↗ Share Nexus</h3><p>Invite a friend — they can try everything as a guest, no password or account needed.</p>" +
      '<div class="nx-launch-row">' +
      '<button type="button" data-act="copy">Copy invite link</button>' +
      (navigator.share ? '<button type="button" data-act="native">Share…</button>' : "") +
      '<a class="nx-launch-btn" rel="noopener" href="https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText) + "&url=" + encodeURIComponent(link) + '">𝕏 Post</a>' +
      '<a class="nx-launch-btn" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(shareText + " " + link) + '">WhatsApp</a>' +
      '</div><p class="nx-launch-msg" aria-live="polite"></p>');
    p.addEventListener("click", function (e) {
      var act = e.target && e.target.dataset && e.target.dataset.act;
      var msg = p.querySelector(".nx-launch-msg");
      if (act === "copy") {
        var done = function () { msg.textContent = "Invite link copied: " + link; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { msg.textContent = link; });
        else msg.textContent = link;
      }
      if (act === "native") navigator.share({ title: "Nexus 2.0", text: shareText, url: link }).catch(function () {});
    });
  });

  fab.querySelector("#nxLaunchFeedback").addEventListener("click", function () {
    beacon("feedback-open");
    var p = openPanel("<h3>Feedback</h3><p>What should Nexus do better? Feedback is reviewed in Tools.</p>" +
      '<input type="text" id="nxFbName" maxlength="40" placeholder="Name (optional)" autocomplete="name">' +
      '<textarea id="nxFbText" maxlength="1000" placeholder="Your feedback…"></textarea>' +
      '<input type="text" class="nx-launch-hp" id="nxFbWebsite" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="nx-launch-row"><button type="button" id="nxFbSend">Send feedback</button></div>' +
      '<p class="nx-launch-msg" aria-live="polite"></p>');
    p.querySelector("#nxFbSend").addEventListener("click", function () {
      var msg = p.querySelector(".nx-launch-msg");
      var text = p.querySelector("#nxFbText").value.trim();
      if (!text) { msg.textContent = "Write a little feedback first."; return; }
      msg.textContent = "Sending…";
      fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text, name: p.querySelector("#nxFbName").value.trim(),
          page: location.pathname, website: p.querySelector("#nxFbWebsite").value }) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (r) {
          msg.textContent = r.ok ? "Thanks! Feedback sent." : (r.d.error || "Could not send — try again.");
          if (r.ok) { beacon("feedback-sent"); setTimeout(closePanel, 1600); }
        })
        .catch(function () { msg.textContent = "Could not send — check your connection and try again."; });
    });
  });

  /* ---------- Why Nexus promo strip (homepage only, lazy) ---------- */
  function whyStrip() {
    if (location.pathname !== "/" || document.querySelector(".nx-launch-why")) return;
    var sec = document.createElement("section");
    sec.className = "nx-launch-why";
    sec.setAttribute("aria-label", "Why Nexus");
    sec.innerHTML =
      "<h2>Why Nexus?</h2>" +
       '<p class="nx-launch-sub">Nexus combines web search with sources, Nexus AI, media, stocks and a large tools catalogue. Guest access, no account needed.</p>' +
      '<div class="nx-launch-counters">' +
      '<div class="nx-launch-counter"><b data-count="25006">0</b><span>updates &amp; tools</span></div>' +
       '<div class="nx-launch-counter"><b data-count="15">0</b><span>games in the launcher</span></div>' +
      '<div class="nx-launch-counter"><b data-count="12">0</b><span>flagship features</span></div>' +
      '<div class="nx-launch-counter"><b>∞</b><span>free API keys, unlimited</span></div></div>' +
      '<div class="nx-launch-cards">' +
      '<a class="nx-launch-card" href="/flagship#fs-microapps"><h3>App Builder</h3><p>Describe an app, Nexus AI builds a working micro-app you can use and share.</p><span class="nx-launch-try">Try it →</span></a>' +
      '<a class="nx-launch-card" href="/playground#pg-gravity"><h3>Result map</h3><p>View search results as an interactive map of related sources.</p><span class="nx-launch-try">Try it →</span></a>' +
      '<a class="nx-launch-card" href="/reality#rx-butterfly"><h3>Scenario analysis</h3><p>Change one variable and see how the outcome shifts.</p><span class="nx-launch-try">Try it →</span></a>' +
      "</div>" +
      '<a class="nx-launch-cta" href="/why">Why Nexus</a>' +
      '<p class="nx-launch-fine">No ads, no tracking cookies — aggregate visitor counts only.</p>';
    var main = document.querySelector("main") || document.body;
    main.appendChild(sec);
    var counted = false;
    function countUp() {
      if (counted) return; counted = true;
      sec.querySelectorAll("[data-count]").forEach(function (el) {
        var target = +el.dataset.count;
        if (reduced) { el.textContent = target.toLocaleString() + "+"; return; }
        var t0 = performance.now();
        (function step(t) {
          var k = Math.min(1, (t - t0) / 1200);
          el.textContent = Math.round(target * k).toLocaleString() + (k === 1 ? "+" : "");
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); countUp(); beacon("why-strip"); }
      }, { rootMargin: "200px" });
      io.observe(sec);
    } else countUp();
  }

  /* ---------- guest mode: banner + hide owner-only links ---------- */
  var OWNER_HREFS = ["/tools", "/agent", "/memory", "/developers",
    "/vault-7f3k", "/moonbase-42", "/golden-door-9", "/underground-arcade", "/captains-bridge", "/treasure-room-13"];
  function hideOwnerLinks() {
    document.querySelectorAll("a[href]").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      var path = href.split(/[?#]/)[0];
      if (OWNER_HREFS.indexOf(path) !== -1 || a.hasAttribute("data-owner-only")) a.style.display = "none";
    });
    document.querySelectorAll("#logout,[data-owner-only]").forEach(function (el) { el.style.display = "none"; });
  }
  function guestBanner() {
    var existing = document.getElementById("nxLaunchBanner");
    if (existing) {
      var x = existing.querySelector(".nx-launch-x");
      if (x) x.addEventListener("click", function () {
        sessionSet("nx-launch-banner-dismissed", "1"); existing.remove();
      });
      return;
    }
    if (sessionGet("nx-launch-banner-dismissed")) return;
    var invited = /[?&]ref=invite\b/.test(location.search);
    var bar = document.createElement("div");
    bar.className = "nx-launch-banner";
    bar.innerHTML = "<span>" + (invited ? "<b>You were invited.</b> " : "<b>Guest mode:</b> ") +
      "search, Nexus AI, media, stocks and tools are available without a password. Owner tools stay locked.</span>" +
      '<a href="/why">Why Nexus?</a><a href="/signin">Sign in</a>' +
      '<button type="button" class="nx-launch-x" aria-label="Dismiss">×</button>';
    bar.querySelector(".nx-launch-x").addEventListener("click", function () {
      sessionSet("nx-launch-banner-dismissed", "1"); bar.remove();
    });
    document.body.insertBefore(bar, document.body.firstChild);
  }

  function init() {
    document.body.appendChild(fab);
    whyStrip();
    fetch("/api/me").then(function (r) { return r.json(); }).then(function (me) {
      if (!me || !me.guest) return;
      guestBanner();
      hideOwnerLinks();
      var t = null;
      var mo = new MutationObserver(function () {
        clearTimeout(t); t = setTimeout(hideOwnerLinks, 250);
      });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 30000);
    }).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

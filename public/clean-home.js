/* Nexus clean homepage wiring: light minimal search home only.
   Discover/Explore/Watch/Dashboard/Stocks open as full-screen apps,
   Nexus AI opens /ai. No bottom homepage sections are displayed. */
(function () {
  "use strict";
  var body = document.body;
  if (!body) return;
  body.classList.add("clean-home", "president-light");
  body.classList.remove("president-dark", "konami-gold", "retro-mode", "pixel-doodle",
    "chameleon-on", "vip-gold", "retro-1998", "sci-fi-font");
  body.style.background = "#fff";
  document.documentElement.style.colorScheme = "light";

  var SECTION_HASHES = {
    "#dashboard": "dashboard", "#stocks": "stocks",
    "#media": "media", "#discover": "discover", "#explore": "explore"
  };
  function showSection(name) {
    if (name) body.dataset.cleanSection = name;
    else delete body.dataset.cleanSection;
    body.classList.remove("clean-show-sections");
    if (["media", "discover", "explore"].indexOf(name) !== -1 &&
        typeof window.loadNexusPacks === "function") window.loadNexusPacks();
  }
  function syncHash() {
    /* #ai is the full-screen AI app; section hashes open their app window.
       Nothing is revealed down the homepage. */
    if (location.hash === "#ai") { location.replace("/ai"); return; }
    if (location.hash === "#quantum" || location.hash === "#nexusFacility" ||
        location.hash === "#logo" || location.hash === "#customize") {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      showSection(""); return;
    }
    var name = SECTION_HASHES[location.hash];
    showSection("");
    if (name && typeof window.NexusOpenApp === "function") {
      var appId = name === "media" ? "media" : name;
      setTimeout(function () { window.NexusOpenApp(appId); }, 60);
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    }
  }
  syncHash();
  window.addEventListener("hashchange", syncHash);

  /* Gold 26 -> 27 doodle repeats while on the homepage/dashboard.
     Pause it when the tab is hidden; CSS handles reduced-motion. */
  function syncDoodlePause() {
    body.classList.toggle("clean-doodle-paused", document.hidden);
  }
  document.addEventListener("visibilitychange", syncDoodlePause);
  syncDoodlePause();

  /* Section links open apps (app-windows handles them); AI links go to /ai.
     Nothing is revealed down the homepage. */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="#quantum"],a[href="#nexusFacility"],a[href="#logo"]');
    if (a) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* Images (top right): switch the existing search to image mode. */
  var images = document.getElementById("cleanImagesLink");
  if (images) images.addEventListener("click", function (e) {
    e.preventDefault();
    var type = document.getElementById("type"), q = document.getElementById("q"),
        form = document.getElementById("searchForm");
    if (type) type.value = "images";
    if (q && q.value.trim() && form) form.requestSubmit();
    else if (q) { q.placeholder = "Search images"; q.focus(); }
  });

  /* Share button beside the wordmark (like the screenshot). */
  var share = document.getElementById("cleanShareBtn");
  if (share) share.addEventListener("click", function () {
    var url = location.origin + "/";
    if (navigator.share) { navigator.share({ title: "Nexus", url: url }).catch(function () {}); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        share.title = "Link copied";
        setTimeout(function () { share.title = "Share Nexus"; }, 1600);
      }).catch(function () {});
    }
  });

  /* Searching compacts the hero; clearing restores the clean home. */
  var form = document.getElementById("searchForm"), results = document.getElementById("results"),
      tabs = document.getElementById("gTabs");
  function syncSearching() {
    var active = (results && results.children.length > 0) || (tabs && !tabs.hidden) ||
      /[?&](q|tab)=/.test(location.search);
    body.classList.toggle("clean-searching", !!active);
  }
  if (form) form.addEventListener("submit", function () { body.classList.add("clean-searching"); });
  if (results && "MutationObserver" in window) {
    new MutationObserver(syncSearching).observe(results, { childList: true });
  }
  syncSearching();

  /* TradingView widgets on the homepage load only near the Stocks section. */
  var tvLoaded = {};
  function loadTradingView() {
    document.querySelectorAll("[data-tv-src]").forEach(function (el) {
      var src = el.getAttribute("data-tv-src");
      if (!src || tvLoaded[src]) return;
      tvLoaded[src] = true;
      var script = document.createElement("script");
      script.type = "module"; script.src = src; script.async = true;
      document.head.appendChild(script);
    });
  }
  var stocks = null; /* Stocks opens full-screen at /stocks; no homepage section */
  if (stocks && "IntersectionObserver" in window) {
    var tvObserver = new IntersectionObserver(function (entries) {
      if (entries.some(function (entry) { return entry.isIntersecting; })) {
        loadTradingView(); tvObserver.disconnect();
      }
    }, { rootMargin: "600px 0px" });
    tvObserver.observe(stocks);
  } else if (stocks) loadTradingView();

  /* Keep injected fun/launch layers off the clean homepage even if a
     late script adds them; CSS hides them, this removes the nodes. */
  function sweep() {
    document.querySelectorAll(
      ".nx-launch-banner,.nx-launch-fab,.nx-launch-why,.nx-streak-chip,.nx-pixel-buddy," +
      ".fox-assistant-btn,.chameleon-chip,#megaDock,#logoCard,[data-widget='logo']," +
      "#quantum,#nexusFacility,.president-facility-head,.quantum-section," +
      'a[href="/tools"],#gToolsBtn,[data-app="tools"],[data-fav="tools"]'
    ).forEach(function (el) { el.remove(); });
    body.classList.remove("president-dark", "konami-gold", "retro-mode", "pixel-doodle", "chameleon-on");
    body.classList.add("clean-home", "president-light");
  }
  sweep();
  if ("MutationObserver" in window) {
    var mo = new MutationObserver(function () { sweep(); });
    mo.observe(body, { childList: true });
    setTimeout(function () { mo.disconnect(); sweep(); }, 20000);
  }

  /* ---- Nexus27 doodle: click opens AI results / about panel ---- */
  var doodlePanel = null;
  function closeDoodle() { if (doodlePanel) { doodlePanel.remove(); doodlePanel = null; } }
  function openDoodle() {
    closeDoodle();
    var topic = "New Year 2027 and Nexus search";
    var related = ["New Year 2027", "2027 calendar", "New Year's Eve 2026",
      "2027 holidays", "Nexus AI", "Nexus search", "What is Nexus?",
      "2027 technology trends", "New year goals 2027", "Countdown to 2027"];
    doodlePanel = document.createElement("div");
    doodlePanel.className = "nx-doodle-panel-backdrop";
    doodlePanel.innerHTML =
      '<section class="nx-doodle-panel" role="dialog" aria-modal="true" aria-label="About the Nexus doodle">' +
      '<button type="button" class="nx-doodle-close" aria-label="Close">✕</button>' +
      '<p class="nx-doodle-kicker">✨ Nexus doodle · AI results</p>' +
      '<h2>2026 <span aria-hidden="true">→</span> 2027</h2>' +
      '<p class="nx-doodle-about">The gold <b>26</b> flips to <b>27</b> for the New Year — ' +
      'Nexus searching what\u2019s next. Here\u2019s the AI overview for this doodle\u2019s topic.</p>' +
      '<div class="nx-doodle-ai" aria-live="polite"><span class="nx-doodle-loading">Nexus AI is writing the overview…</span></div>' +
      '<h3>Related searches &amp; topics</h3><div class="nx-doodle-related">' +
      related.map(function (t) {
        return '<a href="/?q=' + encodeURIComponent(t) + '">' + t + '</a>';
      }).join("") + '</div>' +
      '<div class="nx-doodle-actions">' +
      '<a class="nx-doodle-ask" href="/ai?q=' + encodeURIComponent("Tell me about " + topic) + '">🤖 Ask Nexus AI</a>' +
      '<a href="/?q=' + encodeURIComponent(topic) + '">🔎 Search this topic</a></div></section>';
    document.body.appendChild(doodlePanel);
    doodlePanel.addEventListener("click", function (e) {
      if (e.target === doodlePanel || e.target.closest(".nx-doodle-close")) closeDoodle();
    });
    var box = doodlePanel.querySelector(".nx-doodle-ai");
    fetch("/api/ai", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "user", content:
          "Write a short AI overview (about 120 words, plain text, no markdown headings) " +
          "about the topic of today's Nexus doodle: the New Year turning from 2026 to 2027, " +
          "and Nexus as a search + AI app for searching what's next. End with 3 short " +
          "related topics as a comma-separated list after 'Related: '." }],
        liveSearch: true
      })
    }).then(function (res) {
      if (!res.ok || !res.body) throw new Error("ai");
      var reader = res.body.getReader(), dec = new TextDecoder(), buf = "", text = "";
      box.textContent = "";
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) { if (!text.trim()) throw new Error("empty"); return; }
          buf += dec.decode(r.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(function (line) {
            try {
              var ev = JSON.parse(line);
              if (ev.type === "delta" && ev.text) { text += ev.text; box.textContent = text; }
            } catch (e) {}
          });
          return pump();
        });
      }
      return pump();
    }).catch(function () {
      box.textContent = "2027 is the next turn of the calendar: new goals, new tech, " +
        "and a fresh year to search. Nexus pairs web search with Nexus AI, Watch, Maps " +
        "and Stocks — tap a related topic below, or ask Nexus AI anything about 2027.";
    });
  }
  document.addEventListener("click", function (e) {
    var d = e.target.closest && e.target.closest("[data-year-doodle]");
    if (d) { e.preventDefault(); e.stopPropagation(); openDoodle(); }
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeDoodle();
    if ((e.key === "Enter" || e.key === " ") && e.target.closest &&
        e.target.closest("[data-year-doodle]")) { e.preventDefault(); openDoodle(); }
  });

})();

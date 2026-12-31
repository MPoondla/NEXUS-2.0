/* Nexus clean homepage wiring: light minimal home, sections on demand.
   Search/AI/launcher/games/stocks/facility remain available. */
(function () {
  "use strict";
  var body = document.body;
  if (!body) return;
  body.classList.add("clean-home", "president-light");
  body.classList.remove("president-dark", "konami-gold", "retro-mode", "pixel-doodle",
    "chameleon-on", "vip-gold", "retro-1998", "sci-fi-font");
  body.style.background = "#fff";
  document.documentElement.style.colorScheme = "light";

  var SECTION_HASHES = ["#ai", "#media", "#dashboard", "#quantum", "#discover", "#nexusFacility"];
  function showSections() {
    body.classList.add("clean-show-sections");
    if (typeof window.loadNexusPacks === "function") window.loadNexusPacks();
    if (typeof window.loadQuantum === "function") window.loadQuantum();
  }
  function syncHash() {
    if (SECTION_HASHES.indexOf(location.hash) !== -1) {
      showSections();
      var target = document.querySelector(location.hash);
      if (target) setTimeout(function () { target.scrollIntoView({ block: "start" }); }, 60);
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

  /* Any in-page section link (launcher, top AI, footer Settings, Facility)
     reveals the functional sections before the existing handlers scroll. */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && SECTION_HASHES.indexOf(a.getAttribute("href")) !== -1) showSections();
    var btn = e.target.closest && e.target.closest(
      "#presidentAiMode,#presidentBrainstorm,#presidentAskFiles,#presidentPlusAI,#presidentPlusFile");
    if (btn) showSections();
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

  /* Keep injected fun/launch layers off the clean homepage even if a
     late script adds them; CSS hides them, this removes the nodes. */
  function sweep() {
    document.querySelectorAll(
      ".nx-launch-banner,.nx-launch-fab,.nx-launch-why,.nx-streak-chip,.nx-pixel-buddy," +
      ".fox-assistant-btn,.chameleon-glow,.chameleon-chip,#megaDock"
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
})();

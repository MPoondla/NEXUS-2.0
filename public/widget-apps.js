/* Nexus widget apps: polished launcher tiles + Nexus Watch.
   Original Nexus branding/icons. Games are not displayed anywhere. */
(function () {
  "use strict";

  /* ---- No games visible: remove any game entry points from display.
     Direct URLs still exist; nothing links to them here. ---- */
  function removeGames() {
    document.querySelectorAll(
      '#launcherGamesPane,#launcherTabGames,.g-launcher-tabs,' +
      'a[href="/games"],a[href^="/games#"],a[href="/game"],[data-app="games"]'
    ).forEach(function (el) { el.remove(); });
    try {
      var favs = JSON.parse(localStorage.getItem("nexus2-favorites") || "null");
      if (Array.isArray(favs) && favs.indexOf("games") !== -1) {
        localStorage.setItem("nexus2-favorites",
          JSON.stringify(favs.filter(function (id) { return id !== "games"; })));
      }
    } catch (e) {}
  }
  removeGames();

  /* ---- Launcher tiles: real-app icons, original Nexus glyphs ---- */
  var APPS = {
    search:   ["#2f7df6", "#38c6d8", "Search the web", '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>'],
    account:  ["#6d4bd8", "#b04bd8", "Your Nexus", '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5"/>'],
    maps:     ["#12a150", "#37c978", "Places & routes", '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/><circle cx="12" cy="10" r="2.2"/>'],
    news:     ["#e8542f", "#f59e0b", "Top stories", '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/>'],
    ai:       ["#6d4bd8", "#38c6d8", "Ask anything", '<path d="M12 3l1.8 5.4L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.6z"/><path d="M18.5 15.5l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/>'],
    media:    ["#ff4d6d", "#6d4bd8", "Video & music", '<path d="M8 5.5v13l11-6.5z" fill="#fff" stroke="none"/>'],
    discover: ["#f59e0b", "#ff4d6d", "For you", '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'],
    dashboard:["#2f7df6", "#6d4bd8", "Your widgets", '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="13" y="3.5" width="7.5" height="4.5" rx="2"/><rect x="13" y="10" width="7.5" height="10.5" rx="2"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2"/>'],
    weather:  ["#2b9fd8", "#f5b921", "Forecast", '<circle cx="8" cy="8" r="3.2"/><path d="M8 2v1.6M2.5 8H4M4 4l1.1 1.1M12 4l-1.1 1.1"/><path d="M10 20h8.5a3.5 3.5 0 0 0 .6-6.95A5 5 0 0 0 9.6 14 3.2 3.2 0 0 0 10 20z"/>'],
    stocks:   ["#0b7a5c", "#12c48b", "Markets", '<path d="M4 19V5"/><path d="M4 19h16"/><path d="m6.5 15 3.5-4 3 2.5L18 7"/><path d="M14.5 7H18v3.5"/>'],
    tools:    ["#f59e0b", "#e8542f", "25k tools", '<path d="M14.7 6.3a4.6 4.6 0 0 0-6.1 6.1L3 18l3 3 5.6-5.6a4.6 4.6 0 0 0 6.1-6.1L14 13l-3-3z"/>'],
    api:      ["#334155", "#6d4bd8", "Developers", '<path d="m8 8-4.5 4L8 16M16 8l4.5 4L16 16M13.5 5l-3 14"/>'],
    quantum:  ["#0e9f8a", "#2f7df6", "Catalogue", '<circle cx="12" cy="12" r="1.7" fill="#fff" stroke="none"/><ellipse cx="12" cy="12" rx="10" ry="4.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)"/>'],
    playground:["#ff7a45", "#f5b921", "Create & try", '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'],
    reality:  ["#3b2a7a", "#b04bd8", "Simulate", '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="8.5" ry="3.4"/><path d="M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5S14.4 18.2 12 20.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5z"/>'],
    facility: ["#0b7a5c", "#2f7df6", "Sim world", '<path d="M4 21V9l5 3V9l5 3V5h6v16z"/><path d="M2.5 21h19M8 17h.01M12 17h.01M16 17h.01"/>'],
    secrets:  ["#7c2d5e", "#ff4d6d", "Vault", '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.6"/>'],
    flagship: ["#2f7df6", "#6d4bd8", "AI flagship", '<path d="M12 15c5-4 7-9 7-12-3 0-8 2-12 7l-3 7 7-3z"/><circle cx="14.5" cy="9.5" r="1.8"/><path d="M5 15c-1.5.5-2.5 2-3 5 3-.5 4.5-1.5 5-3"/>'],
    store:    ["#12a150", "#0e9f8a", "Free apps", '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M8.5 10V6a3.5 3.5 0 0 1 7 0v4"/>'],
    agent:    ["#334155", "#0e9f8a", "Autonomous", '<rect x="4" y="8" width="16" height="11" rx="3.5"/><path d="M12 8V4.5M8.5 4.5h7"/><circle cx="9" cy="13" r="1" fill="#fff"/><circle cx="15" cy="13" r="1" fill="#fff"/><path d="M9.5 16.5h5"/>'],
    memory:   ["#b04bd8", "#ff7ab8", "Recall", '<path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/>'],
    thoughtmap:["#6d4bd8", "#2f7df6", "Mind map", '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="8" r="2.5"/><circle cx="9" cy="18" r="2.5"/><circle cx="19" cy="18" r="2"/><path d="M8.3 7.2 15.6 7.8M7.2 8.3l1.2 7.2M11.4 17.4l5.6.4M16.8 10.2l1.4 5.8"/>'],
    files:    ["#f5b921", "#f59e0b", "Your files", '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
    calendar: ["#e8542f", "#ff4d6d", "Plan ahead", '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8" cy="14" r="1" fill="#fff"/><circle cx="12" cy="14" r="1" fill="#fff"/><circle cx="16" cy="17" r="1" fill="#fff"/>'],
    os:       ["#141a3c", "#2f7df6", "Desktop", '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M9 20.5h6M12 16.5v4"/>']
  };
  var LABELS = { media: "Watch", ai: "Nexus AI", os: "Nexus OS", api: "API" };
  function polishTile(el) {
    var id = el.getAttribute("data-app") || el.getAttribute("data-fav");
    var spec = APPS[id];
    if (!spec || el.dataset.polished) return;
    el.dataset.polished = "1";
    var icon = el.querySelector(".g-app-icon");
    if (icon) {
      icon.style.setProperty("--g1", spec[0]);
      icon.style.setProperty("--g2", spec[1]);
      icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + spec[3] + "</svg>";
    }
    var label = el.querySelector(".g-app-label");
    if (label) {
      var name = LABELS[id] || label.textContent.replace(/[^\p{L}\p{N} ()&/-]/gu, "").trim();
      label.innerHTML = "";
      label.appendChild(document.createTextNode(name));
      var sub = document.createElement("span");
      sub.className = "g-app-sub"; sub.textContent = spec[2];
      label.appendChild(sub);
    }
  }
  function polishLauncher() {
    document.querySelectorAll("#appsPanel .g-app").forEach(polishTile);
  }
  polishLauncher();
  var panel = document.getElementById("appsPanel");
  if (panel && "MutationObserver" in window) {
    new MutationObserver(function () { removeGames(); polishLauncher(); })
      .observe(panel, { childList: true, subtree: true });
  }

  /* ---- Nexus Watch: video search, grid, real embed playback ---- */
  var grid = document.getElementById("nxWatchGrid");
  if (!grid) return;
  var status = document.getElementById("nxWatchStatus");
  var feedTitle = document.getElementById("nxWatchFeedTitle");
  var loaded = false, seq = 0;
  var GRADS = [["#6d4bd8", "#38c6d8"], ["#ff4d6d", "#f59e0b"], ["#0e9f8a", "#2f7df6"],
               ["#e8542f", "#b04bd8"], ["#12a150", "#f5b921"], ["#334155", "#6d4bd8"]];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ytId(url) {
    var m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
    return m ? m[1] : "";
  }
  function playable(url) {
    return !!ytId(url) || /vimeo\.com\/\d+/i.test(url || "") ||
      /\.(mp4|webm|mov|m4v|mp3|wav|ogg|m4a)(\?|#|$)/i.test(url || "");
  }
  function kindOf(url) {
    if (ytId(url)) return "youtube";
    if (/vimeo\.com\/\d+/i.test(url)) return "vimeo";
    if (/\.(mp3|wav|ogg|m4a)(\?|#|$)/i.test(url)) return "audio";
    return "video";
  }
  function play(item) {
    if (typeof window.addMedia === "function") {
      window.addMedia({ url: item.url, title: item.title, kind: kindOf(item.url), saved: true }, true);
    } else {
      var input = document.getElementById("mediaUrl");
      var form = document.getElementById("mediaUrlForm");
      if (input && form) { input.value = item.url; form.requestSubmit(); }
    }
    var now = document.getElementById("mediaNow");
    if (now) now.textContent = item.title;
    var stage = document.getElementById("mediaStage");
    if (stage && !stage.closest(".nx-win")) stage.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function render(results, query, seed) {
    var seen = {}, items = [];
    (results || []).forEach(function (r) {
      if (!r || !r.url || seen[r.url]) return;
      seen[r.url] = 1;
      items.push(r);
    });
    if (seed) items.unshift({ title: "Nexus — search, AI, tools and play in one orbit", url: "/promo.mp4", domain: "nexus", siteName: "Nexus", thumb: "/promo-poster.jpg" });
    items.sort(function (a, b) { return (a.url === "/promo.mp4" ? -1 : 0) - (b.url === "/promo.mp4" ? -1 : 0); });
    items.sort(function (a, b) { return (playable(b.url) ? 1 : 0) - (playable(a.url) ? 1 : 0); });
    items = items.slice(0, 18);
    items.sort(function (a, b) { return (a.url === "/promo.mp4" ? -1 : 0) - (b.url === "/promo.mp4" ? -1 : 0); });
    if (!items.length) {
      grid.innerHTML = "";
      status.textContent = "No videos came back for “" + query + "”. Try another search, or paste a link above.";
      return;
    }
    status.textContent = items.length + " videos · tap one to play it here";
    grid.innerHTML = items.map(function (r, i) {
      var id = ytId(r.url);
      var g = GRADS[i % GRADS.length];
      var thumb = r.thumb
        ? '<img src="' + esc(r.thumb) + '" alt="" loading="lazy">'
        : id
        ? '<img src="https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/hqdefault.jpg" alt="" loading="lazy">'
        : '<span class="nx-thumb-fallback">' + esc(r.siteName || r.domain || "Video") + "</span>";
      var initial = esc((r.siteName || r.domain || "N").trim().charAt(0).toUpperCase() || "N");
      return '<button type="button" class="nx-video-card" data-watch-i="' + i + '">' +
        '<span class="nx-video-thumb" style="background:linear-gradient(140deg,' + g[0] + "," + g[1] + ')">' + thumb +
        '<span class="nx-thumb-play" aria-hidden="true">▶</span></span>' +
        '<span class="nx-video-meta"><span class="nx-video-avatar" style="--g1:' + g[0] + ";--g2:" + g[1] + '">' + initial + "</span>" +
        '<span><span class="nx-video-title">' + esc(r.title || "Untitled video") + "</span>" +
        '<span class="nx-video-sub">' + esc(r.siteName || r.domain || "") +
        (r.date ? " · " + esc(r.date) : "") + (playable(r.url) ? " · Plays in Nexus" : " · Opens source") +
        "</span></span></span></button>";
    }).join("");
    grid.querySelectorAll("[data-watch-i]").forEach(function (card) {
      card.addEventListener("click", function () {
        var item = items[Number(card.getAttribute("data-watch-i"))];
        if (!item) return;
        if (playable(item.url)) play(item);
        else window.open(item.url, "_blank", "noopener");
      });
    });
  }
  function load(query, title, seed) {
    var my = ++seq;
    loaded = true;
    if (feedTitle) feedTitle.textContent = title || ("Results for “" + query + "”");
    status.textContent = "Loading videos…";
    fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: query, type: "videos" })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (my !== seq) return;
      render(d.results || [], query, seed);
    }).catch(function () {
      if (my !== seq) return;
      status.textContent = "Video search could not load. Paste a link above to play it here.";
    });
  }
  var form = document.getElementById("nxWatchSearch");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = document.getElementById("nxWatchQuery").value.trim();
    if (q) load(q);
  });
  document.querySelectorAll("[data-watch-q]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      document.querySelectorAll("[data-watch-q]").forEach(function (c) { c.classList.remove("active"); });
      chip.classList.add("active");
      load(chip.getAttribute("data-watch-q"), chip.textContent.trim() === "All" ? "Recommended for you" : chip.textContent.trim());
    });
  });
  function maybeLoad() {
    if (!loaded && (location.hash === "#media" || document.body.dataset.cleanSection === "media")) {
      load("trending videos today", "Recommended for you", true);
    }
  }
  window.NexusWatchLoad = function () {
    if (!loaded) load("trending videos today", "Recommended for you", true);
  };
  window.addEventListener("hashchange", maybeLoad);
  maybeLoad();
  var section = document.getElementById("media");
  if (section && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { maybeLoad(); io.disconnect(); }
    }, { rootMargin: "400px 0px" });
    io.observe(section);
  }
})();

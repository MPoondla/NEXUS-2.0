/* Nexus widget apps: polished launcher tiles + Nexus Watch.
   Original Nexus branding/icons. Games and Tools are not displayed anywhere. */
(function () {
  "use strict";

  /* ---- Relevant launcher only: no games, Tools, Quantum, Facility or fun/
     irrelevant apps are displayed anywhere in the launcher. ---- */
  var HIDDEN_APPS = ["games","tools","quantum","facility","playground","reality","secrets",
    "flagship","store","agent","memory","thoughtmap","os"];
  function removeGames() {
    document.querySelectorAll(
      '#launcherGamesPane,#launcherTabGames,.g-launcher-tabs,' +
      'a[href="/games"],a[href^="/games#"],a[href="/game"],' +
      HIDDEN_APPS.map(function (id) {
        return '[data-app="' + id + '"],[data-fav="' + id + '"]';
      }).join(",") +
      ',a[href="#quantum"],a[href="#nexusFacility"],#logoCard,[data-widget="logo"],' +
      'a[href="/tools"],#gToolsBtn'
    ).forEach(function (el) { el.remove(); });
    try {
      var favs = JSON.parse(localStorage.getItem("nexus2-favorites") || "null");
      if (Array.isArray(favs)) {
        var clean = favs.filter(function (id) { return HIDDEN_APPS.indexOf(id) === -1; });
        if (clean.length !== favs.length)
          localStorage.setItem("nexus2-favorites", JSON.stringify(clean));
      }
    } catch (e) {}
  }
  removeGames();

  /* ---- Launcher tiles: real-app icons, original Nexus glyphs ---- */
  /* Custom relevant logo per app — original Nexus SVG marks, each with
     the little orbit-ring signature so the set reads as one family. */
  var APPS = {
    search:   ["#2f7df6", "#38c6d8", "Search the web", '<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5.3 5.3"/><path d="M7.6 8.2c1.6-1.5 4.2-1.5 5.8 0" stroke="#bfe9ff"/>'],
    account:  ["#6d4bd8", "#b04bd8", "Your Nexus", '<circle cx="12" cy="8.2" r="3.8"/><path d="M4.8 20.2c1.3-3.2 4-4.8 7.2-4.8s5.9 1.6 7.2 4.8"/><path d="M3.4 5.6c2.8-2 14.4-2 17.2 0" stroke="#e9d5ff"/>'],
    maps:     ["#12a150", "#37c978", "Places & routes", '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/><path d="M12 8.2c1.9 0 3.1 1.3 3.1 2.9 0 2.2-3.1 4.6-3.1 4.6s-3.1-2.4-3.1-4.6c0-1.6 1.2-2.9 3.1-2.9z" fill="#fff" stroke="none"/><circle cx="12" cy="11.1" r="1.25" fill="#12a150" stroke="none"/>'],
    earth:    ["#2563eb", "#0e9f8a", "3D globe", '<circle cx="12" cy="11.4" r="7.8"/><ellipse cx="12" cy="11.4" rx="3.6" ry="7.8"/><path d="M4.5 8.6h15M4.5 14.2h15"/><path d="M2.4 19.6c3.6 2.3 15.6 2.3 19.2-2.4" stroke="#5eead4"/><circle cx="20.6" cy="16.4" r="1.15" fill="#5eead4" stroke="none"/>'],
    news:     ["#e8542f", "#f59e0b", "Top stories", '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2"/><path d="M7 8.6h7M7 12.4h7M7 16.2h4.4"/><circle cx="18.6" cy="5.4" r="1.5" fill="#fff" stroke="none"/>'],
    ai:       ["#6d4bd8", "#38c6d8", "Ask anything", '<path d="M11 3.2l1.7 5.1 5.1 1.7-5.1 1.7L11 16.8l-1.7-5.1-5.1-1.7 5.1-1.7z" fill="#fff" stroke="none"/><path d="M18.6 14.6l.85 2.25 2.25.85-2.25.85-.85 2.25-.85-2.25-2.25-.85 2.25-.85z" fill="#bfe9ff" stroke="none"/><path d="M3.2 19.8c3.2 1.9 13 1.9 16.4-1.8" stroke="#5eead4"/>'],
    messages: ["#12a150", "#2f7df6", "Text & call", '<path d="M20.5 11.8a8.3 8.3 0 0 1-12.2 7.3L3.6 20.4l1.5-4.4a8.3 8.3 0 1 1 15.4-4.2z"/><path d="M8.3 11.8h.01M12 11.8h.01M15.7 11.8h.01" stroke-width="2.6"/><path d="M3.2 4.6c3.2-1.9 14.4-1.9 17.6 0" stroke="#5eead4"/>'],
    media:    ["#ff4d6d", "#6d4bd8", "Video & music", '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="M10.2 9.2v5.6l5-2.8z" fill="#fff" stroke="none"/><path d="M7 2.8 12 5l5-2.2"/>'],
    discover: ["#f59e0b", "#ff4d6d", "For you", '<circle cx="12" cy="12" r="8.8"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z" fill="#fff" stroke="none"/><circle cx="12" cy="12" r="1.15" fill="#f59e0b" stroke="none"/>'],
    explore:  ["#0e9f8a", "#2f7df6", "Explore Nexus", '<path d="M4 20 13.5 10.5"/><path d="m13.8 6.2 4-2.6 2.6 4-4 2.6z"/><circle cx="18.4" cy="5.6" r="2.4"/><path d="M3.4 15.4c1.8-.4 3 .4 3.8 2M8.6 20.6c-.4-1.8.4-3 2-3.8" stroke="#5eead4"/>'],
    dashboard:["#2f7df6", "#6d4bd8", "Your widgets", '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.2"/><rect x="13" y="3.5" width="7.5" height="4.5" rx="2.2"/><rect x="13" y="10" width="7.5" height="10.5" rx="2.2"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2.2"/><circle cx="7.2" cy="7.2" r="1.5" fill="#fff" stroke="none"/>'],
    weather:  ["#2b9fd8", "#f5b921", "Forecast", '<circle cx="8" cy="8" r="3.1" fill="#ffe9a8" stroke="none"/><path d="M8 2.2v1.7M2.4 8h1.7M4 4l1.2 1.2M12 4l-1.2 1.2"/><path d="M9.8 20.2h8.7a3.6 3.6 0 0 0 .6-7.1A5.1 5.1 0 0 0 9.4 14a3.3 3.3 0 0 0 .4 6.2z" fill="#fff" stroke="none"/>'],
    stocks:   ["#0b7a5c", "#12c48b", "Markets", '<path d="M4 19.5V4.5"/><path d="M4 19.5h16.5"/><path d="m6.4 15.2 3.4-3.9 2.9 2.4L17.8 7"/><path d="M14.2 7h3.6v3.6"/><circle cx="12.7" cy="13.7" r="1.2" fill="#5eead4" stroke="none"/>'],
    api:      ["#334155", "#6d4bd8", "Developers", '<path d="m8 8-4.5 4L8 16M16 8l4.5 4L16 16"/><path d="M13.4 5.2l-2.8 13.6" stroke="#5eead4"/>'],
    files:    ["#f5b921", "#f59e0b", "Your files", '<path d="M3 7.2A2.2 2.2 0 0 1 5.2 5h3.6l2.2 2.2h7.8A2.2 2.2 0 0 1 21 9.4v8.4a2.2 2.2 0 0 1-2.2 2.2H5.2A2.2 2.2 0 0 1 3 17.8z"/><path d="M3 10.4h18" stroke="#fff7e0"/>'],
    calendar: ["#e8542f", "#ff4d6d", "Plan ahead", '<rect x="3.5" y="5" width="17" height="15.5" rx="2.6"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8" cy="14" r="1.05" fill="#fff" stroke="none"/><circle cx="12" cy="14" r="1.05" fill="#fff" stroke="none"/><circle cx="16" cy="17" r="1.05" fill="#ffe9a8" stroke="none"/>'],
    os:       ["#141a3c", "#2f7df6", "Desktop", '<rect x="3" y="4.5" width="18" height="12" rx="2.2"/><path d="M9 20.5h6M12 16.5v4"/><circle cx="12" cy="10.5" r="2.6"/><path d="M6.4 13.6c2.4 1.3 8.8 1.3 11.2 0" stroke="#5eead4"/>']
  };
  var LABELS = { messages: "Messages", media: "Watch", ai: "Nexus AI", os: "Nexus OS", api: "API", earth: "Earth", maps: "Maps" };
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
  /* Messages must always show, prominently: add its tile (custom logo) if
     an older cached homepage lacks it, move it to 2nd in All apps, and pin
     it 2nd in favorites once for browsers whose saved favorites predate it
     (flagged, so a later unpin sticks). Never filtered as hidden. */
  function ensureMessages() {
    var panel = document.getElementById("appsPanel");
    if (!panel) return;
    var pane = panel.querySelector("#launcherAppsPane") || panel;
    var tile = panel.querySelector('[data-app="messages"]');
    if (!tile) {
      tile = document.createElement("a");
      tile.setAttribute("data-app", "messages");
      tile.className = "g-app"; tile.href = "/messages";
      tile.setAttribute("aria-label", "Messages — text and call Nexus users");
      tile.innerHTML = '<span class="g-app-icon" style="--c:#12a150">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"></svg></span>' +
        '<span class="g-app-label">Messages</span>';
    }
    var searchTile = pane.querySelector('[data-app="search"]');
    if (searchTile && tile.previousElementSibling !== searchTile) searchTile.after(tile);
    else if (!tile.parentNode) pane.appendChild(tile);
    var grid = document.getElementById("favGrid");
    try {
      if (grid && !grid.querySelector('[data-fav="messages"]') &&
          !localStorage.getItem("nexus2-messages-pinned-v1")) {
        var favs = JSON.parse(localStorage.getItem("nexus2-favorites") || "null");
        if (!Array.isArray(favs)) favs = ["search", "ai", "media", "maps", "earth", "news", "stocks"];
        favs = favs.filter(function (id) { return id !== "messages"; });
        favs.splice(Math.min(1, favs.length), 0, "messages");
        localStorage.setItem("nexus2-favorites", JSON.stringify(favs));
        localStorage.setItem("nexus2-messages-pinned-v1", "1");
        var wrap = document.createElement("div"); wrap.className = "g-fav-item";
        var clone = tile.cloneNode(true);
        clone.removeAttribute("data-app"); clone.setAttribute("data-fav", "messages");
        delete clone.dataset.polished;
        clone.addEventListener("click", function () { panel.hidden = true; });
        wrap.appendChild(clone);
        grid.insertBefore(wrap, grid.children[1] || null);
      }
    } catch (e) {}
  }
  function polishLauncher() {
    ensureMessages();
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
  function play(item, queue) {
    if (typeof window.addMedia === "function") {
      window.addMedia({ url: item.url, title: item.title, kind: kindOf(item.url), saved: true }, true);
      if (queue && window.NexusMedia) window.NexusMedia.queue(queue.filter(function (r) {
        return playable(r.url) && r.url !== item.url;
      }).slice(0, 12).map(function (r) {
        return { url: r.url, title: r.title, kind: kindOf(r.url), saved: true };
      }));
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
      status.textContent = "No videos came back for “" + query + "”. Try another search, paste a link above, or play the Nexus film:";
      items = [{ title: "Nexus — search, AI, tools and play in one orbit", url: "/promo.mp4", domain: "nexus", siteName: "Nexus", thumb: "/promo-poster.jpg" }];
    }
    status.textContent = items.length + " videos · tap one to play it here";
    grid.innerHTML = items.map(function (r, i) {
      var id = ytId(r.url);
      var g = GRADS[i % GRADS.length];
      var thumb = r.thumb
        ? '<img src="' + esc(r.thumb) + '" alt="" loading="lazy" onerror="this.remove()">'
        : id
        ? '<img src="https://i.ytimg.com/vi/' + encodeURIComponent(id) + '/hqdefault.jpg" alt="" loading="lazy" onerror="this.remove()">'
        : '<span class="nx-thumb-fallback">' + esc(r.siteName || r.domain || "Video") + "</span>";
      var initial = esc((r.siteName || r.domain || "N").trim().charAt(0).toUpperCase() || "N");
      return '<button type="button" class="nx-video-card" data-watch-i="' + i + '">' +
        '<span class="nx-video-thumb" style="background:linear-gradient(140deg,' + g[0] + "," + g[1] + ')">' + thumb +
        '<span class="nx-thumb-play" aria-hidden="true">▶</span>' +
        (r.duration ? '<span class="nx-thumb-duration">' + esc(r.duration) + "</span>" : "") + "</span>" +
        '<span class="nx-video-meta"><span class="nx-video-avatar" style="--g1:' + g[0] + ";--g2:" + g[1] + '">' + initial + "</span>" +
        '<span><span class="nx-video-title">' + esc(r.title || "Untitled video") + "</span>" +
        '<span class="nx-video-sub">' + esc(r.channel || r.siteName || r.domain || "") +
        (r.snippet ? " · " + esc(r.snippet) : (r.date ? " · " + esc(r.date) : "")) +
        (playable(r.url) ? " · Plays in Nexus" : " · Opens source") +
        "</span></span></span></button>";
    }).join("");
    grid.querySelectorAll("[data-watch-i]").forEach(function (card) {
      card.addEventListener("click", function () {
        var item = items[Number(card.getAttribute("data-watch-i"))];
        if (!item) return;
        if (playable(item.url)) play(item, items.slice(Number(card.getAttribute("data-watch-i")) + 1));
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
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || ("HTTP " + r.status));
        return d;
      });
    }).then(function (d) {
      if (my !== seq) return;
      render(d.results || [], query, seed);
    }).catch(function (err) {
      if (my !== seq) return;
      render([], query, seed);
      status.textContent = "Video search could not load" +
        (err && err.message ? " (" + err.message + ")" : "") +
        ". Paste a link above, tap a category to retry, or play the Nexus film below.";
    });
  }
  var form = document.getElementById("nxWatchSearch");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = document.getElementById("nxWatchQuery").value.trim();
    if (q) {
      document.querySelectorAll("[data-watch-q]").forEach(function (c) { c.classList.remove("active"); });
      load(q);
    }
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

/* Nexus app windows — launcher/widget apps open as real app windows/panels
   over the clean homepage instead of scrolling down the page.
   Media = Nexus Watch (YouTube-style, original branding, plays YouTube
   embeds in the preview player). Nexus AI opens with its model picker.
   Maps is a working map: OSM/satellite tiles, high-accuracy GPS,
   driving directions (OSRM), live next-turn + voice guidance, off-route
   rerouting and arrival detection. No games/Tools/Quantum/Facility shown.
   Nexus AI opens full-screen at /ai; section apps open maximized. */
(function () {
  "use strict";

  /* ---- No games/Tools/Quantum/Facility/fun apps displayed anywhere ---- */
  var HIDDEN_APPS = ["games","tools","quantum","facility","playground","reality","secrets",
    "flagship","agent","memory","thoughtmap","os","explore"];
  window.NEXUS_HIDDEN_APPS = HIDDEN_APPS;
  function sweepHidden() {
    document.querySelectorAll(
      '#launcherGamesPane,#launcherTabGames,.g-launcher-tabs,' +
      'a[href="/games"],a[href^="/games#"],a[href="/game"],a[href="#quantum"],' +
      'a[href="#nexusFacility"],#quantum,#nexusFacility,.president-facility-head,' +
      '#logoCard,[data-widget="logo"],a[href="/tools"],#gToolsBtn,' +
      HIDDEN_APPS.map(function (id) {
        return '[data-app="' + id + '"],[data-fav="' + id + '"]';
      }).join(",")
    ).forEach(function (el) { el.remove(); });
    try {
      var favs = JSON.parse(localStorage.getItem("nexus2-favorites") || "null");
      if (Array.isArray(favs)) {
        var seen = {};
        var clean = favs.map(function (id) {
          var aliases = window.NEXUS_APP_ALIASES || { explore:"discover", api:"code" };
          return aliases[id] || id;
        }).filter(function (id) {
          if (HIDDEN_APPS.indexOf(id) !== -1 || seen[id]) return false;
          seen[id] = 1; return true;
        });
        if (clean.length !== favs.length) localStorage.setItem("nexus2-favorites", JSON.stringify(clean));
      }
    } catch (e) {}
  }
  sweepHidden();

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* ---------- pure guidance maths (also used by tests) ---------- */
  function haversineM(a, b) {
    var R = 6371000, p1 = a.lat * Math.PI / 180, p2 = b.lat * Math.PI / 180;
    var dp = (b.lat - a.lat) * Math.PI / 180, dl = (b.lon - a.lon) * Math.PI / 180;
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) +
      Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function bearingDeg(a, b) {
    var p1 = a.lat * Math.PI / 180, p2 = b.lat * Math.PI / 180;
    var dl = (b.lon - a.lon) * Math.PI / 180;
    var y = Math.sin(dl) * Math.cos(p2);
    var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  function nearestOnRoute(coords, point) {
    if (!coords || coords.length < 2 || !point) return null;
    var best = null, traveledBefore = 0;
    var kx = 111320 * Math.cos(point.lat * Math.PI / 180), ky = 110540;
    for (var i = 0; i < coords.length - 1; i++) {
      var a = { lat: coords[i][1], lon: coords[i][0] };
      var b = { lat: coords[i + 1][1], lon: coords[i + 1][0] };
      var segLen = haversineM(a, b);
      var ax = (a.lon - point.lon) * kx, ay = (a.lat - point.lat) * ky;
      var bx = (b.lon - point.lon) * kx, by = (b.lat - point.lat) * ky;
      var dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      var t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      var px = ax + dx * t, py = ay + dy * t;
      var dist = Math.sqrt(px * px + py * py);
      if (!best || dist < best.distanceM) {
        best = {
          distanceM: dist, traveledM: traveledBefore + segLen * t,
          segmentIndex: i, fraction: t,
          point: { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t }
        };
      }
      traveledBefore += segLen;
    }
    if (best) best.totalM = traveledBefore;
    return best;
  }
  function nextManeuver(steps, traveledM) {
    if (!steps) return null;
    for (var i = 0; i < steps.length; i++) {
      if (steps[i].type === "depart") continue;
      if (steps[i].routeM == null || steps[i].routeM > traveledM + 12) {
        return { step: steps[i], index: i, distanceM: Math.max(0, (steps[i].routeM || traveledM) - traveledM) };
      }
    }
    return null;
  }
  function offRouteThresholdM(accuracyM) {
    var acc = accuracyM != null && isFinite(accuracyM) ? accuracyM : 20;
    return Math.max(55, Math.min(130, acc * 1.6));
  }
  function gpsSignal(accuracyM) {
    if (accuracyM == null || !isFinite(accuracyM)) return { label: "GPS searching", bars: 0 };
    if (accuracyM <= 8) return { label: "GPS excellent", bars: 4 };
    if (accuracyM <= 20) return { label: "GPS good", bars: 3 };
    if (accuracyM <= 50) return { label: "GPS fair", bars: 2 };
    return { label: "GPS weak", bars: 1 };
  }
  window.NexusMapsGuidance = {
    haversineM: haversineM, bearingDeg: bearingDeg, nearestOnRoute: nearestOnRoute,
    nextManeuver: nextManeuver, offRouteThresholdM: offRouteThresholdM, gpsSignal: gpsSignal
  };

  /* ---------- app catalogue ---------- */
  var APPS = {
    messages: { title: "Nexus Messages", sub: "Text & call Nexus users", icon: "💬", g: ["#12a150", "#2f7df6"], w: 1180, h: 800, frame: "/messages", full: true,
      iconSvg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.8a8.3 8.3 0 0 1-12.2 7.3L3.6 20.4l1.5-4.4a8.3 8.3 0 1 1 15.4-4.2z"/><path d="M8.3 11.8h.01M12 11.8h.01M15.7 11.8h.01" stroke-width="2.6"/><path d="M3.2 4.6c3.2-1.9 14.4-1.9 17.6 0" stroke="#5eead4"/></svg>' },
    media:    { title: "Nexus Watch", sub: "Video & music", icon: "▶", g: ["#ff4d6d", "#6d4bd8"], w: 1180, h: 780, section: "media", full: true },
    ai:       { title: "Nexus AI", sub: "Ask anything", icon: "✦", g: ["#6d4bd8", "#38c6d8"], w: 880, h: 760, section: "ai" },
    maps:     { title: "Nexus Maps", sub: "Places & driving routes", icon: "⌖", g: ["#12a150", "#37c978"], w: 1180, h: 780, maps: true },
    earth:    { title: "Nexus Earth", sub: "3D globe · satellite · night lights", icon: "🌐", g: ["#2563eb", "#0e9f8a"], w: 1280, h: 840, earth: true, full: true,
      iconSvg: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><ellipse cx="12" cy="12" rx="4" ry="8.6"/><path d="M3.6 9.2h16.8M3.6 14.8h16.8"/><path d="M2.6 19.4c3.4 2.1 15.4 2.1 18.8-2.2" stroke="#5eead4"/></svg>' },
    news:     { title: "News", sub: "Top stories", icon: "📰", g: ["#e8542f", "#f59e0b"], w: 860, h: 740, news: true },
    search:   { title: "Search", sub: "Search the web", icon: "⌕", g: ["#2f7df6", "#38c6d8"], w: 720, h: 520, search: true },
    weather:  { title: "Weather", sub: "Forecast", icon: "☀", g: ["#2b9fd8", "#f5b921"], w: 680, h: 620, weather: true },
    calendar: { title: "Calendar", sub: "Plan ahead", icon: "▦", g: ["#e8542f", "#ff4d6d"], w: 720, h: 640, calendar: true },
    dashboard:{ title: "Dashboard", sub: "Your widgets", icon: "▤", g: ["#2f7df6", "#6d4bd8"], w: 980, h: 740, section: "dashboard" , full: true },
    discover: { title: "Discover", sub: "For you", icon: "◎", g: ["#f59e0b", "#ff4d6d"], w: 980, h: 740, section: "discover" , full: true },
    stocks:   { title: "Stocks", sub: "Markets · TradingView", icon: "↗", g: ["#0b7a5c", "#12c48b"], w: 1180, h: 800, frame: "/stocks", full: true },
    files:    { title: "Files", sub: "Your files", icon: "▭", g: ["#f5b921", "#f59e0b"], w: 1100, h: 800, frame: "/ai?view=library" },
    api:      { title: "API", sub: "Developers", icon: "</>", g: ["#334155", "#6d4bd8"], w: 1040, h: 780, frame: "/developers" },
  };

  /* Merge the single launcher registry: existing specialized builders win,
     every other registry app opens as a Nexus mini-app window. */
  (window.NEXUS_APP_REGISTRY || []).forEach(function (reg) {
    if (APPS[reg.id]) {
      APPS[reg.id].title = APPS[reg.id].title || reg.title;
      APPS[reg.id].sub = APPS[reg.id].sub || reg.sub;
      APPS[reg.id].g = APPS[reg.id].g || reg.g;
      APPS[reg.id].iconSvg = APPS[reg.id].iconSvg || reg.iconSvg;
      return;
    }
    var app = { title: reg.title, sub: reg.sub, icon: reg.icon, iconSvg: reg.iconSvg,
      g: reg.g, w: 980, h: 760, mini: reg.id };
    if (reg.id === "nexusagent" || reg.id === "throttle") { app.full = true; app.w = 1280; app.h = 840; }
    if (reg.kind.indexOf("frame:") === 0) { app.frame = reg.kind.slice(6); app.mini = null; app.full = true; }
    if (reg.kind.indexOf("section:") === 0) { app.section = reg.kind.slice(8); app.mini = null; app.full = true; }
    APPS[reg.id] = app;
  });
  window.NexusAppCatalog = APPS;

  /* ---------- window manager ---------- */
  var layer = document.createElement("div");
  layer.className = "nx-win-layer";
  layer.setAttribute("aria-live", "polite");
  document.body.appendChild(layer);
  var dock = document.createElement("div");
  dock.className = "nx-dock";
  dock.setAttribute("role", "group");
  dock.setAttribute("aria-label", "Open Nexus apps");
  document.body.appendChild(dock);

  var open = {};   // id -> {win, body, restore, mapsCleanup}
  var zTop = 910, cascade = 0;

  function syncLayer() {
    var any = Object.keys(open).some(function (id) { return !open[id].win.classList.contains("minimized"); });
    layer.classList.toggle("has-open", any);
    document.body.classList.toggle("nx-win-open", any);
    dock.classList.toggle("show", Object.keys(open).length > 0);
    dock.innerHTML = "";
    Object.keys(open).forEach(function (id) {
      var app = APPS[id];
      var b = document.createElement("button");
      b.type = "button";
      b.title = app.title;
      b.setAttribute("aria-label", "Show " + app.title);
      b.style.setProperty("--g1", app.g[0]);
      b.style.setProperty("--g2", app.g[1]);
      if (app.iconSvg) b.innerHTML = app.iconSvg; else b.textContent = app.icon;
      if (open[id].win.classList.contains("minimized")) b.className = "min";
      b.addEventListener("click", function () { focusApp(id); });
      dock.appendChild(b);
    });
  }
  function focusApp(id) {
    var rec = open[id];
    if (!rec) return;
    rec.win.classList.remove("minimized");
    rec.win.style.zIndex = ++zTop;
    syncLayer();
    if (rec.onFocus) rec.onFocus();
  }
  function closeApp(id) {
    var rec = open[id];
    if (!rec) return;
    if (rec.mapsCleanup) rec.mapsCleanup();
    if (rec.restore) rec.restore();
    rec.win.remove();
    delete open[id];
    syncLayer();
  }

  function openApp(id) {
    /* Removed duplicates resolve to their single registry app. */
    var aliases = window.NEXUS_APP_ALIASES || {};
    if (aliases[id] && aliases[id] !== id) id = aliases[id];
    if (id === "ai") { location.href = "/ai"; return true; }
    if (HIDDEN_APPS.indexOf(id) !== -1) return false;
    var app = APPS[id];
    if (!app) return false;
    if (window.NexusRecordAppOpen) window.NexusRecordAppOpen(id);
    if (open[id]) { focusApp(id); return true; }
    var panel = document.getElementById("appsPanel");
    if (panel) panel.hidden = true;

    var win = document.createElement("section");
    win.className = "nx-win" + (app.full ? " maximized" : "");
    win.setAttribute("role", "dialog");
    win.setAttribute("aria-label", app.title);
    var vw = window.innerWidth, vh = window.innerHeight;
    var w = Math.min(app.w, vw - 24), h = Math.min(app.h, vh - 90);
    cascade = (cascade + 1) % 5;
    win.style.width = w + "px";
    win.style.height = h + "px";
    win.style.left = Math.max(8, (vw - w) / 2 + cascade * 22 - 44) + "px";
    win.style.top = Math.max(8, (vh - h) / 2 + cascade * 16 - 32) + "px";
    win.style.zIndex = ++zTop;

    var bar = document.createElement("div");
    bar.className = "nx-win-bar";
    bar.innerHTML =
      '<span class="nx-win-dots">' +
      '<button type="button" class="nx-win-close" aria-label="Close ' + esc(app.title) + '">×</button>' +
      '<button type="button" class="nx-win-min" aria-label="Minimize">–</button>' +
      '<button type="button" class="nx-win-max" aria-label="Maximize">+</button></span>' +
      '<span class="nx-win-title"><span class="nx-win-ico" style="--g1:' + app.g[0] + ";--g2:" + app.g[1] + '">' +
      (app.iconSvg || esc(app.icon)) + "</span>" + esc(app.title) + " <small>" + esc(app.sub) + "</small></span>" +
      (app.frame ? '<a class="nx-win-openfull" href="' + app.frame + '">Open full page ↗</a>' : "");
    var body = document.createElement("div");
    body.className = "nx-win-body";
    win.appendChild(bar);
    win.appendChild(body);
    layer.appendChild(win);

    var rec = { win: win, body: body, restore: null, mapsCleanup: null, onFocus: null };
    open[id] = rec;

    bar.querySelector(".nx-win-close").addEventListener("click", function () { closeApp(id); });
    bar.querySelector(".nx-win-min").addEventListener("click", function () {
      win.classList.add("minimized"); syncLayer();
    });
    bar.querySelector(".nx-win-max").addEventListener("click", function () {
      win.classList.toggle("maximized");
      if (rec.onFocus) setTimeout(rec.onFocus, 60);
    });
    bar.addEventListener("dblclick", function (e) {
      if (!e.target.closest("button,a")) win.classList.toggle("maximized");
    });
    win.addEventListener("pointerdown", function () { win.style.zIndex = ++zTop; }, true);

    /* drag by title bar */
    bar.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button,a") || win.classList.contains("maximized") || window.innerWidth <= 820) return;
      var sx = e.clientX, sy = e.clientY, ox = win.offsetLeft, oy = win.offsetTop;
      bar.setPointerCapture(e.pointerId);
      function move(ev) {
        win.style.left = Math.min(window.innerWidth - 90, Math.max(-win.offsetWidth + 120, ox + ev.clientX - sx)) + "px";
        win.style.top = Math.min(window.innerHeight - 60, Math.max(0, oy + ev.clientY - sy)) + "px";
      }
      function up() {
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", up);
      }
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", up);
    });

    /* content */
    if (app.section) {
      var sec = document.getElementById(app.section);
      if (sec) {
        var marker = document.createComment("nx-win-" + id);
        sec.parentNode.insertBefore(marker, sec);
        body.appendChild(sec);
        rec.restore = function () {
          if (marker.parentNode) marker.parentNode.insertBefore(sec, marker);
          marker.remove();
        };
      }
      if (id === "media" || id === "discover" || id === "explore") {
        if (typeof window.loadNexusPacks === "function") window.loadNexusPacks();
      }
      if (id === "media" && typeof window.NexusWatchLoad === "function") window.NexusWatchLoad();
    } else if (app.frame) {
      body.innerHTML = '<div class="nx-win-loading">Opening ' + esc(app.title) + "…</div>";
      var frame = document.createElement("iframe");
      frame.className = "nx-win-frame";
      frame.title = app.title;
      frame.src = app.frame;
      frame.setAttribute("allow", "autoplay; encrypted-media; fullscreen; picture-in-picture; camera; microphone; geolocation");
      frame.addEventListener("load", function () {
        var l = body.querySelector(".nx-win-loading");
        if (l) l.remove();
      });
      body.appendChild(frame);
    } else if (app.maps) {
      rec.mapsCleanup = buildMaps(body, rec);
    } else if (app.earth) {
      if (window.NexusEarth && typeof window.NexusEarth.build === "function") {
        rec.mapsCleanup = window.NexusEarth.build(body, rec);
      } else {
        body.innerHTML = '<p class="nx-win-loading">Nexus Earth could not load — refresh and try again.</p>';
      }
    } else if (app.news) {
      buildNews(body, app);
    } else if (app.weather) {
      buildWeather(body, app);
    } else if (app.calendar) {
      buildCalendar(body, app);
    } else if (app.search) {
      buildSearch(body, app);
    } else if (app.mini && window.NexusMiniApps) {
      window.NexusMiniApps.build(body, (window.NEXUS_APPS_BY_ID || {})[app.mini] || app);
    }
    syncLayer();
    return true;
  }
  window.NexusOpenApp = openApp;
  window.NexusCloseApp = closeApp;

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var ids = Object.keys(open).filter(function (id) { return !open[id].win.classList.contains("minimized"); });
    if (ids.length) closeApp(ids[ids.length - 1]);
  });

  /* ---------- generic panels ---------- */
  function hero(app, text) {
    return '<div class="nx-app-hero" style="--g1:' + app.g[0] + ";--g2:" + app.g[1] + '"><h2>' +
      esc(app.title) + "</h2><p>" + esc(text) + "</p></div>";
  }
  function buildNews(body, app) {
    var saved=[]; try{saved=JSON.parse(localStorage.getItem("nexus-app-news-saved")||"[]")}catch(e){}
    var cats=["Top","World","Business","Technology","Science","Sports","Entertainment","Health"];
    body.innerHTML = '<div class="nx-app-pad">' + hero(app, "Headlines from around the web. Save stories to read later in this browser.") +
      '<form class="nx-route-field" style="margin-bottom:10px"><input id="nxNewsQ" type="search" placeholder="Search news…" aria-label="Search news"></form>' +
      '<div class="nx-pro-chips">'+cats.map(function(c,i){return '<button type="button" class="nx-pro-chip'+(i===0?' on':'')+'" data-cat="'+c+'">'+c+'</button>'}).join("")+
      '<button type="button" class="nx-pro-chip" data-cat="__saved">Saved ('+saved.length+')</button></div>' +
      '<div class="nx-news-list" id="nxNewsList"><p class="nx-win-loading">Loading headlines…</p></div></div>';
    var list = body.querySelector("#nxNewsList");
    function persist(){try{localStorage.setItem("nexus-app-news-saved",JSON.stringify(saved))}catch(e){}}
    function render(rows, emptyMsg){
      list.innerHTML = rows.length ? rows.map(function (r,i) {
        var isSaved=saved.some(function(x){return x.url===r.url});
        return '<div class="nx-news-card"><a href="' + esc(r.url) + '"><strong>' + esc(r.title) + "</strong><span>" +
          esc([r.siteName || r.domain, r.date].filter(Boolean).join(" · ")) +
          (r.snippet ? "<br>" + esc(r.snippet) : "") + '</span></a><div class="nx-pro-actions">' +
          '<button type="button" data-save="'+i+'">'+(isSaved?"Saved ✓":"Save")+'</button>' +
          '<button type="button" data-share="'+i+'">Share</button></div></div>';
      }).join("") : '<p class="nx-win-loading">'+esc(emptyMsg||"No headlines came back. Try a search above.")+'</p>';
      list.querySelectorAll("[data-save]").forEach(function(b){b.addEventListener("click",function(){
        var r=rows[Number(b.dataset.save)]; var ix=saved.findIndex(function(x){return x.url===r.url});
        if(ix>=0)saved.splice(ix,1); else saved.unshift({title:r.title,url:r.url,siteName:r.siteName||r.domain,date:r.date,snippet:r.snippet});
        persist(); render(rows,emptyMsg);
        var sc=body.querySelector('[data-cat="__saved"]'); if(sc)sc.textContent="Saved ("+saved.length+")";
      })});
      list.querySelectorAll("[data-share]").forEach(function(b){b.addEventListener("click",function(){
        var r=rows[Number(b.dataset.share)];
        if(navigator.share)navigator.share({title:r.title,url:r.url}).catch(function(){});
        else if(navigator.clipboard){navigator.clipboard.writeText(r.url); b.textContent="Copied ✓";}
      })});
    }
    function load(q) {
      list.innerHTML = '<p class="nx-win-loading">Loading headlines…</p>';
      fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: q, type: "news" }) })
        .then(function (r) { return r.json().then(function(d){ if(!r.ok) throw new Error(d.error||("HTTP "+r.status)); return d; }); })
        .then(function (d) { render((d.results || []).slice(0, 20)); })
        .catch(function (err) { list.innerHTML = '<p class="nx-win-loading">News could not load ('+esc(err.message)+'). <button type="button" id="nxNewsRetry">Retry</button></p>';
          var rb=list.querySelector("#nxNewsRetry"); if(rb)rb.addEventListener("click",function(){load(q)}); });
    }
    body.querySelectorAll("[data-cat]").forEach(function(chip){chip.addEventListener("click",function(){
      body.querySelectorAll("[data-cat]").forEach(function(c){c.classList.remove("on")}); chip.classList.add("on");
      if(chip.dataset.cat==="__saved") render(saved,"No saved stories yet. Tap Save on a headline.");
      else load(chip.dataset.cat==="Top"?"top news today":chip.dataset.cat+" news today");
    })});
    body.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var q = body.querySelector("#nxNewsQ").value.trim();
      if (q) load(q);
    });
    load("top news today");
  }
  function buildWeather(body, app) {
    var unit="F", favs=[]; try{unit=localStorage.getItem("nexus-weather-unit")||"F"; favs=JSON.parse(localStorage.getItem("nexus-weather-favs")||"[]")}catch(e){}
    var last=null, lastCity="";
    body.innerHTML = '<div class="nx-app-pad">' + hero(app, "Live conditions and forecast for any city.") +
      '<form class="nx-route-field"><input id="nxWxQ" type="search" placeholder="City — e.g. New York" aria-label="Weather city"></form>' +
      '<div class="nx-pro-chips"><button type="button" class="nx-pro-chip" id="nxWxLoc">◎ My location</button>' +
      '<button type="button" class="nx-pro-chip" id="nxWxUnit">°'+unit+' — tap for °'+(unit==="F"?"C":"F")+'</button>' +
      '<button type="button" class="nx-pro-chip" id="nxWxFav">☆ Save city</button><span id="nxWxFavs"></span></div>' +
      '<div id="nxWxOut" style="margin-top:16px"><p class="nx-win-loading">Type a city, or allow location…</p></div></div>';
    var out = body.querySelector("#nxWxOut");
    function conv(t){ if(t==null||!isFinite(t))return ""; var v=unit==="F"?t:(t-32)*5/9; return Math.round(v)+"°"+unit; }
    function renderFavs(){
      body.querySelector("#nxWxFavs").innerHTML=favs.map(function(c,i){return '<button type="button" class="nx-pro-chip" data-fav="'+i+'">'+esc(c)+' ×</button>'}).join("");
      body.querySelectorAll("[data-fav]").forEach(function(b){b.addEventListener("click",function(e){
        var c=favs[Number(b.dataset.fav)];
        if(e.offsetX>b.clientWidth-24){favs.splice(Number(b.dataset.fav),1);try{localStorage.setItem("nexus-weather-favs",JSON.stringify(favs))}catch(err){}renderFavs();}
        else {body.querySelector("#nxWxQ").value=c; show(c);}
      })});
    }
    function render(){
      var d=last; if(!d)return;
      out.innerHTML = '<div class="nx-news-card"><strong style="font-size:34px">' +
        esc(conv(d.temp)) + " " + esc(d.condition || "") + "</strong><span>" +
        esc([d.place || lastCity, d.feelsLike!=null?"Feels "+conv(d.feelsLike):"", d.humidity != null ? "Humidity " + d.humidity + "%" : "",
             d.wind != null ? "Wind " + d.wind : "", d.uv!=null?"UV "+d.uv:""].filter(Boolean).join(" · ")) + "</span></div>" +
        (Array.isArray(d.hourly)&&d.hourly.length ? '<h3 class="nx-pro-h">Hourly</h3><div class="nx-pro-scroll">'+d.hourly.slice(0,12).map(function(h){
          return '<div class="nx-news-card nx-pro-hour"><strong>'+esc(conv(h.temp))+'</strong><span>'+esc(h.time||h.hour||"")+'<br>'+esc(h.condition||"")+'</span></div>';}).join("")+'</div>' : "") +
        (Array.isArray(d.dailyList) ? '<h3 class="nx-pro-h">7-day forecast</h3><div class="nx-news-list">' + d.dailyList.slice(0, 7).map(function (day) {
          return '<div class="nx-news-card"><strong>' + esc(day.date || day.day || "") + "</strong><span>" +
            esc([day.condition, day.high != null ? "High " + conv(day.high) : "",
                 day.low != null ? "Low " + conv(day.low) : "", day.precip!=null?"Rain "+day.precip+"%":""].filter(Boolean).join(" · ")) + "</span></div>";
        }).join("") + "</div>" : "");
    }
    function show(city) {
      lastCity=city;
      out.innerHTML = '<p class="nx-win-loading">Loading weather…</p>';
      fetch("/api/weather?q=" + encodeURIComponent(city)).then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.error) { out.innerHTML = '<p class="nx-win-loading">' + esc(d.error) + ' <button type="button" id="nxWxRetry">Retry</button></p>';
            var rb=out.querySelector("#nxWxRetry"); if(rb)rb.addEventListener("click",function(){show(city)}); return; }
          last=d; render();
        })
        .catch(function () { out.innerHTML = '<p class="nx-win-loading">Weather could not load right now. <button type="button" id="nxWxRetry">Retry</button></p>';
          var rb=out.querySelector("#nxWxRetry"); if(rb)rb.addEventListener("click",function(){show(city)}); });
    }
    function locate(){
      if(!navigator.geolocation){show("New York");return;}
      out.innerHTML='<p class="nx-win-loading">Finding your location…</p>';
      navigator.geolocation.getCurrentPosition(function (pos) {
        fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" + pos.coords.latitude + "&lon=" + pos.coords.longitude)
          .then(function (r) { return r.json(); })
          .then(function (d) {
            var city = d && d.address && (d.address.city || d.address.town || d.address.village || d.address.county);
            if (city) { body.querySelector("#nxWxQ").value = city; show(city); } else show("New York");
          }).catch(function () { show("New York"); });
      }, function () { show("New York"); }, { timeout: 6000 });
    }
    body.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var q = body.querySelector("#nxWxQ").value.trim();
      if (q) show(q);
    });
    body.querySelector("#nxWxLoc").addEventListener("click",locate);
    body.querySelector("#nxWxUnit").addEventListener("click",function(){
      unit=unit==="F"?"C":"F"; try{localStorage.setItem("nexus-weather-unit",unit)}catch(e){}
      this.textContent="°"+unit+" — tap for °"+(unit==="F"?"C":"F"); render();
    });
    body.querySelector("#nxWxFav").addEventListener("click",function(){
      var c=(last&&last.place)||body.querySelector("#nxWxQ").value.trim(); if(!c)return;
      if(favs.indexOf(c)===-1)favs.unshift(c); favs=favs.slice(0,8);
      try{localStorage.setItem("nexus-weather-favs",JSON.stringify(favs))}catch(e){} renderFavs();
    });
    renderFavs(); locate();
  }
  function buildCalendar(body, app) {
    var now = new Date(), y = now.getFullYear(), m = now.getMonth(), selected=null;
    var events=[]; try{events=JSON.parse(localStorage.getItem("nexus-app-calendar")||"[]")}catch(e){}
    function key(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
    function persist(){try{localStorage.setItem("nexus-app-calendar",JSON.stringify(events))}catch(e){}}
    function render() {
      var first = new Date(y, m, 1), start = first.getDay();
      var days = new Date(y, m + 1, 0).getDate(), prev = new Date(y, m, 0).getDate();
      var cells = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (d) {
        return '<div class="dow">' + d + "</div>";
      }).join("");
      for (var i = start - 1; i >= 0; i--) cells += '<div class="dim">' + (prev - i) + "</div>";
      for (var d = 1; d <= days; d++) {
        var date=new Date(y,m,d), k=key(date);
        var today = y === now.getFullYear() && m === now.getMonth() && d === now.getDate();
        var has=events.some(function(e){return e.date===k});
        cells += '<button type="button" class="nx-cal-day ' + (today ? "today" : "") + (selected===k?" sel":"") + '" data-day="'+k+'">' + d + (has?'<i class="nx-cal-dot"></i>':"") + "</button>";
      }
      var dayEvents=selected?events.filter(function(e){return e.date===selected}).sort(function(a,b){return (a.time||"").localeCompare(b.time||"")}):[];
      var upcoming=events.filter(function(e){return e.date>=key(now)}).sort(function(a,b){return (a.date+a.time).localeCompare(b.date+b.time)}).slice(0,8);
      body.innerHTML = '<div class="nx-app-pad">' + hero(app, now.toLocaleDateString(undefined,
        { weekday: "long", month: "long", day: "numeric", year: "numeric" })) +
        '<div class="nx-maps-btns" style="margin-bottom:14px"><button type="button" class="nx-maps-btn ghost" id="nxCalPrev">‹ Prev</button>' +
        '<button type="button" class="nx-maps-btn ghost" id="nxCalToday">Today</button>' +
        '<strong style="align-self:center;flex:1;text-align:center">' +
        first.toLocaleDateString(undefined, { month: "long", year: "numeric" }) + "</strong>" +
        '<button type="button" class="nx-maps-btn ghost" id="nxCalNext">Next ›</button></div>' +
        '<div class="nx-cal-grid">' + cells + "</div>" +
        '<h3 class="nx-pro-h">'+(selected?esc(new Date(selected+"T12:00").toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})):"Tap a day to add an event")+'</h3>' +
        (selected?'<form id="nxCalForm" class="nx-pro-form"><input name="title" placeholder="Event title" required><input name="time" type="time"><input name="place" placeholder="Place (optional)"><button class="nx-maps-btn">Add event</button></form>':"") +
        '<div class="nx-news-list" style="margin-top:10px">'+(dayEvents.length?dayEvents.map(function(e){
          return '<div class="nx-news-card"><strong>'+esc(e.title)+'</strong><span>'+esc([e.time,e.place].filter(Boolean).join(" · "))+'</span><div class="nx-pro-actions"><button type="button" data-del-ev="'+e.id+'">Delete</button></div></div>';
        }).join(""):(selected?'<p class="nx-win-loading">No events this day.</p>':""))+'</div>' +
        '<h3 class="nx-pro-h">Upcoming</h3><div class="nx-news-list">'+(upcoming.length?upcoming.map(function(e){
          return '<div class="nx-news-card"><strong>'+esc(e.title)+'</strong><span>'+esc(e.date+(e.time?" · "+e.time:"")+(e.place?" · "+e.place:""))+'</span></div>';
        }).join(""):'<p class="nx-win-loading">Nothing upcoming. Events save in this browser.</p>')+'</div></div>';
      body.querySelector("#nxCalPrev").addEventListener("click", function () { m--; if (m < 0) { m = 11; y--; } render(); });
      body.querySelector("#nxCalNext").addEventListener("click", function () { m++; if (m > 11) { m = 0; y++; } render(); });
      body.querySelector("#nxCalToday").addEventListener("click", function () { y=now.getFullYear(); m=now.getMonth(); selected=key(now); render(); });
      body.querySelectorAll("[data-day]").forEach(function(b){b.addEventListener("click",function(){selected=b.dataset.day;render();})});
      var form=body.querySelector("#nxCalForm");
      if(form)form.addEventListener("submit",function(e){e.preventDefault();
        var f=e.target.elements;
        events.push({id:Date.now().toString(36),date:selected,title:f.title.value.trim(),time:f.time.value,place:f.place.value.trim()});
        persist(); render();});
      body.querySelectorAll("[data-del-ev]").forEach(function(b){b.addEventListener("click",function(){
        events=events.filter(function(e){return e.id!==b.dataset.delEv}); persist(); render();})});
    }
    render();
  }
  function buildSearch(body, app) {
    var recent=[]; try{recent=JSON.parse(localStorage.getItem("nexus-search-recent")||"[]")}catch(e){}
    var trending=["Nexus AI","weather today","top news","stock market","near me","how to"];
    body.innerHTML = '<div class="nx-app-pad">' + hero(app, "Search the web with Nexus — results open on the homepage.") +
      '<form class="nx-route-field"><input id="nxSearchQ" type="search" placeholder="Search the web" aria-label="Search the web" autocomplete="off"></form>' +
      '<div id="nxSearchSug" class="nx-news-list" style="margin-top:10px"></div>' +
      (recent.length?'<h3 class="nx-pro-h">Recent</h3><div class="nx-pro-chips">'+recent.map(function(q){return '<button type="button" class="nx-pro-chip" data-q="'+esc(q)+'">'+esc(q)+'</button>'}).join("")+'<button type="button" class="nx-pro-chip" id="nxSearchClear">Clear</button></div>':"") +
      '<h3 class="nx-pro-h">Trending</h3><div class="nx-pro-chips">'+trending.map(function(q){return '<button type="button" class="nx-pro-chip" data-q="'+esc(q)+'">'+esc(q)+'</button>'}).join("")+'</div></div>';
    var input = body.querySelector("#nxSearchQ"), sug=body.querySelector("#nxSearchSug"), timer=null;
    function go(q){
      q=(q||"").trim(); if(!q)return;
      recent=[q].concat(recent.filter(function(x){return x!==q})).slice(0,8);
      try{localStorage.setItem("nexus-search-recent",JSON.stringify(recent))}catch(e){}
      closeApp("search");
      var main = document.getElementById("q"), form = document.getElementById("searchForm");
      if (main && form) { main.value = q; form.requestSubmit(); }
      else location.href="/?q="+encodeURIComponent(q);
    }
    setTimeout(function () { input.focus(); }, 150);
    body.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); go(input.value); });
    body.querySelectorAll("[data-q]").forEach(function(b){b.addEventListener("click",function(){go(b.dataset.q)})});
    var clear=body.querySelector("#nxSearchClear");
    if(clear)clear.addEventListener("click",function(){try{localStorage.removeItem("nexus-search-recent")}catch(e){} buildSearch(body,app);});
    input.addEventListener("input",function(){
      clearTimeout(timer); var q=input.value.trim();
      if(q.length<2){sug.innerHTML="";return;}
      timer=setTimeout(function(){
        fetch("/api/suggest?q="+encodeURIComponent(q)).then(function(r){return r.json()}).then(function(d){
          var rows=(d.suggestions||d.results||[]).slice(0,6);
          sug.innerHTML=rows.map(function(s){var t=typeof s==="string"?s:(s.text||s.title||"");return t?'<button type="button" class="nx-news-card" data-sug="'+esc(t)+'"><strong>'+esc(t)+'</strong></button>':""}).join("");
          sug.querySelectorAll("[data-sug]").forEach(function(b){b.addEventListener("click",function(){go(b.dataset.sug)})});
        }).catch(function(){sug.innerHTML="";});
      },220);
    });
  }

  /* ================= Nexus Maps =================
     Real slippy map from OpenStreetMap tiles (no CDN library), driving
     routes from OSRM, place search via Nexus /api/geocode, live
     geolocation with a car marker + follow mode. */
  function buildMaps(body, rec) {
    body.style.overflow = "hidden";
    body.innerHTML =
      '<div class="nx-maps">' +
      '<aside class="nx-maps-side"><h2>Nexus Maps</h2><p class="sub">Where you are, where you want to go — real driving directions.</p>' +
      '<form class="nx-route-box" id="nxRouteForm">' +
      '<label class="nx-route-field"><span class="nx-route-dot from"></span>' +
      '<input id="nxFrom" placeholder="From — your location" autocomplete="off" aria-label="Starting point"></label>' +
      '<label class="nx-route-field"><span class="nx-route-dot to"></span>' +
      '<input id="nxTo" placeholder="Where do you want to go?" autocomplete="off" aria-label="Destination"></label>' +
      '<div class="nx-maps-btns"><button type="submit" class="nx-maps-btn">Directions</button>' +
      '<button type="button" class="nx-maps-btn ghost" id="nxGoBtn" title="Fly to this place, anywhere in the world">🔎 Go there</button>' +
      '<button type="button" class="nx-maps-btn ghost" id="nxSwap" title="Swap start and destination">⇅</button></div>' +
      '<div class="nx-maps-btns"><button type="button" class="nx-maps-btn car" id="nxCarBtn" aria-pressed="false">🚗 Start guidance</button>' +
      '<button type="button" class="nx-maps-btn ghost" id="nxLocateBtn">◎ My location</button></div>' +
      '<div class="nx-maps-btns"><button type="button" class="nx-maps-btn ghost" id="nxVoiceBtn" aria-pressed="true">🔊 Voice on</button>' +
      '<button type="button" class="nx-maps-btn ghost" id="nxLayerBtn" aria-pressed="false">🛰 Satellite</button></div>' +
      "</form>" +
      '<div class="nx-gps-status" id="nxGpsStatus" role="status"><span class="nx-gps-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
      '<span id="nxGpsText">GPS searching · high accuracy</span>' +
      '<span class="nx-gps-hint">tap GPS / marker to change car</span></div>' +
      '<p class="nx-maps-status" id="nxMapsStatus" role="status">Finding your location…</p>' +
      '<div class="nx-route-summary" id="nxRouteSummary"></div>' +
      '<ol class="nx-steps" id="nxSteps"></ol></aside>' +
      '<div class="nx-map-wrap" id="nxMapWrap"><div class="nx-map-tiles" id="nxTiles"></div>' +
      '<svg class="nx-map-svg" id="nxMapSvg" aria-hidden="true"></svg>' +
      '<div class="nx-turn-banner" id="nxTurnBanner" role="status"><span class="nx-turn-arrow" id="nxTurnArrow">↑</span>' +
      '<span class="nx-turn-copy"><strong id="nxTurnText">Guidance ready</strong><small id="nxTurnSub">Get a route, then tap Start guidance</small></span>' +
      '<span class="nx-turn-dist" id="nxTurnDist"></span></div>' +
      '<div class="nx-map-ctl"><button type="button" id="nxZoomIn" aria-label="Zoom in">+</button>' +
      '<button type="button" id="nxZoomOut" aria-label="Zoom out">−</button>' +
      '<button type="button" id="nxRecenter" aria-label="Recenter on me">◎</button></div>' +
      '<div class="nx-car-hud" id="nxCarHud"><div><span class="speed" id="nxSpeed">0</span><small>mph</small></div>' +
      '<div><strong id="nxHudEta">Guidance</strong><small id="nxHudSub">Following your car</small></div>' +
      '<div class="nx-hud-gps"><strong id="nxHudGps">GPS —</strong><small>accuracy</small></div></div>' +
      '<div class="nx-map-attr" id="nxMapAttr">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · Routes © OSRM</div>' +
      "</div></div>";

    var wrap = body.querySelector("#nxMapWrap"), tiles = body.querySelector("#nxTiles"),
        svg = body.querySelector("#nxMapSvg"), status = body.querySelector("#nxMapsStatus"),
        fromInput = body.querySelector("#nxFrom"), toInput = body.querySelector("#nxTo"),
        summary = body.querySelector("#nxRouteSummary"), stepsEl = body.querySelector("#nxSteps"),
        carBtn = body.querySelector("#nxCarBtn"), hud = body.querySelector("#nxCarHud"),
        voiceBtn = body.querySelector("#nxVoiceBtn"), layerBtn = body.querySelector("#nxLayerBtn"),
        gpsStatus = body.querySelector("#nxGpsStatus"), gpsText = body.querySelector("#nxGpsText"),
        turnBanner = body.querySelector("#nxTurnBanner"), turnArrow = body.querySelector("#nxTurnArrow"),
        turnText = body.querySelector("#nxTurnText"), turnSub = body.querySelector("#nxTurnSub"),
        turnDist = body.querySelector("#nxTurnDist"), mapAttr = body.querySelector("#nxMapAttr");

    var center = { lat: 40.7128, lon: -74.0060 };  // fallback: New York
    var zoom = 12, me = null, prevMe = null, heading = 0, speedMph = 0, gpsAccuracy = null;
    var dest = null, routeCoords = [], routeSteps = [], routeMeta = null;
    var carMode = false, guidance = false, follow = true, arrived = false, watchId = null, destroyed = false;
    var satellite = false, wakeLock = null, offRouteCount = 0, lastRerouteAt = 0, rerouting = false;
    var viewLocked = false, gpsRetryTimer = null, gpsRetryMs = 3000, gpsErrorShown = false;
    var dispMe = null, dispTimer = null;
    var MARKERS = ["Navigation arrow", "Blue car", "Red car", "GPS dot"];
    var markerStyle = 0;
    try { markerStyle = Math.abs(parseInt(localStorage.getItem("nexus2-marker-style") || "0", 10)) % MARKERS.length; } catch (e) {}
    var spoken = {}, lastNextIndex = -1;
    var voiceOn = true;
    try { voiceOn = localStorage.getItem("nexus2-maps-voice") !== "off"; } catch (e) {}

    function project(lat, lon, z) {
      var scale = 256 * Math.pow(2, z);
      var x = (lon + 180) / 360 * scale;
      var s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * Math.PI / 180);
      var y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale;
      return { x: x, y: y };
    }
    function unproject(x, y, z) {
      var scale = 256 * Math.pow(2, z);
      var lon = x / scale * 360 - 180;
      var n = Math.PI - 2 * Math.PI * y / scale;
      var lat = 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
      return { lat: lat, lon: lon };
    }
    function toScreen(lat, lon) {
      var c = project(center.lat, center.lon, zoom), p = project(lat, lon, zoom);
      return { x: p.x - c.x + wrap.clientWidth / 2, y: p.y - c.y + wrap.clientHeight / 2 };
    }
    function render() {
      if (destroyed || !wrap.clientWidth) return;
      var c = project(center.lat, center.lon, zoom);
      var x0 = c.x - wrap.clientWidth / 2, y0 = c.y - wrap.clientHeight / 2;
      var tx0 = Math.floor(x0 / 256), ty0 = Math.floor(y0 / 256);
      var tx1 = Math.floor((x0 + wrap.clientWidth) / 256), ty1 = Math.floor((y0 + wrap.clientHeight) / 256);
      var max = Math.pow(2, zoom), html = "";
      for (var tx = tx0; tx <= tx1; tx++) {
        for (var ty = ty0; ty <= ty1; ty++) {
          if (ty < 0 || ty >= max) continue;
          var wx = ((tx % max) + max) % max;
          var tileUrl = satellite
            ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + zoom + "/" + ty + "/" + wx
            : "https://tile.openstreetmap.org/" + zoom + "/" + wx + "/" + ty + ".png";
          html += '<img alt="" draggable="false" src="' + tileUrl +
            '" style="left:' + (tx * 256 - x0) + "px;top:" + (ty * 256 - y0) + 'px">';
        }
      }
      tiles.innerHTML = html;
      var s = "";
      if (routeCoords.length > 1) {
        var pts = routeCoords.map(function (co) {
          var p = toScreen(co[1], co[0]);
          return p.x.toFixed(1) + "," + p.y.toFixed(1);
        }).join(" ");
        s += '<polyline points="' + pts + '" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>' +
             '<polyline points="' + pts + '" fill="none" stroke="#2f7df6" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>';
        if (guidance && me) {
          var near = nearestOnRoute(routeCoords, me);
          if (near && near.segmentIndex > 0) {
            var donePts = routeCoords.slice(0, near.segmentIndex + 1)
              .concat([[near.point.lon, near.point.lat]]).map(function (co) {
                var p2 = toScreen(co[1], co[0]);
                return p2.x.toFixed(1) + "," + p2.y.toFixed(1);
              }).join(" ");
            s += '<polyline points="' + donePts + '" fill="none" stroke="#94a3b8" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>';
          }
        }
      }
      if (dest) {
        var d = toScreen(dest.lat, dest.lon);
        s += '<g transform="translate(' + d.x + "," + d.y + ')">' +
          '<path d="M0 0 C-11 -16 -15 -22 -15 -30 A15 15 0 1 1 15 -30 C15 -22 11 -16 0 0Z" fill="#ff4d6d" stroke="#fff" stroke-width="2.5"/>' +
          '<circle cx="0" cy="-30" r="6" fill="#fff"/></g>';
      }
      if (me) {
        var shown = dispMe || me;
        var m = toScreen(shown.lat, shown.lon);
        if (gpsAccuracy != null && isFinite(gpsAccuracy)) {
          var mpp = 156543.03392 * Math.cos(me.lat * Math.PI / 180) / Math.pow(2, zoom);
          var accR = Math.max(14, Math.min(220, gpsAccuracy / Math.max(mpp, 0.01)));
          s += '<circle cx="' + m.x + '" cy="' + m.y + '" r="' + accR.toFixed(1) +
            '" fill="rgba(47,125,246,.10)" stroke="rgba(47,125,246,.35)" stroke-width="1.5"/>';
        }
        s += '<g class="nx-me-marker" transform="translate(' + m.x + "," + m.y + ") rotate(" + heading + ')">' +
          '<circle r="23" fill="rgba(47,125,246,.20)"/>';
        if (markerStyle === 1 || markerStyle === 2) {
          var bodyFill = markerStyle === 1 ? "#2563eb" : "#e11d48";
          s += '<rect x="-11" y="-19" width="22" height="38" rx="8" fill="' + bodyFill + '" stroke="#fff" stroke-width="2.5"/>' +
            '<rect x="-8" y="-11" width="16" height="13" rx="4" fill="#dbeafe"/>' +
            '<rect x="-8" y="4" width="16" height="9" rx="3" fill="#93c5fd"/>' +
            '<rect x="-14" y="-14" width="4" height="9" rx="2" fill="#111827"/><rect x="10" y="-14" width="4" height="9" rx="2" fill="#111827"/>' +
            '<rect x="-14" y="7" width="4" height="9" rx="2" fill="#111827"/><rect x="10" y="7" width="4" height="9" rx="2" fill="#111827"/>' +
            '<circle cx="-6" cy="-17" r="2.4" fill="#fef08a"/><circle cx="6" cy="-17" r="2.4" fill="#fef08a"/>';
        } else if (markerStyle === 3) {
          s += '<path d="M0 -26 L10 -6 L-10 -6 Z" fill="rgba(47,125,246,.55)"/>' +
            '<circle r="9" fill="#2f7df6" stroke="#fff" stroke-width="3"/>';
        } else {
          s += '<path d="M0 -18 L12 14 L0 8 L-12 14 Z" fill="#2f7df6" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>';
        }
        s += "</g>";
      }
      svg.innerHTML = s;
    }
    rec.onFocus = render;
    var resizeObs = null;
    if ("ResizeObserver" in window) {
      resizeObs = new ResizeObserver(render);
      resizeObs.observe(wrap);
    }
    setTimeout(render, 60);

    /* pan + zoom */
    var drag = null;
    function cycleMarker() {
      markerStyle = (markerStyle + 1) % MARKERS.length;
      try { localStorage.setItem("nexus2-marker-style", String(markerStyle)); } catch (e) {}
      setStatus("GPS marker: " + MARKERS[markerStyle] + ". Tap the GPS pill or your marker again to change it.");
      render();
    }
    gpsStatus.title = "Tap to change the car / arrow marker";
    gpsStatus.style.cursor = "pointer";
    gpsStatus.addEventListener("click", cycleMarker);
    wrap.addEventListener("pointerdown", function (e) {
      if (e.target.closest(".nx-map-ctl")) return;
      if (me) {
        var rect = wrap.getBoundingClientRect();
        var mp = toScreen((dispMe || me).lat, (dispMe || me).lon);
        if (Math.hypot(e.clientX - rect.left - mp.x, e.clientY - rect.top - mp.y) <= 36) {
          cycleMarker();
          return;
        }
      }
      viewLocked = true;
      drag = { x: e.clientX, y: e.clientY, c: project(center.lat, center.lon, zoom) };
      wrap.setPointerCapture(e.pointerId);
      if (carMode && follow) {
        follow = false;
        setStatus("Map follow paused so you can look around. Guidance keeps running — tap ◎ to follow your car again.");
      }
    });
    wrap.addEventListener("pointermove", function (e) {
      if (!drag) return;
      center = unproject(drag.c.x - (e.clientX - drag.x), drag.c.y - (e.clientY - drag.y), zoom);
      render();
    });
    ["pointerup", "pointercancel"].forEach(function (ev) {
      wrap.addEventListener(ev, function () { drag = null; });
    });
    wrap.addEventListener("wheel", function (e) {
      e.preventDefault();
      viewLocked = true;
      zoom = Math.max(2, Math.min(19, zoom + (e.deltaY < 0 ? 1 : -1)));
      render();
    }, { passive: false });
    body.querySelector("#nxZoomIn").addEventListener("click", function () { zoom = Math.min(19, zoom + 1); render(); });
    body.querySelector("#nxZoomOut").addEventListener("click", function () { zoom = Math.max(2, zoom - 1); render(); });
    body.querySelector("#nxRecenter").addEventListener("click", function () {
      follow = true;
      viewLocked = false;
      if (me) { center = { lat: me.lat, lon: me.lon }; zoom = Math.max(zoom, guidance ? 17 : 15); render(); }
      else locate(true);
    });

    function setStatus(text) { status.textContent = text; }
    function updateGpsUi() {
      var sig = gpsSignal(gpsAccuracy);
      gpsStatus.dataset.bars = sig.bars;
      gpsText.textContent = gpsAccuracy == null
        ? "GPS searching · high accuracy"
        : sig.label + " · ±" + Math.round(gpsAccuracy) + " m";
      body.querySelector("#nxHudGps").textContent =
        gpsAccuracy == null ? "GPS —" : "±" + Math.round(gpsAccuracy) + " m";
    }
    function speak(text, key) {
      if (!voiceOn || !("speechSynthesis" in window) || destroyed) return;
      if (key) { if (spoken[key]) return; spoken[key] = true; }
      try {
        var u = new SpeechSynthesisUtterance(text);
        u.rate = 1.02;
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }
    function syncVoiceBtn() {
      voiceBtn.setAttribute("aria-pressed", String(voiceOn));
      voiceBtn.textContent = voiceOn ? "🔊 Voice on" : "🔇 Voice off";
    }
    syncVoiceBtn();
    voiceBtn.addEventListener("click", function () {
      voiceOn = !voiceOn;
      try { localStorage.setItem("nexus2-maps-voice", voiceOn ? "on" : "off"); } catch (e) {}
      syncVoiceBtn();
      if (voiceOn) speak("Voice guidance on.");
      else if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setStatus(voiceOn ? "Voice guidance on." : "Voice guidance off. The next-turn banner stays on screen.");
    });
    layerBtn.addEventListener("click", function () {
      satellite = !satellite;
      layerBtn.setAttribute("aria-pressed", String(satellite));
      layerBtn.textContent = satellite ? "🗺 Street map" : "🛰 Satellite";
      mapAttr.innerHTML = satellite
        ? 'Imagery © Esri, Maxar, Earthstar Geographics · Routes © OSRM'
        : '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · Routes © OSRM';
      setStatus(satellite ? "Satellite layer on." : "Street map layer on.");
      render();
    });
    function requestWakeLock() {
      if (!guidance || !("wakeLock" in navigator) || wakeLock) return;
      navigator.wakeLock.request("screen").then(function (lock) {
        wakeLock = lock;
        lock.addEventListener("release", function () { if (wakeLock === lock) wakeLock = null; });
      }).catch(function () { /* unsupported / denied: guidance still works */ });
    }
    function releaseWakeLock() {
      if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
    }
    function onVisibility() {
      if (document.visibilityState === "visible") {
        if (guidance) requestWakeLock();
        startWatch();
      }
    }
    document.addEventListener("visibilitychange", onVisibility);

    function setBanner(arrow, text, sub, dist) {
      turnBanner.classList.add("show");
      turnArrow.textContent = arrow || "↑";
      turnText.textContent = text;
      turnSub.textContent = sub || "";
      turnDist.textContent = dist || "";
    }
    function updateGuidance() {
      if (!guidance || !me || !routeCoords.length || !dest) return;
      var near = nearestOnRoute(routeCoords, me);
      if (!near) return;
      var destDist = haversineM(me, dest);
      var remainingM = Math.max(0, near.totalM - near.traveledM);
      if (routeMeta && near.totalM > 0) {
        remainingM = remainingM / near.totalM * routeMeta.distance;
      }
      var remainingSec = routeMeta && routeMeta.distance > 0
        ? routeMeta.duration * remainingM / routeMeta.distance : 0;
      var eta = new Date(Date.now() + remainingSec * 1000);
      body.querySelector("#nxHudEta").textContent =
        fmtTime(remainingSec) + " · " + fmtDist(remainingM) + " left";
      body.querySelector("#nxHudSub").textContent =
        "Arrive " + eta.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) +
        (dest.name ? " · " + dest.name : "");

      if (!arrived && (destDist <= 40 || remainingM <= 35)) {
        arrived = true;
        setBanner("🏁", "You have arrived", dest.name || "Destination", "");
        setStatus("You have arrived at " + (dest.name || "your destination") + ".");
        speak("You have arrived at your destination.", "arrived");
        releaseWakeLock();
        return;
      }
      if (arrived) return;

      /* off-route: require repeated fixes beyond an accuracy-aware
         threshold so one noisy GPS point never triggers a reroute */
      if (near.distanceM > offRouteThresholdM(gpsAccuracy) && destDist > 120) {
        offRouteCount++;
        setBanner("↻", "Off route", "Finding a new route…", fmtDist(near.distanceM) + " away");
        if (offRouteCount >= 3 && !rerouting && Date.now() - lastRerouteAt > 15000) {
          rerouting = true;
          lastRerouteAt = Date.now();
          offRouteCount = 0;
          setStatus("You went off route — rerouting from where you are now…");
          speak("Rerouting.", "reroute-" + lastRerouteAt);
          route({ lat: me.lat, lon: me.lon, name: "Your location" }, dest, { reroute: true })
            .catch(function () {
              setStatus("Reroute failed — check connection. Keep driving safely; guidance will retry.");
            })
            .then(function () { rerouting = false; updateGuidance(); });
        }
        return;
      }
      offRouteCount = 0;

      var next = nextManeuver(routeSteps, near.traveledM);
      if (!next) {
        setBanner("🏁", "Arrive at your destination", dest.name || "", fmtDist(destDist));
        return;
      }
      var step = next.step;
      setBanner(step.arrow, step.text,
        next.distanceM > 900 ? "Then follow the blue route" : "Get ready",
        fmtDist(next.distanceM));
      if (next.index !== lastNextIndex) {
        lastNextIndex = next.index;
        stepsEl.querySelectorAll("li").forEach(function (li, i) {
          li.classList.toggle("active", i === next.index);
        });
        var active = stepsEl.children[next.index];
        if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
      }
      /* voice at ~500 m, ~200 m and at the turn, once each */
      var dist = next.distanceM, label = step.text;
      if (dist <= 550 && dist > 260) speak("In " + fmtDist(dist) + ", " + label + ".", "m" + next.index + "-500");
      else if (dist <= 260 && dist > 80) speak("In " + fmtDist(dist) + ", " + label + ".", "m" + next.index + "-200");
      else if (dist <= 80) speak(label + " now.", "m" + next.index + "-now");
    }

    function onPosition(pos, opts) {
      opts = opts || {};
      var first = !!opts.first;
      prevMe = me;
      me = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      gpsAccuracy = pos.coords.accuracy != null && isFinite(pos.coords.accuracy)
        ? pos.coords.accuracy : null;
      if (pos.coords.heading != null && !isNaN(pos.coords.heading) && pos.coords.heading >= 0) {
        heading = pos.coords.heading;
      } else if (prevMe && haversineM(prevMe, me) > 8) {
        heading = bearingDeg(prevMe, me);
      }
      speedMph = pos.coords.speed != null && !isNaN(pos.coords.speed) && pos.coords.speed >= 0
        ? Math.round(pos.coords.speed * 2.237)
        : (prevMe && pos.timestamp ? speedMph : 0);
      gpsRetryMs = 3000;
      gpsErrorShown = false;
      if (!dispMe) dispMe = { lat: me.lat, lon: me.lon };
      if (!dispTimer) {
        dispTimer = setInterval(function () {
          if (destroyed || !me || !dispMe) return;
          var dLat = me.lat - dispMe.lat, dLon = me.lon - dispMe.lon;
          if (Math.abs(dLat) < 1e-7 && Math.abs(dLon) < 1e-7) return;
          dispMe = { lat: dispMe.lat + dLat * 0.35, lon: dispMe.lon + dLon * 0.35 };
          if (carMode && follow) center = { lat: dispMe.lat, lon: dispMe.lon };
          render();
        }, 60);
      }
      body.querySelector("#nxSpeed").textContent = speedMph;
      updateGpsUi();
      if (!fromInput.value) fromInput.placeholder = "From — your location";
      if (opts.force || (carMode && follow) || (first && !viewLocked && !dest)) {
        center = { lat: me.lat, lon: me.lon };
        if (opts.force || first) zoom = Math.max(zoom, 15);
        else if (guidance) zoom = Math.max(zoom, 17);
      }
      if (first && !guidance && !dest) {
        setStatus("You are here (GPS ±" + Math.round(gpsAccuracy || 0) +
          " m). Type where you want to go, then tap Directions.");
      }
      updateGuidance();
      render();
    }
    function locationErrorText(err) {
      if (err && err.code === 1) {
        return "Location permission was denied, so live guidance cannot follow your car. " +
          "Allow location for this site in your browser settings, then tap My location. " +
          "You can still type a starting place and destination for directions.";
      }
      if (err && err.code === 3) {
        return "GPS timed out — satellite signal may be weak. Move near a window or outdoors, " +
          "then tap My location. You can still type a starting place instead.";
      }
      return "Your position is unavailable right now (weak GPS signal). The map starts in New York; " +
        "type a starting place and destination, or tap My location to try again.";
    }
    function locate(manual) {
      if (!navigator.geolocation) {
        gpsText.textContent = "GPS not available in this browser";
        setStatus("Location is not available in this browser, so live guidance cannot follow your car. " +
          "Type a starting place and a destination instead.");
        render();
        return;
      }
      if (manual) { viewLocked = false; setStatus("Finding your location with high-accuracy GPS… allow location if your browser asks."); }
      navigator.geolocation.getCurrentPosition(
        function (pos) { onPosition(pos, { first: true, force: !!manual }); },
        function (err) {
          gpsAccuracy = null;
          updateGpsUi();
          if (manual || !viewLocked) setStatus(locationErrorText(err));
          render();
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
      if (manual) { /* user asked explicitly */ }
    }
    body.querySelector("#nxLocateBtn").addEventListener("click", function () { locate(true); });

    function startWatch() {
      if (watchId != null || !navigator.geolocation || destroyed) return;
      watchId = navigator.geolocation.watchPosition(
        function (pos) { onPosition(pos, {}); },
        function (err) {
          gpsText.textContent = err && err.code === 1
            ? "GPS blocked · allow location" : "GPS reconnecting · high accuracy";
          if (guidance || !gpsErrorShown) {
            gpsErrorShown = true;
            if (!viewLocked || guidance) setStatus(locationErrorText(err) + (guidance
              ? " Guidance is paused until GPS returns — drive safely and do not use the phone while moving."
              : ""));
          }
          /* Keep trying to connect: satellite fixes often arrive late,
             especially indoors or right after permission is granted. */
          if (err && err.code !== 1 && !gpsRetryTimer) {
            gpsRetryTimer = setTimeout(function () {
              gpsRetryTimer = null;
              if (destroyed) return;
              if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
              watchId = null;
              startWatch();
            }, gpsRetryMs);
            gpsRetryMs = Math.min(30000, gpsRetryMs * 2);
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    }
    function setCarMode(on) {
      if (on) {
        if (!navigator.geolocation) {
          setStatus("Live guidance needs location, which this browser does not provide. " +
            "Type a starting place and destination for directions instead.");
          return;
        }
        carMode = true;
        follow = true;
        guidance = !!(routeCoords.length && dest);
        arrived = false;
        spoken = {};
        lastNextIndex = -1;
        offRouteCount = 0;
        carBtn.setAttribute("aria-pressed", "true");
        carBtn.textContent = guidance ? "■ End guidance" : "■ Stop following";
        hud.classList.add("show");
        zoom = Math.max(zoom, guidance ? 17 : 16);
        if (me) center = { lat: me.lat, lon: me.lon };
        startWatch();
        if (guidance) {
          requestWakeLock();
          setBanner("↑", "Guidance started", dest.name ? "To " + dest.name : "", "");
          setStatus("Guidance on — Nexus Maps follows your car, calls out turns" +
            (voiceOn ? " by voice" : "") + ", reroutes if you go off route, and keeps the screen awake where supported.");
          speak("Guidance started." + (dest.name ? " Heading to " + dest.name + "." : ""), "start");
          if (!me) locate(true);
          else if (nearestOnRoute(routeCoords, me).distanceM > 250 && !rerouting) {
            rerouting = true;
            lastRerouteAt = Date.now();
            route({ lat: me.lat, lon: me.lon, name: "Your location" }, dest, { reroute: true })
              .catch(function () {})
              .then(function () { rerouting = false; updateGuidance(); });
          } else updateGuidance();
        } else {
          setBanner("🚗", "Following your car", "Get a route for turn-by-turn guidance", "");
          setStatus("Following your car with high-accuracy GPS. Type a destination and tap Directions for turn-by-turn guidance.");
          if (!me) locate(true);
        }
      } else {
        carMode = false;
        guidance = false;
        follow = true;
        carBtn.setAttribute("aria-pressed", "false");
        carBtn.textContent = "🚗 Start guidance";
        hud.classList.remove("show");
        turnBanner.classList.remove("show");
        releaseWakeLock();
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        setStatus("Guidance ended. Tap Directions for a route, or Start guidance to follow your car.");
      }
      render();
    }
    carBtn.addEventListener("click", function () { setCarMode(!carMode); });

    function geocode(q) {
      return fetch("/api/geocode?q=" + encodeURIComponent(q))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.found) throw new Error("Could not find “" + q + "”. Try adding a city or country.");
          return { lat: d.lat, lon: d.lon, name: d.name || q, bbox: d.bbox || null, type: d.type || "" };
        });
    }
    function fitBounds(bbox, fallbackZoom) {
      if (!bbox || bbox.length !== 4 || !wrap.clientWidth) { zoom = fallbackZoom || 12; render(); return; }
      var south = bbox[0], north = bbox[1], west = bbox[2], east = bbox[3];
      /* Arctic territories (Canada/Russia) would force a whole-world
         zoom; frame the populated part instead. */
      if (north - south > 30) north = south + 30;
      center = { lat: (south + north) / 2, lon: (west + east) / 2 };
      for (var z = 17; z >= 2; z--) {
        var a = project(north, west, z), b = project(south, east, z);
        if (Math.abs(b.x - a.x) < wrap.clientWidth * 0.9 &&
            Math.abs(b.y - a.y) < wrap.clientHeight * 0.9) { zoom = z; break; }
        zoom = z;
      }
      render();
    }
    function isLargePlace(place) {
      if (!place) return false;
      if (place.type === "country" || place.type === "state") return true;
      return !!(place.bbox && (Math.abs(place.bbox[3] - place.bbox[2]) > 8 ||
        Math.abs(place.bbox[1] - place.bbox[0]) > 6));
    }
    function flyToPlace(place, note) {
      viewLocked = true;
      follow = false;
      dest = place;
      routeCoords = []; routeSteps = []; routeMeta = null;
      summary.classList.remove("show");
      stepsEl.innerHTML = "";
      turnBanner.classList.remove("show");
      var fallback = place.type === "country" ? 3 : place.type === "state" ? 6 :
        (place.type === "city" || place.type === "town") ? 11 : 14;
      fitBounds(place.bbox, fallback);
      setStatus(note || ("Here's " + place.name + ". Type a city or address and tap Directions for driving directions."));
    }
    function fmtDist(m) {
      return m >= 1609 ? (m / 1609.34).toFixed(m >= 16093 ? 0 : 1) + " mi"
                       : Math.round(m * 3.281) + " ft";
    }
    function fmtTime(sec) {
      var min = Math.round(sec / 60);
      if (min < 60) return min + " min";
      return Math.floor(min / 60) + " hr " + (min % 60) + " min";
    }
    var ARROWS = { left: "↰", right: "↱", "sharp left": "↩", "sharp right": "↪",
                   "slight left": "↖", "slight right": "↗", uturn: "⤴", straight: "↑" };
    function stepText(step) {
      var man = step.maneuver || {}, type = man.type || "", mod = man.modifier || "";
      var road = step.name ? " onto " + step.name : (step.ref ? " onto " + step.ref : "");
      if (type === "depart") return "Start driving" + (step.name ? " on " + step.name : "");
      if (type === "arrive") return "Arrive at your destination";
      if (type === "roundabout" || type === "rotary") return "Take the roundabout" + road;
      if (type === "merge") return "Merge" + road;
      if (type === "on ramp") return "Take the ramp" + road;
      if (type === "off ramp") return "Take the exit" + road;
      if (type === "fork") return "Keep " + (mod || "straight") + road;
      if (type === "end of road") return "Turn " + (mod || "") + road;
      if (mod) return "Turn " + mod + road;
      return "Continue" + road;
    }
    function fitRoute() {
      if (!routeCoords.length) return;
      var lats = routeCoords.map(function (c) { return c[1]; });
      var lons = routeCoords.map(function (c) { return c[0]; });
      center = { lat: (Math.min.apply(null, lats) + Math.max.apply(null, lats)) / 2,
                 lon: (Math.min.apply(null, lons) + Math.max.apply(null, lons)) / 2 };
      for (var z = 17; z >= 2; z--) {
        var a = project(Math.max.apply(null, lats), Math.min.apply(null, lons), z);
        var b = project(Math.min.apply(null, lats), Math.max.apply(null, lons), z);
        if (Math.abs(b.x - a.x) < wrap.clientWidth * 0.86 && Math.abs(b.y - a.y) < wrap.clientHeight * 0.86) {
          zoom = z; break;
        }
        zoom = z;
      }
      render();
    }
    function route(from, to, opts) {
      opts = opts || {};
      if (!opts.reroute) setStatus("Finding the fastest driving route…");
      var url = "https://router.project-osrm.org/route/v1/driving/" +
        from.lon + "," + from.lat + ";" + to.lon + "," + to.lat +
        "?overview=full&geometries=geojson&steps=true";
      return fetch(url).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || d.code !== "Ok" || !d.routes || !d.routes[0]) {
          throw new Error("No driving route found between those places.");
        }
        var r = d.routes[0];
        routeCoords = r.geometry.coordinates;
        dest = to;
        routeMeta = { distance: r.distance, duration: r.duration };
        arrived = false;
        spoken = {};
        lastNextIndex = -1;
        var eta = new Date(Date.now() + r.duration * 1000);
        summary.innerHTML = '<div class="eta">' + fmtTime(r.duration) + '</div><div class="meta">' +
          fmtDist(r.distance) + " · arrive " + eta.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) +
          "<br>To " + esc(to.name) + "</div>";
        summary.classList.add("show");
        body.querySelector("#nxHudEta").textContent = fmtTime(r.duration) + " · " + fmtDist(r.distance);
        body.querySelector("#nxHudSub").textContent = "Arrive " + eta.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        var rawSteps = [];
        (r.legs || []).forEach(function (leg) { rawSteps = rawSteps.concat(leg.steps || []); });
        routeSteps = rawSteps.map(function (step) {
          var man = step.maneuver || {};
          var loc = man.location
            ? { lat: man.location[1], lon: man.location[0] } : null;
          var near = loc ? nearestOnRoute(routeCoords, loc) : null;
          return {
            type: man.type || "", modifier: man.modifier || "",
            text: stepText(step),
            arrow: ARROWS[man.modifier || "straight"] || "↑",
            distance: step.distance || 0, duration: step.duration || 0,
            location: loc, routeM: near ? near.traveledM : null
          };
        });
        stepsEl.innerHTML = routeSteps.map(function (step) {
          return '<li><span class="arr">' + step.arrow + "</span><span>" + esc(step.text) +
            '</span><span class="dist">' + (step.distance ? fmtDist(step.distance) : "") + "</span></li>";
        }).join("");
        if (opts.reroute) {
          setStatus("New route ready — " + fmtTime(r.duration) + ", " + fmtDist(r.distance) + " to go.");
          speak("New route. " + fmtTime(r.duration) + " to your destination.", "newroute-" + Date.now());
        } else if (carMode) {
          guidance = true;
          carBtn.textContent = "■ End guidance";
          requestWakeLock();
          setStatus("Route ready — guidance is on and following your car.");
          speak("Guidance started." + (to.name ? " Heading to " + to.name + "." : ""), "start");
        } else {
          setStatus("Route ready. Tap Start guidance and Nexus Maps will follow your real car, " +
            "call out each turn, and reroute if you go off route.");
          setBanner("↑", "Route ready", "Tap Start guidance when you set off",
            fmtDist(r.distance));
        }
        if (guidance && me) {
          center = { lat: me.lat, lon: me.lon };
          zoom = Math.max(zoom, 17);
          render();
          updateGuidance();
        } else {
          fitRoute();
        }
      });
    }
    body.querySelector("#nxRouteForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var fromQ = fromInput.value.trim(), toQ = toInput.value.trim();
      if (!toQ) { setStatus("Type where you want to go first."); toInput.focus(); return; }
      setStatus("Looking up places…");
      geocode(toQ).then(function (to) {
        /* A whole country/state is a place to fly to, not a driving
           destination -- show all of it, anywhere in the world. */
        if (isLargePlace(to) && !fromQ) { flyToPlace(to); return null; }
        var fromP = fromQ ? geocode(fromQ)
          : me ? Promise.resolve({ lat: me.lat, lon: me.lon, name: "Your location" })
          : null;
        if (!fromP) { flyToPlace(to); return null; }
        return fromP.then(function (from) {
          return route(from, to).catch(function (err) {
            flyToPlace(to, "Here's " + to.name + ". " +
              (err.message || "No driving route there") +
              " — you can still explore it, or type a closer city/address.");
          });
        });
      }).catch(function (err) { setStatus(err.message || "Directions could not load right now."); });
    });
    body.querySelector("#nxGoBtn").addEventListener("click", function () {
      var q = toInput.value.trim() || fromInput.value.trim();
      if (!q) { setStatus("Type a place — a city, country, landmark, anywhere in the world."); toInput.focus(); return; }
      setStatus("Flying to " + q + "…");
      geocode(q).then(function (place) { flyToPlace(place); })
        .catch(function (err) { setStatus(err.message || "Could not find that place."); });
    });
    body.querySelector("#nxSwap").addEventListener("click", function () {
      var t = fromInput.value;
      fromInput.value = toInput.value;
      toInput.value = t;
    });

    updateGpsUi();
    /* Auto-request location as soon as Nexus Maps opens (browser prompt)
       and keep a live GPS watch running so the marker connects and
       moves with you. It never steals the view from a searched place. */
    locate(false);
    startWatch();
    if (rec) rec.onFocus = function () { startWatch(); render(); };
    setTimeout(function () { toInput.focus(); }, 350);

    return function cleanup() {
      destroyed = true;
      guidance = false;
      carMode = false;
      if (gpsRetryTimer) clearTimeout(gpsRetryTimer);
      if (dispTimer) clearInterval(dispTimer);
      if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      document.removeEventListener("visibilitychange", onVisibility);
      releaseWakeLock();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      if (resizeObs) resizeObs.disconnect();
    };
  }

  /* ---------- click wiring: widgets open windows, never scroll ---------- */
  document.addEventListener("click", function (e) {
    var panel = document.getElementById("appsPanel");
    if (panel && panel.classList.contains("editing")) return;  // pin/unpin mode
    var tile = e.target.closest && e.target.closest("#appsPanel [data-app], #appsPanel [data-fav]");
    if (tile) {
      var id = tile.getAttribute("data-app") || tile.getAttribute("data-fav");
      if (id === "os") return;  // Nexus OS keeps its own desktop
      if (APPS[id]) {
        e.preventDefault();
        e.stopPropagation();
        openApp(id);
        return;
      }
    }
    var link = e.target.closest && e.target.closest(
      'a[href="#messages"],a[href="#media"],a[href="#maps"],a[href="#earth"],a[href="#discover"],a[href="#explore"],a[href="#dashboard"],a[href="#stocks"]');
    if (link && !link.closest(".nx-win")) {
      e.preventDefault();
      e.stopPropagation();
      var hash = link.getAttribute("href");
      openApp(hash === "#messages" ? "messages" : hash === "#media" ? "media" : hash === "#maps" ? "maps" : hash === "#earth" ? "earth" :
        hash === "#discover" ? "discover" : hash === "#explore" ? "explore" :
        hash === "#stocks" ? "stocks" : "dashboard");
      return;
    }
    var dead = e.target.closest && e.target.closest('a[href="#quantum"],a[href="#nexusFacility"],a[href="#logo"]');
    if (dead) { e.preventDefault(); e.stopPropagation(); return; }
    var aiBtn = e.target.closest && e.target.closest("#presidentAiMode,#presidentBrainstorm,#presidentPlusAI");
    if (aiBtn) {
      e.preventDefault();
      e.stopPropagation();
      var q = (document.getElementById("q") || {}).value || "";
      q = q.trim();
      var text = aiBtn.id === "presidentBrainstorm"
        ? (q ? "Brainstorm ideas about: " + q : "Brainstorm some fun, creative ideas for me today. Give me 5 different directions.")
        : q;
      location.href = "/ai" + (text ? "?q=" + encodeURIComponent(text) : "");
    }
  }, true);

  /* Ask-a-file: go to the full-screen AI app; attach the file there. */
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "presidentFile" && e.target.files && e.target.files[0]) {
      location.href = "/ai?q=" + encodeURIComponent("Analyze the file I attach next.");
    }
  }, true);

  /* Deep links: #ai / #media open the app window instead of scrolling. */
  function openFromHash() {
    if (location.hash === "#ai") { location.replace("/ai"); return; }
    else if (location.hash === "#quantum" || location.hash === "#nexusFacility") {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      return;
    }
    else if (location.hash === "#messages") openApp("messages");
    else if (location.hash === "#media") openApp("media");
    else if (location.hash === "#discover") openApp("discover");
    else if (location.hash === "#explore") openApp("explore");
    else if (location.hash === "#dashboard") openApp("dashboard");
    else if (location.hash === "#stocks") openApp("stocks");
    else if (location.hash === "#maps") openApp("maps");
    else if (location.hash === "#earth") openApp("earth");
    else if (location.hash.indexOf("#app-") === 0) {
      if (!openApp(location.hash.slice(5))) return;
    }
    else return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }
  window.addEventListener("hashchange", openFromHash);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", openFromHash);
  else openFromHash();

  var panel = document.getElementById("appsPanel");
  if (panel && "MutationObserver" in window) {
    new MutationObserver(sweepHidden).observe(panel, { childList: true, subtree: true });
  }
})();

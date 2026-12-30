/* 🦎 Chameleon UI — the Nexus palette adapts automatically, always dark.
   Drivers (Auto): search-topic mood > holiday > weather > time of day.
   Manual palettes + Off in the 🦎 menu. Choice persists in localStorage. */
(function () {
  "use strict";
  var KEY = "nexus2-chameleon";
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Every palette is dark: deep bg + bright accent. Never light. */
  var PALETTES = {
    dawn:     { label: "Dawn gold",      accent: "#f6c177", accent2: "#f08a5d", bg1: "#171208", bg2: "#0d0a07", glow: "rgba(246,193,119,.20)" },
    morning:  { label: "Morning blue",   accent: "#78b2ff", accent2: "#7c5cff", bg1: "#0a1120", bg2: "#080e19", glow: "rgba(80,140,255,.20)" },
    afternoon:{ label: "Afternoon teal", accent: "#2dd4bf", accent2: "#38bdf8", bg1: "#07181a", bg2: "#061114", glow: "rgba(45,212,191,.18)" },
    sunset:   { label: "Sunset",         accent: "#fb923c", accent2: "#f472b6", bg1: "#1c0f14", bg2: "#120a10", glow: "rgba(251,146,60,.22)" },
    evening:  { label: "Evening indigo", accent: "#818cf8", accent2: "#c084fc", bg1: "#0e0f24", bg2: "#090a18", glow: "rgba(129,140,248,.22)" },
    night:    { label: "Night violet",   accent: "#a78bfa", accent2: "#6366f1", bg1: "#100a24", bg2: "#0a0716", glow: "rgba(167,139,250,.22)" },
    christmas:{ label: "Christmas",      accent: "#f87171", accent2: "#34d399", bg1: "#140d0d", bg2: "#0a100c", glow: "rgba(248,113,113,.20)" },
    newyear:  { label: "New Year gold",  accent: "#fbbf24", accent2: "#f59e0b", bg1: "#171106", bg2: "#0e0a05", glow: "rgba(251,191,36,.24)" },
    halloween:{ label: "Halloween",      accent: "#fb923c", accent2: "#a855f7", bg1: "#170d1f", bg2: "#0e0814", glow: "rgba(251,146,60,.22)" },
    valentine:{ label: "Valentine",      accent: "#f472b6", accent2: "#fb7185", bg1: "#1c0a14", bg2: "#120710", glow: "rgba(244,114,182,.22)" },
    fireworks:{ label: "Fireworks",      accent: "#60a5fa", accent2: "#f87171", bg1: "#0a1024", bg2: "#070a18", glow: "rgba(96,165,250,.24)" },
    shamrock: { label: "Shamrock",       accent: "#4ade80", accent2: "#2dd4bf", bg1: "#07160d", bg2: "#051009", glow: "rgba(74,222,128,.20)" },
    rain:     { label: "Rainy slate",    accent: "#94a3b8", accent2: "#60a5fa", bg1: "#0d1219", bg2: "#090d13", glow: "rgba(148,163,184,.18)" },
    snow:     { label: "Snowy ice",      accent: "#67e8f9", accent2: "#a5f3fc", bg1: "#08141c", bg2: "#060e14", glow: "rgba(103,232,249,.20)" },
    storm:    { label: "Thunderstorm",   accent: "#c084fc", accent2: "#818cf8", bg1: "#130b24", bg2: "#0b0716", glow: "rgba(192,132,252,.24)" },
    sunny:    { label: "Sunny amber",    accent: "#fbbf24", accent2: "#fb923c", bg1: "#171106", bg2: "#0e0a05", glow: "rgba(251,191,36,.20)" },
    cloudy:   { label: "Cloudy grey",    accent: "#a8b6c8", accent2: "#7c93b0", bg1: "#10141b", bg2: "#0b0e13", glow: "rgba(168,182,200,.16)" },
    ocean:    { label: "Ocean",          accent: "#22d3ee", accent2: "#2dd4bf", bg1: "#04161d", bg2: "#031016", glow: "rgba(34,211,238,.22)" },
    ember:    { label: "Ember",          accent: "#fb7185", accent2: "#f97316", bg1: "#1c0a08", bg2: "#120605", glow: "rgba(249,115,22,.24)" },
    forest:   { label: "Forest",         accent: "#4ade80", accent2: "#a3e635", bg1: "#07160d", bg2: "#051009", glow: "rgba(74,222,128,.20)" },
    galaxy:   { label: "Galaxy",         accent: "#c084fc", accent2: "#818cf8", bg1: "#120826", bg2: "#0a0518", glow: "rgba(192,132,252,.26)" },
    mono:     { label: "Mono",           accent: "#e8eaed", accent2: "#9aa0a6", bg1: "#17181a", bg2: "#101112", glow: "rgba(232,234,237,.12)" },
    classic:  { label: "Classic dark",   accent: "#78b2ff", accent2: "#7c5cff", bg1: "#202124", bg2: "#17181a", glow: "rgba(120,178,255,.10)" }
  };
  var MANUAL = ["ocean", "ember", "forest", "galaxy", "sunset", "mono"];

  var MOODS = [
    [/\b(ocean|sea|beach|wave|shark|whale|surf|underwater|coral)\b/i, "ocean"],
    [/\b(fire|volcano|lava|ember|flame|dragon|inferno)\b/i, "ember"],
    [/\b(forest|jungle|tree|garden|nature|plant|rainforest)\b/i, "forest"],
    [/\b(space|galaxy|star|planet|moon|mars|astronaut|nebula|black hole|universe|cosmos)\b/i, "galaxy"],
    [/\b(sunset|sunrise|dusk|golden hour)\b/i, "sunset"],
    [/\b(snow|winter|ice|frozen|arctic|glacier)\b/i, "snow"],
    [/\b(rain|storm|thunder|lightning)\b/i, "storm"],
    [/\b(christmas|santa|holiday lights)\b/i, "christmas"],
    [/\b(halloween|ghost|pumpkin|spooky)\b/i, "halloween"]
  ];

  function mode() {
    try { var m = localStorage.getItem(KEY); return m || "auto"; } catch (e) { return "auto"; }
  }
  function timePalette(d) {
    var h = d.getHours();
    if (h >= 5 && h < 8) return "dawn";
    if (h >= 8 && h < 12) return "morning";
    if (h >= 12 && h < 17) return "afternoon";
    if (h >= 17 && h < 20) return "sunset";
    if (h >= 20 && h < 23) return "evening";
    return "night";
  }
  function holidayPalette(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && day >= 20 && day <= 26) return "christmas";
    if ((m === 12 && day === 31) || (m === 1 && day === 1)) return "newyear";
    if (m === 10 && day >= 25) return "halloween";
    if (m === 2 && (day === 13 || day === 14)) return "valentine";
    if (m === 7 && (day === 3 || day === 4)) return "fireworks";
    if (m === 3 && day === 17) return "shamrock";
    return null;
  }
  function weatherPalette(code) {
    if (code == null || isNaN(code)) return null;
    if ([95, 96, 99].indexOf(code) >= 0) return "storm";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
    if (code === 0 || code === 1) return "sunny";
    if (code === 2 || code === 3 || code === 45 || code === 48) return "cloudy";
    return null;
  }

  var mood = null, moodUntil = 0, weatherPal = null, currentName = "";

  function fetchWeather() {
    var city = null;
    try { city = localStorage.getItem("nexus2-city"); } catch (e) {}
    if (!city) return;
    try {
      var cached = JSON.parse(localStorage.getItem("nexus2-chameleon-weather") || "null");
      if (cached && Date.now() - cached.at < 30 * 60000 && cached.city === city) {
        weatherPal = weatherPalette(cached.code); apply(); return;
      }
    } catch (e) {}
    fetch("/api/weather?q=" + encodeURIComponent(city))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var code = d && d.current ? d.current.weather_code : null;
        weatherPal = weatherPalette(code);
        try { localStorage.setItem("nexus2-chameleon-weather", JSON.stringify({ at: Date.now(), city: city, code: code })); } catch (e) {}
        apply();
      })
      .catch(function () { /* graceful fallback: time/holiday still drive */ });
  }

  var glowA, glowB, glowFlip = false, chip;
  function ensureLayers() {
    if (glowA) return;
    glowA = document.createElement("div"); glowA.className = "chameleon-glow"; glowA.setAttribute("aria-hidden", "true");
    glowB = document.createElement("div"); glowB.className = "chameleon-glow"; glowB.setAttribute("aria-hidden", "true");
    glowA.style.opacity = "1"; glowB.style.opacity = "0";
    document.body.prepend(glowB); document.body.prepend(glowA);
    chip = document.createElement("div"); chip.className = "chameleon-chip"; chip.hidden = true;
    document.body.appendChild(chip);
  }

  function apply() {
    ensureLayers();
    var m = mode();
    var palKey, reason;
    if (m === "off") { palKey = "classic"; reason = "off"; }
    else if (MANUAL.indexOf(m) >= 0) { palKey = m; reason = "manual"; }
    else if (mood && Date.now() < moodUntil) { palKey = mood; reason = "topic mood"; }
    else {
      var hol = holidayPalette(new Date());
      if (hol) { palKey = hol; reason = "holiday"; }
      else if (weatherPal) { palKey = weatherPal; reason = "weather"; }
      else { palKey = timePalette(new Date()); reason = "time of day"; }
    }
    var p = PALETTES[palKey] || PALETTES.morning;
    var root = document.documentElement.style;
    root.setProperty("--ch-accent", p.accent);
    root.setProperty("--ch-accent2", p.accent2);
    root.setProperty("--ch-bg1", p.bg1);
    root.setProperty("--ch-bg2", p.bg2);
    root.setProperty("--ch-glow", p.glow);
    root.setProperty("--accent", p.accent);
    root.setProperty("--accent2", p.accent2);
    root.setProperty("--blue", p.accent);
    document.body.classList.toggle("chameleon-on", m !== "off");
    /* crossfade ambient glow layers for a smooth morph */
    var bg = "radial-gradient(ellipse at 50% 0%, " + p.glow + ", transparent 55rem)," +
             "radial-gradient(ellipse at 85% 90%, " + p.glow + ", transparent 42rem)";
    var show = glowFlip ? glowA : glowB, hide = glowFlip ? glowB : glowA;
    show.style.background = bg;
    if (reduced) { show.style.opacity = m === "off" ? "0" : "1"; hide.style.opacity = "0"; }
    else {
      requestAnimationFrame(function () {
        show.style.opacity = m === "off" ? "0" : "1";
        hide.style.opacity = "0";
      });
    }
    glowFlip = !glowFlip;
    currentName = p.label;
    if (chip) {
      chip.hidden = m === "off";
      chip.textContent = "🦎 Chameleon: " + p.label + (m === "auto" ? " · " + reason : "");
    }
    syncMenu();
  }

  function setMood(text) {
    if (mode() !== "auto" || !text) return;
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i][0].test(text)) {
        mood = MOODS[i][1]; moodUntil = Date.now() + 10 * 60000; apply(); return;
      }
    }
  }

  /* ---- 🦎 button + menu ---- */
  var menu, btn;
  function buildUI() {
    var wrap = document.querySelector("#chameleonWrap");
    btn = document.querySelector("#chameleonBtn");
    if (!wrap || !btn) {
      wrap = document.createElement("span"); wrap.className = "chameleon-wrap";
      btn = document.createElement("button");
      btn.type = "button"; btn.className = "chameleon-btn"; btn.textContent = "🦎";
      btn.title = "Chameleon UI — adaptive dark colors";
      btn.setAttribute("aria-label", "Chameleon UI color mode");
      btn.setAttribute("aria-haspopup", "true"); btn.setAttribute("aria-expanded", "false");
      wrap.appendChild(btn);
    }
    menu = document.createElement("div"); menu.className = "chameleon-menu"; menu.hidden = true;
    menu.setAttribute("role", "menu"); menu.setAttribute("aria-label", "Chameleon color mode");
    var html = "<h4>🦎 Chameleon UI</h4>";
    html += '<button type="button" role="menuitem" data-ch="auto"><span class="ch-dot" style="background:linear-gradient(135deg,#78b2ff,#f472b6)"></span>Auto (time · holiday · weather · topic)<span class="ch-check" hidden>✓</span></button>';
    MANUAL.forEach(function (k) {
      var p = PALETTES[k];
      html += '<button type="button" role="menuitem" data-ch="' + k + '"><span class="ch-dot" style="background:linear-gradient(135deg,' + p.accent + "," + p.accent2 + ')"></span>' + p.label + '<span class="ch-check" hidden>✓</span></button>';
    });
    html += '<button type="button" role="menuitem" data-ch="off"><span class="ch-dot" style="background:#202124"></span>Off (classic dark)<span class="ch-check" hidden>✓</span></button>';
    menu.innerHTML = html;
    wrap.appendChild(menu);

    var anchor = document.querySelector("#presidentThemeBtn");
    if (wrap.parentNode) { /* static placeholder already in place */ }
    else if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(wrap, anchor);
    else {
      btn.classList.add("floating"); menu.classList.add("floating-menu");
      document.body.appendChild(wrap);
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      btn.setAttribute("aria-expanded", String(!menu.hidden));
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".chameleon-wrap")) { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") menu.hidden = true; });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("[data-ch]"); if (!b) return;
      try { localStorage.setItem(KEY, b.getAttribute("data-ch")); } catch (err) {}
      mood = null; menu.hidden = true; apply(); fetchWeather();
    });
  }
  function syncMenu() {
    if (!menu) return;
    var m = mode();
    menu.querySelectorAll("[data-ch]").forEach(function (b) {
      var check = b.querySelector(".ch-check");
      if (check) check.hidden = b.getAttribute("data-ch") !== m;
    });
    if (btn) btn.title = "Chameleon UI: " + currentName + " (" + m + ")";
  }

  function init() {
    buildUI(); apply(); fetchWeather();
    setInterval(apply, 60000); /* minute tick: time-of-day drift, mood expiry */
    var form = document.querySelector("#searchForm");
    if (form) form.addEventListener("submit", function () {
      var q = document.querySelector("#q"); if (q) setMood(q.value);
    });
    var aiForm = document.querySelector("#aiForm");
    if (aiForm) aiForm.addEventListener("submit", function () {
      var i = document.querySelector("#aiInput"); if (i) setMood(i.value);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.NexusChameleon = { setMood: setMood, apply: apply, current: function () { return currentName; } };
})();

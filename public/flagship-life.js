/* 🌱 Nexus Flagship — Life pack (3 features, one file)
   1. Self-Mutating Interface v2  (#fs-mutate)   — window.NexusMutate
   2. Reality-Stitcher            (#fs-stitcher) — live panels fused per query
   3. Living Bio-Organism         (#fs-organism + homepage #fsOrganismHome)
   Dark always · one Nexus AI® · free endpoints only · no payments.
   Layers on top of chameleon.js (palette) — this mutates layout/type/physics.
   Uses window.FS from flagship-core.js; a small shim keeps the homepage
   working if only this file is included there. */
(function () {
  "use strict";

  /* ---------- FS shim (only if flagship-core.js is absent, e.g. homepage) ---------- */
  var FS = window.FS;
  if (!FS) {
    FS = window.FS = {
      esc: function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); },
      clip: function (s, n) { return String(s == null ? "" : s).slice(0, n || 300); },
      param: function (k) { try { return new URLSearchParams(location.search).get(k) || ""; } catch (e) { return ""; } },
      reduced: !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches),
      store: {
        get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
        set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
      },
      get: function (url) { return fetch(url, { credentials: "same-origin" }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || ("HTTP " + r.status)); return d; }); }); },
      post: function (url, body) { return fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || ("HTTP " + r.status)); return d; }); }); },
      aiJson: function (o) { o = o || {}; return FS.post("/api/flagship/ai-json", { system: FS.clip(o.system || "", 4000), user: FS.clip(o.user || "", 8000), task: o.task || "standard", maxTokens: o.maxTokens || 900, liveSearch: !!o.liveSearch }); },
      search: function (q, type) { return FS.post("/api/search", { q: FS.clip(q, 300), type: type || "web" }).then(function (d) { return d.results || []; }); },
      parseJson: function (t, f) { try { var m = String(t || "").match(/\[[\s\S]*\]|\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : f; } catch (e) { return f; } },
      openNew: function (url) { location.href = url; },
      searchNew: function (q) { FS.openNew("/?q=" + encodeURIComponent(q)); },
      feed: function (kind, detail) {
        try {
          var log = FS.store.get("nexus2-organism-feed", []);
          log.push({ kind: kind || "search", detail: FS.clip(detail || "", 120), at: Date.now() });
          FS.store.set("nexus2-organism-feed", log.slice(-200));
          window.dispatchEvent(new CustomEvent("nexus:organism-feed", { detail: { kind: kind, detail: detail } }));
        } catch (e) {}
      },
      mount: function (id, fn) {
        function go() { var el = document.getElementById(id); if (!el || el.dataset.fsMounted) return; el.dataset.fsMounted = "1"; fn(el); }
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
      }
    };
  }
  var esc = FS.esc;
  function safeUrl(u) { u = String(u || ""); return /^https?:\/\//i.test(u) ? u : ""; }
  function num(v, d) { var n = Number(v); return Number.isFinite(n) ? n : (d || 0); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("Timed out")); }, ms || 18000); })]);
  }
  function onReady(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  /* =====================================================================
     1. SELF-MUTATING INTERFACE v2
     ===================================================================== */
  var MUTATE_KEY = "nexus2-mutate";
  var MODES = {
    hacker:    { emoji: "💻", label: "Hacker terminal", desc: "Terminal green, monospace, scanlines, square corners.",
                 re: /\b(code|coding|program(ming|mer)?|python|javascript|typescript|java|rust|golang|debug(ging)?|bug|terminal|linux|hack(ing|er)?|software|developer|algorithm|api|git|compile|function|css|html|cyber ?security|regex|database|sql|kernel)\b/i },
    parchment: { emoji: "📜", label: "Ancient parchment", desc: "Warm dark sepia, serif type, double-ruled borders. Still dark.",
                 re: /\b(history|historical|ancient|medieval|roman|empire|archaeology|manuscript|mythology|greek|egypt(ian)?|pharaoh|viking|castle|renaissance|philosophy|literature|poem|poetry|shakespeare|world war|antique|scroll|dynasty)\b/i },
    ocean:     { emoji: "🌊", label: "Deep ocean", desc: "Deep-sea blues, big soft corners, cards bob like waves.",
                 re: /\b(ocean|sea|beach|whale|shark|coral|surf(ing)?|underwater|tide|marine|island|sailing|aquarium|tsunami|deep sea|jellyfish|octopus|wave)\b/i },
    space:     { emoji: "🚀", label: "Deep space", desc: "Starfield, violet glow, wide-tracked uppercase headings.",
                 re: /\b(space|galaxy|planet|mars|moon|astronaut|nasa|nebula|black hole|universe|cosmos|rocket|telescope|alien|orbit|solar system|star|stars|asteroid|comet)\b/i },
    retro98:   { emoji: "🪟", label: "Retro '98", desc: "Beveled dark teal, square corners, Tahoma — dial-up nostalgia.",
                 re: /\b(retro|windows ?(98|95|xp)|90s|vintage computer|old computer|floppy|dial-?up|pixel|8-?bit|sega|game ?boy|arcade cabinet)\b/i },
    neon:      { emoji: "🎵", label: "Neon club", desc: "Magenta/cyan glow, loud display type, party physics.",
                 re: /\b(music|party|dj|concert|dance|club|festival|neon|gaming|esports|cyberpunk|synthwave|rave|song|album|rapper|singer|band|guitar|piano|hip ?hop|edm)\b/i },
    royal:     { emoji: "👑", label: "Royal court", desc: "Deep purple and gold, ornate serif, double gold rules.",
                 re: /\b(royal|king|queen|prince|princess|palace|crown|throne|luxury|diamond|monarchy|gold|jewel|coronation)\b/i },
    minimal:   { emoji: "⚪", label: "Minimal calm", desc: "Flat, quiet, thin lines — almost no physics at all.",
                 re: /\b(minimal(ism|ist)?|simple|clean|zen|meditation|calm|focus|productivity|plain|mindfulness|yoga|breathing|essentialism)\b/i }
  };
  var MODE_ORDER = ["hacker", "parchment", "ocean", "space", "neon", "minimal", "retro98", "royal"];
  var mutateState = FS.store.get(MUTATE_KEY, { on: true, mode: null });
  if (!mutateState || typeof mutateState !== "object") mutateState = { on: true, mode: null };
  if (typeof mutateState.on !== "boolean") mutateState.on = true;
  if (!MODES[mutateState.mode]) mutateState.mode = null;
  var mutateSyncFns = [];

  function saveMutate() { FS.store.set(MUTATE_KEY, mutateState); }
  function applyModeClass(mode) {
    MODE_ORDER.forEach(function (m) { document.body.classList.remove("fs-mutate-" + m); });
    if (mode && MODES[mode]) document.body.classList.add("fs-mutate-" + mode);
  }
  function syncMutateUI() { mutateSyncFns.forEach(function (f) { try { f(); } catch (e) {} }); }
  function setMode(mode, opts) {
    opts = opts || {};
    if (!MODES[mode]) return null;
    mutateState.on = true;
    mutateState.mode = mode;
    applyModeClass(mode);
    saveMutate();
    if (opts.feed !== false) FS.feed("mutate", mode);
    try { window.dispatchEvent(new CustomEvent("nexus:mutate", { detail: { mode: mode } })); } catch (e) {}
    syncMutateUI();
    return mode;
  }
  function detectMode(query) {
    var q = String(query || "");
    if (!q.trim()) return null;
    for (var i = 0; i < MODE_ORDER.length; i++) {
      if (MODES[MODE_ORDER[i]].re.test(q)) return MODE_ORDER[i];
    }
    return null;
  }
  var NexusMutate = {
    /* Detect a mode from a query and mutate. Returns the mode, or null
       (toggle off / no keyword match — current look is kept). */
    apply: function (query) {
      if (!mutateState.on) return null;
      var mode = detectMode(query);
      if (!mode) return null;
      if (mode === mutateState.mode && document.body.classList.contains("fs-mutate-" + mode)) return mode;
      return setMode(mode);
    },
    set: function (mode) { return setMode(mode); },
    on: function () {
      mutateState.on = true; saveMutate();
      if (mutateState.mode) applyModeClass(mutateState.mode);
      syncMutateUI();
      return mutateState.mode;
    },
    off: function () {
      mutateState.on = false;
      applyModeClass(null);
      saveMutate();
      syncMutateUI();
      return null;
    },
    current: function () { return mutateState.on ? mutateState.mode : null; },
    state: function () { return { on: mutateState.on, mode: mutateState.mode }; },
    detect: detectMode,
    modes: MODE_ORDER.slice()
  };
  window.NexusMutate = NexusMutate;

  /* Restore saved mutation immediately (no feed — just looking, not searching). */
  if (mutateState.on && mutateState.mode && document.body) applyModeClass(mutateState.mode);

  /* Subtle pointer physics: cards/panels tilt toward the cursor while mutated. */
  if (!FS.reduced && window.matchMedia && matchMedia("(hover: hover)").matches) {
    var tiltEl = null, tiltRaf = 0;
    document.addEventListener("pointermove", function (e) {
      if (!mutateState.on || !mutateState.mode) return;
      var el = e.target && e.target.closest ? e.target.closest(".fs-card,.fl-panel") : null;
      if (tiltEl && tiltEl !== el) { tiltEl.style.transform = ""; tiltEl = null; }
      if (!el) return;
      tiltEl = el;
      if (tiltRaf) return;
      tiltRaf = requestAnimationFrame(function () {
        tiltRaf = 0;
        if (!tiltEl) return;
        var r = tiltEl.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var dx = clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5);
        var dy = clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5);
        tiltEl.style.transform = "translateY(-3px) scale(.995) perspective(900px) rotateY(" + (dx * 3.5).toFixed(2) + "deg) rotateX(" + (-dy * 3.5).toFixed(2) + "deg)";
      });
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      if (tiltEl && (!e.relatedTarget || !tiltEl.contains(e.relatedTarget))) { tiltEl.style.transform = ""; tiltEl = null; }
    }, { passive: true });
  }

  /* Homepage auto-mutate: search submit + ?q= deep link. */
  onReady(function () {
    if (mutateState.on && mutateState.mode) applyModeClass(mutateState.mode);
    var form = document.getElementById("searchForm");
    if (form) {
      form.addEventListener("submit", function () {
        var q = document.getElementById("q");
        if (q) NexusMutate.apply(q.value);
      });
    }
    var qParam = FS.param("q");
    if (qParam && form) NexusMutate.apply(qParam);
  });

  FS.mount("fs-mutate", function (section) {
    var mount = section.querySelector(".fs-mount") || section;
    var samples = ["python debugging", "ancient Rome", "deep ocean whales", "Mars mission",
                   "music festival", "zen focus", "windows 98", "royal palace"];
    mount.innerHTML =
      '<div class="fs-row">' +
        '<label class="fl-toggle"><input type="checkbox" class="fl-mutate-toggle"> Self-mutating interface</label>' +
        '<button type="button" class="fs-btn ghost small fl-mutate-reset">Reset look</button>' +
      '</div>' +
      '<div class="fl-chip-row fl-mutate-chips" role="group" aria-label="Mutation modes">' +
        MODE_ORDER.map(function (m) {
          return '<button type="button" class="fs-chip" data-fl-mode="' + m + '">' + MODES[m].emoji + " " + esc(MODES[m].label) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="fs-row" style="margin-top:14px">' +
        '<input class="fs-input fl-mutate-test" type="text" placeholder="Type a topic, watch Nexus mutate…" aria-label="Test topic">' +
        '<button type="button" class="fs-btn fl-mutate-go">Mutate</button>' +
      "</div>" +
      '<div class="fl-chip-row">' + samples.map(function (s) {
        return '<button type="button" class="fs-chip" data-fl-sample="' + esc(s) + '">' + esc(s) + "</button>";
      }).join("") + "</div>" +
      '<div class="fl-preview"><h3>The quick brown fox</h3>' +
        "<p>This preview card, the headings, buttons and borders all re-skin with each mutation — " +
        "typography, corner radius, spacing and hover physics, layered over the Chameleon palette. Dark in every mode.</p>" +
        '<button type="button" class="fs-btn small">Preview button</button> ' +
        '<button type="button" class="fs-chip">Preview chip</button></div>' +
      '<div class="fl-status fl-mutate-status" aria-live="polite"></div>' +
      '<p class="fs-note">On the homepage, your searches mutate Nexus automatically while the toggle is on ' +
      "(code → hacker, history → parchment, ocean → ocean, space → space, music → neon…). " +
      "Your choice is saved on this device only.</p>";

    var toggle = mount.querySelector(".fl-mutate-toggle");
    var status = mount.querySelector(".fl-mutate-status");
    var test = mount.querySelector(".fl-mutate-test");
    function sync() {
      toggle.checked = mutateState.on;
      mount.querySelectorAll("[data-fl-mode]").forEach(function (b) {
        b.classList.toggle("fl-chip-on", mutateState.on && b.getAttribute("data-fl-mode") === mutateState.mode);
      });
      if (!mutateState.on) status.innerHTML = "Mutation is <strong>off</strong> — Nexus keeps its classic dark look.";
      else if (mutateState.mode) {
        var m = MODES[mutateState.mode];
        status.innerHTML = "Now mutated: <strong>" + m.emoji + " " + esc(m.label) + "</strong> — " + esc(m.desc);
      } else status.innerHTML = "Mutation is <strong>on</strong>. Pick a mode or type a topic — searches will mutate Nexus for you.";
    }
    mutateSyncFns.push(sync);
    sync();

    toggle.addEventListener("change", function () {
      if (toggle.checked) NexusMutate.on(); else NexusMutate.off();
    });
    mount.querySelector(".fl-mutate-reset").addEventListener("click", function () {
      mutateState.mode = null; applyModeClass(null); saveMutate(); syncMutateUI();
    });
    mount.querySelectorAll("[data-fl-mode]").forEach(function (b) {
      b.addEventListener("click", function () { setMode(b.getAttribute("data-fl-mode")); });
    });
    function runTest() {
      var q = test.value.trim();
      if (!q) { status.textContent = "Type a topic first — try “ancient Rome” or “python debugging”."; return; }
      if (!mutateState.on) { status.innerHTML = "Mutation is <strong>off</strong> — flip the toggle on, then try again."; return; }
      var mode = NexusMutate.apply(q);
      if (!mode) {
        status.innerHTML = "No strong keyword match in “" + esc(q) + "” — keeping the current look. " +
          "Try words like code, history, ocean, space, music, zen, retro or royal.";
      }
    }
    mount.querySelector(".fl-mutate-go").addEventListener("click", runTest);
    test.addEventListener("keydown", function (e) { if (e.key === "Enter") runTest(); });
    mount.querySelectorAll("[data-fl-sample]").forEach(function (b) {
      b.addEventListener("click", function () { test.value = b.getAttribute("data-fl-sample"); runTest(); });
    });
  });

  /* =====================================================================
     2. REALITY-STITCHER
     ===================================================================== */
  var KNOWN_TICKERS = {
    nvidia: "NVDA", kla: "KLAC", "kla-tencor": "KLAC", apple: "AAPL", tesla: "TSLA",
    microsoft: "MSFT", amazon: "AMZN", google: "GOOGL", alphabet: "GOOGL", meta: "META",
    facebook: "META", amd: "AMD", intel: "INTC", netflix: "NFLX", broadcom: "AVGO",
    tsmc: "TSM", asml: "ASML", micron: "MU", palantir: "PLTR", coinbase: "COIN",
    disney: "DIS", boeing: "BA", ford: "F", walmart: "WMT", costco: "COST",
    berkshire: "BRK.B", visa: "V", mastercard: "MA", paypal: "PYPL", shopify: "SHOP",
    uber: "UBER", airbnb: "ABNB", salesforce: "CRM", oracle: "ORCL", adobe: "ADBE"
  };
  function extractTickers(q) {
    var out = [], seen = {};
    function add(sym) {
      sym = String(sym || "").toUpperCase().replace(/^\$/, "");
      if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(sym) || seen[sym]) return;
      seen[sym] = 1; out.push(sym.indexOf(".") >= 0 ? sym : sym + ".US");
    }
    var stocky = /\b(stock|stocks|share|shares|ticker|earnings|share price|stock price|market cap|dividend|nasdaq|nyse|invest(ing|ment)?)\b/i.test(q);
    /* Distinctive company names count alone; ambiguous ones (apple, meta, ford…)
       only with stock context, so "apple pie recipe" stays a recipe. */
    var distinctive = { nvidia: 1, kla: 1, "kla-tencor": 1, tesla: 1, microsoft: 1, broadcom: 1, tsmc: 1, asml: 1, palantir: 1, coinbase: 1, netflix: 1 };
    var lower = " " + q.toLowerCase() + " ";
    Object.keys(KNOWN_TICKERS).forEach(function (name) {
      if ((distinctive[name] || stocky) &&
          (lower.indexOf(" " + name + " ") >= 0 || lower.indexOf(" " + name + "'") >= 0)) add(KNOWN_TICKERS[name]);
    });
    var dollar = q.match(/\$[A-Za-z]{1,6}(?:\.[A-Za-z]{1,3})?\b/g) || [];
    dollar.forEach(add);
    if (stocky) {
      var caps = q.match(/\b[A-Z]{2,6}(?:\.[A-Z]{1,3})?\b/g) || [];
      caps.forEach(function (c) { if (!/^(US|USA|AI|CEO|EPS|IPO|GDP|THE|AND|FOR)$/.test(c)) add(c); });
      if (!out.length) { add("NVDA"); add("KLAC"); }
    }
    return out.slice(0, 4);
  }
  function detectStitchType(q, tickers) {
    if (tickers.length) return { kind: "stock", label: "📈 Stock / company" };
    if (/\b(weather|forecast|temperature|rain|snow|sunny|climate|humidity|wind)\b/i.test(q))
      return { kind: "weather", label: "🌦️ Place & weather" };
    if (/\b(who is|who was|biography|born|scientist|artist|author|president|actor|singer|inventor)\b/i.test(q))
      return { kind: "person", label: "👤 Person / topic" };
    return { kind: "general", label: "🧩 General topic" };
  }
  function placeFromQuery(q) {
    var m = q.match(/\b(?:in|at|for)\s+([A-Za-z][A-Za-z .'-]{1,40})$/i);
    var place = m ? m[1] : q;
    return place.replace(/\b(weather|forecast|temperature|today|tomorrow|now|please)\b/gi, "").replace(/\s+/g, " ").trim() || q;
  }
  function sparkSvg(spark, up) {
    var pts = (spark || []).map(Number).filter(Number.isFinite);
    if (pts.length < 2) return "";
    var min = Math.min.apply(null, pts), max = Math.max.apply(null, pts), span = (max - min) || 1;
    var coords = pts.map(function (v, i) {
      return (i / (pts.length - 1) * 100).toFixed(1) + "," + (34 - (v - min) / span * 30).toFixed(1);
    }).join(" ");
    return '<svg class="fl-spark" viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + coords + '" fill="none" stroke="' + (up ? "#34d399" : "#f87171") + '" stroke-width="2"/></svg>';
  }

  FS.mount("fs-stitcher", function (section) {
    var mount = section.querySelector(".fs-mount") || section;
    var examples = ["Tokyo weather", "NVDA stock", "Marie Curie", "Kyoto", "Nvidia", "Paris"];
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input fl-stitch-q" type="text" placeholder="Stitch anything — a place, a stock, a person…" aria-label="Reality-Stitcher query">' +
        '<button type="button" class="fs-btn fl-stitch-go">🧩 Stitch it</button>' +
        '<button type="button" class="fs-btn ghost small fl-stitch-copy">Copy deep link</button>' +
      "</div>" +
      '<div class="fl-chip-row">' + examples.map(function (s) {
        return '<button type="button" class="fs-chip" data-fl-stitch-ex="' + esc(s) + '">' + esc(s) + "</button>";
      }).join("") + "</div>" +
      '<div class="fl-stitch-badge"></div>' +
      '<div class="fl-stitch-out"></div>' +
      '<p class="fs-note">Honest note: the Stitcher fuses Nexus live sources (web search, Wikipedia, weather, ' +
      "delayed stocks, images) plus an embeddable OpenStreetMap. Arbitrary websites can't be ripped into panels — " +
      "browser security rules block that — so each panel is a real live source, labeled, with links opening in a new window.</p>";

    var input = mount.querySelector(".fl-stitch-q");
    var out = mount.querySelector(".fl-stitch-out");
    var badge = mount.querySelector(".fl-stitch-badge");
    var runId = 0;

    function panel(title, source, wide) {
      var el = document.createElement("section");
      el.className = "fl-panel" + (wide ? " fl-panel-wide" : "");
      el.innerHTML = '<div class="fl-panel-head"><h3>' + esc(title) + '</h3><span class="fl-source">' +
        esc(source) + '</span></div><div class="fl-panel-body"><span class="fl-loading">Stitching</span></div>';
      return { el: el, body: el.querySelector(".fl-panel-body") };
    }
    function fail(body, msg) { body.innerHTML = '<span class="fs-note">' + esc(msg) + "</span>"; }

    function stitch(rawQ) {
      var q = String(rawQ || "").trim().slice(0, 200);
      if (!q) { out.innerHTML = '<p class="fs-error">Type something to stitch first.</p>'; return; }
      input.value = q;
      var id = ++runId;
      var alive = function () { return id === runId; };
      FS.feed("stitcher", q);
      try {
        if (/flagship/.test(location.pathname)) {
          history.replaceState(null, "", location.pathname + "?f=stitcher&q=" + encodeURIComponent(q));
        }
      } catch (e) {}

      var tickers = extractTickers(q);
      var type = detectStitchType(q, tickers);
      badge.innerHTML = '<span class="fl-type-badge">Detected: ' + esc(type.label) + "</span>";

      var grid = document.createElement("div");
      grid.className = "fl-stitch-grid";
      out.innerHTML = "";
      out.appendChild(grid);

      var aiP = panel("✨ Nexus AI® stitch", "Nexus AI® · live search", true);
      var wikiP = panel("📚 Wikipedia", "Wikipedia");
      var geoP = panel("🗺️ Map & weather", "OpenStreetMap · Open-Meteo");
      var stockP = tickers.length ? panel("📈 Stocks", "Yahoo / Stooq · delayed") : null;
      var webP = panel("🌐 Web results", "Nexus search");
      var imgP = panel("🖼️ Images", "Nexus image search", true);
      [aiP, wikiP, geoP, stockP, webP, imgP].forEach(function (p) { if (p) grid.appendChild(p.el); });

      var facts = [];   /* short facts handed to the AI stitch */
      var jobs = [];

      /* --- Wikipedia --- */
      jobs.push(withTimeout(FS.get("/api/flagship/wiki?q=" + encodeURIComponent(q))).then(function (d) {
        if (!alive()) return;
        d = d || {};
        var title = d.title || "", extract = d.extract || d.summary || "";
        var searchUrl = "https://en.wikipedia.org/w/index.php?search=" + encodeURIComponent(q);
        if (!extract) {
          wikiP.body.innerHTML = '<p class="fs-note">No Wikipedia article found for \u201c' + esc(q) + '\u201d.</p>' +
            '<a href="' + esc(searchUrl) + '">Search Wikipedia</a> <a href="/view?url=' + encodeURIComponent(searchUrl) + '">Preview in Nexus</a>';
          return;
        }
        var url = safeUrl(d.url) || searchUrl;
        var thumb = safeUrl(d.thumbnail && (d.thumbnail.source || d.thumbnail));
        var factsHtml = "";
        if (d.description) factsHtml += '<span class="fl-fact-chip">' + esc(d.description) + "</span>";
        if (d.coordinates && isFinite(d.coordinates.lat)) factsHtml += '<span class="fl-fact-chip">\u{1F4CD} ' + Number(d.coordinates.lat).toFixed(2) + ", " + Number(d.coordinates.lon).toFixed(2) + "</span>";
        var related = Array.isArray(d.related) ? d.related.slice(0, 4) : [];
        wikiP.body.innerHTML =
          (thumb ? '<img class="fl-wiki-thumb" src="' + esc(thumb) + '" alt="' + esc(title || q) + '" loading="lazy" referrerpolicy="no-referrer">' : "") +
          "<p><strong>" + esc(title || q) + "</strong></p>" +
          (factsHtml ? '<p class="fl-fact-row">' + factsHtml + "</p>" : "") +
          "<p>" + esc(FS.clip(extract, 700)) + "</p>" +
          (related.length ? '<p class="fs-note">Related: ' + related.map(function (r) {
            var wikiUrl = "https://en.wikipedia.org/wiki/" + String(r).replace(/\s+/g, "_"); return '<a href="' + esc(wikiUrl) + '">' + esc(r) + "</a>";
          }).join(" \u00b7 ") + "</p>" : "") +
          '<a href="' + esc(url) + '">Read more on Wikipedia</a> <a href="/view?url=' + encodeURIComponent(url) + '">Preview in Nexus</a>';
        var img = wikiP.body.querySelector("img");
        if (img) img.addEventListener("error", function () { img.remove(); });
        facts.push("Wikipedia (" + (title || q) + "): " + FS.clip(extract, 500));
      }).catch(function (err) {
        if (!alive()) return;
        var searchUrl = (err && err.searchUrl) || ("https://en.wikipedia.org/w/index.php?search=" + encodeURIComponent(q));
        wikiP.body.innerHTML = '<p class="fs-note">No Wikipedia article found for \u201c' + esc(q) + '\u201d.</p>' +
          '<a href="' + esc(searchUrl) + '">Search Wikipedia</a> <a href="/view?url=' + encodeURIComponent(searchUrl) + '">Preview in Nexus</a>';
      }));

      /* --- Geo + map + weather --- */
      var placeGuess = placeFromQuery(q);
      jobs.push(withTimeout(FS.get("/api/flagship/geo?q=" + encodeURIComponent(placeGuess))).then(function (g) {
        if (!alive()) return null;
        g = g || {};
        var lat = num(g.lat != null ? g.lat : g.latitude, NaN), lon = num(g.lon != null ? g.lon : g.longitude, NaN);
        var name = g.name || placeGuess;
        /* Only trust the geo hit if the query looks place-ish or the name matches it —
           stops "Marie Curie" from pinning a random village on the map. */
        var nameHit = name && q.toLowerCase().indexOf(String(name).split(",")[0].trim().toLowerCase()) >= 0;
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || (type.kind !== "weather" && !nameHit)) {
          if (type.kind === "weather") return weatherOnly(placeGuess);
          geoP.el.remove();
          return null;
        }
        var dLat = 0.09, dLon = 0.13;
        var bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map(function (v) { return v.toFixed(5); }).join(",");
        var embed = "https://www.openstreetmap.org/export/embed.html?bbox=" + bbox +
          "&layer=mapnik&marker=" + lat.toFixed(5) + "," + lon.toFixed(5);
        var bigMap = "https://www.openstreetmap.org/?mlat=" + lat.toFixed(5) + "&mlon=" + lon.toFixed(5) + "#map=12/" +
          lat.toFixed(5) + "/" + lon.toFixed(5);
        geoP.body.innerHTML =
          "<p><strong>" + esc(name) + (g.country ? ", " + esc(g.country) : "") + "</strong></p>" +
          '<iframe class="fl-map" src="' + esc(embed) + '" loading="lazy" title="Map of ' + esc(name) + '"></iframe>' +
          '<p style="margin-top:8px"><a href="' + esc(bigMap) + '">Open bigger map</a> <a href="/view?url=' + encodeURIComponent(bigMap) + '">Preview in Nexus</a></p>' +
          '<div class="fl-weather-slot"><span class="fl-loading">Loading weather</span></div>';
        facts.push("Place: " + name + (g.country ? ", " + g.country : "") + " (" + lat.toFixed(3) + ", " + lon.toFixed(3) + ").");
        return weatherInto(geoP.body.querySelector(".fl-weather-slot"), name);
      }).catch(function () {
        if (!alive()) return null;
        if (type.kind === "weather") return weatherOnly(placeGuess);
        geoP.el.remove();
        return null;
      }));
      function weatherOnly(place) {
        return weatherInto(geoP.body, place, true);
      }
      function weatherInto(slot, place, standalone) {
        if (!slot) return null;
        return withTimeout(FS.get("/api/weather?q=" + encodeURIComponent(place))).then(function (w) {
          if (!alive()) return;
          w = w || {};
          var cur = w.current || {};
          var temp = num(cur.temperature_2m, NaN);
          if (!Number.isFinite(temp)) { if (standalone) fail(slot, "Weather unavailable for “" + place + "”."); else slot.innerHTML = ""; return; }
          var daily = w.daily || {}, days = daily.time || [];
          var dayHtml = days.slice(0, 5).map(function (t, i) {
            var lo = num((daily.temperature_2m_min || [])[i], NaN), hi = num((daily.temperature_2m_max || [])[i], NaN);
            var rain = num((daily.precipitation_probability_max || [])[i], NaN);
            return '<div class="fl-weather-day"><strong>' + esc(String(t).slice(5)) + "</strong>" +
              (Number.isFinite(lo) ? Math.round(lo) + "°" : "–") + " / " + (Number.isFinite(hi) ? Math.round(hi) + "°" : "–") +
              (Number.isFinite(rain) ? "<br>🌧 " + Math.round(rain) + "%" : "") + "</div>";
          }).join("");
          slot.innerHTML =
            (standalone ? "<p><strong>" + esc(w.place || place) + "</strong></p>" : "") +
            '<div class="fl-weather-big">' + Math.round(temp) + "°C <span style=\"font-size:18px;color:var(--fs-muted)\">" +
            Math.round(temp * 9 / 5 + 32) + "°F</span></div>" +
            '<p class="fs-note" style="margin-top:4px">' +
            (Number.isFinite(num(cur.relative_humidity_2m, NaN)) ? "Humidity " + Math.round(cur.relative_humidity_2m) + "% · " : "") +
            (Number.isFinite(num(cur.wind_speed_10m, NaN)) ? "Wind " + Math.round(cur.wind_speed_10m) + " km/h" : "") + "</p>" +
            (dayHtml ? '<div class="fl-weather-days">' + dayHtml + "</div>" : "");
          facts.push("Weather in " + (w.place || place) + ": " + Math.round(temp) + "°C now.");
        }).catch(function () {
          if (!alive()) return;
          if (standalone) fail(slot, "Weather unavailable for “" + place + "” right now.");
          else slot.innerHTML = "";
        });
      }

      /* --- Stocks --- */
      if (stockP) {
        jobs.push(withTimeout(FS.get("/api/stocks?symbols=" + encodeURIComponent(tickers.join(",")))).then(function (d) {
          if (!alive()) return;
          var stocks = (d && d.stocks) || [];
          if (!stocks.length) { fail(stockP.body, "No stock data returned."); return; }
          stockP.body.innerHTML = stocks.map(function (s) {
            if (s.error || !Number.isFinite(num(s.price, NaN))) {
              return '<div class="fl-stock"><span class="fl-stock-sym">' + esc(s.symbol || "?") +
                '</span><span class="fs-note">' + esc(s.error || "No data") + "</span></div>";
            }
            var up = num(s.change) >= 0;
            facts.push("Stock " + s.symbol + ": $" + num(s.price).toFixed(2) + " (" +
              (up ? "+" : "") + num(s.changePct).toFixed(2) + "% today, delayed).");
            return '<div class="fl-stock"><span class="fl-stock-sym">' + esc(s.symbol) + "</span>" +
              '<span class="fl-stock-price">$' + num(s.price).toFixed(2) + "</span>" +
              '<span class="' + (up ? "fl-up" : "fl-down") + '">' + (up ? "▲ +" : "▼ ") +
              num(s.change).toFixed(2) + " (" + num(s.changePct).toFixed(2) + "%)</span>" +
              sparkSvg(s.spark, up) + "</div>";
          }).join("") + '<p class="fs-note">Delayed prices — not trading advice.</p>';
        }).catch(function () { if (alive()) fail(stockP.body, "Stock panel unavailable right now."); }));
      }

      /* --- Web --- */
      jobs.push(withTimeout(FS.search(q, "web")).then(function (results) {
        if (!alive()) return;
        results = (results || []).filter(function (r) { return safeUrl(r.url); }).slice(0, 6);
        if (!results.length) { fail(webP.body, "No web results came back — try rewording."); return; }
        webP.body.innerHTML = '<ul class="fl-web-list">' + results.map(function (r) {
          return "<li><a href=\"" + esc(safeUrl(r.url)) + '">' + esc(r.title || r.url) + "</a> " +
            '<a href="/view?url=' + encodeURIComponent(safeUrl(r.url)) + '">Preview in Nexus</a>' +
            '<div class="fl-domain">' + esc(r.domain || "") + "</div>" +
            (r.snippet ? '<div class="fl-snippet">' + esc(FS.clip(r.snippet, 220)) + "</div>" : "") + "</li>";
        }).join("") + "</ul>";
        facts.push("Top web results: " + results.slice(0, 3).map(function (r) { return r.title; }).join("; ") + ".");
      }).catch(function () { if (alive()) fail(webP.body, "Web search panel unavailable right now."); }));

      /* --- Images (independent; not waited on by the AI stitch) --- */
      withTimeout(FS.search(q, "images")).then(function (results) {
        if (!alive()) return;
        results = (results || []).filter(function (r) { return safeUrl(r.image || r.thumbnail); }).slice(0, 8);
        if (!results.length) { fail(imgP.body, "No images came back for this one."); return; }
        imgP.body.innerHTML = '<div class="fl-images">' + results.map(function (r) {
          var page = safeUrl(r.url) || safeUrl(r.image);
          return '<a href="' + esc(page) + '" rel="noopener">' +
            '<img src="' + esc(safeUrl(r.image || r.thumbnail)) + '" alt="' + esc(FS.clip(r.title || "", 80)) +
            '" loading="lazy" referrerpolicy="no-referrer"><span>' + esc(r.domain || r.title || "") + "</span></a>";
        }).join("") + "</div>";
        imgP.body.querySelectorAll("img").forEach(function (img) {
          img.addEventListener("error", function () { var a = img.closest("a"); if (a) a.remove(); });
        });
      }).catch(function () { if (alive()) fail(imgP.body, "Image panel unavailable right now."); });

      /* --- AI stitch: runs once the fact panels settle, ties them together --- */
      Promise.allSettled(jobs).then(function () {
        if (!alive()) return null;
        return withTimeout(FS.aiJson({
          system: "You are Nexus AI®, stitching live panels into one short briefing. Use ONLY the panel facts given plus live search. " +
            "Write 4-7 sentences tying the panels together, plain and concrete. Never invent prices, temperatures or dates not in the facts. " +
            "If panels disagree or are thin, say so honestly. No trading advice.",
          user: "Query: " + q + "\nDetected type: " + type.label + "\nPanel facts:\n" +
            (facts.length ? facts.join("\n") : "(panels returned little — rely on live search and say what is missing)"),
          task: "standard", maxTokens: 650, liveSearch: true
        }), 45000);
      }).then(function (d) {
        if (!alive() || !d) return;
        var text = String(d.text || "").trim();
        if (!text) throw new Error("empty");
        var sources = (d.sources || []).filter(function (s) { return s && safeUrl(s.url || s); }).slice(0, 5);
        aiP.body.innerHTML = '<div class="fl-ai-text">' + esc(text) + "</div>" +
          (sources.length ? '<div class="fl-sources">Sources: ' + sources.map(function (s) {
            var u = safeUrl(s.url || s);
            return '<a href="' + esc(u) + '" rel="noopener">' + esc(s.title || u) + "</a>";
          }).join(" · ") + "</div>" : "");
      }).catch(function () {
        if (!alive()) return;
        /* Honest local fallback: stitch the facts ourselves, labeled as such. */
        aiP.body.innerHTML = '<div class="fl-ai-text">' +
          esc(facts.length ? facts.join(" ") : "The panels came back thin for “" + q + "” — try a more specific query.") +
          '</div><p class="fs-note">Local stitch of the panels above (Nexus AI® summary unavailable right now).</p>';
      });
    }

    mount.querySelector(".fl-stitch-go").addEventListener("click", function () { stitch(input.value); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") stitch(input.value); });
    mount.querySelectorAll("[data-fl-stitch-ex]").forEach(function (b) {
      b.addEventListener("click", function () { stitch(b.getAttribute("data-fl-stitch-ex")); });
    });
    mount.querySelector(".fl-stitch-copy").addEventListener("click", function () {
      var q = input.value.trim();
      var link = location.origin + "/flagship?f=stitcher" + (q ? "&q=" + encodeURIComponent(q) : "");
      var btn = this;
      function done() { btn.textContent = "Link copied ✓"; setTimeout(function () { btn.textContent = "Copy deep link"; }, 1800); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { window.prompt("Copy this link:", link); });
      else window.prompt("Copy this link:", link);
    });

    var deepQ = FS.param("q");
    if (deepQ && (!FS.param("f") || FS.param("f") === "stitcher")) stitch(deepQ);
  });

  /* =====================================================================
     3. LIVING BIO-ORGANISM
     ===================================================================== */
  var ORG_KEY = "nexus2-organism";
  var org = loadOrganism();
  var orgSyncFns = [];

  function freshOrganism() {
    return {
      bornAt: Date.now(), feeds: 0, energy: 70, mood: "curious",
      traits: { curiosity: 20, playfulness: 20, wisdom: 10 },
      level: 1, lastSeen: Date.now(), personality: "Curious Hatchling",
      lastFeedProcessed: 0
    };
  }
  function loadOrganism() {
    var s = FS.store.get(ORG_KEY, null);
    if (!s || typeof s !== "object" || !s.bornAt) { s = freshOrganism(); FS.store.set(ORG_KEY, s); return s; }
    s.traits = s.traits || {};
    ["curiosity", "playfulness", "wisdom"].forEach(function (t) { s.traits[t] = clamp(num(s.traits[t], 10), 0, 100); });
    s.feeds = Math.max(0, Math.floor(num(s.feeds)));
    s.energy = clamp(num(s.energy, 70), 0, 100);
    /* Energy decays while you're away: ~2/hour, floor of 8 so it never dies. */
    var awayH = Math.max(0, (Date.now() - num(s.lastSeen, Date.now())) / 3600000);
    if (awayH > 0.05) s.energy = clamp(s.energy - awayH * 2, 8, 100);
    s.lastFeedProcessed = num(s.lastFeedProcessed);
    return s;
  }
  function levelFromFeeds(feeds) { return Math.floor(Math.sqrt(Math.max(0, feeds) / 4)) + 1; }
  function isNight(d) { var h = (d || new Date()).getHours(); return h >= 22 || h < 6; }
  function deriveMood() {
    if (isNight()) return "sleeping";
    if (org.energy < 25) return "hungry";
    if (org.energy > 78 && org.traits.playfulness >= org.traits.curiosity) return "playful";
    if (org.traits.wisdom > org.traits.curiosity + 12) return "wise";
    if (org.traits.curiosity >= org.traits.playfulness) return "curious";
    return "content";
  }
  function derivePersonality() {
    var t = org.traits;
    var stage = org.level >= 8 ? "Elder" : org.level >= 5 ? "Grown" : org.level >= 3 ? "Juvenile" : org.level >= 2 ? "Sprout" : "Hatchling";
    var spread = Math.max(t.curiosity, t.playfulness, t.wisdom) - Math.min(t.curiosity, t.playfulness, t.wisdom);
    var kind = spread < 8 ? "Balanced Dreamer"
      : t.curiosity >= t.playfulness && t.curiosity >= t.wisdom ? "Curious Explorer"
      : t.playfulness >= t.wisdom ? "Playful Sprite" : "Wise Sage";
    return kind + " · " + stage;
  }
  function saveOrganism() {
    org.level = levelFromFeeds(org.feeds);
    org.mood = deriveMood();
    org.personality = derivePersonality();
    org.lastSeen = Date.now();
    FS.store.set(ORG_KEY, org);
  }
  function syncOrganism() { orgSyncFns.forEach(function (f) { try { f(); } catch (e) {} }); }

  function traitFor(kind, detail) {
    var s = (String(kind || "") + " " + String(detail || "")).toLowerCase();
    if (/(game|music|play|fun|snack|feed|pet|party|dance|neon)/.test(s)) return "playfulness";
    if (/(ai|chat|talk|question|debate|chrono|history|wiki|learn|book|story|parchment|royal)/.test(s)) return "wisdom";
    return "curiosity"; /* search, stitcher, mutate, stocks, weather, ocean, space… */
  }
  function digest(kind, detail, at) {
    org.feeds += 1;
    org.energy = clamp(org.energy + 4, 0, 100);
    var t = traitFor(kind, detail);
    org.traits[t] = clamp(org.traits[t] + 1.2, 0, 100);
    org.traits.curiosity = clamp(org.traits.curiosity + 0.2, 0, 100);
    if (at) org.lastFeedProcessed = Math.max(org.lastFeedProcessed, at);
    saveOrganism();
    syncOrganism();
  }
  /* Digest any stored feed-log entries we haven't processed yet (other features
     fed it while this page wasn't open), capped so a huge backlog can't max it. */
  (function digestBacklog() {
    var log = FS.store.get("nexus2-organism-feed", []);
    if (!Array.isArray(log)) return;
    var fresh = log.filter(function (e) { return e && num(e.at) > org.lastFeedProcessed; }).slice(-40);
    fresh.forEach(function (e) {
      org.feeds += 1;
      org.energy = clamp(org.energy + 2, 0, 100);
      org.traits[traitFor(e.kind, e.detail)] = clamp(org.traits[traitFor(e.kind, e.detail)] + 0.8, 0, 100);
      org.lastFeedProcessed = Math.max(org.lastFeedProcessed, num(e.at));
    });
    saveOrganism();
  })();
  window.addEventListener("nexus:organism-feed", function (e) {
    var d = (e && e.detail) || {};
    digest(d.kind, d.detail, Date.now());
  });
  /* Slow metabolism while the page is open + night/mood refresh. */
  setInterval(function () {
    org.energy = clamp(org.energy - 0.05, 8, 100);
    saveOrganism();
    syncOrganism();
  }, 60000);

  function ageLabel() {
    var ms = Math.max(0, Date.now() - org.bornAt);
    var days = Math.floor(ms / 86400000);
    if (days >= 1) return days + (days === 1 ? " day" : " days") + " old";
    var hours = Math.floor(ms / 3600000);
    if (hours >= 1) return hours + (hours === 1 ? " hour" : " hours") + " old";
    var mins = Math.max(1, Math.floor(ms / 60000));
    return mins + (mins === 1 ? " minute" : " minutes") + " old";
  }
  function moodEmoji(mood) {
    return { sleeping: "😴", hungry: "🍓", playful: "🎈", wise: "🦉", curious: "👀", content: "😌" }[mood] || "🌱";
  }
  /* SVG avatar: grows rings + appendages with level, eyes close at night. */
  function organismSvg(size) {
    var lvl = org.level, mood = deriveMood(), sleeping = mood === "sleeping";
    var r = clamp(30 + lvl * 2.2, 32, 46);              /* body grows with level */
    var rings = Math.min(lvl, 5);
    var arms = Math.min(2 + lvl, 8);                    /* appendages grow too */
    var hue = org.traits.playfulness > org.traits.wisdom ? "#34d399" : "#78b2ff";
    var hue2 = org.traits.curiosity >= org.traits.playfulness ? "#c084fc" : "#fbbf24";
    var parts = [];
    parts.push('<svg width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="Nexi, the Nexus organism, feeling ' + esc(mood) + '">');
    parts.push('<defs><radialGradient id="fl-org-g" cx="38%" cy="32%" r="80%">' +
      '<stop offset="0%" stop-color="' + hue2 + '"/><stop offset="55%" stop-color="' + hue + '"/>' +
      '<stop offset="100%" stop-color="#1e3a5f"/></radialGradient></defs>');
    for (var i = rings; i >= 1; i--) {
      parts.push('<circle cx="60" cy="62" r="' + (r + i * 6) + '" fill="none" stroke="' + hue +
        '" stroke-opacity="' + (0.34 - i * 0.05).toFixed(2) + '" stroke-width="1.6" stroke-dasharray="4 6"/>');
    }
    for (var a = 0; a < arms; a++) {
      var ang = (a / arms) * Math.PI * 2 + 0.5;
      var x1 = 60 + Math.cos(ang) * r, y1 = 62 + Math.sin(ang) * r;
      var x2 = 60 + Math.cos(ang) * (r + 13), y2 = 62 + Math.sin(ang) * (r + 13);
      parts.push('<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) +
        '" y2="' + y2.toFixed(1) + '" stroke="' + hue + '" stroke-width="3.4" stroke-linecap="round"/>' +
        '<circle cx="' + x2.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="4" fill="' + hue2 + '"/>');
    }
    /* sprout on top */
    parts.push('<path d="M60 ' + (62 - r) + ' q2 -12 12 -14 q-1 11 -12 14" fill="#34d399"/>' +
               '<path d="M60 ' + (62 - r) + ' q-3 -10 -12 -11 q2 10 12 11" fill="#22c55e"/>');
    parts.push('<circle cx="60" cy="62" r="' + r + '" fill="url(#fl-org-g)"/>');
    /* spots scale with wisdom */
    var spots = Math.min(6, Math.floor(org.traits.wisdom / 14));
    for (var s2 = 0; s2 < spots; s2++) {
      var sa = s2 * 2.4 + 1, sr = r * 0.62;
      parts.push('<circle cx="' + (60 + Math.cos(sa) * sr).toFixed(1) + '" cy="' + (62 + Math.sin(sa) * sr).toFixed(1) +
        '" r="2.6" fill="#ffffff" fill-opacity="0.35"/>');
    }
    var eyeY = 56, eyeDx = r * 0.36;
    if (sleeping) {
      parts.push('<path d="M' + (60 - eyeDx - 6) + " " + eyeY + " q6 5 12 0\" stroke=\"#0b1526\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>" +
                 '<path d="M' + (60 + eyeDx - 6) + " " + eyeY + " q6 5 12 0\" stroke=\"#0b1526\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>");
    } else {
      var pupil = mood === "curious" ? 3.4 : 2.8;
      [60 - eyeDx, 60 + eyeDx].forEach(function (cx) {
        parts.push('<circle cx="' + cx.toFixed(1) + '" cy="' + eyeY + '" r="6.4" fill="#ffffff"/>' +
                   '<circle cx="' + cx.toFixed(1) + '" cy="' + (eyeY + 0.6) + '" r="' + pupil + '" fill="#0b1526"/>');
      });
    }
    /* cheeks + mouth by mood */
    parts.push('<circle cx="' + (60 - r * 0.58).toFixed(1) + '" cy="68" r="5" fill="#f472b6" fill-opacity="0.5"/>' +
               '<circle cx="' + (60 + r * 0.58).toFixed(1) + '" cy="68" r="5" fill="#f472b6" fill-opacity="0.5"/>');
    var mouth = sleeping ? '<circle cx="60" cy="72" r="3" fill="#0b1526"/>'
      : mood === "hungry" ? '<ellipse cx="60" cy="73" rx="5" ry="6" fill="#0b1526"/>'
      : mood === "playful" ? '<path d="M50 69 q10 10 20 0 q-10 4 -20 0" fill="#0b1526"/>'
      : '<path d="M51 69 q9 8 18 0" stroke="#0b1526" stroke-width="3" fill="none" stroke-linecap="round"/>';
    parts.push(mouth + "</svg>");
    return parts.join("");
  }
  function levelProgress() {
    var lvl = org.level;
    var prev = 4 * (lvl - 1) * (lvl - 1), next = 4 * lvl * lvl;
    return { pct: clamp((org.feeds - prev) / Math.max(1, next - prev) * 100, 0, 100), next: next };
  }
  var FALLBACK_LINES = {
    sleeping: ["Zzz… *sleepy blink* …five more minutes. Feed me a search in the morning? 🌙",
               "*yawns* It's my night-time. I'm a simulated organism, but even simulations dream."],
    hungry: ["My energy is low — feed me a search, a question, anything tasty! 🍓",
             "Rumble rumble. That's my simulated tummy. One search would fix it."],
    playful: ["Wheee! I feel bouncy today. Ask me something fun, or press Pet! 🎈",
              "*does a little spin* Your searches make me grow. Keep them coming!"],
    wise: ["I have absorbed many questions. Ask, and I shall ponder with you. 🦉",
           "Every search you feed me becomes a ring around my body. Wisdom, literally."],
    curious: ["Ooh, what are we exploring today? Feed me a topic! 👀",
              "I wonder about everything you search. That's literally my job here."],
    content: ["Just vibing in my little corner of Nexus. 🌱",
              "All fed, all calm. A new search would still be lovely, though."]
  };

  FS.mount("fs-organism", function (section) {
    var mount = section.querySelector(".fs-mount") || section;
    mount.innerHTML =
      '<div class="fl-org">' +
        '<div class="fl-org-stage">' +
          '<div class="fl-org-zzz" aria-hidden="true"></div>' +
          '<span class="fl-org-avatar"></span>' +
          '<div class="fl-org-name">Nexi 🌱</div>' +
          '<div class="fl-org-personality"></div>' +
        "</div>" +
        '<div class="fl-org-stats">' +
          '<div class="fl-org-meta"></div>' +
          '<div class="fl-stat-row"><span>⚡ Energy</span><div class="fs-bar"><i class="fl-org-energy-bar" style="background:linear-gradient(90deg,#34d399,#78b2ff)"></i></div><strong class="fl-org-energy-val"></strong></div>' +
          '<div class="fl-stat-row"><span>⭐ Level progress</span><div class="fs-bar"><i class="fl-org-level-bar" style="background:linear-gradient(90deg,#fbbf24,#f472b6)"></i></div><strong class="fl-org-level-val"></strong></div>' +
          '<div class="fl-stat-row"><span>👀 Curiosity</span><div class="fs-bar"><i class="fl-org-t-curiosity" style="background:#c084fc"></i></div><strong class="fl-org-t-curiosity-val"></strong></div>' +
          '<div class="fl-stat-row"><span>🎈 Playfulness</span><div class="fs-bar"><i class="fl-org-t-playfulness" style="background:#f472b6"></i></div><strong class="fl-org-t-playfulness-val"></strong></div>' +
          '<div class="fl-stat-row"><span>🦉 Wisdom</span><div class="fs-bar"><i class="fl-org-t-wisdom" style="background:#78b2ff"></i></div><strong class="fl-org-t-wisdom-val"></strong></div>' +
          '<div class="fs-row" style="margin-top:4px">' +
            '<button type="button" class="fs-btn fl-org-feed">🍓 Feed Nexi</button>' +
            '<button type="button" class="fs-btn ghost fl-org-pet">🫳 Pet</button>' +
          "</div>" +
          '<div class="fs-row">' +
            '<input class="fs-input fl-org-ask" type="text" placeholder="Say something to Nexi…" aria-label="Talk to Nexi">' +
            '<button type="button" class="fs-btn fl-org-talk">💬 Talk</button>' +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div class="fl-speech fl-org-speech" aria-live="polite"></div>' +
      '<ul class="fl-feed-log fl-org-log"></ul>' +
      '<p class="fs-note">Nexi is an honest simulation living in this browser (localStorage): it breathes, grows rings and ' +
      "appendages as it levels, sleeps at night (10pm–6am), loses energy while you're away, and evolves traits from " +
      "what you feed it — searches grow curiosity, questions grow wisdom, fun grows playfulness. Every flagship feature feeds it.</p>";

    var speech = mount.querySelector(".fl-org-speech");
    var ask = mount.querySelector(".fl-org-ask");
    speech.textContent = FALLBACK_LINES[deriveMood()][0];

    function bar(sel, valSel, pct, label) {
      var b = mount.querySelector(sel); if (b) b.style.width = clamp(pct, 0, 100).toFixed(1) + "%";
      var v = mount.querySelector(valSel); if (v) v.textContent = label;
    }
    function sync() {
      var mood = deriveMood();
      section.classList.toggle("fl-org-sleeping", mood === "sleeping");
      mount.querySelector(".fl-org-avatar").innerHTML = organismSvg(170);
      mount.querySelector(".fl-org-zzz").textContent = mood === "sleeping" ? "Z z z" : "";
      mount.querySelector(".fl-org-personality").textContent = derivePersonality();
      mount.querySelector(".fl-org-meta").innerHTML =
        "<span>" + moodEmoji(mood) + " Mood <strong>" + esc(mood) + "</strong></span>" +
        "<span>⭐ Level <strong>" + org.level + "</strong></span>" +
        "<span>🎂 <strong>" + esc(ageLabel()) + "</strong></span>" +
        "<span>🍽️ Fed <strong>" + org.feeds + "</strong> times</span>" +
        "<span>🕐 Last seen <strong>" + esc(new Date(org.lastSeen).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })) + "</strong></span>";
      var prog = levelProgress();
      bar(".fl-org-energy-bar", ".fl-org-energy-val", org.energy, Math.round(org.energy) + "%");
      bar(".fl-org-level-bar", ".fl-org-level-val", prog.pct, org.feeds + " / " + prog.next);
      bar(".fl-org-t-curiosity", ".fl-org-t-curiosity-val", org.traits.curiosity, Math.round(org.traits.curiosity));
      bar(".fl-org-t-playfulness", ".fl-org-t-playfulness-val", org.traits.playfulness, Math.round(org.traits.playfulness));
      bar(".fl-org-t-wisdom", ".fl-org-t-wisdom-val", org.traits.wisdom, Math.round(org.traits.wisdom));
      var log = FS.store.get("nexus2-organism-feed", []);
      var recent = (Array.isArray(log) ? log : []).slice(-5).reverse();
      mount.querySelector(".fl-org-log").innerHTML = recent.length
        ? recent.map(function (e) {
            return "<li>🍽️ <strong>" + esc(e.kind || "search") + "</strong>" +
              (e.detail ? " — " + esc(FS.clip(e.detail, 80)) : "") +
              ' <span class="fs-note">' + esc(new Date(num(e.at, Date.now())).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })) + "</span></li>";
          }).join("")
        : "<li>Nothing fed yet — run a search or press Feed.</li>";
    }
    orgSyncFns.push(sync);
    sync();

    mount.querySelector(".fl-org-feed").addEventListener("click", function () {
      FS.feed("snack", "a tasty strawberry");   /* event handler digests it */
      speech.textContent = deriveMood() === "sleeping"
        ? "*sleepy munch* …thank you… Zzz 🌙"
        : "Nom nom! Thank you — energy up, curiosity up. 🍓";
    });
    mount.querySelector(".fl-org-pet").addEventListener("click", function () {
      FS.feed("play", "a gentle pet");
      speech.textContent = "*happy wiggle* Hehe, that tickles my appendages! 🎈";
    });

    var talking = false;
    function talk() {
      if (talking) return;
      var q = ask.value.trim().slice(0, 300);
      talking = true;
      var btn = mount.querySelector(".fl-org-talk");
      btn.disabled = true;
      speech.textContent = "Nexi is thinking…";
      FS.feed("talk", q || "a chat");
      var mood = deriveMood();
      withTimeout(FS.aiJson({
        system: "You are Nexi, the Living Bio-Organism of Nexus — a playful simulated digital lifeform. " +
          "Speak in first person, warm and a little silly, 2-4 short sentences. You are honest that you are a simulation " +
          "living in the browser: you breathe, grow rings, sleep at night and get fed searches. Never claim to be really alive or sentient. " +
          "Weave in your current state naturally when it fits.",
        user: "My state: mood " + mood + ", energy " + Math.round(org.energy) + "%, level " + org.level + ", " +
          ageLabel() + ", fed " + org.feeds + " times, personality " + derivePersonality() +
          ", traits curiosity " + Math.round(org.traits.curiosity) + ", playfulness " + Math.round(org.traits.playfulness) +
          ", wisdom " + Math.round(org.traits.wisdom) + ".\n" +
          (q ? "The human says: " + q : "The human pressed Talk without typing — greet them and suggest something to feed you."),
        task: "standard", maxTokens: 320, liveSearch: false
      }), 40000).then(function (d) {
        var text = String((d && d.text) || "").trim();
        if (!text) throw new Error("empty");
        speech.textContent = text;
      }).catch(function () {
        var lines = FALLBACK_LINES[deriveMood()] || FALLBACK_LINES.content;
        speech.textContent = lines[Math.floor(Math.random() * lines.length)] +
          (q ? "\n(You said: “" + q + "” — my AI voice is resting, but I heard you.)" : "");
      }).then(function () { talking = false; btn.disabled = false; });
    }
    mount.querySelector(".fl-org-talk").addEventListener("click", talk);
    ask.addEventListener("keydown", function (e) { if (e.key === "Enter") talk(); });
  });

  /* Compact homepage organism: small avatar + mood/energy + link to the hub. */
  onReady(function () {
    var home = document.getElementById("fsOrganismHome");
    if (!home || home.dataset.flMounted) return;
    home.dataset.flMounted = "1";
    function renderHome() {
      var mood = deriveMood();
      home.innerHTML =
        '<a class="fl-org-home" href="/flagship?f=organism">' +
          '<span class="fl-org-avatar">' + organismSvg(64) + "</span>" +
          '<span class="fl-org-home-text"><strong>Nexi 🌱 · Level ' + org.level + "</strong>" +
            moodEmoji(mood) + " " + esc(mood) + " · " + esc(derivePersonality()) +
            '<span class="fl-org-home-energy"><i style="width:' + clamp(org.energy, 0, 100).toFixed(0) + '%"></i></span>' +
            "Energy " + Math.round(org.energy) + "% — visit Nexi →</span>" +
        "</a>";
    }
    orgSyncFns.push(renderHome);
    renderHome();
  });

  window.NexusOrganism = {
    state: function () { return JSON.parse(JSON.stringify(org)); },
    feed: function (kind, detail) { FS.feed(kind || "snack", detail || ""); },
    mood: deriveMood
  };
})();

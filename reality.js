/* 🦋🏙️ Nexus Reality core — shared helpers + Butterfly simulation math.
   Dark default, one Nexus AI®, free APIs only, no payments.
   Reuses existing endpoints only: POST /api/flagship/ai-json, POST /api/search.
   The pure math + fallback models are node-requireable for headless tests. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.RX = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  var RX = {};
  var hasDom = typeof window !== "undefined" && typeof document !== "undefined";

  RX.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  RX.clip = function (s, n) { return String(s == null ? "" : s).slice(0, n || 300); };
  RX.clamp = function (v, lo, hi) { v = Number(v); if (!isFinite(v)) v = lo; return Math.min(hi, Math.max(lo, v)); };
  RX.param = function (k) { try { return new URLSearchParams(location.search).get(k) || ""; } catch (e) { return ""; } };
  RX.reduced = hasDom && !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  RX.hash = function (s) { var h = 2166136261; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); };
  RX.seeded = function (seed) { var a = seed >>> 0 || 1; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  RX.post = function (url, body) {
    return fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) throw new Error(d.error || ("HTTP " + r.status));
          return d;
        });
      });
  };
  /* Existing flagship AI endpoint. Resolves {text, model, sources}. */
  RX.aiJson = function (opts) {
    opts = opts || {};
    return RX.post("/api/flagship/ai-json", {
      system: RX.clip(opts.system || "", 4000), user: RX.clip(opts.user || "", 8000),
      task: opts.task || "standard", maxTokens: opts.maxTokens || 900, liveSearch: !!opts.liveSearch
    });
  };
  /* Existing search endpoint. Resolves [{title,url,domain,snippet}] (real URLs only). */
  RX.search = function (q, type) {
    return RX.post("/api/search", { q: RX.clip(q, 300), type: type || "web" }).then(function (d) { return d.results || []; });
  };
  RX.parseJson = function (text, fallback) {
    try {
      var m = String(text || "").match(/\[[\s\S]*\]|\{[\s\S]*\}/);
      return m ? JSON.parse(m[0]) : fallback;
    } catch (e) { return fallback; }
  };
  RX.withTimeout = function (p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); })]);
  };
  RX.copy = function (text) {
    if (hasDom && navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject(new Error("clipboard unavailable"));
  };
  RX.shareUrl = function (params) {
    var u = new URL(location.href);
    u.search = ""; u.hash = "";
    Object.keys(params || {}).forEach(function (k) { if (params[k] !== "" && params[k] != null) u.searchParams.set(k, params[k]); });
    return u.toString();
  };
  RX.replaceParams = function (params) {
    try { history.replaceState(null, "", RX.shareUrl(params)); } catch (e) {}
  };
  /* Cross-experience jumps (hybrid): world building -> Butterfly, and back. */
  RX.openButterfly = function (topic) {
    if (typeof RX._butterflyRun === "function") {
      document.getElementById("rx-butterfly").scrollIntoView({ behavior: RX.reduced ? "auto" : "smooth" });
      RX._butterflyRun(topic);
    }
  };
  RX.openWorld = function (topic) {
    if (typeof RX._worldBuild === "function") {
      document.getElementById("rx-world").scrollIntoView({ behavior: RX.reduced ? "auto" : "smooth" });
      RX._worldBuild(topic);
    }
  };

  /* ================= Butterfly simulation math (pure) =================
     Model: {title, baseline, summary, drift, metricLabels[3],
             variables:[{id,label,min,max,default,unit,coef,help}],
             dominoes:[{title,detail,threshold}]}
     coef = outcome points gained when the slider moves from its default
     to its max (negative coef = raising it hurts). compute() is local,
     deterministic and instant — sliders never wait on the network. */
  function sanitizeModel(raw, question) {
    if (!raw || typeof raw !== "object") return null;
    var vars = (Array.isArray(raw.variables) ? raw.variables : []).slice(0, 6).map(function (v, i) {
      v = v || {};
      var min = Number(v.min), max = Number(v.max);
      if (!isFinite(min) || !isFinite(max) || max <= min) { min = 0; max = 100; }
      var def = RX.clamp(v.default != null ? v.default : (min + max) / 2, min, max);
      return {
        id: RX.clip(String(v.id || ("v" + i)).replace(/[^a-z0-9_-]/gi, ""), 24) || ("v" + i),
        label: RX.clip(v.label || ("Variable " + (i + 1)), 60),
        min: min, max: max, default: def,
        unit: RX.clip(v.unit || "", 14),
        coef: RX.clamp(v.coef, -60, 60),
        help: RX.clip(v.help || "", 140)
      };
    }).filter(function (v) { return v.coef !== 0; });
    if (vars.length < 3) return null;
    var dominoes = (Array.isArray(raw.dominoes) ? raw.dominoes : []).slice(0, 6).map(function (d) {
      d = d || {};
      return {
        title: RX.clip(d.title || "Ripple effect", 70),
        detail: RX.clip(d.detail || "", 180),
        threshold: RX.clamp(d.threshold, -70, 70)
      };
    }).filter(function (d) { return d.threshold !== 0; });
    var labels = (Array.isArray(raw.metricLabels) ? raw.metricLabels : []).slice(0, 3)
      .map(function (s) { return RX.clip(s, 32); }).filter(Boolean);
    while (labels.length < 3) labels.push(["Outcome", "Stability", "Ripple size"][labels.length]);
    return {
      question: RX.clip(question || raw.question || "", 300),
      title: RX.clip(raw.title || "What-if simulation", 90),
      baseline: RX.clip(raw.baseline || "The baseline timeline, with every variable at its default.", 400),
      summary: RX.clip(raw.summary || "", 400),
      drift: RX.clamp(raw.drift, -3, 3),
      metricLabels: labels,
      variables: vars,
      dominoes: dominoes.length ? dominoes : defaultDominoes()
    };
  }
  function defaultDominoes() {
    return [
      { title: "First ripple", detail: "Small changes start compounding in daily life.", threshold: 8 },
      { title: "Winners emerge", detail: "Whoever adapts first pulls ahead of the baseline.", threshold: 20 },
      { title: "New normal", detail: "The changed timeline feels ordinary; going back looks strange.", threshold: 38 },
      { title: "First crack", detail: "Strain shows up where the baseline used to absorb it.", threshold: -8 },
      { title: "Cascade", detail: "Problems feed each other faster than fixes arrive.", threshold: -22 },
      { title: "Point of no return", detail: "The old timeline is no longer reachable from here.", threshold: -40 }
    ];
  }
  RX.sanitizeModel = sanitizeModel;

  RX.compute = function (model, values) {
    values = values || {};
    var delta = 0, parts = [], norms = [];
    model.variables.forEach(function (v) {
      var val = RX.clamp(values[v.id] != null ? values[v.id] : v.default, v.min, v.max);
      var norm = (val - v.default) / (v.max - v.min); /* -1..1 around default */
      norms.push(norm);
      var pts = v.coef * norm;
      parts.push({ id: v.id, label: v.label, value: val, norm: norm, points: pts });
      delta += pts;
    });
    /* Interaction term: variables pushed together compound (or clash). */
    var interaction = 0;
    for (var i = 0; i < norms.length; i++) for (var j = i + 1; j < norms.length; j++) {
      interaction += 6 * norms[i] * norms[j] * Math.sign(model.variables[i].coef * model.variables[j].coef || 1);
    }
    delta += RX.clamp(interaction, -18, 18);
    var score = RX.clamp(50 + delta, 0, 100);
    var volatility = parts.reduce(function (a, p) { return a + Math.abs(p.norm); }, 0) / Math.max(1, parts.length);
    var metrics = [
      score,
      RX.clamp(50 + delta * 0.55 - volatility * 22, 0, 100),
      RX.clamp(18 + Math.abs(delta) * 1.15 + volatility * 20, 0, 100)
    ];
    var timeline = [];
    for (var t = 0; t <= 10; t++) {
      timeline.push({
        t: t,
        baseline: RX.clamp(50 + model.drift * t, 0, 100),
        current: RX.clamp(50 + delta * (1 - Math.exp(-t / 3)) + model.drift * t * (1 + delta / 120), 0, 100)
      });
    }
    var dominoes = model.dominoes.map(function (d) {
      var fallen = d.threshold > 0 ? delta >= d.threshold : delta <= d.threshold;
      return { title: d.title, detail: d.detail, threshold: d.threshold, fallen: fallen, bad: d.threshold < 0 };
    });
    var biggest = parts.slice().sort(function (a, b) { return Math.abs(b.points) - Math.abs(a.points); })[0];
    return { delta: delta, score: score, metrics: metrics, timeline: timeline, dominoes: dominoes, parts: parts, biggest: biggest, volatility: volatility };
  };

  RX.verdict = function (model, r) {
    if (Math.abs(r.delta) < 1.5) return "This is basically the baseline timeline — nudge a slider and watch the butterfly flap.";
    var dir = r.delta > 0 ? "better" : "worse";
    var mag = Math.abs(r.delta) < 10 ? "slightly" : Math.abs(r.delta) < 25 ? "clearly" : Math.abs(r.delta) < 45 ? "dramatically" : "wildly";
    var b = r.biggest;
    var moved = b && Math.abs(b.points) > 0.5
      ? " Biggest lever: " + b.label + " (" + (b.points > 0 ? "+" : "") + b.points.toFixed(1) + " points)."
      : "";
    var fallen = r.dominoes.filter(function (d) { return d.fallen; }).length;
    return "Simulated outcome: " + mag + " " + dir + " than baseline (" + (r.delta > 0 ? "+" : "") + r.delta.toFixed(1) + " points)." + moved +
      (fallen ? " " + fallen + " domino" + (fallen === 1 ? "" : "es") + " down." : " No dominoes down yet.");
  };

  /* ---- Local fallback models (used when AI is unavailable / unparseable).
     Clearly labeled in the UI; coefficients are heuristics, not facts. ---- */
  function V(id, label, min, max, def, unit, coef, help) {
    return { id: id, label: label, min: min, max: max, default: def, unit: unit, coef: coef, help: help };
  }
  RX.fallbackModel = function (question) {
    var q = String(question || "").toLowerCase();
    var m = null;
    if (/roman|empire|ancient|medieval|history|king|war|century/.test(q)) {
      m = { title: "Alternate-history economy (fallback model)", drift: 0.4,
        baseline: "Baseline: the historical path — trade, taxes and armies roughly as they were.",
        metricLabels: ["Prosperity", "Stability", "Historical ripple"],
        variables: [
          V("trade", "Trade network size", 0, 100, 50, "%", 34, "Roads, ports and safe routes moving goods."),
          V("tax", "Tax burden", 0, 60, 25, "%", -26, "Too high strangles farmers and merchants."),
          V("army", "Army spending", 0, 100, 55, "%", -14, "Security, but it eats the treasury."),
          V("tech", "Technology adoption", 0, 100, 35, "%", 30, "Tools, engineering and record-keeping spread."),
          V("climate", "Harvest luck", 0, 100, 50, "%", 22, "Weather decides whether granaries fill.")
        ] };
    } else if (/tesla|civic|car|engine|vehicle|truck|motorcycle|ev\b|gas/.test(q)) {
      m = { title: "Car ownership what-if (fallback model)", drift: -0.3,
        baseline: "Baseline: typical ownership — average miles, average fuel/energy prices, average repairs.",
        metricLabels: ["Wallet happiness", "Reliability", "Ripple size"],
        variables: [
          V("price", "Purchase price", 5000, 60000, 28000, "$", -32, "What you pay up front (or finance)."),
          V("miles", "Miles per year", 2000, 30000, 12000, "mi", -16, "More miles = more fuel, tires and wear."),
          V("energy", "Fuel / energy price", 1, 8, 3.5, "$/unit", -24, "Gas per gallon or electricity equivalent."),
          V("repairs", "Repair luck", 0, 100, 55, "%", 26, "Higher = fewer surprise shop visits."),
          V("resale", "Resale value kept", 0, 100, 45, "%", 20, "What the car is worth when you sell.")
        ] };
    } else if (/climate|carbon|emission|temperature|planet|energy|solar|wind/.test(q)) {
      m = { title: "Climate what-if (fallback model)", drift: -0.6,
        baseline: "Baseline: current policies and technology trends continue.",
        metricLabels: ["Planet health", "Stability", "Ripple size"],
        variables: [
          V("emissions", "Emissions change", -80, 40, 0, "%", -38, "Negative = deep cuts."),
          V("clean", "Clean energy share", 0, 100, 30, "%", 30, "Solar, wind, hydro, nuclear share of power."),
          V("forests", "Forest cover change", -30, 40, 0, "%", 18, "Trees soak up carbon and cool land."),
          V("adapt", "Adaptation spending", 0, 100, 35, "%", 16, "Flood defenses, heat plans, resilient crops."),
          V("pop", "Population growth", -1, 3, 0.9, "%/yr", -14, "More people, more demand on everything.")
        ] };
    } else if (/money|business|startup|job|career|salary|invest|stock|company|sell/.test(q)) {
      m = { title: "Money & career what-if (fallback model)", drift: 0.5,
        baseline: "Baseline: steady effort, average market, average luck.",
        metricLabels: ["Outcome", "Stability", "Ripple size"],
        variables: [
          V("effort", "Effort & hours", 0, 100, 55, "%", 26, "Sustained work compounds."),
          V("skill", "Skill growth", 0, 100, 45, "%", 28, "Learning rate beats starting talent."),
          V("risk", "Risk taken", 0, 100, 40, "%", 12, "Upside and downside both grow."),
          V("market", "Market tailwind", 0, 100, 50, "%", 24, "Timing and demand you don't control."),
          V("burn", "Spending / burn", 0, 100, 50, "%", -22, "Leaks sink otherwise good plans.")
        ] };
    } else if (/health|sleep|exercise|diet|weight|run|gym/.test(q)) {
      m = { title: "Health what-if (fallback model)", drift: 0.2,
        baseline: "Baseline: current habits continue unchanged.",
        metricLabels: ["Energy & health", "Consistency", "Ripple size"],
        variables: [
          V("sleep", "Sleep per night", 4, 10, 7, "h", 28, "The master variable for mood and recovery."),
          V("move", "Exercise per week", 0, 14, 3, "h", 26, "Movement is medicine with side benefits."),
          V("food", "Food quality", 0, 100, 50, "%", 22, "Whole foods vs ultra-processed share."),
          V("stress", "Stress load", 0, 100, 55, "%", -24, "Chronic stress taxes everything."),
          V("screen", "Late-night screens", 0, 6, 2, "h", -14, "Steals sleep quality quietly.")
        ] };
    } else {
      m = { title: "General what-if (fallback model)", drift: 0.3,
        baseline: "Baseline: things continue roughly as they are today.",
        metricLabels: ["Outcome", "Stability", "Ripple size"],
        variables: [
          V("effort", "Effort applied", 0, 100, 50, "%", 28, "How hard the change is pushed."),
          V("resources", "Resources available", 0, 100, 50, "%", 24, "Money, time, people, tools."),
          V("resistance", "Resistance / friction", 0, 100, 50, "%", -26, "Opposition, cost and complexity."),
          V("luck", "Luck", 0, 100, 50, "%", 18, "The part nobody controls."),
          V("time", "Time horizon", 1, 30, 5, "yr", 14, "Longer runways let compounding work.")
        ] };
    }
    m.question = RX.clip(question || "", 300);
    m.summary = "Local fallback simulation — Nexus AI® was unavailable or its reply could not be parsed, so these heuristic variables are standing in. Drag the sliders; the math is real, the coefficients are educated guesses.";
    m.dominoes = defaultDominoes();
    return sanitizeModel(m, question);
  };

  /* Related-topic fallback for Memory World portals (topics, never URLs). */
  RX.fallbackRelated = function (q) {
    var base = RX.clip(String(q || "Nexus").trim(), 60) || "Nexus";
    return [
      base + " history", base + " science", base + " future",
      "famous " + base, base + " explained", base + " in the news"
    ];
  };

  return RX;
});

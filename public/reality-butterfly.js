/* 🦋 What-If Butterfly Effect Engine.
   AI proposes variables (POST /api/flagship/ai-json); dragging sliders
   re-simulates LOCALLY via RX.compute — instant, no network per drag.
   AI re-narration is debounced and clearly labeled simulation.
   Graceful local fallback model when AI is unavailable/mock. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.RX) return;
  var RX = window.RX;
  var EXAMPLES = [
    "What if the Roman Empire had a modern economy?",
    "What if car engines were 2x more efficient?",
    "What if we cut climate emissions in half by 2035?",
    "Used Tesla vs Civic — which timeline wins?",
    "What if I sleep 8 hours every night for a year?"
  ];

  function fmt(v, unit) {
    var n = Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("en-US")
      : (Math.round(v * 10) / 10).toString();
    return unit === "$" ? "$" + n : n + (unit ? " " + unit : "");
  }

  function mount(el) {
    el.innerHTML =
      '<div class="rx-row">' +
        '<input class="rx-input" id="rx-bf-q" type="text" maxlength="300" placeholder="What if…? (e.g. What if the Roman Empire had the internet?)" aria-label="What-if question">' +
        '<button class="rx-btn" id="rx-bf-run" type="button">🦋 Run simulation</button>' +
      '</div>' +
      '<div class="rx-row" style="margin-top:10px" id="rx-bf-examples" aria-label="Example what-ifs"></div>' +
      '<div class="rx-status" id="rx-bf-status" role="status"></div>' +
      '<div id="rx-bf-stage" hidden>' +
        '<h3 id="rx-bf-title" style="margin:14px 0 4px"></h3>' +
        '<p class="rx-note" id="rx-bf-baseline" style="margin-top:0"></p>' +
        '<div class="rx-bf-grid">' +
          '<div class="rx-panel"><h3>🎚️ Variables — drag to bend the timeline</h3><div id="rx-bf-sliders"></div>' +
            '<div class="rx-row">' +
              '<button class="rx-btn ghost small" id="rx-bf-reset" type="button">↺ Reset</button>' +
              '<button class="rx-btn ghost small" id="rx-bf-random" type="button">🎲 Randomize</button>' +
              '<button class="rx-btn ghost small" id="rx-bf-share" type="button">🔗 Copy share link</button>' +
              '<button class="rx-btn ghost small" id="rx-bf-world" type="button">🏙️ Walk this topic</button>' +
            '</div></div>' +
          '<div class="rx-panel"><h3>📈 Simulated outcome <span class="rx-note">(simulation, not a prediction)</span></h3>' +
            '<div class="rx-score"><span id="rx-bf-score">50</span><small> / 100</small></div>' +
            '<div class="rx-verdict" id="rx-bf-verdict"></div>' +
            '<div id="rx-bf-metrics"></div>' +
            '<canvas class="rx-chart" id="rx-bf-chart" width="640" height="220" aria-label="Timeline chart: baseline versus your timeline over 10 years"></canvas>' +
            '<p class="rx-note">Grey dashed = baseline timeline · blue = your timeline, years 0–10.</p>' +
          '</div>' +
        '</div>' +
        '<h3 style="margin:18px 0 4px">🁢 Cause → effect dominoes</h3>' +
        '<p class="rx-note" style="margin-top:0">Dominoes fall when your timeline crosses their threshold. Push further to knock down more — in either direction.</p>' +
        '<div class="rx-dominoes" id="rx-bf-dominoes"></div>' +
        '<div class="rx-narration" id="rx-bf-narration" aria-live="polite"></div>' +
      '</div>';

    var qEl = el.querySelector("#rx-bf-q"), runBtn = el.querySelector("#rx-bf-run"),
        statusEl = el.querySelector("#rx-bf-status"), stage = el.querySelector("#rx-bf-stage"),
        titleEl = el.querySelector("#rx-bf-title"), baseEl = el.querySelector("#rx-bf-baseline"),
        slidersEl = el.querySelector("#rx-bf-sliders"), scoreEl = el.querySelector("#rx-bf-score"),
        verdictEl = el.querySelector("#rx-bf-verdict"), metricsEl = el.querySelector("#rx-bf-metrics"),
        chart = el.querySelector("#rx-bf-chart"), dominoesEl = el.querySelector("#rx-bf-dominoes"),
        narrationEl = el.querySelector("#rx-bf-narration");

    var model = null, values = {}, source = "fallback", runToken = 0,
        narrateTimer = null, narrateToken = 0, lastNarratedKey = "", shareLive = false;

    var exWrap = el.querySelector("#rx-bf-examples");
    EXAMPLES.forEach(function (ex) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "rx-chip"; b.textContent = ex;
      b.addEventListener("click", function () { qEl.value = ex; run(ex); });
      exWrap.appendChild(b);
    });

    function setStatus(html) { statusEl.innerHTML = html || ""; }

    function applyModel(m, src, presetValues) {
      model = m; source = src;
      values = {};
      m.variables.forEach(function (v) { values[v.id] = v.default; });
      if (presetValues) {
        var entries = Object.keys(presetValues);
        entries.forEach(function (k, i) {
          if (values[k] != null) values[k] = presetValues[k];
          else if (m.variables[i]) values[m.variables[i].id] = presetValues[k]; /* positional fallback */
        });
        m.variables.forEach(function (v) { values[v.id] = RX.clamp(values[v.id], v.min, v.max); });
      }
      stage.hidden = false;
      titleEl.innerHTML = RX.esc(m.title) +
        (src === "ai"
          ? '<span class="rx-badge ai">variables by Nexus AI® · simulation</span>'
          : '<span class="rx-badge">local fallback model · simulation</span>');
      baseEl.textContent = m.baseline + (m.summary ? " " + m.summary : "");
      buildSliders();
      render();
      updateShareParams();
    }

    function buildSliders() {
      slidersEl.innerHTML = "";
      model.variables.forEach(function (v) {
        var step = (v.max - v.min) / 200;
        var row = document.createElement("div");
        row.className = "rx-slider-row";
        row.innerHTML =
          '<div class="rx-slider-head"><label></label><output></output></div>' +
          '<input class="rx-slider" type="range" aria-label="">' +
          (v.help ? '<div class="rx-slider-help"></div>' : "");
        row.querySelector("label").textContent = v.label;
        if (v.help) row.querySelector(".rx-slider-help").textContent = v.help;
        var input = row.querySelector("input"), out = row.querySelector("output");
        input.min = v.min; input.max = v.max; input.step = step; input.value = values[v.id];
        input.setAttribute("aria-label", v.label);
        out.textContent = fmt(values[v.id], v.unit);
        input.addEventListener("input", function () {
          shareLive = true;
          values[v.id] = Number(input.value);
          out.textContent = fmt(values[v.id], v.unit);
          render();               /* local, real-time — no network */
          scheduleNarration();    /* debounced AI re-narration */
          updateShareParams();
        });
        row._input = input; row._out = out; row._var = v;
        slidersEl.appendChild(row);
      });
    }

    function syncSliders() {
      Array.prototype.forEach.call(slidersEl.children, function (row) {
        row._input.value = values[row._var.id];
        row._out.textContent = fmt(values[row._var.id], row._var.unit);
      });
    }

    function render() {
      if (!model) return;
      var r = RX.compute(model, values);
      scoreEl.textContent = Math.round(r.score);
      scoreEl.style.color = r.delta > 2 ? "var(--rx-good)" : r.delta < -2 ? "var(--rx-bad)" : "var(--rx-text)";
      verdictEl.textContent = RX.verdict(model, r);
      metricsEl.innerHTML = model.metricLabels.map(function (label, i) {
        var pct = Math.round(r.metrics[i]);
        var color = i === 2 ? "var(--rx-accent2)" : pct >= 55 ? "var(--rx-good)" : pct <= 42 ? "var(--rx-bad)" : "var(--rx-accent)";
        return '<div class="rx-metric"><div class="rx-metric-head"><span>' + RX.esc(label) + '</span><span>' + pct + '</span></div>' +
          '<div class="rx-bar"><i style="width:' + pct + '%;background:' + color + '"></i></div></div>';
      }).join("");
      drawChart(r);
      dominoesEl.innerHTML = r.dominoes.map(function (d, i) {
        return (i ? '<div class="rx-domino-arrow" aria-hidden="true">→</div>' : "") +
          '<div class="rx-domino' + (d.fallen ? " fallen" + (d.bad ? " bad" : "") : "") + '">' +
          "<strong>" + RX.esc(d.title) + "</strong><span>" + RX.esc(d.detail) + "</span>" +
          '<span class="rx-domino-state">' + (d.fallen ? "🁢 fallen" : "standing · needs " + (d.threshold > 0 ? "+" : "") + d.threshold) + "</span></div>";
      }).join("");
      return r;
    }

    function drawChart(r) {
      var ctx = chart.getContext("2d");
      var W = chart.width, H = chart.height, pad = 34;
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "#3c4043"; ctx.fillStyle = "#9aa0a6"; ctx.font = "12px Arial";
      [0, 25, 50, 75, 100].forEach(function (y) {
        var py = H - pad - (y / 100) * (H - pad * 1.6);
        ctx.beginPath(); ctx.moveTo(pad, py); ctx.lineTo(W - 10, py); ctx.stroke();
        ctx.fillText(String(y), 6, py + 4);
      });
      ctx.fillText("now", pad, H - 10); ctx.fillText("+10 years", W - 70, H - 10);
      function line(key, color, dashed, width) {
        ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.setLineDash(dashed ? [6, 5] : []);
        r.timeline.forEach(function (p, i) {
          var x = pad + (p.t / 10) * (W - pad - 14);
          var y = H - pad - (p[key] / 100) * (H - pad * 1.6);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke(); ctx.setLineDash([]);
      }
      line("baseline", "#9aa0a6", true, 2);
      line("current", r.delta >= 0 ? "#78b2ff" : "#f87171", false, 3.5);
    }

    function varsParam() {
      return model.variables.map(function (v) {
        return v.id + ":" + (Math.round(values[v.id] * 100) / 100);
      }).join(",");
    }
    function updateShareParams() {
      if (!model || !shareLive) return; /* boot demo must not clobber a world share link */
      RX.replaceParams({ mode: "butterfly", q: model.question, vars: varsParam() });
    }

    function localNarration(r) {
      var fallen = r.dominoes.filter(function (d) { return d.fallen; });
      var txt = "🦋 Simulated timeline (local narration): " + RX.verdict(model, r);
      if (fallen.length) txt += "\nDominoes down: " + fallen.map(function (d) { return d.title; }).join(" → ") + ".";
      txt += "\nThis is a simulation with heuristic coefficients — a thinking toy, not a forecast.";
      return txt;
    }

    function scheduleNarration() {
      if (!model) return;
      var r = RX.compute(model, values);
      narrationEl.textContent = localNarration(r); /* instant local version */
      clearTimeout(narrateTimer);
      var key = model.question + "|" + varsParam();
      narrateTimer = setTimeout(function () {
        if (key === lastNarratedKey) return;
        lastNarratedKey = key;
        var token = ++narrateToken;
        var summary = model.variables.map(function (v) {
          return v.label + " = " + fmt(values[v.id], v.unit) + " (baseline " + fmt(v.default, v.unit) + ")";
        }).join("; ");
        RX.withTimeout(RX.aiJson({
          system: "You narrate a clearly-labeled what-if SIMULATION for Nexus. Be vivid, concrete and brief (120-180 words). Never claim it is a real prediction. No markdown headings.",
          user: "What-if: " + model.question + "\nBaseline: " + model.baseline +
            "\nChanged variables: " + summary +
            "\nSimulated outcome score: " + Math.round(r.score) + "/100 (" + (r.delta >= 0 ? "+" : "") + r.delta.toFixed(1) + " vs baseline)." +
            "\nDominoes fallen: " + (r.dominoes.filter(function (d) { return d.fallen; }).map(function (d) { return d.title; }).join(", ") || "none") +
            "\nNarrate this alternate timeline: what daily life looks like, who wins, who loses, one surprising second-order effect.",
          maxTokens: 500
        }), 20000).then(function (d) {
          if (token !== narrateToken || !d || !d.text) return;
          narrationEl.textContent = "🦋 Simulated timeline (narrated by Nexus AI® — simulation, not a prediction):\n" + RX.clip(d.text, 2400);
        }).catch(function () { /* local narration already shown */ });
      }, 1800); /* debounce: only after the user stops dragging */
    }

    function run(question, presetValues) {
      var q = RX.clip(String(question || "").trim(), 300);
      if (!q) { setStatus('<span class="rx-error">Ask a what-if first — big or small, both flap nicely.</span>'); qEl.focus(); return; }
      qEl.value = q;
      var token = ++runToken;
      shareLive = true;
      runBtn.disabled = true;
      /* Instant local model first so sliders work immediately, then upgrade. */
      applyModel(RX.fallbackModel(q), "fallback", presetValues);
      narrationEl.textContent = localNarration(RX.compute(model, values));
      setStatus("🦋 Nexus AI® is designing the variables for this timeline… (local fallback is live meanwhile)");
      RX.withTimeout(RX.aiJson({
        system: "You design what-if SIMULATION models for Nexus. Reply with ONLY valid JSON, no markdown. " +
          "Schema: {\"title\":string,\"baseline\":string,\"summary\":string,\"drift\":number -2..2," +
          "\"metricLabels\":[string,string,string]," +
          "\"variables\":[{\"id\":string,\"label\":string,\"min\":number,\"max\":number,\"default\":number,\"unit\":string,\"coef\":number,\"help\":string}]," +
          "\"dominoes\":[{\"title\":string,\"detail\":string,\"threshold\":number}]}. " +
          "3-6 variables with realistic ranges/defaults/units. coef = outcome points (roughly -45..45) gained moving from default to max; negative if raising it hurts. " +
          "5-6 dominoes: positive thresholds (8..45) for good ripples, negative (-8..-45) for bad cascades. Be specific to the question.",
        user: "What-if question: " + q,
        maxTokens: 1100
      }), 25000).then(function (d) {
        if (token !== runToken) return;
        var parsed = RX.sanitizeModel(RX.parseJson(d && d.text, null), q);
        if (!parsed) throw new Error("unparseable");
        /* Keep the user's current slider positions where ids still match. */
        var keep = presetValues || Object.assign({}, values);
        applyModel(parsed, "ai", keep);
        narrationEl.textContent = localNarration(RX.compute(model, values));
        setStatus("✅ AI-designed simulation. Drag any slider — the timeline re-simulates locally in real time.");
        scheduleNarration();
      }).catch(function () {
        if (token !== runToken) return;
        setStatus("ℹ️ Nexus AI® is unavailable right now, so this is the clearly-labeled <strong>local fallback model</strong>. Sliders, chart and dominoes still work.");
      }).then(function () { if (token === runToken) runBtn.disabled = false; });
    }

    runBtn.addEventListener("click", function () { run(qEl.value); });
    qEl.addEventListener("keydown", function (e) { if (e.key === "Enter") run(qEl.value); });
    el.querySelector("#rx-bf-reset").addEventListener("click", function () {
      model.variables.forEach(function (v) { values[v.id] = v.default; });
      syncSliders(); render(); scheduleNarration(); updateShareParams();
    });
    el.querySelector("#rx-bf-random").addEventListener("click", function () {
      model.variables.forEach(function (v) { values[v.id] = v.min + Math.random() * (v.max - v.min); });
      syncSliders(); render(); scheduleNarration(); updateShareParams();
    });
    el.querySelector("#rx-bf-share").addEventListener("click", function () {
      var url = RX.shareUrl({ mode: "butterfly", q: model.question, vars: varsParam() });
      RX.copy(url).then(function () { setStatus("🔗 Share link copied — it opens this exact timeline: " + RX.esc(url)); })
        .catch(function () { setStatus("🔗 Copy this share link: " + RX.esc(url)); });
    });
    el.querySelector("#rx-bf-world").addEventListener("click", function () { RX.openWorld(model.question); });

    RX._butterflyRun = function (topic) { run(topic); };

    /* Boot: share link (?mode=butterfly&q=&vars=) or a live fallback demo. */
    var q0 = RX.param("q"), mode = RX.param("mode"), vars0 = RX.param("vars");
    if (q0 && mode !== "world") {
      var preset = null;
      if (vars0) {
        preset = {};
        vars0.split(",").forEach(function (pair) {
          var i = pair.lastIndexOf(":");
          if (i > 0) preset[pair.slice(0, i)] = Number(pair.slice(i + 1));
        });
      }
      run(q0, preset);
    } else {
      qEl.value = EXAMPLES[0];
      applyModel(RX.fallbackModel(EXAMPLES[0]), "fallback");
      narrationEl.textContent = localNarration(RX.compute(model, values));
      setStatus("👆 A local fallback demo is live — drag the sliders, or ask your own what-if for an AI-designed model.");
    }
  }

  function go() {
    var el = document.getElementById("rx-butterfly-mount");
    if (el && !el.dataset.rxMounted) { el.dataset.rxMounted = "1"; mount(el); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();

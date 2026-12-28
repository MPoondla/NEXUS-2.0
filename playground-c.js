/* 🎡🐜 Nexus Playground C — Time-Scrubber Wheel + Living Swarm Cursors.
   Dark only, one Nexus AI®, free APIs, no payments. Uses window.FS helpers. */
(function () {
  "use strict";
  if (!window.FS) return;
  var esc = FS.esc;
  function $(root, sel) { return root.querySelector(sel); }
  function $all(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, FS.reduced ? Math.min(ms, 60) : ms); }); }
  function safeUrl(u) {
    u = String(u || "");
    return /^https?:\/\//i.test(u) ? u : "";
  }
  function fmtYear(y) {
    y = Math.round(y);
    if (y < 0) return Math.abs(y) + " BCE";
    if (y === 0) return "1 CE";
    return String(y);
  }

  /* ================================================================
     1) 🎡 TIME-SCRUBBER WHEEL  (#pg-wheel)
     ================================================================ */
  var ERA_DEFS = [
    { label: "Ancient", year: -500 },
    { label: "1000", year: 1000 },
    { label: "1600", year: 1600 },
    { label: "1900", year: 1900 },
    { label: "1998", year: 1998 },
    { label: "Today", year: new Date().getFullYear() },
    { label: "2035", year: 2035 },
    { label: "2050", year: 2050 }
  ];
  var TODAY_IDX = 5;

  function fallbackEras(topic) {
    var t = topic || "this topic";
    var rows = [
      ["Before records", "Long before written records, " + t + " existed only as raw materials, natural forces and human curiosity. People observed, improvised and passed knowledge by story and craft.", "🏺 🌾 ☀️"],
      ["Craft and trade", "By the year 1000, " + t + " was shaped by skilled hands and slow trade routes. Knowledge travelled with merchants and monks, and every region had its own way of doing things.", "🛠️ 🐴 📜"],
      ["Print and proof", "Around 1600, printing, instruments and early science began to systematise " + t + ". Ideas could finally be copied, compared and argued about across continents.", "🖨️ 🔭 📐"],
      ["Industry arrives", "By 1900, factories, electricity and mass production transformed " + t + " from a craft into an industry — faster, cheaper and suddenly available to millions.", "🏭 ⚙️ 💡"],
      ["The web era", "In 1998, " + t + " met the early internet: dial-up modems, first websites and the first hints that everything would soon be connected, searchable and instant.", "💾 🌐 📟"],
      ["Right now", "Today, " + t + " is global, digital and changing fast — shaped by AI, instant information and billions of connected people. See the live sources below for what's happening right now.", "📱 🤖 🌍"],
      ["Near future", "By 2035, " + t + " could be largely automated and personalised by AI, with today's experimental ideas becoming everyday infrastructure.", "🚀 🧠 ✨"],
      ["Far future", "By 2050, " + t + " may be unrecognisable — merged with new materials, new energy and machine intelligence in ways we can only simulate today.", "🌌 🔮 🛸"]
    ];
    return ERA_DEFS.map(function (d, i) {
      return { label: d.label, year: d.year, title: rows[i][0], text: rows[i][1], visual: rows[i][2] };
    });
  }

  FS.mount("pg-wheel", function (section) {
    var mount = $(section, ".fs-mount") || section;
    mount.innerHTML =
      '<div class="pgc-wheel">' +
        '<div class="fs-row">' +
          '<input class="fs-input pgc-topic" type="text" maxlength="120" placeholder="Pick a topic — e.g. the telephone, money, space travel…" aria-label="Topic to scrub through time">' +
          '<button class="fs-btn pgc-gen" type="button">🎡 Build timeline</button>' +
          '<button class="fs-btn ghost pgc-play" type="button" aria-label="Play through the eras">▶ Play</button>' +
        "</div>" +
        '<div class="pgc-chips" role="group" aria-label="Example topics"></div>' +
        '<div class="pgc-status" role="status" aria-live="polite"></div>' +
        '<div class="pgc-panel pgc-era-5">' +
          '<div class="pgc-panel-top">' +
            '<div class="pgc-arc-wrap" aria-hidden="true">' +
              '<svg class="pgc-arc" viewBox="0 0 84 84"><circle class="pgc-arc-bg" cx="42" cy="42" r="34"></circle>' +
              '<circle class="pgc-arc-fg" cx="42" cy="42" r="34"></circle></svg>' +
              '<div class="pgc-arc-pct">71%</div>' +
            "</div>" +
            '<div class="pgc-panel-head">' +
              '<div class="pgc-year">Today</div>' +
              '<div class="pgc-era-label"></div>' +
            "</div>" +
            '<div class="pgc-visual" aria-hidden="true"></div>' +
          "</div>" +
          '<div class="pgc-content">' +
            '<h3 class="pgc-title"></h3>' +
            '<p class="pgc-text"></p>' +
            '<div class="pgc-badge"></div>' +
            '<div class="pgc-today"></div>' +
          "</div>" +
        "</div>" +
        '<div class="pgc-dial" tabindex="0" role="slider" aria-label="Scrub through time" aria-valuemin="0" aria-valuemax="7" aria-valuenow="5" aria-valuetext="Today">' +
          '<div class="pgc-track"><div class="pgc-track-fill"></div><div class="pgc-handle">🎡</div></div>' +
          '<div class="pgc-ticks"></div>' +
        "</div>" +
        '<div class="pgc-dial-row">' +
          '<button class="fs-btn ghost small pgc-prev" type="button">◀ Earlier</button>' +
          '<input class="fs-slider pgc-range" type="range" min="0" max="700" value="500" aria-label="Scrub through time (slider)">' +
          '<button class="fs-btn ghost small pgc-next" type="button">Later ▶</button>' +
        "</div>" +
        '<p class="fs-note">Drag the wheel, use the slider, tap an era, or press ← → on the dial. Future eras are AI simulations, not predictions. ' +
          'Want real dated sources for a moment in time? Try <a class="pgc-chrono" href="/flagship?f=chrono">🕰️ Chrono-Search</a>.</p>' +
      "</div>";

    var topicEl = $(mount, ".pgc-topic"), genBtn = $(mount, ".pgc-gen"), playBtn = $(mount, ".pgc-play");
    var statusEl = $(mount, ".pgc-status"), panel = $(mount, ".pgc-panel"), content = $(mount, ".pgc-content");
    var yearEl = $(mount, ".pgc-year"), eraLabelEl = $(mount, ".pgc-era-label"), visualEl = $(mount, ".pgc-visual");
    var titleEl = $(mount, ".pgc-title"), textEl = $(mount, ".pgc-text"), badgeEl = $(mount, ".pgc-badge");
    var todayEl = $(mount, ".pgc-today"), dial = $(mount, ".pgc-dial"), track = $(mount, ".pgc-track");
    var fill = $(mount, ".pgc-track-fill"), handle = $(mount, ".pgc-handle"), range = $(mount, ".pgc-range");
    var arcFg = $(mount, ".pgc-arc-fg"), arcPct = $(mount, ".pgc-arc-pct"), chrono = $(mount, ".pgc-chrono");
    var ticksEl = $(mount, ".pgc-ticks"), chipsEl = $(mount, ".pgc-chips");

    var state = {
      topic: "the telephone",
      eras: fallbackEras("the telephone"),
      todayResults: [],
      pos: TODAY_IDX,
      shownIdx: -1,
      playing: false,
      raf: 0,
      busy: false
    };
    topicEl.value = state.topic;

    ["the telephone", "money", "space travel", "music", "cities", "artificial intelligence"].forEach(function (ex) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "fs-chip"; b.textContent = ex;
      b.addEventListener("click", function () { topicEl.value = ex; generate(); });
      chipsEl.appendChild(b);
    });

    ERA_DEFS.forEach(function (d, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "pgc-tick"; b.textContent = d.label;
      b.style.left = (i / (ERA_DEFS.length - 1) * 100) + "%";
      b.setAttribute("aria-label", "Jump to " + d.label);
      b.addEventListener("click", function () { stopPlay(); animateTo(i); });
      ticksEl.appendChild(b);
    });
    var tickBtns = $all(mount, ".pgc-tick");
    var ARC_LEN = 2 * Math.PI * 34;
    arcFg.style.strokeDasharray = ARC_LEN.toFixed(1);

    function renderToday() {
      if (!state.todayResults.length) { todayEl.innerHTML = ""; return; }
      todayEl.innerHTML = '<div class="pgc-today-head">📰 Live today — real top results for “' + esc(state.topic) + '”</div>' +
        state.todayResults.slice(0, 3).map(function (r) {
          var url = safeUrl(r.url);
          var title = esc(FS.clip(r.title || r.domain || "Result", 120));
          var head = url
            ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + title + " ↗</a>"
            : "<span>" + title + "</span>";
          return '<div class="pgc-today-item">' + head +
            (r.domain ? ' <span class="pgc-domain">' + esc(r.domain) + "</span>" : "") +
            (r.snippet ? '<div class="pgc-snippet">' + esc(FS.clip(r.snippet, 220)) + "</div>" : "") +
            "</div>";
        }).join("");
    }

    function showEra(idx) {
      var era = state.eras[idx] || fallbackEras(state.topic)[idx];
      state.shownIdx = idx;
      panel.className = "pgc-panel pgc-era-" + idx;
      eraLabelEl.textContent = era.label + (idx > TODAY_IDX ? " · simulated" : "");
      visualEl.textContent = FS.clip(era.visual || "✨", 24);
      titleEl.textContent = FS.clip(era.title || era.label, 120);
      textEl.textContent = FS.clip(era.text || "", 900);
      badgeEl.innerHTML = idx > TODAY_IDX
        ? '<span class="pgc-future-badge">🔮 AI simulation — imagined, not a prediction</span>'
        : (idx === TODAY_IDX ? '<span class="pgc-live-badge">● Live era — augmented with real search results</span>' : "");
      todayEl.style.display = idx === TODAY_IDX ? "" : "none";
      tickBtns.forEach(function (b, i) { b.classList.toggle("pgc-tick-on", i === idx); });
      dial.setAttribute("aria-valuenow", String(idx));
      dial.setAttribute("aria-valuetext", era.label + " — " + (era.title || ""));
    }

    function renderPos() {
      var max = ERA_DEFS.length - 1;
      state.pos = Math.max(0, Math.min(max, state.pos));
      var idx = Math.round(state.pos);
      var lo = Math.floor(state.pos), hi = Math.min(max, lo + 1), frac = state.pos - lo;
      var year = ERA_DEFS[lo].year + (ERA_DEFS[hi].year - ERA_DEFS[lo].year) * frac;
      yearEl.textContent = idx === TODAY_IDX && Math.abs(state.pos - TODAY_IDX) < 0.02
        ? "Today · " + ERA_DEFS[TODAY_IDX].year
        : fmtYear(year);
      var pct = state.pos / max * 100;
      handle.style.left = pct + "%";
      fill.style.width = pct + "%";
      if (document.activeElement !== range) range.value = String(Math.round(state.pos * 100));
      arcFg.style.strokeDashoffset = (ARC_LEN * (1 - state.pos / max)).toFixed(1);
      arcPct.textContent = Math.round(pct) + "%";
      if (idx !== state.shownIdx) showEra(idx);
      /* Morph feel: content fades as you scrub between era stops. */
      var dist = Math.abs(state.pos - idx);
      content.style.opacity = FS.reduced ? "1" : String(1 - Math.min(0.72, dist * 1.45));
      content.style.transform = FS.reduced ? "" : "translateY(" + (dist * 10).toFixed(1) + "px)";
      visualEl.style.transform = FS.reduced ? "" : "scale(" + (1 + (0.5 - dist) * 0.18).toFixed(3) + ") rotate(" + ((state.pos - idx) * 14).toFixed(1) + "deg)";
    }

    function animateTo(target) {
      cancelAnimationFrame(state.raf);
      if (FS.reduced) { state.pos = target; renderPos(); return; }
      var from = state.pos, start = performance.now(), dur = 450 + Math.abs(target - from) * 160;
      (function step(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = 1 - Math.pow(1 - t, 3);
        state.pos = from + (target - from) * e;
        renderPos();
        if (t < 1) state.raf = requestAnimationFrame(step);
      })(start);
    }

    /* Draggable dial (pointer + touch). */
    var dragging = false;
    function posFromEvent(ev) {
      var r = track.getBoundingClientRect();
      if (!r.width) return state.pos;
      return Math.max(0, Math.min(ERA_DEFS.length - 1, (ev.clientX - r.left) / r.width * (ERA_DEFS.length - 1)));
    }
    dial.addEventListener("pointerdown", function (ev) {
      if (ev.target.closest && ev.target.closest(".pgc-tick")) return;
      dragging = true; stopPlay();
      try { dial.setPointerCapture(ev.pointerId); } catch (e) {}
      state.pos = posFromEvent(ev); renderPos();
      ev.preventDefault();
    });
    dial.addEventListener("pointermove", function (ev) {
      if (!dragging) return;
      state.pos = posFromEvent(ev); renderPos();
    });
    ["pointerup", "pointercancel"].forEach(function (t) {
      dial.addEventListener(t, function () {
        if (!dragging) return;
        dragging = false;
        animateTo(Math.round(state.pos)); /* snap to nearest era */
      });
    });
    dial.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
        stopPlay();
        animateTo(Math.max(0, Math.min(ERA_DEFS.length - 1, Math.round(state.pos) + (ev.key === "ArrowRight" ? 1 : -1))));
        ev.preventDefault();
      }
    });
    range.addEventListener("input", function () { stopPlay(); state.pos = Number(range.value) / 100; renderPos(); });
    range.addEventListener("change", function () { animateTo(Math.round(state.pos)); });
    $(mount, ".pgc-prev").addEventListener("click", function () { stopPlay(); animateTo(Math.max(0, Math.round(state.pos) - 1)); });
    $(mount, ".pgc-next").addEventListener("click", function () { stopPlay(); animateTo(Math.min(ERA_DEFS.length - 1, Math.round(state.pos) + 1)); });

    /* Play: auto-scrub Ancient → 2050. */
    function stopPlay() {
      if (!state.playing) return;
      state.playing = false;
      cancelAnimationFrame(state.raf);
      clearTimeout(state.raf);
      playBtn.textContent = "▶ Play";
    }
    playBtn.addEventListener("click", function () {
      if (state.playing) { stopPlay(); return; }
      state.playing = true;
      playBtn.textContent = "⏸ Pause";
      if (state.pos >= ERA_DEFS.length - 1 - 0.01) state.pos = 0;
      if (FS.reduced) {
        /* Reduced motion: step era-to-era, no smooth scrub. */
        (function stepEra() {
          if (!state.playing) return;
          renderPos();
          if (state.pos >= ERA_DEFS.length - 1) { stopPlay(); return; }
          state.raf = setTimeout(function () { state.pos = Math.min(ERA_DEFS.length - 1, Math.round(state.pos) + 1); stepEra(); }, 1600);
        })();
        return;
      }
      var last = performance.now();
      (function step(now) {
        if (!state.playing) return;
        var dt = Math.min(80, now - last); last = now;
        state.pos += dt / 1500; /* ~1.5s per era */
        renderPos();
        if (state.pos >= ERA_DEFS.length - 1) { state.pos = ERA_DEFS.length - 1; renderPos(); stopPlay(); return; }
        state.raf = requestAnimationFrame(step);
      })(last);
    });

    function setStatus(msg, isError) {
      statusEl.textContent = msg || "";
      statusEl.className = "pgc-status" + (isError ? " fs-error" : "");
    }

    function normaliseEras(raw, topic) {
      var fb = fallbackEras(topic);
      if (!raw || !Array.isArray(raw.eras) || raw.eras.length < 4) return null;
      return ERA_DEFS.map(function (d, i) {
        var e = raw.eras[i] || {};
        return {
          label: d.label, year: d.year,
          title: FS.clip(e.title || fb[i].title, 120),
          text: FS.clip(e.text || fb[i].text, 900),
          visual: FS.clip(e.visual || fb[i].visual, 24)
        };
      });
    }

    function generate() {
      var topic = FS.clip(topicEl.value.trim(), 120);
      if (!topic) { setStatus("Type a topic first — anything with a past and a future.", true); topicEl.focus(); return; }
      if (state.busy) return;
      state.busy = true; stopPlay();
      state.topic = topic;
      chrono.href = "/flagship?f=chrono&q=" + encodeURIComponent(topic);
      genBtn.disabled = true; genBtn.textContent = "⏳ Building eras…";
      setStatus("Nexus AI® is writing 8 era snapshots for “" + topic + "” and fetching today's real results…");
      FS.feed("wheel", topic);

      var cache = FS.store.get("nexus2-wheel-cache", {}) || {};
      var key = topic.toLowerCase();
      var cached = normaliseEras(cache[key] ? { eras: cache[key] } : null, topic);

      var searchP = FS.search(topic).then(function (r) { return r || []; }).catch(function () { return []; });
      var aiP = cached ? Promise.resolve({ eras: cached, fromCache: true }) : FS.aiJson({
        system: "You write vivid, accurate era snapshots for a time-scrubber. Reply with ONLY valid JSON, no markdown fences.",
        user: "Topic: \"" + topic + "\"\nReturn JSON exactly like {\"eras\":[{\"label\":\"Ancient\",\"year\":-500,\"title\":\"...\",\"text\":\"...\",\"visual\":\"🏺 🌾\"}, ...]} with EXACTLY 8 eras in this order: Ancient (c. 500 BCE), 1000, 1600, 1900, 1998, Today (" + ERA_DEFS[TODAY_IDX].year + "), 2035, 2050. " +
          "Each text: 2-3 sentences, concrete and specific to this topic (real inventions, people, turning points where known; honest generalities where not). " +
          "2035 and 2050 are imaginative simulations — write them as plausible futures. visual: 2-4 emojis only. title: max 6 words.",
        task: "standard", maxTokens: 1600
      }).then(function (res) {
        var eras = normaliseEras(FS.parseJson(res && res.text, null), topic);
        if (!eras) throw new Error("AI returned an unreadable timeline");
        return { eras: eras, fromCache: false };
      });

      Promise.all([aiP.catch(function (e) { return { error: e }; }), searchP]).then(function (out) {
        var ai = out[0];
        state.todayResults = out[1] || [];
        if (ai.eras) {
          state.eras = ai.eras;
          if (!ai.fromCache) {
            cache[key] = ai.eras;
            var keys = Object.keys(cache);
            while (keys.length > 12) delete cache[keys.shift()]; /* keep cache small */
            FS.store.set("nexus2-wheel-cache", cache);
          }
          setStatus((ai.fromCache ? "Loaded from your saved timelines. " : "Timeline ready. ") +
            "Scrub the wheel — Today shows " + state.todayResults.length + " real result" + (state.todayResults.length === 1 ? "" : "s") + ".");
        } else {
          state.eras = fallbackEras(topic);
          setStatus("Nexus AI® couldn't build that timeline (" + ((ai.error && ai.error.message) || "unknown error") +
            "), so here's an honest template version — scrubbing still works, and Today's real results are below.", true);
        }
        state.shownIdx = -1;
        renderToday();
        animateTo(0);
        setTimeout(function () { if (!state.playing && state.pos < 0.6) animateTo(TODAY_IDX); }, FS.reduced ? 60 : 1400);
      }).then(function () {
        state.busy = false;
        genBtn.disabled = false; genBtn.textContent = "🎡 Build timeline";
      });
    }
    genBtn.addEventListener("click", generate);
    topicEl.addEventListener("keydown", function (ev) { if (ev.key === "Enter") generate(); });

    chrono.href = "/flagship?f=chrono&q=" + encodeURIComponent(state.topic);
    renderPos();
    setStatus("Showing a starter timeline for “the telephone” — build your own above, or just start scrubbing.");
  });

  /* ================================================================
     2) 🐜 LIVING SWARM CURSORS  (#pg-swarm)
     ================================================================ */
  var ROLES = [
    { role: "Scout", n: 8, color: "#78b2ff", glyph: "➤" },
    { role: "Checker", n: 6, color: "#fbbf24", glyph: "➤" },
    { role: "Builder", n: 6, color: "#34d399", glyph: "➤" }
  ];

  FS.mount("pg-swarm", function (section) {
    var mount = $(section, ".fs-mount") || section;
    mount.innerHTML =
      '<div class="pgc-swarm">' +
        '<div class="fs-row">' +
          '<input class="fs-input pgc-q" type="text" maxlength="300" placeholder="Ask something complex — the swarm will research it live…" aria-label="Complex question for the swarm">' +
          '<button class="fs-btn pgc-run" type="button">🐜 Release the swarm</button>' +
          '<button class="fs-btn ghost pgc-stop" type="button" disabled>■ Stop</button>' +
        "</div>" +
        '<div class="pgc-chips" role="group" aria-label="Example questions"></div>' +
        '<div class="pgc-legend">' +
          ROLES.map(function (r) {
            return '<span class="pgc-legend-item"><span class="pgc-dot" style="background:' + r.color + '"></span>' +
              r.n + " " + r.role + "s</span>";
          }).join("") +
          '<span class="pgc-legend-note">Every phase below is real work: live search → cross-check → streamed answer.</span>' +
        "</div>" +
        '<div class="pgc-swarm-wrap">' +
          '<div class="pgc-stage" aria-label="Swarm stage">' +
            '<div class="pgc-stage-empty">🐜 20 worker cursors are idling here.<br>Ask a question and watch Scouts fetch sources, Checkers cross-check them, and Builders assemble the answer.</div>' +
            '<div class="pgc-cards"></div>' +
          "</div>" +
          '<div class="pgc-cross" hidden></div>' +
          '<div class="pgc-answer" hidden><div class="pgc-answer-head">🧩 Swarm answer <span class="pgc-answer-live"></span></div><div class="pgc-answer-body"></div></div>' +
          '<div class="pgc-cursors" aria-hidden="true"></div>' +
        "</div>" +
        '<div class="pgc-swarm-cols">' +
          '<div class="pgc-log-wrap"><div class="pgc-col-head">📋 Swarm log</div><ul class="pgc-log" aria-live="polite"></ul></div>' +
          '<div class="pgc-sources-wrap"><div class="pgc-col-head">🔗 Sources</div><div class="pgc-sources"><span class="pgc-dim">Sources the Scouts fetch will land here.</span></div></div>' +
        "</div>" +
      "</div>";

    var qEl = $(mount, ".pgc-q"), runBtn = $(mount, ".pgc-run"), stopBtn = $(mount, ".pgc-stop");
    var chipsEl = $(mount, ".pgc-chips"), wrap = $(mount, ".pgc-swarm-wrap"), stage = $(mount, ".pgc-stage");
    var stageEmpty = $(mount, ".pgc-stage-empty"), cardsEl = $(mount, ".pgc-cards");
    var crossEl = $(mount, ".pgc-cross"), answerEl = $(mount, ".pgc-answer");
    var answerBody = $(mount, ".pgc-answer-body"), answerLive = $(mount, ".pgc-answer-live");
    var cursorsEl = $(mount, ".pgc-cursors"), logEl = $(mount, ".pgc-log"), sourcesEl = $(mount, ".pgc-sources");

    [
      "Should cities ban private cars from downtown?",
      "Is a 4-day work week actually more productive?",
      "What will happen to jobs as AI agents spread?",
      "Are nuclear plants the fastest path to clean energy?"
    ].forEach(function (ex) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "fs-chip"; b.textContent = ex;
      b.addEventListener("click", function () { qEl.value = ex; qEl.focus(); });
      chipsEl.appendChild(b);
    });

    /* --- Workers --- */
    var workers = [];
    ROLES.forEach(function (r) {
      for (var i = 1; i <= r.n; i++) {
        var el = document.createElement("div");
        el.className = "pgc-cursor";
        el.innerHTML = '<span class="pgc-cursor-arrow" style="color:' + r.color + '">' + r.glyph + "</span>" +
          '<span class="pgc-cursor-name" style="border-color:' + r.color + ';color:' + r.color + '">' + r.role + "-" + i + "</span>";
        cursorsEl.appendChild(el);
        workers.push({
          el: el, role: r.role, name: r.role + "-" + i,
          x: 30 + Math.random() * 300, y: 30 + Math.random() * 200,
          vx: 0, vy: 0, tx: null, ty: null, targetEl: null,
          jx: (Math.random() - 0.5) * 70, jy: (Math.random() - 0.5) * 46,
          phase: Math.random() * Math.PI * 2
        });
      }
    });
    function byRole(role) { return workers.filter(function (w) { return w.role === role; }); }

    function relPos(el) {
      var x = 0, y = 0, node = el;
      while (node && node !== wrap) { x += node.offsetLeft || 0; y += node.offsetTop || 0; node = node.offsetParent; }
      return { x: x, y: y, w: el.offsetWidth || 0, h: el.offsetHeight || 0 };
    }
    function sendTo(list, el) {
      if (!el) return;
      list.forEach(function (w) { w.targetEl = el; });
    }
    function sendHome() {
      var sw = stage.offsetWidth || 600, sh = stage.offsetHeight || 300;
      workers.forEach(function (w, i) {
        w.targetEl = null;
        w.tx = 24 + (i % 10) * Math.max(52, (sw - 60) / 10);
        w.ty = sh - 44 - Math.floor(i / 10) * 30;
      });
    }

    /* Physics-lite rAF loop; pauses off-screen, skipped if reduced motion. */
    var rafId = 0, visible = true, frame = 0;
    function tick(now) {
      rafId = requestAnimationFrame(tick);
      if (!visible) return;
      frame++;
      var W = wrap.offsetWidth || 800, H = wrap.offsetHeight || 500;
      workers.forEach(function (w) {
        if (w.targetEl && frame % 20 === 0) {
          var p = relPos(w.targetEl);
          w.tx = p.x + p.w / 2 + w.jx;
          w.ty = p.y + Math.min(p.h / 2, 60) + w.jy;
        }
        var tx = w.tx == null ? W / 2 : w.tx, ty = w.ty == null ? H / 3 : w.ty;
        w.vx += (tx - w.x) * 0.012 + Math.sin(now / 700 + w.phase) * 0.05;
        w.vy += (ty - w.y) * 0.012 + Math.cos(now / 830 + w.phase) * 0.05;
        w.vx *= 0.86; w.vy *= 0.86;
        var sp = Math.hypot(w.vx, w.vy), MAX = 14;
        if (sp > MAX) { w.vx = w.vx / sp * MAX; w.vy = w.vy / sp * MAX; }
        w.x = Math.max(2, Math.min(W - 70, w.x + w.vx));
        w.y = Math.max(2, Math.min(H - 24, w.y + w.vy));
        var ang = sp > 0.6 ? Math.atan2(w.vy, w.vx) * 180 / Math.PI + 45 : -45;
        w.el.style.transform = "translate(" + w.x.toFixed(1) + "px," + w.y.toFixed(1) + "px)";
        var arrow = w.el.firstChild;
        if (arrow) arrow.style.transform = "rotate(" + ang.toFixed(0) + "deg)";
      });
    }
    if (FS.reduced) {
      /* Static staged list instead of flying cursors. */
      cursorsEl.classList.add("pgc-cursors-static");
      workers.forEach(function (w) { w.el.style.transform = ""; });
    } else {
      sendHome();
      rafId = requestAnimationFrame(tick);
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          visible = entries.some(function (e) { return e.isIntersecting; });
        }, { rootMargin: "120px" }).observe(section);
      }
    }

    /* --- Log / sources / cards --- */
    function log(msg, kind) {
      var li = document.createElement("li");
      if (kind) li.className = "pgc-log-" + kind;
      var time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      li.innerHTML = '<span class="pgc-log-time">' + esc(time) + "</span> " + esc(msg);
      logEl.appendChild(li);
      while (logEl.children.length > 40) logEl.removeChild(logEl.firstChild);
      logEl.scrollTop = logEl.scrollHeight;
    }
    var allSources = [];
    function renderSources() {
      if (!allSources.length) {
        sourcesEl.innerHTML = '<span class="pgc-dim">No sources yet.</span>';
        return;
      }
      sourcesEl.innerHTML = allSources.map(function (s, i) {
        var url = safeUrl(s.url);
        var title = esc(FS.clip(s.title || s.domain || url || "Source", 110));
        return '<div class="pgc-source"><span class="pgc-source-n">' + (i + 1) + "</span>" +
          (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + title + " ↗</a>" : "<span>" + title + "</span>") +
          (s.domain ? ' <span class="pgc-domain">' + esc(s.domain) + "</span>" : "") + "</div>";
      }).join("");
    }
    function addSources(list) {
      var seen = {};
      allSources.forEach(function (s) { seen[s.url || s.title] = 1; });
      (list || []).forEach(function (s) {
        if (!s) return;
        var k = s.url || s.title;
        if (k && !seen[k]) { seen[k] = 1; allSources.push(s); }
      });
      renderSources();
    }
    function highlight(snippet, question) {
      var out = esc(FS.clip(snippet || "", 260));
      var words = String(question).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
        .filter(function (w, i, a) { return w.length > 3 && a.indexOf(w) === i; }).slice(0, 6);
      words.forEach(function (w) {
        out = out.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>");
      });
      return out;
    }
    function renderCards(sources, question) {
      cardsEl.innerHTML = "";
      var cardEls = sources.slice(0, 9).map(function (s, i) {
        var url = safeUrl(s.url);
        var d = document.createElement("div");
        d.className = "pgc-card";
        d.style.transitionDelay = FS.reduced ? "0ms" : (i * 110) + "ms";
        d.innerHTML = '<div class="pgc-card-head"><span class="pgc-card-n">' + (i + 1) + "</span>" +
          (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(FS.clip(s.title || s.domain || "Source", 90)) + " ↗</a>"
               : "<span>" + esc(FS.clip(s.title || "Source", 90)) + "</span>") + "</div>" +
          (s.domain ? '<div class="pgc-domain">' + esc(s.domain) + "</div>" : "") +
          (s.snippet ? '<div class="pgc-card-snip">' + highlight(s.snippet, question) + "</div>" : "");
        cardsEl.appendChild(d);
        requestAnimationFrame(function () { d.classList.add("pgc-card-in"); });
        return d;
      });
      return cardEls;
    }
    function renderAnswer(text) {
      answerBody.innerHTML = esc(text)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\n/g, "<br>");
    }

    /* --- The run: three real phases --- */
    var runToken = 0, running = false;
    function setRunning(on) {
      running = on;
      runBtn.disabled = on;
      runBtn.textContent = on ? "🐜 Swarm working…" : "🐜 Release the swarm";
      stopBtn.disabled = !on;
    }
    stopBtn.addEventListener("click", function () {
      if (!running) return;
      runToken++; /* in-flight requests finish but their results are ignored */
      setRunning(false);
      answerLive.textContent = "";
      log("Stopped by you. Partial results above are kept; workers returning home.", "warn");
      sendHome();
    });

    function run() {
      var q = FS.clip(qEl.value.trim(), 300);
      if (!q) { log("Type a complex question first — the swarm needs something to chew on.", "warn"); qEl.focus(); return; }
      if (running) return;
      var token = ++runToken;
      var alive = function () { return token === runToken; };
      setRunning(true);
      FS.feed("swarm", q);
      allSources = []; renderSources();
      cardsEl.innerHTML = ""; stageEmpty.style.display = "none";
      crossEl.hidden = true; crossEl.innerHTML = "";
      answerEl.hidden = true; answerBody.innerHTML = ""; answerLive.textContent = "";
      logEl.innerHTML = "";
      log("Swarm released on: “" + q + "”");

      var subQueries = [q, q + " evidence statistics data", q + " criticism limitations alternative view"];
      var sources = [], cardEls = [], crossText = "";

      /* Phase 1 — Scouts search for real. */
      log("Phase 1 · 8 Scouts fanning out with 3 live searches…");
      byRole("Scout").forEach(function (w, i) {
        w.targetEl = null;
        w.tx = 40 + i * ((stage.offsetWidth || 640) - 90) / 7;
        w.ty = 36 + (i % 3) * 44;
      });
      var searchErrors = 0;
      Promise.all(subQueries.map(function (sq) {
        return FS.search(sq).catch(function () { searchErrors++; return []; });
      })).then(function (batches) {
        if (!alive()) return null;
        var seen = {};
        batches.forEach(function (b) {
          (b || []).forEach(function (r) {
            var k = r.url || r.title;
            if (k && !seen[k]) { seen[k] = 1; sources.push(r); }
          });
        });
        sources = sources.slice(0, 12);
        addSources(sources);
        if (searchErrors) log(searchErrors + " of 3 searches failed — continuing with what the Scouts brought back.", "warn");
        log(sources.length + " sources fetched. Scouts pinning the best " + Math.min(9, sources.length) + " to the stage…",
          sources.length ? "ok" : "warn");
        if (!sources.length) {
          stageEmpty.style.display = "";
          stageEmpty.innerHTML = "🕸️ The Scouts found no live sources (search may be unavailable).<br>The swarm will still cross-check and answer from Nexus AI® knowledge — treat it with extra care.";
        }
        cardEls = renderCards(sources, q);
        var scouts = byRole("Scout");
        cardEls.forEach(function (card, i) {
          if (scouts[i % scouts.length]) scouts[i % scouts.length].targetEl = card;
        });
        return sleep(1300);
      }).then(function () {
        if (!alive()) return null;
        /* Phase 2 — Checkers cross-check the actual snippets. */
        log("Phase 2 · 6 Checkers cross-checking sources for agreements and conflicts…");
        var checkers = byRole("Checker");
        if (cardEls.length) {
          checkers.forEach(function (w, i) { w.targetEl = cardEls[i % cardEls.length]; });
        } else sendTo(checkers, stage);
        var digest = sources.slice(0, 10).map(function (s, i) {
          return "[" + (i + 1) + "] " + FS.clip(s.title || "", 110) + " (" + (s.domain || "?") + "): " + FS.clip(s.snippet || "", 260);
        }).join("\n");
        return FS.aiJson({
          system: "You are a careful fact-checker. Reply with ONLY valid JSON, no markdown fences. Base everything strictly on the supplied source snippets; if there are none, say so.",
          user: "Question: \"" + q + "\"\nSources:\n" + (digest || "(no live sources were fetched)") +
            "\nReturn JSON: {\"agreements\":[\"...\"],\"conflicts\":[\"...\"],\"verdict\":\"one or two sentences on how trustworthy/settled this evidence is\"}. " +
            "Max 4 agreements and 4 conflicts, each one short sentence citing source numbers like [2] where possible.",
          task: "standard", maxTokens: 800
        }).then(function (res) { return { res: res }; }).catch(function (e) { return { error: e }; });
      }).then(function (out) {
        if (!alive() || !out) return null;
        if (out.error) {
          log("Cross-check failed (" + (out.error.message || "unknown error") + ") — Builders will note the evidence is unchecked.", "warn");
          crossText = "(cross-check unavailable)";
          crossEl.hidden = false;
          crossEl.innerHTML = '<div class="pgc-cross-head">⚖️ Cross-check</div><p class="fs-error">Checkers couldn\'t complete the cross-check. The sources above are shown unchecked.</p>';
        } else {
          var data = FS.parseJson(out.res && out.res.text, null) || {};
          var agree = Array.isArray(data.agreements) ? data.agreements.slice(0, 4) : [];
          var conflict = Array.isArray(data.conflicts) ? data.conflicts.slice(0, 4) : [];
          var verdict = FS.clip(data.verdict || "", 400);
          crossText = "Agreements: " + agree.join(" | ") + "\nConflicts: " + conflict.join(" | ") + "\nVerdict: " + verdict;
          crossEl.hidden = false;
          crossEl.innerHTML = '<div class="pgc-cross-head">⚖️ Cross-check — what the Checkers found</div>' +
            (agree.length ? '<div class="pgc-cross-sec"><strong class="pgc-agree">✓ Sources agree</strong><ul>' +
              agree.map(function (a) { return "<li>" + esc(FS.clip(a, 300)) + "</li>"; }).join("") + "</ul></div>" : "") +
            (conflict.length ? '<div class="pgc-cross-sec"><strong class="pgc-conflict">⚠ Sources conflict / gaps</strong><ul>' +
              conflict.map(function (c) { return "<li>" + esc(FS.clip(c, 300)) + "</li>"; }).join("") + "</ul></div>" : "") +
            (verdict ? '<p class="pgc-verdict">' + esc(verdict) + "</p>" : "") +
            (!agree.length && !conflict.length && !verdict ? '<p class="pgc-dim">Checkers returned no structured findings.</p>' : "");
          log("Cross-check done: " + agree.length + " agreement(s), " + conflict.length + " conflict(s) flagged.", "ok");
          sendTo(byRole("Checker"), crossEl);
        }
        return sleep(900);
      }).then(function () {
        if (!alive()) return null;
        /* Phase 3 — Builders stream the final answer. */
        log("Phase 3 · 6 Builders assembling the answer (streaming live)…");
        answerEl.hidden = false;
        answerLive.textContent = "● streaming";
        answerBody.innerHTML = '<span class="pgc-dim">Builders are writing…</span>';
        sendTo(byRole("Builder"), answerEl);
        sendTo(byRole("Scout"), answerEl);
        var digest = sources.slice(0, 10).map(function (s, i) {
          return "[" + (i + 1) + "] " + FS.clip(s.title || "", 110) + " — " + FS.clip(s.snippet || "", 240);
        }).join("\n");
        var full = "";
        return FS.aiStream({
          messages: [
            { role: "system", content: "You are Nexus AI® synthesising a swarm research run. Answer clearly with short headings or bullets. Cite sources as [1], [2] matching the supplied list. Acknowledge conflicts honestly. Never invent citations." },
            { role: "user", content: "Question: \"" + q + "\"\n\nSources the Scouts fetched:\n" + (digest || "(none — live search returned nothing; say so and answer from general knowledge)") +
              "\n\nCross-check findings:\n" + (crossText || "(none)") +
              "\n\nWrite the final answer: direct answer first, then evidence, then caveats/conflicts, then a bottom line." }
          ],
          task: "standard", liveSearch: true,
          onToken: function (chunk, soFar) { if (alive()) { full = soFar; renderAnswer(soFar); } },
          onSources: function (list) { if (alive()) addSources(list); }
        }).then(function (text) { return { text: text || full }; })
          .catch(function (e) { return { error: e, partial: full }; });
      }).then(function (out) {
        if (!alive() || !out) return null;
        answerLive.textContent = "";
        if (out.error && !out.partial) {
          log("Answer stream failed (" + (out.error.message || "unknown error") + "). Trying one non-streaming attempt…", "warn");
          return FS.aiJson({
            system: "You are Nexus AI®. Answer clearly and honestly, noting where evidence is thin.",
            user: "Question: \"" + q + "\"\nCross-check: " + (crossText || "(none)") + "\nGive a direct answer, evidence, caveats and a bottom line.",
            task: "standard", maxTokens: 1100, liveSearch: true
          }).then(function (res) {
            if (!alive()) return;
            renderAnswer((res && res.text) || "");
            if (res && res.sources) addSources(res.sources);
            log("Answer assembled via fallback. " + allSources.length + " source(s) listed below.", "ok");
          }).catch(function (e2) {
            if (!alive()) return;
            answerBody.innerHTML = '<span class="fs-error">The Builders couldn\'t finish the answer (' +
              esc(e2.message || "unknown error") + "). The fetched sources and cross-check above are the honest partial result — try again in a moment.</span>";
            log("Swarm could not complete the answer. Partial results kept.", "error");
          });
        }
        if (out.error && out.partial) {
          renderAnswer(out.partial + "\n\n[Stream interrupted — answer above is partial.]");
          log("Stream interrupted; partial answer kept.", "warn");
        } else {
          log("Done. Answer assembled from " + sources.length + " fetched source(s); " + allSources.length + " listed below.", "ok");
        }
        return null;
      }).catch(function (e) {
        if (!alive()) return;
        log("Swarm hit an unexpected error: " + ((e && e.message) || e) + ". Partial results above are kept.", "error");
        answerLive.textContent = "";
      }).then(function () {
        if (!alive()) return;
        setRunning(false);
        sendHome();
      });
    }
    runBtn.addEventListener("click", run);
    qEl.addEventListener("keydown", function (ev) { if (ev.key === "Enter") run(); });
    log("Swarm idle — 20 workers ready (8 Scouts, 6 Checkers, 6 Builders).");
  });
})();

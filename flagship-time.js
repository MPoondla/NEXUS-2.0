/* ⏳⚔️🌌 Nexus Flagship — Chrono-Search, Debate Colliders, Parallel Universe Forking.
   Dark only, one Nexus AI®, free only, no payments. Honest simulation labels throughout. */
(function () {
  "use strict";
  if (!window.FS) return;
  var FS = window.FS;
  var CY = new Date().getFullYear();

  /* ---------- shared helpers ---------- */
  function safeUrl(u) {
    try {
      var x = new URL(String(u || ""), location.origin);
      return (x.protocol === "http:" || x.protocol === "https:") ? x.href : "";
    } catch (e) { return ""; }
  }
  function hostOf(u, fallback) {
    try { return new URL(String(u || "")).hostname.replace(/^www\./, ""); }
    catch (e) { return fallback || ""; }
  }
  function sourcesHtml(sources) {
    if (!sources || !sources.length) return "";
    var links = [];
    sources.slice(0, 4).forEach(function (s) {
      var url = safeUrl(typeof s === "string" ? s : (s && (s.url || s.link)));
      if (!url) return;
      var label = (s && (s.title || s.domain)) || hostOf(url, url);
      links.push('<a href="' + FS.esc(url) + '" target="_blank" rel="noopener">' + FS.esc(FS.clip(label, 60)) + "</a>");
    });
    return links.length ? '<div class="ft-src">Sources: ' + links.join(" · ") + "</div>" : "";
  }
  function errText(e) { return FS.clip((e && e.message) || String(e || "unknown error"), 180); }
  /* Delegated opener: any [data-open] inside root opens in a new window. */
  function wireOpeners(root) {
    root.addEventListener("click", function (ev) {
      var t = ev.target.closest ? ev.target.closest("[data-open]") : null;
      if (!t || !root.contains(t)) return;
      var url = safeUrl(t.getAttribute("data-open"));
      if (url) FS.openNew(url);
    });
  }

  /* =====================================================================
     1. ⏳ Chrono-Search — #fs-chrono
     Past: real Wayback snapshots. Today: live search. Future: AI simulation.
     ===================================================================== */
  FS.mount("fs-chrono", function (el) {
    var mount = el.querySelector(".fs-mount");
    if (!mount) return;
    var MIN = 1998, MAX = 2050;
    var startYear = Math.min(MAX, Math.max(MIN, parseInt(FS.param("year"), 10) || CY));
    var eras = [
      { y: 1998, label: "1998" }, { y: 2005, label: "2005" }, { y: 2015, label: "2015" },
      { y: CY, label: "Today" }, { y: 2035, label: "2035" }, { y: 2050, label: "2050" }
    ];
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input ft-q" type="text" placeholder="Search any topic across time… e.g. smartphones, NASA, the web" aria-label="Chrono-Search query">' +
        '<button class="fs-btn ft-go" type="button">⏳ Time-travel search</button>' +
      "</div>" +
      '<div class="ft-dial">' +
        '<div class="ft-year" aria-live="polite"></div>' +
        '<div class="ft-dial-side"><div class="ft-mode"></div><div class="ft-mode-sub"></div></div>' +
      "</div>" +
      '<div class="ft-timeline"><div class="ft-track"></div>' +
        '<input class="fs-slider ft-slider" type="range" min="' + MIN + '" max="' + MAX + '" step="1" value="' + startYear + '" aria-label="Year, ' + MIN + " to " + MAX + '">' +
        '<div class="ft-eras">' + eras.map(function (e, i) {
          var pct = ((e.y - MIN) / (MAX - MIN)) * 100;
          var cls = "ft-era" + (i === 0 ? " ft-era-first" : i === eras.length - 1 ? " ft-era-last" : "");
          return '<button type="button" class="' + cls + '" data-year="' + e.y + '" style="left:' + pct.toFixed(1) + '%">' + FS.esc(e.label) + "</button>";
        }).join("") + "</div>" +
      "</div>" +
      '<div class="ft-status" role="status"></div>' +
      '<div class="ft-out"></div>';
    if (FS.reduced) mount.classList.add("ft-reduced");
    wireOpeners(mount);

    var qEl = mount.querySelector(".ft-q"), goBtn = mount.querySelector(".ft-go"),
        slider = mount.querySelector(".ft-slider"), yearEl = mount.querySelector(".ft-year"),
        modeEl = mount.querySelector(".ft-mode"), modeSub = mount.querySelector(".ft-mode-sub"),
        statusEl = mount.querySelector(".ft-status"), outEl = mount.querySelector(".ft-out");
    var runId = 0;

    function modeOf(y) { return y < CY ? "past" : y > CY ? "future" : "today"; }
    function paintYear() {
      var y = parseInt(slider.value, 10), m = modeOf(y);
      yearEl.textContent = y;
      yearEl.className = "ft-year ft-year-" + m;
      modeEl.textContent = m === "past" ? "🕰️ Past — real Wayback Machine snapshots"
        : m === "future" ? "🔮 Future — AI simulation, not real future"
        : "🟢 Today — live web search";
      modeSub.textContent = m === "past"
        ? "We find today's top sites for your topic, then pull their archived " + y + " snapshots from archive.org."
        : m === "future"
          ? "Nexus AI® imagines " + y + " for your topic. Entertaining speculation — nobody knows the future."
          : "Live results from the web right now, opening in a new window.";
      mount.querySelectorAll(".ft-era").forEach(function (b) {
        b.classList.toggle("ft-era-on", parseInt(b.getAttribute("data-year"), 10) === y);
      });
    }
    slider.addEventListener("input", paintYear);
    mount.querySelectorAll(".ft-era").forEach(function (b) {
      b.addEventListener("click", function () { slider.value = b.getAttribute("data-year"); paintYear(); });
    });
    paintYear();

    function setBusy(busy, msg) {
      goBtn.disabled = busy;
      statusEl.innerHTML = msg ? (busy ? '<span class="ft-spin">⏳</span> ' : "") + FS.esc(msg) : "";
    }
    function fmtTs(ts) {
      var s = String(ts || "");
      if (/^\d{8}/.test(s)) return s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6, 8);
      return s || "unknown date";
    }

    function aiPanel(title, promise, badgeCls, badgeText) {
      var box = document.createElement("div");
      box.className = "ft-panel";
      box.innerHTML = (badgeText ? '<span class="ft-badge ' + badgeCls + '">' + FS.esc(badgeText) + "</span>" : "") +
        "<h3>" + FS.esc(title) + '</h3><p class="ft-ai-body"><span class="ft-spin">✨</span> Nexus AI® is thinking…</p>';
      outEl.appendChild(box);
      return promise.then(function (d) {
        var body = box.querySelector(".ft-ai-body");
        body.textContent = (d && d.text) || "Nexus AI® returned an empty answer.";
        if (d && d.sources) box.insertAdjacentHTML("beforeend", sourcesHtml(d.sources));
        return d;
      }).catch(function (e) {
        box.querySelector(".ft-ai-body").innerHTML =
          '<span class="fs-error">Nexus AI® is unavailable right now (' + FS.esc(errText(e)) + "). The rest of Chrono-Search still works — try again in a bit.</span>";
        return null;
      });
    }

    function runPast(q, year, id) {
      setBusy(true, "Searching today's web for top sites, then checking the Wayback Machine for " + year + "…");
      var aiP = FS.aiJson({
        task: "standard", maxTokens: 700,
        system: "You are Nexus AI®, a careful historian. Describe how a topic looked in a given past year, based on your knowledge. Be concrete (products, prices, culture, tech of the era), honest about uncertainty, and never invent fake citations or URLs. About 180 words.",
        user: 'Topic: "' + q + '"\nYear: ' + year + "\nHow did this topic look in " + year + "? Note anything you are unsure about."
      });
      return FS.search(q).catch(function () { return []; }).then(function (results) {
        if (id !== runId) return;
        var seen = {}, top = [];
        (results || []).forEach(function (r) {
          var url = safeUrl(r && r.url);
          var domain = (r && r.domain) || hostOf(url);
          if (!url || !domain || seen[domain]) return;
          seen[domain] = 1;
          if (top.length < 3) top.push({ title: r.title || domain, url: url, domain: domain, snippet: r.snippet || "" });
        });
        var cardsHtml = top.length
          ? '<div class="fs-cards">' + top.map(function (r, i) {
              return '<div class="fs-card ft-snap" data-i="' + i + '"><strong>' + FS.esc(FS.clip(r.title, 90)) + "</strong>" +
                FS.esc(r.domain) + '<div class="ft-snap-meta"><span class="ft-spin">🕰️</span> Checking archive.org for a ' + year + " snapshot…</div></div>";
            }).join("") + "</div>"
          : '<p class="fs-note">No live sites found to look up in the archive — the AI era summary below still covers ' + year + ".</p>";
        outEl.innerHTML = '<span class="ft-badge ft-badge-past">🕰️ ' + year + ' — real archived snapshots from archive.org</span>' + cardsHtml;
        var aiDone = aiPanel("How “" + q + "” looked in " + year, aiP, "", "");
        var checks = top.map(function (r, i) {
          var target = "https://" + r.domain + "/";
          return FS.get("/api/flagship/wayback?url=" + encodeURIComponent(target) + "&year=" + year)
            .then(function (d) { return { r: r, i: i, d: d || {} }; })
            .catch(function (e) { return { r: r, i: i, d: null, err: e }; });
        });
        return Promise.all(checks).then(function (done) {
          if (id !== runId) return aiDone;
          done.forEach(function (c) {
            var card = outEl.querySelector('.ft-snap[data-i="' + c.i + '"]');
            if (!card) return;
            var snap = c.d && c.d.snapshot && safeUrl(c.d.snapshot.url) ? c.d.snapshot : null;
            var extra = ((c.d && c.d.snapshots) || []).filter(function (s) {
              return s && safeUrl(s.url) && (!snap || s.url !== snap.url);
            }).slice(0, 4);
            var meta;
            if (snap) {
              card.setAttribute("data-open", snap.url);
              meta = "📸 Snapshot from " + fmtTs(snap.timestamp) + " (closest to " + year + ")" +
                '<div class="ft-snap-open">Open the ' + year + "-era page in a new window ↗</div>";
            } else if (c.d) {
              var browse = "https://web.archive.org/web/" + year + "*/" + c.r.domain;
              meta = "No snapshot of " + c.r.domain + " found near " + year + " — the site may not have existed yet." +
                '<div class="ft-mini-snaps"><button type="button" class="fs-chip" data-open="' + FS.esc(browse) + '">Browse its archive ↗</button></div>';
            } else {
              meta = '<span class="fs-error">Archive lookup failed (' + FS.esc(errText(c.err)) + ").</span> " +
                '<button type="button" class="fs-chip" data-open="' + FS.esc("https://web.archive.org/web/" + year + "*/" + c.r.domain) + '">Check archive.org yourself ↗</button>';
            }
            if (extra.length) {
              meta += '<div class="ft-mini-snaps">' + extra.map(function (s) {
                return '<button type="button" class="fs-chip" data-open="' + FS.esc(s.url) + '">' + FS.esc(fmtTs(s.timestamp)) + " ↗</button>";
              }).join("") + "</div>";
            }
            card.querySelector(".ft-snap-meta").innerHTML = meta;
          });
          return aiDone;
        });
      }).then(function () { if (id === runId) setBusy(false, ""); });
    }

    function runToday(q, id) {
      setBusy(true, "Searching the live web…");
      return FS.search(q).then(function (results) {
        if (id !== runId) return;
        var list = (results || []).filter(function (r) { return safeUrl(r && r.url); }).slice(0, 9);
        outEl.innerHTML = '<span class="ft-badge ft-badge-live">🟢 Live today — real web results</span>' +
          (list.length
            ? '<div class="fs-cards">' + list.map(function (r) {
                return '<button type="button" class="fs-card" data-open="' + FS.esc(r.url) + '"><strong>' +
                  FS.esc(FS.clip(r.title || r.domain || r.url, 100)) + "</strong>" +
                  FS.esc(FS.clip(r.snippet || "", 180)) +
                  '<div class="fs-why">' + FS.esc(r.domain || hostOf(r.url)) + " · opens in a new window ↗</div></button>";
              }).join("") + "</div>"
            : '<p class="fs-note">No live results came back for that search. Try different words, or slide the timeline into the past.</p>') +
          '<div class="ft-chips"><button type="button" class="fs-btn ghost small ft-today-ai">✨ AI summary of today</button>' +
          '<button type="button" class="fs-btn ghost small" data-open="/?q=' + encodeURIComponent(q) + '">Full Nexus search ↗</button></div>' +
          '<div class="ft-today-ai-out"></div>';
        var aiBtn = outEl.querySelector(".ft-today-ai");
        aiBtn.addEventListener("click", function () {
          aiBtn.disabled = true;
          var holder = outEl.querySelector(".ft-today-ai-out");
          var keep = outEl;
          outEl = holder; /* aiPanel appends to outEl */
          aiPanel("“" + q + "” today, in short", FS.aiJson({
            task: "standard", maxTokens: 600, liveSearch: true,
            system: "You are Nexus AI®. Summarize the current state of a topic in about 150 words, concrete and hype-free. Say plainly if something is uncertain.",
            user: 'Topic: "' + q + '"\nWhat is the state of this today (' + CY + ")?"
          }), "", "").then(function () { aiBtn.disabled = false; });
          outEl = keep;
        });
      }).catch(function (e) {
        if (id !== runId) return;
        outEl.innerHTML = '<p class="fs-out fs-error">Live search failed (' + FS.esc(errText(e)) + "). Slide into the past for Wayback snapshots, or try again.</p>";
      }).then(function () { if (id === runId) setBusy(false, ""); });
    }

    function runFuture(q, year, id) {
      setBusy(true, "Nexus AI® is simulating " + year + "…");
      outEl.innerHTML = '<span class="ft-badge ft-badge-sim">🔮 AI simulation — not real future</span>';
      var p = FS.aiJson({
        task: "smart", maxTokens: 1100,
        system: "You are Nexus AI®, writing clearly-labeled speculative fiction about the future. Reply with ONLY JSON: {\"narrative\":\"...\",\"milestones\":[{\"year\":2030,\"text\":\"...\"}]}. Narrative about 200 words, vivid but plausible, grounded in today's trends. 4-6 milestones between now and the target year. No markdown fences.",
        user: 'Topic: "' + q + '"\nTarget year: ' + year + "\nImagine this topic in " + year + ", with predicted milestones on the way there."
      }).then(function (d) {
        if (id !== runId) return;
        var parsed = FS.parseJson(d && d.text, null);
        var narrative = parsed && parsed.narrative ? String(parsed.narrative) : String((d && d.text) || "");
        var miles = parsed && Array.isArray(parsed.milestones) ? parsed.milestones : [];
        var box = document.createElement("div");
        box.className = "ft-panel";
        box.innerHTML = "<h3>“" + FS.esc(q) + "” in " + year + " (imagined)</h3><p>" + FS.esc(narrative || "The simulation came back empty.") + "</p>" +
          (miles.length
            ? '<h3 style="margin-top:14px">Predicted milestones</h3><ul class="ft-milestones">' + miles.slice(0, 6).map(function (m) {
                if (typeof m === "string") return "<li>" + FS.esc(m) + "</li>";
                return "<li><b>" + FS.esc(m && m.year ? m.year : "—") + "</b> — " + FS.esc((m && (m.text || m.event)) || "") + "</li>";
              }).join("") + "</ul>"
            : "") +
          '<p class="fs-note">🔮 This is an AI simulation for fun and thinking — not a prediction anyone should bet on, and not real future data.</p>' +
          sourcesHtml(d && d.sources);
        outEl.appendChild(box);
      }).catch(function (e) {
        if (id !== runId) return;
        outEl.insertAdjacentHTML("beforeend",
          '<p class="fs-out fs-error">The future simulator is unavailable right now (' + FS.esc(errText(e)) + "). Past and Today modes still work.</p>");
      });
      return p.then(function () { if (id === runId) setBusy(false, ""); });
    }

    function run() {
      var q = qEl.value.trim();
      var year = parseInt(slider.value, 10);
      if (!q) { setBusy(false, "Type a topic first — anything works: phones, space, music, your town…"); qEl.focus(); return; }
      var id = ++runId;
      FS.feed("chrono", q + " @" + year);
      outEl.innerHTML = "";
      var m = modeOf(year);
      if (m === "past") runPast(q, year, id);
      else if (m === "future") runFuture(q, year, id);
      else runToday(q, id);
    }
    goBtn.addEventListener("click", run);
    qEl.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });

    var dq = FS.param("q"), df = FS.param("f");
    if (dq) {
      qEl.value = dq;
      if (!df || df === "chrono") run();
    }
  });

  /* =====================================================================
     2. ⚔️ Debate Colliders — #fs-debate
     Two AI avatars, 3 rounds, fact-check notes, user is the judge.
     ===================================================================== */
  FS.mount("fs-debate", function (el) {
    var mount = el.querySelector(".fs-mount");
    if (!mount) return;
    var EXAMPLES = [
      "Pineapple belongs on pizza",
      "Homework should be abolished",
      "AI will create more jobs than it destroys",
      "Cats are better pets than dogs",
      "Humans should colonize Mars before fixing Earth"
    ];
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input ft-topic" type="text" placeholder="Debate topic… e.g. School should start later" aria-label="Debate topic">' +
        '<button class="fs-btn ft-start" type="button">⚔️ Start debate</button>' +
      "</div>" +
      '<div class="ft-chips">' + EXAMPLES.map(function (t) {
        return '<button type="button" class="fs-chip ft-example">' + FS.esc(t) + "</button>";
      }).join("") + "</div>" +
      '<div class="ft-round">3 rounds · you are the judge · fact-check note after every turn</div>' +
      '<div class="ft-arena">' +
        sideHtml("for", "🟦", "FOR") +
        '<div class="ft-vs" aria-hidden="true">⚔️<span class="ft-vs-word">VS</span></div>' +
        sideHtml("against", "🟥", "AGAINST") +
      "</div>" +
      '<div class="ft-momentum" aria-label="Debate momentum"><span class="ft-mom-label">🟦 FOR</span>' +
        '<div class="ft-mom-track"><i class="ft-mom-fill" style="width:50%"></i></div>' +
        '<span class="ft-mom-label">AGAINST 🟥</span></div>' +
      '<div class="ft-judge" hidden>' +
        '<div class="ft-judge-head">🧑‍⚖️ Living Debate Arena — you are the judge. Interrupt or cross-examine anytime; both debaters must pivot and answer.</div>' +
        '<div class="fs-row">' +
          '<input class="fs-input ft-interrupt" type="text" placeholder="✋ Hold on, what about…? Ask anything — both sides must address it" aria-label="Judge interrupt or follow-up question">' +
          '<button type="button" class="fs-btn ft-interrupt-btn">✋ Interrupt</button>' +
        "</div>" +
        '<div class="fs-row ft-judge-btns">' +
          '<button type="button" class="fs-btn ghost small ft-followup">❓ Ask follow-up</button>' +
          '<button type="button" class="fs-btn ghost small ft-evidence">🧾 Demand evidence</button>' +
          '<button type="button" class="fs-btn ghost small ft-crown-now">👑 Crown winner</button>' +
          '<button type="button" class="fs-btn ghost small ft-rematch-now">↻ Rematch</button>' +
        "</div>" +
        '<div class="ft-pending" role="status"></div>' +
        '<div class="ft-evidence-tray" aria-label="Live evidence cards"></div>' +
      "</div>" +
      '<div class="ft-status" role="status"></div>' +
      '<div class="ft-controls"></div>';
    if (FS.reduced) mount.classList.add("ft-reduced");

    function sideHtml(side, avatar, name) {
      return '<div class="ft-side ft-side-' + side + '" data-side="' + side + '">' +
        '<div class="ft-avatar" aria-hidden="true">' + avatar + "</div>" +
        '<div class="ft-side-name">' + name + "</div>" +
        '<div class="fs-bar"><i class="ft-fill-' + side + '" style="width:50%"></i></div>' +
        '<div class="ft-score-num">Score 0</div>' +
        '<div class="ft-turns"></div>' +
      "</div>";
    }

    var topicEl = mount.querySelector(".ft-topic"), startBtn = mount.querySelector(".ft-start"),
        arena = mount.querySelector(".ft-arena"), roundEl = mount.querySelector(".ft-round"),
        statusEl = mount.querySelector(".ft-status"), controls = mount.querySelector(".ft-controls"),
        judgeEl = mount.querySelector(".ft-judge"), interruptEl = mount.querySelector(".ft-interrupt"),
        pendingEl = mount.querySelector(".ft-pending"), trayEl = mount.querySelector(".ft-evidence-tray"),
        momFill = mount.querySelector(".ft-mom-fill");
    var panels = {
      for: mount.querySelector('[data-side="for"]'),
      against: mount.querySelector('[data-side="against"]')
    };
    var state = null; /* {topic, round, scores:{for,against}, last:{for,against}, running} */

    function paintScores() {
      var s = state ? state.scores : { for: 0, against: 0 };
      var total = s.for + s.against;
      ["for", "against"].forEach(function (side) {
        var pct = total ? Math.round((s[side] / total) * 100) : 50;
        panels[side].querySelector(".fs-bar > i").style.width = pct + "%";
        panels[side].querySelector(".ft-score-num").textContent = "Score " + s[side] + (total ? " · " + pct + "%" : "");
      });
    }
    function paintMomentum() {
      var m = state && typeof state.momentum === "number" ? state.momentum : 50;
      momFill.style.width = m + "%";
      momFill.title = "Momentum: FOR " + Math.round(m) + "% · AGAINST " + Math.round(100 - m) + "%";
    }
    function shiftMomentum(side, amt) {
      if (!state) return;
      state.momentum = Math.max(4, Math.min(96, (state.momentum || 50) + (side === "for" ? amt : -amt)));
      paintMomentum();
    }
    function paintJudge() {
      var live = !!state && state.phase !== "idle";
      judgeEl.hidden = !live;
      if (!live) return;
      var busy = !!state.running;
      judgeEl.querySelector(".ft-crown-now").disabled = busy;
      judgeEl.querySelector(".ft-rematch-now").disabled = busy;
      /* Interrupt / follow-up / evidence stay enabled mid-round: they queue. */
    }
    function setStatus(msg, isErr) {
      statusEl.innerHTML = msg ? '<span class="' + (isErr ? "fs-error" : "") + '">' + FS.esc(msg) + "</span>" : "";
    }
    function setRunning(on) {
      if (state) state.running = on;
      startBtn.disabled = on;
      mount.querySelectorAll(".ft-example").forEach(function (b) { b.disabled = on; });
      arena.classList.toggle("ft-clash", on && !FS.reduced);
      paintJudge();
      if (!on) ["for", "against"].forEach(function (s) { panels[s].classList.remove("ft-speaking"); });
    }

    function addEvidenceCards(items, heading) {
      if (!state) return 0;
      state.evidenceSeen = state.evidenceSeen || {};
      var fresh = (items || []).filter(function (r) {
        var url = safeUrl(r && (r.url || r.link));
        if (!url || state.evidenceSeen[url]) return false;
        state.evidenceSeen[url] = 1;
        return true;
      }).slice(0, 3);
      if (!fresh.length) return 0;
      var box = document.createElement("div");
      box.className = "ft-evidence-box";
      box.innerHTML = '<div class="ft-evidence-head">🧾 ' + FS.esc(heading) + ' <span>live sources — opens in a new window ↗</span></div>' +
        fresh.map(function (r) {
          var url = safeUrl(r.url || r.link);
          return '<a class="ft-evidence-card" href="' + FS.esc(url) + '" target="_blank" rel="noopener"><strong>' +
            FS.esc(FS.clip(r.title || r.domain || hostOf(url), 110)) + "</strong>" +
            (r.snippet ? "<span>" + FS.esc(FS.clip(r.snippet, 170)) + "</span>" : "") +
            "<em>" + FS.esc(r.domain || hostOf(url)) + "</em></a>";
        }).join("");
      trayEl.insertBefore(box, trayEl.firstChild);
      while (trayEl.children.length > 4) trayEl.removeChild(trayEl.lastChild);
      return fresh.length;
    }
    function pullEvidence(query, heading) {
      /* Real search only — if nothing comes back, no card is invented. */
      return FS.search(FS.clip(query, 280)).then(function (results) {
        var n = addEvidenceCards(results || [], heading);
        if (!n && state) {
          var note = document.createElement("div");
          note.className = "ft-evidence-box ft-evidence-none";
          note.textContent = "🧾 " + heading + ": live search returned no new sources — nothing invented, judge that claim with care.";
          trayEl.insertBefore(note, trayEl.firstChild);
          while (trayEl.children.length > 4) trayEl.removeChild(trayEl.lastChild);
        }
        return n;
      }).catch(function () { return 0; });
    }

    function factCheck(bubble, sideName, text, side) {
      var factEl = bubble.querySelector(".ft-fact");
      return FS.aiJson({
        task: "standard", maxTokens: 260, liveSearch: true,
        system: "You are a neutral fact-checker. Given one debate turn, pick its main checkable factual claim and give a one-sentence verdict starting with exactly one of: Supported / Mixed / Unverified / Opinion. Be honest about uncertainty; never invent sources.",
        user: "Debate topic: \"" + state.topic + "\"\n" + sideName + " said:\n" + FS.clip(text, 1500) + "\nFact-check the main claim in one sentence."
      }).then(function (d) {
        var verdict = FS.clip((d && d.text) || "no verdict returned", 420);
        factEl.innerHTML = "🔎 Fact-check: " + FS.esc(verdict) + sourcesHtml(d && d.sources);
        if (side) {
          if (/^supported/i.test(verdict)) shiftMomentum(side, 4);
          else if (/^mixed/i.test(verdict)) shiftMomentum(side, 1);
          else if (/^unverified/i.test(verdict)) shiftMomentum(side, -4);
        }
        if (d && d.sources && d.sources.length) addEvidenceCards(d.sources, "Fact-check sources · " + sideName);
      }).catch(function () {
        factEl.textContent = "🔎 Fact-check unavailable right now — judge that claim with care.";
      });
    }

    function takeTurn(side, factPromises, opts) {
      opts = opts || {};
      var name = side === "for" ? "FOR" : "AGAINST";
      var other = side === "for" ? "against" : "for";
      var turnsEl = panels[side].querySelector(".ft-turns");
      var bubble = document.createElement("div");
      bubble.className = "ft-turn";
      bubble.setAttribute("data-round", state.round);
      bubble.innerHTML = '<div class="ft-turn-head">' + FS.esc(opts.label || ("Round " + state.round)) + " · " + name + '</div>' +
        '<div class="ft-turn-text"><span class="ft-spin">💬</span></div>' +
        '<div class="ft-fact">🔎 Fact-check pending…</div>';
      turnsEl.appendChild(bubble);
      bubble.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "nearest" });
      panels[side].classList.add("ft-speaking");
      panels[other].classList.remove("ft-speaking");
      setStatus(name + " is arguing…");
      var textEl = bubble.querySelector(".ft-turn-text");
      var prev = state.last[other];
      return FS.aiStream({
        task: "standard",
        messages: [
          { role: "system", content: "You are the " + name + " debater in a friendly Nexus debate arena. Argue the " + name + " side of the topic persuasively and respectfully, even if you personally disagree — that is the game. Maximum about 120 words. " +
            (prev ? "Directly rebut the opponent's previous point before adding your own. " : "Open with your strongest point. ") +
            (opts.judgeText ? "IMPORTANT: the judge has interrupted with a cross-examination question. You MUST pivot and address it directly FIRST, from your " + name + " side, before anything else — do not ignore it or merely repeat earlier points. " : "") +
            (opts.demandEvidence ? "The judge demands evidence: give your most concrete supporting evidence, say what kind of source it comes from, and be honest about uncertainty. Never invent statistics, studies or sources. " : "") +
            "No insults, no fake statistics presented as certain, no markdown headings. Speak as the debater, first person." },
          { role: "user", content: "Topic: \"" + state.topic + "\"\nRound " + state.round + " of 3. You argue " + name + "." +
            (opts.judgeText ? "\n\n✋ THE JUDGE INTERRUPTS: \"" + FS.clip(opts.judgeText, 500) + "\"\nPivot now: answer the judge directly from your side first." : "") +
            (prev ? "\nOpponent just said:\n" + FS.clip(prev, 900) : "") }
        ],
        onToken: function (chunk, full) { textEl.textContent = full; }
      }).then(function (full) {
        panels[side].classList.remove("ft-speaking");
        var text = String(full || "").trim();
        if (!text) throw new Error("empty reply from Nexus AI®");
        textEl.textContent = text;
        state.last[side] = text;
        factPromises.push(factCheck(bubble, name, text, side));
      });
    }

    /* One cross-examination exchange: BOTH debaters pivot to the judge. */
    function runCrossExam(req) {
      state.exchanges = (state.exchanges || 0) + 1;
      var label = req.kind === "evidence" ? "🧾 Evidence demand"
        : req.kind === "followup" ? "❓ Judge follow-up" : "✋ Judge interrupt";
      pendingEl.textContent = "";
      roundEl.textContent = label + " — “" + FS.clip(req.text, 110) + "”";
      controls.innerHTML = "";
      setRunning(true);
      var factPromises = [];
      var opts = { label: label, judgeText: req.text, demandEvidence: req.kind === "evidence" };
      var evidenceP = req.evidencePulled ? Promise.resolve(0) : pullEvidence(state.topic + " " + req.text, "Evidence · " + label);
      return takeTurn("for", factPromises, opts)
        .then(function () { return takeTurn("against", factPromises, opts); })
        .then(function () { return Promise.all(factPromises.concat([evidenceP])); })
        .then(function () {
          setRunning(false);
          if (state.pending) { /* judge interrupted again mid-exchange */
            var next = state.pending; state.pending = null;
            return runCrossExam(next);
          }
        })
        .catch(function (e) {
          setRunning(false);
          setStatus("The cross-examination hit a snag: Nexus AI® is unavailable right now (" + errText(e) + "). Scores and transcript are safe.", true);
          throw e;
        });
    }
    function submitJudge(kind, text) {
      text = String(text || "").trim();
      if (!state || state.phase === "idle") { setStatus("Start a debate first — then you can interrupt it.", true); topicEl.focus(); return; }
      if (!text) { interruptEl.focus(); return; }
      if (state.running) {
        state.pending = { kind: kind, text: text, evidencePulled: true };
        pendingEl.textContent = "✋ Queued — both debaters will pivot and address this in the next exchange: “" + FS.clip(text, 140) + "”";
        pullEvidence(state.topic + " " + text, "Evidence for your " + (kind === "evidence" ? "evidence demand" : "question"));
        return;
      }
      var phaseBefore = state.phase;
      runCrossExam({ kind: kind, text: text }).then(function () {
        setStatus("");
        if (phaseBefore === "done") crown();
        else showVote();
      }).catch(function () {
        if (phaseBefore === "done") crown(); else showVote();
      });
    }
    function judgeTextOr(fallback) {
      var t = interruptEl.value.trim();
      interruptEl.value = "";
      return t || fallback || "";
    }

    function showVote() {
      controls.innerHTML =
        '<div class="ft-vote"><p>🧑‍⚖️ Judge round ' + state.round + " — who argued stronger?</p>" +
        '<div class="fs-row">' +
          '<button type="button" class="fs-btn ft-vote-for">🟦 FOR stronger</button>' +
          '<button type="button" class="fs-btn ft-vote-against">🟥 AGAINST stronger</button>' +
          '<button type="button" class="fs-btn ghost small ft-vote-skip">Too close — no points</button>' +
        "</div></div>";
      state.phase = "vote";
      paintJudge();
      function vote(side) {
        if (side) { state.scores[side] += 12; shiftMomentum(side, 10); }
        paintScores();
        if (state.round < 3) {
          controls.innerHTML = '<div class="ft-vote"><p>' +
            (side ? (side === "for" ? "🟦 FOR" : "🟥 AGAINST") + " takes round " + state.round + " (+12)." : "Round " + state.round + " is a draw.") +
            '</p><div class="fs-row"><button type="button" class="fs-btn ft-next">Round ' + (state.round + 1) + " ▶</button></div></div>";
          controls.querySelector(".ft-next").addEventListener("click", function () {
            state.round += 1;
            runRound();
          });
        } else {
          controls.innerHTML = '<div class="ft-vote"><p>All 3 rounds done. Final score — 🟦 FOR ' + state.scores.for +
            " · 🟥 AGAINST " + state.scores.against + '.</p><div class="fs-row">' +
            '<button type="button" class="fs-btn ft-crown">👑 Crown the winner</button></div></div>';
          controls.querySelector(".ft-crown").addEventListener("click", crown);
        }
      }
      controls.querySelector(".ft-vote-for").addEventListener("click", function () { vote("for"); });
      controls.querySelector(".ft-vote-against").addEventListener("click", function () { vote("against"); });
      controls.querySelector(".ft-vote-skip").addEventListener("click", function () { vote(null); });
    }

    function crown(override) {
      var s = state.scores;
      state.phase = "done";
      var winner = (override === "for" || override === "against") ? override
        : s.for === s.against ? null : (s.for > s.against ? "for" : "against");
      roundEl.textContent = "🏁 Debate finished — “" + state.topic + "”";
      controls.innerHTML =
        '<div class="ft-verdict"><div class="ft-crown">' + (winner ? "👑" : "🤝") + "</div>" +
        "<h3>" + (winner ? (winner === "for" ? "🟦 FOR wins!" : "🟥 AGAINST wins!") : "It's a draw!") + "</h3>" +
        "<p>Your verdict: 🟦 FOR " + s.for + " · 🟥 AGAINST " + s.against +
        ". Both sides were Nexus AI® playing a role — the crown is for the stronger argument, not necessarily the truth.</p>" +
        '<div class="fs-row"><button type="button" class="fs-btn ft-rematch">↻ Rematch</button>' +
        '<button type="button" class="fs-btn ghost ft-newtopic">New topic</button></div></div>';
      paintJudge();
      controls.querySelector(".ft-rematch").addEventListener("click", function () { start(state.topic); });
      controls.querySelector(".ft-newtopic").addEventListener("click", function () {
        state = null;
        trayEl.innerHTML = ""; pendingEl.textContent = ""; paintJudge(); paintMomentum();
        ["for", "against"].forEach(function (sd) { panels[sd].querySelector(".ft-turns").innerHTML = ""; });
        controls.innerHTML = "";
        roundEl.textContent = "3 rounds · you are the judge · fact-check note after every turn";
        setStatus("");
        paintScores();
        topicEl.value = "";
        topicEl.focus();
      });
    }

    function runRound() {
      state.phase = "running";
      roundEl.textContent = "⚔️ Round " + state.round + " of 3 — “" + state.topic + "”";
      controls.innerHTML = "";
      setRunning(true);
      var factPromises = [];
      takeTurn("for", factPromises)
        .then(function () { return takeTurn("against", factPromises); })
        .then(function () {
          setStatus("Both sides have spoken — waiting for fact-checks…");
          return Promise.all(factPromises);
        })
        .then(function () {
          setRunning(false);
          if (state.pending) { /* judge interrupted mid-round: pivot before voting */
            var req = state.pending; state.pending = null;
            return runCrossExam(req).then(function () { setStatus(""); showVote(); },
              function () { showVote(); });
          }
          setStatus("");
          showVote();
        })
        .catch(function (e) {
          setRunning(false);
          setStatus("The debate hit a snag: Nexus AI® is unavailable right now (" + errText(e) + "). Your scores and transcript are safe — retry the round.", true);
          controls.innerHTML = '<div class="ft-vote"><p>Round ' + state.round + ' did not finish.</p><div class="fs-row">' +
            '<button type="button" class="fs-btn ft-retry">↻ Retry round ' + state.round + "</button>" +
            '<button type="button" class="fs-btn ghost ft-abandon">Abandon debate</button></div></div>';
          controls.querySelector(".ft-retry").addEventListener("click", function () {
            mount.querySelectorAll('.ft-turn[data-round="' + state.round + '"]').forEach(function (b) { b.remove(); });
            runRound();
          });
          controls.querySelector(".ft-abandon").addEventListener("click", function () {
            controls.innerHTML = "";
            state.phase = "idle"; state.pending = null; pendingEl.textContent = ""; paintJudge();
            setStatus("Debate abandoned. Pick a topic whenever you're ready.");
          });
        });
    }

    function start(topic) {
      topic = String(topic || "").trim();
      if (!topic) { setStatus("Type a debate topic first — or tap an example.", true); topicEl.focus(); return; }
      if (state && state.running) return;
      state = { topic: topic, round: 1, scores: { for: 0, against: 0 }, last: { for: "", against: "" },
        running: false, momentum: 50, pending: null, phase: "running", exchanges: 0, evidenceSeen: {} };
      trayEl.innerHTML = ""; pendingEl.textContent = ""; interruptEl.value = ""; paintMomentum(); paintJudge();
      ["for", "against"].forEach(function (sd) { panels[sd].querySelector(".ft-turns").innerHTML = ""; });
      controls.innerHTML = "";
      paintScores();
      FS.feed("debate", topic);
      runRound();
    }
    startBtn.addEventListener("click", function () { start(topicEl.value); });
    judgeEl.querySelector(".ft-interrupt-btn").addEventListener("click", function () {
      var t = judgeTextOr("");
      if (!t) { setStatus("Type your interrupt first — e.g. “Hold on, what about the cost?”", true); interruptEl.focus(); return; }
      submitJudge("interrupt", t);
    });
    interruptEl.addEventListener("keydown", function (e) {
      if (e.key === "Enter") judgeEl.querySelector(".ft-interrupt-btn").click();
    });
    judgeEl.querySelector(".ft-followup").addEventListener("click", function () {
      var t = judgeTextOr("");
      if (!t) {
        interruptEl.placeholder = "❓ Type your follow-up question, then tap Ask follow-up (or Enter)";
        setStatus("Type your follow-up question above — both debaters must answer it.");
        interruptEl.focus(); return;
      }
      submitJudge("followup", t);
    });
    judgeEl.querySelector(".ft-evidence").addEventListener("click", function () {
      var t = judgeTextOr("Show concrete evidence for your strongest claim — real sources, honest uncertainty.");
      submitJudge("evidence", t);
    });
    judgeEl.querySelector(".ft-crown-now").addEventListener("click", function () {
      if (!state || state.running) return;
      if (state.scores.for === state.scores.against && (state.last.for || state.last.against)) {
        controls.innerHTML = '<div class="ft-vote"><p>🧑‍⚖️ Scores are tied — judge, your call:</p><div class="fs-row">' +
          '<button type="button" class="fs-btn ft-pick-for">👑 Crown 🟦 FOR</button>' +
          '<button type="button" class="fs-btn ft-pick-against">👑 Crown 🟥 AGAINST</button></div></div>';
        controls.querySelector(".ft-pick-for").addEventListener("click", function () { crown("for"); });
        controls.querySelector(".ft-pick-against").addEventListener("click", function () { crown("against"); });
        controls.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "nearest" });
      } else crown();
    });
    judgeEl.querySelector(".ft-rematch-now").addEventListener("click", function () {
      if (state && !state.running) start(state.topic);
    });
    topicEl.addEventListener("keydown", function (e) { if (e.key === "Enter") start(topicEl.value); });
    mount.querySelectorAll(".ft-example").forEach(function (b) {
      b.addEventListener("click", function () { topicEl.value = b.textContent; start(b.textContent); });
    });
    paintScores();
    paintMomentum();
  });

  /* =====================================================================
     3. 🌌 Parallel Universe Forking — #fs-fork
     One decision, three AI-simulated timelines, scrub each universe.
     ===================================================================== */
  FS.mount("fs-fork", function (el) {
    var mount = el.querySelector(".fs-mount");
    if (!mount) return;
    var YEARS = [CY + 1, CY + 3, CY + 5, CY + 10, CY + 20];
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input ft-q" type="text" placeholder="A decision or what-if… e.g. Should I learn piano, coding, or both?" aria-label="Decision or question">' +
        '<button class="fs-btn ft-go" type="button">🌌 Fork universes</button>' +
      "</div>" +
      '<div class="ft-choices">' +
        '<input class="fs-input ft-choice" type="text" placeholder="Choice A (optional)" aria-label="Choice A, optional">' +
        '<input class="fs-input ft-choice" type="text" placeholder="Choice B (optional)" aria-label="Choice B, optional">' +
        '<input class="fs-input ft-choice" type="text" placeholder="Choice C (optional)" aria-label="Choice C, optional">' +
      "</div>" +
      '<p class="ft-hint">Leave choices blank and Nexus AI® proposes A / B / C for you. Every timeline is a 🌌 AI simulation — a thinking toy, not a forecast.</p>' +
      '<div class="ft-status" role="status"></div>' +
      '<div class="ft-out"></div>';
    if (FS.reduced) mount.classList.add("ft-reduced");

    var qEl = mount.querySelector(".ft-q"), goBtn = mount.querySelector(".ft-go"),
        choiceEls = mount.querySelectorAll(".ft-choice"),
        statusEl = mount.querySelector(".ft-status"), outEl = mount.querySelector(".ft-out");
    var runId = 0;

    function moodClass(mood, score) {
      if (typeof score === "number" && isFinite(score)) {
        return score >= 2 ? "ft-mood-good" : score >= 0.5 ? "ft-mood-ok" : score > -1.5 ? "ft-mood-mixed" : "ft-mood-bad";
      }
      var m = String(mood || "").toLowerCase();
      if (/(great|joy|thriving|hopeful|excited|proud|happy|bright|winning)/.test(m)) return "ft-mood-good";
      if (/(calm|stable|steady|content|okay|fine|peaceful|growing)/.test(m)) return "ft-mood-ok";
      if (/(hard|struggl|tough|regret|sad|rough|strained|burn)/.test(m)) return "ft-mood-bad";
      return "ft-mood-mixed";
    }
    function moodEmoji(cls) {
      return cls === "ft-mood-good" ? "🌟" : cls === "ft-mood-ok" ? "🙂" : cls === "ft-mood-bad" ? "🌧️" : "😐";
    }

    function normalize(parsed, userChoices) {
      if (!parsed || !Array.isArray(parsed.choices) || parsed.choices.length < 3) return null;
      var labels = ["A", "B", "C"], out = [];
      for (var i = 0; i < 3; i++) {
        var c = parsed.choices[i] || {};
        var years = Array.isArray(c.years) ? c.years.filter(function (y) { return y && (y.event || y.text); }) : [];
        if (years.length < 3) return null;
        years = years.slice(0, 5).map(function (y, j) {
          return {
            year: parseInt(y.year, 10) || YEARS[j] || CY + j + 1,
            event: FS.clip(String(y.event || y.text || ""), 420),
            mood: FS.clip(String(y.mood || "mixed"), 40),
            moodScore: typeof y.moodScore === "number" ? y.moodScore : null
          };
        }).sort(function (a, b) { return a.year - b.year; });
        out.push({
          label: labels[i],
          title: FS.clip(String(c.title || userChoices[i] || ("Choice " + labels[i])), 120),
          years: years
        });
      }
      return out;
    }

    function fallback(question, userChoices) {
      var titles = [
        userChoices[0] || "Take the bold path",
        userChoices[1] || "Take the steady path",
        userChoices[2] || "Take the unexpected path"
      ];
      var arcs = [
        { mood: ["excited", "hopeful", "proud", "content", "thriving"], score: [2, 3, 4, 3, 5],
          beats: ["you commit fully and the first small win lands", "the habit compounds and doors you didn't expect start opening", "you hit a hard patch, adapt, and come out sharper", "this path is now part of who you are, with real results to show", "looking back, the bold fork shaped your story more than any other"] },
        { mood: ["calm", "steady", "content", "stable", "peaceful"], score: [1, 1, 2, 2, 3],
          beats: ["you start small and steady, no drama, real progress", "consistency quietly beats intensity and life stays balanced", "you wonder about the other paths, but your foundations are solid", "steady gains have stacked into something substantial", "a calm, well-built life — fewer fireworks, fewer regrets"] },
        { mood: ["uncertain", "mixed", "curious", "hopeful", "bright"], score: [0, -1, 1, 3, 4],
          beats: ["you zig where everyone expected a zag and it feels strange at first", "a setback makes you question the fork, but you learn fast", "an unexpected connection changes the whole trajectory", "the weird path starts paying off in ways nobody predicted", "your story is the one people ask about at dinner"] }
      ];
      return titles.map(function (title, i) {
        return {
          label: ["A", "B", "C"][i],
          title: title,
          years: YEARS.map(function (y, j) {
            return {
              year: y,
              event: "In " + y + ", on the “" + title + "” path for “" + FS.clip(question, 90) + "”, " + arcs[i].beats[j] + ".",
              mood: arcs[i].mood[j],
              moodScore: arcs[i].score[j]
            };
          })
        };
      });
    }

    function forkSvg(choices) {
      var colors = ["#78b2ff", "#c084fc", "#34d399"], xs = [150, 450, 750];
      var paths = "", nodes = "";
      choices.forEach(function (c, i) {
        paths += '<path d="M450,42 C450,105 ' + xs[i] + ',95 ' + xs[i] + ',148" fill="none" stroke="' + colors[i] + '" stroke-width="3" stroke-linecap="round" opacity="0.85"/>';
        nodes += '<circle cx="' + xs[i] + '" cy="162" r="17" fill="#101114" stroke="' + colors[i] + '" stroke-width="3"/>' +
          '<text x="' + xs[i] + '" y="168" text-anchor="middle" font-size="15" font-weight="bold" fill="' + colors[i] + '">' + FS.esc(c.label) + "</text>" +
          '<text x="' + xs[i] + '" y="198" text-anchor="middle" font-size="13" fill="#9aa0a6">' + FS.esc(FS.clip(c.title, 30)) + "</text>";
      });
      return '<svg class="ft-fork-svg" viewBox="0 0 900 210" role="img" aria-label="One decision forking into three universes">' +
        paths +
        '<circle cx="450" cy="30" r="15" fill="#101114" stroke="#fbbf24" stroke-width="3"/>' +
        '<text x="450" y="36" text-anchor="middle" font-size="14">⭐</text>' +
        '<text x="450" y="66" text-anchor="middle" font-size="12" fill="#9aa0a6">you, now (' + CY + ")</text>" +
        nodes + "</svg>";
    }

    function render(choices, note) {
      var maxIdx = Math.min.apply(null, choices.map(function (c) { return c.years.length; })) - 1;
      outEl.innerHTML =
        '<span class="ft-badge ft-badge-sim">🌌 AI simulation — imagined timelines, not predictions</span>' +
        (note ? '<p class="fs-note" style="margin-top:0">' + FS.esc(note) + "</p>" : "") +
        forkSvg(choices) +
        '<div class="ft-master"><label for="ft-master-slider">Scrub all universes together</label>' +
          '<input id="ft-master-slider" class="fs-slider ft-master-slider" type="range" min="0" max="' + maxIdx + '" step="1" value="0">' +
          '<span class="ft-master-year"></span></div>' +
        '<div class="ft-universes">' + choices.map(function (c, i) {
          return '<div class="ft-universe ft-u' + i + '" data-u="' + i + '">' +
            '<span class="ft-u-label">Universe ' + FS.esc(c.label) + "</span>" +
            '<div class="ft-u-title">' + FS.esc(c.title) + "</div>" +
            '<div class="ft-u-year"></div>' +
            '<p class="ft-u-event"></p>' +
            '<span class="ft-mood"></span>' +
            '<input class="fs-slider ft-u-slider" type="range" min="0" max="' + (c.years.length - 1) + '" step="1" value="0" aria-label="Scrub Universe ' + FS.esc(c.label) + ' timeline" style="margin-top:14px">' +
            '<div class="ft-u-dots">' + c.years.map(function (y, j) {
              return '<button type="button" class="ft-dot" data-j="' + j + '">' + FS.esc(y.year) + "</button>";
            }).join("") + "</div></div>";
        }).join("") + "</div>";

      var cols = outEl.querySelectorAll(".ft-universe");
      function show(u, idx) {
        var c = choices[u];
        idx = Math.max(0, Math.min(c.years.length - 1, idx));
        var y = c.years[idx], col = cols[u];
        col.querySelector(".ft-u-year").textContent = y.year;
        col.querySelector(".ft-u-event").textContent = y.event;
        var moodEl = col.querySelector(".ft-mood");
        var cls = moodClass(y.mood, y.moodScore);
        moodEl.className = "ft-mood " + cls;
        moodEl.textContent = moodEmoji(cls) + " Mood: " + y.mood;
        col.querySelector(".ft-u-slider").value = idx;
        col.querySelectorAll(".ft-dot").forEach(function (d, j) { d.classList.toggle("ft-dot-on", j === idx); });
        return y.year;
      }
      cols.forEach(function (col, u) {
        col.querySelector(".ft-u-slider").addEventListener("input", function (e) { show(u, parseInt(e.target.value, 10)); });
        col.querySelectorAll(".ft-dot").forEach(function (d) {
          d.addEventListener("click", function () { show(u, parseInt(d.getAttribute("data-j"), 10)); });
        });
        show(u, 0);
      });
      var master = outEl.querySelector(".ft-master-slider"), masterYear = outEl.querySelector(".ft-master-year");
      masterYear.textContent = choices[0].years[0].year;
      master.addEventListener("input", function () {
        var idx = parseInt(master.value, 10), yr = "";
        choices.forEach(function (c, u) { yr = show(u, idx); });
        masterYear.textContent = yr;
      });
    }

    function run() {
      var q = qEl.value.trim();
      if (!q) { statusEl.innerHTML = '<span class="fs-error">Ask a decision or what-if first — big or small, both fork nicely.</span>'; qEl.focus(); return; }
      var userChoices = Array.prototype.map.call(choiceEls, function (c) { return c.value.trim(); });
      var id = ++runId;
      FS.feed("fork", q);
      goBtn.disabled = true;
      statusEl.innerHTML = '<span class="ft-spin">🌌</span> Nexus AI® is forking three universes…';
      var choiceLine = userChoices.some(Boolean)
        ? "Use exactly these choices: A = \"" + (userChoices[0] || "you propose") + "\", B = \"" + (userChoices[1] || "you propose") + "\", C = \"" + (userChoices[2] || "you propose") + "\"."
        : "Propose three distinct, interesting choices A, B and C yourself.";
      FS.aiJson({
        task: "smart", maxTokens: 1500,
        system: "You are Nexus AI®, simulating parallel universes for one decision. Reply with ONLY JSON, no markdown fences: {\"choices\":[{\"label\":\"A\",\"title\":\"...\",\"years\":[{\"year\":" + YEARS[0] + ",\"event\":\"...\",\"mood\":\"hopeful\",\"moodScore\":3}]}]}. Exactly 3 choices, each with exactly 5 year points using years " + YEARS.join(", ") + ". Each event is 1-2 vivid, plausible sentences about ripple effects of that choice. mood is one or two words; moodScore is -5 (rough) to 5 (thriving). Make the three universes genuinely different in flavor and outcome.",
        user: "Decision / question: \"" + q + "\"\n" + choiceLine
      }).then(function (d) {
        if (id !== runId) return;
        var choices = normalize(FS.parseJson(d && d.text, null), userChoices);
        if (choices) {
          statusEl.textContent = "";
          render(choices, "");
        } else {
          statusEl.textContent = "";
          render(fallback(q, userChoices),
            "Nexus AI®'s reply couldn't be parsed into timelines, so this is a clearly-labeled fallback template simulation instead. Try forking again for a fully AI-written version.");
        }
      }).catch(function (e) {
        if (id !== runId) return;
        statusEl.textContent = "";
        render(fallback(q, userChoices),
          "Nexus AI® is unavailable right now (" + errText(e) + "), so this is a clearly-labeled fallback template simulation. Try again later for AI-written universes.");
      }).then(function () { if (id === runId) goBtn.disabled = false; });
    }
    goBtn.addEventListener("click", run);
    qEl.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });

    var dq = FS.param("q");
    if (dq) qEl.value = dq; /* prefill only — user presses Fork (saves AI quota) */
  });
})();

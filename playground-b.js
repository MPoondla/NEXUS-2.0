/* Nexus Playground B — Echo / Sonic / Ink / Portal. Dark, one Nexus AI®, free. */
(function () {
  "use strict";
  if (!window.FS) return;
  var esc = FS.esc;
  function $(root, sel) { return root.querySelector(sel); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || "")) ? String(u) : ""; }
  function errText(e) { return (e && e.message) ? e.message : "Something went wrong. Please try again."; }
  function status(el, msg, isErr, busy) {
    if (!el) return;
    el.className = "pgb-status" + (isErr ? " pgb-err" : "");
    el.innerHTML = (busy ? '<span class="pgb-spin" aria-hidden="true"></span>' : "") + esc(msg || "");
  }
  function resultHtml(r, extra) {
    var url = safeUrl(r && r.url);
    var title = esc((r && r.title) || "Untitled result");
    return '<div class="pgb-result' + (extra && extra.cls ? " " + extra.cls : "") + '"' +
      (extra && extra.attrs ? " " + extra.attrs : "") + ">" +
      (extra && extra.img && safeUrl(extra.img) ? '<img src="' + esc(safeUrl(extra.img)) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : "") +
      "<strong>" + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + title + "</a>" : title) + "</strong>" +
      '<span class="pgb-dom">' + esc((r && (r.domain || r.url)) || "") + "</span>" +
      ((r && r.snippet) ? "<p>" + esc(FS.clip(r.snippet, 320)) + "</p>" : "") +
      (extra && extra.foot ? extra.foot : "") + "</div>";
  }
  function resultsHtml(list, extraFn) {
    if (!list || !list.length) return '<p class="pgb-muted">No results came back for that. Try different words.</p>';
    return '<div class="pgb-results">' + list.map(function (r, i) {
      return resultHtml(r, extraFn ? extraFn(r, i) : null);
    }).join("") + "</div>";
  }
  function searchRow(ph, btn, chips) {
    return '<form class="fs-row pgb-form"><input class="fs-input pgb-q" type="search" placeholder="' + esc(ph) +
      '" aria-label="' + esc(ph) + '" autocomplete="off"><button class="fs-btn" type="submit">' + esc(btn) + "</button></form>" +
      (chips ? '<div class="pgb-chips">' + chips.map(function (c) {
        return '<button type="button" class="fs-chip pgb-chip">' + esc(c) + "</button>";
      }).join("") + "</div>" : "");
  }
  function wireSearch(root, fn) {
    var form = $(root, ".pgb-form"), input = $(root, ".pgb-q");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (q) fn(q);
    });
    root.querySelectorAll(".pgb-chip").forEach(function (chip) {
      chip.addEventListener("click", function () { input.value = chip.textContent; fn(chip.textContent); });
    });
    return input;
  }
  function listHtml(items) {
    var clean = (items || []).filter(function (x) { return String(x || "").trim(); }).slice(0, 8);
    if (!clean.length) return "";
    return '<ul class="pgb-list">' + clean.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  }
  function scoreHtml(label, score) {
    var n = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
    return '<div class="pgb-score"><div class="pgb-score-head"><span>' + esc(label) + "</span><b>" + n + '/100</b></div>' +
      '<div class="pgb-meter" role="meter" aria-label="' + esc(label) + '" aria-valuenow="' + n + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + n + '%"></i></div></div>';
  }

  /* ============ 1. Echo-Chamber Breaker (#pg-echo) ============ */
  FS.mount("pg-echo", function (section) {
    var el = section.querySelector(".fs-mount") || section;
    el.innerHTML = '<div class="pgb">' +
      searchRow("A claim or topic you keep hearing one side of…", "Hear side A",
        ["Remote work is better for everyone", "AI will replace most jobs", "Electric cars are the future"]) +
      '<p class="pgb-status" role="status"></p>' +
      '<div class="pgb-echo-stage" hidden>' +
        '<div class="pgb-flip' + (FS.reduced ? " pgb-reduced" : "") + '"><div class="pgb-flip-inner">' +
          '<div class="pgb-face pgb-face-front"></div>' +
          '<div class="pgb-face pgb-face-back"></div>' +
        "</div></div>" +
        '<div class="pgb-lever-wrap"><div class="pgb-lever-cap"><b>Echo lever</b>pull down<br>to flip sides</div>' +
          '<div class="pgb-lever-track"><div class="pgb-lever-arm"></div>' +
          '<div class="pgb-lever-knob" role="button" tabindex="0" aria-label="Pull the lever to flip to the other side"></div></div>' +
          '<div class="pgb-lever-cap pgb-lever-state">Showing<br><b>Side A</b></div></div>' +
      "</div></div>";

    var st = $(el, ".pgb-status"), stage = $(el, ".pgb-echo-stage"),
      inner = $(el, ".pgb-flip-inner"), front = $(el, ".pgb-face-front"), back = $(el, ".pgb-face-back"),
      leverWrap = $(el, ".pgb-lever-wrap"), knob = $(el, ".pgb-lever-knob"), leverState = $(el, ".pgb-lever-state");
    var query = "", flipped = false, counterLoadedFor = "", flipping = false;

    function faceHtml(side, title, summary, listTitle, items, scoreLabel, score, results) {
      return '<span class="pgb-label ' + (side === "A" ? "pgb-label-a" : "pgb-label-b") + '">Side ' + side +
        (side === "A" ? " — as presented" : " — the other side") + "</span>" +
        "<h3>" + esc(title) + "</h3>" +
        '<div class="pgb-summary">' + esc(summary || "") + "</div>" +
        (items && items.length ? '<p class="pgb-muted" style="margin:14px 0 0"><b>' + esc(listTitle) + "</b></p>" + listHtml(items) : "") +
        (score != null ? scoreHtml(scoreLabel, score) : "") +
        (results ? '<p class="pgb-muted" style="margin:16px 0 0"><b>' + (side === "A" ? "Sources behind side A" : "Sources behind side B") + "</b></p>" + resultsHtml(results) : "");
    }

    function setFlipped(on) {
      flipped = on;
      inner.classList.toggle("pgb-flipped", on);
      leverWrap.classList.toggle("pgb-pulled", on);
      leverState.innerHTML = "Showing<br><b>Side " + (on ? "B" : "A") + "</b>";
      knob.setAttribute("aria-label", on ? "Pull the lever to flip back to side A" : "Pull the lever to flip to the other side");
    }

    function loadCounter() {
      if (counterLoadedFor === query) return Promise.resolve();
      var q = query;
      back.innerHTML = '<span class="pgb-label pgb-label-b">Side B — the other side</span>' +
        '<p class="pgb-status"><span class="pgb-spin"></span>Nexus AI® is building the strongest counter-case…</p>';
      return FS.aiJson({
        system: "You are Nexus AI. Given a topic and how one side presents it, give the strongest fair opposite perspective. Reply with ONLY JSON: {\"counterSummary\":\"2-3 sentences\",\"counterArguments\":[\"...\"],\"blindSpots\":[\"what side A tends to miss\"],\"counterQuery\":\"a web search query that finds the critical/opposing view\",\"balanceScore\":0-100 how one-sided side A was}. No markdown.",
        user: "Topic: " + q,
        task: "standard", maxTokens: 900, liveSearch: true
      }).then(function (d) {
        var parsed = FS.parseJson(d.text, null) || {};
        var counterQ = String(parsed.counterQuery || ("criticism of " + q)).slice(0, 200);
        return FS.search(counterQ, "web").catch(function () { return []; }).then(function (results) {
          if (query !== q) return;
          counterLoadedFor = q;
          var items = (parsed.counterArguments || []).concat(
            (parsed.blindSpots || []).map(function (b) { return "Blind spot: " + b; }));
          back.innerHTML = faceHtml("B", "The counter-case on “" + q + "”",
            parsed.counterSummary || d.text || "No counter-summary came back.",
            "Counter-arguments & blind spots", items,
            "How one-sided side A was", parsed.balanceScore != null ? parsed.balanceScore : 50,
            results.slice(0, 6)) +
            '<p class="pgb-muted">Counter-search used: “' + esc(counterQ) + '”. Pull the lever again to flip back.</p>';
        });
      }).catch(function (e) {
        if (query !== q) return;
        back.innerHTML = '<span class="pgb-label pgb-label-b">Side B — the other side</span>' +
          '<p class="pgb-status pgb-err">Could not build side B: ' + esc(errText(e)) + " Pull again to retry.</p>";
        counterLoadedFor = "";
      });
    }

    function pull() {
      if (!query || flipping) return;
      flipping = true;
      var goingToB = !flipped;
      var done = function () { setFlipped(goingToB); flipping = false; };
      if (goingToB) loadCounter().then(done, done);
      else done();
    }

    // Physical lever: drag down (or up when pulled), or click / Enter / Space.
    var drag = null, suppressClick = false;
    knob.addEventListener("pointerdown", function (e) {
      drag = { y: e.clientY, moved: 0 };
      try { knob.setPointerCapture(e.pointerId); } catch (err) {}
    });
    knob.addEventListener("pointermove", function (e) {
      if (!drag) return;
      drag.moved = e.clientY - drag.y;
      var dy = flipped ? Math.max(-56, Math.min(0, drag.moved)) : Math.max(0, Math.min(56, drag.moved));
      knob.style.transform = "translateY(" + dy + "px)";
    });
    function endDrag(e) {
      if (!drag) return;
      var moved = drag.moved; drag = null;
      knob.style.transform = "";
      if (Math.abs(moved) > 34) { suppressClick = true; pull(); }
      else if (e.type === "pointerup" && Math.abs(moved) <= 6) { suppressClick = true; pull(); }
    }
    knob.addEventListener("pointerup", endDrag);
    knob.addEventListener("pointercancel", endDrag);
    knob.addEventListener("click", function () { if (!suppressClick) pull(); suppressClick = false; });
    knob.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); pull(); }
    });

    wireSearch(el, function (q) {
      query = q; counterLoadedFor = ""; setFlipped(false);
      FS.feed("echo", q);
      status(st, "Searching and summarising side A…", false, true);
      stage.hidden = false;
      front.innerHTML = '<span class="pgb-label pgb-label-a">Side A — as presented</span>' +
        '<p class="pgb-status"><span class="pgb-spin"></span>Loading…</p>';
      back.innerHTML = '<span class="pgb-label pgb-label-b">Side B — the other side</span>' +
        '<p class="pgb-muted">Hidden behind the flip. Pull the red lever to reveal the counter-case.</p>';
      Promise.all([
        FS.search(q, "web").catch(function () { return []; }),
        FS.aiJson({
          system: "You are Nexus AI. Summarise a topic the way its supporters / the dominant coverage present it (one side, fairly but as presented). Reply with ONLY JSON: {\"summary\":\"3-4 sentences\",\"keyClaims\":[\"main claims of this side\"],\"echoScore\":0-100 how one-sided this presentation is}. No markdown.",
          user: "Topic: " + q, task: "standard", maxTokens: 800, liveSearch: true
        }).catch(function (e) { return { text: "", error: e }; })
      ]).then(function (pair) {
        if (query !== q) return;
        var results = pair[0], ai = pair[1];
        var parsed = FS.parseJson(ai.text, null) || {};
        front.innerHTML = faceHtml("A", q,
          parsed.summary || ai.text || "Nexus AI® summary was unavailable — the sources below still show side A.",
          "Key claims of this side", parsed.keyClaims || [],
          "Echo score (one-sidedness)", parsed.echoScore != null ? parsed.echoScore : 50,
          results.slice(0, 6));
        status(st, results.length
          ? "Side A is up. Now pull the red lever (drag it down, click it, or press Enter on it) to flip to side B."
          : "No web results came back, but the summary is up. Pull the lever for side B.", !results.length && !!ai.error);
      }).catch(function (e) { status(st, errText(e), true); });
    });
  });

  /* ============ 2. Sonic Search Synthesizer (#pg-sonic) ============ */
  FS.mount("pg-sonic", function (section) {
    var el = section.querySelector(".fs-mount") || section;
    el.innerHTML = '<div class="pgb">' +
      searchRow("Search anything — results become an instrument…", "Make it sing",
        ["deep ocean discoveries", "breaking stock market crash", "funny cat games"]) +
      '<div class="pgb-sonic-bar">' +
        '<button type="button" class="fs-btn small ghost pgb-sound" aria-pressed="true">Sound: on</button>' +
        '<label>Volume <input class="pgb-vol" type="range" min="0" max="100" value="70" aria-label="Volume"></label>' +
        '<button type="button" class="fs-btn small pgb-playall" disabled>▶ Play all</button>' +
        '<span class="pgb-mood" hidden></span>' +
      "</div>" +
      '<p class="pgb-status" role="status">Hover or tap a pad to play it. The small “Open ↗” link opens the real page in a new window.</p>' +
      '<div class="pgb-pads"></div></div>';

    var st = $(el, ".pgb-status"), padsEl = $(el, ".pgb-pads"), moodEl = $(el, ".pgb-mood"),
      soundBtn = $(el, ".pgb-sound"), volEl = $(el, ".pgb-vol"), playBtn = $(el, ".pgb-playall");
    var soundOn = true, ctx = null, master = null, pads = [], mood = null, playTimer = null, lastHover = 0;

    var MOODS = {
      calm:    { name: "🌊 Calm / science", scaleName: "C major pentatonic", scale: [0, 2, 4, 7, 9], base: 261.63, wave: "sine", tempo: 460, drum: false },
      volatile:{ name: "⚡ Volatile / breaking", scaleName: "A minor, tense", scale: [0, 2, 3, 5, 7, 8, 10], base: 220, wave: "sawtooth", tempo: 215, drum: true },
      playful: { name: "🎈 Playful", scaleName: "G major bounce", scale: [0, 2, 4, 5, 7, 9, 11], base: 392, wave: "triangle", tempo: 300, drum: false },
      neutral: { name: "🎵 Neutral", scaleName: "D dorian", scale: [0, 2, 3, 5, 7, 9, 10], base: 293.66, wave: "triangle", tempo: 360, drum: false }
    };
    function detectMood(q, results) {
      var text = (q + " " + results.map(function (r) { return (r.title || "") + " " + (r.snippet || ""); }).join(" ")).toLowerCase();
      function hits(words) { return words.reduce(function (n, w) { return n + (text.indexOf(w) >= 0 ? 1 : 0); }, 0); }
      var scores = {
        calm: hits(["calm", "ocean", "science", "space", "study", "research", "nature", "meditation", "history", "discovery", "discoveries", "planet", "garden", "sleep", "museum"]),
        volatile: hits(["breaking", "crash", "war", "stock", "crisis", "urgent", "disaster", "election", "bitcoin", "alert", "attack", "collapse", "emergency", "market", "price", "dead", "fire"]),
        playful: hits(["fun", "funny", "game", "games", "cat", "meme", "music", "party", "toy", "cartoon", "puppy", "joke", "dance", "cute", "play"])
      };
      var best = "neutral", bestN = 0;
      Object.keys(scores).forEach(function (k) { if (scores[k] > bestN) { bestN = scores[k]; best = k; } });
      return MOODS[best];
    }

    function ensureAudio() {
      if (!soundOn) return null;
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { status(st, "WebAudio is not available in this browser, so pads stay silent.", true); return null; }
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = Number(volEl.value) / 100 * 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function freqFor(i) {
      var s = mood.scale, semis = s[i % s.length] + 12 * Math.floor(i / s.length);
      return mood.base * Math.pow(2, semis / 12);
    }
    function noteName(i) {
      var names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
      var f = freqFor(i), midi = Math.round(69 + 12 * Math.log2(f / 440));
      return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
    }
    function playPad(i, fromHover) {
      var pad = pads[i]; if (!pad || !mood) return;
      pad.classList.remove("pgb-playing"); void pad.offsetWidth; pad.classList.add("pgb-playing");
      setTimeout(function () { pad.classList.remove("pgb-playing"); }, 520);
      if (!soundOn) return;
      if (fromHover && (!ctx || ctx.state !== "running")) return; // hover can't unlock audio; a tap/click does
      var ac = ensureAudio(); if (!ac) return;
      var t = ac.currentTime, f = freqFor(i);
      [[f, 0.5], [f * 1.5, 0.16]].forEach(function (pair) { // note + soft fifth = chord feel
        var osc = ac.createOscillator(), g = ac.createGain();
        osc.type = mood.wave; osc.frequency.value = pair[0];
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(pair[1], t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (mood.wave === "sine" ? 1.4 : 0.7));
        osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + 1.5);
      });
      if (mood.drum || i % 4 === 0) { // drum thump under the note
        var d = ac.createOscillator(), dg = ac.createGain();
        d.type = "sine"; d.frequency.setValueAtTime(150, t);
        d.frequency.exponentialRampToValueAtTime(45, t + 0.18);
        dg.gain.setValueAtTime(mood.drum ? 0.55 : 0.3, t);
        dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        d.connect(dg); dg.connect(master); d.start(t); d.stop(t + 0.25);
      }
    }
    function stopAll() {
      if (playTimer) { clearTimeout(playTimer); playTimer = null; }
      playBtn.textContent = "▶ Play all";
    }
    playBtn.addEventListener("click", function () {
      if (playTimer) { stopAll(); return; }
      if (!pads.length) return;
      ensureAudio();
      playBtn.textContent = "⏹ Stop";
      var i = 0;
      (function step() {
        if (i >= pads.length) { stopAll(); return; }
        playPad(i++, false);
        playTimer = setTimeout(step, mood.tempo);
      })();
    });
    soundBtn.addEventListener("click", function () {
      soundOn = !soundOn;
      soundBtn.textContent = "Sound: " + (soundOn ? "on" : "off");
      soundBtn.setAttribute("aria-pressed", String(soundOn));
      if (soundOn) ensureAudio(); else stopAll();
    });
    volEl.addEventListener("input", function () {
      if (master) master.gain.value = Number(volEl.value) / 100 * 0.5;
    });

    wireSearch(el, function (q) {
      FS.feed("sonic", q);
      stopAll();
      status(st, "Searching and tuning the pads…", false, true);
      FS.search(q, "web").then(function (results) {
        results = (results || []).slice(0, 12);
        mood = detectMood(q, results);
        moodEl.hidden = false;
        moodEl.textContent = mood.name + " · " + mood.scaleName + " · " + mood.wave;
        if (!results.length) {
          padsEl.innerHTML = ""; pads = []; playBtn.disabled = true;
          status(st, "No results to turn into pads. Try different words.", true);
          return;
        }
        padsEl.innerHTML = results.map(function (r, i) {
          var url = safeUrl(r.url);
          return '<div class="pgb-pad" role="button" tabindex="0" data-i="' + i + '" aria-label="Play pad ' + (i + 1) + ": " + esc(r.title || "") + '">' +
            '<span class="pgb-note">♪ ' + esc(noteName(i)) + "</span>" +
            "<strong>" + esc(r.title || "Untitled") + "</strong>" +
            '<span class="pgb-dom">' + esc(r.domain || r.url || "") + "</span>" +
            (r.snippet ? "<p>" + esc(FS.clip(r.snippet, 180)) + "</p>" : "") +
            (url ? '<a class="pgb-open" href="' + esc(url) + '" target="_blank" rel="noopener">Open ↗</a>' : "") +
            "</div>";
        }).join("");
        pads = Array.prototype.slice.call(padsEl.querySelectorAll(".pgb-pad"));
        playBtn.disabled = false;
        var canHover = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
        pads.forEach(function (pad, i) {
          pad.addEventListener("click", function (e) {
            if (e.target.closest && e.target.closest(".pgb-open")) return; // link opens, pad plays
            playPad(i, false);
          });
          pad.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); playPad(i, false); }
          });
          if (canHover) pad.addEventListener("pointerenter", function () {
            var now = Date.now();
            if (now - lastHover < 140) return;
            lastHover = now; playPad(i, true);
          });
        });
        status(st, results.length + " pads tuned to " + mood.scaleName + ". Tap one to unlock sound, then hover to play. ▶ Play all runs the arpeggio.");
      }).catch(function (e) { status(st, errText(e), true); });
    });
  });

  /* ============ 3. Ink-Bleed Redaction Eraser (#pg-ink) ============ */
  FS.mount("pg-ink", function (section) {
    var el = section.querySelector(".fs-mount") || section;
    el.innerHTML = '<div class="pgb">' +
      searchRow("Ask Nexus AI® anything…", "Get answer",
        ["Should cities ban cars?", "Is a four-day work week a good idea?"]) +
      '<div class="pgb-ink-tools">' +
        '<button type="button" class="fs-btn small ghost pgb-toggle pgb-laser-btn" aria-pressed="false" disabled>🔴 Laser eraser: off</button>' +
        '<button type="button" class="fs-btn small ghost pgb-undo" disabled>↩ Undo stroke</button>' +
        '<button type="button" class="fs-btn small ghost pgb-reset" disabled>Reset erasures</button>' +
        '<div class="pgb-ink-meterwrap"><div class="pgb-score-head"><span>Erased</span><b class="pgb-pct">0%</b></div>' +
        '<div class="pgb-meter"><i class="pgb-ink-fill" style="width:0%"></i></div></div>' +
        '<button type="button" class="fs-btn small pgb-rewrite" disabled>Rewrite without erased angle</button>' +
      "</div>" +
      '<p class="pgb-status" role="status">Ask a question, turn on the laser eraser, then scribble over the angle you want gone.</p>' +
      '<div class="pgb-ink-doc" hidden></div>' +
      '<div class="pgb-beforeafter" hidden></div></div>';

    var st = $(el, ".pgb-status"), doc = $(el, ".pgb-ink-doc"), ba = $(el, ".pgb-beforeafter"),
      laserBtn = $(el, ".pgb-laser-btn"), undoBtn = $(el, ".pgb-undo"), resetBtn = $(el, ".pgb-reset"),
      rewriteBtn = $(el, ".pgb-rewrite"), pctEl = $(el, ".pgb-pct"), fillEl = $(el, ".pgb-ink-fill");
    var question = "", original = "", words = [], laser = false, strokes = [], currentStroke = null, busy = false;

    function erasedIdx() {
      var out = [];
      words.forEach(function (w, i) { if (w.classList.contains("pgb-erased")) out.push(i); });
      return out;
    }
    function refresh() {
      var n = erasedIdx().length, total = words.length || 1;
      var pct = Math.round(n / total * 100);
      pctEl.textContent = pct + "% (" + n + "/" + words.length + " words)";
      fillEl.style.width = pct + "%";
      undoBtn.disabled = !strokes.length;
      resetBtn.disabled = !n;
      rewriteBtn.disabled = !n || busy;
    }
    function renderWords(text) {
      // Word spans built only from escaped text; whitespace preserved as text.
      var parts = String(text || "").split(/(\s+)/), wi = 0;
      doc.innerHTML = parts.map(function (p) {
        if (!p) return "";
        if (/^\s+$/.test(p)) return esc(p);
        return '<span class="pgb-word" data-i="' + (wi++) + '">' + esc(p) + "</span>";
      }).join("");
      words = Array.prototype.slice.call(doc.querySelectorAll(".pgb-word"));
      strokes = []; doc.hidden = false; ba.hidden = true; ba.innerHTML = "";
      laserBtn.disabled = !words.length;
      refresh();
    }
    function setLaser(on) {
      laser = on;
      doc.classList.toggle("pgb-laser", on);
      laserBtn.textContent = "🔴 Laser eraser: " + (on ? "ON — scribble over words" : "off");
      laserBtn.setAttribute("aria-pressed", String(on));
      if (on) status(st, "Laser on: drag / scribble across words to black them out with ink bleed. Turn it off to select text normally.");
    }
    laserBtn.addEventListener("click", function () { setLaser(!laser); });

    function eraseAt(x, y) {
      var node = document.elementFromPoint(x, y);
      if (node && node.classList && node.classList.contains("pgb-word") && !node.classList.contains("pgb-erased")) {
        node.classList.add("pgb-erased");
        if (currentStroke) currentStroke.push(Number(node.dataset.i));
        refresh();
      }
    }
    doc.addEventListener("pointerdown", function (e) {
      if (!laser) return;
      e.preventDefault();
      currentStroke = [];
      try { doc.setPointerCapture(e.pointerId); } catch (err) {}
      eraseAt(e.clientX, e.clientY);
    });
    doc.addEventListener("pointermove", function (e) {
      if (!laser || !currentStroke) return;
      e.preventDefault();
      // Sample along the segment so fast scribbles don't skip words.
      var last = doc._pgbLast || { x: e.clientX, y: e.clientY };
      var steps = Math.max(1, Math.min(24, Math.round(Math.hypot(e.clientX - last.x, e.clientY - last.y) / 8)));
      for (var s = 1; s <= steps; s++) {
        eraseAt(last.x + (e.clientX - last.x) * s / steps, last.y + (e.clientY - last.y) * s / steps);
      }
      doc._pgbLast = { x: e.clientX, y: e.clientY };
    });
    function endStroke() {
      doc._pgbLast = null;
      if (currentStroke && currentStroke.length) strokes.push(currentStroke);
      currentStroke = null; refresh();
    }
    doc.addEventListener("pointerup", endStroke);
    doc.addEventListener("pointercancel", endStroke);

    undoBtn.addEventListener("click", function () {
      var stroke = strokes.pop(); if (!stroke) return;
      stroke.forEach(function (i) { if (words[i]) words[i].classList.remove("pgb-erased"); });
      refresh();
    });
    resetBtn.addEventListener("click", function () {
      words.forEach(function (w) { w.classList.remove("pgb-erased"); });
      strokes = []; refresh();
      status(st, "All erasures cleared. The full answer is back.");
    });

    function erasedPhrases() {
      var phrases = [], run = [];
      words.forEach(function (w) {
        if (w.classList.contains("pgb-erased")) run.push(w.textContent);
        else if (run.length) { phrases.push(run.join(" ")); run = []; }
      });
      if (run.length) phrases.push(run.join(" "));
      return phrases;
    }
    rewriteBtn.addEventListener("click", function () {
      var phrases = erasedPhrases();
      if (!phrases.length || busy) return;
      busy = true; refresh();
      status(st, "Nexus AI® is rewriting around the erased angle…", false, true);
      FS.aiJson({
        system: "You are Nexus AI. Rewrite the answer so the erased angle/viewpoint is completely removed. Keep only what remains, join it coherently, do not mention the erased material or that anything was removed, and do not smuggle the removed viewpoint back in. Similar length or shorter.",
        user: "Question: " + question + "\n\nOriginal answer:\n" + FS.clip(original, 4500) +
          "\n\nErased phrases (this angle must go):\n- " + phrases.join("\n- "),
        task: "standard", maxTokens: 900, liveSearch: false
      }).then(function (d) {
        var before = words.map(function (w) {
          return w.classList.contains("pgb-erased") ? "<mark>" + esc(w.textContent) + "</mark>" : esc(w.textContent);
        }).join(" ");
        ba.hidden = false;
        ba.innerHTML =
          '<div class="pgb-ba"><h3>Before — with your redactions</h3>' + before + "</div>" +
          '<div class="pgb-ba"><h3>After — rewritten without that angle</h3>' + esc(d.text || "(empty rewrite)") +
          '<p class="pgb-muted">Removed angle, in your erased words: “' + esc(FS.clip(phrases.join(" · "), 300)) + '”</p></div>';
        status(st, "Done. Compare before / after below — undo or reset above if you want a different cut.");
      }).catch(function (e) { status(st, "Rewrite failed: " + errText(e), true); })
        .then(function () { busy = false; refresh(); });
    });

    wireSearch(el, function (q) {
      if (busy) return;
      busy = true; question = q; original = "";
      FS.feed("ink", q);
      setLaser(false); ba.hidden = true;
      doc.hidden = false; doc.textContent = "";
      status(st, "Nexus AI® is answering…", false, true);
      var streamed = "";
      FS.aiStream({
        messages: [
          { role: "system", content: "You are Nexus AI. Answer clearly in 2-4 short paragraphs. Include the main angles/viewpoints so the reader can see them." },
          { role: "user", content: q }
        ],
        task: "standard", liveSearch: true,
        onToken: function (chunk, full) { streamed = full; doc.textContent = full; }
      }).catch(function () {
        return FS.aiJson({ system: "You are Nexus AI. Answer clearly in 2-4 short paragraphs, including the main angles/viewpoints.", user: q, maxTokens: 900, liveSearch: true })
          .then(function (d) { return d.text || ""; });
      }).then(function (full) {
        original = (full || streamed || "").trim();
        if (!original) throw new Error("Nexus AI® returned an empty answer. Try again.");
        renderWords(original);
        status(st, "Answer ready (" + words.length + " words). Turn on the laser eraser and scribble over the angle you want removed.");
      }).catch(function (e) {
        doc.hidden = true;
        status(st, "Could not get an answer: " + errText(e), true);
      }).then(function () { busy = false; refresh(); });
    });
  });

  /* ============ 4. Portal Wormholes (#pg-portal) ============ */
  FS.mount("pg-portal", function (section) {
    var el = section.querySelector(".fs-mount") || section;
    el.innerHTML = '<div class="pgb">' +
      searchRow("Search, then throw a result into the portal…", "Open portal",
        ["black holes", "ancient Rome", "how vaccines work"]) +
      '<div class="pgb-sonic-bar">' +
        '<button type="button" class="fs-btn small ghost pgb-send-sel">🌀 Send selected text to portal</button>' +
        '<span class="pgb-muted">Drag a card (or its ⠿ handle on touch), drag selected text, or use a card’s button.</span>' +
      "</div>" +
      '<p class="pgb-status" role="status"></p>' +
      '<div class="pgb-portal-layout">' +
        '<div class="pgb-portal-main"><div class="pgb-portal-results"></div>' +
          '<div class="pgb-crumbs" hidden></div><div class="pgb-dim-wrap"></div></div>' +
        '<div class="pgb-portal-side">' +
          '<div class="pgb-portal" aria-label="Portal drop target"><canvas width="460" height="460"></canvas>' +
          '<div class="pgb-portal-core">DROP HERE<br>to open a<br>new dimension</div></div>' +
          '<p class="pgb-muted">Whatever falls in becomes a new search dimension, with its own Nexus AI® brief.</p>' +
        "</div>" +
      "</div></div>";

    var st = $(el, ".pgb-status"), resultsEl = $(el, ".pgb-portal-results"),
      crumbsEl = $(el, ".pgb-crumbs"), dimWrap = $(el, ".pgb-dim-wrap"),
      portal = $(el, ".pgb-portal"), canvas = $(el, "canvas");
    var trail = []; // [{label, fragment}] — trail[0] is the original query
    var dimensionSeq = 0;

    /* --- swirling vortex canvas (static frame if reduced motion) --- */
    var particles = [];
    for (var pi = 0; pi < 130; pi++) {
      particles.push({ a: Math.random() * Math.PI * 2, r: 24 + Math.random() * 196, s: 0.004 + Math.random() * 0.02, hue: 255 + Math.random() * 55 });
    }
    function drawVortex(spin) {
      var g = canvas.getContext && canvas.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, 460, 460);
      particles.forEach(function (p) {
        if (spin) { p.a += p.s * (230 / Math.max(30, p.r)); p.r -= 0.35; if (p.r < 22) p.r = 215; }
        var x = 230 + Math.cos(p.a) * p.r, y = 230 + Math.sin(p.a) * p.r * 0.96;
        g.beginPath();
        g.arc(x, y, Math.max(1, (230 - p.r) / 46), 0, Math.PI * 2);
        g.fillStyle = "hsla(" + p.hue + ",90%," + (58 + (230 - p.r) / 6) + "%,.85)";
        g.fill();
      });
      g.beginPath(); g.arc(230, 230, 34, 0, Math.PI * 2);
      g.fillStyle = "rgba(3,0,12,.92)"; g.fill();
    }
    if (FS.reduced) drawVortex(false);
    else {
      (function loop() {
        if (!document.hidden && portal.offsetParent !== null) drawVortex(true);
        requestAnimationFrame(loop);
      })();
    }

    function cardHtml(r, i, isImage) {
      var frag = FS.clip(((r.title || "") + (r.snippet ? " — " + r.snippet : "")).trim(), 280);
      return resultHtml(r, {
        cls: "pgb-dragcard",
        attrs: 'draggable="true" data-frag="' + esc(frag) + '"',
        img: isImage ? (r.image || r.thumbnail || r.url) : "",
        foot: '<div class="fs-row" style="margin-top:10px">' +
          '<button type="button" class="fs-btn small ghost pgb-send" data-frag="' + esc(frag) + '">🌀 Send to portal</button>' +
          '<span class="pgb-muted pgb-handle" title="Drag me" style="cursor:grab;padding:6px" data-frag="' + esc(frag) + '">⠿ drag</span></div>'
      });
    }
    function cardsHtml(web, images) {
      var html = "";
      if (images && images.length) {
        html += '<p class="pgb-muted" style="margin:16px 0 0"><b>Image results — drag one in</b></p>' +
          '<div class="pgb-results">' + images.slice(0, 6).map(function (r, i) { return cardHtml(r, i, true); }).join("") + "</div>";
      }
      if (web && web.length) {
        html += '<p class="pgb-muted" style="margin:16px 0 0"><b>Web results — drag one in</b></p>' +
          '<div class="pgb-results">' + web.slice(0, 9).map(function (r, i) { return cardHtml(r, i, false); }).join("") + "</div>";
      }
      return html || '<p class="pgb-muted">No results came back for that dimension.</p>';
    }

    function renderCrumbs() {
      if (!trail.length) { crumbsEl.hidden = true; crumbsEl.innerHTML = ""; return; }
      crumbsEl.hidden = false;
      crumbsEl.innerHTML = '<span class="pgb-muted">Dimensions:</span> ' + trail.map(function (t, i) {
        return (i ? '<span class="pgb-muted">→</span> ' : "") +
          '<button type="button" class="pgb-crumb' + (i === trail.length - 1 ? " pgb-crumb-on" : "") +
          '" data-depth="' + i + '">' + esc(FS.clip(t.label, 60)) + "</button>";
      }).join("") + (trail.length > 1 ? ' <button type="button" class="fs-btn small ghost pgb-back">← Back one dimension</button>' : "");
    }

    function openDimension(fragment, contextLabel) {
      fragment = String(fragment || "").trim().slice(0, 280);
      if (!fragment) { status(st, "Nothing to throw in — drag a card or select some text first.", true); return; }
      FS.feed("portal", fragment);
      trail.push({ label: fragment, fragment: fragment });
      renderCrumbs();
      var seq = ++dimensionSeq;
      portal.classList.add("pgb-dragover");
      setTimeout(function () { portal.classList.remove("pgb-dragover"); }, FS.reduced ? 60 : 650);
      dimWrap.innerHTML = '<div class="pgb-dim"><span class="pgb-label pgb-label-b">Dimension ' + (trail.length - 1) + "</span>" +
        "<h3>“" + esc(fragment) + '”</h3><p class="pgb-status"><span class="pgb-spin"></span>Searching this dimension and writing its brief…</p></div>';
      dimWrap.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "nearest" });
      Promise.all([
        FS.search(fragment, "web").catch(function () { return []; }),
        FS.search(fragment, "images").catch(function () { return []; }),
        FS.aiJson({
          system: "You are Nexus AI. Write a tight mini-brief (4-6 sentences) about the fragment, in the context it was pulled from. End with one line starting 'Next wormhole:' suggesting a deeper fragment worth exploring.",
          user: "Context: " + FS.clip(contextLabel || (trail[0] && trail[0].label) || "", 200) + "\nFragment: " + fragment,
          task: "standard", maxTokens: 600, liveSearch: true
        }).catch(function () { return { text: "" }; })
      ]).then(function (parts) {
        if (seq !== dimensionSeq) return;
        dimWrap.innerHTML = '<div class="pgb-dim"><span class="pgb-label pgb-label-b">Dimension ' + (trail.length - 1) +
          " — you are here</span><h3>“" + esc(fragment) + '”</h3>' +
          '<div class="pgb-brief">' + esc(parts[2].text || "Nexus AI® brief was unavailable — the results below are still live.") + "</div>" +
          cardsHtml(parts[0], parts[1]) +
          '<p class="pgb-muted">Drag any card above back into the portal to go one dimension deeper, or use Back / the breadcrumb trail.</p></div>';
        status(st, "Dimension opened: “" + FS.clip(fragment, 80) + "”. Depth " + (trail.length - 1) + ".");
      }).catch(function (e) { if (seq === dimensionSeq) status(st, errText(e), true); });
    }

    function goToDepth(depth) {
      if (depth < 0 || depth >= trail.length) return;
      var target = trail[depth];
      trail = trail.slice(0, depth);
      dimensionSeq++; // cancel any in-flight dimension render
      if (depth === 0) {
        dimWrap.innerHTML = "";
        trail = [target];
        renderCrumbs();
        status(st, "Back at the surface: “" + FS.clip(target.label, 80) + "”. Throw something else in.");
      } else {
        openDimension(target.fragment, trail[0] && trail[0].label);
      }
    }
    crumbsEl.addEventListener("click", function (e) {
      if (e.target.closest(".pgb-back")) { goToDepth(trail.length - 2); return; }
      var crumb = e.target.closest(".pgb-crumb");
      if (crumb) goToDepth(Number(crumb.dataset.depth));
    });

    /* --- drag sources: HTML5 drag (cards + text selection), touch pointer drag, buttons --- */
    el.addEventListener("dragstart", function (e) {
      var sel = String(window.getSelection ? window.getSelection() : "").trim();
      var card = e.target.closest ? e.target.closest(".pgb-dragcard") : null;
      var frag = sel || (card && card.dataset.frag) || "";
      if (frag && e.dataTransfer) {
        e.dataTransfer.setData("text/plain", frag);
        e.dataTransfer.effectAllowed = "copy";
      }
    });
    portal.addEventListener("dragover", function (e) {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      portal.classList.add("pgb-dragover");
    });
    portal.addEventListener("dragleave", function () { portal.classList.remove("pgb-dragover"); });
    portal.addEventListener("drop", function (e) {
      e.preventDefault();
      portal.classList.remove("pgb-dragover");
      var frag = e.dataTransfer ? e.dataTransfer.getData("text/plain") : "";
      openDimension(frag, trail[0] && trail[0].label);
    });
    el.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".pgb-send") : null;
      if (btn) openDimension(btn.dataset.frag, trail[0] && trail[0].label);
    });
    $(el, ".pgb-send-sel").addEventListener("click", function () {
      var sel = String(window.getSelection ? window.getSelection() : "").trim();
      if (!sel) { status(st, "Select some text in the results first, then press this button.", true); return; }
      openDimension(sel, trail[0] && trail[0].label);
    });
    // Touch / pointer drag fallback via the ⠿ handle (HTML5 drag doesn't fire on touch).
    var ghost = null, dragFrag = "";
    el.addEventListener("pointerdown", function (e) {
      var handle = e.target.closest ? e.target.closest(".pgb-handle") : null;
      if (!handle || e.pointerType === "mouse") return;
      e.preventDefault();
      dragFrag = handle.dataset.frag || "";
      ghost = document.createElement("div");
      ghost.className = "pgb-ghost";
      ghost.textContent = "🌀 " + FS.clip(dragFrag, 90);
      document.body.appendChild(ghost);
      moveGhost(e);
    });
    function moveGhost(e) {
      if (!ghost) return;
      ghost.style.left = (e.clientX + 14) + "px";
      ghost.style.top = (e.clientY + 14) + "px";
      var r = portal.getBoundingClientRect();
      var over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      portal.classList.toggle("pgb-dragover", over);
    }
    document.addEventListener("pointermove", moveGhost);
    document.addEventListener("pointerup", function (e) {
      if (!ghost) return;
      var r = portal.getBoundingClientRect();
      var over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      ghost.remove(); ghost = null;
      portal.classList.remove("pgb-dragover");
      if (over) openDimension(dragFrag, trail[0] && trail[0].label);
      dragFrag = "";
    });

    wireSearch(el, function (q) {
      FS.feed("portal", q);
      trail = [{ label: q, fragment: q }];
      dimensionSeq++;
      dimWrap.innerHTML = ""; renderCrumbs();
      status(st, "Searching web + images…", false, true);
      Promise.all([
        FS.search(q, "web").catch(function () { return []; }),
        FS.search(q, "images").catch(function () { return []; })
      ]).then(function (parts) {
        resultsEl.innerHTML = cardsHtml(parts[0], parts[1]);
        status(st, (parts[0].length || parts[1].length)
          ? "Portal is open. Drag any card into the vortex — or select text and send it — to open a new dimension."
          : "No results came back. Try different words.", !(parts[0].length || parts[1].length));
      }).catch(function (e) { status(st, errText(e), true); });
    });
  });
})();

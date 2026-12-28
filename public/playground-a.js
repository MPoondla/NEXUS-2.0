/* 🪐 Nexus Playground A — Gravity Well · X-Ray Truth Lens · Liquid Page Tear · Thought Clay
   Real search + real Nexus AI® data. Dark only, free, pointer/touch friendly. */
(function () {
  "use strict";
  if (!window.FS) return;
  function q(el, s) { return el.querySelector(s); }
  function qa(el, s) { return Array.prototype.slice.call(el.querySelectorAll(s)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function errText(e) { return FS.esc((e && e.message) || "Something went wrong — try again."); }
  function bindEnter(input, btn) {
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") btn.click(); });
  }

  /* ================= 1. GRAVITY WELL (#pg-gravity) ================= */
  FS.mount("pg-gravity", function (el) {
    var mount = q(el, ".fs-mount");
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input pga-g-input" type="search" placeholder="Search — results become floating cards…" aria-label="Gravity Well search">' +
        '<button class="fs-btn pga-g-go" type="button">Launch cards</button>' +
      '</div>' +
      '<div class="fs-row pga-controls">' +
        '<button class="fs-chip pga-g-grav" type="button" aria-pressed="true">🌍 Gravity: on</button>' +
        '<button class="fs-chip pga-g-merge" type="button">✦ Merge selected (0/2)</button>' +
        '<button class="fs-chip pga-g-scatter" type="button">🎲 Re-scatter</button>' +
        '<button class="fs-chip pga-g-reset" type="button">↺ Reset</button>' +
      '</div>' +
      '<div class="pga-arena" aria-label="Floating result cards arena">' +
        '<div class="pga-arena-empty">Search above — real results will float here.<br>Drag &amp; fling cards into each other to smash-merge them, or tap two cards and press “Merge selected”.<br>Tap a card title to open the site in a new window.</div>' +
      '</div>' +
      '<div class="pga-merge-panel" hidden></div>' +
      '<p class="fs-note pga-g-status">Physics-lite DOM cards: velocity, friction, wall bounce, collisions. A hard smash (or the merge button) asks Nexus AI® to combine both sources.</p>';

    var input = q(mount, ".pga-g-input"), goBtn = q(mount, ".pga-g-go"),
        gravBtn = q(mount, ".pga-g-grav"), mergeBtn = q(mount, ".pga-g-merge"),
        arena = q(mount, ".pga-arena"), empty = q(mount, ".pga-arena-empty"),
        panel = q(mount, ".pga-merge-panel"), status = q(mount, ".pga-g-status");

    var cards = [], raf = 0, gravityOn = !FS.reduced, merging = false, lastMergeAt = 0, zTop = 1;
    if (FS.reduced) { gravBtn.textContent = "🌍 Gravity: off (reduced motion)"; gravBtn.setAttribute("aria-pressed", "false"); }

    function dims() { return { w: arena.clientWidth || 640, h: arena.clientHeight || 480 }; }
    function apply(c) { c.el.style.transform = "translate(" + c.x + "px," + c.y + "px)"; }
    function selected() { return cards.filter(function (c) { return c.selected; }); }
    function syncMergeBtn() { mergeBtn.textContent = "✦ Merge selected (" + selected().length + "/2)"; }

    function toggleSelect(c) {
      if (!c.selected && selected().length >= 2) {
        var first = selected()[0]; first.selected = false; first.el.classList.remove("pga-selected");
      }
      c.selected = !c.selected;
      c.el.classList.toggle("pga-selected", c.selected);
      syncMergeBtn();
    }

    function spawn(data, x, y, merged) {
      var d = dims();
      var w = clamp(Math.round(d.w / 3.1), 148, 205);
      var node = document.createElement("div");
      node.className = "pga-gcard" + (merged ? " pga-gcard-merged" : "");
      node.style.width = w + "px";
      node.innerHTML =
        '<div class="pga-gdomain">' + FS.esc(data.domain || (merged ? "Nexus AI® merge" : "web")) + "</div>" +
        '<strong class="pga-gtitle" title="Open in a new window">' + FS.esc(FS.clip(data.title || "Untitled", 110)) + "</strong>" +
        '<div class="pga-gsnip">' + FS.esc(FS.clip(data.snippet || "", 170)) + "</div>" +
        '<div class="pga-ghint">' + (merged ? "✦ merged insight · tap title for source 1" : "tap = select · drag = fling · title = open") + "</div>";
      arena.appendChild(node);
      var c = { el: node, data: data, x: x, y: y, w: w, h: node.offsetHeight || 130,
                vx: FS.reduced ? 0 : (Math.random() * 2 - 1), vy: FS.reduced ? 0 : (Math.random() * 1.4 - 0.7),
                selected: false, dragging: false, merged: !!merged };
      c.x = clamp(c.x, 0, Math.max(0, d.w - c.w));
      c.y = clamp(c.y, 0, Math.max(0, d.h - c.h));
      apply(c);
      cards.push(c);
      empty.style.display = "none";
      bindDrag(c);
      startLoop();
      return c;
    }

    function bindDrag(c) {
      var startX = 0, startY = 0, origX = 0, origY = 0, moved = 0, trail = [];
      c.el.addEventListener("pointerdown", function (e) {
        if (merging) return;
        c.dragging = true; moved = 0;
        startX = e.clientX; startY = e.clientY; origX = c.x; origY = c.y;
        c.vx = 0; c.vy = 0;
        trail = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
        c.el.style.zIndex = ++zTop;
        c.el.classList.add("pga-dragging");
        try { c.el.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      });
      c.el.addEventListener("pointermove", function (e) {
        if (!c.dragging) return;
        var dx = e.clientX - startX, dy = e.clientY - startY;
        moved = Math.max(moved, Math.hypot(dx, dy));
        var d = dims();
        c.x = clamp(origX + dx, 0, Math.max(0, d.w - c.w));
        c.y = clamp(origY + dy, 0, Math.max(0, d.h - c.h));
        apply(c);
        trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
        if (trail.length > 6) trail.shift();
      });
      function release(e) {
        if (!c.dragging) return;
        c.dragging = false;
        c.el.classList.remove("pga-dragging");
        if (moved < 6) { /* a tap, not a drag */
          if (e.target.closest && e.target.closest(".pga-gtitle") && c.data.url) FS.openNew(c.data.url);
          else toggleSelect(c);
          return;
        }
        if (!FS.reduced && trail.length > 1) { /* fling */
          var a = trail[0], b = trail[trail.length - 1], dt = Math.max(16, b.t - a.t);
          c.vx = clamp((b.x - a.x) / dt * 16, -18, 18);
          c.vy = clamp((b.y - a.y) / dt * 16, -18, 18);
          startLoop();
        }
      }
      c.el.addEventListener("pointerup", release);
      c.el.addEventListener("pointercancel", release);
    }

    function startLoop() {
      if (FS.reduced || raf || !cards.length) return;
      raf = requestAnimationFrame(step);
    }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    function step() {
      raf = 0;
      if (!cards.length) return; /* cleanup: arena empty, no rAF */
      var d = dims(), pending = null;
      cards.forEach(function (c) {
        if (c.dragging) return;
        if (gravityOn) c.vy += 0.045;
        c.vx *= 0.992; c.vy *= 0.992;
        if (Math.abs(c.vx) < 0.02) c.vx = 0;
        if (Math.abs(c.vy) < 0.02 && !gravityOn) c.vy = 0;
        c.x += c.vx; c.y += c.vy;
        if (c.x < 0) { c.x = 0; c.vx = Math.abs(c.vx) * 0.82; }
        if (c.x > d.w - c.w) { c.x = d.w - c.w; c.vx = -Math.abs(c.vx) * 0.82; }
        if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy) * 0.82; }
        if (c.y > d.h - c.h) { c.y = d.h - c.h; c.vy = -Math.abs(c.vy) * 0.82; if (Math.abs(c.vy) < 0.6) c.vy = 0; }
        apply(c);
      });
      /* collisions */
      for (var i = 0; i < cards.length && !pending; i++) {
        for (var j = i + 1; j < cards.length; j++) {
          var a = cards[i], b = cards[j];
          var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          var oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (ox <= 0 || oy <= 0) continue;
          var rel = Math.hypot(a.vx - b.vx, a.vy - b.vy);
          if (ox < oy) { /* separate horizontally, swap vx */
            var push = ox / 2, dir = a.x < b.x ? -1 : 1;
            if (!a.dragging) a.x = clamp(a.x + dir * push, 0, d.w - a.w);
            if (!b.dragging) b.x = clamp(b.x - dir * push, 0, d.w - b.w);
            var tvx = a.vx; a.vx = b.vx * 0.9; b.vx = tvx * 0.9;
          } else {
            var pushY = oy / 2, dirY = a.y < b.y ? -1 : 1;
            if (!a.dragging) a.y = clamp(a.y + dirY * pushY, 0, d.h - a.h);
            if (!b.dragging) b.y = clamp(b.y - dirY * pushY, 0, d.h - b.h);
            var tvy = a.vy; a.vy = b.vy * 0.9; b.vy = tvy * 0.9;
          }
          apply(a); apply(b);
          if (rel > 5.2 && !merging && Date.now() - lastMergeAt > 2500) pending = [a, b];
        }
      }
      if (pending) mergeCards(pending[0], pending[1]);
      if (cards.length) raf = requestAnimationFrame(step);
    }

    function removeCard(c) {
      cards = cards.filter(function (x) { return x !== c; });
      c.el.remove();
      if (!cards.length) { stopLoop(); empty.style.display = ""; }
      syncMergeBtn();
    }

    function mergeCards(a, b) {
      if (merging || a === b) return;
      merging = true; lastMergeAt = Date.now();
      var midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
      a.el.classList.add("pga-smashing"); b.el.classList.add("pga-smashing");
      panel.hidden = false;
      panel.innerHTML = '<div class="pga-panel-title">💥 Smash! Nexus AI® is merging…</div>' +
        '<p class="fs-note">Combining “' + FS.esc(FS.clip(a.data.title, 70)) + '” + “' + FS.esc(FS.clip(b.data.title, 70)) + '”</p>';
      FS.aiJson({
        system: "You are Nexus AI. Merge two web sources into one combined summary. Use only what the sources support, note where they agree or differ, and cite claims inline as [1] and [2]. Be concise (120-180 words).",
        user: "Source [1]: " + a.data.title + "\nURL: " + (a.data.url || "") + "\nSnippet: " + (a.data.snippet || "") +
              "\n\nSource [2]: " + b.data.title + "\nURL: " + (b.data.url || "") + "\nSnippet: " + (b.data.snippet || ""),
        task: "standard", maxTokens: 700
      }).then(function (res) {
        var text = (res && res.text) || "No merged summary returned.";
        removeCard(a); removeCard(b);
        spawn({ title: "✦ Merged: " + FS.clip(a.data.title, 42) + " + " + FS.clip(b.data.title, 42),
                domain: "Nexus AI® merge", snippet: FS.clip(text, 240), url: a.data.url }, midX, midY, true);
        panel.innerHTML = '<div class="pga-panel-title">✦ Merged insight</div>' +
          '<div class="fs-out pga-panel-text">' + FS.esc(text) + "</div>" +
          '<p class="fs-note">Sources: [1] <a class="pga-link" target="_blank" rel="noopener" href="' + FS.esc(a.data.url || "#") + '">' + FS.esc(a.data.domain || a.data.url || "source 1") + '</a>' +
          ' · [2] <a class="pga-link" target="_blank" rel="noopener" href="' + FS.esc(b.data.url || "#") + '">' + FS.esc(b.data.domain || b.data.url || "source 2") + "</a></p>";
        status.textContent = "Merged card spawned in the arena. Smash it into another card to merge again.";
      }).catch(function (e) {
        a.el.classList.remove("pga-smashing"); b.el.classList.remove("pga-smashing");
        panel.innerHTML = '<div class="pga-panel-title fs-error">Merge failed</div><p class="fs-note">' + errText(e) + " Both cards kept — try again.</p>";
      }).then(function () { merging = false; });
    }

    function clearArena() {
      cards.slice().forEach(function (c) { c.el.remove(); });
      cards = []; stopLoop(); empty.style.display = ""; syncMergeBtn();
    }

    function search() {
      var query = input.value.trim();
      if (!query) { status.textContent = "Type a search first."; input.focus(); return; }
      goBtn.disabled = true; goBtn.textContent = "Launching…";
      status.textContent = "Searching for “" + query + "”…";
      FS.search(query).then(function (results) {
        clearArena(); panel.hidden = true;
        if (!results.length) { status.innerHTML = '<span class="fs-error">No results for that search.</span>'; return; }
        FS.feed("gravity", query);
        var d = dims(), list = results.slice(0, 8);
        var cols = Math.max(2, Math.floor(d.w / 215));
        list.forEach(function (r, i) {
          var col = i % cols, row = Math.floor(i / cols);
          spawn(r, 14 + col * (d.w - 220) / Math.max(1, cols - 1 || 1) * (cols > 1 ? 1 : 0) + Math.random() * 18,
                   14 + row * 150 + Math.random() * 22, false);
        });
        status.textContent = list.length + " real results floating. Fling two together hard to smash-merge, or tap two cards → Merge selected.";
      }).catch(function (e) {
        status.innerHTML = '<span class="fs-error">Search failed: ' + errText(e) + "</span>";
      }).then(function () { goBtn.disabled = false; goBtn.textContent = "Launch cards"; });
    }

    goBtn.addEventListener("click", search);
    bindEnter(input, goBtn);
    gravBtn.addEventListener("click", function () {
      gravityOn = !gravityOn;
      gravBtn.textContent = "🌍 Gravity: " + (gravityOn ? "on" : "off");
      gravBtn.setAttribute("aria-pressed", String(gravityOn));
      if (gravityOn && FS.reduced) status.textContent = "Reduced motion is on: cards stay put until you drag them, even with gravity toggled.";
      startLoop();
    });
    mergeBtn.addEventListener("click", function () {
      var sel = selected();
      if (sel.length !== 2) { status.textContent = "Tap exactly two cards first (currently " + sel.length + "/2 selected)."; return; }
      mergeCards(sel[0], sel[1]);
    });
    q(mount, ".pga-g-scatter").addEventListener("click", function () {
      var d = dims();
      cards.forEach(function (c) {
        c.x = Math.random() * Math.max(0, d.w - c.w);
        c.y = Math.random() * Math.max(0, d.h - c.h);
        c.vx = FS.reduced ? 0 : Math.random() * 4 - 2;
        c.vy = FS.reduced ? 0 : Math.random() * 3 - 1.5;
        apply(c);
      });
      startLoop();
    });
    q(mount, ".pga-g-reset").addEventListener("click", function () {
      clearArena(); panel.hidden = true;
      status.textContent = "Arena cleared. Search to launch new cards.";
    });
    window.addEventListener("resize", function () {
      var d = dims();
      cards.forEach(function (c) {
        c.x = clamp(c.x, 0, Math.max(0, d.w - c.w));
        c.y = clamp(c.y, 0, Math.max(0, d.h - c.h));
        apply(c);
      });
    });
  });

  /* ================= 2. X-RAY TRUTH LENS (#pg-xray) ================= */
  FS.mount("pg-xray", function (el) {
    var mount = q(el, ".fs-mount");
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input pga-x-input" type="search" placeholder="Search a claim, product or headline…" aria-label="X-Ray search">' +
        '<button class="fs-btn pga-x-go" type="button">Search &amp; X-ray</button>' +
      '</div>' +
      '<div class="fs-row pga-controls">' +
        '<button class="fs-chip pga-x-toggle" type="button" aria-pressed="false">🔦 Lens: off</button>' +
        '<label class="pga-slider-label">Lens size <input class="fs-slider pga-x-size" type="range" min="120" max="340" step="10" value="210" aria-label="Lens size"></label>' +
      '</div>' +
      '<div class="fs-out pga-x-summary" hidden></div>' +
      '<div class="pga-x-stage">' +
        '<div class="pga-x-list pga-x-base"></div>' +
        '<div class="pga-x-list pga-x-overlay" aria-hidden="true"></div>' +
        '<div class="pga-x-lens" tabindex="0" role="slider" aria-label="X-ray lens — drag, or use arrow keys" hidden></div>' +
        '<div class="pga-x-empty">Search above, turn the lens on, then drag it over the results.<br>Inside the lens: stripped facts, tone, and loaded words highlighted.<br><span class="pga-x-honest">AI analysis — check sources.</span></div>' +
      '</div>' +
      '<p class="fs-note pga-x-status">Drag the lens (touch works), hold the right mouse button and move, or focus the lens and use arrow keys. Turn the lens off to click a result and open it in a new window. <strong>AI analysis — check sources.</strong></p>';

    var input = q(mount, ".pga-x-input"), goBtn = q(mount, ".pga-x-go"),
        toggle = q(mount, ".pga-x-toggle"), sizeSlider = q(mount, ".pga-x-size"),
        summary = q(mount, ".pga-x-summary"), stage = q(mount, ".pga-x-stage"),
        base = q(mount, ".pga-x-base"), overlay = q(mount, ".pga-x-overlay"),
        lens = q(mount, ".pga-x-lens"), empty = q(mount, ".pga-x-empty"),
        status = q(mount, ".pga-x-status");

    var results = [], lensOn = false, lensX = 160, lensY = 160, dragging = false;

    var LOADED = ["shocking","amazing","incredible","unbelievable","devastating","corrupt","stupid","brilliant","miracle","secret","exposed","destroy","slams","blasts","furious","outrage","scandal","hoax","fake","rigged","inhumane","heroic","evil","pathetic","revolutionary","game-changing","must-see","you won't believe","breaking","urgent","alarming","terrifying","wonderful","perfect","worst","best ever","guaranteed","free money","act now"];
    var ADJECTIVES = LOADED.concat(["very","really","extremely","totally","absolutely","huge","massive","tiny","great","good","bad","new","big","top","ultimate","leading","premier","world-class","cutting-edge","innovative","powerful","easy","simple","fast","quick"]);

    function heuristic(r) {
      var text = ((r.title || "") + " " + (r.snippet || "")).toLowerCase();
      var bias = LOADED.filter(function (w) { return text.indexOf(w) !== -1; });
      var facts = String(r.snippet || r.title || "");
      ADJECTIVES.forEach(function (w) {
        facts = facts.replace(new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "gi"), "");
      });
      facts = facts.replace(/\s+/g, " ").replace(/\s+([,.!?])/g, "$1").trim();
      return { facts: facts || (r.title || ""), biasWords: bias,
               tone: bias.length ? "Loaded language (heuristic)" : "Neutral-ish (heuristic)" };
    }

    function highlight(text, words) {
      var out = FS.esc(text);
      (words || []).forEach(function (w) {
        if (!w) return;
        var pat = new RegExp("\\b(" + String(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")\\b", "gi");
        out = out.replace(pat, '<mark class="pga-x-mark">$1</mark>');
      });
      return out;
    }

    function renderBase() {
      base.innerHTML = results.map(function (r, i) {
        return '<button type="button" class="pga-x-card" data-i="' + i + '">' +
          '<span class="pga-x-domain">' + FS.esc(r.domain || "web") + "</span>" +
          "<strong>" + FS.esc(FS.clip(r.title || "Untitled", 100)) + "</strong>" +
          '<span class="pga-x-snip">' + FS.esc(FS.clip(r.snippet || "", 190)) + "</span></button>";
      }).join("");
      qa(base, ".pga-x-card").forEach(function (card) {
        card.addEventListener("click", function () {
          if (lensOn) return;
          var r = results[Number(card.dataset.i)];
          if (r && r.url) FS.openNew(r.url);
        });
      });
    }

    function renderXray(analyses) {
      overlay.innerHTML = results.map(function (r, i) {
        var a = analyses[i] || heuristic(r);
        var bias = Array.isArray(a.biasWords) ? a.biasWords.slice(0, 8) : [];
        return '<div class="pga-x-card pga-x-card-xray">' +
          '<span class="pga-x-domain">🩻 ' + FS.esc(r.domain || "web") + ' · ' + FS.esc(FS.clip(a.tone || "tone unknown", 60)) + "</span>" +
          "<strong>" + FS.esc(FS.clip(a.facts || r.title || "", 170)) + "</strong>" +
          '<span class="pga-x-snip">' + highlight(FS.clip(r.snippet || "", 190), bias) + "</span>" +
          (bias.length ? '<span class="pga-x-bias">Loaded: ' + FS.esc(bias.join(", ")) + "</span>"
                       : '<span class="pga-x-bias pga-x-bias-none">No loaded words flagged</span>') +
          "</div>";
      }).join("");
      updateLens();
    }

    function updateLens() {
      var r = Number(sizeSlider.value) / 2;
      lens.style.width = lens.style.height = (r * 2) + "px";
      lens.style.left = (lensX - r) + "px";
      lens.style.top = (lensY - r) + "px";
      overlay.style.clipPath = "circle(" + r + "px at " + lensX + "px " + lensY + "px)";
      overlay.style.webkitClipPath = overlay.style.clipPath;
    }
    function setLens(on) {
      lensOn = on;
      toggle.textContent = "🔦 Lens: " + (on ? "on" : "off");
      toggle.setAttribute("aria-pressed", String(on));
      stage.classList.toggle("pga-x-lens-on", on);
      lens.hidden = !on;
      overlay.style.display = on ? "" : "none";
      if (on) {
        var rect = stage.getBoundingClientRect();
        if (!lensX || lensX > rect.width) lensX = rect.width / 2;
        if (!lensY || lensY > rect.height) lensY = Math.min(200, rect.height / 2);
        updateLens();
      }
    }
    function moveLensTo(clientX, clientY) {
      var rect = stage.getBoundingClientRect();
      lensX = clamp(clientX - rect.left, 0, rect.width);
      lensY = clamp(clientY - rect.top, 0, rect.height);
      updateLens();
    }

    toggle.addEventListener("click", function () { setLens(!lensOn); });
    sizeSlider.addEventListener("input", updateLens);
    stage.addEventListener("pointerdown", function (e) {
      if (!lensOn) return;
      dragging = true;
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      moveLensTo(e.clientX, e.clientY);
      e.preventDefault();
    });
    stage.addEventListener("pointermove", function (e) {
      if (!lensOn) return;
      if (dragging || (e.buttons & 2)) moveLensTo(e.clientX, e.clientY); /* drag, or right-button held */
    });
    stage.addEventListener("pointerup", function () { dragging = false; });
    stage.addEventListener("pointercancel", function () { dragging = false; });
    stage.addEventListener("contextmenu", function (e) { if (lensOn) e.preventDefault(); });
    lens.addEventListener("keydown", function (e) {
      var stepPx = e.shiftKey ? 40 : 16, used = true;
      if (e.key === "ArrowLeft") lensX -= stepPx;
      else if (e.key === "ArrowRight") lensX += stepPx;
      else if (e.key === "ArrowUp") lensY -= stepPx;
      else if (e.key === "ArrowDown") lensY += stepPx;
      else used = false;
      if (used) {
        var rect = stage.getBoundingClientRect();
        lensX = clamp(lensX, 0, rect.width); lensY = clamp(lensY, 0, rect.height);
        updateLens(); e.preventDefault();
      }
    });

    function search() {
      var query = input.value.trim();
      if (!query) { status.textContent = "Type a search first."; input.focus(); return; }
      goBtn.disabled = true; goBtn.textContent = "X-raying…";
      status.textContent = "Searching and analysing “" + query + "”…";
      summary.hidden = false;
      summary.innerHTML = '<span class="pga-x-honest">Nexus AI® summary loading… (AI analysis — check sources)</span>';
      FS.search(query).then(function (res) {
        results = (res || []).slice(0, 8);
        if (!results.length) {
          base.innerHTML = ""; overlay.innerHTML = ""; empty.style.display = "";
          summary.innerHTML = '<span class="fs-error">No results for that search.</span>';
          status.textContent = "Try a different query.";
          return;
        }
        FS.feed("xray", query);
        empty.style.display = "none";
        renderBase();
        renderXray(results.map(heuristic)); /* instant heuristic layer, AI replaces it */
        setLens(true);
        status.textContent = "Lens on — drag it over the cards. AI X-ray analysis running…";

        /* ONE AI call analyses all top results, aligned by index. */
        var listing = results.map(function (r, i) {
          return i + ". [" + (r.domain || "web") + "] " + r.title + " — " + FS.clip(r.snippet || "", 260);
        }).join("\n");
        FS.aiJson({
          system: "You strip hype from search results. Reply with ONLY a JSON array, same length and order as the input. Each item: {\"facts\":\"plain factual core in one short sentence, no adjectives of praise or blame\",\"biasWords\":[\"loaded or biased words actually present in that result\"],\"tone\":\"2-4 word tone label\"}.",
          user: "Query: " + query + "\nResults:\n" + listing,
          task: "standard", maxTokens: 1200
        }).then(function (ai) {
          var parsed = FS.parseJson(ai && ai.text, null);
          if (Array.isArray(parsed) && parsed.length) {
            renderXray(results.map(function (r, i) {
              var a = parsed[i];
              return (a && typeof a === "object" && a.facts) ? a : heuristic(r);
            }));
            status.textContent = "AI X-ray ready — drag the lens. AI analysis — check sources.";
          } else {
            status.textContent = "AI analysis was unreadable, so the lens shows a heuristic strip (adjectives removed). AI analysis — check sources.";
          }
        }).catch(function () {
          status.textContent = "AI analysis unavailable, so the lens shows a heuristic strip (adjectives removed). AI analysis — check sources.";
        });

        FS.aiJson({
          system: "You are Nexus AI. Write one neutral summary paragraph (70-110 words) answering the query from live sources. No hype, no loaded words. End with: (AI analysis — check sources.)",
          user: query, task: "standard", maxTokens: 500, liveSearch: true
        }).then(function (ai) {
          summary.innerHTML = "<strong>Summary:</strong> " + FS.esc((ai && ai.text) || "No summary returned.");
        }).catch(function (e) {
          summary.innerHTML = '<span class="fs-error">Summary unavailable: ' + errText(e) + "</span>";
        });
      }).catch(function (e) {
        summary.innerHTML = '<span class="fs-error">Search failed: ' + errText(e) + "</span>";
        status.textContent = "Search failed — try again.";
      }).then(function () { goBtn.disabled = false; goBtn.textContent = "Search & X-ray"; });
    }
    goBtn.addEventListener("click", search);
    bindEnter(input, goBtn);
    setLens(false);
  });

  /* ================= 3. LIQUID PAGE TEAR (#pg-tear) ================= */
  FS.mount("pg-tear", function (el) {
    var mount = q(el, ".fs-mount");
    mount.innerHTML =
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
        '<filter id="pga-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b"/>' +
        '<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter>' +
      "</defs></svg>" +
      '<div class="fs-row pga-controls">' +
        '<button class="fs-chip pga-t-heal" type="button" hidden>🩹 Heal — merge panes back</button>' +
        '<span class="fs-note pga-t-hint">Grab the liquid grip on the right edge and pull left to tear the page in two.</span>' +
      "</div>" +
      '<div class="pga-tear-wrap">' +
        '<div class="pga-pane pga-pane-a"></div>' +
        '<div class="pga-tear-edge" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
        '<div class="pga-pane pga-pane-b"></div>' +
        '<button type="button" class="pga-tear-grip" aria-label="Tear handle — drag left to split, drag to resize when split">⠿ tear</button>' +
      "</div>" +
      '<p class="fs-note pga-t-status">One pane now. Tear past the threshold and it splits into two independent searches; drag the divider to resize, heal to merge back.</p>';

    var wrap = q(mount, ".pga-tear-wrap"), grip = q(mount, ".pga-tear-grip"),
        edge = q(mount, ".pga-tear-edge"), healBtn = q(mount, ".pga-t-heal"),
        hint = q(mount, ".pga-t-hint"), status = q(mount, ".pga-t-status");

    function makePane(node, label, placeholder) {
      node.innerHTML =
        '<div class="pga-pane-label">' + FS.esc(label) + "</div>" +
        '<div class="fs-row pga-pane-row">' +
          '<input class="fs-input pga-pane-input" type="search" placeholder="' + FS.esc(placeholder) + '" aria-label="' + FS.esc(label) + ' search">' +
          '<button class="fs-btn small pga-pane-go" type="button">Search</button>' +
        "</div>" +
        '<div class="pga-pane-results"><p class="fs-note">Results appear here. Tap one to open it in a new window.</p></div>';
      var pane = { node: node, input: q(node, ".pga-pane-input"), btn: q(node, ".pga-pane-go"),
                   results: q(node, ".pga-pane-results"), searched: false };
      pane.btn.addEventListener("click", function () { searchPane(pane); });
      bindEnter(pane.input, pane.btn);
      return pane;
    }
    function searchPane(pane) {
      var query = pane.input.value.trim();
      if (!query) { pane.input.focus(); return; }
      pane.btn.disabled = true; pane.btn.textContent = "…";
      pane.results.innerHTML = '<p class="fs-note">Searching “' + FS.esc(query) + '”…</p>';
      FS.feed("tear", query);
      FS.search(query).then(function (res) {
        pane.searched = true;
        if (!res.length) { pane.results.innerHTML = '<p class="fs-note fs-error">No results.</p>'; return; }
        pane.results.innerHTML = res.slice(0, 8).map(function (r, i) {
          return '<button type="button" class="pga-tear-card" data-i="' + i + '">' +
            '<span class="pga-x-domain">' + FS.esc(r.domain || "web") + "</span>" +
            "<strong>" + FS.esc(FS.clip(r.title || "Untitled", 95)) + "</strong>" +
            '<span class="pga-x-snip">' + FS.esc(FS.clip(r.snippet || "", 160)) + "</span></button>";
        }).join("");
        qa(pane.results, ".pga-tear-card").forEach(function (card) {
          card.addEventListener("click", function () {
            var r = res[Number(card.dataset.i)];
            if (r && r.url) FS.openNew(r.url);
          });
        });
      }).catch(function (e) {
        pane.results.innerHTML = '<p class="fs-note fs-error">Search failed: ' + errText(e) + "</p>";
      }).then(function () { pane.btn.disabled = false; pane.btn.textContent = "Search"; });
    }

    var paneA = makePane(q(mount, ".pga-pane-a"), "Pane A", "Search here, then tear →");
    var paneB = makePane(q(mount, ".pga-pane-b"), "Pane B", "Second independent search…");

    var split = false, bPct = 0, dragging = false, startX = 0, startB = 0;

    function setRatio(pct, animate) {
      bPct = clamp(pct, 0, 75);
      wrap.classList.toggle("pga-tear-anim", !!animate && !FS.reduced);
      paneA.node.style.flexBasis = (100 - bPct) + "%";
      paneB.node.style.flexBasis = bPct + "%";
      paneB.node.style.display = bPct > 1 ? "" : "none";
      edge.style.left = (100 - bPct) + "%";
      edge.style.opacity = bPct > 1 ? "1" : "0";
      grip.style.left = (100 - bPct) + "%";
      grip.classList.toggle("pga-grip-divider", split);
      grip.textContent = split ? "⠿" : "⠿ tear";
      if (animate) setTimeout(function () { wrap.classList.remove("pga-tear-anim"); }, 480);
    }
    function doSplit(pct) {
      split = true;
      healBtn.hidden = false;
      hint.textContent = "Two independent panes. Drag the divider to resize.";
      if (!paneB.searched && !paneB.input.value && paneA.input.value.trim()) {
        paneB.input.value = paneA.input.value.trim();
      }
      setRatio(clamp(pct, 30, 65), true);
      status.textContent = "💧 Torn! Pane B is live — edit its query and search. Heal merges the page back into one.";
    }
    function heal() {
      split = false;
      healBtn.hidden = true;
      hint.textContent = "Grab the liquid grip on the right edge and pull left to tear the page in two.";
      wrap.style.setProperty("--pga-stretch", "0");
      setRatio(0, true);
      status.textContent = "🩹 Healed — one pane again. Pane B keeps its query for your next tear.";
    }
    healBtn.addEventListener("click", heal);

    grip.addEventListener("pointerdown", function (e) {
      dragging = true; startX = e.clientX; startB = bPct;
      wrap.classList.add("pga-tearing");
      wrap.classList.remove("pga-tear-anim");
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    grip.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var w = wrap.clientWidth || 640, dx = e.clientX - startX;
      wrap.style.setProperty("--pga-stretch", String(clamp(Math.abs(dx) / 170, 0, 1)));
      if (!split) {
        setRatio(clamp(startB - dx / w * 100, 0, 70), false); /* pull left: pane B grows */
        paneA.node.style.transform = "skewY(" + clamp(-dx / 90, -2.2, 2.2) + "deg)";
      } else {
        var rect = wrap.getBoundingClientRect();
        setRatio(clamp(100 - (e.clientX - rect.left) / rect.width * 100, 25, 75), false);
      }
    });
    function releaseGrip() {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove("pga-tearing");
      wrap.style.setProperty("--pga-stretch", "0");
      paneA.node.style.transform = "";
      if (!split) {
        if (bPct > 22) doSplit(bPct);
        else {
          setRatio(0, true);
          status.textContent = "The liquid snapped back — pull further left, past about a quarter of the page, to tear.";
        }
      } else {
        status.textContent = "Divider set: Pane A " + Math.round(100 - bPct) + "% · Pane B " + Math.round(bPct) + "%.";
      }
    }
    grip.addEventListener("pointerup", releaseGrip);
    grip.addEventListener("pointercancel", releaseGrip);
    grip.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      if (!split && e.key === "ArrowLeft") doSplit(45);
      else if (split) setRatio(bPct + (e.key === "ArrowLeft" ? 5 : -5), true);
    });
    setRatio(0, false);
  });

  /* ================= 4. THOUGHT-SCULPTING CLAY (#pg-clay) ================= */
  FS.mount("pg-clay", function (el) {
    var mount = q(el, ".fs-mount");
    var LABELS = ["ELI5 · one sentence", "Simple", "Standard", "Detailed", "Deep technical"];
    mount.innerHTML =
      '<div class="fs-row">' +
        '<input class="fs-input pga-c-input" type="search" placeholder="A topic to sculpt — e.g. black holes, inflation, photosynthesis…" aria-label="Clay topic">' +
        '<button class="fs-btn pga-c-go" type="button">Sculpt it</button>' +
      '</div>' +
      '<div class="fs-row pga-controls pga-c-presets">' +
        ["black holes", "how vaccines work", "quantum computing", "the water cycle"].map(function (t) {
          return '<button type="button" class="fs-chip pga-c-preset">' + FS.esc(t) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="pga-clay-stage pga-clay-l2">' +
        '<div class="pga-clay-sphere" role="slider" tabindex="0" aria-label="Thought sphere — drag up to pull deeper, down to push to ELI5" aria-valuemin="0" aria-valuemax="4" aria-valuenow="2">' +
          '<div class="pga-clay-shine"></div><div class="pga-clay-label">?</div>' +
        "</div>" +
        '<div class="pga-clay-depth">Depth <strong class="pga-c-levelname">' + FS.esc(LABELS[2]) + "</strong> · drag sphere ↑ deeper / ↓ simpler</div>" +
      "</div>" +
      '<input class="fs-slider pga-c-slider" type="range" min="0" max="4" step="1" value="2" aria-label="Explanation depth 0 to 4">' +
      '<div class="fs-row pga-controls pga-c-chips">' +
        LABELS.map(function (label, i) {
          return '<button type="button" class="fs-chip pga-c-chip" data-l="' + i + '">' + i + " · " + FS.esc(label.split(" ·")[0]) + "</button>";
        }).join("") +
      "</div>" +
      '<div class="fs-out pga-c-out">Name a topic and press “Sculpt it”. Nexus AI® writes all five depths at once — then push the sphere in for ELI5 or pull it out for deep technical.</div>' +
      '<p class="fs-note pga-c-status">Levels are cached per topic (this browser), so re-sculpting the same topic is instant and free.</p>';

    var input = q(mount, ".pga-c-input"), goBtn = q(mount, ".pga-c-go"),
        stage = q(mount, ".pga-clay-stage"), sphere = q(mount, ".pga-clay-sphere"),
        sphereLabel = q(mount, ".pga-clay-label"), levelName = q(mount, ".pga-c-levelname"),
        slider = q(mount, ".pga-c-slider"), out = q(mount, ".pga-c-out"),
        status = q(mount, ".pga-c-status"), chips = qa(mount, ".pga-c-chip");

    var level = 2, levelsData = null, topic = "", memCache = {}, fadeTimer = 0;

    function setLevel(n, instant) {
      level = clamp(Math.round(n), 0, 4);
      slider.value = String(level);
      sphere.setAttribute("aria-valuenow", String(level));
      levelName.textContent = LABELS[level];
      stage.className = "pga-clay-stage pga-clay-l" + level;
      chips.forEach(function (chip, i) { chip.classList.toggle("pga-chip-on", i === level); });
      if (!levelsData) return;
      var text = levelsData[level] || "";
      if (instant || FS.reduced) { out.textContent = text; out.style.opacity = "1"; return; }
      out.style.opacity = "0";
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { out.textContent = text; out.style.opacity = "1"; }, 170);
    }

    function cacheGet(key) {
      if (memCache[key]) return memCache[key];
      var store = FS.store.get("nexus2-clay-cache", {});
      return store && store[key] ? store[key] : null;
    }
    function cacheSet(key, levels) {
      memCache[key] = levels;
      var store = FS.store.get("nexus2-clay-cache", {}) || {};
      store[key] = levels;
      var keys = Object.keys(store);
      while (keys.length > 20) delete store[keys.shift()]; /* keep newest 20 topics */
      FS.store.set("nexus2-clay-cache", store);
    }

    function show(topicName, levels, note) {
      topic = topicName; levelsData = levels;
      sphereLabel.textContent = FS.clip(topicName, 26);
      setLevel(2, true);
      status.textContent = note;
    }

    function sculpt() {
      var t = input.value.trim();
      if (!t) { status.textContent = "Type a topic first."; input.focus(); return; }
      var key = t.toLowerCase();
      var cached = cacheGet(key);
      if (cached && Array.isArray(cached) && cached.length === 5) {
        FS.feed("clay", t);
        show(t, cached, "From cache — instant. Drag the sphere or use the slider/chips to change depth.");
        return;
      }
      goBtn.disabled = true; goBtn.textContent = "Sculpting…";
      out.textContent = "Nexus AI® is sculpting “" + t + "” at five depths…";
      status.textContent = "One AI call writes ELI5 → deep technical together.";
      FS.feed("clay", t);
      FS.aiJson({
        system: "You explain topics at five depths. Reply with ONLY JSON: {\"levels\":[\"...\",\"...\",\"...\",\"...\",\"...\"]} where levels[0]=ELI5 in ONE simple sentence, levels[1]=simple short paragraph for a curious beginner, levels[2]=standard clear explanation, levels[3]=detailed with mechanisms and examples, levels[4]=deep technical with precise terminology, numbers and caveats. No markdown headings inside strings.",
        user: "Topic: " + t, task: "standard", maxTokens: 1500
      }).then(function (res) {
        var parsed = FS.parseJson(res && res.text, null);
        var levels = parsed && Array.isArray(parsed.levels) ? parsed.levels : null;
        if (levels && levels.length >= 5 && levels.slice(0, 5).every(function (s) { return typeof s === "string" && s.trim(); })) {
          levels = levels.slice(0, 5);
          cacheSet(key, levels);
          show(t, levels, "Sculpted and cached. Push the sphere down for ELI5, pull it up for deep technical.");
        } else if (res && res.text && res.text.trim()) {
          /* Fallback: single AI text reused at every depth, honestly labelled. */
          var one = res.text.trim();
          show(t, [one, one, one, one, one],
               "Note: Nexus AI® returned one explanation instead of five levels, so every depth shows the same text. Sculpt again to retry.");
        } else {
          out.innerHTML = '<span class="fs-error">No explanation returned — try sculpting again.</span>';
        }
      }).catch(function (e) {
        out.innerHTML = '<span class="fs-error">Sculpting failed: ' + errText(e) + "</span>";
        status.textContent = "AI call failed — nothing cached, safe to retry.";
      }).then(function () { goBtn.disabled = false; goBtn.textContent = "Sculpt it"; });
    }

    goBtn.addEventListener("click", sculpt);
    bindEnter(input, goBtn);
    qa(mount, ".pga-c-preset").forEach(function (chip) {
      chip.addEventListener("click", function () { input.value = chip.textContent; sculpt(); });
    });
    slider.addEventListener("input", function () { setLevel(Number(slider.value)); });
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () { setLevel(Number(chip.dataset.l)); });
    });

    /* Drag vertically on the sphere: up = pull out (deeper), down = push in (ELI5). */
    var dragY = null, dragLevel = 2;
    sphere.addEventListener("pointerdown", function (e) {
      dragY = e.clientY; dragLevel = level;
      sphere.classList.add("pga-clay-grabbed");
      try { sphere.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    sphere.addEventListener("pointermove", function (e) {
      if (dragY === null) return;
      setLevel(dragLevel + Math.round((dragY - e.clientY) / 42));
    });
    function endDrag() { dragY = null; sphere.classList.remove("pga-clay-grabbed"); }
    sphere.addEventListener("pointerup", endDrag);
    sphere.addEventListener("pointercancel", endDrag);
    sphere.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp" || e.key === "ArrowRight") { setLevel(level + 1); e.preventDefault(); }
      if (e.key === "ArrowDown" || e.key === "ArrowLeft") { setLevel(level - 1); e.preventDefault(); }
    });
    setLevel(2, true);
  });
})();

/* 🏙️ Living 3D Memory Worlds (Spatial Search).
   Pseudo-3D canvas: perspective projection, ground grid, sky, fog,
   buildings from REAL search results (POST /api/search — never invented
   URLs), hologram signs, portals to related topics (AI via
   POST /api/flagship/ai-json, local fallback topics otherwise).
   WASD/arrows + drag look + touch joystick. rAF, paused off-screen/hidden. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.RX) return;
  var RX = window.RX;
  var EXAMPLES = ["Roman Empire", "black holes", "electric cars", "ancient Egypt", "jazz history"];
  var MAX_BUILDINGS = 24, WORLD_R = 62, EYE = 2.2;
  var PALETTE = ["#2b3a55", "#3a2b55", "#23404a", "#4a2f3a", "#2f4a3a", "#54452a", "#333a5e", "#402a4a"];

  function mount(el) {
    el.innerHTML =
      '<div class="rx-row">' +
        '<input class="rx-input" id="rx-w-q" type="text" maxlength="300" placeholder="A topic to walk through… (e.g. Roman Empire)" aria-label="World topic">' +
        '<button class="rx-btn" id="rx-w-build" type="button">🏙️ Build world</button>' +
        '<button class="rx-btn ghost" id="rx-w-share" type="button">🔗 Copy share link</button>' +
      '</div>' +
      '<div class="rx-row" style="margin-top:10px" id="rx-w-examples" aria-label="Example worlds"></div>' +
      '<div class="rx-status" id="rx-w-status" role="status"></div>' +
      '<div class="rx-world-stage" id="rx-w-stage">' +
        '<canvas class="rx-world-canvas" id="rx-w-canvas" tabindex="0" aria-label="Walkable pseudo-3D world. Click, then use W A S D or arrow keys to walk, drag to look, E to open the nearest building or portal."></canvas>' +
        '<div class="rx-hud" id="rx-w-hud"></div>' +
        '<canvas class="rx-minimap" id="rx-w-minimap" width="264" height="264" aria-hidden="true"></canvas>' +
        '<div class="rx-joystick" id="rx-w-joy" aria-hidden="true"><i></i></div>' +
        '<button class="rx-prompt" id="rx-w-prompt" type="button" hidden></button>' +
        '<div class="rx-world-panel" id="rx-w-panel" hidden></div>' +
      '</div>' +
      '<div class="rx-trail" id="rx-w-trail"></div>' +
      '<p class="rx-controls-hint">Controls: click the world, then <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows to walk · drag to look · <kbd>Shift</kbd> to sprint · <kbd>E</kbd> or click a building to open it · walk into a glowing portal to jump topics · <kbd>Esc</kbd> closes panels. Touch: left joystick walks, drag looks, tap the prompt.</p>';

    var qEl = el.querySelector("#rx-w-q"), buildBtn = el.querySelector("#rx-w-build"),
        statusEl = el.querySelector("#rx-w-status"), stage = el.querySelector("#rx-w-stage"),
        canvas = el.querySelector("#rx-w-canvas"), ctx = canvas.getContext("2d"),
        minimap = el.querySelector("#rx-w-minimap"), mctx = minimap.getContext("2d"),
        hud = el.querySelector("#rx-w-hud"), promptEl = el.querySelector("#rx-w-prompt"),
        panel = el.querySelector("#rx-w-panel"), trailEl = el.querySelector("#rx-w-trail"),
        joy = el.querySelector("#rx-w-joy"), joyKnob = joy.querySelector("i");

    var topic = "", buildings = [], portals = [], trail = [],
        player = { x: 0, z: 0, angle: 0, pitch: 0 },
        keys = {}, joyVec = { x: 0, y: 0 }, nearest = null,
        hitRects = [], raf = 0, lastT = 0, visible = false, buildToken = 0,
        portalCooldownUntil = 0, lastShareAt = 0, W = 800, H = 480, bobPhase = 0, inFrame = false;

    var exWrap = el.querySelector("#rx-w-examples");
    EXAMPLES.forEach(function (ex) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "rx-chip"; b.textContent = "🏙️ " + ex;
      b.addEventListener("click", function () { qEl.value = ex; build(ex); });
      exWrap.appendChild(b);
    });

    function setStatus(html) { statusEl.innerHTML = html || ""; }

    /* ---------- world construction ---------- */
    function layout(results, related, isFallback) {
      var rnd = RX.seeded(RX.hash(topic));
      buildings = results.slice(0, MAX_BUILDINGS).map(function (r, i) {
        var side = i % 2 === 0 ? -1 : 1;
        var row = Math.floor(i / 2);
        var outer = row >= 6;
        return {
          title: RX.clip(r.title || "Untitled", 90),
          url: /^https?:\/\//i.test(r.url || "") ? r.url : null, /* real URLs only */
          domain: RX.clip(r.domain || "", 60),
          snippet: RX.clip(r.snippet || "", 420),
          fallback: !!r.fallback,
          x: side * (outer ? 26 : 12) + (rnd() - 0.5) * 2,
          z: 16 + (outer ? (row - 6) * 15 + 7 : row * 14) + (rnd() - 0.5) * 2,
          w: 8 + rnd() * 3, d: 8 + rnd() * 3,
          h: 10 + rnd() * 16 + (i === 0 ? 6 : 0),
          color: PALETTE[Math.floor(rnd() * PALETTE.length)],
          seed: Math.floor(rnd() * 1e9)
        };
      });
      var endZ = 16 + Math.ceil(Math.min(buildings.length, 12) / 2) * 14 + 8;
      portals = related.slice(0, 6).map(function (t, i) {
        var spots = [
          { x: 0, z: endZ }, { x: -18, z: endZ - 16 }, { x: 18, z: endZ - 16 },
          { x: -20, z: 6 }, { x: 20, z: 6 }, { x: 0, z: -14 }
        ];
        return { topic: RX.clip(t, 80), x: spots[i].x, z: spots[i].z, hue: [190, 275, 150, 35, 320, 210][i] };
      });
      hud.innerHTML = "<strong>" + RX.esc(topic) + "</strong><br>" +
        buildings.length + " buildings" + (isFallback ? " (fallback monoliths)" : " from real search results") +
        " · " + portals.length + " portals";
      renderTrail();
    }

    function fallbackResults(q) {
      return ["Overview", "History", "Key people", "Science", "Culture", "Future", "Mysteries", "Timeline"]
        .map(function (f) {
          return { title: q + " — " + f, url: null, domain: "", fallback: true,
                   snippet: "Fallback monolith: live search returned nothing usable, so Nexus built this topic facet instead of inventing a website. Open the What-If inside, or search Nexus for real pages." };
        });
    }

    function renderTrail() {
      if (!trail.length) { trailEl.innerHTML = ""; return; }
      trailEl.innerHTML = "🧭 Trail: " + trail.map(function (t, i) {
        return '<button type="button" data-trail="' + i + '">' + RX.esc(t) + "</button>";
      }).join(" → ");
      Array.prototype.forEach.call(trailEl.querySelectorAll("[data-trail]"), function (b) {
        b.addEventListener("click", function () { build(trail[Number(b.dataset.trail)]); });
      });
    }

    function build(q, spawn) {
      q = RX.clip(String(q || "").trim(), 300);
      if (!q) { setStatus('<span class="rx-error">Type a topic first — then walk through it.</span>'); qEl.focus(); return; }
      var token = ++buildToken;
      topic = q; qEl.value = q;
      if (trail[trail.length - 1] !== q) { trail.push(q); trail = trail.slice(-8); }
      player = spawn && isFinite(spawn.x)
        ? { x: RX.clamp(spawn.x, -WORLD_R, WORLD_R), z: RX.clamp(spawn.z, -WORLD_R, WORLD_R), angle: Number(spawn.a) || 0, pitch: 0 }
        : { x: 0, z: 0, angle: 0, pitch: 0 };
      portalCooldownUntil = Date.now() + 2500;
      panel.hidden = true;
      buildBtn.disabled = true;
      setStatus("🏙️ Building “" + RX.esc(q) + "” — fetching real search results and related topics…");
      /* Demo/fallback street immediately; real results replace it. */
      layout(fallbackResults(q), RX.fallbackRelated(q), true);
      startLoop();

      var searchP = RX.withTimeout(RX.search(q), 20000).catch(function () { return null; });
      var relatedP = RX.withTimeout(RX.aiJson({
        system: "Reply with ONLY a JSON array of 6 short related-topic strings for a walkable search world. No markdown.",
        user: "Topic: " + q + "\nGive 6 related topics a curious person would walk into next (varied: history, science, people, future, controversy, fun).",
        maxTokens: 220
      }), 12000).then(function (d) {
        var arr = RX.parseJson(d && d.text, null);
        return Array.isArray(arr) ? arr.filter(function (s) { return typeof s === "string" && s.trim(); }).slice(0, 6) : null;
      }).catch(function () { return null; });

      Promise.all([searchP, relatedP]).then(function (pair) {
        if (token !== buildToken) return;
        var results = (pair[0] || []).filter(function (r) { return r && /^https?:\/\//i.test(r.url || ""); });
        var related = pair[1] && pair[1].length ? pair[1] : RX.fallbackRelated(q);
        if (results.length) {
          layout(results, related, false);
          setStatus("✅ World built from <strong>" + results.length + " real search results</strong>" +
            (pair[1] ? " + AI-suggested portals." : " + fallback portals (AI unavailable).") +
            " Click the world and walk with WASD.");
        } else {
          layout(fallbackResults(q), related, true);
          setStatus("ℹ️ Live search returned nothing usable, so this street is <strong>fallback topic monoliths</strong> — no invented URLs. Portals and What-If still work; try building again.");
        }
        updateShare(true);
      }).then(function () { if (token === buildToken) buildBtn.disabled = false; });
    }

    /* ---------- projection ---------- */
    function project(x, y, z) {
      var dx = x - player.x, dz = z - player.z;
      var sin = Math.sin(player.angle), cos = Math.cos(player.angle);
      var depth = dx * sin + dz * cos;
      var side = dx * cos - dz * sin;
      if (depth < 0.6) return null;
      var focal = W * 0.85;
      var scale = focal / depth;
      var horizon = H * 0.52 + player.pitch * H;
      return { x: W / 2 + side * scale, y: horizon - (y - EYE) * scale, depth: depth, scale: scale };
    }
    function fogMix(hex, depth) {
      var f = Math.exp(-depth / 75); /* 1 = clear, 0 = fog */
      var n = parseInt(hex.slice(1), 16);
      var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
      var fr = 16, fg = 22, fb = 38;
      return "rgb(" + Math.round(fr + (r - fr) * f) + "," + Math.round(fg + (g - fg) * f) + "," + Math.round(fb + (b - fb) * f) + ")";
    }
    function poly(points, fill) {
      ctx.beginPath();
      points.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }

    function drawSky(now) {
      var g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
      g.addColorStop(0, "#070b1a"); g.addColorStop(0.7, "#12203d"); g.addColorStop(1, "#1d2f4d");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var rnd = RX.seeded(42);
      for (var i = 0; i < 110; i++) {
        var sx = ((rnd() - player.angle / (Math.PI * 2)) % 1 + 1) % 1 * W;
        var sy = rnd() * H * 0.42;
        var tw = RX.reduced ? 0.75 : 0.55 + 0.45 * Math.sin(now / 700 + i);
        ctx.fillStyle = "rgba(220,232,255," + (0.35 * tw).toFixed(3) + ")";
        ctx.fillRect(sx, sy, 2, 2);
      }
      var moonX = W * 0.82 - Math.sin(player.angle) * 60, moonY = H * 0.14 + player.pitch * H * 0.5;
      ctx.beginPath(); ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
      ctx.fillStyle = "#e8eefc"; ctx.fill();
      ctx.beginPath(); ctx.arc(moonX + 10, moonY - 5, 20, 0, Math.PI * 2);
      ctx.fillStyle = "#0b1428"; ctx.fill();
    }

    function drawGround() {
      var horizon = H * 0.52 + player.pitch * H;
      var g = ctx.createLinearGradient(0, horizon, 0, H);
      g.addColorStop(0, "#16233c"); g.addColorStop(1, "#0a0f1c");
      ctx.fillStyle = g; ctx.fillRect(0, Math.max(0, horizon), W, H);
      ctx.lineWidth = 1;
      for (var c = -66; c <= 66; c += 6) {
        [[c, -66, c, 66], [-66, c, 66, c]].forEach(function (ln) {
          ctx.beginPath();
          var started = false;
          for (var s = 0; s <= 24; s++) {
            var t = s / 24;
            var p = project(ln[0] + (ln[2] - ln[0]) * t, 0, ln[1] + (ln[3] - ln[1]) * t);
            if (!p) { started = false; continue; }
            if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
          }
          ctx.strokeStyle = "rgba(80,160,255,0.20)"; ctx.stroke();
        });
      }
      /* avenue center line */
      ctx.beginPath();
      var started2 = false;
      for (var z = -16; z <= 110; z += 4) {
        var p2 = project(0, 0.02, z);
        if (!p2) { started2 = false; continue; }
        if (!started2) { ctx.moveTo(p2.x, p2.y); started2 = true; } else ctx.lineTo(p2.x, p2.y);
      }
      ctx.strokeStyle = "rgba(251,191,36,0.5)"; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
    }

    function drawBuilding(b, now) {
      var hw = b.w / 2, hd = b.d / 2;
      var corners = [
        [b.x - hw, b.z - hd], [b.x + hw, b.z - hd], [b.x + hw, b.z + hd], [b.x - hw, b.z + hd]
      ];
      var faces = [
        { pts: [0, 1], shade: 0.82 }, { pts: [1, 2], shade: 1.0 },
        { pts: [2, 3], shade: 0.68 }, { pts: [3, 0], shade: 0.92 }
      ];
      var drawn = [];
      faces.forEach(function (f) {
        var a = corners[f.pts[0]], c = corners[f.pts[1]];
        var p1 = project(a[0], 0, a[1]), p2 = project(c[0], 0, c[1]),
            p3 = project(c[0], b.h, c[1]), p4 = project(a[0], b.h, a[1]);
        if (!p1 || !p2 || !p3 || !p4) return;
        var midDepth = (p1.depth + p2.depth) / 2;
        /* skip faces pointing away: visible faces wind negative in screen
           coords (y down): bottom-left -> bottom-right -> top-left */
        var area = (p2.x - p1.x) * (p4.y - p1.y) - (p4.x - p1.x) * (p2.y - p1.y);
        if (area >= 0) return;
        drawn.push({ p1: p1, p2: p2, p3: p3, p4: p4, shade: f.shade, depth: midDepth });
      });
      drawn.forEach(function (f) {
        var base = fogMix(b.color, f.depth);
        poly([f.p1, f.p2, f.p3, f.p4], base);
        ctx.fillStyle = "rgba(0,0,0," + (1 - f.shade).toFixed(2) + ")";
        ctx.beginPath();
        [f.p1, f.p2, f.p3, f.p4].forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
        ctx.closePath(); ctx.fill();
        /* lit windows, bilinear on the face, capped */
        if (f.depth < 58) {
          var rnd = RX.seeded(b.seed + Math.round(f.shade * 100));
          var cols = 4, rows = Math.min(9, Math.max(3, Math.round(b.h / 3)));
          for (var cx = 0; cx < cols; cx++) for (var cy = 0; cy < rows; cy++) {
            if (rnd() < 0.45) continue;
            var u = (cx + 0.5) / cols, v = (cy + 0.5) / rows;
            var wx = (f.p1.x * (1 - u) + f.p2.x * u) * (1 - v) + (f.p4.x * (1 - u) + f.p3.x * u) * v;
            var wy = (f.p1.y * (1 - u) + f.p2.y * u) * (1 - v) + (f.p4.y * (1 - u) + f.p3.y * u) * v;
            var ws = Math.max(1.5, f.p1.scale * 0.28);
            ctx.fillStyle = "rgba(255,214,120," + (0.75 * Math.exp(-f.depth / 70)).toFixed(2) + ")";
            ctx.fillRect(wx - ws / 2, wy - ws / 2, ws, ws * 1.3);
          }
        }
      });
      /* roof */
      var roof = corners.map(function (c) { return project(c[0], b.h, c[1]); });
      if (roof.every(Boolean)) poly(roof, fogMix("#1c2739", roof[0].depth));
      /* hologram sign */
      var top = project(b.x, b.h + 2.4, b.z);
      if (top && top.depth < 85) {
        var bw = RX.clamp(top.scale * 7.5, 54, 250), bh = bw * 0.34;
        var bx = top.x - bw / 2, by = top.y - bh;
        var alpha = RX.clamp(1.15 - top.depth / 85, 0.18, 0.92);
        ctx.fillStyle = "rgba(10,30,48," + (alpha * 0.82).toFixed(2) + ")";
        ctx.strokeStyle = "rgba(34,211,238," + alpha.toFixed(2) + ")";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(190,242,255," + alpha.toFixed(2) + ")";
        ctx.font = "bold " + RX.clamp(bw / 13, 9, 15) + "px Arial";
        ctx.textAlign = "center";
        wrapText(b.title, top.x, by + bh * 0.38, bw - 12, RX.clamp(bw / 11, 11, 18), 2);
        if (b.domain) {
          ctx.font = RX.clamp(bw / 16, 8, 12) + "px Arial";
          ctx.fillStyle = "rgba(120,220,255," + alpha.toFixed(2) + ")";
          ctx.fillText(RX.clip(b.domain, 34), top.x, by + bh - 6);
        }
        ctx.textAlign = "left";
        hitRects.push({ x: bx, y: by, w: bw, h: bh, kind: "building", ref: b, depth: top.depth });
      }
      var baseP = project(b.x, 0, b.z);
      if (baseP) hitRects.push({ x: baseP.x - baseP.scale * hw, y: baseP.y - baseP.scale * b.h, w: baseP.scale * b.w, h: baseP.scale * b.h, kind: "building", ref: b, depth: baseP.depth });
    }

    function wrapText(text, cx, y, maxW, lineH, maxLines) {
      var words = String(text).split(/\s+/), lines = [], line = "";
      words.forEach(function (w) {
        if (ctx.measureText(line + " " + w).width > maxW && line) { lines.push(line); line = w; }
        else line = line ? line + " " + w : w;
      });
      if (line) lines.push(line);
      lines.slice(0, maxLines).forEach(function (l, i) {
        ctx.fillText(i === maxLines - 1 && lines.length > maxLines ? RX.clip(l, 40) + "…" : l, cx, y + i * lineH);
      });
    }

    function drawPortal(p, now) {
      var c = project(p.x, 3.4, p.z);
      if (!c || c.depth > 95) return;
      var rx = RX.clamp(c.scale * 2.1, 8, 190), ry = rx * 1.55;
      var alpha = RX.clamp(1.2 - c.depth / 95, 0.2, 1);
      var spin = RX.reduced ? 0 : now / 900;
      for (var ring = 0; ring < 3; ring++) {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, rx * (1 - ring * 0.18), ry * (1 - ring * 0.18), 0, spin + ring, spin + ring + Math.PI * 1.55);
        ctx.strokeStyle = "hsla(" + p.hue + ",95%," + (62 + ring * 8) + "%," + (alpha * (0.95 - ring * 0.25)).toFixed(2) + ")";
        ctx.lineWidth = Math.max(1.5, rx * 0.07);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = "hsla(" + p.hue + ",90%,55%," + (alpha * 0.16).toFixed(2) + ")"; ctx.fill();
      ctx.font = "bold " + RX.clamp(rx / 4.4, 10, 17) + "px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "hsla(" + p.hue + ",95%,82%," + alpha.toFixed(2) + ")";
      ctx.fillText("🌀 " + RX.clip(p.topic, 34), c.x, c.y - ry - 10);
      ctx.textAlign = "left";
      hitRects.push({ x: c.x - rx, y: c.y - ry, w: rx * 2, h: ry * 2, kind: "portal", ref: p, depth: c.depth });
    }

    function drawMinimap() {
      var S = minimap.width, scale = S / (WORLD_R * 2 + 16);
      mctx.clearRect(0, 0, S, S);
      mctx.fillStyle = "rgba(10,16,30,0.9)"; mctx.fillRect(0, 0, S, S);
      function mx(x) { return S / 2 + x * scale; }
      function mz(z) { return S / 2 - z * scale; }
      mctx.fillStyle = "#78b2ff";
      buildings.forEach(function (b) { mctx.fillRect(mx(b.x) - 3, mz(b.z) - 3, 6, 6); });
      portals.forEach(function (p) {
        mctx.beginPath(); mctx.arc(mx(p.x), mz(p.z), 5, 0, Math.PI * 2);
        mctx.strokeStyle = "hsl(" + p.hue + ",95%,65%)"; mctx.lineWidth = 2; mctx.stroke();
      });
      mctx.save();
      mctx.translate(mx(player.x), mz(player.z));
      mctx.rotate(player.angle);
      mctx.beginPath(); mctx.moveTo(0, -9); mctx.lineTo(6, 7); mctx.lineTo(-6, 7); mctx.closePath();
      mctx.fillStyle = "#fbbf24"; mctx.fill();
      mctx.restore();
    }

    /* ---------- movement / interaction ---------- */
    function collide() {
      buildings.forEach(function (b) {
        var hw = b.w / 2 + 0.8, hd = b.d / 2 + 0.8;
        var dx = player.x - b.x, dz = player.z - b.z;
        if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
          if (hw - Math.abs(dx) < hd - Math.abs(dz)) player.x = b.x + (dx >= 0 ? hw : -hw);
          else player.z = b.z + (dz >= 0 ? hd : -hd);
        }
      });
      player.x = RX.clamp(player.x, -WORLD_R, WORLD_R);
      player.z = RX.clamp(player.z, -WORLD_R, WORLD_R);
    }

    function update(dt) {
      var fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joyVec.y;
      var strafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + joyVec.x;
      var turn = (keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0);
      player.angle += turn * dt * 1.9;
      var mag = Math.hypot(fwd, strafe);
      if (mag > 0.01) {
        var speed = (keys.shift ? 16 : 9) * Math.min(1, mag);
        var sin = Math.sin(player.angle), cos = Math.cos(player.angle);
        player.x += ((sin * fwd + cos * strafe) / (mag || 1)) * speed * dt;
        player.z += ((cos * fwd - sin * strafe) / (mag || 1)) * speed * dt;
        bobPhase += dt * (RX.reduced ? 0 : 7);
        collide();
        if (Date.now() - lastShareAt > 900) updateShare();
      }
      /* nearest interactable */
      nearest = null;
      portals.forEach(function (p) {
        var d = Math.hypot(player.x - p.x, player.z - p.z);
        if (d < 8 && (!nearest || d < nearest.d)) nearest = { kind: "portal", ref: p, d: d };
        if (d < 2.4 && Date.now() > portalCooldownUntil) build(p.topic); /* walk-through portal */
      });
      buildings.forEach(function (b) {
        var d = Math.hypot(player.x - b.x, player.z - b.z) - Math.max(b.w, b.d) / 2;
        if (d < 7 && (!nearest || d < nearest.d)) nearest = { kind: "building", ref: b, d: d };
      });
      if (nearest) {
        promptEl.hidden = false;
        promptEl.textContent = nearest.kind === "portal"
          ? "🌀 Portal to “" + nearest.ref.topic + "” — walk in, or press E / tap"
          : "🏢 " + RX.clip(nearest.ref.title, 52) + " — press E / tap to open";
      } else promptEl.hidden = true;
    }

    function openBuilding(b) {
      panel.hidden = false;
      panel.innerHTML =
        '<button class="rx-close" type="button" aria-label="Close">✕</button>' +
        "<h3>" + RX.esc(b.title) + "</h3>" +
        '<div class="rx-domain">' + (b.url ? RX.esc(b.domain || b.url) : "fallback monolith — no website invented") + "</div>" +
        "<p>" + RX.esc(b.snippet || "No summary came back with this result.") + "</p>" +
        '<div class="rx-row">' +
          (b.url ? '<button class="rx-btn small" data-act="site" type="button">↗ Open site</button>' : '<button class="rx-btn small" data-act="search" type="button">🔍 Search Nexus</button>') +
          '<button class="rx-btn ghost small" data-act="whatif" type="button">🦋 Open What-If inside</button>' +
        "</div>";
      panel.querySelector(".rx-close").addEventListener("click", function () { panel.hidden = true; canvas.focus(); });
      var site = panel.querySelector('[data-act="site"]');
      if (site) site.addEventListener("click", function () { window.open(b.url, "_blank", "noopener"); });
      var search = panel.querySelector('[data-act="search"]');
      if (search) search.addEventListener("click", function () { window.open("/?q=" + encodeURIComponent(b.title), "_blank", "noopener"); });
      panel.querySelector('[data-act="whatif"]').addEventListener("click", function () {
        panel.hidden = true;
        RX.openButterfly("What if: " + RX.clip(b.title, 120) + " (" + topic + ")");
      });
    }
    function activateNearest() {
      if (!nearest) return;
      if (nearest.kind === "portal") build(nearest.ref.topic);
      else openBuilding(nearest.ref);
    }
    promptEl.addEventListener("click", activateNearest);

    function shareParams() {
      return { mode: "world", q: topic,
               x: Math.round(player.x * 10) / 10, z: Math.round(player.z * 10) / 10,
               a: Math.round(player.angle * 1000) / 1000 };
    }
    function updateShare(force) {
      if (!topic) return;
      lastShareAt = Date.now();
      RX.replaceParams(shareParams());
    }
    el.querySelector("#rx-w-share").addEventListener("click", function () {
      if (!topic) { setStatus("Build a world first, then share your exact street corner."); return; }
      var url = RX.shareUrl(shareParams());
      RX.copy(url).then(function () { setStatus("🔗 Share link copied — it opens this world at your exact position: " + RX.esc(url)); })
        .catch(function () { setStatus("🔗 Copy this share link: " + RX.esc(url)); });
    });
    buildBtn.addEventListener("click", function () { build(qEl.value); canvas.focus(); });
    qEl.addEventListener("keydown", function (e) { if (e.key === "Enter") { build(qEl.value); canvas.focus(); } });
    RX._worldBuild = function (t) { build(t); };

    /* keys — only while the world has focus, never while typing */
    canvas.addEventListener("keydown", function (e) {
      var k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].indexOf(k) >= 0) e.preventDefault();
      if (k === "e") { activateNearest(); return; }
      if (k === "escape") { panel.hidden = true; return; }
      keys[k] = true; if (e.shiftKey) keys.shift = true;
    });
    canvas.addEventListener("keyup", function (e) {
      keys[e.key.toLowerCase()] = false;
      if (!e.shiftKey) keys.shift = false;
    });
    canvas.addEventListener("blur", function () { keys = {}; });

    /* drag look + click-to-open */
    var drag = null;
    canvas.addEventListener("pointerdown", function (e) {
      canvas.focus();
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      player.angle += dx * 0.005;
      player.pitch = RX.clamp(player.pitch - dy * 0.0022, -0.32, 0.32);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    canvas.addEventListener("pointerup", function (e) {
      var wasClick = drag && drag.moved < 6;
      drag = null;
      if (!wasClick) { updateShare(); return; }
      var rect = canvas.getBoundingClientRect();
      var cx = e.clientX - rect.left, cy = e.clientY - rect.top;
      var hit = hitRects.filter(function (r) { return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h; })
        .sort(function (a, b) { return a.depth - b.depth; })[0];
      if (hit) { if (hit.kind === "portal") build(hit.ref.topic); else openBuilding(hit.ref); }
      else activateNearest();
    });

    /* touch joystick */
    var joyId = null;
    function joyMove(e) {
      var r = joy.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      var m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      joyVec = { x: dx, y: dy };
      joyKnob.style.transform = "translate(calc(-50% + " + dx * 32 + "px), calc(-50% + " + dy * 32 + "px))";
    }
    joy.addEventListener("pointerdown", function (e) { joyId = e.pointerId; joy.setPointerCapture(joyId); joyMove(e); e.preventDefault(); });
    joy.addEventListener("pointermove", function (e) { if (e.pointerId === joyId) joyMove(e); });
    function joyEnd(e) {
      if (e.pointerId !== joyId) return;
      joyId = null; joyVec = { x: 0, y: 0 };
      joyKnob.style.transform = "translate(-50%,-50%)";
      updateShare();
    }
    joy.addEventListener("pointerup", joyEnd);
    joy.addEventListener("pointercancel", joyEnd);

    /* ---------- render loop (lazy, paused when hidden/off-screen) ---------- */
    function resize() {
      var dpr = Math.min(1.5, window.devicePixelRatio || 1);
      W = canvas.clientWidth || 800; H = canvas.clientHeight || 480;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
    window.addEventListener("resize", resize);
    resize();

    function frame(now) {
      raf = 0; inFrame = true;
      if (!visible || document.hidden) { inFrame = false; return; } /* pause when tab hidden / off-screen */
      var dt = Math.min(0.05, (now - lastT) / 1000 || 0.016);
      lastT = now;
      update(dt);
      hitRects = [];
      var savedPitch = player.pitch;
      if (!RX.reduced) player.pitch += Math.sin(bobPhase) * 0.004;
      drawSky(now);
      drawGround();
      var objects = buildings.map(function (b) { return { kind: "b", ref: b, d: Math.hypot(b.x - player.x, b.z - player.z) }; })
        .concat(portals.map(function (p) { return { kind: "p", ref: p, d: Math.hypot(p.x - player.x, p.z - player.z) }; }))
        .sort(function (a, b) { return b.d - a.d; }); /* painter's algorithm */
      objects.forEach(function (o) { if (o.kind === "b") drawBuilding(o.ref, now); else drawPortal(o.ref, now); });
      /* fog wash near horizon */
      var horizon = H * 0.52 + player.pitch * H;
      var fg = ctx.createLinearGradient(0, horizon - H * 0.16, 0, horizon + H * 0.2);
      fg.addColorStop(0, "rgba(22,34,56,0)"); fg.addColorStop(0.55, "rgba(22,34,56,0.35)"); fg.addColorStop(1, "rgba(22,34,56,0)");
      ctx.fillStyle = fg; ctx.fillRect(0, horizon - H * 0.16, W, H * 0.36);
      /* crosshair */
      ctx.strokeStyle = "rgba(232,234,237,0.65)"; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 9, H / 2); ctx.lineTo(W / 2 + 9, H / 2);
      ctx.moveTo(W / 2, H / 2 - 9); ctx.lineTo(W / 2, H / 2 + 9);
      ctx.stroke();
      player.pitch = savedPitch;
      drawMinimap();
      inFrame = false;
      raf = requestAnimationFrame(frame);
    }
    function startLoop() {
      if (!raf && !inFrame && visible && !document.hidden) { lastT = performance.now(); raf = requestAnimationFrame(frame); }
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries.some(function (e) { return e.isIntersecting; });
        if (visible) { resize(); startLoop(); }
      }, { rootMargin: "120px" }).observe(stage);
    } else visible = true;
    document.addEventListener("visibilitychange", function () { if (!document.hidden) startLoop(); });

    /* Boot: share link (?mode=world&q=&x=&z=&a=) or a no-network demo street. */
    var q0 = RX.param("q"), mode = RX.param("mode");
    if (q0 && mode === "world") {
      build(q0, { x: parseFloat(RX.param("x")), z: parseFloat(RX.param("z")), a: parseFloat(RX.param("a")) });
    } else {
      topic = q0 || EXAMPLES[0];
      qEl.value = topic;
      trail = [topic];
      layout(fallbackResults(topic), RX.fallbackRelated(topic), true);
      setStatus("👆 A demo street of fallback monoliths is live — press <strong>Build world</strong> to replace it with real search-result buildings. WASD works already: click the world first.");
      startLoop();
    }
  }

  function go() {
    var el = document.getElementById("rx-world-mount");
    if (el && !el.dataset.rxMounted) { el.dataset.rxMounted = "1"; mount(el); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();

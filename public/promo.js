/* Why Nexus promo: animated in-browser reels (lazy, pausable,
   reduced-motion aware), counters, and the /promo.mp4 video slot.
   If no promo.mp4 exists yet, the animated fallback stays — never broken. */
(function () {
  "use strict";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- video slot ---------- */
  var video = document.getElementById("promoVideo");
  var fallback = document.getElementById("promoVideoFallback");
  var note = document.getElementById("promoVideoNote");
  if (video) {
    video.addEventListener("error", function () {
      video.hidden = true;
      if (fallback) fallback.style.display = "";
      if (note) note.textContent = "Animated preview reels below — each one deep-links to the real feature.";
    }, true);
    fetch("/promo.mp4", { method: "HEAD" }).then(function (r) {
      var ct = (r.headers && r.headers.get && r.headers.get("content-type")) || "";
      if (r.ok && /video|octet-stream/i.test(ct)) {
        if (!video.getAttribute("src")) video.src = "/promo.mp4";
        video.hidden = false;
        if (fallback) fallback.style.display = "none";
        if (note) note.textContent = "▶ Nexus, the movie — press play / unmute. Reels below deep-link to the real features.";
        video.muted = true;
        var p = video.play && video.play();
        if (p && p.catch) p.catch(function () { /* autoplay blocked: poster + controls still play on tap */ });
      } else {
        video.hidden = true;
        if (fallback) fallback.style.display = "";
      }
    }).catch(function () { /* offline etc: poster/controls stay, tap to play */ });
  }

  /* ---------- counters ---------- */
  var counters = document.querySelectorAll("[data-count]");
  function countUp(el) {
    var target = +el.dataset.count;
    var suffix = el.dataset.suffix != null ? el.dataset.suffix : "+";
    if (reduced) { el.textContent = target.toLocaleString() + suffix; return; }
    var t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 1300);
      el.textContent = Math.round(target * k).toLocaleString() + (k === 1 ? suffix : "");
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  if ("IntersectionObserver" in window) {
    var cio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { cio.unobserve(e.target); countUp(e.target); } });
    }, { rootMargin: "120px" });
    counters.forEach(function (el) { cio.observe(el); });
  } else counters.forEach(countUp);

  /* ---------- animated reels ---------- */
  var COLORS = ["#8ab4f8", "#f28b82", "#fdd663", "#81c995", "#c58af9", "#78d9ec"];
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function particles(n, w, h) {
    var out = [];
    for (var i = 0; i < n; i++) out.push({ x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 1.4, vy: (Math.random() - 0.5) * 1.4,
      r: 2 + Math.random() * 4, c: COLORS[i % COLORS.length], a: Math.random() * Math.PI * 2 });
    return out;
  }
  var DRAW = {
    secrets: function (g, w, h, t, ps) {
      var word = "OPENSESAME", shown = Math.floor((t / 260) % (word.length + 6));
      g.font = "800 44px Consolas,monospace"; g.textAlign = "center";
      g.fillStyle = "#fdd663";
      g.fillText(word.slice(0, Math.min(shown, word.length)) + (shown <= word.length ? "▌" : ""), w / 2, h / 2 - 10);
      g.font = "600 19px system-ui"; g.fillStyle = "#a9bedd";
      g.fillText("132 secrets hidden across Nexus ", w / 2, h / 2 + 34);
      ps.forEach(function (p) { p.y -= 0.5; if (p.y < -6) p.y = h + 6;
        g.globalAlpha = 0.75; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); });
      g.globalAlpha = 1;
    },
    gravity: function (g, w, h, t, ps) {
      var cx = w / 2, cy = h / 2;
      var grad = g.createRadialGradient(cx, cy, 4, cx, cy, 60);
      grad.addColorStop(0, "#fdd663"); grad.addColorStop(1, "rgba(253,214,99,0)");
      g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.fill();
      g.fillStyle = "#fdd663"; g.beginPath(); g.arc(cx, cy, 17, 0, 7); g.fill();
      ps.forEach(function (p, i) {
        var orbit = 46 + (i % 5) * 26, sp = 0.0016 - (i % 5) * 0.00022;
        var a = p.a + t * sp, x = cx + Math.cos(a) * orbit * 1.55, y = cy + Math.sin(a) * orbit * 0.62;
        g.strokeStyle = "rgba(138,180,248,.22)"; g.beginPath(); g.ellipse(cx, cy, orbit * 1.55, orbit * 0.62, 0, 0, 7); g.stroke();
        g.fillStyle = p.c; g.beginPath(); g.arc(x, y, p.r + 2.5, 0, 7); g.fill();
      });
    },
    worlds: function (g, w, h, t) {
      var horizon = h * 0.62;
      g.fillStyle = "#0a1a30"; g.fillRect(0, horizon, w, h - horizon);
      for (var i = 0; i < 9; i++) {
        var bw = 46 + (i * 37) % 40, bh = 70 + ((i * 53) % 120) + Math.sin(t / 700 + i) * 5;
        var x = 18 + i * (w - 36) / 9;
        g.fillStyle = ["#12294d", "#1a2f57", "#251a4d"][i % 3];
        g.fillRect(x, horizon - bh, bw, bh);
        g.fillStyle = "#fdd663";
        for (var wy = horizon - bh + 10; wy < horizon - 12; wy += 16)
          for (var wx = x + 7; wx < x + bw - 8; wx += 14)
            if ((wx * 7 + wy * 13 + i) % 3) { g.globalAlpha = 0.55 + 0.45 * Math.sin(t / 400 + wx); g.fillRect(wx, wy, 6, 8); }
        g.globalAlpha = 1;
      }
      g.fillStyle = "#8ab4f8"; g.font = "700 19px system-ui"; g.textAlign = "center";
      g.fillText("walk inside your search ", w / 2, h - 22);
    },
    builder: function (g, w, h, t) {
      var labels = ["\"a tip calculator\"", "building…", "your app is ready"];
      var phase = Math.floor(t / 1500) % 3;
      g.textAlign = "center"; g.font = "700 25px system-ui"; g.fillStyle = "#e8f0fe";
      g.fillText(labels[phase], w / 2, 62);
      for (var i = 0; i < 6; i++) {
        var appear = Math.min(1, Math.max(0, ((t % 4500) / 4500) * 8 - i));
        var bw = 150, bh = 44, x = w / 2 - bw / 2 + (i % 2 ? 86 : -86), y = 96 + Math.floor(i / 2) * 62;
        g.globalAlpha = appear; g.fillStyle = COLORS[i % COLORS.length];
        rr(g, x, y, bw, bh, 10); g.fill();
        g.globalAlpha = appear * 0.9; g.fillStyle = "#081020"; g.font = "800 16px system-ui";
        g.fillText(["input", "button", "chart", "list", "timer", "share"][i], x + bw / 2, y + 28);
      }
      g.globalAlpha = 1;
    },
    debate: function (g, w, h, t) {
      var swing = Math.sin(t / 650);
      g.textAlign = "center"; g.font = "800 30px system-ui";
      g.fillStyle = "#8ab4f8"; g.fillText("FOR", w * 0.26, 66);
      g.fillStyle = "#f28b82"; g.fillText("AGAINST", w * 0.74, 66);
      [[0.26, "#8ab4f8", 0.5 + swing * 0.28], [0.74, "#f28b82", 0.5 - swing * 0.28]].forEach(function (s) {
        var bh = 60 + s[2] * 150;
        g.fillStyle = s[1]; rr(g, w * s[0] - 62, h - 60 - bh, 124, bh, 10); g.fill();
        g.fillStyle = "#081020"; g.font = "800 21px system-ui";
        g.fillText(Math.round(s[2] * 100) + "%", w * s[0], h - 74 - bh + 34);
      });
      g.fillStyle = "#fdd663"; g.font = "800 24px system-ui"; g.fillText("VS ", w / 2, h / 2);
    },
    facility: function (g, w, h, t, ps) {
      var cx = w / 2, cy = h / 2;
      for (var i = 7; i >= 1; i--) {
        var k = ((i / 7) + (t / 2600) % (1 / 7)) % 1;
        var rw = 30 + k * (w * 0.62), rh = 18 + k * (h * 0.62);
        g.strokeStyle = "rgba(138,180,248," + (0.15 + k * 0.7) + ")"; g.lineWidth = 2.5;
        g.strokeRect(cx - rw / 2, cy - rh / 2, rw, rh);
      }
      g.fillStyle = "#fdd663"; g.font = "800 25px system-ui"; g.textAlign = "center";
      g.fillText("NEXUS FACILITY", cx, cy + 8);
      ps.forEach(function (p) { g.globalAlpha = 0.6; g.fillStyle = p.c;
        g.beginPath(); g.arc(p.x, (p.y + t * 0.02) % h, 1.8, 0, 7); g.fill(); });
      g.globalAlpha = 1;
    },
    earth: function (g, w, h, t, ps) {
      var cx = w / 2, cy = h / 2, R = 118;
      var grad = g.createRadialGradient(cx - 40, cy - 46, 10, cx, cy, R);
      grad.addColorStop(0, "#7dd3fc"); grad.addColorStop(0.55, "#2563eb");
      grad.addColorStop(1, "#0b1e4b");
      g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
      g.fillStyle = "rgba(74,222,128,.85)";
      for (var i = 0; i < 7; i++) {
        var lx = cx + Math.sin(t / 1600 + i * 1.9) * R * 0.72;
        var ly = cy + Math.cos(i * 2.4) * R * 0.55;
        g.beginPath(); g.ellipse(lx, ly, 34 - i * 2, 20 - i, i, 0, 7); g.fill();
      }
      g.fillStyle = "rgba(2,6,23,.55)";
      g.beginPath(); g.ellipse(cx + R * 0.62, cy, R * 0.72, R, 0, 0, 7); g.fill();
      g.fillStyle = "#fde68a";
      ps.forEach(function (p, j) {
        var nx = cx + ((p.x + t * 0.012) % (R * 1.1)) + R * 0.08;
        if (nx < cx + R && j % 2 === 0) { g.globalAlpha = 0.9;
          g.beginPath(); g.arc(nx, cy - R + (p.y % (R * 2)), 1.7, 0, 7); g.fill(); }
      });
      g.globalAlpha = 1; g.restore();
      g.strokeStyle = "rgba(125,211,252,.8)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(cx, cy, R * 1.45, R * 0.42, -0.32, 0, 7); g.stroke();
      var a = t / 900;
      g.fillStyle = "#fdd663";
      g.beginPath(); g.arc(cx + Math.cos(a) * R * 1.45, cy + Math.sin(a) * R * 0.42 - Math.cos(a) * 18, 6, 0, 7); g.fill();
      g.fillStyle = "#a9bedd"; g.font = "700 18px system-ui"; g.textAlign = "center";
      g.fillText("3D Earth · night lights · live GPS", cx, h - 20);
    },
    racer: function (g, w, h, t) {
      var horizon = h * 0.42, cx = w / 2 + Math.sin(t / 900) * 46;
      g.fillStyle = "#0d2417"; g.fillRect(0, horizon, w, h - horizon);
      g.fillStyle = "#1c2433";
      g.beginPath(); g.moveTo(cx - 26, horizon); g.lineTo(cx + 26, horizon);
      g.lineTo(cx + w * 0.34, h); g.lineTo(cx - w * 0.34, h); g.closePath(); g.fill();
      g.fillStyle = "#fdd663";
      for (var i = 0; i < 6; i++) {
        var k = ((i / 6) + (t / 620) % (1 / 6)) % 1;
        var y = horizon + k * k * (h - horizon), ww = 3 + k * 13;
        g.fillRect(cx - ww / 2, y, ww, 4 + k * 20);
      }
      var carX = cx + Math.sin(t / 700) * 52, carY = h - 66;
      g.font = "52px system-ui"; g.textAlign = "center"; g.fillText("", carX, carY);
      g.fillStyle = "#e8f0fe"; g.font = "800 20px system-ui";
      g.fillText((168 + Math.round(Math.sin(t / 500) * 22)) + " km/h", w - 82, 42);
    },
    butterfly: function (g, w, h, t) {
      g.lineWidth = 3;
      for (var b = 0; b < 4; b++) {
        g.strokeStyle = COLORS[b]; g.beginPath();
        for (var x = 0; x <= w; x += 8) {
          var k = x / w;
          var y = h / 2 + Math.sin(k * (3 + b) + t / 700 + b * 1.7) * (14 + k * (34 + b * 20)) * (0.3 + k);
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      var fx = (t * 0.09) % (w + 80) - 40, fy = h / 2 + Math.sin(t / 420) * 54;
      g.font = "40px system-ui"; g.textAlign = "center"; g.fillText("", fx, fy);
      g.fillStyle = "#a9bedd"; g.font = "600 17px system-ui";
      g.fillText("one small change → a whole new timeline", w / 2, h - 20);
    }
  };

  document.querySelectorAll("canvas[data-reel]").forEach(function (canvas) {
    var type = canvas.dataset.reel;
    var draw = DRAW[type]; if (!draw) return;
    var g = canvas.getContext("2d");
    var w = canvas.width, h = canvas.height;
    var ps = particles(26, w, h);
    var playing = true, visible = false, raf = null; /* autoplay (muted canvas) when in view */
    var reelEl = canvas.closest ? canvas.closest(".promo-reel") : null;
    var btn = reelEl ? reelEl.querySelector(".promo-play") : null;
    function frame(t) {
      g.clearRect(0, 0, w, h);
      var bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#071426"); bg.addColorStop(1, "#120b2a");
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      try { draw(g, w, h, t, ps); } catch (e) {
        g.fillStyle = "#e8f0fe"; g.font = "800 24px system-ui"; g.textAlign = "center";
        g.fillText("▶ Nexus promo reel", w / 2, h / 2);
      }
      /* reels are clean: no watermark (credit lives in the main movie only) */
      if (playing && visible) raf = requestAnimationFrame(frame);
      else raf = null;
    }
    function kick() { if (playing && visible && !raf) raf = requestAnimationFrame(frame); }
    function still() { frame(1400); } /* one composed frame when paused/reduced */
    function syncBtn() {
      if (!btn) return;
      btn.textContent = playing ? "⏸ Pause" : "▶ Play";
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      btn.setAttribute("aria-label", (playing ? "Pause " : "Play ") + type + " promo reel");
    }
    function toggle() {
      playing = !playing;
      syncBtn();
      if (playing) {
        var r = canvas.getBoundingClientRect();
        visible = r.bottom > 0 && r.top < (window.innerHeight || 800);
        if (!visible) visible = true; /* user pressed play: always run */
        kick();
      } else if (raf) { cancelAnimationFrame(raf); raf = null; still(); }
    }
    syncBtn();
    if (btn) btn.addEventListener("click", toggle);
    canvas.setAttribute("tabindex", "0");
    canvas.setAttribute("role", "button");
    canvas.setAttribute("aria-label", "Toggle " + type + " promo reel play or pause");
    canvas.title = "Click to play / pause";
    canvas.addEventListener("click", toggle);
    canvas.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
    still(); /* composed first frame immediately — never blank */
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) { if (playing) kick(); else still(); }
      }, { rootMargin: "120px", threshold: 0.05 }).observe(canvas);
    } else { visible = true; if (playing) kick(); else still(); }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = null; }
      else kick();
    });
  });
})();

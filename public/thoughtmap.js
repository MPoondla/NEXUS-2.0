/* 🧠 4D Thought-Map Search
   3D concept graph projected to canvas (drag rotate, scroll/pinch zoom)
   + 4th dimension = time slider that morphs node emphasis past→future. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var canvas = $("#tmCanvas"), ctx = canvas.getContext("2d");
  var statusEl = $("#tmStatus"), eraEl = $("#tmEra"), panel = $("#tmPanel");
  var timeInput = $("#tmTime"), playBtn = $("#tmPlay");
  var topicInput = $("#tmTopic"), goBtn = $("#tmGo");

  var CATEGORY_COLORS = {
    Topic: "#ffffff", History: "#f6c177", People: "#f472b6", Science: "#67e8f9",
    Technology: "#818cf8", Present: "#4ade80", Future: "#c084fc", Risk: "#f87171",
    Culture: "#fbbf24", Business: "#34d399", Concept: "#8ab4f8"
  };
  function colorFor(cat) {
    if (CATEGORY_COLORS[cat]) return CATEGORY_COLORS[cat];
    var h = 0; for (var i = 0; i < String(cat).length; i++) h = (h * 31 + String(cat).charCodeAt(i)) % 360;
    return "hsl(" + h + ",80%,72%)";
  }

  var nodes = [], edges = [], centerTopic = "";
  var yaw = 0.6, pitch = -0.35, zoom = 1, targetZoom = 1;
  var timeT = 0, playing = false, playDir = 1;
  var selected = null, hovered = null;
  var lastInteract = 0, uid = 0;

  /* ---- layout: fibonacci sphere, radius grows with |time| ---- */
  function place(node, i, total, centerPos) {
    if (i === 0 && !centerPos) { node.x = 0; node.y = 0; node.z = 0; return; }
    var golden = Math.PI * (3 - Math.sqrt(5));
    var yy = total > 1 ? 1 - (i / (total - 1)) * 2 : 0;
    var rad = Math.sqrt(Math.max(0, 1 - yy * yy));
    var theta = golden * i * 2.4;
    var R = (centerPos ? 0.85 : 1.55 + Math.abs(node.time || 0) * 0.55);
    node.x = (centerPos ? centerPos.x : 0) + Math.cos(theta) * rad * R;
    node.y = (centerPos ? centerPos.y : 0) + yy * R * 0.82;
    node.z = (centerPos ? centerPos.z : 0) + Math.sin(theta) * rad * R;
  }

  function setGraph(data, topic) {
    centerTopic = topic;
    nodes = data.nodes.map(function (n) {
      return { id: "u" + (uid++), serverId: n.id, label: n.label, desc: n.desc || "",
               category: n.category || "Concept", time: n.time || 0, year: n.year || null,
               x: 0, y: 0, z: 0, sx: 0, sy: 0, sr: 0, depth: 0, emph: 1 };
    });
    var byServer = {};
    nodes.forEach(function (n) { byServer[n.serverId] = n; });
    edges = (data.edges || []).map(function (e) { return [byServer[e[0]], byServer[e[1]]]; })
      .filter(function (e) { return e[0] && e[1]; });
    nodes.forEach(function (n, i) { place(n, i, nodes.length, null); });
    selected = nodes[0] || null;
    renderPanel(selected);
    updateEra();
  }

  /* ---- rendering ---- */
  function resize() {
    var r = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(300, r.width * dpr);
    canvas.height = Math.max(300, r.height * dpr);
  }
  window.addEventListener("resize", resize);

  function emphasis(node) {
    if (node === nodes[0]) return 1;
    var d = timeT - (node.time || 0);
    return 0.14 + 0.86 * Math.exp(-(d * d) / 0.16);
  }

  function draw(now) {
    requestAnimationFrame(draw);
    var W = canvas.width, H = canvas.height;
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    /* starfield backdrop */
    ctx.fillStyle = "rgba(255,255,255,.35)";
    for (var s = 0; s < 70; s++) {
      var sx = ((s * 137.5) % 100) / 100 * W, sy = ((s * 89.3) % 100) / 100 * H;
      ctx.globalAlpha = 0.12 + 0.2 * ((s * 7) % 10) / 10;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    if (!nodes.length) {
      ctx.fillStyle = "#9aa0a6"; ctx.font = "600 " + Math.round(H / 26) + "px 'DM Sans',sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🧠 Your thought-map will appear here", W / 2, H / 2);
      return;
    }
    if (!reduced && !playing && now - lastInteract > 3500) yaw += 0.0016;
    zoom += (targetZoom - zoom) * 0.12;

    var cy = Math.cos(yaw), sy2 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var scale = Math.min(W, H) * 0.30 * zoom;
    nodes.forEach(function (n) {
      var x1 = n.x * cy + n.z * sy2;
      var z1 = -n.x * sy2 + n.z * cy;
      var y2 = n.y * cp - z1 * sp;
      var z2 = n.y * sp + z1 * cp;
      var persp = 3.4 / (3.4 + z2);
      n.sx = W / 2 + x1 * scale * persp;
      n.sy = H / 2 + y2 * scale * persp;
      n.depth = z2;
      n.emph = emphasis(n);
      var base = n === nodes[0] ? 17 : 10.5;
      n.sr = base * persp * (0.55 + 0.65 * n.emph) * (H / 560 + 0.35);
    });
    var sorted = nodes.slice().sort(function (a, b) { return b.depth - a.depth; });

    /* edges */
    edges.forEach(function (e) {
      var a = e[0], b = e[1];
      var alpha = 0.10 + 0.5 * Math.min(a.emph, b.emph);
      ctx.strokeStyle = "rgba(160,190,255," + alpha.toFixed(3) + ")";
      ctx.lineWidth = Math.max(1, H / 560);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
    });
    /* nodes back-to-front */
    sorted.forEach(function (n) {
      var col = colorFor(n.category);
      var isSel = n === selected, isHov = n === hovered;
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.75 * n.emph;
      ctx.shadowColor = col; ctx.shadowBlur = (isSel || isHov ? 26 : 14) * n.emph;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(n.sx, n.sy, n.sr, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(10,12,18,.85)";
      ctx.beginPath(); ctx.arc(n.sx, n.sy, n.sr * 0.42, 0, Math.PI * 2); ctx.fill();
      if (isSel) {
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(n.sx, n.sy, n.sr + 5, 0, Math.PI * 2); ctx.stroke();
      }
      /* label */
      var fs = Math.max(11, (n === nodes[0] ? 17 : 13.5) * (H / 560 + 0.3) * (0.7 + 0.45 * n.emph));
      ctx.font = (n === nodes[0] || isSel ? "700 " : "600 ") + Math.round(fs) + "px 'DM Sans',sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(8,10,16,.75)";
      var label = n.label.length > 26 ? n.label.slice(0, 25) + "…" : n.label;
      var tw = ctx.measureText(label).width;
      ctx.fillRect(n.sx - tw / 2 - 5, n.sy + n.sr + 4, tw + 10, fs + 7);
      ctx.fillStyle = "#eef2f8";
      ctx.fillText(label, n.sx, n.sy + n.sr + fs + 5);
      ctx.restore();
    });
  }

  /* ---- interaction: drag rotate, wheel/pinch zoom, click/tap select ---- */
  var pointers = new Map(), dragMoved = 0, lastX = 0, lastY = 0, pinchDist = 0;
  function nodeAt(x, y) {
    var r = canvas.getBoundingClientRect();
    var px = (x - r.left) * (canvas.width / r.width);
    var py = (y - r.top) * (canvas.height / r.height);
    var best = null, bestD = 1e9;
    nodes.forEach(function (n) {
      var d = Math.hypot(n.sx - px, n.sy - py);
      if (d < Math.max(n.sr + 14, 26) && d < bestD) { best = n; bestD = d; }
    });
    return best;
  }
  canvas.addEventListener("pointerdown", function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastX = e.clientX; lastY = e.clientY; dragMoved = 0;
    lastInteract = performance.now();
    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!pointers.has(e.pointerId)) {
      hovered = nodeAt(e.clientX, e.clientY);
      canvas.style.cursor = hovered ? "pointer" : "grab";
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastInteract = performance.now();
    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchDist > 0) targetZoom = Math.max(0.45, Math.min(2.6, targetZoom * (d / pinchDist)));
      pinchDist = d; dragMoved += 10; return;
    }
    var dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.006;
    pitch = Math.max(-1.25, Math.min(1.25, pitch + dy * 0.005));
  });
  function endPointer(e) {
    var wasDrag = dragMoved > 7;
    pointers.delete(e.pointerId);
    lastInteract = performance.now();
    if (!wasDrag) {
      var n = nodeAt(e.clientX, e.clientY);
      if (n) { selected = n; renderPanel(n); }
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", function (e) { pointers.delete(e.pointerId); });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    lastInteract = performance.now();
    targetZoom = Math.max(0.45, Math.min(2.6, targetZoom * (e.deltaY < 0 ? 1.1 : 0.9)));
  }, { passive: false });
  canvas.addEventListener("dblclick", function (e) {
    var n = nodeAt(e.clientX, e.clientY);
    if (n && n !== nodes[0]) expandNode(n);
  });

  /* ---- time: the 4th dimension ---- */
  function eraLabel(t) {
    var years = nodes.map(function (n) { return n.year; }).filter(function (y) { return y != null; });
    var name = t < -0.66 ? "🌅 Origins" : t < -0.25 ? "📜 The past" : t <= 0.25 ? "📍 Today"
      : t <= 0.66 ? "🔭 Near future" : "🚀 Far future";
    if (years.length >= 2) {
      var min = Math.min.apply(null, years), max = Math.max.apply(null, years);
      var yr = Math.round(min + ((t + 1) / 2) * (max - min));
      name += " · ~" + (yr < 0 ? Math.abs(yr) + " BC" : yr);
    }
    return name;
  }
  function updateEra() { eraEl.textContent = eraLabel(timeT); }
  timeInput.addEventListener("input", function () {
    timeT = Number(timeInput.value) / 100;
    stopPlay(); updateEra(); lastInteract = performance.now();
  });
  var playTimer = null;
  function stopPlay() {
    playing = false; playBtn.textContent = "▶ Play time";
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
  }
  playBtn.addEventListener("click", function () {
    if (playing) { stopPlay(); return; }
    playing = true; playBtn.textContent = "⏸ Pause";
    if (timeT >= 0.99) { timeT = -1; }
    playDir = 1;
    playTimer = setInterval(function () {
      timeT += 0.008 * playDir;
      if (timeT >= 1) { timeT = 1; stopPlay(); }
      timeInput.value = String(Math.round(timeT * 100));
      updateEra(); lastInteract = performance.now();
    }, 40);
  });

  /* ---- panel ---- */
  function whenText(n) {
    if (n.year != null) return "Era: ~" + (n.year < 0 ? Math.abs(n.year) + " BC" : n.year);
    return n.time < -0.5 ? "Era: deep past" : n.time < -0.15 ? "Era: the past"
      : n.time <= 0.15 ? "Era: today" : n.time <= 0.5 ? "Era: near future" : "Era: far future";
  }
  function renderPanel(n) {
    if (!n) return;
    var q = encodeURIComponent(n.label + " " + centerTopic);
    panel.innerHTML =
      '<span class="tm-panel-cat">' + esc(n.category) + "</span>" +
      "<h2>" + esc(n.label) + "</h2>" +
      "<p>" + esc(n.desc || "Part of the " + centerTopic + " thought-map.") + "</p>" +
      '<p class="tm-panel-when">' + esc(whenText(n)) + " · scrub the time slider to see it glow in its era</p>" +
      '<div class="tm-panel-actions">' +
      (n === nodes[0] ? "" : '<button type="button" class="tm-primary" id="tmExpand">🌿 Expand this branch</button>') +
      '<a href="https://www.bing.com/search?q=' + q + '" target="_blank" rel="noopener">🌐 Search the web ↗</a>' +
      '<a href="/agent?goal=' + encodeURIComponent("Explain " + n.label + " in the context of " + centerTopic + ", with key facts and why it matters") + '">✦ Ask Nexus AI</a>' +
      "</div>";
    var ex = $("#tmExpand");
    if (ex) ex.addEventListener("click", function () { expandNode(n); });
  }

  /* ---- data ---- */
  function setStatus(msg) { statusEl.textContent = msg; }
  async function fetchMap(topic, expandFrom) {
    var r = await fetch("/api/thoughtmap", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: topic, expandFrom: expandFrom || "" }),
    });
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(d.error || "Thought-Map failed (HTTP " + r.status + ").");
    return d;
  }
  async function mapTopic(topic) {
    topic = String(topic || "").trim();
    if (!topic) return;
    goBtn.disabled = true; goBtn.textContent = "🧠 Mapping…";
    setStatus("Nexus AI is mapping “" + topic + "” through time…");
    if (window.NexusChameleon) NexusChameleon.setMood(topic);
    try {
      var data = await fetchMap(topic, "");
      setGraph(data, topic);
      timeT = 0; timeInput.value = "0"; stopPlay(); updateEra();
      setStatus(data.status + " " + data.nodes.length + " concepts — drag to rotate, scrub time below.");
      history.replaceState(null, "", "/thoughtmap?topic=" + encodeURIComponent(topic));
    } catch (e) {
      setStatus("⚠️ " + e.message);
    } finally {
      goBtn.disabled = false; goBtn.textContent = "🧠 Map it";
    }
  }
  async function expandNode(n) {
    var btn = $("#tmExpand");
    if (btn) { btn.disabled = true; btn.textContent = "🌿 Growing…"; }
    setStatus("Expanding “" + n.label + "” into new branches…");
    try {
      var data = await fetchMap(n.label, centerTopic);
      var fresh = data.nodes.slice(1).filter(function (sn) {
        return !nodes.some(function (x) { return x.label.toLowerCase() === sn.label.toLowerCase(); });
      });
      var byServer = {};
      fresh.forEach(function (sn, i) {
        var node = { id: "u" + (uid++), serverId: sn.id, label: sn.label, desc: sn.desc || "",
          category: sn.category || "Concept", time: sn.time || 0, year: sn.year || null,
          x: 0, y: 0, z: 0, sx: 0, sy: 0, sr: 0, depth: 0, emph: 1 };
        place(node, i + 1, fresh.length + 1, n);
        nodes.push(node); byServer[sn.id] = node;
        edges.push([n, node]);
      });
      (data.edges || []).forEach(function (e) {
        var a = byServer[e[0]], b = byServer[e[1]];
        if (a && b) edges.push([a, b]);
      });
      selected = n; renderPanel(n);
      setStatus("🌿 Added " + fresh.length + " new branches from “" + n.label + "”. " + data.status);
    } catch (e) {
      setStatus("⚠️ " + e.message);
      renderPanel(n);
    }
  }

  $("#tmForm").addEventListener("submit", function (e) { e.preventDefault(); mapTopic(topicInput.value); });
  document.querySelectorAll("[data-topic]").forEach(function (b) {
    b.addEventListener("click", function () { topicInput.value = b.getAttribute("data-topic"); mapTopic(topicInput.value); });
  });

  resize();
  requestAnimationFrame(draw);
  var startTopic = new URLSearchParams(location.search).get("topic");
  if (startTopic) { topicInput.value = startTopic; mapTopic(startTopic); }
  else mapTopic("Black holes");
})();

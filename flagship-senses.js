/* 🎵🐝👣 Nexus Flagship senses — Synesthesia, Hive-Mind, Ghost-Echo Trails.
   Dark only, one Nexus AI®, free only. Audio starts only after a user click.
   Hive/ghost data is anonymous + in-memory on the server (resets on restart). */
(function () {
  "use strict";
  var FS = window.FS;
  if (!FS) return;

  function $(root, sel) { return root.querySelector(sel); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function hashStr(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
  function ago(at) {
    var t = typeof at === "number" ? (at < 1e12 ? at * 1000 : at) : Date.parse(at);
    if (!t || isNaN(t)) return "";
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + "m ago";
    if (s < 86400) return Math.round(s / 3600) + "h ago";
    return Math.round(s / 86400) + "d ago";
  }
  function fitCanvas(canvas, cssH) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth || 640;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(cssH * dpr);
    canvas.style.height = cssH + "px";
    var ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: cssH };
  }

  /* ================= 1. Synesthesia Mode ================= */
  var VOLATILE = ["crash","breaking","urgent","crisis","panic","surge","plunge","soar","collapse","war","attack","explosion","alert","emergency","volatile","chaos","fear","record","shock","deadline","banned","lawsuit","fraud","fire","storm","flood","earthquake","selloff","meltdown","boom","spike","threat","danger","killed","strike"];
  var CALM = ["history","guide","how","why","science","study","research","theory","ocean","waves","garden","meditation","calm","gentle","ancient","museum","poetry","jazz","classical","nature","forest","stars","planet","telescope","recipe","tutorial","explained","origins","philosophy","sleep","dream"];
  var THEMES = [
    { key: "space", words: ["black hole","space","star","galaxy","planet","cosmos","nasa","moon","mars","universe","telescope","orbit","nebula"], root: 45, colors: ["#78b2ff","#c084fc","#67e8f9","#f0abfc"], name: "cosmic" },
    { key: "ocean", words: ["ocean","wave","sea","beach","tide","coral","whale","river","rain","water"], root: 48, colors: ["#38bdf8","#2dd4bf","#818cf8","#a5f3fc"], name: "tidal" },
    { key: "market", words: ["stock","market","shares","nasdaq","earnings","crypto","bitcoin","trading","investor","wall street","options"], root: 47, colors: ["#fbbf24","#34d399","#f87171","#78b2ff"], name: "market" },
    { key: "news", words: ["breaking","news","election","president","war","court","senate","headline","live updates"], root: 43, colors: ["#f87171","#fb923c","#f8fafc","#78b2ff"], name: "newsroom" },
    { key: "music", words: ["jazz","music","song","album","guitar","piano","concert","blues","symphony","vinyl"], root: 46, colors: ["#fbbf24","#c084fc","#fb7185","#fde68a"], name: "smoky club" },
    { key: "nature", words: ["forest","garden","mountain","bird","flower","tree","wildlife","desert","snow"], root: 50, colors: ["#34d399","#a3e635","#fbbf24","#67e8f9"], name: "wild" }
  ];
  function scoreWords(text, list) {
    var hits = [];
    list.forEach(function (w) { if (text.indexOf(w) !== -1) hits.push(w); });
    return hits;
  }
  function moodFor(topic, extraText) {
    var t = (" " + topic + " " + (extraText || "") + " ").toLowerCase();
    var vol = scoreWords(t, VOLATILE), calm = scoreWords(t, CALM);
    var intensity = 0.38 + Math.min(0.45, vol.length * 0.11) - Math.min(0.3, calm.length * 0.07);
    if (/[!%]/.test(topic)) intensity += 0.06;
    if (/\b[A-Z]{3,}\b/.test(topic)) intensity += 0.05;
    intensity = clamp(intensity, 0.05, 1);
    var theme = null;
    THEMES.forEach(function (th) { if (!theme && scoreWords(t, th.words).length) theme = th; });
    if (!theme) theme = { key: "default", root: 48, colors: ["#78b2ff","#c084fc","#34d399","#fbbf24"], name: "open" };
    var intense = intensity >= 0.62, mid = !intense && intensity >= 0.42;
    var swing = theme.key === "music";
    return {
      topic: topic, theme: theme, intensity: intensity, vol: vol.slice(0, 5), calm: calm.slice(0, 5),
      tempo: Math.round(intense ? 112 + intensity * 30 : mid ? 84 + intensity * 24 : 50 + intensity * 34),
      scaleName: intense ? "natural minor" : swing ? "dorian (swing)" : mid ? "dorian" : "major pentatonic",
      scale: intense ? [0,2,3,5,7,8,10] : (mid || swing) ? [0,2,3,5,7,9,10] : [0,2,4,7,9],
      waveform: intense ? "sawtooth" : mid ? "triangle" : "sine",
      padWave: intense ? "sawtooth" : "triangle",
      chords: intense ? [0, 8, 3, 10] : [0, 9, 5, 7],           /* i–VI–III–VII vs I–vi–IV–V */
      chordTones: intense ? [0,3,7] : [0,4,7],
      density: intense ? 0.72 : mid ? 0.5 : 0.34,
      filterFreq: Math.round(500 + intensity * 3200),
      swing: swing,
      label: (intense ? "Electric " : mid ? "Restless " : "Calm ") + theme.name +
             (intense ? " pulse" : mid ? " drift" : " drift")
    };
  }

  FS.mount("fs-synesthesia", function (el) {
    var mount = $(el, ".fs-mount"); if (!mount) return;
    var chips = ["black holes", "stock market crash", "ocean waves", "breaking news", "jazz history"];
    mount.innerHTML =
      '<div class="fs-row"><input class="fs-input fse-syn-topic" type="text" maxlength="120" placeholder="Type a topic to hear it…" aria-label="Synesthesia topic" value="' + FS.esc(FS.param("q")) + '">' +
      '<button class="fs-btn fse-syn-play" type="button">▶ Hear it</button>' +
      '<button class="fs-btn ghost fse-syn-stop" type="button" disabled>■ Stop</button></div>' +
      '<div class="fs-row fse-chips">' + chips.map(function (c) { return '<button class="fs-chip fse-syn-chip" type="button" data-q="' + FS.esc(c) + '">' + FS.esc(c) + "</button>"; }).join("") + "</div>" +
      '<canvas class="fs-canvas fse-canvas" aria-label="Synesthesia ripple visual"></canvas>' +
      '<div class="fse-vol"><label>Volume <input class="fs-slider fse-syn-vol" type="range" min="0" max="100" value="70" aria-label="Volume"></label></div>' +
      '<div class="fs-out fse-syn-out"><span class="fs-note">Pick a topic — Nexus reads its mood and composes ambient music live in your browser. No audio files, nothing uploaded.</span></div>';

    var topicEl = $(mount, ".fse-syn-topic"), playBtn = $(mount, ".fse-syn-play"), stopBtn = $(mount, ".fse-syn-stop"),
        volEl = $(mount, ".fse-syn-vol"), out = $(mount, ".fse-syn-out"), canvas = $(mount, ".fse-canvas");

    var actx = null, master = null, filter = null, profile = null, playing = false;
    var schedTimer = null, raf = null, step = 0, nextTime = 0, degree = 2, ripples = [], searchNote = "";

    function drawStatic() {
      var f = fitCanvas(canvas, 240), ctx = f.ctx;
      var cols = profile ? profile.theme.colors : ["#1e3a5f", "#3b2a5e", "#134e4a"];
      var g = ctx.createLinearGradient(0, 0, f.w, f.h);
      cols.forEach(function (c, i) { g.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), c); });
      ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.fillRect(0, 0, f.w, f.h); ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(16,17,20,.55)"; ctx.fillRect(0, 0, f.w, f.h);
      if (profile) { /* still rings, reduced-motion safe */
        for (var i = 0; i < 5; i++) {
          ctx.beginPath(); ctx.strokeStyle = cols[i % cols.length]; ctx.globalAlpha = 0.5 - i * 0.08; ctx.lineWidth = 2;
          ctx.arc(f.w / 2, f.h / 2, 24 + i * 26, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    function drawRipples() {
      if (!playing) return;
      var f = fitCanvas(canvas, 240), ctx = f.ctx, now = actx.currentTime;
      ctx.fillStyle = "#101114"; ctx.fillRect(0, 0, f.w, f.h);
      var g = ctx.createRadialGradient(f.w / 2, f.h / 2, 10, f.w / 2, f.h / 2, f.w / 1.6);
      g.addColorStop(0, "rgba(120,178,255,.14)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, f.w, f.h);
      ripples = ripples.filter(function (r) { return now - r.at < r.life; });
      ripples.forEach(function (r) {
        var age = now - r.at; if (age < 0) return;
        var p = age / r.life, rad = 8 + p * r.maxR;
        ctx.beginPath(); ctx.strokeStyle = r.color; ctx.globalAlpha = (1 - p) * 0.85; ctx.lineWidth = 2.5 - p * 1.5;
        ctx.arc(r.x * f.w, r.y * f.h, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.fillStyle = r.color; ctx.globalAlpha = (1 - p) * 0.5;
        ctx.arc(r.x * f.w, r.y * f.h, 3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(drawRipples);
    }
    function readout() {
      if (!profile) return;
      var p = profile;
      out.innerHTML =
        "<strong>" + FS.esc(p.label) + "</strong> · “" + FS.esc(p.topic) + "”<br>" +
        p.tempo + " BPM · " + FS.esc(p.scaleName) + " · " + FS.esc(p.waveform) + " lead" +
        (p.intensity >= 0.62 ? " · rhythmic pulse" : " · slow chord drift") +
        '<div class="fse-swatches">' + p.theme.colors.map(function (c) { return '<span class="fse-swatch" style="background:' + FS.esc(c) + '"></span>'; }).join("") + "</div>" +
        '<div class="fs-bar fse-intensity"><i style="width:' + Math.round(p.intensity * 100) + '%;background:linear-gradient(90deg,#34d399,#fbbf24,#f87171)"></i></div>' +
        '<span class="fs-note">Intensity ' + Math.round(p.intensity * 100) + "%" +
        (p.vol.length ? " · volatile signals: " + FS.esc(p.vol.join(", ")) : "") +
        (p.calm.length ? " · calm signals: " + FS.esc(p.calm.join(", ")) : "") +
        (searchNote ? " · " + FS.esc(searchNote) : "") + "</span>";
    }
    function ensureAudio() { /* only ever called from a click handler */
      if (actx) { if (actx.state === "suspended") actx.resume(); return true; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { out.innerHTML = '<span class="fs-error">WebAudio is not available in this browser, so Synesthesia can show the mood but not play it.</span>'; return false; }
      actx = new AC();
      filter = actx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 1200; filter.Q.value = 0.6;
      master = actx.createGain(); master.gain.value = (volEl.value / 100) * 0.8;
      filter.connect(master); master.connect(actx.destination);
      try { /* generated impulse reverb — no external files */
        var len = actx.sampleRate * 2.2, ir = actx.createBuffer(2, len, actx.sampleRate);
        for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
        var verb = actx.createConvolver(); verb.buffer = ir;
        var wet = actx.createGain(); wet.gain.value = 0.32;
        filter.connect(verb); verb.connect(wet); wet.connect(master);
      } catch (e) { /* dry signal still works */ }
      return true;
    }
    function freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
    function voice(midi, at, dur, type, peak) {
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq(midi);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(peak, at + Math.min(0.4, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(filter); o.start(at); o.stop(at + dur + 0.05);
    }
    function pulse(at) { /* soft kick for intense moods */
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.16);
      g.gain.setValueAtTime(0.5, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
      o.connect(g); g.connect(master); o.start(at); o.stop(at + 0.25);
    }
    function addRipple(at, midi, strong) {
      if (FS.reduced) return;
      var cols = profile.theme.colors, seed = hashStr(profile.topic + ":" + midi + ":" + Math.round(at * 10));
      ripples.push({ at: at, life: strong ? 2.6 : 1.8, maxR: strong ? 150 : 95,
        x: 0.18 + seed * 0.64, y: 0.25 + hashStr("y" + seed) * 0.5,
        color: cols[Math.abs(midi) % cols.length] });
      if (ripples.length > 60) ripples.splice(0, ripples.length - 60);
    }
    function schedule() {
      var ahead = actx.currentTime + 0.35;
      while (nextTime < ahead) {
        var p = profile, beat = 60 / p.tempo, stepDur = beat / 2;
        var bar = Math.floor(step / 8), inBar = step % 8;
        var chordRoot = p.theme.root + p.chords[bar % p.chords.length];
        var at = nextTime + (p.swing && inBar % 2 === 1 ? stepDur * 0.32 : 0);
        if (inBar === 0) { /* pad + bass at bar start */
          p.chordTones.forEach(function (iv) { voice(chordRoot + 12 + iv, at, beat * 4.2, p.padWave, p.intensity >= 0.62 ? 0.05 : 0.07); });
          voice(chordRoot, at, beat * 3.6, "sine", 0.16);
          addRipple(at, chordRoot + 12, true);
        }
        if (p.intensity >= 0.62 && inBar % 2 === 0) pulse(at);
        if (Math.random() < p.density) { /* random-walk melody */
          degree = clamp(degree + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)], 0, p.scale.length * 2 - 1);
          var midi = chordRoot + 24 + p.scale[degree % p.scale.length] + 12 * Math.floor(degree / p.scale.length);
          voice(midi, at, beat * (p.intensity >= 0.62 ? 0.9 : 1.8), p.waveform, p.intensity >= 0.62 ? 0.09 : 0.12);
          addRipple(at, midi, false);
        }
        step++; nextTime += stepDur;
      }
    }
    function stop() {
      playing = false;
      if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      if (master && actx) master.gain.setTargetAtTime(0, actx.currentTime, 0.08);
      playBtn.disabled = false; playBtn.textContent = "▶ Hear it"; stopBtn.disabled = true;
      drawStatic();
    }
    function play(topic) {
      if (!ensureAudio()) { profile = moodFor(topic); readout(); drawStatic(); return; }
      profile = moodFor(topic); searchNote = "reading live result titles…";
      filter.frequency.setTargetAtTime(profile.filterFreq, actx.currentTime, 0.4);
      master.gain.setTargetAtTime((volEl.value / 100) * 0.8, actx.currentTime, 0.1);
      step = 0; degree = 2; ripples = []; nextTime = actx.currentTime + 0.08;
      playing = true; playBtn.disabled = true; playBtn.textContent = "♪ Playing…"; stopBtn.disabled = false;
      readout();
      if (schedTimer) clearInterval(schedTimer);
      schedule(); schedTimer = setInterval(schedule, 110);
      if (FS.reduced) drawStatic(); else { if (raf) cancelAnimationFrame(raf); drawRipples(); }
      FS.feed("synesthesia", topic);
      /* Refine mood from live search-result titles; music adapts on the next bar. */
      FS.search(topic).then(function (results) {
        if (!playing || !profile || profile.topic !== topic) return;
        var titles = (results || []).slice(0, 10).map(function (r) { return (r.title || "") + " " + (r.snippet || ""); }).join(" ");
        if (!titles.trim()) { searchNote = "keyword mood only (no live titles)"; readout(); return; }
        var refined = moodFor(topic, titles);
        /* keep theme/colors stable, let intensity/tempo/scale follow the data */
        refined.theme = profile.theme; profile = refined;
        searchNote = "mood refined from " + Math.min(10, results.length) + " live result titles";
        filter.frequency.setTargetAtTime(profile.filterFreq, actx.currentTime, 0.6);
        readout(); if (FS.reduced) drawStatic();
      }).catch(function () {
        if (playing && profile && profile.topic === topic) { searchNote = "keyword mood only (live titles unavailable)"; readout(); }
      });
    }
    playBtn.addEventListener("click", function () {
      var topic = topicEl.value.trim();
      if (!topic) { out.innerHTML = '<span class="fs-error">Type a topic first — or tap a chip.</span>'; topicEl.focus(); return; }
      play(topic);
    });
    stopBtn.addEventListener("click", stop);
    topicEl.addEventListener("keydown", function (e) { if (e.key === "Enter") playBtn.click(); });
    volEl.addEventListener("input", function () {
      if (master && actx && playing) master.gain.setTargetAtTime((volEl.value / 100) * 0.8, actx.currentTime, 0.05);
    });
    mount.addEventListener("click", function (e) {
      var chip = e.target.closest ? e.target.closest(".fse-syn-chip") : null;
      if (chip) { topicEl.value = chip.getAttribute("data-q"); play(chip.getAttribute("data-q")); }
    });
    window.addEventListener("pagehide", stop);
    drawStatic();
  });

  /* ================= 2. Hive-Mind Canvas ================= */
  FS.mount("fs-hive", function (el) {
    var mount = $(el, ".fs-mount"); if (!mount) return;
    mount.innerHTML =
      '<div class="fs-row"><input class="fs-input fse-hive-topic" type="text" maxlength="80" placeholder="Topic you are exploring…" aria-label="Hive topic" value="' + FS.esc(FS.param("q")) + '">' +
      '<button class="fs-btn fse-hive-join" type="button">Join the hive</button>' +
      '<button class="fs-btn ghost fse-hive-leave" type="button" hidden>Leave</button></div>' +
      '<p class="fs-note">Opt-in and anonymous: joining only shares a random spark ID + this topic with other Nexus visitors here right now. No name, no account. Presence lives in server memory and resets when the free host restarts.</p>' +
      '<canvas class="fs-canvas fse-canvas" aria-label="Hive-mind swarm visual"></canvas>' +
      '<div class="fse-hive-status" aria-live="polite"><span class="fse-dot fse-dot-off"></span> Not joined — the swarm stays dark until you opt in.</div>' +
      '<div class="fse-hive-share" hidden><div class="fs-row">' +
      '<input class="fs-input fse-hive-discovery" type="text" maxlength="160" placeholder="Share a micro-discovery… (anonymous)" aria-label="Micro-discovery">' +
      '<button class="fs-btn small fse-hive-send" type="button">Share spark</button></div></div>' +
      '<div class="fse-hive-feed"></div>';

    var topicEl = $(mount, ".fse-hive-topic"), joinBtn = $(mount, ".fse-hive-join"), leaveBtn = $(mount, ".fse-hive-leave"),
        status = $(mount, ".fse-hive-status"), shareBox = $(mount, ".fse-hive-share"),
        discEl = $(mount, ".fse-hive-discovery"), sendBtn = $(mount, ".fse-hive-send"),
        feed = $(mount, ".fse-hive-feed"), canvas = $(mount, ".fse-canvas");

    var sparkId = "";
    try {
      sparkId = sessionStorage.getItem("nexus2-hive-spark") || "";
      if (!sparkId) { sparkId = "s" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); sessionStorage.setItem("nexus2-hive-spark", sparkId); }
    } catch (e) { sparkId = "s" + Math.random().toString(36).slice(2, 12); }

    var joined = false, topic = "", sparks = [], count = 0, discoveries = [];
    var beatTimer = null, pollTimer = null, raf = null, stars = [];
    for (var i = 0; i < 90; i++) stars.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + 0.3, a: 0.15 + Math.random() * 0.5 });

    function setStatus(html, on) {
      status.innerHTML = '<span class="fse-dot ' + (on ? "fse-dot-on" : "fse-dot-off") + '"></span> ' + html;
    }
    function draw(now) {
      var f = fitCanvas(canvas, 280), ctx = f.ctx, cx = f.w / 2, cy = f.h / 2;
      ctx.fillStyle = "#0b0c14"; ctx.fillRect(0, 0, f.w, f.h);
      stars.forEach(function (s) { ctx.globalAlpha = s.a; ctx.fillStyle = "#c7d2fe"; ctx.beginPath(); ctx.arc(s.x * f.w, s.y * f.h, s.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      var g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.min(f.w, f.h) / 1.7);
      g.addColorStop(0, joined ? "rgba(251,191,36,.28)" : "rgba(120,178,255,.10)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, f.w, f.h);
      ctx.beginPath(); ctx.strokeStyle = "rgba(154,160,166,.18)"; ctx.lineWidth = 1;
      [0.32, 0.58, 0.84].forEach(function (k) { ctx.beginPath(); ctx.ellipse(cx, cy, f.w * 0.44 * k, f.h * 0.42 * k, 0, 0, Math.PI * 2); ctx.stroke(); });
      var t = FS.reduced ? 0 : (now || 0) / 1000;
      sparks.forEach(function (sp) {
        var seed = hashStr(sp.id), seed2 = hashStr("o" + sp.id);
        var orbit = 0.22 + seed * 0.68, ang = seed2 * Math.PI * 2 + t * (0.05 + seed * 0.12) * (seed2 > 0.5 ? 1 : -1);
        var wob = Math.sin(t * 0.9 + seed * 20) * 6;
        var x = cx + Math.cos(ang) * f.w * 0.44 * orbit, y = cy + Math.sin(ang) * f.h * 0.42 * orbit + wob;
        var self = sp.id === sparkId;
        var col = self ? "#fbbf24" : ["#78b2ff", "#c084fc", "#34d399", "#67e8f9"][Math.floor(seed * 4) % 4];
        var glow = ctx.createRadialGradient(x, y, 0, x, y, self ? 26 : 16);
        glow.addColorStop(0, col); glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.75; ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, self ? 26 : 16, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.fillStyle = self ? "#fff7ed" : col; ctx.arc(x, y, self ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
        if (self) { ctx.beginPath(); ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 1.6; ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = "#fde68a"; ctx.font = "12px Arial"; ctx.textAlign = "center"; ctx.fillText("you", x, y - 16); }
      });
      if (!joined) { ctx.fillStyle = "rgba(232,234,237,.65)"; ctx.font = "14px Arial"; ctx.textAlign = "center"; ctx.fillText("Join to light your spark", cx, cy + 4); }
    }
    function loop(now) { if (!joined) return; draw(now); raf = requestAnimationFrame(loop); }
    function renderFeed() {
      if (!joined) { feed.innerHTML = ""; return; }
      if (!discoveries.length) {
        feed.innerHTML = '<p class="fs-note">No discoveries shared on “' + FS.esc(topic) + '” yet — share the first spark of insight.</p>'; return;
      }
      feed.innerHTML = '<div class="fse-feed-title">Recent anonymous discoveries</div>' + discoveries.slice(0, 12).map(function (d) {
        var text = typeof d === "string" ? d : (d.text || "");
        var when = d && d.at ? ago(d.at) : "";
        return '<button class="fse-discovery" type="button" data-q="' + FS.esc(text) + '">✦ ' + FS.esc(text) +
               (when ? ' <span class="fse-when">' + FS.esc(when) + "</span>" : "") + "</button>";
      }).join("");
    }
    function applyPresence(d) {
      count = typeof d.count === "number" ? d.count : (d.sparks ? d.sparks.length : 0);
      sparks = Array.isArray(d.sparks) ? d.sparks.filter(function (s) { return s && s.id; }) : [];
      if (!sparks.some(function (s) { return s.id === sparkId; })) sparks.push({ id: sparkId, ageSec: 0 });
      while (sparks.length < count) sparks.push({ id: "anon-" + sparks.length + "-" + topic, ageSec: 0 });
      if (Array.isArray(d.discoveries)) discoveries = d.discoveries;
      setStatus("<strong>" + count + (count === 1 ? " seeker" : " seekers") + " here now</strong> on “" + FS.esc(topic) + "” · your spark is the gold one", true);
      renderFeed();
      if (FS.reduced) draw(0);
    }
    function heartbeat(discovery) {
      var body = { topic: topic, sparkId: sparkId };
      if (discovery) body.discovery = discovery;
      return FS.post("/api/flagship/presence", body).then(function (d) {
        if (joined && typeof d.count === "number" && !discovery) { /* poll refreshes the full picture */ }
        return d;
      });
    }
    function poll() {
      return FS.get("/api/flagship/presence?topic=" + encodeURIComponent(topic)).then(function (d) {
        if (joined) applyPresence(d || {});
      }).catch(function () {
        if (joined) setStatus('<span class="fs-error">Hive unreachable right now — retrying every 8 seconds. Your spark stays lit locally.</span>', true);
      });
    }
    function join() {
      topic = topicEl.value.trim();
      if (!topic) { setStatus('<span class="fs-error">Type a topic first, then join.</span>', false); topicEl.focus(); return; }
      joined = true; topicEl.disabled = true; joinBtn.hidden = true; leaveBtn.hidden = false; shareBox.hidden = false;
      sparks = [{ id: sparkId, ageSec: 0 }]; count = 1; discoveries = [];
      setStatus("Joining the hive on “" + FS.esc(topic) + "”…", true); renderFeed();
      FS.feed("hive", topic);
      heartbeat().then(poll).catch(function () {
        setStatus('<span class="fs-error">Could not reach the hive — retrying every 8 seconds.</span>', true);
      });
      beatTimer = setInterval(function () { heartbeat().catch(function () {}); }, 8000);
      pollTimer = setInterval(poll, 8000);
      if (FS.reduced) draw(0); else { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }
    }
    function leave() {
      joined = false;
      if (beatTimer) clearInterval(beatTimer); if (pollTimer) clearInterval(pollTimer);
      beatTimer = pollTimer = null;
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      sparks = []; count = 0; discoveries = [];
      topicEl.disabled = false; joinBtn.hidden = false; leaveBtn.hidden = true; shareBox.hidden = true;
      setStatus("You left the hive. Your spark fades from the swarm within seconds.", false);
      renderFeed(); draw(0);
    }
    joinBtn.addEventListener("click", join);
    leaveBtn.addEventListener("click", leave);
    topicEl.addEventListener("keydown", function (e) { if (e.key === "Enter" && !joined) join(); });
    function share() {
      var text = discEl.value.trim();
      if (!text || !joined) return;
      sendBtn.disabled = true;
      heartbeat(text).then(function () { discEl.value = ""; return poll(); })
        .catch(function (err) { setStatus('<span class="fs-error">Could not share: ' + FS.esc(err.message || "try again") + "</span>", true); })
        .then(function () { sendBtn.disabled = false; });
    }
    sendBtn.addEventListener("click", share);
    discEl.addEventListener("keydown", function (e) { if (e.key === "Enter") share(); });
    feed.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".fse-discovery") : null;
      if (b) FS.searchNew(b.getAttribute("data-q"));
    });
    window.addEventListener("pagehide", function () { if (beatTimer) clearInterval(beatTimer); if (pollTimer) clearInterval(pollTimer); });
    draw(0);
  });

  /* ================= 3. Ghost-Echo Trails ================= */
  function recentSearches(exclude) {
    var keys = ["nexus2-history", "nexus-history", "nexus2-search-history", "nexus2-recent", "history"];
    var out = [];
    keys.forEach(function (k) {
      var v = FS.store.get(k, null);
      if (!Array.isArray(v)) { try { v = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { v = null; } }
      if (!Array.isArray(v)) return;
      v.forEach(function (item) {
        var q = typeof item === "string" ? item : item && (item.q || item.query || item.text || item.title);
        if (q && typeof q === "string") {
          q = q.trim();
          if (q && q.toLowerCase() !== String(exclude || "").toLowerCase() && out.indexOf(q) === -1) out.push(q);
        }
      });
    });
    return out.slice(0, 4);
  }
  function trailList(trail) {
    if (Array.isArray(trail)) return trail.map(function (x) { return String(x).trim(); }).filter(Boolean).slice(0, 6);
    if (typeof trail === "string" && trail.trim()) {
      return trail.split(/\s*[·|;]\s*/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
    }
    return [];
  }

  FS.mount("fs-ghost", function (el) {
    var mount = $(el, ".fs-mount"); if (!mount) return;
    mount.innerHTML =
      '<div class="fs-row"><input class="fs-input fse-ghost-topic" type="text" maxlength="80" placeholder="Topic whose footprints you seek…" aria-label="Ghost topic" value="' + FS.esc(FS.param("q")) + '">' +
      '<button class="fs-btn fse-ghost-load" type="button">👣 Follow footprints</button></div>' +
      '<div class="fse-ghost-out"><p class="fs-note">Previous seekers may have left margin notes and the queries they walked. Anonymous, and trails reset when the free host restarts.</p></div>' +
      '<div class="fse-ghost-form">' +
      '<div class="fse-feed-title">Leave your own echo</div>' +
      '<textarea class="fs-textarea fse-ghost-note" maxlength="140" placeholder="A note for the next seeker… (140 characters)" aria-label="Your ghost note"></textarea>' +
      '<div class="fse-count"><span class="fse-ghost-count">0 / 140</span></div>' +
      '<input class="fs-input fse-ghost-trail" type="text" maxlength="240" placeholder="Your trail — related queries, separated by commas" aria-label="Your trail queries">' +
      '<div class="fs-row fse-ghost-actions"><button class="fs-btn fse-ghost-send" type="button">Leave echo 👣</button>' +
      '<span class="fs-note fse-ghost-hint">Trail is prefilled from your recent Nexus searches on this device — edit or clear it freely. Nothing is sent until you tap Leave echo.</span></div>' +
      '<div class="fse-ghost-msg" aria-live="polite"></div></div>';

    var topicEl = $(mount, ".fse-ghost-topic"), loadBtn = $(mount, ".fse-ghost-load"), out = $(mount, ".fse-ghost-out"),
        noteEl = $(mount, ".fse-ghost-note"), countEl = $(mount, ".fse-ghost-count"), trailEl = $(mount, ".fse-ghost-trail"),
        sendBtn = $(mount, ".fse-ghost-send"), msg = $(mount, ".fse-ghost-msg");
    var loadedTopic = "";

    function prefillTrail() {
      if (!trailEl.value.trim()) {
        var recent = recentSearches(topicEl.value.trim());
        if (recent.length) trailEl.value = recent.join(", ");
      }
    }
    function ownNotes(topic) {
      return FS.store.get("nexus2-ghost-own", []).filter(function (n) {
        return n && String(n.topic || "").toLowerCase() === String(topic || "").toLowerCase();
      });
    }
    function renderNotes(topic, notes, localOnly) {
      if (!notes.length) {
        out.innerHTML = '<div class="fse-ghost-empty">👣 No footprints yet — be the first echo. Trails reset when the free host restarts.</div>';
        return;
      }
      out.innerHTML =
        '<p class="fs-note">' + notes.length + (notes.length === 1 ? " footprint" : " footprints") + ' on “' + FS.esc(topic) + '”' +
        (localOnly ? " (from this device — the trail server is unreachable right now)" : "") + ". Tap a trail chip to walk that query in a new window.</p>" +
        '<ol class="fse-trail">' + notes.map(function (n) {
          var chips = trailList(n.trail).map(function (q) {
            return '<button class="fs-chip fse-trail-chip" type="button" data-q="' + FS.esc(q) + '">' + FS.esc(q) + "</button>";
          }).join("");
          return '<li class="fse-foot"><span class="fse-foot-mark" aria-hidden="true">👣</span><div class="fse-foot-card">' +
            '<div class="fse-foot-note">' + FS.esc(n.note || "") + "</div>" +
            (chips ? '<div class="fs-row fse-foot-chips">' + chips + "</div>" : "") +
            (n.at ? '<div class="fse-when">' + FS.esc(ago(n.at)) + (n.own ? " · your echo" : "") + "</div>" : (n.own ? '<div class="fse-when">your echo</div>' : "")) +
            "</div></li>";
        }).join("") + "</ol>";
    }
    function load() {
      var topic = topicEl.value.trim();
      if (!topic) { out.innerHTML = '<p class="fs-error">Type a topic first.</p>'; topicEl.focus(); return; }
      loadedTopic = topic; prefillTrail();
      loadBtn.disabled = true; out.innerHTML = '<p class="fs-note">Listening for echoes on “' + FS.esc(topic) + '”…</p>';
      FS.feed("ghost", topic);
      FS.get("/api/flagship/ghost?topic=" + encodeURIComponent(topic)).then(function (d) {
        var notes = (d && Array.isArray(d.notes)) ? d.notes : [];
        renderNotes(topic, notes, false);
      }).catch(function () {
        var mine = ownNotes(topic).map(function (n) { return { note: n.note, trail: n.trail, at: n.at, own: true }; });
        if (mine.length) renderNotes(topic, mine, true);
        else out.innerHTML = '<p class="fs-error">Could not reach the ghost trails right now — try again in a moment. Trails reset when the free host restarts.</p>';
      }).then(function () { loadBtn.disabled = false; });
    }
    function send() {
      var topic = topicEl.value.trim(), note = noteEl.value.trim();
      if (!topic) { msg.innerHTML = '<span class="fs-error">Type the topic your echo belongs to first.</span>'; topicEl.focus(); return; }
      if (!note) { msg.innerHTML = '<span class="fs-error">Write a short note first.</span>'; noteEl.focus(); return; }
      var trail = trailEl.value.split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
      sendBtn.disabled = true; msg.innerHTML = '<span class="fs-note">Leaving your echo…</span>';
      FS.post("/api/flagship/ghost", { topic: topic, note: FS.clip(note, 140), trail: trail.join(" · ") }).then(function () {
        var mine = FS.store.get("nexus2-ghost-own", []);
        mine.push({ topic: topic, note: FS.clip(note, 140), trail: trail, at: Date.now() });
        FS.store.set("nexus2-ghost-own", mine.slice(-50));
        noteEl.value = ""; countEl.textContent = "0 / 140";
        msg.innerHTML = '<span class="fse-ok">Echo left 👣 The next seeker on “' + FS.esc(topic) + '” will find it — until the free host restarts.</span>';
        FS.feed("ghost", topic);
        if (loadedTopic.toLowerCase() === topic.toLowerCase() || !loadedTopic) load();
      }).catch(function (err) {
        msg.innerHTML = '<span class="fs-error">Could not leave your echo: ' + FS.esc(err.message || "try again in a moment") + "</span>";
      }).then(function () { sendBtn.disabled = false; });
    }
    loadBtn.addEventListener("click", load);
    sendBtn.addEventListener("click", send);
    topicEl.addEventListener("keydown", function (e) { if (e.key === "Enter") load(); });
    topicEl.addEventListener("change", prefillTrail);
    noteEl.addEventListener("input", function () { countEl.textContent = noteEl.value.length + " / 140"; });
    out.addEventListener("click", function (e) {
      var chip = e.target.closest ? e.target.closest(".fse-trail-chip") : null;
      if (chip) FS.searchNew(chip.getAttribute("data-q"));
    });
    prefillTrail();
  });
})();

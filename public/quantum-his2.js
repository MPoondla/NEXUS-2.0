/* Nexus Quantum his2 — feature list items 41–85 (his-041 … his-085).
   Tools 41–65 + themes/customisation 66–85. No paid APIs.
   localStorage keys all prefixed "nexus2-his-". Dark default untouched when off. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function add(id, icon, name, cat, desc, mount) { F.push({ id: id, icon: icon, name: name, cat: cat, desc: desc, mount: mount }); }

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem("nexus2-his-" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem("nexus2-his-" + k); else localStorage.setItem("nexus2-his-" + k, JSON.stringify(v)); } catch (e) {} }
  function q(el, sel) { return el.querySelector(sel); }
  function qa(el, sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); }
  function out(el, html) { var o = q(el, ".q-out"); if (o) o.innerHTML = html; return o; }
  function fmt(n, d) { if (!isFinite(n)) return String(n); var p = Math.pow(10, d == null ? 6 : d); return String(Math.round(n * p) / p); }
  function download(name, blob) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400); }
  function copyBtn(text) { return '<button type="button" class="q-btn his-copy" data-copy="' + esc(text) + '">Copy</button>'; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".his-copy");
    if (b && navigator.clipboard) { navigator.clipboard.writeText(b.getAttribute("data-copy") || "").then(function () { b.textContent = "Copied ✓"; setTimeout(function () { b.textContent = "Copy"; }, 1200); }).catch(function () {}); }
  });
  var audioCtx = null;
  function ac() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === "suspended") audioCtx.resume(); return audioCtx; }
  function beep(freq, dur, type, vol, when) {
    try { var c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + (when || 0);
      o.type = type || "sine"; o.frequency.value = freq; g.gain.setValueAtTime(vol || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.2)); o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + (dur || 0.2) + 0.05); } catch (e) {}
  }
  function chime() { beep(880, 0.35, "sine", 0.18, 0); beep(1174.66, 0.35, "sine", 0.18, 0.22); beep(1567.98, 0.6, "sine", 0.18, 0.44); }

  /* ---------- theme engine (66–85) ---------- */
  var BASE_CSS = [
    "body.qhis-glow .search-shell{animation:qhisGlow 2.2s ease-in-out infinite}",
    "@keyframes qhisGlow{0%,100%{box-shadow:0 0 6px 1px var(--accent,#78b2ff)}50%{box-shadow:0 0 26px 6px var(--accent,#78b2ff)}}",
    "body.qhis-compact{font-size:13px}body.qhis-compact .quantum-card{padding:8px}body.qhis-compact .q-btn,body.qhis-compact .q-in{padding:5px 10px}body.qhis-compact section{padding-top:10px!important;padding-bottom:10px!important}",
    "body.qhis-cozy{font-size:17px}body.qhis-cozy .quantum-card{padding:26px}body.qhis-cozy .q-btn,body.qhis-cozy .q-in{padding:14px 22px}",
    "body.qhis-font,body.qhis-font button,body.qhis-font input,body.qhis-font select,body.qhis-font textarea{font-family:var(--his-font)!important}",
    "body.qhis-hc{background:#000!important;color:#fff!important;--bg:#000;--page:#000;--panel:#000;--panel2:#111;--surface:#000;--surface-raised:#111;--text:#fff;--muted:#ffff00;--line:#fff;--accent:#ffff00;--blue:#ffff00}",
    "body.qhis-hc a{color:#ffff00!important;text-decoration:underline}body.qhis-hc *:focus{outline:3px solid #ffff00!important;outline-offset:2px}",
    "body.qhis-hc-large{font-size:19px}",
    "body.qhis-zen .topbar,body.qhis-zen #tickerStrip,body.qhis-zen #systemBar,body.qhis-zen #specialDayBanner,body.qhis-zen footer,body.qhis-zen .g-footer{display:none!important}",
    "body.qhis-zen main>*:not(#search){display:none!important}",
    "body.qhis-zen #search>*:not(.g-logo):not(#searchForm){display:none!important}",
    "body.qhis-zen #search{padding-top:18vh!important}",
    "body.qhis-wall{background:transparent!important}",
    "#qhis-wallpaper{position:fixed;inset:0;z-index:-1;overflow:hidden;background:#080e19}",
    "#qhis-wallpaper img,#qhis-wallpaper video{width:100%;height:100%;object-fit:cover}",
    "#qhis-particles,#qhis-weatherfx{position:fixed;inset:0;z-index:40;pointer-events:none}",
    "#qhis-bottombar{position:fixed;left:0;right:0;bottom:0;z-index:900;display:flex;justify-content:space-around;background:var(--panel,#0d1726);border-top:1px solid var(--line,#22334a);padding:8px 4px calc(8px + env(safe-area-inset-bottom))}",
    "#qhis-bottombar a,#qhis-bottombar button{color:var(--text,#f1f6ff);text-decoration:none;background:none;border:0;font:inherit;font-size:13px;text-align:center;cursor:pointer;padding:4px 10px}",
    "body.qhis-bottombar-on{padding-bottom:64px}",
    "#qhis-zen-exit{position:fixed;top:14px;right:14px;z-index:1000;padding:8px 16px;border-radius:999px;border:1px solid var(--line,#5f6368);background:var(--panel,#292a2d);color:var(--text,#e8eaed);cursor:pointer}",
    "#qhis-taskbar{position:fixed;left:0;right:0;bottom:0;z-index:950;height:40px;display:flex;align-items:center;gap:10px;padding:0 8px;background:#c0c0c0;border-top:2px outset #fff;color:#000;font-family:Tahoma,'MS Sans Serif',sans-serif;font-size:13px}",
    "#qhis-taskbar .qhis-start{font-weight:700;background:#c0c0c0;border:2px outset #fff;padding:4px 14px;cursor:pointer;color:#000}",
    "#qhis-taskbar .qhis-clock{margin-left:auto;border:2px inset #fff;padding:3px 10px}",
    "#qhis-startmenu{position:fixed;left:4px;bottom:42px;z-index:951;background:#c0c0c0;border:2px outset #fff;color:#000;padding:6px;min-width:210px;font-family:Tahoma,sans-serif}",
    "#qhis-startmenu a{display:block;padding:7px 10px;color:#000;text-decoration:none}#qhis-startmenu a:hover{background:#000080;color:#fff}"
  ].join("\n");
  function ensureBaseCss() {
    if (!document.getElementById("quantum-his-css")) {
      var s = document.createElement("style"); s.id = "quantum-his-css"; s.textContent = BASE_CSS; document.head.appendChild(s);
    }
  }
  var THEMES = {
    retro1998: "body{background:#fff!important;color:#000!important;font-family:'Times New Roman',Times,serif!important}" +
      "body .topbar,body .card,body .quantum-card,body .quantum-panel,body .instant-card,body .g-discover-card,body .network-card{background:#fff!important;color:#000!important;border:1px solid #000!important;border-radius:0!important;box-shadow:none!important}" +
      "body .g-logo{font-family:'Times New Roman',serif!important;letter-spacing:0!important}" +
      "body .search-shell{background:#fff!important;border:2px inset #808080!important;border-radius:0!important}body .search-shell input{color:#000!important}" +
      "body button,body .q-btn,body .g-btn{background:#e8e8e8!important;color:#000!important;border:2px outset #fff!important;border-radius:0!important;font-family:Tahoma,sans-serif!important}" +
      "body a{color:#0000ee!important;text-decoration:underline!important}body .muted,body .hero-copy,body .g-quote,body .q-label{color:#333!important}" +
      "body{--bg:#fff;--page:#fff;--panel:#fff;--panel2:#f4f4f4;--text:#000;--muted:#333;--line:#808080;--accent:#0000ee}",
    cyberpunk: "body{background:#0d0221!important;color:#f0e6ff!important;--bg:#0d0221;--page:#0d0221;--panel:#1a0533;--panel2:#26094d;--text:#f0e6ff;--muted:#b388ff;--line:#ff2e97;--accent:#00f5d4;--accent2:#ff2e97}" +
      "body::after{content:'';position:fixed;inset:0;z-index:60;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px)}" +
      "body .quantum-card,body .quantum-panel,body .card,body .g-discover-card{border:1px solid #ff2e97!important;box-shadow:0 0 14px rgba(255,46,151,.45),inset 0 0 12px rgba(0,245,212,.15)!important}" +
      "body .g-logo{text-shadow:0 0 12px #00f5d4,0 0 30px #ff2e97}body a{color:#00f5d4!important}" +
      "body .search-shell{border:1px solid #00f5d4!important;box-shadow:0 0 18px rgba(0,245,212,.55)!important}",
    oled: "body{background:#000!important;color:#f5f5f5!important;--bg:#000;--page:#000;--panel:#050505;--panel2:#0a0a0a;--surface:#050505;--surface-raised:#0a0a0a;--text:#f5f5f5;--muted:#9a9a9a;--line:#1c1c1c;--accent:#8ab4f8}" +
      "body .liquid-ambient,body .chameleon-glow{display:none!important}" +
      "body .quantum-card,body .quantum-panel,body .card{background:#000!important;border-color:#1c1c1c!important;box-shadow:none!important}",
    glass: "body{background:linear-gradient(135deg,#1e3a5f,#3b1d5e 55%,#0f4c4c)!important;--panel:rgba(255,255,255,.10);--panel2:rgba(255,255,255,.14);--line:rgba(255,255,255,.35);--text:#fff;--muted:#dbeafe}" +
      "body .quantum-card,body .quantum-panel,body .card,body .g-discover-card,body .network-card,body .instant-card,body .topbar{background:rgba(255,255,255,.10)!important;backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%);border:1px solid rgba(255,255,255,.35)!important;box-shadow:0 8px 32px rgba(0,0,0,.35)!important}" +
      "body .search-shell{background:rgba(255,255,255,.14)!important;backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.4)!important}",
    win95: "body{background:#008080!important;color:#000!important;font-family:Tahoma,'MS Sans Serif',Verdana,sans-serif!important;padding-bottom:48px;--bg:#008080;--page:#008080;--panel:#c0c0c0;--panel2:#c0c0c0;--text:#000;--muted:#333;--line:#808080;--accent:#000080}" +
      "body .quantum-card,body .quantum-panel,body .card,body .g-discover-card,body .network-card,body .instant-card{background:#c0c0c0!important;color:#000!important;border:2px outset #fff!important;border-radius:0!important;box-shadow:3px 3px 0 rgba(0,0,0,.4)!important}" +
      "body button,body .q-btn,body .g-btn{background:#c0c0c0!important;color:#000!important;border:2px outset #fff!important;border-radius:0!important;font-family:Tahoma,sans-serif!important}" +
      "body button:active{border-style:inset!important}body .search-shell{background:#fff!important;border:2px inset #808080!important;border-radius:0!important}body .search-shell input{color:#000!important}" +
      "body a{color:#000080!important}body .g-logo{font-family:Tahoma,sans-serif!important}"
  };
  var taskbarTimer = null;
  function removeTaskbar() {
    ["qhis-taskbar", "qhis-startmenu"].forEach(function (id) { var n = document.getElementById(id); if (n) n.remove(); });
    if (taskbarTimer) { clearInterval(taskbarTimer); taskbarTimer = null; }
  }
  function buildTaskbar() {
    removeTaskbar();
    var bar = document.createElement("div"); bar.id = "qhis-taskbar";
    bar.innerHTML = '<button type="button" class="qhis-start">🪟 Start</button><span>Nexus 95</span><span class="qhis-clock"></span>';
    var menu = document.createElement("div"); menu.id = "qhis-startmenu"; menu.hidden = true;
    menu.innerHTML = '<a href="#search">🔍 Search</a><a href="#ai">✦ Nexus AI</a><a href="#quantum">⚛️ Quantum tools</a><a href="/tools">🛠 Tools</a><a href="/game">🏎 Racing game</a>';
    document.body.appendChild(menu); document.body.appendChild(bar);
    q(bar, ".qhis-start").onclick = function () { menu.hidden = !menu.hidden; };
    menu.addEventListener("click", function () { menu.hidden = true; });
    function tick() { var c = q(bar, ".qhis-clock"); if (c) c.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
    tick(); taskbarTimer = setInterval(tick, 10000);
  }
  function applyTheme(name) {
    ensureBaseCss();
    var old = document.getElementById("quantum-theme"); if (old) old.remove();
    document.body.className = document.body.className.replace(/\bqtheme-\S+/g, "").trim();
    removeTaskbar();
    if (name && THEMES[name]) {
      var s = document.createElement("style"); s.id = "quantum-theme"; s.textContent = THEMES[name]; document.head.appendChild(s);
      document.body.classList.add("qtheme-" + name);
      if (name === "win95") buildTaskbar();
      lsSet("theme", name);
    } else lsSet("theme", null);
    return name && THEMES[name] ? name : null;
  }
  function themePanel(el, key, label, blurb) {
    var cur = lsGet("theme", null);
    el.innerHTML = '<p class="q-label">' + esc(blurb) + '</p><div class="q-row"><button type="button" class="q-btn" data-a="on">Apply ' + esc(label) + '</button>' +
      '<button type="button" class="q-btn" data-a="off">Off / reset theme</button></div><div class="q-out">' +
      (cur === key ? "✅ " + esc(label) + " is ON (saved — it will still be on after a reload)." : cur ? "Another theme (" + esc(cur) + ") is on. Applying this replaces it." : "Theme is off — normal dark Nexus.") + "</div>";
    q(el, '[data-a="on"]').onclick = function () { applyTheme(key); out(el, "✅ " + esc(label) + " applied to the whole page and saved."); };
    q(el, '[data-a="off"]').onclick = function () { applyTheme(null); out(el, "Theme off — back to the normal dark Nexus."); };
  }
  /* independent toggle helpers */
  function setBodyClass(cls, on, key) { ensureBaseCss(); document.body.classList.toggle(cls, !!on); if (key) lsSet(key, on ? 1 : null); }
  function togglePanel(el, blurb, isOn, set) {
    el.innerHTML = '<p class="q-label">' + esc(blurb) + '</p><div class="q-row"><button type="button" class="q-btn" data-a="on">Turn on</button>' +
      '<button type="button" class="q-btn" data-a="off">Off / reset</button></div><div class="q-out"></div>';
    function show() { out(el, isOn() ? "✅ On (saved for next visit)." : "Off — normal dark Nexus."); }
    q(el, '[data-a="on"]').onclick = function () { set(true); show(); };
    q(el, '[data-a="off"]').onclick = function () { set(false); show(); };
    show();
  }

  /* ================= 41 Calculator ================= */
  add("his-041", "🧮", "Built-In Calculator", "Tools", "Scientific + standard calculator with buttons, keyboard and history.", function (el) {
    var hist = lsGet("calc-hist", []);
    el.innerHTML = '<div class="q-row"><input class="q-in" data-r="expr" style="flex:1;min-width:220px;font-size:19px" placeholder="e.g. sin(30)+sqrt(16)*2^3" aria-label="Expression">' +
      '<select class="q-in" data-r="deg"><option value="deg">Degrees</option><option value="rad">Radians</option></select>' +
      '<button type="button" class="q-btn" data-r="eq">=</button><button type="button" class="q-btn" data-r="clr">C</button></div>' +
      '<div class="q-row" data-r="pad"></div><div class="q-out" data-r="res">Type or tap. Keys: Enter =, Esc clear. Functions: sin cos tan asin acos atan ln log sqrt abs exp, constants pi e, ^ power, ! factorial, % percent.</div>' +
      '<div class="q-out" data-r="hist"></div>';
    var expr = q(el, '[data-r="expr"]'), res = q(el, '[data-r="res"]');
    var keys = ["7","8","9","/","(",")","4","5","6","*","^","sqrt(","1","2","3","-","sin(","cos(","0",".","pi","+","tan(","ln(","log(","!","%","e",",","⌫"];
    q(el, '[data-r="pad"]').innerHTML = keys.map(function (k) { return '<button type="button" class="q-btn" data-k="' + esc(k) + '" style="min-width:52px">' + esc(k) + "</button>"; }).join("");
    function showHist() { q(el, '[data-r="hist"]').innerHTML = "<b>History</b>" + (hist.length ? hist.slice().reverse().map(function (h) { return "<br>" + esc(h); }).join("") : "<br>(empty)"); }
    showHist();
    function fact(n) { if (n < 0 || n % 1) throw new Error("Factorial needs a whole number ≥ 0"); var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
    function calc(src, deg) {
      var s = src.replace(/\s+/g, "").replace(/π/g, "pi").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
      var pos = 0, D = deg ? Math.PI / 180 : 1;
      var FUN = { sin: function (x) { return Math.sin(x * D); }, cos: function (x) { return Math.cos(x * D); }, tan: function (x) { return Math.tan(x * D); },
        asin: function (x) { return Math.asin(x) / D; }, acos: function (x) { return Math.acos(x) / D; }, atan: function (x) { return Math.atan(x) / D; },
        ln: Math.log, log: function (x) { return Math.log10(x); }, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp };
      function peek() { return s[pos]; }
      function parseExpr() { var v = parseTerm(); while (peek() === "+" || peek() === "-") { var op = s[pos++]; var r = parseTerm(); v = op === "+" ? v + r : v - r; } return v; }
      function parseTerm() { var v = parsePow(); while (peek() === "*" || peek() === "/") { var op = s[pos++]; var r = parsePow(); v = op === "*" ? v * r : v / r; } return v; }
      function parsePow() { var v = parsePost(); if (peek() === "^") { pos++; v = Math.pow(v, parsePow()); } return v; }
      function parsePost() { var v = parseAtom(); while (peek() === "!" || peek() === "%") { if (s[pos++] === "!") v = fact(v); else v = v / 100; } return v; }
      function parseAtom() {
        if (peek() === "-") { pos++; return -parseAtom(); }
        if (peek() === "+") { pos++; return parseAtom(); }
        if (peek() === "(") { pos++; var v = parseExpr(); if (peek() !== ")") throw new Error("Missing )"); pos++; return v; }
        var m = /^[0-9]*\.?[0-9]+/.exec(s.slice(pos));
        if (m) { pos += m[0].length; return parseFloat(m[0]); }
        m = /^[a-z]+/.exec(s.slice(pos));
        if (m) { var name = m[0]; pos += name.length;
          if (name === "pi") return Math.PI; if (name === "e") return Math.E;
          if (FUN[name]) { if (peek() !== "(") throw new Error(name + " needs ( )"); pos++; var a = parseExpr(); if (peek() !== ")") throw new Error("Missing )"); pos++; return FUN[name](a); }
          throw new Error("Unknown name: " + name); }
        throw new Error("Unexpected character at position " + (pos + 1));
      }
      if (!s) throw new Error("Type an expression first.");
      var v = parseExpr();
      if (pos < s.length) throw new Error("Extra characters after position " + pos);
      return v;
    }
    function equals() {
      try { var v = calc(expr.value, q(el, '[data-r="deg"]').value === "deg");
        res.innerHTML = "<b>" + esc(expr.value) + " = " + esc(fmt(v, 10)) + "</b>";
        hist.push(expr.value + " = " + fmt(v, 10)); hist = hist.slice(-12); lsSet("calc-hist", hist); showHist();
        expr.value = fmt(v, 10);
      } catch (e) { res.textContent = "⚠️ " + e.message; }
    }
    q(el, '[data-r="eq"]').onclick = equals;
    q(el, '[data-r="clr"]').onclick = function () { expr.value = ""; expr.focus(); };
    q(el, '[data-r="pad"]').addEventListener("click", function (e) {
      var b = e.target.closest("[data-k]"); if (!b) return; var k = b.getAttribute("data-k");
      if (k === "⌫") expr.value = expr.value.slice(0, -1); else expr.value += k;
      expr.focus();
    });
    expr.addEventListener("keydown", function (e) { if (e.key === "Enter") equals(); if (e.key === "Escape") expr.value = ""; });
    expr.focus();
  });

  /* ================= 42 Converter ================= */
  add("his-042", "🔁", "Unit & Currency Converter", "Tools", "Length, mass, temperature and currency with editable rates.", function (el) {
    var rates = lsGet("fx-rates", { USD: 1, EUR: 0.92, GBP: 0.79, INR: 83.5, JPY: 155, AUD: 1.52, CAD: 1.36 });
    var UNITS = {
      Length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mile: 1609.344, yard: 0.9144, foot: 0.3048, inch: 0.0254 },
      Mass: { kg: 1, g: 0.001, tonne: 1000, lb: 0.453592, oz: 0.0283495, stone: 6.35029 },
      Volume: { litre: 1, ml: 0.001, "US gallon": 3.78541, "UK gallon": 4.54609, cup: 0.236588 },
      Speed: { "km/h": 1, mph: 1.609344, "m/s": 3.6, knot: 1.852 },
      Data: { MB: 1, KB: 0.001, GB: 1000, TB: 1000000, MiB: 1.048576, GiB: 1073.741824 }
    };
    el.innerHTML = '<div class="q-row"><input class="q-in" data-r="v" type="number" value="1" style="width:130px">' +
      '<select class="q-in" data-r="cat">' + Object.keys(UNITS).concat(["Temperature", "Currency"]).map(function (c) { return "<option>" + c + "</option>"; }).join("") + "</select>" +
      '<select class="q-in" data-r="from"></select><span class="q-label">→</span><select class="q-in" data-r="to"></select>' +
      '<button type="button" class="q-btn" data-r="swap">⇄ Swap</button></div><div class="q-out" data-r="res"></div>' +
      '<div data-r="fx"></div>';
    var cat = q(el, '[data-r="cat"]'), from = q(el, '[data-r="from"]'), to = q(el, '[data-r="to"]'), v = q(el, '[data-r="v"]');
    function options() {
      var names = cat.value === "Temperature" ? ["°C", "°F", "K"] : cat.value === "Currency" ? Object.keys(rates) : Object.keys(UNITS[cat.value]);
      from.innerHTML = to.innerHTML = names.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join("");
      to.selectedIndex = Math.min(1, names.length - 1);
      renderFx(); convert();
    }
    function convert() {
      var x = parseFloat(v.value); if (!isFinite(x)) { out(el, "Enter a number."); return; }
      var r;
      if (cat.value === "Temperature") {
        var c = from.value === "°C" ? x : from.value === "°F" ? (x - 32) * 5 / 9 : x - 273.15;
        r = to.value === "°C" ? c : to.value === "°F" ? c * 9 / 5 + 32 : c + 273.15;
      } else if (cat.value === "Currency") r = x / rates[from.value] * rates[to.value];
      else r = x * UNITS[cat.value][from.value] / UNITS[cat.value][to.value];
      q(el, '[data-r="res"]').innerHTML = "<b>" + esc(fmt(x)) + " " + esc(from.value) + " = " + esc(fmt(r)) + " " + esc(to.value) + "</b>" +
        (cat.value === "Currency" ? '<br><span class="q-label">Using the rates below (per 1 USD) — edit them, or fetch live free rates.</span>' : "");
    }
    function renderFx() {
      var box = q(el, '[data-r="fx"]');
      if (cat.value !== "Currency") { box.innerHTML = ""; return; }
      box.innerHTML = '<p class="q-label">Editable rates (units per 1 USD), saved on this device:</p><div class="q-row">' +
        Object.keys(rates).map(function (k) { return '<label class="q-label">' + k + ' <input class="q-in" data-fx="' + k + '" type="number" step="any" value="' + rates[k] + '" style="width:90px"></label>'; }).join("") +
        '</div><div class="q-row"><button type="button" class="q-btn" data-r="live">Fetch live rates (free Frankfurter API)</button><span class="q-label" data-r="fxmsg"></span></div>';
      qa(box, "[data-fx]").forEach(function (i) { i.oninput = function () { var n = parseFloat(i.value); if (n > 0) { rates[i.getAttribute("data-fx")] = n; lsSet("fx-rates", rates); convert(); } }; });
      q(box, '[data-r="live"]').onclick = function () {
        q(box, '[data-r="fxmsg"]').textContent = "Fetching…";
        fetch("https://api.frankfurter.app/latest?from=USD&to=" + Object.keys(rates).filter(function (k) { return k !== "USD"; }).join(","))
          .then(function (r) { return r.json(); }).then(function (d) {
            if (!d.rates) throw new Error("no rates");
            Object.keys(d.rates).forEach(function (k) { rates[k] = d.rates[k]; }); rates.USD = 1;
            lsSet("fx-rates", rates); options(); q(el, '[data-r="fxmsg"]') && (q(el, '[data-r="fxmsg"]').textContent = "Live rates for " + (d.date || "today") + " ✓");
          }).catch(function () { var m = q(el, '[data-r="fxmsg"]'); if (m) m.textContent = "Live fetch failed (offline/blocked) — keeping your saved rates."; });
      };
    }
    cat.onchange = options; from.onchange = convert; to.onchange = convert; v.oninput = convert;
    q(el, '[data-r="swap"]').onclick = function () { var t = from.value; from.value = to.value; to.value = t; convert(); };
    options();
  });

  /* ================= 43 Pomodoro ================= */
  var pomo = { left: 25 * 60, total: 25 * 60, mode: "Focus", cycles: lsGet("pomo-cycles", 0), timer: null, work: 25, rest: 5 };
  add("his-043", "🍅", "Pomodoro Focus Timer", "Tools", "25/5 focus timer with presets, cycles and a chime.", function (el) {
    el.innerHTML = '<div class="q-row">' + [[25,5],[50,10],[15,3],[90,15]].map(function (p) { return '<button type="button" class="q-btn" data-p="' + p[0] + "," + p[1] + '">' + p[0] + "/" + p[1] + "</button>"; }).join("") + "</div>" +
      '<div class="q-out" data-r="disp" style="text-align:center;font-size:44px;font-weight:700"></div>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="start">▶ Start</button><button type="button" class="q-btn" data-r="pause">⏸ Pause</button>' +
      '<button type="button" class="q-btn" data-r="reset">↺ Reset</button><button type="button" class="q-btn" data-r="skip">⏭ Skip phase</button></div><div class="q-out" data-r="info"></div>';
    function draw() {
      var d = q(el, '[data-r="disp"]'); if (!d) return;
      var m = Math.floor(pomo.left / 60), s = pomo.left % 60;
      d.textContent = (pomo.mode === "Focus" ? "🍅 " : "☕ ") + m + ":" + (s < 10 ? "0" : "") + s;
      q(el, '[data-r="info"]').innerHTML = pomo.mode + " phase · preset " + pomo.work + "/" + pomo.rest + " · completed focus cycles: <b>" + pomo.cycles + "</b> (saved). Chime plays at each switch.";
    }
    function switchPhase() {
      chime();
      if (pomo.mode === "Focus") { pomo.cycles++; lsSet("pomo-cycles", pomo.cycles); pomo.mode = "Break"; pomo.left = pomo.total = pomo.rest * 60; }
      else { pomo.mode = "Focus"; pomo.left = pomo.total = pomo.work * 60; }
      draw();
    }
    function stop() { if (pomo.timer) { clearInterval(pomo.timer); pomo.timer = null; } }
    q(el, '[data-r="start"]').onclick = function () {
      stop(); ac();
      pomo.timer = setInterval(function () {
        pomo.left--; if (pomo.left <= 0) switchPhase(); else draw();
        if (!document.contains(el) && pomo.left % 30) { /* keep running in background */ }
      }, 1000); draw();
    };
    q(el, '[data-r="pause"]').onclick = function () { stop(); draw(); };
    q(el, '[data-r="reset"]').onclick = function () { stop(); pomo.mode = "Focus"; pomo.left = pomo.total = pomo.work * 60; draw(); };
    q(el, '[data-r="skip"]').onclick = function () { switchPhase(); };
    qa(el, "[data-p]").forEach(function (b) { b.onclick = function () { var p = b.getAttribute("data-p").split(","); pomo.work = +p[0]; pomo.rest = +p[1]; stop(); pomo.mode = "Focus"; pomo.left = pomo.total = pomo.work * 60; draw(); }; });
    draw();
  });

  /* ================= 44 Scratchpad ================= */
  add("his-044", "📝", "Quick Scratchpad", "Tools", "Auto-saving notes with word count and .txt download.", function (el) {
    el.innerHTML = '<textarea class="q-in" data-r="t" rows="9" placeholder="Type — it saves automatically on this device…"></textarea>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="dl">⬇ Download .txt</button><button type="button" class="q-btn" data-r="clr">Clear</button>' +
      '<span class="q-label" data-r="meta"></span></div>';
    var t = q(el, '[data-r="t"]'); t.value = lsGet("scratch", "");
    function meta() { var w = (t.value.trim().match(/\S+/g) || []).length; q(el, '[data-r="meta"]').textContent = w + " words · " + t.value.length + " characters · saved ✓"; }
    t.oninput = function () { lsSet("scratch", t.value); meta(); };
    q(el, '[data-r="dl"]').onclick = function () { download("nexus-scratchpad.txt", new Blob([t.value], { type: "text/plain" })); };
    q(el, '[data-r="clr"]').onclick = function () { t.value = ""; lsSet("scratch", ""); meta(); };
    meta(); t.focus();
  });

  /* ================= 45 Color picker ================= */
  add("his-045", "🎨", "Color Picker & Contrast", "Tools", "Hex/RGB/HSL conversions plus WCAG contrast vs black and white.", function (el) {
    el.innerHTML = '<div class="q-row"><input type="color" class="q-in" data-r="c" value="#78b2ff" style="width:80px;height:48px;padding:4px">' +
      '<input class="q-in" data-r="hex" value="#78b2ff" style="width:120px" aria-label="Hex color">' +
      '<span data-r="sw" style="display:inline-block;width:64px;height:48px;border-radius:10px;border:1px solid var(--line,#555)"></span></div><div class="q-out"></div>';
    var c = q(el, '[data-r="c"]'), hexIn = q(el, '[data-r="hex"]');
    function lum(r, g, b) { function f(x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); } return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
    function show(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()); if (!m) { out(el, "Enter a 6-digit hex like #78b2ff."); return; }
      var n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
      c.value = hexIn.value = "#" + m[1].toLowerCase();
      q(el, '[data-r="sw"]').style.background = c.value;
      var mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, L = (mx + mn) / 2, d = mx - mn;
      var S = d === 0 ? 0 : d / (1 - Math.abs(2 * L - 1));
      var H = 0; if (d) { var R = r / 255, G = g / 255, B = b / 255;
        H = mx === R ? 60 * (((G - B) / d) % 6) : mx === G ? 60 * ((B - R) / d + 2) : 60 * ((R - G) / d + 4); if (H < 0) H += 360; }
      var Y = lum(r, g, b), vsBlack = (Y + 0.05) / 0.05, vsWhite = 1.05 / (Y + 0.05);
      function grade(x) { return x >= 7 ? "AAA ✓" : x >= 4.5 ? "AA ✓" : x >= 3 ? "AA large text only" : "✗ too low"; }
      out(el, "<b>" + esc(c.value.toUpperCase()) + "</b> " + copyBtn(c.value.toUpperCase()) + "<br>RGB: rgb(" + r + ", " + g + ", " + b + ")<br>HSL: hsl(" + Math.round(H) + ", " + Math.round(S * 100) + "%, " + Math.round(L * 100) + "%)" +
        "<br>Contrast vs black text: <b>" + fmt(vsBlack, 2) + ":1</b> (" + grade(vsBlack) + ")<br>Contrast vs white text: <b>" + fmt(vsWhite, 2) + ":1</b> (" + grade(vsWhite) + ")" +
        "<br>Best text on this color: <b>" + (vsBlack > vsWhite ? "black" : "white") + "</b>");
    }
    c.oninput = function () { show(c.value); };
    hexIn.oninput = function () { show(hexIn.value); };
    show(c.value);
  });

  /* ================= 46 QR code (byte mode, ECC M, versions 1–8, mask 0) ================= */
  function qrMatrix(text) {
    var TABLE = [null,
      { total: 26, ec: 10, blocks: 1, align: [] }, { total: 44, ec: 16, blocks: 1, align: [6, 18] },
      { total: 70, ec: 26, blocks: 1, align: [6, 22] }, { total: 100, ec: 18, blocks: 2, align: [6, 26] },
      { total: 134, ec: 24, blocks: 2, align: [6, 30] }, { total: 172, ec: 16, blocks: 4, align: [6, 34] },
      { total: 196, ec: 18, blocks: 4, align: [6, 22, 38] }, { total: 242, ec: 22, blocks: 4, align: [6, 24, 42] }];
    var bytes = Array.prototype.slice.call(new TextEncoder().encode(text));
    var version = 0, dataCw = 0, v, t;
    for (v = 1; v <= 8; v++) { t = TABLE[v]; dataCw = t.total - t.ec * t.blocks; if (bytes.length + 2 <= dataCw) { version = v; break; } }
    if (!version) throw new Error("Too long for this QR (max ~150 bytes of text). Shorten it.");
    t = TABLE[version];
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(4, 4); push(bytes.length, 8); bytes.forEach(function (b) { push(b, 8); });
    push(0, Math.min(4, dataCw * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    var data = [], i;
    for (i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce(function (a, b) { return a * 2 + b; }, 0));
    for (var pad = 0xec; data.length < dataCw; pad ^= 0xec ^ 0x11) data.push(pad);
    /* Reed–Solomon over GF(256), primitive 0x11d */
    var exp = new Array(512), log = new Array(256), x = 1;
    for (i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (i = 255; i < 512; i++) exp[i] = exp[i - 255];
    function gfMul(a, b) { return a && b ? exp[log[a] + log[b]] : 0; }
    var divisor = new Array(t.ec).fill(0); divisor[t.ec - 1] = 1;
    var root = 1;
    for (i = 0; i < t.ec; i++) {
      for (var j = 0; j < divisor.length; j++) { divisor[j] = gfMul(divisor[j], root); if (j + 1 < divisor.length) divisor[j] ^= divisor[j + 1]; }
      root = gfMul(root, 2);
    }
    function remainder(block) {
      var res = new Array(t.ec).fill(0);
      block.forEach(function (b) {
        var factor = b ^ res.shift(); res.push(0);
        divisor.forEach(function (coef, k) { res[k] ^= gfMul(factor, coef); });
      });
      return res;
    }
    var shortLen = Math.floor(dataCw / t.blocks), longCount = dataCw % t.blocks, blocks = [], off = 0;
    for (i = 0; i < t.blocks; i++) {
      var len = shortLen + (i >= t.blocks - longCount ? 1 : 0);
      var block = data.slice(off, off + len); off += len;
      blocks.push({ data: block, ec: remainder(block) });
    }
    var finalBytes = [], maxLen = Math.max.apply(null, blocks.map(function (b) { return b.data.length; }));
    for (i = 0; i < maxLen; i++) blocks.forEach(function (b) { if (i < b.data.length) finalBytes.push(b.data[i]); });
    for (i = 0; i < t.ec; i++) blocks.forEach(function (b) { finalBytes.push(b.ec[i]); });
    var size = version * 4 + 17;
    var mod = []; for (i = 0; i < size; i++) mod.push(new Array(size).fill(null));
    function set(mx, my, val) { if (mx >= 0 && mx < size && my >= 0 && my < size) mod[my][mx] = val; }
    for (i = 0; i < size; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); } }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    t.align.forEach(function (cy) { t.align.forEach(function (cx) {
      var corner = (cx === t.align[0] && cy === t.align[0]) || (cx === t.align[0] && cy === t.align[t.align.length - 1]) || (cx === t.align[t.align.length - 1] && cy === t.align[0]);
      if (corner && t.align.length > 1) return;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }); });
    for (i = 0; i < 9; i++) { if (mod[8][i] === null) set(i, 8, false); if (mod[i][8] === null) set(8, i, false); }
    for (i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
    set(8, size - 8, true);
    if (version >= 7) {
      var rem = version;
      for (i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      var vbits = (version << 12) | (rem & 0xfff);
      for (i = 0; i < 18; i++) { var bit = ((vbits >>> i) & 1) === 1; set(size - 11 + i % 3, Math.floor(i / 3), bit); set(Math.floor(i / 3), size - 11 + i % 3, bit); }
    }
    var dataBits = [];
    finalBytes.forEach(function (b) { for (var k = 7; k >= 0; k--) dataBits.push((b >>> k) & 1); });
    var bi = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (var jj = 0; jj < 2; jj++) {
        var mx = right - jj, upward = ((right + 1) & 2) === 0, my = upward ? size - 1 - vert : vert;
        if (mod[my][mx] === null) {
          var bit2 = bi < dataBits.length ? dataBits[bi++] : 0;
          if ((mx + my) % 2 === 0) bit2 ^= 1; /* mask 0 */
          mod[my][mx] = bit2 === 1;
        }
      }
    }
    var formatData = 0; /* ECC level M = 00, mask 0 = 000 */
    var frem = formatData;
    for (i = 0; i < 10; i++) frem = (frem << 1) ^ ((frem >>> 9) * 0x537);
    var fbits = ((formatData << 10) | (frem & 0x3ff)) ^ 0x5412;
    function gb(k) { return ((fbits >>> k) & 1) === 1; }
    for (i = 0; i <= 5; i++) set(8, i, gb(i));
    set(8, 7, gb(6)); set(8, 8, gb(7)); set(7, 8, gb(8));
    for (i = 9; i < 15; i++) set(14 - i, 8, gb(i));
    for (i = 0; i < 8; i++) set(size - 1 - i, 8, gb(i));
    for (i = 8; i < 15; i++) set(8, size - 15 + i, gb(i));
    set(8, size - 8, true);
    return { modules: mod, version: version, size: size };
  }
  add("his-046", "🔳", "QR Code Generator", "Tools", "Real scannable QR (byte mode, ECC M), downloadable as PNG.", function (el) {
    el.innerHTML = '<div class="q-row"><input class="q-in" data-r="t" style="flex:1;min-width:220px" placeholder="Text or https:// link" value="https://example.com">' +
      '<button type="button" class="q-btn" data-r="go">Make QR</button><button type="button" class="q-btn" data-r="dl">⬇ PNG</button></div>' +
      '<div class="q-row"><canvas data-r="cv" width="290" height="290" style="background:#fff;border-radius:12px;max-width:90vw"></canvas></div><div class="q-out"></div>';
    var cv = q(el, '[data-r="cv"]');
    function draw() {
      var text = q(el, '[data-r="t"]').value;
      if (!text) { out(el, "Type some text or a link first."); return; }
      try {
        var qr = qrMatrix(text), quiet = 4, scale = Math.floor(290 / (qr.size + quiet * 2));
        cv.width = cv.height = scale * (qr.size + quiet * 2);
        var ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = "#000";
        qr.modules.forEach(function (row, y) { row.forEach(function (v, x) { if (v) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale); }); });
        out(el, "✅ QR version " + qr.version + " (" + qr.size + "×" + qr.size + "), byte mode, error-correction level M, mask 0. Point a phone camera at it — it scans. Max ~150 bytes.");
      } catch (e) { out(el, "⚠️ " + esc(e.message)); }
    }
    q(el, '[data-r="go"]').onclick = draw;
    q(el, '[data-r="t"]').addEventListener("input", draw);
    q(el, '[data-r="dl"]').onclick = function () { draw(); cv.toBlob(function (b) { if (b) download("nexus-qr.png", b); }); };
    draw();
  });

  /* ================= 47 Password generator ================= */
  add("his-047", "🔑", "Password Generator", "Tools", "Strong local passwords (crypto-random) with a strength meter.", function (el) {
    el.innerHTML = '<div class="q-row"><label class="q-label">Length <input class="q-in" data-r="len" type="number" value="20" min="6" max="64" style="width:80px"></label>' +
      ["lowercase a-z", "UPPERCASE A-Z", "digits 0-9", "symbols !@#$"].map(function (s, i) {
        return '<label class="q-label"><input type="checkbox" data-set="' + i + '" checked style="width:auto"> ' + s + "</label>"; }).join("") +
      '<label class="q-label"><input type="checkbox" data-r="amb" style="width:auto"> avoid look-alikes (O0l1)</label></div>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="go">Generate</button><span data-r="copy"></span></div><div class="q-out" data-r="res"></div>';
    function gen() {
      var sets = ["abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "0123456789", "!@#$%^&*()-_=+[]{}<>?"];
      var chosen = qa(el, "[data-set]").filter(function (c) { return c.checked; }).map(function (c) { return sets[+c.getAttribute("data-set")]; });
      if (!chosen.length) { q(el, '[data-r="res"]').textContent = "Tick at least one character set."; return; }
      var pool = chosen.join("");
      if (q(el, '[data-r="amb"]').checked) pool = pool.replace(/[O0l1I]/g, "");
      var len = Math.max(6, Math.min(64, parseInt(q(el, '[data-r="len"]').value, 10) || 20));
      function rnd(n) { var a = new Uint32Array(1), limit = Math.floor(4294967296 / n) * n;
        do { crypto.getRandomValues(a); } while (a[0] >= limit); return a[0] % n; }
      var chars = chosen.map(function (s) { var p = q(el, '[data-r="amb"]').checked ? s.replace(/[O0l1I]/g, "") : s; return p[rnd(p.length)]; });
      while (chars.length < len) chars.push(pool[rnd(pool.length)]);
      for (var i = chars.length - 1; i > 0; i--) { var j = rnd(i + 1), tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp; }
      var pw = chars.slice(0, len).join("");
      var bits = Math.round(len * Math.log2(pool.length));
      var label = bits < 50 ? "Weak" : bits < 80 ? "Okay" : bits < 110 ? "Strong" : "Very strong";
      var pct = Math.min(100, bits / 1.28);
      q(el, '[data-r="res"]').innerHTML = '<span style="font-family:monospace;font-size:19px;word-break:break-all">' + esc(pw) + "</span>" +
        '<div style="height:10px;border-radius:6px;background:var(--line,#333);margin:10px 0"><div style="height:10px;border-radius:6px;width:' + pct + '%;background:' + (bits < 50 ? "#f87171" : bits < 80 ? "#fbbf24" : "#34d399") + '"></div></div>' +
        label + " · ≈" + bits + " bits of entropy · made on this device, never sent anywhere.";
      q(el, '[data-r="copy"]').innerHTML = copyBtn(pw);
    }
    q(el, '[data-r="go"]').onclick = gen; gen();
  });

  /* ================= 48 JSON / HTML formatter ================= */
  add("his-048", "🧾", "JSON / HTML Formatter", "Tools", "Prettify or minify JSON and HTML, with validation errors.", function (el) {
    el.innerHTML = '<textarea class="q-in" data-r="t" rows="8" placeholder=\'{"paste":"JSON or HTML here"}\'></textarea>' +
      '<div class="q-row"><button type="button" class="q-btn" data-a="pretty">Prettify</button><button type="button" class="q-btn" data-a="min">Minify</button>' +
      '<button type="button" class="q-btn" data-a="valid">Validate only</button><span data-r="copy"></span></div><div class="q-out"></div>';
    var t = q(el, '[data-r="t"]');
    function isJson(s) { return /^\s*[\[{]/.test(s); }
    function htmlPretty(s) {
      var tokens = s.replace(/>\s+</g, "><").split(/(<[^>]+>)/).filter(function (x) { return x.trim(); });
      var depth = 0, lines = [];
      tokens.forEach(function (tok) {
        if (/^<\//.test(tok)) depth = Math.max(0, depth - 1);
        lines.push(new Array(depth + 1).join("  ") + tok.trim());
        if (/^<[^!?/][^>]*[^/]>$/.test(tok) && !/^<(br|hr|img|input|meta|link)\b/i.test(tok)) depth++;
      });
      return lines.join("\n");
    }
    function run(mode) {
      var s = t.value; if (!s.trim()) { out(el, "Paste something first."); return; }
      try {
        if (isJson(s)) {
          var obj;
          try { obj = JSON.parse(s); } catch (e) {
            var m = /position (\d+)/.exec(e.message), line = 1;
            if (m) line = s.slice(0, +m[1]).split("\n").length;
            out(el, "❌ Invalid JSON — line " + line + ": " + esc(e.message)); return;
          }
          var res = mode === "min" ? JSON.stringify(obj) : JSON.stringify(obj, null, 2);
          if (mode !== "valid") t.value = res;
          out(el, "✅ Valid JSON (" + (Array.isArray(obj) ? "array, " + obj.length + " items" : "object, " + Object.keys(obj).length + " keys") + ")" + (mode === "valid" ? "" : " — " + (mode === "min" ? "minified" : "prettified") + " above."));
          q(el, '[data-r="copy"]').innerHTML = copyBtn(res);
        } else {
          var res2 = mode === "min" ? s.replace(/>\s+</g, "><").replace(/\s{2,}/g, " ").trim() : htmlPretty(s);
          if (mode !== "valid") t.value = res2;
          var tags = (s.match(/<[a-z][^>]*>/gi) || []).length;
          out(el, "✅ Looks like HTML (" + tags + " tags)" + (mode === "valid" ? "" : " — " + (mode === "min" ? "minified" : "prettified") + " above."));
          q(el, '[data-r="copy"]').innerHTML = copyBtn(res2);
        }
      } catch (e) { out(el, "⚠️ " + esc(e.message)); }
    }
    qa(el, "[data-a]").forEach(function (b) { b.onclick = function () { run(b.getAttribute("data-a")); }; });
  });

  /* ================= 49 World clock ================= */
  add("his-049", "🌍", "World Clock & Timezones", "Tools", "Live city clocks and a timezone converter (Intl API).", function (el) {
    var CITIES = [["Local", Intl.DateTimeFormat().resolvedOptions().timeZone], ["New York", "America/New_York"], ["Chicago", "America/Chicago"],
      ["Denver", "America/Denver"], ["Los Angeles", "America/Los_Angeles"], ["London", "Europe/London"], ["Paris", "Europe/Paris"],
      ["Dubai", "Asia/Dubai"], ["Mumbai", "Asia/Kolkata"], ["Singapore", "Asia/Singapore"], ["Tokyo", "Asia/Tokyo"], ["Sydney", "Australia/Sydney"]];
    el.innerHTML = '<div class="q-out" data-r="clocks"></div>' +
      '<div class="q-row"><label class="q-label">Convert <input class="q-in" data-r="when" type="datetime-local"></label>' +
      '<select class="q-in" data-r="from">' + CITIES.map(function (c) { return '<option value="' + c[1] + '">' + c[0] + "</option>"; }).join("") + "</select>" +
      '<span class="q-label">→</span><select class="q-in" data-r="to">' + CITIES.map(function (c) { return '<option value="' + c[1] + '">' + c[0] + "</option>"; }).join("") + "</select>" +
      '<button type="button" class="q-btn" data-r="go">Convert</button></div><div class="q-out" data-r="res"></div>';
    q(el, '[data-r="to"]').selectedIndex = 8;
    function tick() {
      var box = q(el, '[data-r="clocks"]'); if (!box || !document.contains(el)) return;
      var now = new Date();
      box.innerHTML = CITIES.map(function (c) {
        return "<b>" + esc(c[0]) + "</b> " + esc(new Intl.DateTimeFormat([], { timeZone: c[1], hour: "numeric", minute: "2-digit", second: "2-digit", weekday: "short" }).format(now));
      }).join(" &nbsp;·&nbsp; ");
    }
    tick(); var iv = setInterval(function () { if (!document.contains(el)) { clearInterval(iv); return; } tick(); }, 1000);
    function offsetMs(tz, date) {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date);
      var p = {}; parts.forEach(function (x) { p[x.type] = +x.value; });
      return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(date.getTime() / 1000) * 1000;
    }
    q(el, '[data-r="go"]').onclick = function () {
      var val = q(el, '[data-r="when"]').value;
      if (!val) { q(el, '[data-r="res"]').textContent = "Pick a date and time first."; return; }
      var from = q(el, '[data-r="from"]').value, to = q(el, '[data-r="to"]').value;
      var naive = new Date(val + ":00Z").getTime();
      var utc = naive - offsetMs(from, new Date(naive));
      var d = new Date(utc);
      q(el, '[data-r="res"]').innerHTML = esc(val.replace("T", " ")) + " in <b>" + esc(from) + "</b> = <b>" +
        esc(new Intl.DateTimeFormat([], { timeZone: to, dateStyle: "full", timeStyle: "short" }).format(d)) + "</b> in " + esc(to) + ".";
    };
  });

  /* ================= 50 Weather & radar ================= */
  add("his-050", "🌦️", "Weather & Radar Card", "Tools", "Current weather and 5-day outlook, plus a radar map link.", function (el) {
    var city = lsGet("weather-city", "New York");
    el.innerHTML = '<div class="q-row"><input class="q-in" data-r="city" value="' + esc(city) + '" placeholder="City" style="flex:1;min-width:160px">' +
      '<button type="button" class="q-btn" data-r="go">Get weather</button></div><div class="q-out" data-r="res">Loading…</div>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="radar">🛰 Show radar map</button>' +
      '<a class="q-btn" data-r="radarlink" target="_blank" rel="noopener" style="text-decoration:none">Open radar in new tab</a></div><div data-r="frame"></div>';
    var WCODE = { 0: "Clear ☀️", 1: "Mostly clear", 2: "Partly cloudy ⛅", 3: "Cloudy ☁️", 45: "Fog 🌫", 48: "Fog 🌫", 51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 61: "Rain 🌧", 63: "Rain 🌧", 65: "Heavy rain 🌧", 71: "Snow ❄️", 73: "Snow ❄️", 75: "Heavy snow ❄️", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorm ⛈" };
    function load() {
      var c = q(el, '[data-r="city"]').value.trim(); if (!c) return;
      lsSet("weather-city", c);
      q(el, '[data-r="radarlink"]').href = "https://www.windy.com/?rain," + encodeURIComponent(c);
      q(el, '[data-r="res"]').textContent = "Loading…";
      fetch("/api/weather?q=" + encodeURIComponent(c)).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || "Failed"); return d; }); })
        .then(function (d) {
          var cur = d.current || {}, daily = d.daily || {};
          var f = Math.round(cur.temperature_2m * 9 / 5 + 32);
          q(el, '[data-r="res"]').innerHTML = "<b>" + esc(d.place) + "</b><br><span style='font-size:30px'>" + esc(cur.temperature_2m) + "°C (" + f + "°F)</span> " + esc(WCODE[cur.weather_code] || "") +
            "<br>Humidity " + esc(cur.relative_humidity_2m) + "% · wind " + esc(cur.wind_speed_10m) + " km/h" +
            (daily.time ? "<br>" + daily.time.map(function (t, i) { return esc(String(t).slice(5)) + ": " + esc(daily.temperature_2m_min[i]) + "–" + esc(daily.temperature_2m_max[i]) + "°C, rain " + esc(daily.precipitation_probability_max[i] == null ? "-" : daily.precipitation_probability_max[i]) + "%"; }).join("<br>") : "");
        }).catch(function (e) { q(el, '[data-r="res"]').textContent = "⚠️ " + e.message; });
    }
    q(el, '[data-r="go"]').onclick = load;
    q(el, '[data-r="radar"]').onclick = function () {
      q(el, '[data-r="frame"]').innerHTML = '<iframe title="Rain radar" src="https://www.rainviewer.com/map.html?loc=40,-74,5&oFa=0&oC=1&oU=0&oCS=1&oF=0&oAP=1&c=3&o=83&lm=1&layer=radar&sm=1&sn=1" style="width:100%;height:380px;border:1px solid var(--line,#444);border-radius:14px" loading="lazy"></iframe>' +
        '<p class="q-label">If the embedded radar stays blank (some browsers block embeds), use “Open radar in new tab” above.</p>';
    };
    load();
  });

  /* ================= 51 Stocks & crypto ================= */
  add("his-051", "📈", "Stock & Crypto Ticker", "Tools", "Customizable stock list plus crypto prices.", function (el) {
    var syms = lsGet("ticker-syms", "NVDA,KLAC,AAPL,MSFT");
    var coins = lsGet("ticker-coins", "bitcoin,ethereum,solana");
    el.innerHTML = '<div class="q-row"><label class="q-label">Stocks <input class="q-in" data-r="syms" value="' + esc(syms) + '" style="min-width:220px"></label>' +
      '<label class="q-label">Crypto ids <input class="q-in" data-r="coins" value="' + esc(coins) + '" style="min-width:200px"></label>' +
      '<button type="button" class="q-btn" data-r="go">Refresh</button></div><div class="q-out" data-r="res">Loading…</div>';
    function load() {
      var s = q(el, '[data-r="syms"]').value.trim(), c = q(el, '[data-r="coins"]').value.trim();
      lsSet("ticker-syms", s); lsSet("ticker-coins", c);
      var apiSyms = s.split(",").map(function (x) { x = x.trim().toUpperCase(); return x && x.indexOf(".") < 0 ? x + ".US" : x; }).filter(Boolean).join(",");
      q(el, '[data-r="res"]').textContent = "Loading…";
      var stockP = apiSyms ? fetch("/api/stocks?symbols=" + encodeURIComponent(apiSyms)).then(function (r) { return r.json(); }).catch(function () { return null; }) : Promise.resolve(null);
      var coinP = c ? fetch("https://api.coingecko.com/api/v3/simple/price?ids=" + encodeURIComponent(c) + "&vs_currencies=usd&include_24hr_change=true")
        .then(function (r) { if (!r.ok) throw new Error("rate"); return r.json(); }).catch(function () { return null; }) : Promise.resolve(null);
      Promise.all([stockP, coinP]).then(function (both) {
        var html = "";
        var d = both[0];
        if (d && d.stocks) html += d.stocks.map(function (x) {
          return x.error ? "<div>" + esc(x.symbol) + ": " + esc(x.error) + "</div>"
            : "<div><b>" + esc(x.symbol.replace(/\.US$/, "")) + "</b> $" + esc(x.price) + " <span style='color:" + (x.change >= 0 ? "#34d399" : "#f87171") + "'>" + (x.change >= 0 ? "+" : "") + esc(x.change) + " (" + esc(x.changePct) + "%)</span> <span class='q-label'>" + esc(x.date) + "</span></div>";
        }).join("");
        else if (apiSyms) html += "<div>Stocks unavailable right now.</div>";
        var cg = both[1];
        if (cg && Object.keys(cg).length) html += Object.keys(cg).map(function (k) {
          var ch = cg[k].usd_24h_change;
          return "<div>🪙 <b>" + esc(k) + "</b> $" + esc(fmt(cg[k].usd, 2)) + (ch == null ? "" : " <span style='color:" + (ch >= 0 ? "#34d399" : "#f87171") + "'>" + (ch >= 0 ? "+" : "") + fmt(ch, 2) + "% 24h</span>") + "</div>";
        }).join("");
        else if (c) html += "<div>Crypto unavailable (CoinGecko free limit or offline) — stocks above still work.</div>";
        q(el, '[data-r="res"]').innerHTML = html || "Add a symbol or coin id.";
      });
    }
    q(el, '[data-r="go"]').onclick = load; load();
  });

  /* ================= 52 Stopwatch & countdown ================= */
  add("his-052", "⏱️", "Stopwatch & Countdown", "Tools", "Laps, countdown presets and an alarm beep.", function (el) {
    el.innerHTML = '<div class="q-out" data-r="disp" style="text-align:center;font-size:40px;font-weight:700">00:00.0</div>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="sw">▶ Stopwatch</button><button type="button" class="q-btn" data-r="lap">🏁 Lap</button>' +
      '<button type="button" class="q-btn" data-r="pause">⏸ Pause</button><button type="button" class="q-btn" data-r="reset">↺ Reset</button></div>' +
      '<div class="q-row"><span class="q-label">Countdown:</span>' + [1, 3, 5, 10, 30].map(function (m) { return '<button type="button" class="q-btn" data-cd="' + m + '">' + m + " min</button>"; }).join("") +
      '<input class="q-in" data-r="custom" type="number" min="1" placeholder="mins" style="width:90px"><button type="button" class="q-btn" data-r="customgo">Start</button></div>' +
      '<div class="q-out" data-r="laps">Laps will appear here.</div>';
    var mode = null, startAt = 0, elapsed = 0, target = 0, iv = null, laps = [];
    function show(ms) {
      var d = q(el, '[data-r="disp"]'); if (!d) return;
      var s = Math.max(0, ms / 1000), m = Math.floor(s / 60);
      d.textContent = (m < 10 ? "0" : "") + m + ":" + (Math.floor(s % 60) < 10 ? "0" : "") + Math.floor(s % 60) + "." + Math.floor((s % 1) * 10);
    }
    function stop() { if (iv) { clearInterval(iv); iv = null; } }
    function tick() {
      if (!document.contains(el)) { stop(); return; }
      if (mode === "sw") show(elapsed + Date.now() - startAt);
      else if (mode === "cd") { var left = target - Date.now(); show(left);
        if (left <= 0) { stop(); mode = null; chime(); beep(880, 0.5, "square", 0.12, 0.9); q(el, '[data-r="laps"]').innerHTML = "⏰ <b>Countdown finished!</b>"; } }
    }
    q(el, '[data-r="sw"]').onclick = function () { mode = "sw"; startAt = Date.now(); stop(); iv = setInterval(tick, 100); };
    q(el, '[data-r="lap"]').onclick = function () {
      if (mode !== "sw") return;
      var t = elapsed + Date.now() - startAt; laps.push(t);
      q(el, '[data-r="laps"]').innerHTML = laps.map(function (l, i) { return "Lap " + (i + 1) + ": " + fmt(l / 1000, 1) + "s"; }).join("<br>");
    };
    q(el, '[data-r="pause"]').onclick = function () { if (mode === "sw") elapsed += Date.now() - startAt; stop(); };
    q(el, '[data-r="reset"]').onclick = function () { stop(); mode = null; elapsed = 0; laps = []; show(0); q(el, '[data-r="laps"]').textContent = "Laps will appear here."; };
    function countdown(mins) { mode = "cd"; target = Date.now() + mins * 60000; stop(); iv = setInterval(tick, 100); tick(); }
    qa(el, "[data-cd]").forEach(function (b) { b.onclick = function () { countdown(+b.getAttribute("data-cd")); }; });
    q(el, '[data-r="customgo"]').onclick = function () { var m = parseFloat(q(el, '[data-r="custom"]').value); if (m > 0) countdown(m); };
  });

  /* ================= 53 Word counter ================= */
  add("his-053", "🔢", "Word & Character Counter", "Tools", "Words, sentences, reading time and keyword density.", function (el) {
    el.innerHTML = '<textarea class="q-in" data-r="t" rows="8" placeholder="Paste or type text…"></textarea><div class="q-out"></div>';
    var t = q(el, '[data-r="t"]');
    function run() {
      var s = t.value, words = s.trim() ? s.trim().split(/\s+/) : [];
      var sentences = (s.match(/[^.!?]+[.!?]+/g) || []).length;
      var paras = s.trim() ? s.trim().split(/\n\s*\n/).length : 0;
      var freq = {};
      words.forEach(function (w) { var k = w.toLowerCase().replace(/[^a-z0-9'-]/g, ""); if (k.length > 2) freq[k] = (freq[k] || 0) + 1; });
      var top = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 8);
      out(el, "<b>" + words.length + " words</b> · " + s.length + " characters (" + s.replace(/\s/g, "").length + " without spaces) · " +
        sentences + " sentences · " + paras + " paragraphs<br>Reading time ≈ " + fmt(words.length / 200, 1) + " min · speaking ≈ " + fmt(words.length / 130, 1) + " min" +
        (sentences ? "<br>Average sentence: " + fmt(words.length / sentences, 1) + " words" : "") +
        (top.length ? "<br>Top words: " + top.map(function (k) { return esc(k) + " ×" + freq[k] + " (" + fmt(100 * freq[k] / Math.max(1, words.length), 1) + "%)"; }).join(", ") : ""));
    }
    t.oninput = run; run();
  });

  /* ================= 54 Base64 & hash ================= */
  add("his-054", "🔐", "Base64 & Hash Encoder", "Tools", "Base64, URL encoding and SHA hashes — all local.", function (el) {
    el.innerHTML = '<textarea class="q-in" data-r="t" rows="4" placeholder="Text to encode / decode / hash…"></textarea>' +
      '<div class="q-row">' + [["b64e", "Base64 encode"], ["b64d", "Base64 decode"], ["urle", "URL encode"], ["urld", "URL decode"], ["sha256", "SHA-256"], ["sha1", "SHA-1"], ["sha512", "SHA-512"]]
        .map(function (b) { return '<button type="button" class="q-btn" data-a="' + b[0] + '">' + b[1] + "</button>"; }).join("") +
      '<span data-r="copy"></span></div><div class="q-out"></div>';
    var t = q(el, '[data-r="t"]');
    function show(res) { out(el, esc(res)); q(el, '[data-r="copy"]').innerHTML = copyBtn(res); }
    qa(el, "[data-a]").forEach(function (btn) {
      btn.onclick = function () {
        var a = btn.getAttribute("data-a"), s = t.value;
        try {
          if (a === "b64e") show(btoa(String.fromCharCode.apply(null, Array.prototype.slice.call(new TextEncoder().encode(s)))));
          else if (a === "b64d") show(new TextDecoder().decode(Uint8Array.from(atob(s.trim()), function (ch) { return ch.charCodeAt(0); })));
          else if (a === "urle") show(encodeURIComponent(s));
          else if (a === "urld") show(decodeURIComponent(s.trim()));
          else {
            var algo = a === "sha1" ? "SHA-1" : a === "sha512" ? "SHA-512" : "SHA-256";
            crypto.subtle.digest(algo, new TextEncoder().encode(s)).then(function (buf) {
              show(Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, "0"); }).join(""));
            }).catch(function (e) { out(el, "⚠️ " + esc(e.message)); });
          }
        } catch (e) { out(el, "⚠️ Couldn't do that — check the input is valid for this operation. (" + esc(e.message) + ")"); }
      };
    });
  });

  /* ================= 55 Markdown preview ================= */
  function mdToHtml(src) {
    var lines = esc(src).split("\n"), html = [], inList = false, inCode = false;
    function inline(s) {
      return s.replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>")
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+|mailto:[^)\s]+|#[^)\s]*)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    }
    lines.forEach(function (line) {
      if (/^```/.test(line)) { html.push(inCode ? "</pre>" : "<pre>"); inCode = !inCode; return; }
      if (inCode) { html.push(line); return; }
      var m;
      if ((m = /^(#{1,4})\s+(.*)/.exec(line))) { if (inList) { html.push("</ul>"); inList = false; } html.push("<h" + (m[1].length + 1) + ">" + inline(m[2]) + "</h" + (m[1].length + 1) + ">"); }
      else if ((m = /^\s*[-*]\s+(.*)/.exec(line))) { if (!inList) { html.push("<ul>"); inList = true; } html.push("<li>" + inline(m[1]) + "</li>"); }
      else if ((m = /^\s*\d+\.\s+(.*)/.exec(line))) { if (!inList) { html.push("<ul>"); inList = true; } html.push("<li>" + inline(m[1]) + "</li>"); }
      else if (/^\s*&gt;\s?(.*)/.test(line)) { if (inList) { html.push("</ul>"); inList = false; } html.push("<blockquote>" + inline(line.replace(/^\s*&gt;\s?/, "")) + "</blockquote>"); }
      else if (/^\s*(---|\*\*\*)\s*$/.test(line)) { if (inList) { html.push("</ul>"); inList = false; } html.push("<hr>"); }
      else if (!line.trim()) { if (inList) { html.push("</ul>"); inList = false; } }
      else { if (inList) { html.push("</ul>"); inList = false; } html.push("<p>" + inline(line) + "</p>"); }
    });
    if (inList) html.push("</ul>"); if (inCode) html.push("</pre>");
    return html.join("\n");
  }
  add("his-055", "Ⓜ️", "Markdown Live Previewer", "Tools", "Headings, bold, links, lists and code — previewed live.", function (el) {
    el.innerHTML = '<textarea class="q-in" data-r="t" rows="8"></textarea><div class="q-label">Preview:</div><div class="q-out" data-r="prev" style="white-space:normal"></div>';
    var t = q(el, '[data-r="t"]');
    t.value = lsGet("md-draft", "# Hello Nexus\n\nWrite **bold**, *italic*, `code` and [links](https://example.com).\n\n- list item one\n- list item two\n\n> a quote\n\n```\ncode block\n```");
    function run() { lsSet("md-draft", t.value); q(el, '[data-r="prev"]').innerHTML = mdToHtml(t.value); }
    t.oninput = run; run();
  });

  /* ================= 56 Aspect ratio ================= */
  add("his-056", "📐", "Aspect Ratio & Screen Size", "Tools", "Ratio calculator, resolution scaler and PPI.", function (el) {
    el.innerHTML = '<div class="q-row"><label class="q-label">Width <input class="q-in" data-r="w" type="number" value="1920" style="width:110px"></label>' +
      '<label class="q-label">Height <input class="q-in" data-r="h" type="number" value="1080" style="width:110px"></label>' +
      '<label class="q-label">Diagonal (in) <input class="q-in" data-r="d" type="number" value="27" style="width:90px"></label>' +
      '<label class="q-label">Scale to width <input class="q-in" data-r="nw" type="number" value="1280" style="width:110px"></label></div><div class="q-out"></div>' +
      '<div class="q-row">' + [[16,9],[4,3],[21,9],[1,1],[9,16],[3,2]].map(function (r) { return '<button type="button" class="q-btn" data-ratio="' + r[0] + "," + r[1] + '">' + r[0] + ":" + r[1] + "</button>"; }).join("") + "</div>";
    function gcd(a, b) { return b ? gcd(b, a % b) : a; }
    function run() {
      var w = parseFloat(q(el, '[data-r="w"]').value), h = parseFloat(q(el, '[data-r="h"]').value),
          d = parseFloat(q(el, '[data-r="d"]').value), nw = parseFloat(q(el, '[data-r="nw"]').value);
      if (!(w > 0 && h > 0)) { out(el, "Enter a width and height."); return; }
      var g = gcd(Math.round(w), Math.round(h));
      var ppi = d > 0 ? Math.sqrt(w * w + h * h) / d : 0;
      out(el, "<b>" + w + "×" + h + " = " + (Math.round(w) / g) + ":" + (Math.round(h) / g) + "</b> (" + fmt(w / h, 3) + ":1) · " + fmt(w * h / 1e6, 2) + " megapixels" +
        (ppi ? "<br>PPI at " + d + "″ diagonal: <b>" + fmt(ppi, 1) + "</b> · dot pitch " + fmt(25.4 / ppi, 3) + " mm" : "") +
        (nw > 0 ? "<br>Scaled to width " + nw + ": <b>" + nw + "×" + Math.round(nw * h / w) + "</b> · scaled to height " + nw + ": <b>" + Math.round(nw * w / h) + "×" + nw + "</b>" : ""));
    }
    qa(el, "input").forEach(function (i) { i.oninput = run; });
    qa(el, "[data-ratio]").forEach(function (b) { b.onclick = function () {
      var r = b.getAttribute("data-ratio").split(","), w = parseFloat(q(el, '[data-r="w"]').value) || 1920;
      q(el, '[data-r="h"]').value = Math.round(w * (+r[1]) / (+r[0])); run(); }; });
    run();
  });

  /* ================= 57 Speed / ping ================= */
  add("his-057", "🚀", "Internet Speed / Ping Tester", "Tools", "Latency to this Nexus server plus a download estimate.", function (el) {
    el.innerHTML = '<div class="q-row"><button type="button" class="q-btn" data-r="go">Run test</button></div><div class="q-out">Measures round-trips to this server’s /health and times downloading a known asset. It is an estimate of your link to Nexus — not a full ISP speed test.</div>';
    q(el, '[data-r="go"]').onclick = function () {
      out(el, "Testing…");
      var times = [];
      function ping(i) {
        if (i >= 5) return downloadTest();
        var t0 = performance.now();
        fetch("/health?ping=" + Date.now() + "-" + i, { cache: "no-store" }).then(function (r) { return r.text(); })
          .then(function () { times.push(performance.now() - t0); ping(i + 1); })
          .catch(function () { ping(i + 1); });
      }
      function downloadTest() {
        var t0 = performance.now();
        fetch("/app.js?speed=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.blob(); }).then(function (b) {
          var secs = (performance.now() - t0) / 1000, mbps = b.size * 8 / secs / 1e6;
          times.sort(function (a, c) { return a - c; });
          var med = times.length ? times[Math.floor(times.length / 2)] : NaN;
          out(el, "<b>Ping to Nexus: " + (isFinite(med) ? fmt(med, 0) + " ms" : "—") + "</b> (median of " + times.length + ", best " + (times.length ? fmt(times[0], 0) : "—") + " ms)" +
            "<br><b>Download estimate: ≈" + fmt(mbps, 1) + " Mbps</b> (" + Math.round(b.size / 1024) + " KB asset in " + fmt(secs, 2) + "s — small file, so treat as a rough floor, not your true line speed).");
        }).catch(function () { out(el, "Download test failed — are you offline?"); });
      }
      ping(0);
    };
  });

  /* ================= 58 White noise / ambient ================= */
  var ambient = { nodes: [], gain: null, kind: null, chordTimer: null };
  function stopAmbient() {
    ambient.nodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} });
    ambient.nodes = []; ambient.kind = null;
    if (ambient.chordTimer) { clearInterval(ambient.chordTimer); ambient.chordTimer = null; }
  }
  add("his-058", "🌊", "White Noise & Ambient Player", "Tools", "Generated rain, fan, brown noise and lo-fi chords — no files.", function (el) {
    el.innerHTML = '<div class="q-row">' + [["rain", "🌧 Rain"], ["brown", "🟤 Brown noise"], ["fan", "🌀 Fan"], ["cafe", "☕ Coffee shop"], ["lofi", "🎹 Lo-fi chords"]]
      .map(function (k) { return '<button type="button" class="q-btn" data-k="' + k[0] + '">' + k[1] + "</button>"; }).join("") +
      '<button type="button" class="q-btn" data-r="stop">⏹ Stop</button></div>' +
      '<div class="q-row"><label class="q-label">Volume <input type="range" data-r="vol" min="0" max="100" value="50" style="width:180px"></label></div><div class="q-out"></div>';
    function noiseBuffer(c, brown) {
      var len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
      return buf;
    }
    function play(kind) {
      stopAmbient();
      var c = ac();
      ambient.gain = c.createGain(); ambient.gain.gain.value = q(el, '[data-r="vol"]').value / 200;
      ambient.gain.connect(c.destination); ambient.kind = kind;
      function noise(brown, freq, type, level) {
        var src = c.createBufferSource(); src.buffer = noiseBuffer(c, brown); src.loop = true;
        var f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        var g = c.createGain(); g.gain.value = level;
        src.connect(f); f.connect(g); g.connect(ambient.gain); src.start();
        ambient.nodes.push(src); return g;
      }
      if (kind === "rain") { noise(false, 1400, "lowpass", 0.5); noise(false, 5000, "highpass", 0.08); }
      else if (kind === "brown") noise(true, 900, "lowpass", 0.9);
      else if (kind === "fan") { var g = noise(true, 420, "lowpass", 0.8);
        var lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.4; lg.gain.value = 0.18;
        lfo.connect(lg); lg.connect(g.gain); lfo.start(); ambient.nodes.push(lfo); }
      else if (kind === "cafe") { noise(true, 700, "lowpass", 0.55); noise(false, 2500, "bandpass", 0.05); }
      else if (kind === "lofi") {
        noise(true, 600, "lowpass", 0.12);
        var chords = [[220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [196, 246.94, 293.66, 349.23], [164.81, 196, 246.94, 293.66]], ci = 0;
        function chord() {
          if (ambient.kind !== "lofi") return;
          chords[ci % chords.length].forEach(function (fr) {
            var o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
            o.type = "triangle"; o.frequency.value = fr; f.type = "lowpass"; f.frequency.value = 900;
            g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(0.09, c.currentTime + 0.4);
            g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 3.8);
            o.connect(f); f.connect(g); g.connect(ambient.gain); o.start(); o.stop(c.currentTime + 4);
          });
          ci++;
        }
        chord(); ambient.chordTimer = setInterval(chord, 4000);
      }
      out(el, "▶ Playing " + esc(kind) + " — generated live with WebAudio, no audio files. Tap Stop to end.");
    }
    qa(el, "[data-k]").forEach(function (b) { b.onclick = function () { play(b.getAttribute("data-k")); }; });
    q(el, '[data-r="stop"]').onclick = function () { stopAmbient(); out(el, "Stopped."); };
    q(el, '[data-r="vol"]').oninput = function (e) { if (ambient.gain) ambient.gain.gain.value = e.target.value / 200; };
    out(el, ambient.kind ? "▶ Playing " + esc(ambient.kind) + "." : "Pick a sound. Everything is synthesized in your browser.");
  });

  /* ================= 59 Dice, coin & wheel ================= */
  add("his-059", "🎲", "Dice, Coin & Random Wheel", "Tools", "d4–d100, coin flips and a custom spinning wheel.", function (el) {
    var entries = lsGet("wheel", ["Pizza", "Sushi", "Burgers", "Salad", "Tacos", "Pasta"]);
    el.innerHTML = '<div class="q-row">' + [4, 6, 8, 10, 12, 20, 100].map(function (d) { return '<button type="button" class="q-btn" data-d="' + d + '">d' + d + "</button>"; }).join("") +
      '<button type="button" class="q-btn" data-r="coin">🪙 Flip coin</button></div><div class="q-out" data-r="res" style="font-size:22px;text-align:center">Roll something!</div>' +
      '<div class="q-row"><canvas data-r="wheel" width="280" height="280" style="max-width:90vw"></canvas></div>' +
      '<textarea class="q-in" data-r="entries" rows="4" placeholder="One wheel entry per line">' + esc(entries.join("\n")) + "</textarea>" +
      '<div class="q-row"><button type="button" class="q-btn" data-r="spin">🎡 Spin wheel</button></div>';
    var counts = { Heads: 0, Tails: 0 };
    qa(el, "[data-d]").forEach(function (b) { b.onclick = function () {
      var d = +b.getAttribute("data-d");
      q(el, '[data-r="res"]').innerHTML = "🎲 d" + d + " rolled <b>" + (1 + Math.floor(Math.random() * d)) + "</b>"; }; });
    q(el, '[data-r="coin"]').onclick = function () {
      var res = q(el, '[data-r="res"]'); res.textContent = "🪙 flipping…";
      var flips = 0, iv = setInterval(function () {
        res.textContent = flips % 2 ? "🪙 Heads" : "🪙 Tails"; flips++;
        if (flips > 9) { clearInterval(iv); var side = Math.random() < 0.5 ? "Heads" : "Tails"; counts[side]++;
          res.innerHTML = "🪙 <b>" + side + "</b> <span class='q-label'>(Heads " + counts.Heads + " · Tails " + counts.Tails + " this session)</span>"; }
      }, 90);
    };
    var cv = q(el, '[data-r="wheel"]'), angle = 0, spinning = false;
    function list() { return q(el, '[data-r="entries"]').value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 24); }
    function drawWheel() {
      var items = list(); if (!items.length) items = ["(add entries)"];
      var ctx = cv.getContext("2d"), cx = 140, cy = 140, r = 132, seg = Math.PI * 2 / items.length;
      ctx.clearRect(0, 0, 280, 280);
      items.forEach(function (name, i) {
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, angle + i * seg, angle + (i + 1) * seg); ctx.closePath();
        ctx.fillStyle = "hsl(" + Math.round(i * 360 / items.length) + ",65%,45%)"; ctx.fill();
        ctx.strokeStyle = "#111"; ctx.stroke();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle + (i + 0.5) * seg);
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "right";
        ctx.fillText(name.slice(0, 16), r - 8, 4); ctx.restore();
      });
      ctx.beginPath(); ctx.moveTo(cx - 10, 2); ctx.lineTo(cx + 10, 2); ctx.lineTo(cx, 24); ctx.closePath();
      ctx.fillStyle = "#fff"; ctx.fill();
    }
    q(el, '[data-r="entries"]').oninput = function () { lsSet("wheel", list()); drawWheel(); };
    q(el, '[data-r="spin"]').onclick = function () {
      if (spinning) return; var items = list(); if (!items.length) return;
      spinning = true;
      var target = angle + Math.PI * 2 * (4 + Math.random() * 3) + Math.random() * Math.PI * 2;
      var start = angle, t0 = performance.now();
      function frame(now) {
        var p = Math.min(1, (now - t0) / 3200), ease = 1 - Math.pow(1 - p, 3);
        angle = start + (target - start) * ease; drawWheel();
        if (p < 1) requestAnimationFrame(frame);
        else { spinning = false;
          var seg = Math.PI * 2 / items.length;
          var idx = Math.floor(((((-Math.PI / 2 - angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / seg) % items.length;
          q(el, '[data-r="res"]').innerHTML = "🎡 The wheel chose <b>" + esc(items[idx]) + "</b>"; chime(); }
      }
      requestAnimationFrame(frame);
    };
    drawWheel();
  });

  /* ================= 60 Habits ================= */
  add("his-060", "✅", "Habit & Daily Checklist", "Tools", "Daily habits with streaks and a week view, saved locally.", function (el) {
    var habits = lsGet("habits", [{ name: "Read 10 minutes", days: {} }, { name: "Exercise", days: {} }]);
    function dayKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
    function streak(h) {
      var n = 0, d = new Date();
      if (!h.days[dayKey(d)]) d.setDate(d.getDate() - 1);
      while (h.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
    function render() {
      var today = dayKey(new Date());
      var week = []; for (var i = 6; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); week.push(d); }
      el.innerHTML = '<div class="q-row"><input class="q-in" data-r="new" placeholder="New habit…" style="flex:1;min-width:180px">' +
        '<button type="button" class="q-btn" data-r="add">Add habit</button></div>' +
        (habits.length ? habits.map(function (h, hi) {
          return '<div class="q-row" style="margin:8px 0"><label class="q-label" style="font-size:16px;color:var(--text,#eee)"><input type="checkbox" data-h="' + hi + '"' + (h.days[today] ? " checked" : "") + ' style="width:auto;transform:scale(1.4)"> ' + esc(h.name) + "</label>" +
            "<span class='q-label'>🔥 " + streak(h) + " day streak</span><span>" +
            week.map(function (d) { return '<span title="' + dayKey(d) + '" style="display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:3px;background:' + (h.days[dayKey(d)] ? "#34d399" : "var(--line,#444)") + '"></span>'; }).join("") +
            '</span><button type="button" class="q-btn" data-del="' + hi + '">✕</button></div>';
        }).join("") : '<p class="q-label">No habits yet — add your first above.</p>') +
        '<div class="q-out">' + habits.filter(function (h) { return h.days[today]; }).length + " of " + habits.length + " done today. Squares show the last 7 days.</div>";
      q(el, '[data-r="add"]').onclick = function () {
        var name = q(el, '[data-r="new"]').value.trim(); if (!name) return;
        habits.push({ name: name, days: {} }); lsSet("habits", habits); render();
      };
      qa(el, "[data-h]").forEach(function (c) { c.onchange = function () {
        var h = habits[+c.getAttribute("data-h")];
        if (c.checked) h.days[today] = 1; else delete h.days[today];
        lsSet("habits", habits); render(); }; });
      qa(el, "[data-del]").forEach(function (b) { b.onclick = function () { habits.splice(+b.getAttribute("data-del"), 1); lsSet("habits", habits); render(); }; });
    }
    render();
  });

  /* ================= 61 Periodic table ================= */
  add("his-061", "⚛️", "Periodic Table Interactive", "Learn", "All 118 elements — tap any tile for details.", function (el) {
    /* symbol|name|mass|category, in atomic-number order */
    var RAW = "H|Hydrogen|1.008|nonmetal;He|Helium|4.003|noble;Li|Lithium|6.94|alkali;Be|Beryllium|9.012|alkaline;B|Boron|10.81|metalloid;C|Carbon|12.011|nonmetal;N|Nitrogen|14.007|nonmetal;O|Oxygen|15.999|nonmetal;F|Fluorine|18.998|halogen;Ne|Neon|20.180|noble;" +
    "Na|Sodium|22.990|alkali;Mg|Magnesium|24.305|alkaline;Al|Aluminium|26.982|post;Si|Silicon|28.085|metalloid;P|Phosphorus|30.974|nonmetal;S|Sulfur|32.06|nonmetal;Cl|Chlorine|35.45|halogen;Ar|Argon|39.948|noble;" +
    "K|Potassium|39.098|alkali;Ca|Calcium|40.078|alkaline;Sc|Scandium|44.956|transition;Ti|Titanium|47.867|transition;V|Vanadium|50.942|transition;Cr|Chromium|51.996|transition;Mn|Manganese|54.938|transition;Fe|Iron|55.845|transition;Co|Cobalt|58.933|transition;Ni|Nickel|58.693|transition;Cu|Copper|63.546|transition;Zn|Zinc|65.38|transition;Ga|Gallium|69.723|post;Ge|Germanium|72.630|metalloid;As|Arsenic|74.922|metalloid;Se|Selenium|78.971|nonmetal;Br|Bromine|79.904|halogen;Kr|Krypton|83.798|noble;" +
    "Rb|Rubidium|85.468|alkali;Sr|Strontium|87.62|alkaline;Y|Yttrium|88.906|transition;Zr|Zirconium|91.224|transition;Nb|Niobium|92.906|transition;Mo|Molybdenum|95.95|transition;Tc|Technetium|98|transition;Ru|Ruthenium|101.07|transition;Rh|Rhodium|102.91|transition;Pd|Palladium|106.42|transition;Ag|Silver|107.87|transition;Cd|Cadmium|112.41|transition;In|Indium|114.82|post;Sn|Tin|118.71|post;Sb|Antimony|121.76|metalloid;Te|Tellurium|127.60|metalloid;I|Iodine|126.90|halogen;Xe|Xenon|131.29|noble;" +
    "Cs|Caesium|132.91|alkali;Ba|Barium|137.33|alkaline;La|Lanthanum|138.91|lanthanide;Ce|Cerium|140.12|lanthanide;Pr|Praseodymium|140.91|lanthanide;Nd|Neodymium|144.24|lanthanide;Pm|Promethium|145|lanthanide;Sm|Samarium|150.36|lanthanide;Eu|Europium|151.96|lanthanide;Gd|Gadolinium|157.25|lanthanide;Tb|Terbium|158.93|lanthanide;Dy|Dysprosium|162.50|lanthanide;Ho|Holmium|164.93|lanthanide;Er|Erbium|167.26|lanthanide;Tm|Thulium|168.93|lanthanide;Yb|Ytterbium|173.05|lanthanide;Lu|Lutetium|174.97|lanthanide;" +
    "Hf|Hafnium|178.49|transition;Ta|Tantalum|180.95|transition;W|Tungsten|183.84|transition;Re|Rhenium|186.21|transition;Os|Osmium|190.23|transition;Ir|Iridium|192.22|transition;Pt|Platinum|195.08|transition;Au|Gold|196.97|transition;Hg|Mercury|200.59|transition;Tl|Thallium|204.38|post;Pb|Lead|207.2|post;Bi|Bismuth|208.98|post;Po|Polonium|209|post;At|Astatine|210|halogen;Rn|Radon|222|noble;" +
    "Fr|Francium|223|alkali;Ra|Radium|226|alkaline;Ac|Actinium|227|actinide;Th|Thorium|232.04|actinide;Pa|Protactinium|231.04|actinide;U|Uranium|238.03|actinide;Np|Neptunium|237|actinide;Pu|Plutonium|244|actinide;Am|Americium|243|actinide;Cm|Curium|247|actinide;Bk|Berkelium|247|actinide;Cf|Californium|251|actinide;Es|Einsteinium|252|actinide;Fm|Fermium|257|actinide;Md|Mendelevium|258|actinide;No|Nobelium|259|actinide;Lr|Lawrencium|266|actinide;" +
    "Rf|Rutherfordium|267|transition;Db|Dubnium|268|transition;Sg|Seaborgium|269|transition;Bh|Bohrium|270|transition;Hs|Hassium|277|transition;Mt|Meitnerium|278|transition;Ds|Darmstadtium|281|transition;Rg|Roentgenium|282|transition;Cn|Copernicium|285|transition;Nh|Nihonium|286|post;Fl|Flerovium|289|post;Mc|Moscovium|290|post;Lv|Livermorium|293|post;Ts|Tennessine|294|halogen;Og|Oganesson|294|noble";
    var E = RAW.split(";").map(function (s, i) { var p = s.split("|"); return { z: i + 1, sym: p[0], name: p[1], mass: p[2], cat: p[3] }; });
    var COLORS = { alkali: "#f87171", alkaline: "#fb923c", transition: "#facc15", post: "#a3e635", metalloid: "#2dd4bf", nonmetal: "#38bdf8", halogen: "#818cf8", noble: "#c084fc", lanthanide: "#f472b6", actinide: "#e879f9" };
    var bySym = {}; E.forEach(function (e) { bySym[e.sym] = e; });
    var ROWS = [
      ["H", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "", "He"],
      ["Li", "Be", "", "", "", "", "", "", "", "", "", "", "B", "C", "N", "O", "F", "Ne"],
      ["Na", "Mg", "", "", "", "", "", "", "", "", "", "", "Al", "Si", "P", "S", "Cl", "Ar"],
      ["K", "Ca", "Sc", "Ti", "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ga", "Ge", "As", "Se", "Br", "Kr"],
      ["Rb", "Sr", "Y", "Zr", "Nb", "Mo", "Tc", "Ru", "Rh", "Pd", "Ag", "Cd", "In", "Sn", "Sb", "Te", "I", "Xe"],
      ["Cs", "Ba", "La*", "Hf", "Ta", "W", "Re", "Os", "Ir", "Pt", "Au", "Hg", "Tl", "Pb", "Bi", "Po", "At", "Rn"],
      ["Fr", "Ra", "Ac*", "Rf", "Db", "Sg", "Bh", "Hs", "Mt", "Ds", "Rg", "Cn", "Nh", "Fl", "Mc", "Lv", "Ts", "Og"],
      ["", "", "La", "Ce", "Pr", "Nd", "Pm", "Sm", "Eu", "Gd", "Tb", "Dy", "Ho", "Er", "Tm", "Yb", "Lu", ""],
      ["", "", "Ac", "Th", "Pa", "U", "Np", "Pu", "Am", "Cm", "Bk", "Cf", "Es", "Fm", "Md", "No", "Lr", ""]
    ];
    el.innerHTML = '<div style="overflow-x:auto"><div data-r="grid" style="display:grid;grid-template-columns:repeat(18,minmax(34px,1fr));gap:3px;min-width:640px"></div></div>' +
      '<div class="q-row" style="margin-top:8px">' + Object.keys(COLORS).map(function (k) { return '<span class="q-label"><span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:' + COLORS[k] + '"></span> ' + k + "</span>"; }).join("") + "</div>" +
      '<div class="q-out">Tap an element. ' + E.length + " elements loaded.</div>";
    var grid = q(el, '[data-r="grid"]');
    grid.innerHTML = ROWS.map(function (row) {
      return row.map(function (sym) {
        if (!sym) return "<span></span>";
        if (sym === "La*" || sym === "Ac*") return '<span style="text-align:center;font-size:11px;color:var(--muted,#999);align-self:center">' + sym + "</span>";
        var e = bySym[sym];
        return '<button type="button" data-sym="' + sym + '" title="' + esc(e.name) + '" style="padding:4px 0;border:0;border-radius:6px;cursor:pointer;background:' + COLORS[e.cat] + ';color:#111;font-weight:700;font-size:13px;line-height:1.15"><span style="display:block;font-size:9px;font-weight:400">' + e.z + "</span>" + sym + "</button>";
      }).join("");
    }).join("");
    grid.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-sym]"); if (!b) return;
      var e = bySym[b.getAttribute("data-sym")];
      out(el, "<b>" + e.z + " · " + esc(e.sym) + " — " + esc(e.name) + "</b><br>Atomic mass ≈ " + esc(e.mass) + " u · category: " + esc(e.cat) +
        (e.z > 92 ? "<br>Transuranium — synthetic / trace only." : ""));
    });
  });

  /* ================= 62 ASCII & Unicode picker ================= */
  add("his-062", "✂️", "ASCII & Unicode Art Picker", "Tools", "Symbols, arrows, blocks and box-drawing — tap to copy.", function (el) {
    var CATS = {
      Symbols: "★ ☆ ♥ ♡ ♠ ♣ ♦ ● ○ ■ □ ▲ △ ▼ ▽ ◆ ◇ ✦ ✧ ✚ ✖ ✔ ✘ ☀ ☁ ☂ ☃ ☎ ✉ ✈ ⚑ ⚐ ♪ ♫ ☯ ☮ ⚛ ⚙ ⛔ ⏰ ⌛ ∞ π √ ∑ ∫ ≈ ≠ ≤ ≥ ± ÷ × ° µ Ω α β γ δ θ λ φ ω",
      Arrows: "← → ↑ ↓ ↔ ↕ ↖ ↗ ↘ ↙ ⇐ ⇒ ⇑ ⇓ ⇔ ⟵ ⟶ ↩ ↪ ⤴ ⤵ ➜ ➤ ⬆ ⬇ ⬅ ➡ 🔙",
      Blocks: "█ ▓ ▒ ░ ▀ ▄ ▌ ▐ ▖ ▗ ▘ ▝ ▚ ▞ ▙ ▟ ▛ ▜ ■ □ ▢ ▣ ▤ ▥ ▦ ▧ ▨ ▩ ▪ ▫",
      "Box drawing": "─ │ ┌ ┐ └ ┘ ├ ┤ ┬ ┴ ┼ ═ ║ ╔ ╗ ╚ ╝ ╠ ╣ ╦ ╩ ╬ ┄ ┅ ┆ ┇ ┈ ┉ ┊ ┋ ╌ ╍ ╎ ╏",
      Math: "∀ ∃ ∅ ∇ ∈ ∉ ∋ ∏ ∑ − ∕ ∗ ∘ ∙ √ ∛ ∜ ∝ ∞ ∠ ∧ ∨ ∩ ∪ ∫ ∴ ∵ ∶ ∷ ∼ ≃ ≅ ≈ ≠ ≡ ≤ ≥ ⊂ ⊃ ⊆ ⊇ ⊕ ⊗ ⊥ ⋅",
      Currency: "$ € £ ¥ ₹ ₽ ₩ ₺ ₴ ₦ ₱ ฿ ₫ ₪ ₡ ₲ ₵ ¢ ¤",
      Faces: "(◕‿◕) (¬‿¬) ¯\\_(ツ)_/¯ (╯°□°)╯︵ ┻━┻ (づ｡◕‿‿◕｡)づ (•_•) (⌐■_■) ʕ•ᴥ•ʔ (ᵔᴥᵔ) (≧◡≦) (╥﹏╥) ᕙ(⇀‸↼‶)ᕗ"
    };
    el.innerHTML = '<div class="q-row">' + Object.keys(CATS).map(function (k, i) { return '<button type="button" class="q-btn" data-cat="' + esc(k) + '"' + (i ? "" : ' style="outline:2px solid currentColor"') + ">" + esc(k) + "</button>"; }).join("") + "</div>" +
      '<div class="q-row" data-r="grid"></div><div class="q-out">Tap a symbol to copy it. (Kaomoji live in the Faces tab here too.)</div>';
    function show(cat) {
      q(el, '[data-r="grid"]').innerHTML = CATS[cat].split(" ").filter(Boolean).map(function (s) {
        return '<button type="button" class="q-btn his-copy" data-copy="' + esc(s) + '" style="font-size:19px;min-width:52px">' + esc(s) + "</button>";
      }).join("");
    }
    qa(el, "[data-cat]").forEach(function (b) { b.onclick = function () {
      qa(el, "[data-cat]").forEach(function (x) { x.style.outline = ""; }); b.style.outline = "2px solid currentColor";
      show(b.getAttribute("data-cat")); }; });
    show("Symbols");
  });

  /* ================= 63 Lorem ipsum ================= */
  add("his-063", "📄", "Lorem Ipsum Generator", "Tools", "Paragraphs, sentences or words — classic, tech or food flavour.", function (el) {
    var BANKS = {
      Classic: "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur",
      Tech: "server cloud quantum algorithm interface pixel bandwidth latency cache deploy compile runtime database network protocol encryption render vector shader kernel buffer socket thread async await promise module component state props query index schema migration backup cluster node edge",
      Food: "pizza pasta sushi burger taco salad ramen curry pancake waffle avocado mango basil garlic ginger lemon honey cheese tomato pepper onion mushroom spinach quinoa salmon chicken chocolate vanilla cinnamon"
    };
    el.innerHTML = '<div class="q-row"><select class="q-in" data-r="bank">' + Object.keys(BANKS).map(function (k) { return "<option>" + k + "</option>"; }).join("") + "</select>" +
      '<select class="q-in" data-r="unit"><option>Paragraphs</option><option>Sentences</option><option>Words</option></select>' +
      '<input class="q-in" data-r="n" type="number" value="3" min="1" max="50" style="width:80px">' +
      '<button type="button" class="q-btn" data-r="go">Generate</button><span data-r="copy"></span></div><div class="q-out"></div>';
    function gen() {
      var words = BANKS[q(el, '[data-r="bank"]').value].split(" ");
      var n = Math.max(1, Math.min(50, parseInt(q(el, '[data-r="n"]').value, 10) || 3));
      var unit = q(el, '[data-r="unit"]').value;
      function word() { return words[Math.floor(Math.random() * words.length)]; }
      function sentence() { var len = 6 + Math.floor(Math.random() * 9), s = [];
        for (var i = 0; i < len; i++) s.push(word());
        s[0] = s[0][0].toUpperCase() + s[0].slice(1); return s.join(" ") + "."; }
      var text;
      if (unit === "Words") { var ws = []; for (var i = 0; i < n; i++) ws.push(word()); text = ws.join(" "); }
      else if (unit === "Sentences") { var ss = []; for (var j = 0; j < n; j++) ss.push(sentence()); text = ss.join(" "); }
      else { var ps = []; for (var k = 0; k < n; k++) { var s2 = []; for (var m = 0; m < 4; m++) s2.push(sentence()); ps.push(s2.join(" ")); } text = ps.join("\n\n"); }
      out(el, esc(text));
      q(el, '[data-r="copy"]').innerHTML = copyBtn(text);
    }
    q(el, '[data-r="go"]').onclick = gen; gen();
  });

  /* ================= 64 IP & browser info ================= */
  add("his-064", "🖥️", "IP & Browser Info Card", "Tools", "Your browser, screen, timezone — and public IP if reachable.", function (el) {
    var rows = [
      ["Browser / UA", navigator.userAgent], ["Language(s)", (navigator.languages || [navigator.language]).join(", ")],
      ["Platform", navigator.platform || "—"], ["CPU cores", navigator.hardwareConcurrency || "—"],
      ["Device memory", navigator.deviceMemory ? navigator.deviceMemory + " GB (approx)" : "not reported"],
      ["Screen", screen.width + "×" + screen.height + " @ " + (window.devicePixelRatio || 1) + "x, color depth " + screen.colorDepth],
      ["Window", innerWidth + "×" + innerHeight], ["Timezone", Intl.DateTimeFormat().resolvedOptions().timeZone],
      ["Local time", new Date().toString()], ["Online", navigator.onLine ? "yes" : "no"],
      ["Touch points", navigator.maxTouchPoints || 0], ["Cookies enabled", navigator.cookieEnabled ? "yes" : "no"]
    ];
    el.innerHTML = '<div class="q-out">' + rows.map(function (r) { return "<b>" + esc(r[0]) + ":</b> " + esc(r[1]); }).join("<br>") +
      '<br><b>Public IP:</b> <span data-r="ip">checking…</span></div>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="again">Check IP again</button></div>';
    function checkIp() {
      var slot = q(el, '[data-r="ip"]'); slot.textContent = "checking…";
      fetch("https://api.ipify.org?format=json").then(function (r) { return r.json(); })
        .then(function (d) { slot.textContent = d.ip || "unknown"; })
        .catch(function () { slot.textContent = "blocked / offline (the free ipify lookup didn't answer)"; });
    }
    q(el, '[data-r="again"]').onclick = checkIp; checkIp();
  });

  /* ================= 65 Drawing canvas ================= */
  add("his-065", "🖌️", "Mini Drawing Canvas", "Fun", "Draw with brush size and color, export as PNG.", function (el) {
    el.innerHTML = '<div class="q-row"><input type="color" class="q-in" data-r="color" value="#78b2ff" style="width:64px;height:44px;padding:4px">' +
      '<label class="q-label">Brush <input type="range" data-r="size" min="1" max="40" value="5" style="width:140px"></label>' +
      '<button type="button" class="q-btn" data-r="eraser">🧽 Eraser</button><button type="button" class="q-btn" data-r="clear">Clear</button>' +
      '<button type="button" class="q-btn" data-r="dl">⬇ PNG</button></div>' +
      '<canvas data-r="cv" width="720" height="420" style="width:100%;max-width:720px;background:#101826;border:1px solid var(--line,#444);border-radius:14px;touch-action:none;cursor:crosshair"></canvas>';
    var cv = q(el, '[data-r="cv"]'), ctx = cv.getContext("2d"), drawing = false, last = null, erasing = false;
    ctx.fillStyle = "#101826"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.lineCap = ctx.lineJoin = "round";
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
    cv.addEventListener("pointerdown", function (e) { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", function (e) {
      if (!drawing) return; var p = pos(e);
      ctx.strokeStyle = erasing ? "#101826" : q(el, '[data-r="color"]').value;
      ctx.lineWidth = +q(el, '[data-r="size"]').value;
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p;
    });
    ["pointerup", "pointercancel"].forEach(function (ev) { cv.addEventListener(ev, function () { drawing = false; }); });
    q(el, '[data-r="eraser"]').onclick = function (e) { erasing = !erasing; e.target.textContent = erasing ? "🖌 Brush" : "🧽 Eraser"; };
    q(el, '[data-r="clear"]').onclick = function () { ctx.fillStyle = "#101826"; ctx.fillRect(0, 0, cv.width, cv.height); };
    q(el, '[data-r="dl"]').onclick = function () { cv.toBlob(function (b) { if (b) download("nexus-drawing.png", b); }); };
  });

  /* ---------- 66–85 state appliers ---------- */
  function applyWallpaper(src, isVideo) {
    ensureBaseCss();
    var old = document.getElementById("qhis-wallpaper"); if (old) old.remove();
    document.body.classList.toggle("qhis-wall", !!src);
    if (!src) return;
    var div = document.createElement("div"); div.id = "qhis-wallpaper";
    div.innerHTML = isVideo ? '<video autoplay muted loop playsinline></video>' : "<img alt=''>";
    div.firstChild.src = src;
    document.body.prepend(div);
  }
  var originalLogoHtml = null, originalTitle = document.title;
  function applyLogo(name) {
    var logo = document.getElementById("nexusLogo");
    if (logo && originalLogoHtml == null) originalLogoHtml = logo.innerHTML;
    if (!name) {
      if (logo && originalLogoHtml != null) logo.innerHTML = originalLogoHtml;
      document.title = originalTitle; lsSet("logo", null); return;
    }
    if (logo) { logo.textContent = name; logo.setAttribute("aria-label", name); }
    document.title = name; lsSet("logo", name);
  }
  var FONTS = {
    "Inter / system": "Inter,system-ui,'Segoe UI',Roboto,Arial,sans-serif",
    "JetBrains Mono / monospace": "'JetBrains Mono',ui-monospace,SFMono-Regular,Consolas,'Courier New',monospace",
    "Georgia serif": "Georgia,'Times New Roman',serif",
    "Comic Neue / comic": "'Comic Neue','Comic Sans MS','Chalkboard SE',cursive"
  };
  function applyFont(name) {
    ensureBaseCss();
    if (!name || !FONTS[name]) { document.body.classList.remove("qhis-font"); document.body.style.removeProperty("--his-font"); lsSet("font", null); return; }
    document.body.style.setProperty("--his-font", FONTS[name]);
    document.body.classList.add("qhis-font"); lsSet("font", name);
  }
  function applyAccent(hex) {
    if (!hex) {
      ["--accent", "--blue"].forEach(function (v) { document.documentElement.style.removeProperty(v); document.body.style.removeProperty(v); });
      lsSet("accent", null); return;
    }
    document.documentElement.style.setProperty("--accent", hex);
    document.documentElement.style.setProperty("--blue", hex);
    document.body.style.setProperty("--accent", hex);
    lsSet("accent", hex);
  }
  var chameleonTimer = null;
  function timePalette() {
    var h = new Date().getHours();
    if (h >= 5 && h < 8) return ["Dawn gold", "#f6c177", "#171208"];
    if (h >= 8 && h < 12) return ["Morning blue", "#78b2ff", "#0a1120"];
    if (h >= 12 && h < 17) return ["Afternoon teal", "#2dd4bf", "#07181a"];
    if (h >= 17 && h < 20) return ["Sunset", "#fb923c", "#1c0f14"];
    if (h >= 20 && h < 23) return ["Evening indigo", "#818cf8", "#0e0f24"];
    return ["Night violet", "#a78bfa", "#100a24"];
  }
  function applyChameleonAuto(on) {
    if (chameleonTimer) { clearInterval(chameleonTimer); chameleonTimer = null; }
    if (!on) {
      var s = document.getElementById("quantum-his-chameleon"); if (s) s.remove();
      lsSet("chameleon-auto", null); return;
    }
    function paint() {
      var p = timePalette();
      var st = document.getElementById("quantum-his-chameleon");
      if (!st) { st = document.createElement("style"); st.id = "quantum-his-chameleon"; document.head.appendChild(st); }
      st.textContent = "body{background:" + p[2] + "!important;--bg:" + p[2] + ";--page:" + p[2] + ";--accent:" + p[1] + ";--blue:" + p[1] + "}";
    }
    paint(); chameleonTimer = setInterval(paint, 60000); lsSet("chameleon-auto", 1);
  }

  /* ================= 66 Command palette ================= */
  add("his-066", "⌘", "Command Palette (Ctrl+K)", "Themes", "Jump to any tool or page from the keyboard.", function (el) {
    el.innerHTML = '<p class="q-label">Nexus already has a command palette: press <b>Ctrl+K</b> (⌘K on Mac) anywhere, type to filter, ↑↓ to move, Enter to run. It includes every Quantum tool.</p>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="open">Open command palette</button>' +
      '<button type="button" class="q-btn" data-r="off">Off / reset (close palette)</button></div>' +
      '<div class="q-row"><input class="q-in" data-r="filter" placeholder="…or filter Quantum tools here" style="flex:1;min-width:200px"></div><div class="q-out" data-r="list"></div>';
    function openExisting() {
      var btn = document.getElementById("paletteBtn");
      if (btn) { btn.click(); return true; }
      return false;
    }
    q(el, '[data-r="open"]').onclick = function () {
      if (!openExisting()) q(el, '[data-r="list"]').textContent = "Palette button not found on this page — use the filter below instead.";
    };
    q(el, '[data-r="off"]').onclick = function () {
      var m = document.getElementById("paletteModal"); if (m) m.hidden = true;
      q(el, '[data-r="filter"]').value = ""; render("");
    };
    function render(filter) {
      var list = F.filter(function (f) { return !filter || (f.name + " " + f.desc).toLowerCase().indexOf(filter.toLowerCase()) >= 0; }).slice(0, 30);
      q(el, '[data-r="list"]').innerHTML = list.map(function (f) {
        return '<button type="button" class="q-btn" data-open="' + esc(f.id) + '">' + esc(f.icon) + " " + esc(f.name) + "</button>";
      }).join("") || "No match.";
      qa(el, "[data-open]").forEach(function (b) { b.onclick = function () {
        if (window.NexusQuantum && NexusQuantum.open) NexusQuantum.open(b.getAttribute("data-open"));
      }; });
    }
    q(el, '[data-r="filter"]').oninput = function (e) { render(e.target.value.trim()); };
    render("");
  });

  /* ================= 67–71 main themes ================= */
  add("his-067", "🕰️", "Classic 1998 Retro Google Theme", "Themes", "White page, serif logo, blue links — like search in 1998.", function (el) {
    themePanel(el, "retro1998", "1998 Retro", "Applies a 1998-style skin to the whole page (white, Times, underlined blue links). Saved until you turn it off.");
  });
  add("his-068", "🌆", "Cyberpunk / Neon Grid Theme", "Themes", "Neon pink and cyan with scanlines.", function (el) {
    themePanel(el, "cyberpunk", "Cyberpunk Neon", "Deep purple page, neon borders, glowing logo and CRT scanlines over everything. Saved until you turn it off.");
  });
  add("his-069", "🌑", "OLED Pitch-Black Theme", "Themes", "True #000 black — saves battery on OLED screens.", function (el) {
    themePanel(el, "oled", "OLED Pitch-Black", "Backgrounds go pure #000000 and glows switch off. Saved until you turn it off.");
  });
  add("his-070", "🪟", "Glassmorphism Frosted UI", "Themes", "Frosted translucent panels over a colour gradient.", function (el) {
    themePanel(el, "glass", "Glassmorphism", "Cards and search become frosted glass (backdrop blur) over a blue–purple–teal gradient. Saved until you turn it off.");
  });
  add("his-071", "💾", "Windows 95 / XP Nostalgia Skin", "Themes", "Teal desktop, grey windows and a working taskbar.", function (el) {
    themePanel(el, "win95", "Windows 95", "Teal background, grey bevelled windows, plus a working taskbar: Start menu links and a live clock at the bottom. Saved until you turn it off.");
  });

  /* ================= 72 Wallpaper ================= */
  add("his-072", "🖼️", "Custom Wallpaper & Video Background", "Themes", "Upload your own image or video as the page background.", function (el) {
    el.innerHTML = '<p class="q-label">Pick an image or video. Images under ~1.5 MB are saved on this device and return after reload; videos play for this session only (too big to store).</p>' +
      '<div class="q-row"><input type="file" class="q-in" data-r="file" accept="image/*,video/*">' +
      '<button type="button" class="q-btn" data-r="off">Off / remove wallpaper</button></div><div class="q-out"></div>';
    out(el, lsGet("wallpaper-img", null) ? "✅ A saved image wallpaper is on." : "No custom wallpaper right now.");
    q(el, '[data-r="file"]').onchange = function (e) {
      var file = e.target.files[0]; if (!file) return;
      if (file.type.indexOf("video") === 0) {
        applyWallpaper(URL.createObjectURL(file), true);
        out(el, "🎬 Video wallpaper on for this session (not saved — reload clears it).");
      } else {
        var reader = new FileReader();
        reader.onload = function () {
          applyWallpaper(reader.result, false);
          if (reader.result.length < 1500000) { lsSet("wallpaper-img", reader.result); out(el, "✅ Image wallpaper on and saved for next visit."); }
          else { lsSet("wallpaper-img", null); out(el, "✅ Image wallpaper on for this session (file too large to save for reload)."); }
        };
        reader.readAsDataURL(file);
      }
    };
    q(el, '[data-r="off"]').onclick = function () { applyWallpaper(null); lsSet("wallpaper-img", null); out(el, "Wallpaper removed — normal dark Nexus."); };
  });

  /* ================= 73 Time-of-day / chameleon ================= */
  add("his-073", "🦎", "Dynamic Time-of-Day Theme", "Themes", "Palette follows dawn, day, sunset and night.", function (el) {
    var p = timePalette();
    var existing = null;
    try { existing = localStorage.getItem("nexus2-chameleon"); } catch (e) {}
    el.innerHTML = '<p class="q-label">Right now it is the <b>' + esc(p[0]) + '</b> palette. Nexus also has the built-in 🦎 Chameleon (top bar) which adapts to time, weather and search mood' +
      (existing ? " — its saved mode is “" + esc(existing) + "”." : ".") + "</p>" +
      '<div class="q-row"><button type="button" class="q-btn" data-r="on">Turn on time-of-day colours</button>' +
      '<button type="button" class="q-btn" data-r="cham">Open 🦎 Chameleon menu</button>' +
      '<button type="button" class="q-btn" data-r="off">Off / reset</button></div><div class="q-out"></div>';
    function show() { out(el, lsGet("chameleon-auto", null) ? "✅ Time-of-day colours on (" + esc(timePalette()[0]) + "), saved. They update every minute." : "Off — normal dark Nexus (the 🦎 Chameleon still does its own thing)."); }
    q(el, '[data-r="on"]').onclick = function () { applyChameleonAuto(true); show(); };
    q(el, '[data-r="off"]').onclick = function () { applyChameleonAuto(false); show(); };
    q(el, '[data-r="cham"]').onclick = function () {
      var b = document.querySelector(".chameleon-btn");
      if (b) { window.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(function () { b.click(); }, 350); }
      else out(el, "Chameleon button not found on this page.");
    };
    show();
  });

  /* ================= 74 Logo & title ================= */
  add("his-074", "✏️", "Custom Logo & Title Editor", "Themes", "Rename Nexus locally — logo text and tab title.", function (el) {
    el.innerHTML = '<div class="q-row"><input class="q-in" data-r="name" placeholder="Your name for Nexus" value="' + esc(lsGet("logo", "") || "") + '" maxlength="24" style="flex:1;min-width:180px">' +
      '<button type="button" class="q-btn" data-r="apply">Apply</button><button type="button" class="q-btn" data-r="off">Off / reset to Nexus</button></div><div class="q-out"></div>';
    function show() { var n = lsGet("logo", null); out(el, n ? "✅ Logo and tab title now say “" + esc(n) + "” (saved on this device only)." : "Using the original Nexus logo and title."); }
    q(el, '[data-r="apply"]').onclick = function () {
      var n = q(el, '[data-r="name"]').value.trim(); if (!n) { out(el, "Type a name first."); return; }
      applyLogo(n); show();
    };
    q(el, '[data-r="off"]').onclick = function () { applyLogo(null); q(el, '[data-r="name"]').value = ""; show(); };
    show();
  });

  /* ================= 75 Font switcher ================= */
  add("his-075", "🔤", "Font Switcher", "Themes", "System, mono, Georgia or comic — local font stacks only.", function (el) {
    el.innerHTML = '<div class="q-row">' + Object.keys(FONTS).map(function (k) {
      return '<button type="button" class="q-btn" data-font="' + esc(k) + '" style="font-family:' + esc(FONTS[k]) + '">' + esc(k) + "</button>"; }).join("") +
      '<button type="button" class="q-btn" data-r="off">Off / reset font</button></div><div class="q-out"></div>';
    function show() { var f = lsGet("font", null); out(el, f ? "✅ Font: " + esc(f) + " (saved; uses fonts already on your device — nothing downloaded)." : "Default Nexus font."); }
    qa(el, "[data-font]").forEach(function (b) { b.onclick = function () { applyFont(b.getAttribute("data-font")); show(); }; });
    q(el, '[data-r="off"]').onclick = function () { applyFont(null); show(); };
    show();
  });

  /* ---------- overlay engines (76–85) ---------- */
  function setZen(on) {
    ensureBaseCss();
    document.body.classList.toggle("qhis-zen", !!on);
    lsSet("zen", on ? 1 : null);
    var old = document.getElementById("qhis-zen-exit"); if (old) old.remove();
    if (on) {
      var b = document.createElement("button"); b.id = "qhis-zen-exit"; b.type = "button"; b.textContent = "✕ Exit Zen (Esc)";
      b.onclick = function () { setZen(false); };
      document.body.appendChild(b);
      window.scrollTo({ top: 0 });
      var q = document.getElementById("q"); if (q) setTimeout(function () { q.focus(); }, 60);
    }
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("qhis-zen")) setZen(false);
  });
  var particleState = { raf: null, mouse: { x: -999, y: -999 } };
  function setParticles(on, density) {
    ensureBaseCss();
    if (particleState.raf) cancelAnimationFrame(particleState.raf);
    var old = document.getElementById("qhis-particles"); if (old) old.remove();
    lsSet("particles", on ? (density || 90) : null);
    if (!on) return;
    var cv = document.createElement("canvas"); cv.id = "qhis-particles"; document.body.appendChild(cv);
    var ctx = cv.getContext("2d"), stars = [];
    function resize() { cv.width = innerWidth; cv.height = innerHeight; }
    resize(); window.addEventListener("resize", resize);
    var n = density || 90;
    for (var i = 0; i < n; i++) stars.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4, r: 0.6 + Math.random() * 1.8 });
    document.addEventListener("mousemove", function (e) { particleState.mouse.x = e.clientX; particleState.mouse.y = e.clientY; });
    function frame() {
      if (!document.getElementById("qhis-particles")) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      var accent = getComputedStyle(document.body).getPropertyValue("--accent") || "#78b2ff";
      stars.forEach(function (s) {
        var dx = s.x - particleState.mouse.x, dy = s.y - particleState.mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 12000 && d2 > 1) { var f = 26 / d2; s.vx += dx * f * 0.02; s.vy += dy * f * 0.02; }
        s.vx *= 0.985; s.vy *= 0.985;
        s.x += s.vx + 0.08; s.y += s.vy;
        if (s.x < 0) s.x = cv.width; if (s.x > cv.width) s.x = 0;
        if (s.y < 0) s.y = cv.height; if (s.y > cv.height) s.y = 0;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fillStyle = accent; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
      });
      particleState.raf = requestAnimationFrame(frame);
    }
    frame();
  }
  var weatherFx = { raf: null };
  function setWeatherFx(mode) { /* mode: null | "rain" | "snow" */
    ensureBaseCss();
    if (weatherFx.raf) cancelAnimationFrame(weatherFx.raf);
    var old = document.getElementById("qhis-weatherfx"); if (old) old.remove();
    lsSet("weatherfx", mode || null);
    if (!mode) return;
    var cv = document.createElement("canvas"); cv.id = "qhis-weatherfx"; document.body.appendChild(cv);
    var ctx = cv.getContext("2d"), drops = [];
    function resize() { cv.width = innerWidth; cv.height = innerHeight; }
    resize(); window.addEventListener("resize", resize);
    for (var i = 0; i < 160; i++) drops.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, s: 0.6 + Math.random(), drift: Math.random() * 6.28 });
    function frame(t) {
      if (!document.getElementById("qhis-weatherfx")) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      drops.forEach(function (d) {
        if (mode === "rain") {
          d.y += 11 * d.s; d.x += 2.2 * d.s;
          ctx.strokeStyle = "rgba(140,190,255,.55)"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y - 13 * d.s); ctx.stroke();
        } else {
          d.y += 1.1 * d.s; d.x += Math.sin(t / 900 + d.drift) * 0.6;
          ctx.fillStyle = "rgba(255,255,255,.9)";
          ctx.beginPath(); ctx.arc(d.x, d.y, 1.4 + d.s * 1.8, 0, 7); ctx.fill();
        }
        if (d.y > cv.height + 16) { d.y = -16; d.x = Math.random() * cv.width; }
        if (d.x > cv.width + 16) d.x = -16;
      });
      weatherFx.raf = requestAnimationFrame(frame);
    }
    weatherFx.raf = requestAnimationFrame(frame);
  }
  function setBottomBar(on) {
    ensureBaseCss();
    var old = document.getElementById("qhis-bottombar"); if (old) old.remove();
    document.body.classList.toggle("qhis-bottombar-on", !!on);
    lsSet("bottombar", on ? 1 : null);
    if (!on) return;
    var nav = document.createElement("nav"); nav.id = "qhis-bottombar"; nav.setAttribute("aria-label", "Nexus bottom bar");
    nav.innerHTML = '<a href="#search">🔍<br>Search</a><a href="#ai">✦<br>AI</a><a href="#quantum">⚛️<br>Quantum</a><a href="/tools">🛠<br>Tools</a>';
    document.body.appendChild(nav);
  }
  /* sound effects (81): listeners installed once, gated by the saved flag */
  var lastHoverSound = 0;
  document.addEventListener("click", function (e) {
    if (!lsGet("sfx", null)) return;
    if (e.target.closest && e.target.closest("button,a")) beep(660, 0.06, "sine", 0.05);
  });
  document.addEventListener("mouseover", function (e) {
    if (!lsGet("sfx", null)) return;
    var now = Date.now(); if (now - lastHoverSound < 160) return;
    if (e.target.closest && e.target.closest("button")) { lastHoverSound = now; beep(990, 0.04, "sine", 0.025); }
  });

  /* ================= 76 Zen mode ================= */
  add("his-076", "🧘", "Minimalist Zen Mode", "Themes", "Hide everything except the logo and search box.", function (el) {
    togglePanel(el, "Zen hides the nav, ticker, Quantum grid and everything else — only the logo and search stay. Press Esc or the Exit Zen button (top right) to come back. Saved until you turn it off.",
      function () { return document.body.classList.contains("qhis-zen"); }, setZen);
  });

  /* ================= 77 Accent picker ================= */
  add("his-077", "🎨", "Accent Color Picker", "Themes", "Recolour buttons, links and glows across Nexus.", function (el) {
    var presets = ["#78b2ff", "#2dd4bf", "#a78bfa", "#fb923c", "#f472b6", "#facc15", "#4ade80", "#f87171"];
    el.innerHTML = '<div class="q-row">' + presets.map(function (c) {
      return '<button type="button" data-accent="' + c + '" aria-label="Accent ' + c + '" style="width:44px;height:44px;border-radius:50%;border:2px solid #fff3;background:' + c + ';cursor:pointer"></button>'; }).join("") +
      '<input type="color" class="q-in" data-r="custom" value="' + esc(lsGet("accent", "#78b2ff") || "#78b2ff") + '" style="width:64px;height:48px;padding:4px">' +
      '<button type="button" class="q-btn" data-r="off">Off / reset accent</button></div><div class="q-out"></div>';
    function show() { var a = lsGet("accent", null); out(el, a ? "✅ Accent is " + esc(a) + " (saved; --accent/--blue updated page-wide)." : "Default Nexus blue accent."); }
    qa(el, "[data-accent]").forEach(function (b) { b.onclick = function () { applyAccent(b.getAttribute("data-accent")); show(); }; });
    q(el, '[data-r="custom"]').oninput = function (e) { applyAccent(e.target.value); show(); };
    q(el, '[data-r="off"]').onclick = function () { applyAccent(null); show(); };
    show();
  });

  /* ================= 78 Particles ================= */
  add("his-078", "✨", "Particle & Starfield Canvas", "Themes", "Mouse-reactive stars drifting over the page.", function (el) {
    el.innerHTML = '<p class="q-label">Stars drift over Nexus and scatter away from your mouse. They never block clicks.</p>' +
      '<div class="q-row"><label class="q-label">Density <input type="range" data-r="density" min="20" max="260" value="' + (lsGet("particles", 90) || 90) + '" style="width:180px"></label>' +
      '<button type="button" class="q-btn" data-r="on">Turn on</button><button type="button" class="q-btn" data-r="off">Off / reset</button></div><div class="q-out"></div>';
    function show() { var p = lsGet("particles", null); out(el, p ? "✅ Starfield on (" + p + " stars, saved)." : "Starfield off."); }
    q(el, '[data-r="on"]').onclick = function () { setParticles(true, +q(el, '[data-r="density"]').value); show(); };
    q(el, '[data-r="density"]').oninput = function (e) { if (lsGet("particles", null)) { setParticles(true, +e.target.value); show(); } };
    q(el, '[data-r="off"]').onclick = function () { setParticles(false); show(); };
    show();
  });

  /* ================= 79 Density ================= */
  add("his-079", "📏", "Compact vs Cozy Density", "Themes", "Tighter or roomier spacing and text.", function (el) {
    el.innerHTML = '<div class="q-row"><button type="button" class="q-btn" data-d="compact">Compact</button>' +
      '<button type="button" class="q-btn" data-d="cozy">Cozy</button>' +
      '<button type="button" class="q-btn" data-r="off">Off / reset (normal)</button></div><div class="q-out"></div>';
    function setDensity(d) {
      ensureBaseCss();
      document.body.classList.toggle("qhis-compact", d === "compact");
      document.body.classList.toggle("qhis-cozy", d === "cozy");
      lsSet("density", d || null);
      out(el, d ? "✅ Density: " + d + " (saved)." : "Normal density.");
    }
    qa(el, "[data-d]").forEach(function (b) { b.onclick = function () { setDensity(b.getAttribute("data-d")); }; });
    q(el, '[data-r="off"]').onclick = function () { setDensity(null); };
    var cur = lsGet("density", null);
    out(el, cur ? "✅ Density: " + esc(cur) + " (saved)." : "Normal density.");
  });

  /* ================= 80 Custom CSS ================= */
  function applyCustomCss(css) {
    var old = document.getElementById("quantum-custom-css"); if (old) old.remove();
    if (!css) { lsSet("custom-css", null); return; }
    var s = document.createElement("style"); s.id = "quantum-custom-css"; s.textContent = css;
    document.head.appendChild(s); lsSet("custom-css", css);
  }
  add("his-080", "💅", "Custom CSS Injector", "Themes", "Your own CSS, applied live and saved. At your own risk!", function (el) {
    el.innerHTML = '<p class="q-label">⚠️ At your own risk: bad CSS can hide buttons or break the layout. If that happens, reload and hit Reset here — or clear site data. Example: <code>.g-logo{letter-spacing:.3em}</code></p>' +
      '<textarea class="q-in" data-r="css" rows="6" placeholder="body { }">' + esc(lsGet("custom-css", "") || "") + "</textarea>" +
      '<div class="q-row"><button type="button" class="q-btn" data-r="apply">Apply live</button>' +
      '<button type="button" class="q-btn" data-r="off">Off / reset CSS</button></div><div class="q-out"></div>';
    function show() { out(el, lsGet("custom-css", null) ? "✅ Custom CSS is active and saved." : "No custom CSS."); }
    q(el, '[data-r="apply"]').onclick = function () { applyCustomCss(q(el, '[data-r="css"]').value); show(); };
    q(el, '[data-r="off"]').onclick = function () { applyCustomCss(null); q(el, '[data-r="css"]').value = ""; show(); };
    show();
  });

  /* ================= 81 Sound effects ================= */
  add("his-081", "🔊", "Sound Effects Pack", "Themes", "Soft click and hover sounds. Off by default.", function (el) {
    togglePanel(el, "When on, buttons make a soft click and hovering makes a quiet tick (WebAudio, no files). Default is off / muted.",
      function () { return !!lsGet("sfx", null); },
      function (on) { lsSet("sfx", on ? 1 : null); if (on) { ac(); beep(880, 0.12, "sine", 0.1); beep(1174.66, 0.18, "sine", 0.1, 0.13); } });
  });

  /* ================= 82 Search glow ================= */
  add("his-082", "💡", "Animated Search Bar Glow", "Themes", "A breathing glow around the search box.", function (el) {
    togglePanel(el, "The search shell pulses with your accent colour. Saved until you turn it off. Scroll up to see it.",
      function () { return document.body.classList.contains("qhis-glow"); },
      function (on) { setBodyClass("qhis-glow", on, "glow"); });
  });

  /* ================= 83 Weather-reactive wallpaper ================= */
  add("his-083", "🌧️", "Weather-Reactive Wallpaper", "Themes", "Rain or snow falls over Nexus, matched to real weather.", function (el) {
    var city = lsGet("weather-city", "New York");
    el.innerHTML = '<div class="q-row"><input class="q-in" data-r="city" value="' + esc(city) + '" placeholder="City" style="flex:1;min-width:150px">' +
      '<button type="button" class="q-btn" data-r="auto">Match my weather</button></div>' +
      '<div class="q-row"><button type="button" class="q-btn" data-m="rain">🌧 Rain</button><button type="button" class="q-btn" data-m="snow">❄️ Snow</button>' +
      '<button type="button" class="q-btn" data-r="off">Off / reset</button></div><div class="q-out"></div>';
    function show() { var m = lsGet("weatherfx", null); out(el, m ? "✅ " + esc(m) + " is falling over the page (saved)." : "Weather effects off."); }
    qa(el, "[data-m]").forEach(function (b) { b.onclick = function () { setWeatherFx(b.getAttribute("data-m")); show(); }; });
    q(el, '[data-r="off"]').onclick = function () { setWeatherFx(null); show(); };
    q(el, '[data-r="auto"]').onclick = function () {
      var c = q(el, '[data-r="city"]').value.trim(); if (!c) return;
      lsSet("weather-city", c); out(el, "Checking weather in " + esc(c) + "…");
      fetch("/api/weather?q=" + encodeURIComponent(c)).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || "Failed"); return d; }); })
        .then(function (d) {
          var code = (d.current || {}).weather_code;
          var mode = [71, 73, 75, 77, 85, 86].indexOf(code) >= 0 ? "snow" : [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].indexOf(code) >= 0 ? "rain" : null;
          setWeatherFx(mode);
          out(el, mode ? "✅ It's " + mode + "ing in " + esc(d.place) + " — matching " + mode + " is now falling over Nexus (saved)."
                       : "☀️ No rain or snow in " + esc(d.place) + " right now, so no particles. Pick Rain or Snow above to force it.");
        }).catch(function (e) { out(el, "⚠️ " + esc(e.message) + " — pick Rain or Snow manually instead."); });
    };
    show();
  });

  /* ================= 84 Mobile bottom bar ================= */
  add("his-084", "📱", "Mobile Bottom-Bar Layout", "Themes", "App-style bottom nav: Search, AI, Quantum, Tools.", function (el) {
    togglePanel(el, "Adds a fixed bottom navigation bar (Search / AI / Quantum / Tools). Works on desktop too as a preview. Saved until you turn it off.",
      function () { return !!document.getElementById("qhis-bottombar"); }, setBottomBar);
  });

  /* ================= 85 High contrast ================= */
  add("his-085", "♿", "High-Contrast Accessibility Mode", "Themes", "Black, white and yellow with strong focus outlines.", function (el) {
    el.innerHTML = '<p class="q-label">Pure black background, white text, yellow links/accents and a thick yellow focus outline for keyboard users.</p>' +
      '<div class="q-row"><button type="button" class="q-btn" data-r="on">Turn on</button>' +
      '<label class="q-label"><input type="checkbox" data-r="large" style="width:auto"' + (lsGet("hc-large", null) ? " checked" : "") + "> larger text</label>" +
      '<button type="button" class="q-btn" data-r="off">Off / reset</button></div><div class="q-out"></div>';
    function show() { out(el, document.body.classList.contains("qhis-hc") ? "✅ High contrast on" + (lsGet("hc-large", null) ? " with larger text" : "") + " (saved)." : "High contrast off — normal dark Nexus."); }
    q(el, '[data-r="on"]').onclick = function () { setBodyClass("qhis-hc", true, "hc"); show(); };
    q(el, '[data-r="large"]').onchange = function (e) { setBodyClass("qhis-hc-large", e.target.checked, "hc-large"); show(); };
    q(el, '[data-r="off"]').onclick = function () {
      setBodyClass("qhis-hc", false, "hc"); setBodyClass("qhis-hc-large", false, "hc-large");
      q(el, '[data-r="large"]').checked = false; show();
    };
    show();
  });

  /* ---------- restore saved theme state on load ---------- */
  function restore() {
    ensureBaseCss();
    var theme = lsGet("theme", null); if (theme) applyTheme(theme);
    var wall = lsGet("wallpaper-img", null); if (wall) applyWallpaper(wall, false);
    var logo = lsGet("logo", null); if (logo) applyLogo(logo);
    var font = lsGet("font", null); if (font) applyFont(font);
    var accent = lsGet("accent", null); if (accent) applyAccent(accent);
    if (lsGet("chameleon-auto", null)) applyChameleonAuto(true);
    if (lsGet("zen", null)) setZen(true);
    var density = lsGet("density", null);
    if (density) { document.body.classList.toggle("qhis-compact", density === "compact"); document.body.classList.toggle("qhis-cozy", density === "cozy"); }
    var css = lsGet("custom-css", null); if (css) applyCustomCss(css);
    if (lsGet("glow", null)) document.body.classList.add("qhis-glow");
    var particles = lsGet("particles", null); if (particles) setParticles(true, particles);
    var fx = lsGet("weatherfx", null); if (fx) setWeatherFx(fx);
    if (lsGet("bottombar", null)) setBottomBar(true);
    if (lsGet("hc", null)) document.body.classList.add("qhis-hc");
    if (lsGet("hc-large", null)) document.body.classList.add("qhis-hc-large");
  }
  if (document.body) restore();
  else document.addEventListener("DOMContentLoaded", restore);
})();

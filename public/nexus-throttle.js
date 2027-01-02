/* Nexus Throttle — original highway traffic-weaving + Desert Dune game.
   Loaded AFTER nexus-apps.js: wraps window.NexusMiniApps.build and only
   intercepts app id "throttle"; every other app delegates to the original.
   Original code, vehicles, names and art drawn in code — no third-party
   game branding, assets or copy. Hybrid renderer: perspective canvas
   scene (offline, no CDN wait) styled toward PBR — clearcoat specular,
   procedural normal-style detail, environment sky reflections, sun-only
   soft shadows, wet planar-reflection streaks — plus an original WebGL
   post layer (volumetric fog, bloom glow, ACES grade, vignette) with
   canvas fallback when WebGL is unavailable. Cash is in-game
   only: no purchases, no multiplayer. Progress persists in localStorage. */
(function () {
  "use strict";
  var SAVE_KEY = "nexus-throttle-v1";

  /* ---------------- catalogue ---------------- */
  var VEHICLES = [
    { id: "cub250",   name: "Street Cub 250", type: "bike", price: 0,     top: 168, accel: 11.5, handling: 1.00, width: 0.72, color: "#ff4d6d", desc: "Nimble starter bike. Squeezes through any gap." },
    { id: "apex600",  name: "Apex 600",       type: "bike", price: 2500,  top: 218, accel: 15.5, handling: 1.08, width: 0.74, color: "#2f7bff", desc: "Middleweight sport bike with real top end." },
    { id: "vortex1k", name: "Vortex 1000",    type: "bike", price: 8000,  top: 262, accel: 19.0, handling: 1.14, width: 0.76, color: "#ffb020", desc: "Litre-class superbike. Hold on tight." },
    { id: "phantom",  name: "Phantom GP",     type: "bike", price: 20000, top: 298, accel: 22.5, handling: 1.22, width: 0.76, color: "#8b5cf6", desc: "Race-bred prototype. Fastest thing on two wheels." },
    { id: "hatch",    name: "City Hatch",     type: "car",  price: 0,     top: 176, accel: 10.5, handling: 0.92, width: 1.78, color: "#22c55e", desc: "Friendly starter hatchback." },
    { id: "coupe",    name: "Drift Coupe",    type: "car",  price: 6000,  top: 228, accel: 14.5, handling: 1.10, width: 1.84, color: "#f97316", desc: "Rear-drive coupe that loves to slide." },
    { id: "gt",       name: "Interceptor GT", type: "car",  price: 15000, top: 264, accel: 17.5, handling: 1.06, width: 1.90, color: "#e2e8f0", desc: "V8 grand tourer, built for the chase." },
    { id: "aero",     name: "Aero Supercar",  type: "car",  price: 35000, top: 315, accel: 21.0, handling: 1.18, width: 1.96, color: "#06b6d4", desc: "Carbon aero supercar. Top of the garage." }
  ];
  var UPGRADES = [
    { id: "engine", name: "Engine", desc: "+7 km/h top speed and stronger acceleration per level.", base: 400 },
    { id: "tires",  name: "Tires & Brakes", desc: "Sharper steering and shorter braking per level.", base: 300 },
    { id: "nitro",  name: "Nitro", desc: "Bigger nitro tank and harder boost per level.", base: 350 }
  ];
  var COLORS = ["#ff4d6d", "#2f7bff", "#ffb020", "#22c55e", "#8b5cf6", "#06b6d4", "#f97316", "#e2e8f0", "#111827", "#facc15"];
  var QUESTS = [
    { id: "near5",    name: "Thread the needle", desc: "5 near misses",            metric: "near",       target: 5,     reward: 300 },
    { id: "near25",   name: "Gap hunter",        desc: "25 near misses",           metric: "near",       target: 25,    reward: 1200 },
    { id: "dist5",    name: "Road trip",         desc: "Ride 5 km total",          metric: "distM",      target: 5000,  reward: 400, fmt: "km" },
    { id: "dist25",   name: "Highway legend",    desc: "Ride 25 km total",         metric: "distM",      target: 25000, reward: 2000, fmt: "km" },
    { id: "wheelie20",name: "One wheel wonder",  desc: "20 seconds of wheelies",   metric: "wheelieSec", target: 20,    reward: 600, fmt: "s" },
    { id: "escape1",  name: "Clean getaway",     desc: "Escape a police pursuit",  metric: "escapes",    target: 1,     reward: 800 },
    { id: "escape5",  name: "Most wanted",       desc: "Escape 5 pursuits",        metric: "escapes",    target: 5,     reward: 3000 },
    { id: "top180",   name: "Speed demon",       desc: "Reach 180 km/h",           metric: "topKmh",     target: 180,   reward: 700, fmt: "kmh" },
    { id: "earn5k",   name: "Cash machine",      desc: "Earn $5,000 in game",      metric: "earned",     target: 5000,  reward: 1000, fmt: "$" }
  ];
  var CAMERAS = ["chase", "hood", "first-person", "side", "top", "cinematic"];
  var ROUTES = ["highway", "city", "desert", "combined"];
  var ROUTE_LABELS = { highway: "🛣 Highway", city: "🌆 City streets",
    desert: "🏜 Desert Dune", combined: "🛣→🏜 Highway to Desert" };
  var QUALITIES = ["auto", "high", "medium", "low"];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function money(n) { return "$" + Math.floor(n).toLocaleString("en-US"); }
  function vehicleById(id) {
    for (var i = 0; i < VEHICLES.length; i++) if (VEHICLES[i].id === id) return VEHICLES[i];
    return VEHICLES[0];
  }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function shade(hex, f) {
    var n = parseInt(String(hex).replace("#", ""), 16);
    if (isNaN(n)) return hex;
    var r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255),
        g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255),
        b = clamp(Math.round((n & 255) * f), 0, 255);
    return "rgb(" + r + "," + g + "," + b + ")";
  }
  /* Pure near-miss reward, shared by gameplay (and easy to verify). */
  function nearMissReward(combo, speedDiffMs) {
    var mult = Math.min(5, 1 + combo * 0.5);
    return { mult: mult, cash: Math.round((25 + Math.max(0, speedDiffMs) * 2) * mult) };
  }

  /* ---- Desert Dune procedural world (pure, harness-verifiable) ---- */
  function noise2(x, z) { /* deterministic value noise, 0..1 */
    var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    function h(a, b) { return hash(a * 57.31 + b * 131.7); }
    return h(xi, zi) * (1 - u) * (1 - v) + h(xi + 1, zi) * u * (1 - v) +
           h(xi, zi + 1) * (1 - u) * v + h(xi + 1, zi + 1) * u * v;
  }
  function fbm(x, z) {
    return noise2(x, z) * 0.55 + noise2(x * 2.3 + 9, z * 2.3 + 4) * 0.30 +
           noise2(x * 5.1 + 3, z * 5.1 + 8) * 0.15;
  }
  /* Displacement heightfield: dunes rise at the sides and big crests
     occasionally cross the track. Metres above the valley floor. */
  function duneHeight(x, z) {
    var side = Math.pow(clamp((Math.abs(x) - 8) / 26, 0, 1), 1.6) * 14;
    var ridge = Math.pow(Math.max(0, Math.sin(z * 0.011 + fbm(x * 0.02, z * 0.004) * 4.2)), 3);
    var crest = ridge * (1.1 + fbm(z * 0.01, x * 0.03) * 2.6) *
                clamp(1 - Math.abs(x) / 30, 0.25, 1);
    var roll = fbm(x * 0.045 + 7, z * 0.03) * 1.5 * clamp(Math.abs(x) / 14, 0.15, 1);
    return side + crest + roll;
  }
  /* Soft-sand depth 0..1: deep on crest faces and in noise patches. */
  function sandDepthAt(x, z) {
    var slope = Math.abs(duneHeight(x, z + 3) - duneHeight(x, z - 3)) / 6;
    var patch = clamp((fbm(x * 0.06 + 21, z * 0.045) - 0.42) * 2.2, 0, 1);
    return clamp(patch * 0.65 + slope * 1.15, 0, 1);
  }
  function routeDesertness(route, z) {
    if (route === "desert") return 1;
    if (route === "combined") return clamp((z - 1050) / 450, 0, 1);
    return 0;
  }
  /* Wet coastal/suburban riding on the paved routes; the combined route
     dries out as Desert Dune takes over. Sunset keeps a damp sheen. */
  function routeWetness(route, z, sunset) {
    return (1 - routeDesertness(route, z)) * (sunset ? 0.38 : 1);
  }
  function defaultCameraFor(vehicle) {
    return vehicle && vehicle.type === "bike" ? "first-person" : "chase";
  }
  /* ACES filmic tone mapping approximation (Krzysztof Narkowicz fit). */
  function acesTone(x) {
    x = Math.max(0, x);
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1);
  }
  function acesColor(hex, exposure) {
    var n = parseInt(String(hex).replace("#", ""), 16);
    if (isNaN(n)) return hex;
    var e = exposure == null ? 1.12 : exposure;
    function ch(v) { return Math.round(acesTone(Math.pow(v / 255, 2.2) * e) * 255); }
    return "rgb(" + ch((n >> 16) & 255) + "," + ch((n >> 8) & 255) + "," + ch(n & 255) + ")";
  }
  /* Roughness-map style material values: paint semi-gloss, chrome sharp,
     rubber near-matte — shine is controlled, never toy-plastic. */
  var MATERIALS = {
    paint:  { roughness: 0.34, specular: 0.55, clearcoat: 0.9, clearcoatRoughness: 0.08 },
    chrome: { roughness: 0.14, specular: 0.9 },
    rubber: { roughness: 0.94, specular: 0.04 },
    glass:  { roughness: 0.08, specular: 0.85, sss: 0.65 },
    sand:   { roughness: 1.0,  specular: 0.0 }
  };

  function defaultSave() {
    return {
      cash: 500, owned: ["cub250", "hatch"], selected: "cub250",
      upgrades: { engine: 0, tires: 0, nitro: 0 }, colors: {},
      settings: { sound: false, penguin: true, police: false, sunset: false, camera: "first-person", cameraChosen: false, route: "highway",
        quality: "auto", reducedMotion: false,
        fx: { shadows: true, particles: true, fog: true, motionBlur: true, post: true, bloom: true } },
      stats: { near: 0, distM: 0, wheelieSec: 0, escapes: 0, topKmh: 0, earned: 0, crashes: 0 },
      claimed: [], best: 0
    };
  }
  function loadSave() {
    var base = defaultSave();
    try {
      var raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!raw || typeof raw !== "object") return base;
      base.cash = Math.max(0, Number(raw.cash) || 0);
      if (Array.isArray(raw.owned) && raw.owned.length) base.owned = raw.owned.filter(function (id) { return VEHICLES.some(function (v) { return v.id === id; }); });
      if (!base.owned.length) base.owned = ["cub250", "hatch"];
      if (base.owned.indexOf(raw.selected) >= 0) base.selected = raw.selected; else base.selected = base.owned[0];
      ["engine", "tires", "nitro"].forEach(function (k) {
        base.upgrades[k] = clamp(Math.floor(Number(raw.upgrades && raw.upgrades[k]) || 0), 0, 5);
      });
      if (raw.colors && typeof raw.colors === "object") base.colors = raw.colors;
      if (raw.settings) {
        base.settings.sound = !!raw.settings.sound;
        base.settings.penguin = raw.settings.penguin !== false;
        base.settings.police = !!raw.settings.police;
        base.settings.sunset = !!raw.settings.sunset;
        base.settings.cameraChosen = raw.settings.cameraChosen === true;
        if (base.settings.cameraChosen && CAMERAS.indexOf(raw.settings.camera) >= 0)
          base.settings.camera = raw.settings.camera;
        else base.settings.camera = defaultCameraFor(vehicleById(base.selected));
        if (ROUTES.indexOf(raw.settings.route) >= 0) base.settings.route = raw.settings.route;
        if (QUALITIES.indexOf(raw.settings.quality) >= 0) base.settings.quality = raw.settings.quality;
        base.settings.reducedMotion = !!raw.settings.reducedMotion;
        if (raw.settings.fx) ["shadows", "particles", "fog", "motionBlur", "post", "bloom"].forEach(function (k) {
          if (typeof raw.settings.fx[k] === "boolean") base.settings.fx[k] = raw.settings.fx[k];
        });
      }
      if (raw.stats) Object.keys(base.stats).forEach(function (k) { base.stats[k] = Math.max(0, Number(raw.stats[k]) || 0); });
      if (Array.isArray(raw.claimed)) base.claimed = raw.claimed.slice();
      base.best = Math.max(0, Number(raw.best) || 0);
      return base;
    } catch (e) { return base; }
  }

  /* ---------------- styles (nth- prefix) ---------------- */
  function injectStyle() {
    if (document.getElementById("nth-style")) return;
    var s = document.createElement("style");
    s.id = "nth-style";
    s.textContent = [
      ".nth-root{position:relative;width:100%;height:100%;min-height:500px;overflow:hidden;background:#0b1026;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;outline:none;user-select:none;-webkit-user-select:none;touch-action:none}",
      ".nth-root:focus-visible{box-shadow:inset 0 0 0 3px #ff4d6d}",
      ".nth-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}",
      ".nth-gl{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:4}",
      ".nth-top{position:absolute;top:0;left:0;right:0;display:flex;gap:6px;align-items:flex-start;padding:8px;z-index:5;pointer-events:none}",
      ".nth-hud{background:rgba(8,10,28,.62);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:7px 11px;font-size:13px;line-height:1.35;backdrop-filter:blur(4px)}",
      ".nth-hud b{font-size:15px}.nth-combo{color:#ffd166;font-weight:700}.nth-stars{color:#ffd166;letter-spacing:2px}",
      ".nth-bust{height:7px;background:rgba(255,255,255,.18);border-radius:99px;overflow:hidden;margin-top:4px;width:150px}",
      ".nth-bust i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#ff4d6d);width:0%}",
      ".nth-bar{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;pointer-events:auto;max-width:72%}",
      ".nth-btn{min-width:44px;min-height:44px;padding:6px 10px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(10,13,36,.68);color:#fff;font-size:12px;font-weight:650;cursor:pointer;backdrop-filter:blur(4px)}",
      ".nth-btn:hover{background:rgba(38,44,92,.85)}.nth-btn:active{transform:scale(.96)}",
      ".nth-btn.nth-on{background:#ff4d6d;border-color:#ff8fa5}.nth-btn:disabled{opacity:.45;cursor:not-allowed}",
      ".nth-speed{position:absolute;right:12px;bottom:118px;z-index:5;text-align:center;background:rgba(8,10,28,.62);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:8px 14px;backdrop-filter:blur(4px)}",
      ".nth-speed b{font-size:38px;line-height:1;font-variant-numeric:tabular-nums}.nth-speed span{display:block;font-size:11px;opacity:.85;letter-spacing:1px}",
      ".nth-root.nth-cockpit .nth-hud,.nth-root.nth-cockpit .nth-speed,.nth-root.nth-cockpit .nth-gps{display:none}",
      ".nth-root.nth-cockpit .nth-bar{opacity:.78}.nth-root.nth-cockpit .nth-bar:hover,.nth-root.nth-cockpit .nth-bar:focus-within{opacity:1}",
      "@media (hover:hover) and (pointer:fine){.nth-root.nth-cockpit .nth-touch{opacity:.30}.nth-root.nth-cockpit .nth-touch:hover{opacity:1}}",
      ".nth-nitro{height:8px;background:rgba(255,255,255,.18);border-radius:99px;overflow:hidden;margin-top:6px;width:118px}",
      ".nth-nitro i{display:block;height:100%;background:linear-gradient(90deg,#06b6d4,#8b5cf6);width:100%}",
      ".nth-touch{position:absolute;bottom:10px;z-index:6;display:flex;gap:8px;align-items:flex-end}",
      ".nth-touch-l{left:10px}.nth-touch-r{right:10px}",
      ".nth-tbtn{min-width:56px;min-height:56px;padding:6px 8px;border-radius:16px;border:1px solid rgba(255,255,255,.3);background:rgba(10,13,36,.55);color:#fff;font-size:12px;font-weight:700;cursor:pointer;touch-action:none}",
      ".nth-tbtn.nth-held{background:#ff4d6d}.nth-tbtn.nth-big{min-width:68px;min-height:76px;font-size:14px}",
      ".nth-toast{position:absolute;left:50%;top:19%;transform:translateX(-50%);z-index:7;text-align:center;font-size:clamp(18px,3.4vw,30px);font-weight:850;text-shadow:0 2px 14px rgba(0,0,0,.7);pointer-events:none;opacity:0;transition:opacity .18s;white-space:nowrap}",
      ".nth-toast.nth-show{opacity:1}.nth-toast small{display:block;font-size:14px;color:#ffd166}",
      ".nth-gps{position:absolute;left:50%;top:64px;transform:translateX(-50%);z-index:5;background:rgba(8,10,28,.6);border:1px solid rgba(255,209,102,.5);color:#ffd166;border-radius:99px;padding:5px 13px;font-size:13px;font-weight:700;pointer-events:none}",
      ".nth-overlay{position:absolute;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;background:rgba(5,7,20,.55);padding:12px;overflow:auto}",
      ".nth-overlay[hidden]{display:none}",
      ".nth-panel{background:rgba(13,17,44,.96);border:1px solid rgba(255,255,255,.2);border-radius:20px;padding:20px;max-width:760px;width:100%;max-height:100%;overflow:auto;box-shadow:0 24px 60px rgba(0,0,0,.55)}",
      ".nth-panel h2{margin:0 0 4px;font-size:30px;letter-spacing:.5px}.nth-panel h3{margin:18px 0 8px;font-size:16px}",
      ".nth-sub{opacity:.85;font-size:13.5px;line-height:1.5;margin:0 0 12px}",
      ".nth-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.nth-row .nth-btn{min-height:48px;font-size:13.5px;padding:8px 16px}",
      ".nth-primary{background:linear-gradient(135deg,#ff4d6d,#ff8a3d);border:none;font-size:16px!important;padding:12px 26px!important}",
      ".nth-choice{flex:1;min-width:150px;text-align:left;padding:14px;border-radius:16px;border:2px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;cursor:pointer;min-height:64px}",
      ".nth-choice.nth-sel{border-color:#ff4d6d;background:rgba(255,77,109,.16)}.nth-choice b{font-size:16px}.nth-choice span{display:block;opacity:.85;font-size:12.5px;margin-top:3px}",
      ".nth-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:10px}",
      ".nth-card{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:12px}",
      ".nth-card.nth-sel{border-color:#ffd166}.nth-card b{font-size:15px}.nth-card p{font-size:12.5px;opacity:.85;margin:5px 0;line-height:1.45}",
      ".nth-swatch{width:44px;height:44px;border-radius:12px;border:2px solid rgba(255,255,255,.35);cursor:pointer;padding:0}",
      ".nth-swatch.nth-sel{border-color:#fff;box-shadow:0 0 0 2px #ffd166}",
      ".nth-pips{letter-spacing:3px;color:#ffd166}.nth-statbar{height:6px;background:rgba(255,255,255,.15);border-radius:99px;overflow:hidden;margin:3px 0 7px}",
      ".nth-statbar i{display:block;height:100%;background:linear-gradient(90deg,#06b6d4,#22c55e)}",
      ".nth-keys{display:grid;grid-template-columns:auto 1fr;gap:5px 14px;font-size:13.5px;line-height:1.5}",
      ".nth-keys kbd{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-bottom-width:3px;border-radius:7px;padding:1px 8px;font-family:inherit;font-weight:700;white-space:nowrap}",
      ".nth-phone{width:min(360px,100%);background:#0a0d24;border:2px solid rgba(255,255,255,.28);border-radius:30px;padding:16px;max-height:100%;overflow:auto}",
      ".nth-quest{background:rgba(255,255,255,.07);border-radius:14px;padding:11px;margin-bottom:9px;font-size:13.5px}",
      ".nth-quest .nth-statbar i{background:linear-gradient(90deg,#ffd166,#ff8a3d)}",
      ".nth-map{width:100%;height:270px;display:block;background:#0d2b1d;border-radius:14px}",
      ".nth-cash{color:#7CFC9A;font-weight:800}",
      "@media (max-width:640px){.nth-root{min-height:440px}.nth-bar{max-width:58%}.nth-speed{bottom:150px;padding:6px 10px}.nth-speed b{font-size:29px}.nth-nitro{width:88px}.nth-hud{font-size:11.5px;padding:6px 8px}.nth-bust{width:104px}.nth-tbtn{min-width:52px;min-height:54px}.nth-panel h2{font-size:24px}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  /* ---------------- game ---------------- */
  var activeInstance = null;

  function buildThrottle(body, app) {
    injectStyle();
    if (body.__nthCleanup) { try { body.__nthCleanup(); } catch (e) {} }
    var save = loadSave();
    var veh = function () { return vehicleById(save.selected); };
    var vehColor = function (v) { return save.colors[v.id] || v.color; };
    function persist() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
    }

    body.innerHTML =
      '<div class="nth-root" tabindex="0" role="application" aria-label="Nexus Throttle game with highway, city and Desert Dune routes. Click, then drive with W A S D or arrow keys.">' +
        '<canvas class="nth-canvas" aria-hidden="true"></canvas>' +
        '<canvas class="nth-gl" data-nth="gl" aria-hidden="true"></canvas>' +
        '<div class="nth-top">' +
          '<div class="nth-hud" data-nth="hud"></div>' +
          '<div class="nth-bar">' +
            '<button type="button" class="nth-btn" data-act="pause">⏸ Pause</button>' +
            '<button type="button" class="nth-btn" data-act="garage">Garage H</button>' +
            '<button type="button" class="nth-btn" data-act="phone">Phone E</button>' +
            '<button type="button" class="nth-btn" data-act="police" data-nth="policeBtn">Police O</button>' +
            '<button type="button" class="nth-btn" data-act="camera" data-nth="camBtn">Camera V</button>' +
            '<button type="button" class="nth-btn" data-act="route" data-nth="routeBtn">Highway</button>' +
            '<button type="button" class="nth-btn" data-act="sunset" data-nth="sunBtn">Sunset</button>' +
            '<button type="button" class="nth-btn" data-act="sound" data-nth="soundBtn">Sound</button>' +
            '<button type="button" class="nth-btn" data-act="graphics">✨ Graphics</button>' +
            '<button type="button" class="nth-btn" data-act="slowmo" data-nth="slowBtn">Slow-mo L</button>' +
            '<button type="button" class="nth-btn" data-act="restart">Restart</button>' +
            '<button type="button" class="nth-btn" data-act="help">? Help</button>' +
            '<button type="button" class="nth-btn" data-act="fullscreen" aria-label="Fullscreen">⛶ Full</button>' +
          '</div>' +
        '</div>' +
        '<div class="nth-gps" data-nth="gps"></div>' +
        '<div class="nth-toast" data-nth="toast" aria-live="polite"></div>' +
        '<div class="nth-speed"><b data-nth="speed">0</b><span>KM/H · <i data-nth="gear" style="font-style:normal">N</i></span>' +
          '<div class="nth-nitro" title="Nitro (Space)"><i data-nth="nitroBar"></i></div></div>' +
        '<div class="nth-touch nth-touch-l">' +
          '<button type="button" class="nth-tbtn nth-big" data-hold="left" aria-label="Steer left">◀</button>' +
          '<button type="button" class="nth-tbtn nth-big" data-hold="right" aria-label="Steer right">▶</button>' +
          '<button type="button" class="nth-tbtn" data-hold="lookback">Look<br>back C</button>' +
        '</div>' +
        '<div class="nth-touch nth-touch-r">' +
          '<button type="button" class="nth-tbtn" data-hold="wheelie" data-nth="wheelieBtn">Wheelie</button>' +
          '<button type="button" class="nth-tbtn" data-hold="tuck">Tuck<br>Shift</button>' +
          '<button type="button" class="nth-tbtn" data-hold="nitro">Nitro<br>Space</button>' +
          '<button type="button" class="nth-tbtn nth-big" data-hold="brake">Brake</button>' +
          '<button type="button" class="nth-tbtn nth-big" data-hold="gas">Gas</button>' +
        '</div>' +
        '<div class="nth-overlay" data-nth="overlay"></div>' +
      '</div>';

    var root = body.querySelector(".nth-root");
    var canvas = body.querySelector(".nth-canvas");
    var ctx = null;
    try { ctx = canvas.getContext("2d"); } catch (e) { ctx = null; }
    var el = {};
    body.querySelectorAll("[data-nth]").forEach(function (n) { el[n.getAttribute("data-nth")] = n; });

    var S = {
      mode: "menu", overlay: "menu", phoneTab: "quests",
      x: 0, z: 0, visualZ: 0, speed: 0, steerVis: 0, lean: 0,
      wheelie: 0, tuck: 0, nitro: 1, nitroOn: false, invuln: 0, shake: 0,
      score: 0, combo: 0, comboTimer: 0, runCash: 0, runNear: 0, topKmhRun: 0,
      traffic: [], police: [], stars: 0, heat: 0, bust: 0, escapeTimer: 0,
      pursuit: false, pursuitCooldown: 0, pursuitClose: false, checkpointZ: 800, toastTimer: 0,
      particles: [], debris: [], slowMo: false, penguinReact: "", penguinTimer: 0, susp: { roll: 0, pitch: 0, heave: 0, vr: 0, vp: 0, vh: 0 }, fps: 60, qualityTier: 2, tierTimer: 0, frameDt: 0.016,
      sandSink: 0, sandSlip: 0, sandDepth: 0, desertBlend: 0, desertAnnounced: false,
      time: 0, crashReason: "", fine: 0, save: save
    };
    var keys = {};
    var W = 960, H = 600, destroyed = false, wasConnected = false, rafId = 0, lastTs = 0;

    function desertBlend() { return routeDesertness(save.settings.route, S.z); }
    function roadHalf() {
      /* Narrow wet coastal road like the reference; open sand is wider. */
      var base = save.settings.route === "city" ? 5.4 : 5.85;
      return base + desertBlend() * 3.4;
    }
    function laneCount() { return 3; }
    function qualityTier() {
      var q = save.settings.quality;
      if (q === "high") return 2;
      if (q === "medium") return 1;
      if (q === "low") return 0;
      return S.qualityTier; /* auto: FPS safeguard moves this */
    }
    function laneX(i) { var n = laneCount(); return -roadHalf() + (i + 0.5) * (2 * roadHalf() / n); }
    function effTopKmh() {
      return veh().top + save.upgrades.engine * 7 + (S.tuck > 0.5 ? 12 : 0) + (S.nitroOn ? 34 + save.upgrades.nitro * 6 : 0);
    }
    function toast(main, sub) {
      el.toast.innerHTML = esc(main) + (sub ? "<small>" + esc(sub) + "</small>" : "");
      el.toast.classList.add("nth-show");
      S.toastTimer = 2.2;
    }
    function addCash(n, why) {
      n = Math.round(n);
      if (n <= 0) return;
      save.cash += n; S.runCash += n; save.stats.earned += n;
      if (why) toast("+" + money(n), why);
      persist();
    }

    /* ---------- traffic & police spawning ---------- */
    var TRAFFIC_COLORS = ["#cbd5e1", "#94a3b8", "#334155", "#b91c1c", "#1d4ed8", "#0f766e", "#a16207", "#e2e8f0", "#7c3aed"];
    function spawnTraffic(dz, opts) {
      opts = opts || {};
      var city = save.settings.route === "city", desert = desertBlend() > 0.5;
      var roll = Math.random();
      var type = opts.type || (roll < 0.14 ? "truck" : (roll < 0.38 ? "bike" : "car"));
      var lane = opts.lane == null ? Math.floor(Math.random() * laneCount()) : opts.lane;
      var t = {
        type: type, lane: lane,
        x: opts.x == null ? laneX(lane) + (Math.random() - 0.5) * 0.4 : opts.x,
        dz: dz, speed: opts.speed || (desert ? 9 + Math.random() * 8
          : type === "truck" ? 13 + Math.random() * 5
          : type === "bike" ? 18 + Math.random() * 11
          : (city ? 11 + Math.random() * 9 : 16 + Math.random() * 13)),
        width: type === "bike" ? 0.74 : (type === "truck" ? 2.3 : 1.82),
        len: type === "bike" ? 2.1 : (type === "truck" ? 8.5 : 4.4),
        height: type === "bike" ? 1.38 : (type === "truck" ? 3.1 : 1.45),
        color: opts.color || (type === "bike"
          ? ["#dc2626", "#111827", "#f97316", "#2563eb", "#e5e7eb"][Math.floor(Math.random() * 5)]
          : TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)]),
        passed: false, rival: !!opts.rival, braking: false,
        brakePhase: Math.random() * 9,
        drift: opts.rival ? 0 : (Math.random() < 0.25 ? (Math.random() - 0.5) * 0.35 : 0)
      };
      S.traffic.push(t);
      return t;
    }
    function resetTraffic() {
      S.traffic = [];
      var n = save.settings.route === "desert" ? 7
        : save.settings.route === "combined" ? 11
        : save.settings.route === "city" ? 17 : 14;
      /* Screenshot composition: rival riders already ahead, brake lights
         glowing on the wet road, with room for the player to close in. */
      if (save.settings.route !== "desert") {
        spawnTraffic(25, { type: "bike", lane: 1, x: -1.35, speed: 19.5, color: "#dc2626", rival: true });
        spawnTraffic(36, { type: "bike", lane: 2, x: 2.15, speed: 21, color: "#f97316", rival: true });
        spawnTraffic(82, { type: "bike", lane: 1, x: -0.5, speed: 23, color: "#111827", rival: true });
      }
      for (var i = S.traffic.length; i < n; i++) spawnTraffic(78 + i * 17 + Math.random() * 12);
    }
    function spawnPoliceUnit() {
      S.police.push({
        type: "police", x: S.x + (Math.random() - 0.5) * 5, dz: -34 - Math.random() * 26,
        speed: Math.max(18, S.speed), width: 1.9, len: 4.6, height: 1.5,
        color: "#f8fafc", offset: (Math.random() - 0.5) * 3.4, phase: Math.random() * 9
      });
    }

    /* ---------- run control ---------- */
    function resetRun() {
      S.x = laneX(1); S.z = 0; S.visualZ = 0; S.speed = 0; S.steerVis = 0; S.lean = 0;
      S.wheelie = 0; S.tuck = 0; S.nitro = 1; S.invuln = 0; S.shake = 0;
      S.score = 0; S.combo = 0; S.comboTimer = 0; S.runCash = 0; S.runNear = 0; S.topKmhRun = 0;
      S.police = []; S.stars = 0; S.heat = 0; S.bust = 0; S.escapeTimer = 0;
      S.pursuit = false; S.pursuitCooldown = 0; S.pursuitClose = false; S.checkpointZ = 800;
      S.particles = []; S.debris = []; S.ruts = []; S.sandSink = 0; S.sandSlip = 0;
      S.desertAnnounced = save.settings.route === "desert";
      resetTraffic();
    }
    function startGame() {
      if (S.mode === "menu" || S.mode === "crashed" || S.mode === "busted") resetRun();
      S.mode = "playing"; showOverlay(null);
      root.focus({ preventScroll: true });
      ensureAudio();
      toast("Go!", veh().name + " · " + ROUTE_LABELS[save.settings.route] +
        (save.settings.police ? " · police on" : ""));
    }
    function pauseGame() {
      if (S.mode !== "playing") return;
      S.mode = "paused"; showOverlay("pause"); persist();
    }
    function restartGame() {
      resetRun(); S.mode = "playing"; showOverlay(null);
      root.focus({ preventScroll: true }); toast("Restarted", "Fresh run — cash and garage kept");
    }
    function crash(reason) {
      if (S.invuln > 0 || S.mode !== "playing") return;
      S.mode = "crashed"; S.crashReason = reason; S.shake = 1;
      S.combo = 0; S.comboTimer = 0; save.stats.crashes++;
      S.speed = Math.min(S.speed, 4);
      spawnDebris(); crashSound(); S.penguinReact = "dizzy"; S.penguinTimer = 2.4;
      persist(); showOverlay("crashed");
    }
    function recover() {
      S.x = laneX(1); S.speed = 9; S.invuln = 3; S.wheelie = 0; S.shake = 0;
      S.mode = "playing"; showOverlay(null); root.focus({ preventScroll: true });
      toast("Back on the road", "Ghost protection for 3 seconds");
    }
    function spawnDebris() {
      var colors = [vehColor(veh()), "#111827", "#e2e8f0", "#f59e0b", "#334155"];
      var n = [14, 26, 42][qualityTier()];
      for (var i = 0; i < n; i++) S.debris.push({
        x: S.x + (Math.random() - 0.5) * 1.6, dz: -1 + Math.random() * 2,
        h: 0.4 + Math.random() * 1.1, vx: (Math.random() - 0.5) * 7,
        vz: -2 - Math.random() * Math.max(4, S.speed * 0.35),
        vh: 2 + Math.random() * 5, rot: Math.random() * 6.28,
        spin: (Math.random() - 0.5) * 14, size: 0.08 + Math.random() * 0.22,
        color: colors[i % colors.length], life: 2.6 });
      for (var j = 0; j < n; j++) S.particles.push({ kind: j % 3 ? "smoke" : "spark",
        x: S.x + (Math.random() - 0.5) * 2, dz: -1, vx: (Math.random() - 0.5) * 6,
        vz: -3 - Math.random() * 6, h: 0.5 + Math.random(), vh: 1 + Math.random() * 4,
        life: 0.5 + Math.random() * 1.4, size: 0.05 + Math.random() * 0.12 });
    }
    function stepDebris(dt) {
      for (var i = S.debris.length - 1; i >= 0; i--) {
        var d = S.debris[i]; d.life -= dt; d.vh -= 12 * dt;
        d.x += d.vx * dt; d.dz += (d.vz - S.speed * 0.25) * dt;
        d.h += d.vh * dt; d.rot += d.spin * dt;
        if (d.h < 0.05) { d.h = 0.05; d.vh = Math.abs(d.vh) * 0.35; d.vx *= 0.7; d.spin *= 0.6; }
        if (d.life <= 0) S.debris.splice(i, 1);
      }
    }
    function togglePenguin() {
      save.settings.penguin = !save.settings.penguin; persist();
      toast(save.settings.penguin ? "🐧 Penguin buddy riding with you" : "Penguin buddy resting");
      if (S.overlay === "graphics") showOverlay("graphics");
      if (S.overlay === "garage") showOverlay("garage");
    }
    function toggleSlowMo() {
      S.slowMo = !S.slowMo; syncButtons();
      toast(S.slowMo ? "🐌 Slow-mo on" : "▶ Normal speed", "L toggles slow motion");
    }
    function busted() {
      S.mode = "busted";
      S.fine = Math.min(save.cash, 150 * Math.max(1, S.stars));
      save.cash -= S.fine;
      S.police = []; S.stars = 0; S.heat = 0; S.bust = 0; S.pursuit = false; S.speed = 0;
      blip(220, 0.4, "square", 0.1);
      persist(); showOverlay("busted");
    }
    function togglePolice(announce) {
      save.settings.police = !save.settings.police;
      if (!save.settings.police) {
        S.police = []; S.stars = 0; S.heat = 0; S.bust = 0; S.pursuit = false;
        if (announce) toast("Police off", "Free ride — no pursuit");
      } else if (announce) {
        toast("Police on", "Speed or weave close to start a pursuit. Don't get boxed in!");
      }
      persist(); syncButtons();
    }
    function cycleCamera() {
      var i = CAMERAS.indexOf(save.settings.camera);
      save.settings.camera = CAMERAS[(i + 1) % CAMERAS.length];
      save.settings.cameraChosen = true;
      persist(); syncButtons();
      toast("Camera: " + save.settings.camera, "V cycles chase · hood · first-person · side · top · cinematic");
    }
    function setRoute(route) {
      if (ROUTES.indexOf(route) < 0) return;
      save.settings.route = route; persist(); syncButtons(); resetTraffic();
      S.x = clamp(S.x, -roadHalf() + 0.6, roadHalf() - 0.6);
      S.desertAnnounced = route === "desert";
      toast(ROUTE_LABELS[route], route === "desert" ? "Dunes, soft sand, late-afternoon sun"
        : route === "combined" ? "Highway first — sand after ~1.1 km"
        : route === "city" ? "Tighter lanes, denser traffic" : "Wet coastal road, rival riders ahead");
      if (S.overlay === "menu") showOverlay("menu");
      if (S.overlay === "phone") showOverlay("phone");
      if (S.overlay === "graphics") showOverlay("graphics");
    }
    function cycleRoute() {
      setRoute(ROUTES[(ROUTES.indexOf(save.settings.route) + 1) % ROUTES.length]);
    }
    function setQuality(q) {
      if (QUALITIES.indexOf(q) < 0) return;
      save.settings.quality = q; persist();
      toast("Graphics quality: " + q, q === "auto" ? "FPS safeguard scales effects for your device" : "");
      if (S.overlay === "graphics") showOverlay("graphics");
    }
    function toggleFx(name) {
      if (name === "reducedMotion") save.settings.reducedMotion = !save.settings.reducedMotion;
      else if (name in save.settings.fx) save.settings.fx[name] = !save.settings.fx[name];
      persist();
      if (S.overlay === "graphics") showOverlay("graphics");
    }

    /* ---------- garage / shop ---------- */
    function buyVehicle(id) {
      var v = vehicleById(id);
      if (save.owned.indexOf(id) >= 0) {
        save.selected = id;
        if (!save.settings.cameraChosen) save.settings.camera = defaultCameraFor(v);
        persist(); syncButtons(); return { ok: true, msg: v.name + " selected" };
      }
      if (save.cash < v.price) return { ok: false, msg: "Need " + money(v.price - save.cash) + " more for the " + v.name };
      save.cash -= v.price; save.owned.push(id); save.selected = id;
      if (!save.settings.cameraChosen) save.settings.camera = defaultCameraFor(v);
      persist(); blip(880, 0.15, "sine", 0.08);
      return { ok: true, msg: v.name + " is yours!" };
    }
    function upgradeCost(id) {
      var u = UPGRADES.filter(function (x) { return x.id === id; })[0];
      var lvl = save.upgrades[id];
      return lvl >= 5 ? null : u.base * (lvl + 1);
    }
    function buyUpgrade(id) {
      var cost = upgradeCost(id);
      if (cost == null) return { ok: false, msg: "Already max level" };
      if (save.cash < cost) return { ok: false, msg: "Need " + money(cost - save.cash) + " more" };
      save.cash -= cost; save.upgrades[id]++;
      persist(); blip(990, 0.15, "sine", 0.08);
      return { ok: true, msg: id + " upgraded to level " + save.upgrades[id] };
    }
    function questProgress(q) { return save.stats[q.metric] || 0; }
    function questFmt(q, v) {
      if (q.fmt === "km") return (v / 1000).toFixed(1) + " / " + (q.target / 1000) + " km";
      if (q.fmt === "s") return Math.floor(v) + " / " + q.target + " s";
      if (q.fmt === "kmh") return Math.floor(v) + " / " + q.target + " km/h";
      if (q.fmt === "$") return money(v) + " / " + money(q.target);
      return Math.floor(v) + " / " + q.target;
    }
    function claimQuest(id) {
      var q = QUESTS.filter(function (x) { return x.id === id; })[0];
      if (!q || save.claimed.indexOf(id) >= 0 || questProgress(q) < q.target) return false;
      save.claimed.push(id); addCash(q.reward, "Quest: " + q.name);
      chime("quest");
      return true;
    }

    /* ---------- overlays ---------- */
    function vehicleSvg(v, color) {
      if (v.type === "bike") return '<svg viewBox="0 0 64 34" width="64" height="34" aria-hidden="true">' +
        '<circle cx="13" cy="25" r="8" fill="none" stroke="#e2e8f0" stroke-width="3.4"/>' +
        '<circle cx="51" cy="25" r="8" fill="none" stroke="#e2e8f0" stroke-width="3.4"/>' +
        '<path d="M13 25 L28 12 L40 13 L51 25 M28 12 L24 25 L40 25" fill="none" stroke="' + color + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M22 10 L34 9" stroke="' + color + '" stroke-width="4.4" stroke-linecap="round"/></svg>';
      return '<svg viewBox="0 0 64 34" width="64" height="34" aria-hidden="true">' +
        '<path d="M5 24 L10 15 L22 13 L29 6 L44 6 L52 13 L59 16 L59 24 Z" fill="' + color + '"/>' +
        '<path d="M31 8 L42 8 L49 13 L31 13 Z" fill="#bae6fd" opacity=".85"/>' +
        '<circle cx="17" cy="25" r="6" fill="#111827" stroke="#e2e8f0" stroke-width="2.4"/>' +
        '<circle cx="48" cy="25" r="6" fill="#111827" stroke="#e2e8f0" stroke-width="2.4"/></svg>';
    }
    function statBar(label, frac) {
      return '<div style="font-size:11.5px;opacity:.9">' + label + '</div><div class="nth-statbar"><i style="width:' +
        Math.round(clamp(frac, 0, 1) * 100) + '%"></i></div>';
    }
    function menuHtml() {
      var v = veh();
      var bestBike = VEHICLES.filter(function (x) { return x.type === "bike" && save.owned.indexOf(x.id) >= 0; }).pop();
      var bestCar = VEHICLES.filter(function (x) { return x.type === "car" && save.owned.indexOf(x.id) >= 0; }).pop();
      return '<div class="nth-panel"><h2>🏁 Nexus Throttle</h2>' +
        '<p class="nth-sub">Ride first-person on a wet coastal road past houses and the sea railing, chase rival riders through city traffic, or take the Desert Dune route over soft sand. Near misses build your combo and earn cash for the garage. ' +
        'Original Nexus game — cash is in-game only, no purchases, no multiplayer. Best score: <b>' + Math.floor(save.best).toLocaleString() + '</b> · Cash: <span class="nth-cash">' + money(save.cash) + '</span></p>' +
        '<div class="nth-row" role="group" aria-label="Choose vehicle type">' +
          '<button type="button" class="nth-choice' + (v.type === "bike" ? " nth-sel" : "") + '" data-act="pick-bike"><b>🏍 Motorcycle</b><span>' + esc(bestBike.name) + ' · ' + bestBike.top + ' km/h · wheelies + tuck</span></button>' +
          '<button type="button" class="nth-choice' + (v.type === "car" ? " nth-sel" : "") + '" data-act="pick-car"><b>🚗 Car</b><span>' + esc(bestCar.name) + ' · ' + bestCar.top + ' km/h · wider, steadier</span></button>' +
        '</div>' +
        '<div class="nth-row" style="margin-top:12px">' +
          '<button type="button" class="nth-btn nth-primary" data-act="start">▶ Start driving</button>' +
          '<button type="button" class="nth-btn" data-act="garage">Garage / Shop (H)</button>' +
          '<button type="button" class="nth-btn" data-act="phone">Phone quests (E)</button>' +
          '<button type="button" class="nth-btn" data-act="route">' + ROUTE_LABELS[save.settings.route] + ' — tap to switch</button>' +
          '<button type="button" class="nth-btn" data-act="graphics">✨ Graphics: ' + esc(save.settings.quality) + '</button>' +
          '<button type="button" class="nth-btn' + (save.settings.police ? " nth-on" : "") + '" data-act="police">🚓 Police ' + (save.settings.police ? "ON" : "OFF") + ' (O)</button>' +
          '<button type="button" class="nth-btn" data-act="help">How to play</button>' +
        '</div>' +
        '<div class="nth-row" style="margin-top:12px" role="group" aria-label="Choose route">' +
          ROUTES.map(function (r) {
            return '<button type="button" class="nth-choice' + (save.settings.route === r ? " nth-sel" : "") +
              '" data-act="route-set" data-id="' + r + '"><b>' + ROUTE_LABELS[r] + '</b><span>' +
              (r === "desert" ? "Dunes · soft sand · dust · golden light"
                : r === "combined" ? "Highway, then the road turns to sand"
                : r === "city" ? "Tight lanes, dense traffic" : "Wet coastal road, rival riders ahead") + '</span></button>';
          }).join("") + '</div>' +
        '<p class="nth-sub" style="margin-top:14px">Drive: <b>W A S D</b> / arrows · Nitro <b>Space</b> · Wheelie <b>Ctrl+W</b> or <b>F</b> · Tuck <b>Shift</b> · Camera <b>V</b> · Look back <b>C</b> · Pause <b>P</b>. Touch buttons work too. Click the game first so keys land here.</p></div>';
    }
    function garageHtml() {
      var cards = VEHICLES.map(function (v) {
        var owned = save.owned.indexOf(v.id) >= 0, sel = save.selected === v.id;
        return '<div class="nth-card' + (sel ? " nth-sel" : "") + '">' + vehicleSvg(v, vehColor(v)) +
          '<div><b>' + esc(v.name) + '</b> <span style="opacity:.75;font-size:12px">' + (v.type === "bike" ? "Motorcycle" : "Car") + '</span></div>' +
          '<p>' + esc(v.desc) + '</p>' +
          statBar("Top speed " + v.top + " km/h", v.top / 320) +
          statBar("Acceleration", v.accel / 24) + statBar("Handling", v.handling / 1.3) +
          '<button type="button" class="nth-btn" data-act="buy-vehicle" data-id="' + v.id + '"' + (sel ? " disabled" : "") + '>' +
          (sel ? "✓ Riding this" : owned ? "Select" : "Buy " + money(v.price)) + '</button></div>';
      }).join("");
      var ups = UPGRADES.map(function (u) {
        var lvl = save.upgrades[u.id], cost = upgradeCost(u.id);
        return '<div class="nth-card"><b>' + esc(u.name) + '</b> <span class="nth-pips">' +
          "●".repeat(lvl) + "○".repeat(5 - lvl) + '</span><p>' + esc(u.desc) + '</p>' +
          '<button type="button" class="nth-btn" data-act="buy-upgrade" data-id="' + u.id + '"' +
          (cost == null || save.cash < cost ? " disabled" : "") + '>' +
          (cost == null ? "Max level" : "Upgrade " + money(cost)) + '</button></div>';
      }).join("");
      var swatches = COLORS.map(function (c) {
        return '<button type="button" class="nth-swatch' + (vehColor(veh()) === c ? " nth-sel" : "") +
          '" style="background:' + c + '" data-act="color" data-id="' + c + '" aria-label="Paint ' + c + '"></button>';
      }).join("");
      return '<div class="nth-panel"><h2>Garage</h2>' +
        '<p class="nth-sub">Cash: <span class="nth-cash">' + money(save.cash) + '</span> — earned from near misses, checkpoints, quests and escapes. In-game only, nothing to buy with real money. Riding: <b>' + esc(veh().name) + '</b></p>' +
        '<div class="nth-row" style="margin-bottom:12px"><button type="button" class="nth-btn' + (save.settings.penguin ? " nth-on" : "") + '" data-act="penguin-toggle">🐧 Penguin buddy: ' + (save.settings.penguin ? "riding" : "resting") + '</button></div>' +
        '<h3>Vehicles</h3><div class="nth-grid">' + cards + '</div>' +
        '<h3>Upgrades (apply to every vehicle)</h3><div class="nth-grid">' + ups + '</div>' +
        '<h3>Paint — ' + esc(veh().name) + '</h3><div class="nth-row">' + swatches + '</div>' +
        '<div class="nth-row" style="margin-top:16px"><button type="button" class="nth-btn nth-primary" data-act="close-overlay">Back to driving</button></div></div>';
    }
    function phoneHtml() {
      var tab = S.phoneTab;
      var head = '<div class="nth-phone"><div class="nth-row" style="justify-content:space-between"><b>📱 Nexus Phone</b>' +
        '<span class="nth-cash">' + money(save.cash) + '</span></div>' +
        '<div class="nth-row" style="margin:10px 0">' +
        '<button type="button" class="nth-btn' + (tab === "quests" ? " nth-on" : "") + '" data-act="phone-tab" data-id="quests">Quests</button>' +
        '<button type="button" class="nth-btn' + (tab === "gps" ? " nth-on" : "") + '" data-act="phone-tab" data-id="gps">GPS map</button>' +
        '<button type="button" class="nth-btn" data-act="close-overlay">Close E</button></div>';
      if (tab === "gps") {
        return head + '<canvas class="nth-map" data-nth="map" width="320" height="270" aria-label="GPS minimap"></canvas>' +
          '<p class="nth-sub" style="margin-top:10px">Gold marker = next checkpoint (' +
          Math.max(0, Math.round(S.checkpointZ - S.z)) + ' m ahead, +' + money(150) + '). ' +
          'White dots = traffic, red = police, arrow = you. Route: <b>' + esc(ROUTE_LABELS[save.settings.route]) + '</b>.</p>' +
          '<div class="nth-row"><button type="button" class="nth-btn" data-act="route">Switch route</button>' +
          '<button type="button" class="nth-btn" data-act="camera">Camera: ' + esc(save.settings.camera) + '</button></div></div>';
      }
      var rows = QUESTS.map(function (q) {
        var prog = questProgress(q), done = prog >= q.target, claimed = save.claimed.indexOf(q.id) >= 0;
        return '<div class="nth-quest"><b>' + esc(q.name) + '</b> <span style="float:right" class="nth-cash">+' + money(q.reward) + '</span>' +
          '<div style="opacity:.88">' + esc(q.desc) + ' — ' + questFmt(q, prog) + '</div>' +
          '<div class="nth-statbar"><i style="width:' + Math.round(clamp(prog / q.target, 0, 1) * 100) + '%"></i></div>' +
          (claimed ? '<span style="opacity:.75">✓ Claimed</span>'
            : '<button type="button" class="nth-btn" data-act="claim" data-id="' + q.id + '"' + (done ? "" : " disabled") + '>' +
              (done ? "Claim " + money(q.reward) : "In progress") + '</button>') + '</div>';
      }).join("");
      return head + rows + '<p class="nth-sub">Checkpoint GPS marker is ' +
        Math.max(0, Math.round(S.checkpointZ - S.z)) + ' m ahead. Stats: ' + save.stats.near +
        ' near misses · ' + (save.stats.distM / 1000).toFixed(1) + ' km · top ' + Math.floor(save.stats.topKmh) + ' km/h.</p></div>';
    }
    function helpHtml() {
      return '<div class="nth-panel"><h2>How to play</h2>' +
        '<p class="nth-sub">Weave past traffic as close as you dare: a near miss at speed builds your combo multiplier and pays cash. ' +
        'Hit the gold GPS checkpoint for a bonus. Spend cash in the garage (H) on vehicles, upgrades and paint. ' +
        'Turn police on (O) for a pursuit — outrun them to escape, but if they box you in while you are slow, the bust meter fills.</p>' +
        '<div class="nth-keys">' +
        '<span><kbd>W</kbd>/<kbd>↑</kbd> <kbd>S</kbd>/<kbd>↓</kbd></span><span>Gas / brake</span>' +
        '<span><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd></span><span>Steer (touch ◀ ▶ too)</span>' +
        '<span><kbd>Space</kbd></span><span>Nitro boost (refills over time and on near misses)</span>' +
        '<span><kbd>Ctrl</kbd>+<kbd>W</kbd> or <kbd>F</kbd></span><span>Wheelie on a bike (drift on a car). Some browsers grab Ctrl+W to close the tab, so F always works.</span>' +
        '<span><kbd>Shift</kbd></span><span>Tuck / sport mode — less drag, higher top speed</span>' +
        '<span><kbd>V</kbd></span><span>Camera: chase → hood → first-person cockpit (mirrors, gauges, gloves) → side → top → cinematic. Bikes start in first-person.</span>' +
        '<span><kbd>G</kbd></span><span>Graphics: quality Auto/High/Medium/Low, shadows, rain/sand particles, mist/dust fog, motion blur</span>' +
        '<span>🏜 Desert</span><span>Soft sand slows you and makes steering slip; big dunes dig your tires in and spray sand. Keep momentum on crests.</span>' +
        '<span><kbd>C</kbd> hold</span><span>Look back</span>' +
        '<span><kbd>O</kbd></span><span>Police chase on/off</span>' +
        '<span><kbd>H</kbd> / <kbd>E</kbd></span><span>Garage / phone (quests + GPS)</span>' +
        '<span><kbd>T</kbd> / <kbd>M</kbd></span><span>Day–sunset / engine sound</span>' +
        '<span><kbd>L</kbd></span><span>Slow-mo</span>' +
        '<span><kbd>M</kbd></span><span>Engine sound / mute (synthesized, RPM + wind + skid)</span>' +
        '<span><kbd>P</kbd></span><span>Pause</span></div>' +
        '<div class="nth-row" style="margin-top:16px"><button type="button" class="nth-btn nth-primary" data-act="close-overlay">Back</button></div></div>';
    }
    function graphicsHtml() {
      var fx = save.settings.fx;
      function fxBtn(id, label, on) {
        return '<button type="button" class="nth-btn' + (on ? " nth-on" : "") +
          '" data-act="fx-toggle" data-id="' + id + '" aria-pressed="' + !!on + '">' +
          (on ? "✓ " : "") + label + '</button>';
      }
      return '<div class="nth-panel" style="max-width:560px"><h2>✨ Graphics</h2>' +
        '<p class="nth-sub">Wet cockpit + Desert Dune renderer: reflective wet asphalt, rain, spray, mirror reflections, procedural sand + dune displacement, wind-ripple normals, ' +
        'clearcoat/roughness materials, procedural normals, environment reflections, sun-only soft shadows, late-afternoon light, window glow, WebGL post (volumetric fog/bloom/ACES/vignette), suspension + crash debris, ' +
        'flying-sand particles, valley dust fog, motion blur and ACES tone mapping. ' +
        'Auto quality watches FPS (' + Math.round(S.fps) + ' now) and scales effects so phones stay smooth.</p>' +
        '<h3>Quality</h3><div class="nth-row">' +
        QUALITIES.map(function (q) {
          return '<button type="button" class="nth-btn' + (save.settings.quality === q ? " nth-on" : "") +
            '" data-act="quality-set" data-id="' + q + '">' + q[0].toUpperCase() + q.slice(1) + '</button>';
        }).join("") + '</div>' +
        '<h3>Effects</h3><div class="nth-row">' +
        fxBtn("shadows", "Sun soft shadows", fx.shadows) +
        fxBtn("particles", "Rain / sand particles", fx.particles) +
        fxBtn("fog", "Mist / dust fog", fx.fog) +
        fxBtn("motionBlur", "Motion blur", fx.motionBlur) +
        fxBtn("post", "WebGL post / ACES grade", fx.post) +
        fxBtn("bloom", "Bloom glow", fx.bloom) +
        fxBtn("reducedMotion", "Reduced motion", save.settings.reducedMotion) +
        '<button type="button" class="nth-btn' + (save.settings.penguin ? " nth-on" : "") + '" data-act="penguin-toggle" aria-pressed="' + !!save.settings.penguin + '">' + (save.settings.penguin ? "✓ " : "") + '🐧 Penguin buddy</button>' +
        '</div><h3>Route</h3><div class="nth-row">' +
        ROUTES.map(function (r) {
          return '<button type="button" class="nth-btn' + (save.settings.route === r ? " nth-on" : "") +
            '" data-act="route-set" data-id="' + r + '">' + ROUTE_LABELS[r] + '</button>';
        }).join("") + '</div>' +
        '<div class="nth-row" style="margin-top:16px"><button type="button" class="nth-btn nth-primary" data-act="close-overlay">Back to driving</button></div></div>';
    }
    function showOverlay(name) {
      S.overlay = name;
      if (!name) { el.overlay.hidden = true; el.overlay.innerHTML = ""; return; }
      el.overlay.hidden = false;
      if (name === "menu") el.overlay.innerHTML = menuHtml();
      else if (name === "garage") el.overlay.innerHTML = garageHtml();
      else if (name === "phone") { el.overlay.innerHTML = phoneHtml(); drawMinimap(); }
      else if (name === "help") el.overlay.innerHTML = helpHtml();
      else if (name === "graphics") el.overlay.innerHTML = graphicsHtml();
      else if (name === "pause") el.overlay.innerHTML =
        '<div class="nth-panel" style="max-width:440px"><h2>Paused</h2>' +
        '<p class="nth-sub">Score ' + Math.floor(S.score).toLocaleString() + ' · run cash ' + money(S.runCash) +
        ' · ' + S.runNear + ' near misses · top ' + Math.floor(S.topKmhRun) + ' km/h</p>' +
        '<div class="nth-row"><button type="button" class="nth-btn nth-primary" data-act="resume">▶ Resume</button>' +
        '<button type="button" class="nth-btn" data-act="restart">Restart run</button>' +
        '<button type="button" class="nth-btn" data-act="garage">Garage</button>' +
        '<button type="button" class="nth-btn" data-act="phone">Phone</button>' +
        '<button type="button" class="nth-btn" data-act="menu">Main menu</button></div></div>';
      else if (name === "crashed") el.overlay.innerHTML =
        '<div class="nth-panel" style="max-width:440px"><h2>💥 Crashed</h2>' +
        '<p class="nth-sub">' + esc(S.crashReason) + ' Combo lost. Score ' + Math.floor(S.score).toLocaleString() +
        ' · run cash kept: ' + money(S.runCash) + '.</p>' +
        '<div class="nth-row"><button type="button" class="nth-btn nth-primary" data-act="recover">Recover &amp; ride on (Enter)</button>' +
        '<button type="button" class="nth-btn" data-act="restart">Restart run</button>' +
        '<button type="button" class="nth-btn" data-act="garage">Garage</button></div></div>';
      else if (name === "busted") el.overlay.innerHTML =
        '<div class="nth-panel" style="max-width:440px"><h2>🚓 Busted</h2>' +
        '<p class="nth-sub">The pursuit boxed you in. Fine: <b>' + money(S.fine) + '</b> in-game cash. ' +
        'Tip: keep speed up and break their line — slow + surrounded fills the bust meter.</p>' +
        '<div class="nth-row"><button type="button" class="nth-btn nth-primary" data-act="recover">Pay fine &amp; ride on (Enter)</button>' +
        '<button type="button" class="nth-btn" data-act="restart">Restart run</button></div></div>';
    }
    function openOverlay(name) {
      if (S.mode === "playing") S.mode = "paused";
      showOverlay(name);
    }
    function closeOverlay() {
      showOverlay(null);
      if (S.mode === "paused" || S.mode === "menu") { S.mode = "playing"; ensureAudio(); }
      root.focus({ preventScroll: true });
    }
    function syncButtons() {
      root.classList.toggle("nth-cockpit",
        save.settings.camera === "first-person" && veh().type === "bike");
      el.policeBtn.textContent = save.settings.police ? "🚓 Police ON" : "Police O";
      el.policeBtn.classList.toggle("nth-on", save.settings.police);
      el.camBtn.textContent = "Camera: " + save.settings.camera;
      el.routeBtn.textContent = ROUTE_LABELS[save.settings.route];
      el.sunBtn.textContent = save.settings.sunset ? "☀ Day" : "🌇 Sunset";
      el.sunBtn.classList.toggle("nth-on", save.settings.sunset);
      el.soundBtn.textContent = save.settings.sound ? "🔊 Sound on" : "🔇 Sound";
      el.soundBtn.classList.toggle("nth-on", save.settings.sound);
      if (el.slowBtn) { el.slowBtn.textContent = S.slowMo ? "🐌 Slow-mo ON" : "Slow-mo L"; el.slowBtn.classList.toggle("nth-on", S.slowMo); }
      el.wheelieBtn.innerHTML = veh().type === "bike" ? "Wheelie<br>Ctrl+W" : "Drift<br>F";
    }

    /* ---------- simulation ---------- */
    function curveAt(z) {
      var bend = Math.sin(z * 0.0016) * 0.75 + Math.sin(z * 0.00043 + 1.7) * 0.55;
      /* The wet first-person route is a long, nearly straight tree-lined
         road; desert/city keep more bend. */
      if (save.settings.route === "highway") return bend * 0.16;
      if (save.settings.route === "combined") return bend * (0.22 + desertBlend() * 0.78);
      return bend;
    }
    function input(name) { return !!keys[name]; }

    function step(dt) {
      if (dt <= 0) return;
      dt = Math.min(dt, 0.05);
      S.time += dt;
      if (S.toastTimer > 0) { S.toastTimer -= dt; if (S.toastTimer <= 0) el.toast.classList.remove("nth-show"); }
      if (S.mode === "menu") {
        /* Attract mode: scenery + traffic drift past behind the menu. */
        S.visualZ += 15 * dt;
        S.traffic.forEach(function (t) {
          t.dz -= (15 - t.speed) * dt;
          if (t.dz < -25) { t.dz += 280; t.passed = false; }
        });
        return;
      }
      if (S.mode !== "playing") return;

      var v = veh(), isBike = v.type === "bike";
      var gas = input("gas"), brake = input("brake");
      var steer = (input("right") ? 1 : 0) - (input("left") ? 1 : 0);
      var wantWheelie = input("wheelie") && isBike && S.speed > 9;
      var wantDrift = input("wheelie") && !isBike && S.speed > 9;
      S.wheelie += ((wantWheelie ? 1 : 0) - S.wheelie) * Math.min(1, dt * 5);
      S.tuck += ((input("tuck") ? 1 : 0) - S.tuck) * Math.min(1, dt * 6);
      S.nitroOn = input("nitro") && S.nitro > 0.02 && gas;
      if (S.nitroOn) S.nitro = Math.max(0, S.nitro - dt / (2.6 + save.upgrades.nitro * 0.8));
      else S.nitro = Math.min(1, S.nitro + dt * 0.055);

      var maxMs = effTopKmh() / 3.6;
      if (gas) {
        var accel = v.accel * (1 + save.upgrades.engine * 0.12) * Math.max(0, 1 - S.speed / maxMs);
        if (S.nitroOn) accel += 7 + save.upgrades.nitro * 1.6;
        S.speed += accel * dt;
      }
      if (brake) S.speed -= (13 + save.upgrades.tires * 1.4) * dt;
      S.speed -= S.speed * (S.tuck > 0.5 ? 0.012 : 0.03) * dt; /* drag */
      if (!gas && !brake) S.speed -= 1.1 * dt;
      if (S.wheelie > 0.6) S.speed -= 0.7 * dt;
      /* Desert sand simulation: soft depth + dune slope dig the tires in.
         Deep sand bleeds speed, uphill crests stall you, downhill runs
         free, and steering slips sideways instead of gripping. */
      S.desertBlend = desertBlend();
      if (S.desertBlend > 0.02) {
        var depth = sandDepthAt(S.x, S.z) * S.desertBlend;
        var slope = (duneHeight(S.x, S.z + 4) - duneHeight(S.x, S.z - 4)) / 8 * S.desertBlend;
        S.sandDepth = depth;
        S.sandSink += ((depth * clamp(S.speed / 18, 0, 1)) - S.sandSink) * Math.min(1, dt * 4);
        S.sandSlip = depth * clamp(S.speed / 30, 0, 1);
        S.speed -= depth * (2.2 + S.speed * 0.16) * dt;      /* dig-in drag */
        S.speed -= slope * 9.8 * 0.55 * dt;                  /* climb / descend */
        if (gas && depth > 0.55 && S.speed < 7) S.speed += 1.6 * dt; /* paddle out */
        if (S.desertBlend > 0.5 && !S.desertAnnounced) {
          S.desertAnnounced = true;
          toast("🏜 Desert Dune", "Soft sand — keep momentum over the crests");
          resetTraffic();
        }
        /* tire ruts + flying sand spray */
        if (S.speed > 4) {
          var lastRut = S.ruts[S.ruts.length - 1];
          if (!lastRut || S.z - lastRut.z > 1.4) {
            S.ruts.push({ x: S.x, z: S.z, depth: depth });
            if (S.ruts.length > 90) S.ruts.shift();
          }
          if (save.settings.fx.particles && !save.settings.reducedMotion)
            spawnSand(S.x, 0, depth, dt);
        }
      } else { S.sandDepth = 0; S.sandSink *= 0.9; S.sandSlip = 0; }
      S.speed = clamp(S.speed, 0, maxMs + 4);
      if (routeWetness(save.settings.route, S.z, save.settings.sunset) > 0.25 &&
          save.settings.fx.particles && !save.settings.reducedMotion && S.speed > 9)
        spawnSpray(S.x, -1.2, v.width, S.speed, dt);

      var handling = v.handling * (1 + save.upgrades.tires * 0.13) * (wantDrift ? 1.55 : 1) * (S.wheelie > 0.6 ? 0.45 : 1);
      var latSpeed = steer * (3.2 + S.speed * 0.20) * handling * (1 - S.sandSlip * 0.45)
        + S.steerVis * S.sandSlip * 2.4; /* sand lets the rear step out */
      S.x += latSpeed * dt;
      S.x -= curveAt(S.z) * S.speed * dt * 0.010; /* road bends away under you */
      S.steerVis += (steer - S.steerVis) * Math.min(1, dt * 8);
      S.lean += ((steer * clamp(S.speed / 30, 0, 1)) - S.lean) * Math.min(1, dt * 6);
      /* suspension springs: roll in turns, pitch under gas/brake, heave
         over bumps and dune crests (damped, like a real chassis) */
      var susp = S.susp, bump = S.desertBlend > 0.05
        ? Math.sin(S.z * 0.55) * S.desertBlend * clamp(S.speed / 30, 0, 1)
        : Math.sin(S.z * 1.7) * clamp(S.speed / 60, 0, 1) * 0.35;
      susp.vr += ((steer * clamp(S.speed / 34, 0, 1) * 0.055 - susp.roll) * 90 - susp.vr * 9) * dt;
      susp.roll += susp.vr * dt;
      susp.vp += (((brake ? -0.045 : gas ? 0.038 : 0) - susp.pitch) * 70 - susp.vp * 8) * dt;
      susp.pitch += susp.vp * dt;
      susp.vh += ((bump * 0.05 - susp.heave) * 140 - susp.vh * 10) * dt;
      susp.heave += susp.vh * dt;

      var half = roadHalf();
      var bound = half + 1.5 + S.desertBlend * 7; /* open dunes, no barrier */
      if (Math.abs(S.x) > bound) {
        if (S.desertBlend < 0.5 && S.speed > 17 && S.invuln <= 0) { S.x = clamp(S.x, -bound, bound); crash("You clipped the barrier at " + Math.round(S.speed * 3.6) + " km/h."); return; }
        S.x = clamp(S.x, -bound, bound);
        S.speed = Math.max(0, S.speed - (S.desertBlend > 0.5 ? 14 : 9) * dt);
        S.shake = Math.max(S.shake, 0.25);
      }

      var dzMove = S.speed * dt;
      S.z += dzMove; S.visualZ = S.z;
      save.stats.distM += dzMove;
      var kmh = S.speed * 3.6;
      S.topKmhRun = Math.max(S.topKmhRun, kmh);
      save.stats.topKmh = Math.max(save.stats.topKmh, kmh);
      if (S.wheelie > 0.6) {
        save.stats.wheelieSec += dt;
        S.score += 90 * dt * (1 + S.combo * 0.25);
      }
      if (wantDrift && steer !== 0) S.score += 70 * dt;
      S.score += dzMove * (S.speed > 25 ? 1.6 : 0.7);
      if (S.score > save.best) save.best = S.score;
      if (S.invuln > 0) S.invuln -= dt;
      if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 2.2);
      if (S.comboTimer > 0) { S.comboTimer -= dt; if (S.comboTimer <= 0) S.combo = 0; }
      if (S.penguinTimer > 0) S.penguinTimer -= dt;
      if (S.wheelie > 0.6 && S.penguinTimer <= 0) { S.penguinReact = "wheelie"; S.penguinTimer = 0.4; }

      /* GPS checkpoint */
      if (S.z >= S.checkpointZ) {
        addCash(150, "GPS checkpoint reached");
        S.score += 500;
        S.checkpointZ = S.z + 650 + Math.random() * 550;
        chime("cash");
      }

      /* traffic */
      for (var i = S.traffic.length - 1; i >= 0; i--) {
        var t = S.traffic[i];
        var prevDz = t.dz;
        t.dz += (t.speed - S.speed) * dt;
        if (t.drift) t.x = clamp(t.x + t.drift * dt, -half + 0.8, half - 0.8);
        t.braking = t.dz > 0 && t.dz < 95 &&
          (S.speed > t.speed + 2.5 || Math.sin(S.time * 1.7 + t.brakePhase) > 0.72);
        if (routeWetness(save.settings.route, S.z, save.settings.sunset) > 0.25 &&
            save.settings.fx.particles && !save.settings.reducedMotion &&
            t.dz > 3 && t.dz < 105 && t.speed > 10)
          spawnSpray(t.x, t.dz - t.len / 2, t.width, t.speed, dt);
        var dx = Math.abs(t.x - S.x);
        var overlapX = dx < (t.width + v.width) / 2;
        var overlapZ = Math.abs(t.dz) < (t.len + (isBike ? 2.1 : 4.4)) / 2;
        if (overlapX && overlapZ && S.invuln <= 0) {
          if (S.speed - t.speed > 5.5) { crash("You ran into " + (t.type === "truck" ? "a truck" : t.type === "bike" ? "another rider" : "a car") + " at " + Math.round(kmh) + " km/h."); return; }
          S.speed = Math.min(S.speed, t.speed + 1); S.shake = Math.max(S.shake, 0.4);
          toast("Bump!", "Ease off — that was contact, not a near miss");
        }
        if (!t.passed && prevDz > 0 && t.dz <= 0) {
          t.passed = true;
          var edgeGap = dx - (t.width + v.width) / 2;
          var speedDiff = S.speed - t.speed;
          if (edgeGap >= 0 && edgeGap < 1.55 && speedDiff > 7 && S.speed > 22) {
            S.combo = Math.min(20, S.combo + 1);
            S.comboTimer = 6;
            var reward = nearMissReward(S.combo - 1, speedDiff);
            S.runNear++; save.stats.near++;
            S.score += reward.cash * 10;
            S.nitro = Math.min(1, S.nitro + 0.14);
            if (save.settings.police) S.heat += 0.35;
            addCash(reward.cash, "Near miss ×" + reward.mult.toFixed(1) + " combo " + S.combo);
            whoosh(S.combo); S.penguinReact = "cheer"; S.penguinTimer = 1.1;
          } else if (speedDiff > 7) {
            S.score += 25;
          }
        }
        if (t.dz < -32) {
          S.traffic.splice(i, 1);
          var nt = spawnTraffic(235 + Math.random() * 55);
          /* keep spawn lane from stacking on another car */
          S.traffic.forEach(function (o) {
            if (o !== nt && Math.abs(o.dz - nt.dz) < 14 && Math.abs(o.x - nt.x) < 2) nt.dz += 18;
          });
        }
      }

      stepPolice(dt, kmh);
      updateEngineSound();
    }

    function stepPolice(dt, kmh) {
      if (!save.settings.police) return;
      if (S.pursuitCooldown > 0) S.pursuitCooldown -= dt;
      var speeding = kmh > 132;
      if (!S.pursuit && S.pursuitCooldown <= 0 && (speeding || S.heat > 0.6)) {
        S.pursuit = true; S.pursuitClose = false; S.stars = Math.max(1, S.stars);
        toast("🚓 Police pursuit!", "Outrun them — or don't get boxed in slow");
        blip(520, 0.25, "square", 0.07);
      }
      if (!S.pursuit) { S.heat = Math.max(0, S.heat - dt * 0.05); return; }
      S.heat += dt * (speeding ? 0.045 : 0.012);
      S.stars = clamp(1 + Math.floor(S.heat), 1, 5);
      var wantUnits = Math.min(4, S.stars);
      while (S.police.length < wantUnits) spawnPoliceUnit();
      var nearest = 999;
      for (var i = S.police.length - 1; i >= 0; i--) {
        var p = S.police[i];
        var targetDz = -7 - (i % 2) * 7;
        /* Police have a real top speed by star level, so a fast vehicle
           (or nitro/tuck) can genuinely pull away and escape. */
        var policeCap = 42 + S.stars * 2.2;
        var desired = Math.min(policeCap,
          S.speed + clamp((targetDz - p.dz) * 0.30, -7, 5 + S.stars * 0.8));
        if (Math.abs(p.x - S.x) > 3) desired -= 4; /* turning across lanes */
        p.speed += clamp(desired - p.speed, -16 * dt, 13 * dt);
        p.dz += (p.speed - S.speed) * dt;
        var targetX = S.x + p.offset + Math.sin(S.time * 0.7 + p.phase) * 1.1;
        p.x += clamp(targetX - p.x, -1, 1) * (2.4 + S.stars * 0.35) * dt;
        p.x = clamp(p.x, -roadHalf() - 0.6, roadHalf() + 0.6);
        nearest = Math.min(nearest, Math.abs(p.dz) + Math.abs(p.x - S.x));
        var dx = Math.abs(p.x - S.x), v = veh();
        if (dx < (p.width + v.width) / 2 && Math.abs(p.dz) < (p.len + 4.4) / 2 && S.invuln <= 0) {
          S.speed *= 0.55; S.bust += 26; S.shake = Math.max(S.shake, 0.7);
          p.dz -= 9; S.invuln = 0.8;
          toast("Police ram!", "Bust meter rising — break away");
          blip(140, 0.25, "sawtooth", 0.12);
        }
        if (p.dz < -130) { p.dz = -55 - Math.random() * 20; p.x = S.x + (Math.random() - 0.5) * 6; }
      }
      /* bust: slow and surrounded */
      if (S.speed < 15 && nearest < 17) S.bust += dt * (26 - S.speed);
      else if (nearest < 11 && S.speed < 24) S.bust += dt * 9;
      else S.bust = Math.max(0, S.bust - dt * 11);
      if (S.bust >= 100) { busted(); return; }
      /* escape: fast with a real gap, sustained */
      var gap = S.police.length ? Math.min.apply(null, S.police.map(function (p) { return -p.dz; })) : 99;
      if (gap < 30) S.pursuitClose = true;
      if (S.pursuitClose && S.speed > 40 && gap > 34) {
        S.escapeTimer += dt;
        if (S.escapeTimer > 4.5) {
          var bonus = 200 * S.stars;
          save.stats.escapes++;
          addCash(bonus, "Escaped a " + S.stars + "-star pursuit!");
          S.score += 1000 * S.stars;
          S.police = []; S.stars = 0; S.heat = 0; S.bust = 0;
          S.pursuit = false; S.pursuitClose = false; S.escapeTimer = 0; S.pursuitCooldown = 9;
          chime("quest");
          persist();
        }
      } else S.escapeTimer = Math.max(0, S.escapeTimer - dt * 1.6);
    }

    /* ---------- sand particles ---------- */
    function spawnSand(x, dz, depth, dt) {
      var tier = qualityTier();
      var cap = [60, 140, 260][tier];
      var rate = (14 + depth * 46 + S.speed * 0.7) * [0.4, 0.7, 1][tier];
      var n = Math.min(6, Math.floor(rate * dt + Math.random()));
      for (var i = 0; i < n && S.particles.length < cap; i++) {
        S.particles.push({
          kind: "sand",
          x: x + (Math.random() - 0.5) * veh().width, dz: dz - 1 - Math.random() * 2,
          vx: (Math.random() - 0.5) * 3.2, vz: -(2 + Math.random() * 6) - S.speed * 0.14,
          h: 0.15 + Math.random() * 0.5, vh: 1.6 + Math.random() * 3.4,
          life: 0.7 + Math.random() * 0.9, size: 0.05 + Math.random() * 0.13
        });
      }
    }
    function spawnSpray(x, dz, width, speed, dt) {
      var tier = qualityTier();
      var cap = [120, 300, 540][tier];
      var rate = (16 + speed * 1.75) * [0.35, 0.65, 1][tier];
      var n = Math.min(8, Math.floor(rate * dt + Math.random()));
      for (var i = 0; i < n && S.particles.length < cap; i++) {
        var side = Math.random() < 0.5 ? -1 : 1;
        S.particles.push({
          kind: "spray",
          x: x + side * width * (0.18 + Math.random() * 0.28),
          dz: dz - Math.random() * 1.4,
          vx: side * (0.5 + Math.random() * 1.8),
          vz: -(2.5 + Math.random() * 5 + speed * 0.10),
          h: 0.08 + Math.random() * 0.38,
          vh: 1.1 + Math.random() * 2.6,
          life: 0.45 + Math.random() * 0.75,
          size: 0.055 + Math.random() * 0.15
        });
      }
    }
    function stepParticles(dt) {
      for (var i = S.particles.length - 1; i >= 0; i--) {
        var q = S.particles[i];
        q.life -= dt;
        q.x += (q.vx + (q.kind === "sand" ? 1.1 : 0.25)) * dt;
        q.dz += (q.vz - S.speed * (q.kind === "spray" ? 0.38 : 0.25)) * dt;
        q.vh -= 9.8 * (q.kind === "spray" ? 0.72 : q.kind === "smoke" ? -0.08 : q.kind === "spark" ? 1.1 : 0.55) * dt;
        q.h = Math.max(0, q.h + q.vh * dt);
        if (q.life <= 0 || q.dz < -30) S.particles.splice(i, 1);
      }
      /* ambient blowing sand in the desert */
      if (S.desertBlend > 0.3 && save.settings.fx.particles && !save.settings.reducedMotion &&
          S.particles.length < [40, 90, 170][qualityTier()] && Math.random() < 0.55) {
        S.particles.push({ kind: "sand", x: S.x + (Math.random() - 0.5) * 34, dz: 20 + Math.random() * 90,
          vx: 2.4 + Math.random() * 2, vz: -3, h: Math.random() * 2.4, vh: 0.2,
          life: 1.6 + Math.random(), size: 0.04 + Math.random() * 0.08 });
      }
    }

    /* ---------- rendering (perspective projection) ---------- */
    function camParams() {
      var c = save.settings.camera;
      var groundH = S.desertBlend * duneHeight(S.x, S.z);
      if (input("lookback")) return { dist: 7.5, h: 2.7 + groundH, horizon: 0.40, lookback: true, lat: 0 };
      if (c === "hood") return { dist: 0.7, h: 1.12 + groundH, horizon: 0.44, lookback: false, lat: 0 };
      if (c === "first-person") return { dist: 0.18, h: (veh().type === "bike" ? 1.38 : 1.22) + groundH,
        horizon: 0.405, lookback: false, lat: 0, firstPerson: true,
        roll: veh().type === "bike" ? -S.lean * 0.045 : -S.lean * 0.012,
        fov: 1 + clamp(S.speed / 85, 0, 1) * 0.13 };
      if (c === "side") return { dist: 2.2, h: 1.7 + groundH, horizon: 0.42, lookback: false, lat: -7.5, side: true };
      if (c === "top") return { dist: 9, h: 15 + groundH, horizon: 0.10, lookback: false, lat: 0, top: true };
      if (c === "cinematic") return { dist: 11.5, h: 1.55 + groundH, horizon: 0.46, lookback: false,
        lat: save.settings.reducedMotion ? 2.5 : Math.sin(S.time * 0.35) * 3.6, cinematic: true };
      return { dist: 7.5, h: 2.7 + groundH, horizon: 0.40, lookback: false, lat: 0 };
    }
    var CAM = null;
    function project(x, dz, height) {
      var dzc = dz + CAM.dist;
      if (dzc < 0.45) return null;
      var s = (H * 0.95 * (CAM.fov || 1)) / dzc;
      var curveOff = curveAt(S.visualZ + dz) * dz * Math.abs(dz) * 0.00011;
      var rel = (x - S.x * 0.58 + curveOff + (CAM.lat || 0)) * (CAM.lookback ? -1 : 1);
      var shakeY = S.shake > 0 ? (Math.random() - 0.5) * S.shake * 14 : 0;
      var shakeX = S.shake > 0 ? (Math.random() - 0.5) * S.shake * 10 : 0;
      var px = W / 2 + rel * s + shakeX;
      var py = H * CAM.horizon + (CAM.h - (height || 0)) * s + shakeY;
      if (CAM.roll) {
        var dxr = px - W / 2, dyr = py - H * 0.58;
        var cosr = Math.cos(CAM.roll), sinr = Math.sin(CAM.roll);
        px = W / 2 + dxr * cosr - dyr * sinr;
        py = H * 0.58 + dxr * sinr + dyr * cosr;
      }
      return { x: px, y: py, s: s };
    }
    function groundH(x, dz) {
      return S.desertBlend * duneHeight(x, S.visualZ + dz);
    }
    function poly(pts, fill) {
      if (!ctx || pts.some(function (p) { return !p; })) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }
    function quadAt(x1, x2, dz1, dz2, fill) {
      poly([project(x1, dz2), project(x2, dz2), project(x2, dz1), project(x1, dz1)], fill);
    }
    function quadH(x1, x2, dz1, dz2, fill) {
      poly([project(x1, dz2, groundH(x1, dz2)), project(x2, dz2, groundH(x2, dz2)),
            project(x2, dz1, groundH(x2, dz1)), project(x1, dz1, groundH(x1, dz1))], fill);
    }
    var SAND_PALETTE = ["#8a5a33", "#a06a38", "#b57a40", "#c98a4b", "#dda15e",
      "#eab676", "#f2c98a", "#f7dcab"].map(function (c) { return acesColor(c, 1.18); });
    function sandShade(x, z, slope) {
      var n = fbm(x * 0.08, z * 0.06);
      var ripple = Math.sin((x * 0.9 + z * 2.4) + fbm(x * 0.05, z * 0.05) * 6) * 0.5 + 0.5;
      var idx = clamp(Math.round((n * 0.55 + ripple * 0.2 + clamp(0.5 - slope, 0, 1) * 0.45) * 7), 0, 7);
      return SAND_PALETTE[idx];
    }

    function drawVehicle(x, dz, type, color, w, len, hgt, opts) {
      opts = opts || {};
      var rearDz = dz - len / 2, frontDz = dz + len / 2;
      var gh = groundH(x, dz) - (opts.player ? S.sandSink * 0.22 : 0);
      var rc = project(x, rearDz, gh), fc = project(x, frontDz, gh);
      if (!rc || !fc) return;
      /* Soft shadow from the SUN ONLY (late-afternoon sun, upper right):
         layered penumbra ellipses offset down-left ground the vehicle. */
      if (save.settings.fx.shadows) {
        var shX = rc.x - w * 0.42 * rc.s, shY = rc.y + 2;
        [[1.25, 0.10], [1.05, 0.14], [0.85, 0.20]].forEach(function (layer) {
          ctx.beginPath();
          ctx.ellipse(shX, shY, Math.max(4, w * 0.62 * rc.s * layer[0]),
            Math.max(2, 0.17 * rc.s * layer[0]), -0.12, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(46,26,12," + layer[1] + ")"; ctx.fill();
        });
      }

      if (opts.wet > 0.05) {
        /* wet asphalt reflection: dark body smear + coloured light streak */
        ctx.save();
        ctx.globalAlpha = 0.20 * opts.wet;
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.ellipse(rc.x, rc.y + 0.20 * rc.s, Math.max(4, w * 0.58 * rc.s),
          Math.max(2, 0.30 * rc.s), 0, 0, Math.PI * 2);
        ctx.fill();
        /* planar-reflection style vertical light streak on wet asphalt */
        var streak = ctx.createLinearGradient(0, rc.y, 0, rc.y + 1.15 * rc.s);
        streak.addColorStop(0, "rgba(215,232,242," + (0.34 * opts.wet) + ")");
        streak.addColorStop(1, "rgba(215,232,242,0)");
        ctx.fillStyle = streak;
        ctx.fillRect(rc.x - w * 0.34 * rc.s, rc.y, Math.max(3, w * 0.68 * rc.s), 1.15 * rc.s);
        ctx.globalAlpha = (opts.braking ? 0.58 : 0.28) * opts.wet;
        ctx.fillStyle = opts.police ? "#60a5fa" : "#ff2d55";
        ctx.beginPath();
        ctx.ellipse(rc.x, rc.y + 0.34 * rc.s, Math.max(2, w * 0.20 * rc.s),
          Math.max(3, 0.48 * rc.s), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (type === "bike") {
        ctx.save();
        if (opts.player) { ctx.translate(rc.x, rc.y); ctx.rotate(-S.lean * 0.34); ctx.translate(-rc.x, -rc.y); }
        var wheelieLift = (opts.player ? S.wheelie : 0) * 0.62 * fc.s;
        var tuckDrop = (opts.player ? S.tuck : 0.25) * 0.22;
        /* wheels */
        [[rc, 0.34, 0], [fc, 0.33, wheelieLift]].forEach(function (wh) {
          ctx.beginPath();
          ctx.ellipse(wh[0].x, wh[0].y - wh[1] * wh[0].s - wh[2], Math.max(2.2, 0.085 * wh[0].s), wh[1] * wh[0].s, 0, 0, Math.PI * 2);
          ctx.fillStyle = "#111827"; ctx.fill();
          ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = Math.max(1, 0.03 * wh[0].s); ctx.stroke();
        });
        var seat = { x: rc.x, y: rc.y - (0.82 + (opts.player ? S.wheelie * 0.18 : 0)) * rc.s };
        var tank = { x: (rc.x + fc.x) / 2, y: (rc.y + fc.y) / 2 - 0.86 * rc.s - wheelieLift * 0.45 };
        var bars = { x: fc.x, y: fc.y - 1.02 * fc.s - wheelieLift };
        ctx.strokeStyle = color; ctx.lineCap = "round";
        ctx.lineWidth = Math.max(2.5, 0.17 * rc.s);
        ctx.beginPath(); ctx.moveTo(rc.x, rc.y - 0.34 * rc.s); ctx.lineTo(seat.x, seat.y); ctx.lineTo(tank.x, tank.y); ctx.lineTo(bars.x, bars.y); ctx.stroke();
        ctx.lineWidth = Math.max(2, 0.09 * rc.s); ctx.strokeStyle = shade(color, 0.65);
        ctx.beginPath(); ctx.moveTo(tank.x, tank.y); ctx.lineTo(fc.x, fc.y - 0.33 * fc.s - wheelieLift); ctx.stroke();
        /* tail cowl, wide rear tire and brake-light bloom */
        poly([
          { x: rc.x - 0.24 * rc.s, y: seat.y + 0.08 * rc.s },
          { x: rc.x + 0.24 * rc.s, y: seat.y + 0.08 * rc.s },
          { x: rc.x + 0.13 * rc.s, y: seat.y - 0.22 * rc.s },
          { x: rc.x - 0.13 * rc.s, y: seat.y - 0.22 * rc.s }
        ], shade(color, 0.82));
        if (opts.braking || opts.rival) {
          var bloom = ctx.createRadialGradient(rc.x, seat.y - 0.08 * rc.s, 1,
            rc.x, seat.y - 0.08 * rc.s, Math.max(8, 0.55 * rc.s));
          bloom.addColorStop(0, "rgba(255,70,85," + (opts.braking ? 0.88 : 0.48) + ")");
          bloom.addColorStop(0.35, "rgba(255,35,65,.38)");
          bloom.addColorStop(1, "rgba(255,35,65,0)");
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(rc.x, seat.y - 0.08 * rc.s, Math.max(8, 0.55 * rc.s), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = opts.braking ? "#ff5a6e" : "#ff2d55";
        ctx.fillRect(rc.x - 0.11 * rc.s, seat.y - 0.13 * rc.s, Math.max(4, 0.22 * rc.s), Math.max(2.5, 0.09 * rc.s));
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(rc.x - 0.10 * rc.s, seat.y + 0.02 * rc.s, Math.max(3, 0.20 * rc.s), Math.max(2, 0.13 * rc.s));
        /* rider */
        var hip = { x: seat.x, y: seat.y - 0.10 * rc.s };
        var shoulder = { x: tank.x, y: tank.y - (0.52 - tuckDrop) * rc.s };
        ctx.strokeStyle = opts.player ? "#1f2937" : "#374151";
        ctx.lineWidth = Math.max(3, 0.24 * rc.s);
        ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(shoulder.x, shoulder.y); ctx.stroke();
        ctx.lineWidth = Math.max(2, 0.13 * rc.s);
        ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y); ctx.lineTo(bars.x, bars.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(tank.x, tank.y + 0.16 * rc.s); ctx.stroke();
        ctx.beginPath();
        ctx.arc(shoulder.x, shoulder.y - 0.20 * rc.s, Math.max(3, 0.17 * rc.s), 0, Math.PI * 2);
        ctx.fillStyle = opts.player ? color : "#e5e7eb"; ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1.4; ctx.stroke();
        /* leathers, back protector, helmet stripe and wet shoulder sheen */
        ctx.strokeStyle = shade(color, 0.72); ctx.lineWidth = Math.max(2, 0.10 * rc.s);
        ctx.beginPath(); ctx.moveTo(hip.x, hip.y - 0.08 * rc.s);
        ctx.lineTo(shoulder.x, shoulder.y + 0.05 * rc.s); ctx.stroke();
        ctx.strokeStyle = "rgba(226,232,240,.75)"; ctx.lineWidth = Math.max(1.2, 0.045 * rc.s);
        ctx.beginPath();
        ctx.moveTo(shoulder.x - 0.13 * rc.s, shoulder.y - 0.30 * rc.s);
        ctx.quadraticCurveTo(shoulder.x, shoulder.y - 0.40 * rc.s,
          shoulder.x + 0.14 * rc.s, shoulder.y - 0.29 * rc.s);
        ctx.stroke();
        if (opts.wet > 0.05) {
          ctx.strokeStyle = "rgba(226,238,248," + (0.42 * opts.wet) + ")";
          ctx.beginPath(); ctx.moveTo(hip.x - 0.08 * rc.s, hip.y);
          ctx.lineTo(shoulder.x - 0.08 * rc.s, shoulder.y); ctx.stroke();
        }
        /* more polygons: wheel spokes, chrome exhaust, fairing panels,
           visor sun-glow (SSS), rider boots/gloves */
        ctx.strokeStyle = "rgba(203,213,225,.8)"; ctx.lineWidth = Math.max(1, 0.022 * rc.s);
        [[rc, 0.34, 0], [fc, 0.33, wheelieLift]].forEach(function (wh) {
          for (var sp = 0; sp < 5; sp++) {
            var ang = sp * Math.PI * 2 / 5 + S.z * 1.4;
            ctx.beginPath();
            ctx.moveTo(wh[0].x, wh[0].y - wh[1] * wh[0].s - wh[2]);
            ctx.lineTo(wh[0].x + Math.cos(ang) * 0.075 * wh[0].s,
              wh[0].y - wh[1] * wh[0].s - wh[2] + Math.sin(ang) * wh[1] * wh[0].s);
            ctx.stroke();
          }
        });
        ctx.strokeStyle = "rgba(226,232,240,.95)"; ctx.lineWidth = Math.max(1.6, 0.07 * rc.s);
        ctx.beginPath();
        ctx.moveTo(tank.x, tank.y + 0.30 * rc.s);
        ctx.lineTo(rc.x + 0.10 * rc.s, rc.y - 0.30 * rc.s); ctx.stroke();
        ctx.globalAlpha = MATERIALS.paint.specular;
        ctx.strokeStyle = "rgba(255,236,200,.9)"; ctx.lineWidth = Math.max(1, 0.04 * rc.s);
        ctx.beginPath(); ctx.moveTo(seat.x, seat.y - 0.06 * rc.s);
        ctx.lineTo(tank.x + 0.05 * rc.s, tank.y - 0.10 * rc.s); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "rgba(255,176,102,.75)";
        ctx.beginPath();
        ctx.ellipse(shoulder.x + 0.07 * rc.s, shoulder.y - 0.20 * rc.s,
          Math.max(2, 0.10 * rc.s), Math.max(1.5, 0.06 * rc.s), -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      /* car / truck / police: projected box */
      var rl = project(x - w / 2, rearDz, gh), rr = project(x + w / 2, rearDz, gh);
      var fl = project(x - w / 2, frontDz, gh), fr = project(x + w / 2, frontDz, gh);
      if (!rl || !rr || !fl || !fr) return;
      function top(p, h) { return { x: p.x, y: p.y - h * p.s }; }
      var sideLeft = x < S.x * 0.58;
      /* side + top faces first, rear face last (what the camera sees) */
      if (sideLeft) poly([rr, fr, top(fr, hgt), top(rr, hgt)], shade(color, 0.72));
      else poly([rl, fl, top(fl, hgt), top(rl, hgt)], shade(color, 0.72));
      poly([top(rl, hgt), top(rr, hgt), top(fr, hgt), top(fl, hgt)], shade(color, 1.08));
      poly([rl, rr, top(rr, hgt), top(rl, hgt)], shade(color, 0.94));
      if (type === "truck") {
        ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = Math.max(1, 0.03 * rc.s);
        ctx.beginPath(); ctx.moveTo(rc.x, rc.y); ctx.lineTo(rc.x, rc.y - hgt * rc.s); ctx.stroke();
        ctx.strokeRect(rl.x + 3, rl.y - hgt * rl.s + 3, Math.max(2, rr.x - rl.x - 6), Math.max(2, hgt * rc.s - 6));
      } else {
        /* cabin glass on the rear + roof */
        var cw = w * 0.36;
        var cl = project(x - cw, rearDz + len * 0.16, gh), cr = project(x + cw, rearDz + len * 0.16, gh);
        if (cl && cr) {
          poly([cl, cr, top(cr, hgt * 0.98), top(cl, hgt * 0.98)], "rgba(15,23,42,.88)");
          /* subsurface-scattering style: low sun glows through the glass */
          var sss = ctx.createLinearGradient(cl.x, top(cl, hgt).y, cr.x, cl.y);
          sss.addColorStop(0, "rgba(255,190,110," + (0.55 * MATERIALS.glass.sss) + ")");
          sss.addColorStop(0.55, "rgba(255,140,70,.18)");
          sss.addColorStop(1, "rgba(120,180,255,.10)");
          poly([cl, cr, top(cr, hgt * 0.98), top(cl, hgt * 0.98)], sss);
        }
        /* roughness-map paint: one controlled sun specular streak,
           panel shut-lines and a chrome strip — not toy plastic */
        ctx.save();
        ctx.globalAlpha = MATERIALS.paint.specular;
        ctx.strokeStyle = "rgba(255,236,200,.85)";
        ctx.lineWidth = Math.max(1, 0.045 * rc.s); ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(rl.x + (rr.x - rl.x) * 0.62, rl.y - hgt * 0.86 * rl.s);
        ctx.lineTo(rl.x + (rr.x - rl.x) * 0.80, rl.y - hgt * 0.30 * rl.s);
        ctx.stroke(); ctx.restore();
        /* clearcoat layer: sharp environment reflection band over paint */
        ctx.save(); ctx.globalAlpha = MATERIALS.paint.clearcoat * 0.5;
        var ccGrad = ctx.createLinearGradient(rl.x, 0, rr.x, 0);
        ccGrad.addColorStop(0, "rgba(255,255,255,0)");
        ccGrad.addColorStop(0.68, "rgba(220,238,255,.75)");
        ccGrad.addColorStop(0.8, "rgba(255,255,255,0)");
        ctx.fillStyle = ccGrad;
        ctx.fillRect(rl.x, rl.y - hgt * 0.92 * rl.s, rr.x - rl.x, hgt * 0.72 * rl.s);
        ctx.restore();
        ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = Math.max(1, 0.025 * rc.s);
        ctx.beginPath();
        ctx.moveTo(rl.x + 2, rl.y - hgt * 0.34 * rl.s);
        ctx.lineTo(rr.x - 2, rl.y - hgt * 0.34 * rl.s); ctx.stroke();
        ctx.strokeStyle = "rgba(226,232,240," + MATERIALS.chrome.specular + ")";
        ctx.beginPath();
        ctx.moveTo(rl.x + 3, rl.y - hgt * 0.20 * rl.s);
        ctx.lineTo(rr.x - 3, rl.y - hgt * 0.20 * rl.s); ctx.stroke();
        /* spoiler on sporty player cars */
        if (opts.player && veh().top > 240) {
          ctx.fillStyle = "#111827";
          ctx.fillRect(rl.x - 0.06 * rc.s, rl.y - hgt * 0.78 * rl.s, (rr.x - rl.x) + 0.12 * rc.s, Math.max(2.5, 0.07 * rc.s));
        }
      }
      if (opts.police) {
        ctx.fillStyle = "#111827";
        ctx.fillRect(rl.x, rl.y - hgt * 0.52 * rl.s, rr.x - rl.x, Math.max(2, hgt * 0.30 * rc.s));
        var flash = Math.floor(S.time * 6) % 2 === 0;
        var barY = rl.y - hgt * rl.s - Math.max(3, 0.13 * rc.s);
        ctx.fillStyle = flash ? "#ff2d55" : "#7f1d2d";
        ctx.fillRect(rc.x - 0.42 * rc.s, barY, 0.42 * rc.s, Math.max(3, 0.13 * rc.s));
        ctx.fillStyle = flash ? "#1e3a8a" : "#2f7bff";
        ctx.fillRect(rc.x, barY, 0.42 * rc.s, Math.max(3, 0.13 * rc.s));
        if (rr.x - rl.x > 58) {
          ctx.fillStyle = "#fff"; ctx.font = "800 " + Math.round(0.30 * rc.s) + "px system-ui";
          ctx.textAlign = "center"; ctx.fillText("POLICE", rc.x, rl.y - hgt * 0.30 * rl.s);
        }
      }
      /* wheels + lights */
      [rl, rr].forEach(function (p) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 0.30 * p.s, Math.max(2.5, 0.15 * p.s), Math.max(3, 0.30 * p.s), 0, 0, Math.PI * 2);
        ctx.fillStyle = "#0b0f1a"; ctx.fill();
      });
      var lightY = rl.y - hgt * 0.42 * rl.s;
      if (!CAM.lookback && opts.braking) {
        [rl.x + 0.20 * rc.s, rr.x - 0.20 * rc.s].forEach(function (lx) {
          var carBloom = ctx.createRadialGradient(lx, lightY, 1, lx, lightY, Math.max(8, 0.48 * rc.s));
          carBloom.addColorStop(0, "rgba(255,80,95,.72)");
          carBloom.addColorStop(1, "rgba(255,45,85,0)");
          ctx.fillStyle = carBloom;
          ctx.beginPath(); ctx.arc(lx, lightY, Math.max(8, 0.48 * rc.s), 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.fillStyle = CAM.lookback ? "#fef9c3" : (opts.braking ? "#ff5a6e" : "#ff2d55");
      ctx.fillRect(rl.x + 0.05 * rc.s, lightY, Math.max(3, 0.30 * rc.s), Math.max(2, 0.11 * rc.s));
      ctx.fillRect(rr.x - 0.35 * rc.s, lightY, Math.max(3, 0.30 * rc.s), Math.max(2, 0.11 * rc.s));
      if (opts.player && S.nitroOn) {
        [rl, rr].forEach(function (p) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 0.18 * p.s);
          ctx.lineTo(p.x + (p === rl ? 0.22 : -0.22) * p.s, p.y - 0.18 * p.s);
          ctx.lineTo(p.x + (p === rl ? 0.11 : -0.11) * p.s, p.y + (0.55 + Math.random() * 0.4) * p.s);
          ctx.closePath(); ctx.fillStyle = "rgba(56,189,248,.85)"; ctx.fill();
        });
      }
    }

    function drawScenery(o) {
      var base = project(o.x, o.dz, groundH(o.x, o.dz));
      if (!base) return;
      if (o.kind === "cactus" || o.kind === "rock") {
        if (save.settings.fx.shadows) {
          ctx.beginPath();
          ctx.ellipse(base.x - 0.5 * base.s, base.y + 2, Math.max(3, 0.9 * base.s),
            Math.max(1.5, 0.16 * base.s), -0.1, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(46,26,12,.22)"; ctx.fill();
        }
        if (o.kind === "rock") {
          poly([{ x: base.x - 0.9 * base.s, y: base.y }, { x: base.x - 0.35 * base.s, y: base.y - 0.85 * base.s },
                { x: base.x + 0.45 * base.s, y: base.y - 0.7 * base.s }, { x: base.x + 0.95 * base.s, y: base.y }],
               acesColor("#9a6a4a", 1.05));
          poly([{ x: base.x - 0.35 * base.s, y: base.y - 0.85 * base.s },
                { x: base.x + 0.45 * base.s, y: base.y - 0.7 * base.s },
                { x: base.x + 0.1 * base.s, y: base.y - 0.25 * base.s }], acesColor("#c08a5c", 1.1));
        } else {
          ctx.strokeStyle = acesColor("#2e7d4f", 1.05); ctx.lineCap = "round";
          ctx.lineWidth = Math.max(2.5, 0.30 * base.s);
          ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - 2.6 * base.s); ctx.stroke();
          ctx.lineWidth = Math.max(2, 0.22 * base.s);
          ctx.beginPath();
          ctx.moveTo(base.x, base.y - 1.7 * base.s); ctx.lineTo(base.x - 0.75 * base.s, base.y - 1.7 * base.s);
          ctx.lineTo(base.x - 0.75 * base.s, base.y - 2.25 * base.s);
          ctx.moveTo(base.x, base.y - 1.35 * base.s); ctx.lineTo(base.x + 0.7 * base.s, base.y - 1.35 * base.s);
          ctx.lineTo(base.x + 0.7 * base.s, base.y - 1.95 * base.s);
          ctx.stroke();
          ctx.strokeStyle = "rgba(255,220,170,.55)"; ctx.lineWidth = Math.max(1, 0.06 * base.s);
          ctx.beginPath(); ctx.moveTo(base.x + 0.10 * base.s, base.y - 0.2 * base.s);
          ctx.lineTo(base.x + 0.10 * base.s, base.y - 2.5 * base.s); ctx.stroke();
        }
        return;
      }
      var sunset = save.settings.sunset;
      if (o.kind === "house") {
        var hl = project(o.x - o.w / 2, o.dz), hr = project(o.x + o.w / 2, o.dz);
        if (!hl || !hr) return;
        var wallTopL = { x: hl.x, y: hl.y - o.h * hl.s };
        var wallTopR = { x: hr.x, y: hr.y - o.h * hr.s };
        var ridge = { x: (hl.x + hr.x) / 2, y: (wallTopL.y + wallTopR.y) / 2 - 1.65 * base.s };
        /* wet driveway / pavement apron */
        poly([
          project(o.x - o.w * 0.62, o.dz - 3), project(o.x + o.w * 0.62, o.dz - 3),
          project(o.x + o.w * 0.52, o.dz + 2), project(o.x - o.w * 0.52, o.dz + 2)
        ], sunset ? "#4b4350" : "#7d858d");
        poly([hl, hr, wallTopR, wallTopL], o.color);
        poly([wallTopL, ridge, wallTopR], sunset ? "#342b38" : "#4b423f");
        ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = Math.max(1, 0.035 * base.s);
        ctx.beginPath(); ctx.moveTo(wallTopL.x, wallTopL.y); ctx.lineTo(ridge.x, ridge.y);
        ctx.lineTo(wallTopR.x, wallTopR.y); ctx.stroke();
        if (base.s > 2.2) {
          var gx = hl.x + (hr.x - hl.x) * 0.10, gw = (hr.x - hl.x) * 0.34;
          var gy = hl.y - o.h * 0.48 * hl.s, gh2 = o.h * 0.48 * hl.s;
          ctx.fillStyle = sunset ? "#5b4a43" : "#8b8178"; ctx.fillRect(gx, gy, gw, gh2);
          ctx.strokeStyle = "rgba(30,35,42,.45)"; ctx.lineWidth = 1;
          for (var gl2 = 1; gl2 < 4; gl2++) {
            ctx.beginPath(); ctx.moveTo(gx, gy + gh2 * gl2 / 4);
            ctx.lineTo(gx + gw, gy + gh2 * gl2 / 4); ctx.stroke();
          }
          ctx.fillStyle = sunset ? "rgba(255,209,102,.92)" : "rgba(203,225,238,.88)";
          [[0.58, 0.62], [0.78, 0.62], [0.67, 0.28]].forEach(function (win) {
            ctx.fillRect(hl.x + (hr.x - hl.x) * win[0],
              hl.y - o.h * win[1] * hl.s,
              Math.max(2, 0.52 * base.s), Math.max(2, 0.68 * base.s));
          });
          ctx.fillStyle = "#3f3430";
          ctx.fillRect(hl.x + (hr.x - hl.x) * 0.52, hl.y - o.h * 0.42 * hl.s,
            Math.max(2, 0.48 * base.s), o.h * 0.42 * hl.s);
        }
        return;
      }
      if (o.kind === "seawall") {
        var nearPost = project(o.x, o.dz - 5, 0), farPost = project(o.x, o.dz + 5, 0);
        if (!nearPost || !farPost) return;
        ctx.strokeStyle = sunset ? "#6b5a63" : "#aeb8bd";
        ctx.lineWidth = Math.max(1.4, 0.075 * base.s); ctx.lineCap = "round";
        [0.92, 0.58].forEach(function (railH) {
          var a = project(o.x, o.dz - 5, railH), b = project(o.x, o.dz + 5, railH);
          if (!a || !b) return;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        });
        [-4, 0, 4].forEach(function (off) {
          var p0 = project(o.x, o.dz + off, 0), p1 = project(o.x, o.dz + off, 1.0);
          if (!p0 || !p1) return;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        });
        return;
      }
      if (o.kind === "building") {
        var l = project(o.x - o.w / 2, o.dz), r = project(o.x + o.w / 2, o.dz);
        if (!l || !r) return;
        var topL = { x: l.x, y: l.y - o.h * l.s }, topR = { x: r.x, y: r.y - o.h * r.s };
        poly([l, r, topR, topL], o.color);
        poly([topL, topR, { x: topR.x + (o.x < 0 ? -0.14 : 0.14) * r.s * 4, y: topR.y - 0.5 * r.s },
              { x: topL.x + (o.x < 0 ? -0.14 : 0.14) * l.s * 4, y: topL.y - 0.5 * l.s }], shade(o.color, 0.7));
        if (base.s > 3.2) {
          ctx.fillStyle = sunset ? "rgba(255,209,102,.9)" : "rgba(186,230,253,.75)";
          var cols = 4, rows = Math.min(9, Math.floor(o.h / 3));
          for (var cx = 0; cx < cols; cx++) for (var cy = 0; cy < rows; cy++) {
            if (hash(o.seed * 31 + cx * 7 + cy * 13) < 0.42) continue;
            var wx = l.x + (r.x - l.x) * (0.14 + cx * 0.22);
            var wy = l.y - o.h * l.s * (0.14 + cy * (0.78 / Math.max(1, rows)));
            ctx.fillRect(wx, wy, Math.max(1.5, 0.32 * base.s), Math.max(1.5, 0.42 * base.s));
          }
        }
      } else if (o.kind === "tree") {
        var wetTree = routeWetness(save.settings.route, S.z, save.settings.sunset) > 0.3;
        if (wetTree) {
          ctx.beginPath();
          ctx.ellipse(base.x, base.y + 0.08 * base.s, Math.max(3, 1.15 * base.s),
            Math.max(1.5, 0.20 * base.s), 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(18,28,24,.34)"; ctx.fill();
        }
        ctx.strokeStyle = wetTree ? "#3d332b" : "#5b3a1e";
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(1.8, 0.17 * base.s);
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - 2.25 * base.s); ctx.stroke();
        ctx.lineWidth = Math.max(1.2, 0.09 * base.s);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y - 1.55 * base.s); ctx.lineTo(base.x - 0.85 * base.s, base.y - 2.45 * base.s);
        ctx.moveTo(base.x, base.y - 1.85 * base.s); ctx.lineTo(base.x + 0.9 * base.s, base.y - 2.7 * base.s);
        ctx.stroke();
        var canopy = wetTree ? ["#24382c", "#2d4634", "#38543e", "#465f49"]
          : sunset ? ["#14532d", "#166534", "#15803d", "#22c55e"]
          : ["#166534", "#1e7d46", "#239653", "#35a852"];
        [[0, 3.35, 1.45], [-0.95, 2.65, 1.05], [0.95, 2.75, 1.10],
         [-0.45, 3.95, 1.05], [0.55, 4.05, 0.95], [0, 2.35, 1.15]].forEach(function (c, ci3) {
          ctx.beginPath();
          ctx.ellipse(base.x + c[0] * base.s, base.y - c[1] * base.s,
            Math.max(2, c[2] * base.s), Math.max(2, c[2] * 0.82 * base.s),
            (ci3 % 2 ? -0.18 : 0.18), 0, Math.PI * 2);
          ctx.fillStyle = canopy[ci3 % canopy.length]; ctx.fill();
        });
        if (wetTree && base.s > 3) {
          ctx.strokeStyle = "rgba(214,232,220,.28)"; ctx.lineWidth = Math.max(1, 0.035 * base.s);
          ctx.beginPath();
          ctx.moveTo(base.x - 0.75 * base.s, base.y - 3.55 * base.s);
          ctx.quadraticCurveTo(base.x, base.y - 4.35 * base.s, base.x + 0.85 * base.s, base.y - 3.45 * base.s);
          ctx.stroke();
        }
      } else { /* lamp */
        var dir = o.x < 0 ? 1 : -1;
        ctx.strokeStyle = "#475569"; ctx.lineWidth = Math.max(1.2, 0.07 * base.s);
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - 5.4 * base.s);
        ctx.lineTo(base.x + dir * 1.5 * base.s, base.y - 5.4 * base.s); ctx.stroke();
        ctx.beginPath();
        ctx.arc(base.x + dir * 1.5 * base.s, base.y - 5.35 * base.s, Math.max(1.6, 0.17 * base.s), 0, Math.PI * 2);
        ctx.fillStyle = sunset ? "#ffd166" : "#e2e8f0"; ctx.fill();
        if (sunset) {
          ctx.beginPath();
          ctx.arc(base.x + dir * 1.5 * base.s, base.y - 5.35 * base.s, Math.max(5, 0.85 * base.s), 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,209,102,.16)"; ctx.fill();
        }
      }
    }

    function render() {
      if (!ctx) return;
      CAM = camParams();
      S.desertBlend = desertBlend();
      var blend = S.desertBlend;
      var sunset = save.settings.sunset || blend > 0.35, city = save.settings.route === "city";
      var wet = routeWetness(save.settings.route, S.z, save.settings.sunset);
      var horizonY = H * CAM.horizon;
      var sky = ctx.createLinearGradient(0, 0, 0, horizonY * 1.25);
      if (sunset) { sky.addColorStop(0, "#2b1055"); sky.addColorStop(0.55, "#93336b"); sky.addColorStop(1, "#ff8a3d"); }
      else { sky.addColorStop(0, "#3d9be9"); sky.addColorStop(0.7, "#9fd8ff"); sky.addColorStop(1, "#e6f6ff"); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizonY + 2);
      if (wet > 0.03) {
        /* flat overcast coastal light from the reference: pale grey sky,
           no hard sun, darker cloud banks low over the sea */
        ctx.save(); ctx.globalAlpha = wet;
        var overcast = ctx.createLinearGradient(0, 0, 0, horizonY * 1.22);
        overcast.addColorStop(0, save.settings.sunset ? "#6d6474" : "#a9b4ba");
        overcast.addColorStop(0.58, save.settings.sunset ? "#8a7680" : "#c3ccd0");
        overcast.addColorStop(1, save.settings.sunset ? "#b08a7d" : "#dde3e4");
        ctx.fillStyle = overcast; ctx.fillRect(0, 0, W, horizonY + 2);
        ctx.fillStyle = save.settings.sunset ? "rgba(74,64,82,.34)" : "rgba(112,124,132,.30)";
        for (var oc = 0; oc < 5; oc++) {
          var ocx = ((hash(oc * 4.3) * W * 1.25 - S.time * 3) % (W * 1.25) + W * 1.25) % (W * 1.25) - W * 0.12;
          ctx.beginPath();
          ctx.ellipse(ocx, horizonY * (0.16 + oc * 0.13), W * (0.20 + hash(oc) * 0.13),
            horizonY * 0.075, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (blend > 0.02) {
        /* Late-afternoon California sky: deep blue zenith,
           warm amber horizon, sun glow baked into the gradient */
        ctx.save(); ctx.globalAlpha = blend;
        var hdri = ctx.createLinearGradient(0, 0, 0, horizonY * 1.3);
        hdri.addColorStop(0, acesColor("#2e5f9e", 1.05));
        hdri.addColorStop(0.42, acesColor("#7fb2dd", 1.08));
        hdri.addColorStop(0.72, acesColor("#f2c184", 1.14));
        hdri.addColorStop(1, acesColor("#ffb066", 1.18));
        ctx.fillStyle = hdri; ctx.fillRect(0, 0, W, horizonY + 2);
        var sunGlow = ctx.createRadialGradient(W * 0.78, horizonY * 0.62, 4,
          W * 0.78, horizonY * 0.62, W * 0.42);
        sunGlow.addColorStop(0, "rgba(255,226,170,.95)");
        sunGlow.addColorStop(0.18, "rgba(255,190,110,.45)");
        sunGlow.addColorStop(1, "rgba(255,170,90,0)");
        ctx.fillStyle = sunGlow; ctx.fillRect(0, 0, W, horizonY + 2);
        ctx.restore();
      }
      /* sun + clouds (the wet route keeps the sun behind cloud) */
      ctx.save(); ctx.globalAlpha = 1 - wet * 0.88;
      ctx.beginPath();
      ctx.arc(W * 0.78, horizonY * (blend > 0.35 ? 0.62 : sunset ? 0.82 : 0.34), sunset ? 34 : 27, 0, Math.PI * 2);
      ctx.fillStyle = sunset ? "#ffd166" : "#fff7cc"; ctx.fill();
      ctx.restore();
      ctx.fillStyle = wet > 0.4 ? "rgba(226,232,234,.55)"
        : sunset ? "rgba(255,180,140,.5)" : "rgba(255,255,255,.85)";
      for (var ci = 0; ci < 6; ci++) {
        var cxp = ((hash(ci * 3.7) * W * 1.3 - S.visualZ * 0.35 - S.time * 4) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15;
        var cyp = horizonY * (0.14 + hash(ci * 9.1) * 0.4);
        ctx.beginPath();
        ctx.ellipse(cxp, cyp, 46 + hash(ci) * 40, 11 + hash(ci * 2) * 7, 0, 0, Math.PI * 2); ctx.fill();
      }
      /* distant skyline / hills / desert mesas */
      ctx.fillStyle = blend > 0.35 ? acesColor("#a85f3d", 1.02)
        : wet > 0.4 ? "rgba(105,116,122,.72)"
        : sunset ? "rgba(43,16,85,.75)" : (city ? "rgba(100,140,190,.65)" : "rgba(90,150,120,.6)");
      ctx.beginPath(); ctx.moveTo(0, horizonY);
      var scroll = (S.visualZ * 0.06) % 90;
      for (var bx = -90; bx < W + 90; bx += 45) {
        var bh = blend > 0.35 ? 18 + hash(Math.floor((bx + S.visualZ * 0.06) / 45)) * 46
          : city ? 26 + hash(Math.floor((bx + S.visualZ * 0.06) / 45)) * 74 : 12 + hash(bx * 0.13) * 30;
        ctx.lineTo(bx - scroll, horizonY - bh); ctx.lineTo(bx - scroll + 45, horizonY - bh);
      }
      ctx.lineTo(W, horizonY); ctx.closePath(); ctx.fill();
      /* ground */
      ctx.fillStyle = blend > 0.35 ? SAND_PALETTE[4]
        : wet > 0.4 ? (save.settings.sunset ? "#4c4a4d" : "#68736b")
        : city ? (sunset ? "#3f3a4d" : "#8b93a1") : (sunset ? "#23402e" : "#3f9e57");
      ctx.fillRect(0, horizonY, W, H - horizonY);

      var half = roadHalf(), segLen = 10, segCount = [19, 23, 27][qualityTier()];
      var offset = ((S.visualZ % segLen) + segLen) % segLen;
      var objects = [];
      for (var i = segCount; i >= 1; i--) {
        var dzFar = i * segLen - offset, dzNear = dzFar - segLen;
        var worldSeg = Math.floor((S.visualZ + dzFar) / segLen);
        var alt = ((worldSeg % 2) + 2) % 2 === 0;
        /* Wet coastal composition: pavement + grass/houses left,
           pavement + railing/sea right. Desert keeps rumble strips. */
        if (wet > 0.03 && blend < 0.65) {
          ctx.save(); ctx.globalAlpha = Math.max(wet, 1 - blend);
          quadAt(-half - 4.8, -half, dzNear, dzFar, alt ? "#778087" : "#6f7a80");
          quadAt(half, half + 3.1, dzNear, dzFar, alt ? "#7b858b" : "#727e84");
          quadAt(-half - 8.5, -half - 4.8, dzNear, dzFar, alt ? "#5f705f" : "#576a59");
          quadAt(half + 3.1, half + 5.0, dzNear, dzFar, alt ? "#667264" : "#5d6a5e");
          /* sea beyond the railing, pale under the overcast sky */
          quadAt(half + 5.0, half + 34, dzNear, dzFar, save.settings.sunset ? "#776b78" : "#aebbc0");
          /* kerbs */
          quadAt(-half - 0.28, -half, dzNear, dzFar, "#9aa3a7");
          quadAt(half, half + 0.28, dzNear, dzFar, "#9aa3a7");
          /* pavement slab joints + wet sheen */
          if (qualityTier() > 0) {
            quadAt(-half - 4.8, -half - 0.3, dzNear + 4.7, dzNear + 5.05, "rgba(226,234,238,.20)");
            quadAt(half + 0.3, half + 3.1, dzNear + 4.7, dzNear + 5.05, "rgba(226,234,238,.20)");
            quadAt(-half - 2.55, -half - 2.42, dzNear, dzFar, "rgba(40,48,54,.28)");
            quadAt(half + 1.55, half + 1.68, dzNear, dzFar, "rgba(40,48,54,.28)");
          }
          ctx.restore();
        } else {
          quadAt(-half - 1.7, half + 1.7, dzNear, dzFar, city ? (alt ? "#6b7280" : "#626a78") : (alt ? "#7a6a53" : "#71624c"));
          quadAt(-half - 0.55, -half, dzNear, dzFar, alt ? "#e11d48" : "#f8fafc");
          quadAt(half, half + 0.55, dzNear, dzFar, alt ? "#e11d48" : "#f8fafc");
        }
        /* asphalt: near-black and reflective when wet */
        quadAt(-half, half, dzNear, dzFar,
          wet > 0.35 ? (alt ? "#272d33" : "#242a30")
          : sunset ? (alt ? "#2e3242" : "#2a2e3c") : (alt ? "#3c4250" : "#383e4b"));
        if (wet > 0.03) {
          ctx.save(); ctx.globalAlpha = wet;
          /* broad sky reflection + darker wheel tracks */
          quadAt(-half * 0.72, half * 0.72, dzNear, dzFar, "rgba(190,205,214,.13)");
          [-0.58, -0.18, 0.22, 0.62].forEach(function (track) {
            quadAt(half * track - 0.34, half * track + 0.34, dzNear, dzFar, "rgba(8,12,16,.20)");
          });
          /* puddles with pale sky reflection */
          var puddles = [1, 2, 3][qualityTier()];
          for (var pd = 0; pd < puddles; pd++) {
            if (hash(worldSeg * 19.7 + pd * 8.3) < 0.38) continue;
            var px2 = -half + 0.8 + hash(worldSeg * 23.1 + pd * 5.7) * (2 * half - 1.6);
            var pdz = dzNear + 1.5 + hash(worldSeg * 29.3 + pd * 3.9) * 7;
            var pp2 = project(px2, pdz, 0);
            if (pp2) {
              ctx.beginPath();
              ctx.ellipse(pp2.x, pp2.y, Math.max(3, (0.65 + hash(pd + worldSeg) * 0.9) * pp2.s),
                Math.max(1.2, 0.16 * pp2.s), 0, 0, Math.PI * 2);
              ctx.fillStyle = "rgba(205,220,228,.24)"; ctx.fill();
              ctx.strokeStyle = "rgba(235,244,248,.20)"; ctx.lineWidth = 1; ctx.stroke();
            }
          }
          /* procedural normal-map style asphalt grain + cracks */
          if (qualityTier() > 0) {
            for (var gn = 0; gn < 7; gn++) {
              var gx2 = -half + hash(worldSeg * 41 + gn * 6.7) * 2 * half;
              var gp2 = project(gx2, dzNear + hash(worldSeg * 43 + gn) * segLen, 0);
              if (gp2) { ctx.fillStyle = gn % 2 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.22)";
                ctx.fillRect(gp2.x, gp2.y, Math.max(1, 0.06 * gp2.s), 1.4); }
            }
            if (hash(worldSeg * 3.3) > 0.55) {
              var cr1 = project(-half + hash(worldSeg) * half, dzNear + 2, 0);
              var cr2 = project(-half + hash(worldSeg + 9) * half, dzFar - 2, 0);
              if (cr1 && cr2) { ctx.strokeStyle = "rgba(5,8,12,.5)"; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(cr1.x, cr1.y);
                ctx.quadraticCurveTo((cr1.x + cr2.x) / 2 + 8, (cr1.y + cr2.y) / 2, cr2.x, cr2.y); ctx.stroke(); }
            }
          }
          ctx.restore();
        }
        /* edge lines + lane dashes, with wet paint reflections */
        if (wet > 0.03) {
          quadAt(-half + 0.10, -half + 0.24, dzNear, dzFar, "rgba(238,244,246,.88)");
          quadAt(half - 0.24, half - 0.10, dzNear, dzFar, "rgba(238,244,246,.88)");
        }
        if (alt) {
          for (var ln = 1; ln < laneCount(); ln++) {
            var lx = -half + ln * (2 * half / laneCount());
            if (wet > 0.03) quadAt(lx - 0.16, lx + 0.16, dzNear + 0.4, dzFar - 1.7, "rgba(210,226,234,.16)");
            quadAt(lx - 0.08, lx + 0.08, dzNear + 1.2, dzFar - 2.6, "rgba(248,250,252,.92)");
          }
        }
        if (city && ((worldSeg % 16) + 16) % 16 === 0) {
          for (var sx = -half + 0.5; sx < half - 0.4; sx += 1.15) {
            quadAt(sx, sx + 0.62, dzNear + 3.4, dzNear + 5.6, "rgba(248,250,252,.75)");
          }
        }
        if (blend > 0.02) {
          /* Desert Dune: displacement dune strips (geometry heightfield),
             procedural-noise sand, wind-ripple normal shading, ruts.
             Crossfades in on the combined highway→desert route. */
          ctx.save(); ctx.globalAlpha = blend;
          var cols = [7, 10, 14][qualityTier()];
          var wz = S.visualZ + dzFar;
          for (var ci2 = 0; ci2 < cols; ci2++) {
            [-1, 1].forEach(function (side) {
              var x1 = side * (half + 0.4 + ci2 * 4.6), x2 = side * (half + 0.4 + (ci2 + 1) * 4.6);
              var slope = (duneHeight(x2, wz) - duneHeight(x1, wz)) / 4.6 * side;
              quadH(Math.min(x1, x2), Math.max(x1, x2), dzNear, dzFar,
                sandShade((x1 + x2) / 2, wz, slope));
            });
          }
          /* sand track across the valley floor */
          var trackCols = [4, 6, 8][qualityTier()];
          for (var tc = 0; tc < trackCols; tc++) {
            var tx1 = -half - 0.4 + tc * (2 * half + 0.8) / trackCols;
            var tx2 = -half - 0.4 + (tc + 1) * (2 * half + 0.8) / trackCols;
            quadH(tx1, tx2, dzNear, dzFar,
              sandShade((tx1 + tx2) / 2, wz, (duneHeight(tx2, wz) - duneHeight(tx1, wz)) / 3));
          }
          /* wind ripples: normal-map style light/shadow line pairs */
          if (qualityTier() > 0) {
            ctx.lineWidth = 1;
            for (var rp = 0; rp < 3; rp++) {
              var rdz = dzNear + 2 + rp * 3 + Math.sin(wz * 0.4 + rp) * 0.8;
              var rp1 = project(-half, rdz, groundH(-half, rdz));
              var rp2 = project(half, rdz + 1.1, groundH(half, rdz));
              if (rp1 && rp2) {
                ctx.strokeStyle = "rgba(255,232,190,.35)";
                ctx.beginPath(); ctx.moveTo(rp1.x, rp1.y);
                ctx.quadraticCurveTo((rp1.x + rp2.x) / 2, (rp1.y + rp2.y) / 2 - 2, rp2.x, rp2.y); ctx.stroke();
                ctx.strokeStyle = "rgba(120,72,32,.30)";
                ctx.beginPath(); ctx.moveTo(rp1.x, rp1.y + 2);
                ctx.quadraticCurveTo((rp1.x + rp2.x) / 2, (rp1.y + rp2.y) / 2, rp2.x, rp2.y + 2); ctx.stroke();
              }
            }
          }
          /* procedural grain speckles so flat orange becomes sand */
          var grains = [6, 14, 26][qualityTier()];
          for (var gr = 0; gr < grains; gr++) {
            var gx = -half - 6 + hash(worldSeg * 91 + gr * 7.3) * (2 * half + 12);
            var gdz = dzNear + hash(worldSeg * 57 + gr * 3.1) * segLen;
            var gp = project(gx, gdz, groundH(gx, gdz));
            if (gp) {
              ctx.fillStyle = gr % 3 ? "rgba(255,238,200,.5)" : "rgba(110,64,28,.45)";
              ctx.fillRect(gp.x, gp.y, Math.max(1, 0.05 * gp.s), Math.max(1, 0.03 * gp.s));
            }
          }
          ctx.restore();
        }
        if (wet > 0.03 && blend < 0.65 && !city) {
          objects.push({ kind: "seawall", seed: worldSeg, dz: dzFar - 5, x: half + 3.25 });
          /* dense wet tree line on both sides of the straight */
          [-1, 1].forEach(function (treeSide) {
            objects.push({ kind: "tree", seed: worldSeg * 3 + (treeSide > 0 ? 1 : 0),
              dz: dzFar - 2 - hash(worldSeg * 7.1 + treeSide) * 5,
              x: treeSide * (half + 3.7 + hash(worldSeg * 11.3 + treeSide) * 2.2) });
          });
        }
        /* scenery for this segment */
        if (i % 2 === 0) {
          [-1, 1].forEach(function (side) {
            var seed = worldSeg * 2 + (side > 0 ? 1 : 0);
            var r1 = hash(seed * 1.37);
            if (blend > 0.5) {
              if (r1 < 0.42) objects.push({ kind: "cactus", seed: seed, dz: dzFar - 4,
                x: side * (half + 3.5 + hash(seed * 2.1) * 13) });
              else if (r1 < 0.72) objects.push({ kind: "rock", seed: seed, dz: dzFar - 4,
                x: side * (half + 2.8 + hash(seed * 2.1) * 10) });
            } else if (city) {
              if (r1 < 0.82) objects.push({ kind: "building", seed: seed, dz: dzFar - 4,
                x: side * (half + 6.5 + hash(seed * 2.1) * 7), w: 7 + hash(seed * 3.3) * 6,
                h: 11 + hash(seed * 4.7) * 30,
                color: ["#64748b", "#7c6a8a", "#5b7a99", "#8a6a5b", "#4b5a73"][Math.floor(hash(seed * 5.9) * 5)] });
              else objects.push({ kind: "tree", seed: seed, dz: dzFar - 4, x: side * (half + 3.4) });
            } else if (side < 0) {
              /* houses/garages on the left, close like the preview */
              if (r1 < 0.34) objects.push({ kind: "house", seed: seed, dz: dzFar - 4,
                x: -(half + 10.2 + hash(seed * 2.1) * 2.4),
                w: 10.5 + hash(seed * 3.3) * 3.5, h: 4.6 + hash(seed * 4.7) * 1.8,
                color: ["#cbb99a", "#b99f7d", "#d3c3a5", "#a98f73", "#c4ad8d"][Math.floor(hash(seed * 5.9) * 5)] });
              else objects.push({ kind: "tree", seed: seed, dz: dzFar - 4, x: -(half + 5.4) });
            } else if (r1 < 0.30) {
              objects.push({ kind: "tree", seed: seed + 99, dz: dzFar - 4, x: half + 4.4 });
            }
            if (blend < 0.5 && side < 0 && ((worldSeg % 4) + 4) % 4 === 0) {
              objects.push({ kind: "lamp", seed: seed, dz: dzFar - 2, x: -(half + 1.0) });
            }
          });
        }
      }

      /* tire ruts carved in the sand behind you */
      if (blend > 0.05 && S.ruts.length > 1) {
        ctx.save(); ctx.globalAlpha = blend;
        [-0.32, 0.32].forEach(function (off) {
          ctx.beginPath();
          var started = false;
          S.ruts.forEach(function (r) {
            var rdz = r.z - S.z;
            if (rdz < -30 || rdz > 4) return;
            var rp = project(r.x + off * veh().width, rdz, groundH(r.x, rdz));
            if (!rp) return;
            if (!started) { ctx.moveTo(rp.x, rp.y); started = true; }
            else ctx.lineTo(rp.x, rp.y);
          });
          ctx.strokeStyle = "rgba(96,54,24,.55)";
          ctx.lineWidth = 3; ctx.stroke();
        });
        ctx.restore();
      }

      /* checkpoint gate */
      var gateDz = S.checkpointZ - S.z;
      if (!CAM.lookback && gateDz > 2 && gateDz < 265) {
        var gl = project(-half - 0.4, gateDz), gr = project(half + 0.4, gateDz);
        if (gl && gr) {
          var pulse = 0.75 + Math.sin(S.time * 5) * 0.25;
          ctx.strokeStyle = "rgba(255,209,102," + pulse + ")";
          ctx.lineWidth = Math.max(2, 0.16 * gl.s);
          ctx.beginPath();
          ctx.moveTo(gl.x, gl.y); ctx.lineTo(gl.x, gl.y - 5.6 * gl.s);
          ctx.lineTo(gr.x, gr.y - 5.6 * gr.s); ctx.lineTo(gr.x, gr.y); ctx.stroke();
          if (gr.x - gl.x > 90) {
            ctx.fillStyle = "#ffd166"; ctx.textAlign = "center";
            ctx.font = "800 " + Math.max(11, Math.round(0.55 * gl.s)) + "px system-ui";
            ctx.fillText("GPS CHECKPOINT +" + money(150), (gl.x + gr.x) / 2, gl.y - 5.85 * gl.s);
          }
        }
      }

      /* entities sorted far → near */
      var drawList = objects.map(function (o) { return { dz: o.dz, scenery: o }; });
      S.traffic.forEach(function (t) {
        var dz = CAM.lookback ? -t.dz : t.dz;
        if (dz > -4 && dz < 270) drawList.push({ dz: dz, traffic: t });
      });
      S.police.forEach(function (p) {
        var dz = CAM.lookback ? -p.dz : p.dz;
        if (dz > -4 && dz < 270) drawList.push({ dz: dz, police: p });
      });
      var showPlayer = CAM.lookback || ["chase", "side", "top", "cinematic"].indexOf(save.settings.camera) >= 0;
      if (showPlayer) drawList.push({ dz: 0, player: true });
      drawList.sort(function (a, b) { return b.dz - a.dz; });
      var v = veh();
      drawList.forEach(function (d) {
        if (d.scenery) drawScenery(d.scenery);
        else if (d.traffic) {
          var t = d.traffic;
          ctx.save();
          if (S.invuln > 0 && Math.abs(t.dz) < 9) ctx.globalAlpha = 0.85;
          drawVehicle(t.x, d.dz, t.type, t.color, t.width, t.len, t.height,
            { wet: wet, braking: t.braking, rival: t.rival });
          ctx.restore();
        } else if (d.police) {
          drawVehicle(d.police.x, d.dz, "car", "#f8fafc", d.police.width, d.police.len, d.police.height,
            { police: true, wet: wet, braking: d.police.dz > 0 });
        } else if (d.player) {
          ctx.save();
          if (S.invuln > 0) ctx.globalAlpha = 0.55 + Math.sin(S.time * 14) * 0.25;
          drawVehicle(S.x, 0, v.type, vehColor(v), v.width, v.type === "bike" ? 2.1 : 4.4,
            v.type === "bike" ? 1.35 : 1.42, { player: true, wet: wet, braking: input("brake") });
          var pp = project(S.x + (v.type === "bike" ? 0.42 : 0.55), -0.7, 0.95);
          if (pp) drawPenguin(pp.x, pp.y, Math.max(14, 0.42 * pp.s), -S.lean * 0.6);
          ctx.restore();
        }
      });

      /* nitro / speed streaks */
      if (S.speed > (CAM.firstPerson ? 24 : 37) || S.nitroOn) {
        ctx.strokeStyle = S.nitroOn ? "rgba(56,189,248,.55)" : "rgba(255,255,255,.35)";
        ctx.lineWidth = 2;
        for (var si = 0; si < [8, 14, 22][qualityTier()]; si++) {
          var side2 = si % 2 ? 1 : -1;
          var yy = hash(si * 7 + Math.floor(S.time * 9)) * H;
          var xx = side2 < 0 ? hash(si * 3 + Math.floor(S.time * 9)) * W * 0.16
                             : W - hash(si * 3 + Math.floor(S.time * 9)) * W * 0.16;
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + side2 * -46, yy + 9); ctx.stroke();
        }
      }
      if (wet > 0.03 && save.settings.fx.fog) {
        var mist = ctx.createLinearGradient(0, horizonY - 24, 0, horizonY + (H - horizonY) * 0.52);
        mist.addColorStop(0, "rgba(218,226,229," + (0.34 * wet) + ")");
        mist.addColorStop(1, "rgba(218,226,229,0)");
        ctx.fillStyle = mist;
        ctx.fillRect(0, horizonY - 24, W, (H - horizonY) * 0.52 + 24);
      }
      /* volumetric-fog style dust filling the valley: layered drifting
         translucent banks, denser near the horizon and at speed */
      if (blend > 0.05 && save.settings.fx.fog) {
        var fogLayers = [2, 4, 6][qualityTier()];
        for (var fl = 0; fl < fogLayers; fl++) {
          var fy = horizonY + (H - horizonY) * (fl / fogLayers) * 0.55;
          var drift = save.settings.reducedMotion ? 0
            : ((S.time * (6 + fl * 4) + fl * 173) % (W * 1.4)) - W * 0.2;
          var fogGrad = ctx.createRadialGradient(drift, fy, 10, drift, fy, W * 0.55);
          fogGrad.addColorStop(0, "rgba(244,205,150," + (0.16 * blend) + ")");
          fogGrad.addColorStop(1, "rgba(244,205,150,0)");
          ctx.fillStyle = fogGrad;
          ctx.fillRect(0, horizonY, W, H - horizonY);
        }
        var haze = ctx.createLinearGradient(0, horizonY - 30, 0, horizonY + (H - horizonY) * 0.5);
        haze.addColorStop(0, "rgba(250,214,160," + (0.38 * blend) + ")");
        haze.addColorStop(1, "rgba(250,214,160,0)");
        ctx.fillStyle = haze; ctx.fillRect(0, horizonY - 30, W, (H - horizonY) * 0.5 + 30);
      }
      /* flying sand + wet tire spray */
      stepParticles(S.frameDt || 0.016); stepDebris(S.frameDt || 0.016);
      S.debris.forEach(function (d) {
        var dp = project(d.x, d.dz, groundH(d.x, d.dz) + d.h);
        if (!dp) return;
        ctx.save(); ctx.translate(dp.x, dp.y); ctx.rotate(d.rot);
        ctx.fillStyle = d.color;
        ctx.fillRect(-d.size * dp.s / 2, -d.size * dp.s / 4, Math.max(2, d.size * dp.s), Math.max(1.5, d.size * dp.s / 2));
        ctx.restore();
      });
      if (S.particles.length) {
        S.particles.forEach(function (q) {
          var pp = project(q.x, q.dz, groundH(q.x, q.dz) + q.h);
          if (!pp) return;
          ctx.fillStyle = q.kind === "spark" ? "rgba(255,190,80," + clamp(q.life, 0, 0.95) + ")"
            : q.kind === "smoke" ? "rgba(70,72,80," + clamp(q.life * 0.32, 0, 0.4) + ")"
            : q.kind === "spray"
            ? "rgba(224,238,244," + clamp(q.life * 0.72, 0, 0.62) + ")"
            : "rgba(246,214,160," + clamp(q.life, 0, 0.85) + ")";
          var sz = Math.max(1, q.size * pp.s);
          ctx.beginPath();
          ctx.ellipse(pp.x, pp.y, sz, sz * (q.kind === "spray" ? 0.55 : 0.7), 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      /* rain streaks slanting past the camera */
      if (wet > 0.03 && save.settings.fx.particles && !save.settings.reducedMotion) {
        var rainCount = Math.round([34, 82, 150][qualityTier()] * wet *
          (0.55 + clamp(S.speed / 55, 0, 1) * 0.75));
        ctx.strokeStyle = "rgba(226,240,246,.42)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var rn = 0; rn < rainCount; rn++) {
          var rx = ((hash(rn * 12.9) * W * 1.18 - S.time * (170 + S.speed * 7)) % (W * 1.18) + W * 1.18) % (W * 1.18) - W * 0.09;
          var ry = ((hash(rn * 7.7) * H * 1.15 + S.time * (520 + S.speed * 10)) % (H * 1.15) + H * 1.15) % (H * 1.15) - H * 0.07;
          var rlen = 9 + clamp(S.speed, 0, 70) * 0.38 + hash(rn * 3.1) * 12;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - rlen * 0.34, ry + rlen);
        }
        ctx.stroke();
      }
      /* cockpit foreground stays sharp over road, rain and spray */
      if (!CAM.lookback && (save.settings.camera === "hood" || save.settings.camera === "first-person")) drawCockpit(v, wet);
      /* motion blur at speed: edge streaks + soft radial smear */
      var blurAmt = save.settings.fx.motionBlur && !save.settings.reducedMotion
        ? clamp((S.speed - (CAM.firstPerson ? 17 : 26)) / 48, 0, 1) * [0.4, 0.8, 1.15][qualityTier()] : 0;
      if (blurAmt > 0.03 && S.mode === "playing") {
        ctx.save();
        ctx.globalAlpha = 0.13 * blurAmt;
        ctx.drawImage(canvas, -14 * blurAmt, 0, W, H, 0, 0, W, H);
        ctx.globalAlpha = 0.09 * blurAmt;
        ctx.drawImage(canvas, 14 * blurAmt, 0, W, H, 0, 0, W, H);
        ctx.restore();
        var vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42,
          W / 2, H / 2, Math.max(W, H) * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(30,16,8," + (0.34 * blurAmt) + ")");
        ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
      }
      /* ACES filmic grade: warm highlights, protected shadows */
      if (blend > 0.02) {
        ctx.save(); ctx.globalAlpha = blend * 0.5;
        var grade = ctx.createLinearGradient(0, 0, 0, H);
        grade.addColorStop(0, "rgba(70,110,170,.10)");
        grade.addColorStop(0.55, "rgba(255,190,120,.06)");
        grade.addColorStop(1, "rgba(120,60,20,.14)");
        ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      if (!CAM.lookback && (save.settings.camera === "first-person" || save.settings.camera === "hood"))
        drawPenguin(W * 0.815, H * 0.80, Math.min(W, H) * 0.085, -S.lean * 0.5);
      if (!CAM.lookback && save.settings.camera === "first-person" && v.type === "bike") drawPreviewHud();
      else if (!CAM.lookback && qualityTier() > 0) drawDashboard();
      drawPostFx(wet, blend, horizonY);
      if (S.mode === "crashed") { ctx.fillStyle = "rgba(220,38,38,.16)"; ctx.fillRect(0, 0, W, H); }
      if (CAM.lookback) {
        ctx.fillStyle = "rgba(8,10,28,.65)";
        ctx.fillRect(W / 2 - 74, 54, 148, 30);
        ctx.fillStyle = "#fff"; ctx.font = "700 14px system-ui"; ctx.textAlign = "center";
        ctx.fillText("👀 LOOKING BACK", W / 2, 74);
      }
    }

    function drawPreviewHud() {
      var kmh = Math.round(S.speed * 3.6);
      var gear = kmh < 2 ? "N" : String(clamp(1 + Math.floor(kmh / 42), 1, 6));
      var mult = Math.min(5, 1 + S.combo * 0.5);
      var multText = "x" + (mult % 1 === 0 ? mult.toFixed(0) : mult.toFixed(1));
      var fs = clamp(W / 1280, 0.62, 1.15);
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.72)";
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2;
      /* top-left: NEXUS / THROTTLE */
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = Math.max(2, 3 * fs); ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(28 * fs, 66 * fs); ctx.lineTo(48 * fs, 30 * fs); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.textAlign = "left";
      ctx.font = "italic 850 " + Math.round(31 * fs) + "px system-ui";
      ctx.fillText("NEXUS", 56 * fs, 54 * fs);
      ctx.font = "700 " + Math.round(13 * fs) + "px system-ui";
      ctx.fillText("T H R O T T L E", 58 * fs, 74 * fs);
      /* top-right: cash + segmented bar (below the small control buttons) */
      var cashText = save.cash.toLocaleString("en-US");
      ctx.textAlign = "right";
      ctx.font = "850 " + Math.round(27 * fs) + "px system-ui";
      ctx.fillText(cashText, W - 28 * fs, 96 * fs);
      var cashW = ctx.measureText(cashText).width;
      ctx.beginPath();
      ctx.arc(W - 42 * fs - cashW, 87 * fs, 11 * fs, 0, Math.PI * 2);
      ctx.fillStyle = "#22c55e"; ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center";
      ctx.font = "850 " + Math.round(14 * fs) + "px system-ui";
      ctx.fillText("$", W - 42 * fs - cashW, 92 * fs);
      for (var cb = 0; cb < 10; cb++) {
        ctx.fillStyle = cb < 7 ? "rgba(255,255,255,.92)" : "rgba(255,255,255,.28)";
        ctx.fillRect(W - 178 * fs + cb * 15 * fs, 108 * fs, 11 * fs, 5 * fs);
      }
      /* bottom-left: combo, above the touch controls */
      var comboY = H - 138 * fs;
      ctx.textAlign = "left"; ctx.fillStyle = "#fff";
      ctx.font = "italic 900 " + Math.round(46 * fs) + "px system-ui";
      ctx.fillText(multText, 34 * fs, comboY);
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = Math.max(2, 3 * fs);
      ctx.beginPath(); ctx.moveTo(34 * fs, comboY + 12 * fs);
      ctx.lineTo(112 * fs, comboY + 12 * fs); ctx.stroke();
      ctx.font = "800 " + Math.round(14 * fs) + "px system-ui";
      ctx.fillText("COMBO", 38 * fs, comboY + 34 * fs);
      ctx.fillStyle = "rgba(255,255,255,.25)";
      ctx.fillRect(38 * fs, comboY + 44 * fs, 104 * fs, 6 * fs);
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(38 * fs, comboY + 44 * fs,
        104 * fs * clamp(S.comboTimer / 6, S.combo > 0 ? 0.12 : 0, 1), 6 * fs);
      /* bottom-right: speed, gear and nitro segments */
      var speedY = H - 138 * fs;
      ctx.textAlign = "right"; ctx.fillStyle = "#fff";
      ctx.font = "900 " + Math.round(56 * fs) + "px system-ui";
      ctx.fillText(String(kmh), W - 92 * fs, speedY);
      ctx.font = "750 " + Math.round(17 * fs) + "px system-ui";
      ctx.fillText("km/h", W - 28 * fs, speedY);
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = Math.max(2, 3 * fs);
      ctx.beginPath(); ctx.moveTo(W - 190 * fs, speedY + 13 * fs);
      ctx.lineTo(W - 28 * fs, speedY + 13 * fs); ctx.stroke();
      ctx.font = "850 " + Math.round(16 * fs) + "px system-ui";
      ctx.fillText("GEAR  " + gear, W - 28 * fs, speedY + 36 * fs);
      for (var nb = 0; nb < 12; nb++) {
        ctx.fillStyle = nb / 12 < S.nitro ? (S.nitroOn ? "#67e8f9" : "#e0f2fe") : "rgba(255,255,255,.25)";
        ctx.fillRect(W - 190 * fs + nb * 13.5 * fs, speedY + 46 * fs, 10 * fs, 6 * fs);
      }
      ctx.restore();
    }

    function drawPenguin(x, y, s, lean) {
      /* Original cute penguin buddy: pillion/passenger, leans with the
         vehicle, flippers up on near-miss/wheelie, dizzy stars on crash. */
      if (!save.settings.penguin) return;
      var react = S.penguinTimer > 0 ? S.penguinReact : "";
      var bounce = save.settings.reducedMotion ? 0
        : Math.abs(Math.sin(S.time * (react === "cheer" ? 14 : 6))) * s * (react === "cheer" ? 0.16 : 0.045);
      ctx.save(); ctx.translate(x, y - bounce); ctx.rotate((lean || 0) * 0.55);
      /* feet */
      ctx.fillStyle = "#f59e0b";
      [-0.34, 0.34].forEach(function (f) {
        ctx.beginPath(); ctx.ellipse(f * s, 0.52 * s, 0.24 * s, 0.10 * s, f * 0.4, 0, Math.PI * 2); ctx.fill();
      });
      /* body + belly */
      ctx.beginPath(); ctx.ellipse(0, 0, 0.52 * s, 0.62 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#151a24"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0.14 * s, 0.36 * s, 0.44 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc"; ctx.fill();
      /* flippers: up cheering/wheelie, gripping otherwise */
      var up = react === "cheer" || react === "wheelie";
      [-1, 1].forEach(function (side) {
        ctx.save(); ctx.translate(side * 0.48 * s, -0.08 * s);
        ctx.rotate(side * (up ? -2.25 : react === "dizzy" ? 0.9 : 0.45) + Math.sin(S.time * 10 + side) * (up ? 0.22 : 0.03));
        ctx.beginPath(); ctx.ellipse(0, 0.30 * s, 0.15 * s, 0.38 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#1e293b"; ctx.fill(); ctx.restore();
      });
      /* head, face, beak, scarf */
      ctx.beginPath(); ctx.arc(0, -0.62 * s, 0.40 * s, 0, Math.PI * 2);
      ctx.fillStyle = "#151a24"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -0.56 * s, 0.29 * s, 0.27 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(-0.34 * s, -0.34 * s, 0.68 * s, 0.14 * s);
      ctx.fillRect(0.16 * s, -0.24 * s, 0.14 * s, 0.34 * s);
      if (react === "dizzy") {
        ctx.strokeStyle = "#111827"; ctx.lineWidth = Math.max(1.6, 0.045 * s); ctx.lineCap = "round";
        [-0.14, 0.14].forEach(function (ex) {
          ctx.beginPath();
          ctx.moveTo((ex - 0.07) * s, -0.70 * s); ctx.lineTo((ex + 0.07) * s, -0.56 * s);
          ctx.moveTo((ex + 0.07) * s, -0.70 * s); ctx.lineTo((ex - 0.07) * s, -0.56 * s); ctx.stroke();
        });
        ctx.fillStyle = "#ffd166"; ctx.font = "700 " + Math.round(0.34 * s) + "px system-ui";
        ctx.textAlign = "center";
        for (var st = 0; st < 3; st++) {
          var sa = S.time * 4 + st * 2.1;
          ctx.fillText("★", Math.cos(sa) * 0.48 * s, -1.08 * s + Math.sin(sa) * 0.10 * s);
        }
      } else {
        [-0.14, 0.14].forEach(function (ex) {
          ctx.beginPath(); ctx.arc(ex * s, -0.63 * s, 0.055 * s, 0, Math.PI * 2);
          ctx.fillStyle = "#111827"; ctx.fill();
          ctx.beginPath(); ctx.arc((ex + 0.02) * s, -0.65 * s, 0.018 * s, 0, Math.PI * 2);
          ctx.fillStyle = "#fff"; ctx.fill();
        });
      }
      ctx.beginPath();
      ctx.moveTo(-0.11 * s, -0.50 * s); ctx.lineTo(0.11 * s, -0.50 * s); ctx.lineTo(0, -0.36 * s);
      ctx.closePath(); ctx.fillStyle = "#f59e0b"; ctx.fill();
      /* tiny helmet */
      ctx.beginPath(); ctx.arc(0, -0.68 * s, 0.42 * s, Math.PI * 1.02, Math.PI * 1.98);
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = Math.max(2.5, 0.10 * s); ctx.stroke();
      ctx.restore();
    }
    function drawDashboard() {
      /* instrument cluster: speedometer, tachometer and GPS strip */
      var kmh = S.speed * 3.6, gear = kmh < 2 ? 0 : clamp(1 + Math.floor(kmh / 42), 1, 6);
      var rpmFrac = gear ? 0.28 + ((kmh % 42) / 42) * 0.62 + (input("gas") ? 0.08 : 0) : 0.1;
      var dw = Math.min(380, W * 0.46), dh = dw * 0.34, dx = (W - dw) / 2, dy = H - dh - 12;
      if (W < 560) { dw = W * 0.62; dh = dw * 0.34; dx = (W - dw) / 2; dy = H - dh - 96; }
      ctx.save();
      ctx.fillStyle = "rgba(10,12,20,.78)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(dx, dy, dw, dh, 18); else ctx.rect(dx, dy, dw, dh);
      ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.stroke();
      function dial(cx, cy, r, frac, label, value) {
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
        ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = Math.max(3, r * 0.09); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * clamp(frac, 0, 1)));
        ctx.strokeStyle = frac > 0.82 ? "#ff4d6d" : "#22d3ee"; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center";
        ctx.font = "850 " + Math.round(r * 0.52) + "px system-ui";
        ctx.fillText(value, cx, cy + r * 0.18);
        ctx.font = "700 " + Math.round(r * 0.24) + "px system-ui"; ctx.fillStyle = "rgba(255,255,255,.75)";
        ctx.fillText(label, cx, cy + r * 0.52);
      }
      dial(dx + dw * 0.24, dy + dh * 0.52, dh * 0.36, kmh / 300, "KM/H", String(Math.round(kmh)));
      dial(dx + dw * 0.76, dy + dh * 0.52, dh * 0.36, rpmFrac, "RPM · " + (gear || "N"), String(Math.round(rpmFrac * 14)));
      ctx.fillStyle = "#ffd166"; ctx.textAlign = "center";
      ctx.font = "800 " + Math.max(10, Math.round(dh * 0.15)) + "px system-ui";
      ctx.fillText("◆ GPS " + Math.max(0, Math.round(S.checkpointZ - S.z)) + " m", dx + dw / 2, dy + dh * 0.24);
      ctx.restore();
    }
    function drawPostFx(wet, blend, horizonY) {
      /* Canvas post fallback/complement to WebGL layer: bloom glow at
         horizon/lamps, volumetric fog bands, ACES-ish grade, vignette. */
      if (!save.settings.fx.post) return;
      var tier = qualityTier();
      if (save.settings.fx.bloom && tier > 0) {
        var sunX = W * 0.78, sunY = horizonY * (blend > 0.35 ? 0.62 : 0.4);
        var bloom = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, W * 0.34);
        bloom.addColorStop(0, blend > 0.1 ? "rgba(255,214,150,.34)" : "rgba(255,244,200,.20)");
        bloom.addColorStop(1, "rgba(255,214,150,0)");
        ctx.fillStyle = bloom; ctx.fillRect(0, 0, W, horizonY + 40);
      }
      if (save.settings.fx.fog && tier > 0) {
        for (var i = 0; i < tier + 1; i++) {
          var fy = horizonY + (H - horizonY) * (0.08 + i * 0.13);
          var fg = ctx.createLinearGradient(0, fy - 26, 0, fy + 42);
          var col = blend > 0.3 ? "244,205,150" : "218,230,236";
          fg.addColorStop(0, "rgba(" + col + ",0)");
          fg.addColorStop(0.5, "rgba(" + col + "," + (0.10 + wet * 0.06) + ")");
          fg.addColorStop(1, "rgba(" + col + ",0)");
          ctx.fillStyle = fg; ctx.fillRect(0, fy - 26, W, 68);
        }
      }
      var vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.44, W / 2, H / 2, Math.max(W, H) * 0.74);
      vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(8,10,18,.30)");
      ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
      if (S.slowMo) {
        ctx.fillStyle = "rgba(56,130,246,.10)"; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#bfdbfe"; ctx.textAlign = "center";
        ctx.font = "850 15px system-ui"; ctx.fillText("🐌 SLOW-MO", W / 2, 34);
      }
    }
    function drawCockpit(v, wet) {
      var color = vehColor(v), fp = save.settings.camera === "first-person";
      wet = wet == null ? routeWetness(save.settings.route, S.z, save.settings.sunset) : wet;
      if (v.type === "car") {
        poly([{ x: W * 0.16, y: H }, { x: W * 0.84, y: H }, { x: W * 0.68, y: H * 0.80 }, { x: W * 0.32, y: H * 0.80 }], shade(color, 0.9));
        if (fp) {
          ctx.strokeStyle = "rgba(10,12,26,.9)"; ctx.lineWidth = Math.max(14, W * 0.022);
          ctx.beginPath();
          ctx.moveTo(W * 0.06, H); ctx.lineTo(W * 0.24, H * 0.62);
          ctx.moveTo(W * 0.94, H); ctx.lineTo(W * 0.76, H * 0.62);
          ctx.moveTo(W * 0.24, H * 0.62); ctx.lineTo(W * 0.76, H * 0.62); ctx.stroke();
          ctx.beginPath();
          ctx.arc(W / 2 + S.steerVis * 26, H * 1.02, W * 0.13, Math.PI, Math.PI * 2);
          ctx.lineWidth = Math.max(10, W * 0.016); ctx.stroke();
        }
        return;
      }

      /* First-person superbike cockpit matched to the preview composition:
         mirrors at mid-frame left/right, windscreen arc over the dash,
         triple clamp + gold fork caps, gloves in both bottom corners and
         the glossy tank filling the bottom centre. Everything is drawn
         live (gauges, mirror reflections, rain, lean and vibration). */
      var kmh = S.speed * 3.6;
      var gear = kmh < 2 ? 0 : clamp(1 + Math.floor(kmh / 42), 1, 6);
      var vib = save.settings.reducedMotion ? 0
        : Math.sin(S.time * 57) * clamp(S.speed / 62, 0, 1) * Math.max(0.6, H * 0.0022);
      var cx = W / 2 + S.steerVis * W * 0.012;
      ctx.save();
      if (!fp) {
        ctx.translate(cx, H);
        ctx.scale(0.84, 0.84);
        ctx.translate(-cx, -H + H * 0.10);
      }
      ctx.translate(cx, H * 0.82);
      ctx.rotate(-S.lean * 0.035 - S.susp.roll * 0.55);
      ctx.translate(-cx, -H * 0.82 + vib + S.susp.heave * H * 0.55 + S.susp.pitch * H * 0.35);

      function rr(x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      }
      function drop(x, y, r, a) {
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.35, 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(226,240,246," + a + ")"; ctx.fill();
        ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.4, Math.max(0.5, r * 0.32), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255," + Math.min(0.9, a + 0.25) + ")"; ctx.fill();
      }

      /* inner fairing panels behind the dash */
      poly([{ x: cx - W * 0.205, y: H }, { x: cx - W * 0.145, y: H * 0.60 },
            { x: cx - W * 0.055, y: H * 0.66 }, { x: cx - W * 0.075, y: H }], "#15181d");
      poly([{ x: cx + W * 0.205, y: H }, { x: cx + W * 0.145, y: H * 0.60 },
            { x: cx + W * 0.055, y: H * 0.66 }, { x: cx + W * 0.075, y: H }], "#15181d");
      poly([{ x: cx - W * 0.205, y: H }, { x: cx - W * 0.145, y: H * 0.60 },
            { x: cx - W * 0.128, y: H * 0.61 }, { x: cx - W * 0.175, y: H }], "#b91c1c");
      poly([{ x: cx + W * 0.205, y: H }, { x: cx + W * 0.145, y: H * 0.60 },
            { x: cx + W * 0.128, y: H * 0.61 }, { x: cx + W * 0.175, y: H }], "#b91c1c");

      /* windscreen: clear arc, bright edge, rain droplets running down */
      var screenGrad = ctx.createLinearGradient(0, H * 0.36, 0, H * 0.66);
      screenGrad.addColorStop(0, "rgba(214,230,236,.05)");
      screenGrad.addColorStop(0.65, "rgba(196,216,224,.13)");
      screenGrad.addColorStop(1, "rgba(160,184,196,.24)");
      ctx.beginPath();
      ctx.moveTo(cx - W * 0.172, H * 0.595);
      ctx.bezierCurveTo(cx - W * 0.135, H * 0.435, cx - W * 0.055, H * 0.382, cx, H * 0.382);
      ctx.bezierCurveTo(cx + W * 0.055, H * 0.382, cx + W * 0.135, H * 0.435, cx + W * 0.172, H * 0.595);
      ctx.bezierCurveTo(cx + W * 0.10, H * 0.645, cx - W * 0.10, H * 0.645, cx - W * 0.172, H * 0.595);
      ctx.closePath();
      ctx.fillStyle = screenGrad; ctx.fill();
      ctx.strokeStyle = "rgba(244,250,252,.78)";
      ctx.lineWidth = Math.max(1.6, W * 0.0018); ctx.stroke();
      if (wet > 0.03 && save.settings.fx.particles) {
        var drops = [18, 42, 78][qualityTier()];
        for (var di = 0; di < drops; di++) {
          var da = (hash(di * 17.3) - 0.5) * 1.65;
          var dr = Math.sqrt(hash(di * 29.7)) * 0.92;
          var dxp = cx + Math.sin(da) * W * 0.155 * dr;
          var dyp = H * 0.595 - Math.cos(da) * H * 0.20 * dr +
            (save.settings.reducedMotion ? 0 : (S.time * (4 + S.speed * 0.22) + hash(di) * 37) % 23);
          if (dyp < H * 0.64) drop(dxp, dyp, 1 + hash(di * 3.7) * 2.4, 0.20 + wet * 0.30);
        }
      }

      /* mirrors with live reflected road/sky/houses/fence */
      function mirror(side) {
        var mx = cx + side * W * 0.288, my = H * 0.505;
        var rx = W * 0.094, ry = H * 0.073;
        /* stalk */
        ctx.strokeStyle = "#07090c"; ctx.lineCap = "round";
        ctx.lineWidth = Math.max(7, W * 0.010);
        ctx.beginPath();
        ctx.moveTo(cx + side * W * 0.148, H * 0.585);
        ctx.quadraticCurveTo(cx + side * W * 0.185, H * 0.545, mx - side * rx * 0.92, my + ry * 0.18);
        ctx.stroke();
        function mirrorPath(scale) {
          var R = rx * scale, Q = ry * scale;
          ctx.beginPath();
          ctx.moveTo(mx - side * R, my + Q * 0.16);
          ctx.bezierCurveTo(mx - side * R * 0.72, my - Q * 0.92,
            mx + side * R * 0.35, my - Q * 1.02, mx + side * R * 0.88, my - Q * 0.48);
          ctx.bezierCurveTo(mx + side * R * 1.08, my, mx + side * R * 0.82, my + Q * 0.78,
            mx + side * R * 0.28, my + Q * 0.94);
          ctx.bezierCurveTo(mx - side * R * 0.38, my + Q * 1.02,
            mx - side * R * 0.92, my + Q * 0.62, mx - side * R, my + Q * 0.16);
          ctx.closePath();
        }
        mirrorPath(1.055);
        ctx.fillStyle = "#05070a"; ctx.fill();
        ctx.save();
        mirrorPath(1);
        ctx.clip();
        var refl = ctx.createLinearGradient(0, my - ry, 0, my + ry);
        refl.addColorStop(0, wet > 0.3 ? "#c8d2d6" : "#bfe3ff");
        refl.addColorStop(0.48, wet > 0.3 ? "#9fb0b6" : "#e8f6ff");
        refl.addColorStop(0.52, "#5d6a66");
        refl.addColorStop(1, "#232a30");
        ctx.fillStyle = refl;
        ctx.fillRect(mx - rx, my - ry, rx * 2, ry * 2);
        /* reflected road wedge running away behind */
        poly([
          { x: mx - side * rx * 0.15, y: my + ry * 0.02 },
          { x: mx + side * rx * 0.22, y: my + ry * 0.02 },
          { x: mx + side * rx * 0.95, y: my + ry },
          { x: mx - side * rx * 0.95, y: my + ry }
        ], wet > 0.3 ? "#2b3238" : "#3c4250");
        ctx.strokeStyle = "rgba(248,250,252,.85)"; ctx.lineWidth = Math.max(1.2, W * 0.0016);
        ctx.beginPath();
        ctx.moveTo(mx - side * rx * 0.12, my + ry * 0.04);
        ctx.lineTo(mx - side * rx * 0.72, my + ry);
        ctx.moveTo(mx + side * rx * 0.18, my + ry * 0.04);
        ctx.lineTo(mx + side * rx * 0.78, my + ry);
        ctx.stroke();
        if (side < 0) {
          /* blue building/hoarding reflected in the left mirror */
          ctx.fillStyle = "rgba(29,78,216,.78)";
          ctx.fillRect(mx - rx, my - ry * 0.18, rx * 1.05, ry * 0.42);
          ctx.fillStyle = "rgba(203,185,154,.9)";
          ctx.fillRect(mx - rx * 0.25, my - ry * 0.55, rx * 0.55, ry * 0.38);
        } else {
          /* fence + a following rider reflected in the right mirror */
          ctx.strokeStyle = "rgba(226,232,240,.72)"; ctx.lineWidth = 1.2;
          for (var fp2 = 0; fp2 < 5; fp2++) {
            ctx.beginPath();
            ctx.moveTo(mx + rx * (0.05 + fp2 * 0.18), my - ry * 0.28);
            ctx.lineTo(mx + rx * (0.22 + fp2 * 0.18), my + ry * 0.28);
            ctx.stroke();
          }
          ctx.fillStyle = "#f97316";
          ctx.beginPath(); ctx.ellipse(mx + rx * 0.18, my + ry * 0.34, rx * 0.16, ry * 0.30, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ff2d55";
          ctx.beginPath(); ctx.arc(mx + rx * 0.18, my + ry * 0.40, Math.max(2, rx * 0.055), 0, Math.PI * 2); ctx.fill();
        }
        if (wet > 0.03) {
          for (var md = 0; md < [5, 11, 20][qualityTier()]; md++) {
            drop(mx + (hash(md * 13.1 + side) - 0.5) * rx * 1.55,
              my + (hash(md * 19.7 + side) - 0.5) * ry * 1.45,
              0.8 + hash(md * 7.3) * 1.7, 0.22);
          }
        }
        ctx.restore();
        mirrorPath(1);
        ctx.strokeStyle = "rgba(255,255,255,.34)";
        ctx.lineWidth = Math.max(1.2, W * 0.0015); ctx.stroke();
      }
      mirror(-1);
      mirror(1);

      /* instrument cluster */
      var dashY = H * 0.615;
      rr(cx - W * 0.128, dashY - H * 0.058, W * 0.256, H * 0.116, H * 0.026);
      ctx.fillStyle = "#090b0e"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.20)"; ctx.lineWidth = 1.4; ctx.stroke();
      /* LCD panels */
      rr(cx - W * 0.116, dashY - H * 0.032, W * 0.062, H * 0.064, 5);
      ctx.fillStyle = "#d8e2d9"; ctx.fill();
      rr(cx + W * 0.058, dashY - H * 0.032, W * 0.056, H * 0.064, 5);
      ctx.fillStyle = "#d8e2d9"; ctx.fill();
      ctx.fillStyle = "#111827"; ctx.textAlign = "center";
      ctx.font = "850 " + Math.max(11, Math.round(H * 0.027)) + "px system-ui";
      ctx.fillText(String(Math.round(kmh)), cx - W * 0.085, dashY + H * 0.012);
      ctx.font = "750 " + Math.max(8, Math.round(H * 0.016)) + "px system-ui";
      ctx.fillText("km/h", cx - W * 0.085, dashY + H * 0.032);
      ctx.font = "850 " + Math.max(12, Math.round(H * 0.030)) + "px system-ui";
      ctx.fillText(gear === 0 ? "N" : String(gear), cx + W * 0.086, dashY + H * 0.014);
      ctx.font = "750 " + Math.max(8, Math.round(H * 0.015)) + "px system-ui";
      ctx.fillText("GEAR", cx + W * 0.086, dashY + H * 0.033);
      /* analogue tachometer */
      var tachX = cx + W * 0.004, tachY = dashY, tachR = H * 0.061;
      ctx.beginPath(); ctx.arc(tachX, tachY, tachR, 0, Math.PI * 2);
      ctx.fillStyle = "#101216"; ctx.fill();
      ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = Math.max(1.4, H * 0.0026); ctx.stroke();
      for (var tick = 0; tick <= 14; tick++) {
        var ta = Math.PI * 0.78 + (tick / 14) * Math.PI * 1.48;
        var inner = tachR * (tick % 2 ? 0.82 : 0.74);
        ctx.strokeStyle = tick >= 12 ? "#ff2d55" : "#f8fafc";
        ctx.lineWidth = tick % 2 ? 1.2 : 2.2;
        ctx.beginPath();
        ctx.moveTo(tachX + Math.cos(ta) * inner, tachY + Math.sin(ta) * inner);
        ctx.lineTo(tachX + Math.cos(ta) * tachR * 0.94, tachY + Math.sin(ta) * tachR * 0.94);
        ctx.stroke();
        if (tick % 2 === 0) {
          ctx.fillStyle = tick >= 12 ? "#ff5a6e" : "#f8fafc";
          ctx.font = "750 " + Math.max(7, Math.round(H * 0.014)) + "px system-ui";
          ctx.fillText(String(tick), tachX + Math.cos(ta) * tachR * 0.60,
            tachY + Math.sin(ta) * tachR * 0.60 + H * 0.005);
        }
      }
      var rpmFrac = kmh < 2 ? 0.08 : clamp(0.24 + ((kmh % 42) / 42) * 0.68 + (S.nitroOn ? 0.08 : 0), 0, 1);
      var needleA = Math.PI * 0.78 + rpmFrac * Math.PI * 1.48;
      ctx.strokeStyle = "#ff2d55"; ctx.lineWidth = Math.max(2, H * 0.004); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(tachX, tachY);
      ctx.lineTo(tachX + Math.cos(needleA) * tachR * 0.86, tachY + Math.sin(needleA) * tachR * 0.86);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(tachX, tachY, Math.max(3, H * 0.008), 0, Math.PI * 2);
      ctx.fillStyle = "#e5e7eb"; ctx.fill();
      /* warning lights */
      [[-0.043, "#22c55e", gear === 0], [0.043, "#38bdf8", S.nitroOn], [0.043, "#f59e0b", wet > 0.4]]
        .forEach(function (lamp, li) {
          ctx.beginPath();
          ctx.arc(cx + W * lamp[0], dashY + H * (li === 2 ? 0.043 : -0.043),
            Math.max(2.5, H * 0.007), 0, Math.PI * 2);
          ctx.fillStyle = lamp[2] ? lamp[1] : "rgba(255,255,255,.18)";
          ctx.fill();
        });

      /* brake-fluid reservoir, right of the dash */
      var resX = cx + W * 0.112, resY = H * 0.592;
      rr(resX - W * 0.027, resY - H * 0.018, W * 0.054, H * 0.088, W * 0.010);
      ctx.fillStyle = "rgba(238,226,205,.72)"; ctx.fill();
      ctx.fillStyle = "rgba(217,164,65,.55)";
      ctx.fillRect(resX - W * 0.023, resY + H * 0.026, W * 0.046, H * 0.036);
      ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1.2;
      rr(resX - W * 0.027, resY - H * 0.018, W * 0.054, H * 0.088, W * 0.010); ctx.stroke();
      rr(resX - W * 0.031, resY - H * 0.052, W * 0.062, H * 0.038, W * 0.008);
      ctx.fillStyle = "#111318"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.22)";
      for (var cap = -3; cap <= 3; cap++) {
        ctx.beginPath();
        ctx.moveTo(resX + cap * W * 0.008, resY - H * 0.050);
        ctx.lineTo(resX + cap * W * 0.008, resY - H * 0.016);
        ctx.stroke();
      }

      /* clip-on bars, cables and switchgear */
      [-1, 1].forEach(function (side) {
        ctx.strokeStyle = "#c7ccd1"; ctx.lineCap = "round";
        ctx.lineWidth = Math.max(7, W * 0.010);
        ctx.beginPath();
        ctx.moveTo(cx + side * W * 0.105, H * 0.775);
        ctx.lineTo(cx + side * W * 0.245, H * 0.825);
        ctx.stroke();
        ctx.strokeStyle = "#07090c"; ctx.lineWidth = Math.max(3, W * 0.004);
        ctx.beginPath();
        ctx.moveTo(cx + side * W * 0.045, H * 0.665);
        ctx.bezierCurveTo(cx + side * W * 0.10, H * 0.72,
          cx + side * W * 0.17, H * 0.75, cx + side * W * 0.225, H * 0.815);
        ctx.stroke();
        /* lever */
        ctx.strokeStyle = "#d7dde2"; ctx.lineWidth = Math.max(3, W * 0.0045);
        ctx.beginPath();
        ctx.moveTo(cx + side * W * 0.205, H * 0.800);
        ctx.quadraticCurveTo(cx + side * W * 0.265, H * 0.790,
          cx + side * W * 0.305, H * 0.815);
        ctx.stroke();
        /* switch cube + red kill switch */
        ctx.save();
        ctx.translate(cx + side * W * 0.218, H * 0.818);
        ctx.rotate(side * 0.10);
        rr(-W * 0.026, -H * 0.038, W * 0.052, H * 0.076, W * 0.008);
        ctx.fillStyle = "#0b0d10"; ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.20)"; ctx.lineWidth = 1.2; ctx.stroke();
        rr(side > 0 ? -W * 0.010 : -W * 0.018, -H * 0.026, W * 0.020, H * 0.040, 3);
        ctx.fillStyle = "#dc2626"; ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.75)";
        ctx.fillRect(-W * 0.016, H * 0.020, W * 0.032, Math.max(1.5, H * 0.004));
        ctx.restore();
      });

      /* triple clamp with gold fork caps and centre stem nut */
      poly([
        { x: cx - W * 0.145, y: H * 0.735 }, { x: cx + W * 0.145, y: H * 0.735 },
        { x: cx + W * 0.128, y: H * 0.865 }, { x: cx + W * 0.035, y: H * 0.895 },
        { x: cx - W * 0.035, y: H * 0.895 }, { x: cx - W * 0.128, y: H * 0.865 }
      ], "#101216");
      ctx.strokeStyle = "rgba(255,255,255,.20)"; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - W * 0.145, H * 0.735); ctx.lineTo(cx + W * 0.145, H * 0.735);
      ctx.lineTo(cx + W * 0.128, H * 0.865); ctx.lineTo(cx - W * 0.128, H * 0.865);
      ctx.closePath(); ctx.stroke();
      [-1, 1].forEach(function (side) {
        var fx = cx + side * W * 0.104, fy = H * 0.778;
        ctx.beginPath(); ctx.ellipse(fx, fy, W * 0.034, H * 0.047, side * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = "#d8dde1"; ctx.fill();
        ctx.beginPath(); ctx.ellipse(fx, fy, W * 0.025, H * 0.036, side * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = "#f4f6f7"; ctx.fill();
        ctx.beginPath(); ctx.ellipse(fx, fy, W * 0.015, H * 0.024, side * 0.08, 0, Math.PI * 2);
        var gold = ctx.createRadialGradient(fx - 4, fy - 6, 1, fx, fy, W * 0.02);
        gold.addColorStop(0, "#ffe08a"); gold.addColorStop(0.55, "#d99a16"); gold.addColorStop(1, "#8a5a08");
        ctx.fillStyle = gold; ctx.fill();
        ctx.beginPath(); ctx.arc(fx, fy, Math.max(2.5, W * 0.004), 0, Math.PI * 2);
        ctx.fillStyle = "#5f4306"; ctx.fill();
        /* gold fork leg dropping from the clamp */
        ctx.fillStyle = "#b9821e";
        ctx.fillRect(fx - W * 0.012, H * 0.845, W * 0.024, H * 0.105);
        ctx.fillStyle = "rgba(255,224,138,.55)";
        ctx.fillRect(fx - W * 0.008, H * 0.845, W * 0.006, H * 0.105);
      });
      /* ignition + stem nut */
      ctx.beginPath(); ctx.arc(cx, H * 0.702, Math.max(9, W * 0.016), 0, Math.PI * 2);
      ctx.fillStyle = "#15181d"; ctx.fill();
      ctx.strokeStyle = "#c7ccd1"; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = Math.max(2, W * 0.003);
      ctx.beginPath(); ctx.moveTo(cx, H * 0.702);
      ctx.lineTo(cx + W * 0.010, H * 0.685); ctx.stroke();
      ctx.beginPath();
      for (var hex = 0; hex < 6; hex++) {
        var ha = hex * Math.PI / 3 + Math.PI / 6;
        var hx = cx + Math.cos(ha) * W * 0.024, hy = H * 0.822 + Math.sin(ha) * H * 0.034;
        if (hex === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fillStyle = "#d8dde1"; ctx.fill();
      ctx.strokeStyle = "#6b7280"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, H * 0.822, Math.max(4, W * 0.009), 0, Math.PI * 2);
      ctx.fillStyle = "#9aa3ab"; ctx.fill();

      /* gloves + forearms gripping in both bottom corners */
      function glove(side) {
        var gx = cx + side * W * (side < 0 ? 0.285 : 0.315);
        var gy = H * (side < 0 ? 0.905 : 0.855);
        /* forearm sleeve */
        poly([
          { x: side < 0 ? -W * 0.03 : W * 1.03, y: H * 1.02 },
          { x: gx - side * W * 0.015, y: gy + H * 0.105 },
          { x: gx + side * W * 0.055, y: gy - H * 0.035 },
          { x: side < 0 ? W * 0.10 : W * 0.90, y: H * 1.02 }
        ], "#111318");
        ctx.strokeStyle = "#dc2626"; ctx.lineWidth = Math.max(2.5, W * 0.004);
        ctx.beginPath();
        ctx.moveTo(side < 0 ? W * 0.015 : W * 0.985, H * 0.995);
        ctx.quadraticCurveTo(gx - side * W * 0.05, gy + H * 0.10, gx, gy + H * 0.045);
        ctx.stroke();
        /* main glove body */
        ctx.save();
        ctx.translate(gx, gy); ctx.rotate(side * -0.10);
        ctx.beginPath();
        ctx.ellipse(0, 0, W * 0.082, H * 0.088, side * 0.18, 0, Math.PI * 2);
        var leather = ctx.createRadialGradient(-W * 0.025, -H * 0.035, 4, 0, 0, W * 0.10);
        leather.addColorStop(0, "#343a41"); leather.addColorStop(0.55, "#171a1f"); leather.addColorStop(1, "#07090c");
        ctx.fillStyle = leather; ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.20)"; ctx.lineWidth = 1.4; ctx.stroke();
        /* knuckle armour + finger segments wrapping the grip */
        ctx.beginPath();
        ctx.ellipse(-side * W * 0.018, -H * 0.045, W * 0.052, H * 0.030, side * 0.12, 0, Math.PI * 2);
        ctx.fillStyle = "#262b31"; ctx.fill();
        ctx.strokeStyle = "rgba(226,232,240,.35)"; ctx.stroke();
        for (var fg = 0; fg < 4; fg++) {
          ctx.beginPath();
          ctx.ellipse(-side * (W * 0.052 - fg * W * 0.010), -H * 0.018 + fg * H * 0.027,
            W * 0.030, H * 0.018, side * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = fg % 2 ? "#20242a" : "#2b3037"; ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.stroke();
        }
        /* thumb + wet sheen */
        ctx.beginPath();
        ctx.ellipse(side * W * 0.045, H * 0.028, W * 0.034, H * 0.022, side * -0.55, 0, Math.PI * 2);
        ctx.fillStyle = "#1d2127"; ctx.fill();
        if (wet > 0.03) {
          ctx.strokeStyle = "rgba(226,240,246," + (0.38 * wet) + ")";
          ctx.lineWidth = Math.max(1.4, W * 0.002);
          ctx.beginPath();
          ctx.moveTo(-W * 0.055, -H * 0.045);
          ctx.quadraticCurveTo(0, -H * 0.085, W * 0.055, -H * 0.035);
          ctx.stroke();
          drop(-W * 0.025, -H * 0.055, 2.2, 0.35);
          drop(W * 0.030, -H * 0.030, 1.7, 0.30);
        }
        ctx.restore();
      }
      glove(-1);
      glove(1);

      /* glossy tank filling the bottom centre */
      var tankGrad = ctx.createRadialGradient(cx - W * 0.045, H * 0.945, 6, cx, H * 1.03, W * 0.20);
      tankGrad.addColorStop(0, "#ff7a72");
      tankGrad.addColorStop(0.42, "#d90429");
      tankGrad.addColorStop(1, "#7f1d1d");
      ctx.beginPath();
      ctx.ellipse(cx, H * 1.035, W * 0.145, H * 0.105, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + W * 0.145, H); ctx.lineTo(cx - W * 0.145, H); ctx.closePath();
      ctx.fillStyle = tankGrad; ctx.fill();
      /* white centre stripe + side flashes on the red tank */
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, H * 1.035, W * 0.145, H * 0.105, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + W * 0.145, H); ctx.lineTo(cx - W * 0.145, H); ctx.closePath();
      ctx.clip();
      poly([{ x: cx - W * 0.026, y: H * 0.928 }, { x: cx + W * 0.026, y: H * 0.928 },
            { x: cx + W * 0.052, y: H }, { x: cx - W * 0.052, y: H }], "#f8fafc");
      poly([{ x: cx - W * 0.145, y: H * 0.982 }, { x: cx - W * 0.055, y: H * 0.945 },
            { x: cx - W * 0.040, y: H }, { x: cx - W * 0.145, y: H }], "rgba(248,250,252,.92)");
      poly([{ x: cx + W * 0.145, y: H * 0.982 }, { x: cx + W * 0.055, y: H * 0.945 },
            { x: cx + W * 0.040, y: H }, { x: cx + W * 0.145, y: H }], "rgba(248,250,252,.92)");
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,.42)"; ctx.lineWidth = Math.max(1.6, W * 0.002);
      ctx.beginPath();
      ctx.ellipse(cx, H * 1.035, W * 0.145, H * 0.105, 0, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, H * 0.972, W * 0.026, H * 0.018, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#d8dde1"; ctx.fill();
      ctx.strokeStyle = "#6b7280"; ctx.stroke();
      if (wet > 0.03) {
        drop(cx - W * 0.055, H * 0.962, 2.4, 0.34);
        drop(cx + W * 0.070, H * 0.978, 1.9, 0.30);
      }
      ctx.restore();
    }


    function drawMinimap() {
      var map = el.overlay.querySelector("[data-nth='map']");
      if (!map) return;
      var m = null;
      try { m = map.getContext("2d"); } catch (e) { return; }
      if (!m) return;
      var mw = map.width, mh = map.height, half = roadHalf();
      m.fillStyle = "#0d2b1d"; m.fillRect(0, 0, mw, mh);
      m.strokeStyle = "rgba(255,255,255,.14)"; m.lineWidth = 1;
      for (var g = 0; g < mw; g += 32) { m.beginPath(); m.moveTo(g, 0); m.lineTo(g, mh); m.stroke(); }
      for (var g2 = 0; g2 < mh; g2 += 32) { m.beginPath(); m.moveTo(0, g2); m.lineTo(mw, g2); m.stroke(); }
      var roadW = mw * 0.52, roadX = (mw - roadW) / 2;
      m.fillStyle = "#374151"; m.fillRect(roadX, 0, roadW, mh);
      m.strokeStyle = "rgba(255,255,255,.75)"; m.setLineDash([8, 8]);
      for (var ln = 1; ln < laneCount(); ln++) {
        var lx = roadX + roadW * ln / laneCount();
        m.beginPath(); m.moveTo(lx, 0); m.lineTo(lx, mh); m.stroke();
      }
      m.setLineDash([]);
      function mapX(x) { return mw / 2 + (x / (half + 2)) * (roadW / 2); }
      function mapY(dz) { return mh * 0.78 - (dz / 260) * mh * 0.74; }
      var gateDz = S.checkpointZ - S.z;
      if (gateDz > 0 && gateDz < 260) {
        m.fillStyle = "#ffd166"; m.fillRect(roadX, mapY(gateDz) - 3, roadW, 6);
        m.font = "700 12px system-ui"; m.textAlign = "center";
        m.fillText("◆ checkpoint " + Math.round(gateDz) + "m", mw / 2, mapY(gateDz) - 9);
      }
      S.traffic.forEach(function (t) {
        if (t.dz < -40 || t.dz > 260) return;
        m.beginPath(); m.arc(mapX(t.x), mapY(t.dz), 4.5, 0, Math.PI * 2);
        m.fillStyle = "#e2e8f0"; m.fill();
      });
      S.police.forEach(function (p) {
        m.beginPath(); m.arc(mapX(p.x), mapY(p.dz), 6, 0, Math.PI * 2);
        m.fillStyle = "#ff2d55"; m.fill();
        m.strokeStyle = "#fff"; m.stroke();
      });
      m.beginPath();
      m.moveTo(mapX(S.x), mapY(0) - 11); m.lineTo(mapX(S.x) - 8, mapY(0) + 8); m.lineTo(mapX(S.x) + 8, mapY(0) + 8);
      m.closePath(); m.fillStyle = "#ffd166"; m.fill(); m.strokeStyle = "#111827"; m.stroke();
      m.fillStyle = "#fff"; m.font = "700 12px system-ui"; m.textAlign = "left";
      m.fillText("N ↑  " + ROUTE_LABELS[save.settings.route].replace(/^[^A-Za-z]+/, ""), 10, 18);
    }

    /* ---------- HUD ---------- */
    var hudTimer = 0;
    function updateHud(dt) {
      hudTimer -= dt;
      var kmh = Math.round(S.speed * 3.6);
      el.speed.textContent = kmh;
      el.gear.textContent = kmh < 2 ? "N" : String(clamp(1 + Math.floor(kmh / 42), 1, 6));
      el.nitroBar.style.width = Math.round(S.nitro * 100) + "%";
      el.gps.textContent = "◆ GPS " + Math.max(0, Math.round(S.checkpointZ - S.z)) + " m · +" + money(150);
      if (hudTimer > 0) return;
      hudTimer = 0.12;
      var stars = save.settings.police && S.pursuit
        ? '<div class="nth-stars" aria-label="Wanted level">' + "★".repeat(S.stars) + "☆".repeat(5 - S.stars) + '</div>' +
          '<div class="nth-bust" title="Bust meter"><i style="width:' + Math.round(clamp(S.bust, 0, 100)) + '%"></i></div>'
        : "";
      el.hud.innerHTML =
        '<b>' + esc(veh().name) + '</b> · <span class="nth-cash">' + money(save.cash) + '</span><br>' +
        'Score <b>' + Math.floor(S.score).toLocaleString() + '</b>' +
        (S.combo > 0 ? ' · <span class="nth-combo">Combo ×' + Math.min(5, 1 + S.combo * 0.5).toFixed(1) +
          ' (' + S.combo + ')</span>' : "") +
        '<br>' + S.runNear + ' near misses · ' + (S.z / 1000).toFixed(2) + ' km' + stars;
    }

    /* ---------- engine sound (synthesized WebAudio, original) ----------
       RPM/gear/throttle/brake engine + wind + skid + crash/whoosh/chime.
       Created/resumed only after a user gesture; mute persisted in save. */
    var audio = null, lastGear = 0;
    function ensureAudio() {
      if (!save.settings.sound) return;
      if (audio) { if (audio.ctx.resume) audio.ctx.resume(); return; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        var actx = new AC();
        var master = actx.createGain(); master.gain.value = 0.85;
        var comp = actx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.ratio.value = 8;
        master.connect(comp); comp.connect(actx.destination);
        var filter = actx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 520; filter.Q.value = 2.2;
        var gain = actx.createGain(); gain.gain.value = 0;
        filter.connect(gain); gain.connect(master);
        function osc(type, freq, g) {
          var o = actx.createOscillator(); o.type = type; o.frequency.value = freq;
          var og = actx.createGain(); og.gain.value = g;
          o.connect(og); og.connect(filter); o.start(); return o;
        }
        var osc1 = osc("sawtooth", 55, 0.55), osc2 = osc("square", 28, 0.4), osc3 = osc("triangle", 110, 0.22);
        /* shared noise buffer: wind (lowpass) + skid (bandpass) */
        var len = actx.sampleRate, buf = actx.createBuffer(1, len, actx.sampleRate), data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        function noiseLoop(type, freq, q) {
          var src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
          var f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
          var g = actx.createGain(); g.gain.value = 0;
          src.connect(f); f.connect(g); g.connect(master); src.start();
          return { src: src, filter: f, gain: g };
        }
        var wind = noiseLoop("lowpass", 420, 0.5), skid = noiseLoop("bandpass", 1650, 5);
        audio = { ctx: actx, master: master, osc: osc1, osc2: osc2, osc3: osc3,
          filter: filter, gain: gain, wind: wind, skid: skid, buf: buf, rpm: 900 };
      } catch (e) { audio = null; }
    }
    function engineRpm() {
      var kmh = S.speed * 3.6, bike = veh().type === "bike";
      var gear = kmh < 2 ? 0 : clamp(1 + Math.floor(kmh / 42), 1, 6);
      var idle = bike ? 1400 : 900, redline = bike ? 13500 : 7600;
      var frac = gear ? ((kmh % 42) / 42) : 0;
      var rpm = gear ? idle + (redline - idle) * (0.22 + frac * 0.72) : idle;
      if (input("gas") && S.mode === "playing") rpm += (redline - rpm) * 0.10;
      if (input("brake")) rpm *= 0.82;                 /* engine braking */
      if (S.nitroOn) rpm = Math.min(redline, rpm * 1.12);
      if (S.wheelie > 0.5) rpm = Math.min(redline, rpm * 1.06);
      return { rpm: rpm, gear: gear, redline: redline };
    }
    function updateEngineSound() {
      if (!audio) return;
      var t = audio.ctx.currentTime, on = save.settings.sound && S.mode === "playing";
      var e = engineRpm();
      audio.rpm += (e.rpm - audio.rpm) * 0.18;
      var f = 34 + (audio.rpm / e.redline) * 235;
      try {
        audio.osc.frequency.setTargetAtTime(f, t, 0.045);
        audio.osc2.frequency.setTargetAtTime(f / 2, t, 0.045);
        audio.osc3.frequency.setTargetAtTime(f * 2.02, t, 0.045);
        audio.filter.frequency.setTargetAtTime(320 + (audio.rpm / e.redline) * 2400 + (input("gas") ? 500 : 0), t, 0.07);
        audio.gain.gain.setTargetAtTime(on ? 0.05 + (audio.rpm / e.redline) * 0.075 + (input("gas") ? 0.02 : 0) : 0, t, 0.08);
        var windAmt = on ? Math.pow(clamp(S.speed / 72, 0, 1), 2) * 0.16 : 0;
        audio.wind.gain.gain.setTargetAtTime(windAmt, t, 0.12);
        audio.wind.filter.frequency.setTargetAtTime(320 + S.speed * 16, t, 0.12);
        var skidding = on && S.speed > 7 && (input("brake") && S.speed > 16 ||
          Math.abs(S.lean) > 0.72 && S.speed > 24 || S.sandSlip > 0.35);
        audio.skid.gain.gain.setTargetAtTime(skidding ? 0.055 : 0, t, 0.05);
        if (on && e.gear !== lastGear && lastGear !== 0 && e.gear !== 0) blip(190, 0.05, "square", 0.035);
        lastGear = e.gear;
      } catch (err) {}
    }
    function tone(freq, dur, type, vol, slideTo, delay) {
      if (!save.settings.sound) return;
      ensureAudio(); if (!audio) return;
      try {
        var t = audio.ctx.currentTime + (delay || 0);
        var o = audio.ctx.createOscillator(), g = audio.ctx.createGain();
        o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
        g.gain.setValueAtTime(vol || 0.06, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(audio.master); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function blip(freq, dur, type, vol) { tone(freq, dur, type, vol); }
    function noiseHit(dur, vol, type, freq, slideTo) {
      if (!save.settings.sound) return;
      ensureAudio(); if (!audio) return;
      try {
        var t = audio.ctx.currentTime, src = audio.ctx.createBufferSource();
        src.buffer = audio.buf;
        var f = audio.ctx.createBiquadFilter(); f.type = type || "lowpass"; f.frequency.setValueAtTime(freq || 900, t);
        if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
        var g = audio.ctx.createGain();
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(audio.master);
        src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
      } catch (e) {}
    }
    function whoosh(combo) {
      noiseHit(0.34, 0.14, "bandpass", 700 + combo * 90, 2600 + combo * 160);
      tone(620 + combo * 45, 0.11, "triangle", 0.045);
    }
    function chime(kind) {
      if (kind === "quest") { tone(880, 0.16, "sine", 0.07); tone(1175, 0.22, "sine", 0.07, null, 0.09); tone(1568, 0.3, "sine", 0.06, null, 0.18); }
      else { tone(988, 0.13, "sine", 0.06); tone(1319, 0.2, "sine", 0.055, null, 0.07); }
    }
    function crashSound() {
      noiseHit(0.55, 0.34, "lowpass", 1400, 90);
      tone(120, 0.5, "sawtooth", 0.16, 34);
      tone(720, 0.28, "square", 0.05, 90, 0.03);
    }
    function noiseBurst() { crashSound(); }


    /* ---------- WebGL post layer (original shader, canvas fallback) ----------
       Transparent overlay: volumetric fog noise, bloom-style glow, ACES
       grade tint and vignette. If WebGL is unavailable the 2D post in
       drawPostFx still runs, so the widget never breaks. */
    var glPost = null;
    function initGlPost() {
      var c = el.gl; if (!c) return null;
      var gl = null;
      try { gl = c.getContext("webgl", { alpha: true, antialias: false, depth: false }) ||
                 c.getContext("experimental-webgl", { alpha: true }); } catch (e) {}
      if (!gl) return null;
      function shader(type, src) {
        var sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
        return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
      }
      var vs = shader(gl.VERTEX_SHADER,
        "attribute vec2 p;varying vec2 v;void main(){v=p*0.5+0.5;gl_Position=vec4(p,0.,1.);}");
      var fs = shader(gl.FRAGMENT_SHADER, [
        "precision mediump float;varying vec2 v;",
        "uniform float t,speed,wet,desert,sunset,bloomAmt,fogAmt;",
        "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
        "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
        "return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}",
        "vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}",
        "void main(){",
        " float horizon=0.60;",
        " float fogBand=exp(-abs(v.y-horizon)*7.0);",
        " float n=noise(vec2(v.x*5.0-t*0.07,v.y*9.0))*0.6+noise(vec2(v.x*13.0+t*0.11,v.y*22.0))*0.4;",
        " vec3 fogCol=mix(vec3(0.82,0.88,0.92),vec3(0.98,0.80,0.58),desert);",
        " fogCol=mix(fogCol,vec3(0.98,0.62,0.42),sunset*0.55);",
        " float fogA=fogAmt*fogBand*(0.10+0.20*n)*(0.45+wet*0.55+desert*0.5);",
        " vec2 sunP=vec2(0.78,0.62);",
        " float glow=pow(max(0.,1.-distance(v,sunP)*1.9),3.0)*bloomAmt;",
        " vec3 glowCol=mix(vec3(1.,0.94,0.78),vec3(1.,0.72,0.42),max(desert,sunset));",
        " float vig=smoothstep(0.42,0.92,distance(v,vec2(0.5,0.46)));",
        " float streak=noise(vec2(v.x*90.0,v.y*4.0-t*(1.0+speed*0.05)))*speed*0.035;",
        " vec3 col=aces(fogCol*1.15)*fogA+glowCol*glow*0.30;",
        " float a=clamp(fogA+glow*0.30+vig*0.30+streak,0.,0.62);",
        " col+=vec3(0.02,0.03,0.06)*vig;",
        " gl_FragColor=vec4(col,a);}"
      ].join("\n"));
      if (!vs || !fs) return null;
      var prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      var uni = {};
      ["t","speed","wet","desert","sunset","bloomAmt","fogAmt"].forEach(function (n) {
        uni[n] = gl.getUniformLocation(prog, n);
      });
      return { gl: gl, uni: uni, canvas: c };
    }
    function drawGlPost() {
      if (!glPost) glPost = initGlPost();
      var c = el.gl; if (!c) return;
      var on = save.settings.fx.post && qualityTier() > 0;
      c.style.display = on && glPost ? "" : "none";
      if (!on || !glPost) return;
      var gl = glPost.gl, u = glPost.uni;
      var scale = [0.5, 0.65, 0.85][qualityTier()];
      var gw = Math.max(2, Math.round(W * scale)), gh = Math.max(2, Math.round(H * scale));
      if (c.width !== gw || c.height !== gh) { c.width = gw; c.height = gh; gl.viewport(0, 0, gw, gh); }
      gl.uniform1f(u.t, S.time);
      gl.uniform1f(u.speed, save.settings.reducedMotion ? 0 : clamp(S.speed / 70, 0, 1));
      gl.uniform1f(u.wet, routeWetness(save.settings.route, S.z, save.settings.sunset));
      gl.uniform1f(u.desert, S.desertBlend);
      gl.uniform1f(u.sunset, save.settings.sunset ? 1 : 0);
      gl.uniform1f(u.bloomAmt, save.settings.fx.bloom ? 1 : 0);
      gl.uniform1f(u.fogAmt, save.settings.fx.fog ? 1 : 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /* ---------- input ---------- */
    var KEYMAP = {
      w: "gas", arrowup: "gas", s: "brake", arrowdown: "brake",
      a: "left", arrowleft: "left", d: "right", arrowright: "right",
      " ": "nitro", shift: "tuck", c: "lookback", f: "wheelie"
    };
    var GAME_KEYS = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright",
                     " ", "shift", "c", "f", "v", "o", "h", "e", "p", "t", "m", "g", "l", "enter"];
    function onKey(down) {
      return function (e) {
        if (destroyed || activeInstance !== api || !root.isConnected) return;
        var tag = e.target && e.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) return;
        var key = String(e.key || "").toLowerCase();
        var inGame = root.contains(e.target) || root.contains(document.activeElement) || S.mode === "playing";
        if (!inGame) return;
        if (GAME_KEYS.indexOf(key) >= 0 && S.mode !== "menu") e.preventDefault();
        if (e.ctrlKey && key === "w") {
          /* Wheelie. Note: some browsers reserve Ctrl+W for closing the tab
             and never deliver it — F and the touch button always work. */
          e.preventDefault();
          keys.wheelie = down;
          return;
        }
        if (e.metaKey || e.altKey || e.ctrlKey) return;
        if (KEYMAP[key]) { keys[KEYMAP[key]] = down; if (S.mode === "playing") e.preventDefault(); return; }
        if (!down || e.repeat) return;
        if (key === "v") cycleCamera();
        else if (key === "o") togglePolice(true);
        else if (key === "h") { S.overlay === "garage" ? closeOverlay() : openOverlay("garage"); }
        else if (key === "e") { S.overlay === "phone" ? closeOverlay() : openOverlay("phone"); }
        else if (key === "t") { save.settings.sunset = !save.settings.sunset; persist(); syncButtons(); toast(save.settings.sunset ? "🌇 Sunset" : "☀ Daytime"); }
        else if (key === "m") toggleSound();
        else if (key === "l") toggleSlowMo();
        else if (key === "g") { S.overlay === "graphics" ? closeOverlay() : openOverlay("graphics"); }
        else if (key === "p") { S.mode === "playing" ? pauseGame() : (S.mode === "paused" && closeOverlay()); }
        else if (key === "enter" && (S.mode === "crashed" || S.mode === "busted")) recover();
        else if (key === "enter" && S.mode === "menu") startGame();
      };
    }
    var keyDown = onKey(true), keyUp = onKey(false);
    document.addEventListener("keydown", keyDown);
    document.addEventListener("keyup", keyUp);
    root.addEventListener("pointerdown", function () {
      activeInstance = api; ensureAudio();
      if (document.activeElement !== root) root.focus({ preventScroll: true });
    });
    root.addEventListener("focus", function () { activeInstance = api; });

    function toggleSound() {
      save.settings.sound = !save.settings.sound;
      persist(); syncButtons();
      if (save.settings.sound) { ensureAudio(); blip(660, 0.12, "sine", 0.07); toast("🔊 Engine sound on"); }
      else { updateEngineSound(); toast("🔇 Muted"); }
    }

    /* touch / mouse hold buttons */
    root.querySelectorAll("[data-hold]").forEach(function (btn) {
      var name = btn.getAttribute("data-hold");
      function press(e) {
        e.preventDefault(); activeInstance = api;
        keys[name] = true; btn.classList.add("nth-held");
        try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (S.mode === "menu") return;
        ensureAudio();
      }
      function release(e) {
        if (e) e.preventDefault();
        keys[name] = false; btn.classList.remove("nth-held");
      }
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("lostpointercapture", function () { release(null); });
      btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    });

    /* click actions (delegated, works for overlay buttons too) */
    root.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-act]") : null;
      if (!btn || btn.disabled) return;
      activeInstance = api;
      var act = btn.getAttribute("data-act"), id = btn.getAttribute("data-id");
      if (act === "start") startGame();
      else if (act === "resume" || act === "close-overlay") closeOverlay();
      else if (act === "restart") restartGame();
      else if (act === "pause") { S.mode === "playing" ? pauseGame() : (S.mode === "paused" && closeOverlay()); }
      else if (act === "menu") { S.mode = "menu"; resetRun(); showOverlay("menu"); }
      else if (act === "garage") openOverlay("garage");
      else if (act === "phone") openOverlay("phone");
      else if (act === "help") openOverlay("help");
      else if (act === "police") { togglePolice(true); if (S.overlay === "menu") showOverlay("menu"); }
      else if (act === "camera") { cycleCamera(); if (S.overlay === "phone") showOverlay("phone"); }
      else if (act === "sunset") { save.settings.sunset = !save.settings.sunset; persist(); syncButtons(); toast(save.settings.sunset ? "🌇 Sunset" : "☀ Daytime"); }
      else if (act === "sound") toggleSound();
      else if (act === "slowmo") toggleSlowMo();
      else if (act === "penguin-toggle") togglePenguin();
      else if (act === "route") cycleRoute();
      else if (act === "route-set") setRoute(id);
      else if (act === "graphics") openOverlay("graphics");
      else if (act === "quality-set") setQuality(id);
      else if (act === "fx-toggle") toggleFx(id);
      else if (act === "pick-bike" || act === "pick-car") {
        var type = act === "pick-bike" ? "bike" : "car";
        var owned = VEHICLES.filter(function (x) { return x.type === type && save.owned.indexOf(x.id) >= 0; });
        if (owned.length) { save.selected = owned[owned.length - 1].id; persist(); syncButtons(); }
        showOverlay("menu");
      }
      else if (act === "buy-vehicle") {
        var r1 = buyVehicle(id); toast(r1.ok ? "✓ " + r1.msg : r1.msg); syncButtons(); showOverlay("garage");
      }
      else if (act === "buy-upgrade") {
        var r2 = buyUpgrade(id); toast(r2.ok ? "✓ " + r2.msg : r2.msg); showOverlay("garage");
      }
      else if (act === "color") {
        save.colors[save.selected] = id; persist(); showOverlay("garage");
        toast("Paint updated", veh().name);
      }
      else if (act === "phone-tab") { S.phoneTab = id; showOverlay("phone"); }
      else if (act === "claim") { if (claimQuest(id)) showOverlay("phone"); }
      else if (act === "recover") recover();
      else if (act === "fullscreen") {
        try {
          if (document.fullscreenElement) document.exitFullscreen();
          else if (root.requestFullscreen) root.requestFullscreen();
          else toast("Fullscreen not available here", "The game already fills its window");
        } catch (err) { toast("Fullscreen not available here"); }
        setTimeout(resize, 350);
      }
      if (act !== "start" && act !== "resume" && act !== "close-overlay" && act !== "recover" && act !== "restart") {
        /* keep keyboard focus on the game after button clicks */
        if (!S.overlay) root.focus({ preventScroll: true });
      }
    });

    /* ---------- sizing, loop, cleanup ---------- */
    function resize() {
      var w = root.clientWidth || 960, h = root.clientHeight || 600;
      W = Math.max(320, w); H = Math.max(320, h);
      var dpr = Math.min([1, 1.25, 1.6][qualityTier()], window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    var resizeObs = null;
    if (window.ResizeObserver) { resizeObs = new ResizeObserver(resize); resizeObs.observe(root); }
    window.addEventListener("resize", resize);
    function onVis() {
      if (document.hidden && S.mode === "playing") pauseGame();
      updateEngineSound();
    }
    document.addEventListener("visibilitychange", onVis);

    function cleanup() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", keyDown);
      document.removeEventListener("keyup", keyUp);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", resize);
      if (resizeObs) resizeObs.disconnect();
      if (audio) { try { audio.ctx.close(); } catch (e) {} audio = null; }
      persist();
      if (activeInstance === api) activeInstance = null;
      if (body.__nthCleanup === cleanup) body.__nthCleanup = null;
    }
    body.__nthCleanup = cleanup;

    var raf = window.requestAnimationFrame
      ? window.requestAnimationFrame.bind(window)
      : function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); };
    function loop(ts) {
      if (destroyed) return;
      if (root.isConnected) wasConnected = true;
      else if (wasConnected) { cleanup(); return; } /* window closed */
      var rawDt = lastTs ? (ts - lastTs) / 1000 : 0.016;
      var dt = Math.min(0.05, rawDt);
      lastTs = ts;
      S.frameDt = dt;
      if (rawDt > 0 && rawDt < 0.5) S.fps += ((1 / rawDt) - S.fps) * 0.05;
      if (save.settings.quality === "auto") {
        S.tierTimer += dt;
        if (S.tierTimer > 2) {
          S.tierTimer = 0;
          if (S.fps < 42 && S.qualityTier > 0) { S.qualityTier--; resize(); }
          else if (S.fps > 57 && S.qualityTier < 2) { S.qualityTier++; resize(); }
        }
      }
      if (!document.hidden) {
        var simDt = S.slowMo && S.mode === "playing" ? dt * 0.32 : dt;
        S.frameDt = simDt;
        step(simDt);
        render();
        drawGlPost();
        updateHud(dt);
        updateEngineSound();
      }
      rafId = raf(loop);
    }

    /* public handle (also lets a test harness drive real logic) */
    var api = {
      state: S, save: save, root: root,
      start: startGame, pause: pauseGame, restart: restartGame, recover: recover,
      togglePolice: function () { togglePolice(true); },
      cycleCamera: cycleCamera, buyVehicle: buyVehicle, buyUpgrade: buyUpgrade,
      claimQuest: claimQuest, step: step, openGarage: function () { openOverlay("garage"); },
      setRoute: setRoute, cycleRoute: cycleRoute, setQuality: setQuality,
      toggleFx: toggleFx, qualityTier: qualityTier, toggleSlowMo: toggleSlowMo,
      toggleSound: toggleSound, togglePenguin: togglePenguin, engineRpm: engineRpm, hasGlPost: function () { return !!glPost; },
      openGraphics: function () { openOverlay("graphics"); },
      openPhone: function () { openOverlay("phone"); },
      destroy: cleanup
    };
    root.__nth = api;
    activeInstance = api;

    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
          !localStorage.getItem(SAVE_KEY)) save.settings.reducedMotion = true;
    } catch (e) {}
    resetRun();
    syncButtons();
    showOverlay("menu");
    resize();
    updateHud(1);
    render();
    rafId = raf(loop);
    return api;
  }

  /* ---------------- wrap NexusMiniApps.build ---------------- */
  function install() {
    var mini = window.NexusMiniApps;
    if (!mini || typeof mini.build !== "function") return false;
    if (mini.__nthWrapped) return true;
    var original = mini.build;
    mini.build = function (body, app) {
      if (app && app.id === "throttle") {
        try { return buildThrottle(body, app); }
        catch (err) {
          try {
            body.innerHTML = '<div style="padding:22px;font-family:system-ui"><strong>Nexus Throttle hit a problem opening.</strong>' +
              '<p>' + esc(err && err.message || String(err)) + '</p>' +
              '<button type="button" style="min-height:44px;padding:8px 18px;border-radius:10px;cursor:pointer">Retry</button></div>';
            body.querySelector("button").addEventListener("click", function () { mini.build(body, app); });
          } catch (e) { return original(body, app); }
          return;
        }
      }
      return original(body, app);
    };
    mini.__nthWrapped = true;
    window.NexusThrottle = { ids: ["throttle"], nearMissReward: nearMissReward, vehicles: VEHICLES,
      cameras: CAMERAS, routes: ROUTES, qualities: QUALITIES, materials: MATERIALS,
      duneHeight: duneHeight, sandDepthAt: sandDepthAt,
      routeDesertness: routeDesertness, routeWetness: routeWetness,
      defaultCameraFor: defaultCameraFor,
      acesTone: acesTone, acesColor: acesColor };
    return true;
  }
  if (!install()) {
    var tries = 0;
    var timer = setInterval(function () {
      if (install() || ++tries > 100) clearInterval(timer);
    }, 100);
    document.addEventListener("DOMContentLoaded", install);
  }
})();

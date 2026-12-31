/* Nexus Earth — a real 3D globe you can drag, spin and zoom, with
   satellite/street/hybrid/night-lights layers, live day/night terminator
   with NASA city lights on the dark side, place search, your location,
   markers, and zoom down to street level on a 2D tile map.
   Original Nexus branding; imagery © Esri / OpenStreetMap / NASA GIBS.
   No CDN library: WebGL sphere + tile mosaics built in the browser. */
(function () {
  "use strict";

  /* ---------- pure maths (also used by tests) ---------- */
  var D2R = Math.PI / 180;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function normLon(lon) { return ((lon + 540) % 360) - 180; }
  function latLonToVec(lat, lon) {
    var p = lat * D2R, l = lon * D2R;
    return { x: Math.cos(p) * Math.sin(l), y: Math.sin(p), z: Math.cos(p) * Math.cos(l) };
  }
  /* Rotate a world vector so (centerLat, centerLon) faces the camera (+z). */
  function rotateToView(v, centerLat, centerLon) {
    var a = -centerLon * D2R, b = centerLat * D2R;
    var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    var x1 = v.x * ca + v.z * sa, z1 = -v.x * sa + v.z * ca, y1 = v.y;
    return { x: x1, y: y1 * cb - z1 * sb, z: y1 * sb + z1 * cb };
  }
  function viewToLatLon(x, y, centerLat, centerLon) {
    /* x,y in globe-radius units; null when the point misses the globe. */
    var r2 = x * x + y * y;
    if (r2 > 1) return null;
    var z = Math.sqrt(1 - r2);
    var b = centerLat * D2R, a = -centerLon * D2R;
    var cb = Math.cos(b), sb = Math.sin(b), ca = Math.cos(a), sa = Math.sin(a);
    var y1 = y * cb + z * sb, z1 = -y * sb + z * cb, x1 = x;
    var wx = x1 * ca - z1 * sa, wz = x1 * sa + z1 * ca;
    return {
      lat: Math.asin(clamp(y1, -1, 1)) / D2R,
      lon: normLon(Math.atan2(wx, wz) / D2R)
    };
  }
  /* Direction to the Sun in Earth-fixed lat/lon terms for a Date.
     Low-precision solar position (good to ~0.5°) — plenty for a terminator. */
  function sunLatLon(date) {
    var d = (date.getTime() / 86400000) - 10957.5; // days since J2000.0-ish
    var g = (357.529 + 0.98560028 * d) * D2R;      // mean anomaly
    var q = (280.459 + 0.98564736 * d) % 360;      // mean longitude
    var L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R;
    var e = 23.439 * D2R;                          // obliquity
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / D2R;
    var dec = Math.asin(Math.sin(e) * Math.sin(L)) / D2R;
    var gmst = (18.697374558 + 24.06570982441908 * d) % 24;
    var lon = normLon(ra - gmst * 15);
    return { lat: dec, lon: lon };
  }
  function dayFactor(lat, lon, date) {
    var s = sunLatLon(date), a = latLonToVec(lat, lon), b = latLonToVec(s.lat, s.lon);
    var dot = a.x * b.x + a.y * b.y + a.z * b.z;
    var t = clamp((dot + 0.12) / 0.37, 0, 1);
    return t * t * (3 - 2 * t);
  }
  function mercatorV(lat) {
    var s = Math.sin(clamp(lat, -85.05, 85.05) * D2R);
    return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  }
  function fmtCoord(lat, lon) {
    return Math.abs(lat).toFixed(3) + "° " + (lat >= 0 ? "N" : "S") + ", " +
           Math.abs(lon).toFixed(3) + "° " + (lon >= 0 ? "E" : "W");
  }
  var MATH = { clamp: clamp, normLon: normLon, latLonToVec: latLonToVec,
    rotateToView: rotateToView, viewToLatLon: viewToLatLon, sunLatLon: sunLatLon,
    dayFactor: dayFactor, mercatorV: mercatorV, fmtCoord: fmtCoord };
  if (typeof module !== "undefined" && module.exports) module.exports = MATH;
  if (typeof window !== "undefined") window.NexusEarthMath = MATH;
  if (typeof document === "undefined") return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var LAYERS = {
    satellite: { label: "Satellite", attr: "Imagery © Esri, Maxar, Earthstar Geographics",
      tile: function (z, x, y) { return "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x; } },
    street: { label: "Street", attr: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      tile: function (z, x, y) { return "https://tile.openstreetmap.org/" + z + "/" + x + "/" + y + ".png"; } },
    hybrid: { label: "Hybrid", attr: "Imagery © Esri, Maxar, Earthstar Geographics · Labels © Esri",
      tile: function (z, x, y) { return "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x; },
      overlay: function (z, x, y) { return "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/" + z + "/" + y + "/" + x; } },
    night: { label: "Night lights", attr: "City lights © NASA GIBS (VIIRS)",
      tile: function (z, x, y) { return "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_CityLights_2012/default/GoogleMapsCompatible_Level8/" + Math.min(z, 8) + "/" + y + "/" + x + ".jpg"; } }
  };
  var PRESETS = [
    ["New York", 40.7128, -74.006], ["London", 51.5074, -0.1278],
    ["Paris", 48.8566, 2.3522], ["Tokyo", 35.6762, 139.6503],
    ["Sydney", -33.8688, 151.2093], ["Cairo", 30.0444, 31.2357],
    ["Grand Canyon", 36.1069, -112.1129], ["Mount Everest", 27.9881, 86.925],
    ["Great Barrier Reef", -18.2871, 147.7], ["Iceland", 64.9631, -19.0208]
  ];
  var EARTH_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6"/>' +
    '<ellipse cx="12" cy="12" rx="4" ry="8.6"/><path d="M3.6 9.2h16.8M3.6 14.8h16.8"/>' +
    '<path d="M2.6 19.4c3.4 2.1 15.4 2.1 18.8-2.2" stroke="#5eead4"/></svg>';

  /* ---------- tile mosaic texture for the globe (z=3, 2048px) ---------- */
  var mosaicCache = {};
  function loadMosaic(layerId, onProgress) {
    if (mosaicCache[layerId]) return mosaicCache[layerId];
    var layer = LAYERS[layerId === "hybrid" ? "satellite" : layerId];
    var z = 3, n = Math.pow(2, z), size = n * 256;
    var canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = layerId === "night" ? "#02030a" : "#0b2a5e";
    ctx.fillRect(0, 0, size, size);
    var done = 0, failed = 0, total = n * n;
    var promise = new Promise(function (resolve) {
      for (var ty = 0; ty < n; ty++) for (var tx = 0; tx < n; tx++) {
        (function (tx, ty) {
          var img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = function () {
            try { ctx.drawImage(img, tx * 256, ty * 256); } catch (e) { failed++; }
            if (++done + failed >= total) resolve({ canvas: canvas, ok: failed < total / 2, failed: failed });
            else if (onProgress) onProgress(done, total);
          };
          img.onerror = function () {
            failed++;
            if (done + failed >= total) resolve({ canvas: canvas, ok: failed < total / 2, failed: failed });
            else if (onProgress) onProgress(done, total);
          };
          img.src = layer.tile(z, tx, ty);
        })(tx, ty);
      }
    });
    mosaicCache[layerId] = promise;
    return promise;
  }
  function loadOverlayMosaic() {
    if (mosaicCache.__labels) return mosaicCache.__labels;
    var z = 3, n = 8, size = n * 256;
    var canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext("2d");
    var done = 0, total = n * n;
    var promise = new Promise(function (resolve) {
      for (var ty = 0; ty < n; ty++) for (var tx = 0; tx < n; tx++) {
        (function (tx, ty) {
          var img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = function () {
            try { ctx.drawImage(img, tx * 256, ty * 256); } catch (e) {}
            if (++done >= total) resolve(canvas);
          };
          img.onerror = function () { if (++done >= total) resolve(canvas); };
          img.src = LAYERS.hybrid.overlay(z, tx, ty);
        })(tx, ty);
      }
    });
    mosaicCache.__labels = promise;
    return promise;
  }

  /* ================= Nexus Earth app ================= */
  function buildEarth(body, rec) {
    body.style.overflow = "hidden";
    body.innerHTML =
      '<div class="nx-earth">' +
      '<div class="nx-earth-top">' +
      '<span class="nx-earth-brand"><span class="nx-earth-logo">' + EARTH_LOGO + '</span>Nexus <strong>Earth</strong></span>' +
      '<form class="nx-earth-search" id="nxEarthSearch"><input id="nxEarthQ" type="search" ' +
      'placeholder="Search a place — city, landmark, address…" aria-label="Search a place" autocomplete="off">' +
      '<button type="submit">Fly there</button></form>' +
      '<div class="nx-earth-seg" role="group" aria-label="Earth layer">' +
      Object.keys(LAYERS).map(function (id) {
        return '<button type="button" data-earth-layer="' + id + '"' +
          (id === "satellite" ? ' class="active"' : "") + ">" + LAYERS[id].label + "</button>";
      }).join("") + "</div>" +
      '<div class="nx-earth-seg" role="group" aria-label="Globe or map">' +
      '<button type="button" data-earth-mode="globe" class="active">🌐 3D Globe</button>' +
      '<button type="button" data-earth-mode="map">🗺 Map</button></div>' +
      "</div>" +
      '<div class="nx-earth-stage" id="nxEarthStage" tabindex="0" ' +
      'aria-label="Nexus Earth. Drag to rotate the globe, scroll or pinch to zoom, click to drop a marker.">' +
      '<canvas class="nx-earth-gl" id="nxEarthGl"></canvas>' +
      '<div class="nx-earth-map" id="nxEarthMap" hidden><div class="nx-earth-tiles" id="nxEarthTiles"></div></div>' +
      '<div class="nx-earth-markers" id="nxEarthMarkers"></div>' +
      '<div class="nx-earth-presets" id="nxEarthPresets">' +
      PRESETS.map(function (p, i) {
        return '<button type="button" data-preset="' + i + '">' + esc(p[0]) + "</button>";
      }).join("") + "</div>" +
      '<div class="nx-earth-ctl">' +
      '<button type="button" id="nxEarthZoomIn" aria-label="Zoom in">+</button>' +
      '<button type="button" id="nxEarthZoomOut" aria-label="Zoom out">−</button>' +
      '<button type="button" id="nxEarthLocate" aria-label="My location" title="My location">◎</button>' +
      '<button type="button" id="nxEarthDayNight" aria-pressed="true" title="Day / night with city lights">🌗</button>' +
      '<button type="button" id="nxEarthSpin" aria-pressed="true" title="Auto-rotate">↻</button>' +
      '<button type="button" id="nxEarthGrid" aria-pressed="false" title="Latitude / longitude grid">#</button>' +
      "</div>" +
      '<div class="nx-earth-card" id="nxEarthCard" hidden></div>' +
      '<div class="nx-earth-hint" id="nxEarthHint">Drag to spin Earth · scroll to zoom · click to drop a marker</div>' +
      "</div>" +
      '<div class="nx-earth-bar"><span class="nx-earth-status" id="nxEarthStatus" role="status">Loading satellite Earth…</span>' +
      '<span id="nxEarthCoords"></span><span class="nx-earth-attr" id="nxEarthAttr"></span></div>' +
      "</div>";

    var stage = body.querySelector("#nxEarthStage"),
        glCanvas = body.querySelector("#nxEarthGl"),
        mapEl = body.querySelector("#nxEarthMap"),
        tilesEl = body.querySelector("#nxEarthTiles"),
        markersEl = body.querySelector("#nxEarthMarkers"),
        status = body.querySelector("#nxEarthStatus"),
        coordsEl = body.querySelector("#nxEarthCoords"),
        attrEl = body.querySelector("#nxEarthAttr"),
        card = body.querySelector("#nxEarthCard"),
        hint = body.querySelector("#nxEarthHint");

    var mode = "globe", layer = "satellite";
    var centerLat = 24, centerLon = -30;      // Atlantic view to start
    var globeZoom = 0.86;                     // globe radius in half-height units
    var mapZoom = 3;
    var dayNight = true, spin = true, grid = false;
    var me = null, markers = [], selected = null;
    var userTarget = false, followingMe = false, watchId = null, gpsRetryTimer = null, gpsRetryMs = 3000;
    var heading = 0, prevMe = null;
    var MARKERS = ["Navigation arrow", "Blue car", "Red car", "GPS dot"];
    var markerStyle = 0;
    try { markerStyle = Math.abs(parseInt(localStorage.getItem("nexus2-marker-style") || "0", 10)) % MARKERS.length; } catch (e) {}
    var destroyed = false, raf = 0, lastT = 0, idleSince = 0;
    var velLon = 0, velLat = 0, flyAnim = null;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) spin = false;

    function setStatus(t) { status.textContent = t; }
    function setAttr() {
      attrEl.innerHTML = LAYERS[layer].attr +
        (dayNight || layer === "night" ? " · City lights © NASA GIBS" : "");
    }
    setAttr();

    /* ---------- WebGL globe ---------- */
    var gl = null, prog = null, texBase = null, texNight = null, texLabels = null;
    var hasBase = false, hasNight = false, hasLabels = false, indexCount = 0;
    var VERT = [
      "attribute vec3 aPos;",
      "uniform mat3 uRot; uniform float uScale; uniform float uAspect;",
      "varying vec3 vWorld; varying vec3 vView;",
      "void main(){ vWorld = aPos; vView = uRot * aPos;",
      "  gl_Position = vec4(vView.x * uScale / uAspect, vView.y * uScale, vView.z * 0.5, 1.0); }"
    ].join("\n");
    var FRAG = [
      "precision highp float;",
      "uniform sampler2D uTex; uniform sampler2D uNight; uniform sampler2D uLabels;",
      "uniform vec3 uSun; uniform float uDayNight; uniform float uHasTex;",
      "uniform float uHasNight; uniform float uHasLabels; uniform float uNightLayer;",
      "uniform float uGrid;",
      "varying vec3 vWorld; varying vec3 vView;",
      "void main(){",
      "  vec3 world = normalize(vWorld);",
      "  float lat = asin(clamp(world.y, -1.0, 1.0));",
      "  float lon = atan(world.x, world.z);",
      "  float u = (lon + 3.14159265) / 6.2831853;",
      "  float s = sin(clamp(lat, -1.4844, 1.4844));",
      "  float v = 0.5 - log((1.0 + s) / (1.0 - s)) / 12.5663706;",
      "  vec2 uv = vec2(u, clamp(v, 0.002, 0.998));",
      "  vec3 base = texture2D(uTex, uv).rgb;",
      "  if (uHasTex < 0.5) {",
      "    float n = sin(lat * 9.0 + sin(lon * 5.0) * 2.0) * sin(lon * 7.0 + sin(lat * 6.0) * 2.0);",
      "    base = mix(vec3(0.03,0.16,0.42), vec3(0.10,0.42,0.28), smoothstep(0.15, 0.45, n));",
      "  }",
      "  vec3 color = base;",
      "  float sunDot = dot(world, normalize(uSun));",
      "  float dayF = smoothstep(-0.12, 0.25, sunDot);",
      "  if (uNightLayer > 0.5) {",
      "    color = base * 1.9 + vec3(0.01, 0.02, 0.06);",
      "  } else if (uDayNight > 0.5) {",
      "    vec3 lights = uHasNight > 0.5 ? texture2D(uNight, uv).rgb : vec3(0.0);",
      "    vec3 nightSide = base * 0.07 + lights * vec3(1.35, 1.12, 0.78) * 1.9;",
      "    color = mix(nightSide, base, dayF);",
      "    float band = (1.0 - abs(sunDot)) * step(abs(sunDot), 0.22);",
      "    color += vec3(0.85, 0.38, 0.12) * band * 0.16;",
      "  }",
      "  if (uHasLabels > 0.5) {",
      "    vec4 lab = texture2D(uLabels, uv);",
      "    float la = lab.a * (uDayNight > 0.5 ? mix(0.25, 1.0, dayF) : 1.0);",
      "    color = mix(color, lab.rgb, la);",
      "  }",
      "  if (uGrid > 0.5) {",
      "    vec2 g = abs(fract(vec2(lon, lat) * 57.29578 / 15.0) - 0.5);",
      "    float line = smoothstep(0.485, 0.5, max(g.x, g.y));",
      "    color = mix(color, vec3(0.37, 0.92, 0.83), line * 0.35);",
      "  }",
      "  float rim = pow(1.0 - max(vView.z, 0.0), 3.0);",
      "  color += vec3(0.25, 0.55, 1.0) * rim * 0.55;",
      "  gl_FragColor = vec4(color, 1.0);",
      "}"
    ].join("\n");

    function compile(type, src) {
      var sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    function makeTexture(canvas) {
      var tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    }
    function initGl() {
      gl = glCanvas.getContext("webgl", { antialias: true, alpha: true }) ||
           glCanvas.getContext("experimental-webgl");
      if (!gl) return false;
      try {
        prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
      } catch (e) { gl = null; return false; }
      /* sphere geometry */
      var latSeg = 96, lonSeg = 144, verts = [], idx = [];
      for (var i = 0; i <= latSeg; i++) {
        var lat = 90 - (i / latSeg) * 180;
        for (var j = 0; j <= lonSeg; j++) {
          var lon = -180 + (j / lonSeg) * 360;
          var v = latLonToVec(lat, lon);
          verts.push(v.x, v.y, v.z);
        }
      }
      for (var a = 0; a < latSeg; a++) for (var b = 0; b < lonSeg; b++) {
        var p = a * (lonSeg + 1) + b, q = p + lonSeg + 1;
        idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
      indexCount = idx.length;
      var vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      var ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      gl.useProgram(prog);
      var loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      return true;
    }
    var glOk = initGl();
    if (!glOk) {
      setStatus("3D globe is not available in this browser — showing the map instead. Search, layers and street zoom still work.");
      mode = "map";
    }

    function rotMatrix() {
      /* column-major mat3 matching rotateToView(centerLat, centerLon) */
      var a = -centerLon * D2R, b = centerLat * D2R;
      var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      /* R = Rx(b) * Ry(a) */
      return new Float32Array([
        ca, sb * sa, -cb * sa,
        0, cb, sb,
        sa, -sb * ca, cb * ca
      ]);
    }
    function drawGlobe() {
      if (!gl || mode !== "globe") return;
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (glCanvas.width !== Math.round(w * dpr) || glCanvas.height !== Math.round(h * dpr)) {
        glCanvas.width = Math.round(w * dpr); glCanvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      var U = function (n) { return gl.getUniformLocation(prog, n); };
      gl.uniformMatrix3fv(U("uRot"), false, rotMatrix());
      gl.uniform1f(U("uScale"), globeZoom);
      gl.uniform1f(U("uAspect"), w / h);
      var sun = sunLatLon(new Date());
      var sv = latLonToVec(sun.lat, sun.lon);
      gl.uniform3f(U("uSun"), sv.x, sv.y, sv.z);
      gl.uniform1f(U("uDayNight"), dayNight ? 1 : 0);
      gl.uniform1f(U("uHasTex"), hasBase ? 1 : 0);
      gl.uniform1f(U("uHasNight"), hasNight ? 1 : 0);
      gl.uniform1f(U("uHasLabels"), hasLabels && layer === "hybrid" ? 1 : 0);
      gl.uniform1f(U("uNightLayer"), layer === "night" ? 1 : 0);
      gl.uniform1f(U("uGrid"), grid ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
      if (texBase) gl.bindTexture(gl.TEXTURE_2D, texBase);
      gl.uniform1i(U("uTex"), 0);
      gl.activeTexture(gl.TEXTURE1);
      if (texNight) gl.bindTexture(gl.TEXTURE_2D, texNight);
      gl.uniform1i(U("uNight"), 1);
      gl.activeTexture(gl.TEXTURE2);
      if (texLabels) gl.bindTexture(gl.TEXTURE_2D, texLabels);
      gl.uniform1i(U("uLabels"), 2);
      gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    }

    function loadTextures() {
      if (!gl) return;
      setStatus("Loading " + LAYERS[layer].label.toLowerCase() + " Earth…");
      loadMosaic(layer, function (done, total) {
        if (!destroyed) setStatus("Loading " + LAYERS[layer].label.toLowerCase() +
          " Earth… " + Math.round(done / total * 100) + "%");
      }).then(function (r) {
        if (destroyed) return;
        texBase = makeTexture(r.canvas);
        hasBase = r.ok;
        setStatus(r.ok
          ? "Nexus Earth — drag to spin, scroll to zoom, click anywhere to drop a marker."
          : "Earth imagery could not load (offline?) — showing a stylised globe. Map mode may still work.");
        drawGlobe(); renderMarkers();
      });
      loadMosaic("night").then(function (r) {
        if (destroyed) return;
        texNight = makeTexture(r.canvas);
        hasNight = r.ok;
        drawGlobe();
      });
      if (layer === "hybrid") {
        loadOverlayMosaic().then(function (canvas) {
          if (destroyed) return;
          texLabels = makeTexture(canvas);
          hasLabels = true;
          drawGlobe();
        });
      }
    }

    /* ---------- 2D tile map (street level) ---------- */
    function project(lat, lon, z) {
      var scale = 256 * Math.pow(2, z);
      return { x: (lon + 180) / 360 * scale, y: mercatorV(lat) * scale };
    }
    function unproject(x, y, z) {
      var scale = 256 * Math.pow(2, z);
      var lon = x / scale * 360 - 180;
      var n = Math.PI - 2 * Math.PI * y / scale;
      return { lat: 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), lon: normLon(lon) };
    }
    function mapToScreen(lat, lon) {
      var c = project(centerLat, centerLon, mapZoom), p = project(lat, lon, mapZoom);
      var world = 256 * Math.pow(2, mapZoom);
      var dx = p.x - c.x;
      if (dx > world / 2) dx -= world;
      if (dx < -world / 2) dx += world;
      return { x: dx + stage.clientWidth / 2, y: p.y - c.y + stage.clientHeight / 2 };
    }
    function renderMap() {
      if (mode !== "map" || !stage.clientWidth) return;
      var z = mapZoom, c = project(centerLat, centerLon, z);
      var x0 = c.x - stage.clientWidth / 2, y0 = c.y - stage.clientHeight / 2;
      var tx0 = Math.floor(x0 / 256), ty0 = Math.floor(y0 / 256);
      var tx1 = Math.floor((x0 + stage.clientWidth) / 256),
          ty1 = Math.floor((y0 + stage.clientHeight) / 256);
      var max = Math.pow(2, z), html = "";
      var nightCapped = layer === "night" && z > 8;
      for (var tx = tx0; tx <= tx1; tx++) for (var ty = ty0; ty <= ty1; ty++) {
        if (ty < 0 || ty >= max) continue;
        var wx = ((tx % max) + max) % max;
        var left = tx * 256 - x0, top = ty * 256 - y0;
        if (nightCapped) {
          /* VIIRS city lights stop at z8 — darkened satellite below that. */
          html += '<img alt="" draggable="false" style="left:' + left + "px;top:" + top +
            'px;filter:brightness(.32) saturate(.7)" src="' + LAYERS.satellite.tile(z, wx, ty) + '">';
        } else {
          html += '<img alt="" draggable="false" style="left:' + left + "px;top:" + top +
            'px" src="' + LAYERS[layer].tile(z, wx, ty) + '">';
          if (layer === "hybrid") {
            html += '<img alt="" draggable="false" style="left:' + left + "px;top:" + top +
              'px" src="' + LAYERS.hybrid.overlay(z, wx, ty) + '">';
          }
        }
      }
      tilesEl.innerHTML = html;
      if (nightCapped) {
        setStatus("Night lights imagery goes to zoom 8 — deeper zooms show darkened satellite so streets stay visible.");
      }
    }

    /* ---------- markers + info card ---------- */
    function allPins() {
      var pins = markers.slice();
      if (me) pins.push({ lat: me.lat, lon: me.lon, name: "You are here", me: true });
      return pins;
    }
    function renderMarkers() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      markersEl.innerHTML = "";
      allPins().forEach(function (pin) {
        var x, y, visible = true;
        if (mode === "globe") {
          var v = rotateToView(latLonToVec(pin.lat, pin.lon), centerLat, centerLon);
          if (v.z < 0.06) visible = false;
          /* match shader: x_ndc = v.x*zoom/aspect, y_ndc = v.y*zoom */
          x = w / 2 + v.x * globeZoom * h / 2;
          y = h / 2 - v.y * globeZoom * h / 2;
          if (x < -40 || x > w + 40 || y < -40 || y > h + 40) visible = false;
        } else {
          var p = mapToScreen(pin.lat, pin.lon);
          x = p.x; y = p.y;
          if (x < -40 || x > w + 40 || y < -40 || y > h + 40) visible = false;
        }
        if (!visible) return;
        var b = document.createElement("button");
        b.type = "button";
        b.className = "nx-earth-pin" + (pin.me ? " me" : "") +
          (selected === pin ? " sel" : "");
        b.style.left = x + "px";
        b.style.top = y + "px";
        b.setAttribute("aria-label", pin.name || fmtCoord(pin.lat, pin.lon));
        if (pin.me && markerStyle === 1) b.innerHTML = '<i class="car blue">🚙</i><span>You are here · tap to change car</span>';
        else if (pin.me && markerStyle === 2) b.innerHTML = '<i class="car red">🚗</i><span>You are here · tap to change car</span>';
        else if (pin.me && markerStyle === 0) b.innerHTML = '<i class="arrow" style="--pin-rot:' + heading + 'deg">➤</i><span>You are here · tap to change car</span>';
        else b.innerHTML = "<i></i><span>" + esc(pin.name || fmtCoord(pin.lat, pin.lon)) + "</span>";
        b.addEventListener("click", function (e) {
          e.stopPropagation();
          if (pin.me) {
            markerStyle = (markerStyle + 1) % MARKERS.length;
            try { localStorage.setItem("nexus2-marker-style", String(markerStyle)); } catch (err) {}
            setStatus("GPS marker: " + MARKERS[markerStyle] + ". Tap your marker again to change it.");
            renderMarkers();
            return;
          }
          selectPin(pin, true);
        });
        markersEl.appendChild(b);
      });
    }
    function localTimeAt(lon) {
      var now = new Date();
      var utcMin = now.getUTCHours() * 60 + now.getUTCMinutes();
      var local = ((utcMin + Math.round(lon / 15) * 60) % 1440 + 1440) % 1440;
      var hh = Math.floor(local / 60), mm = local % 60;
      var ap = hh >= 12 ? "PM" : "AM";
      hh = hh % 12 || 12;
      return hh + ":" + (mm < 10 ? "0" : "") + mm + " " + ap + " local solar time";
    }
    function selectPin(pin, show) {
      selected = pin;
      if (!show) { card.hidden = true; renderMarkers(); return; }
      var df = dayFactor(pin.lat, pin.lon, new Date());
      card.innerHTML = "<h3>" + esc(pin.name || "Dropped marker") + "</h3><p>" +
        fmtCoord(pin.lat, pin.lon) + " · " + localTimeAt(pin.lon) + " · " +
        (df > 0.65 ? "☀ Daytime here" : df < 0.35 ? "🌙 Night here — city lights on" : "🌗 Sunrise / sunset here") +
        '</p><div class="row">' +
        '<button type="button" id="nxEarthStreet">Zoom to street level</button>' +
        '<button type="button" class="ghost" id="nxEarthDirections">Directions in Maps</button>' +
        '<button type="button" class="ghost" id="nxEarthAsk">Ask Nexus AI</button>' +
        '<button type="button" class="ghost" id="nxEarthCardClose" aria-label="Close">✕</button></div>';
      card.hidden = false;
      card.querySelector("#nxEarthStreet").addEventListener("click", function () {
        zoomToStreet(pin);
      });
      card.querySelector("#nxEarthDirections").addEventListener("click", function () {
        if (typeof window.NexusOpenApp === "function") window.NexusOpenApp("maps");
      });
      card.querySelector("#nxEarthAsk").addEventListener("click", function () {
        location.href = "/ai?q=" + encodeURIComponent(
          "Tell me about " + (pin.name || ("the place at " + fmtCoord(pin.lat, pin.lon))));
      });
      card.querySelector("#nxEarthCardClose").addEventListener("click", function () {
        selectPin(null, false);
      });
      renderMarkers();
    }
    function addMarker(lat, lon, name) {
      var pin = { lat: lat, lon: normLon(lon), name: name || "" };
      markers = markers.filter(function (m) {
        return Math.abs(m.lat - pin.lat) > 0.0001 || Math.abs(normLon(m.lon - pin.lon)) > 0.0001;
      });
      markers.push(pin);
      if (markers.length > 24) markers.shift();
      return pin;
    }
    function updateCoords() {
      var alt = mode === "globe"
        ? Math.round(12742 * (1.15 / globeZoom - 0.55) * 100) / 100
        : null;
      coordsEl.innerHTML = "<strong>" + fmtCoord(centerLat, centerLon) + "</strong> · " +
        (mode === "globe"
          ? "view altitude ≈ " + Math.max(400, Math.round(alt)).toLocaleString() + " km"
          : "zoom " + mapZoom + (mapZoom >= 16 ? " · street level" : "")) +
        " · " + localTimeAt(centerLon);
    }
    function render() {
      if (destroyed) return;
      if (mode === "globe") drawGlobe(); else renderMap();
      renderMarkers();
      updateCoords();
    }

    function stopSpin() {
      if (!spin) return;
      spin = false;
      var b = body.querySelector("#nxEarthSpin");
      if (b) b.setAttribute("aria-pressed", "false");
    }
    /* ---------- fly-to ---------- */
    function flyTo(lat, lon, opts) {
      opts = opts || {};
      var fromLat = centerLat, fromLon = centerLon;
      var dLon = normLon(lon - fromLon);
      var fromZoom = mode === "globe" ? globeZoom : mapZoom;
      var toZoom = opts.zoom != null ? opts.zoom : fromZoom;
      var start = performance.now(), dur = reduced ? 1 : (opts.duration || 1300);
      flyAnim = { start: start };
      var my = flyAnim;
      function step(now) {
        if (destroyed || flyAnim !== my) return;
        var t = clamp((now - start) / dur, 0, 1);
        var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        centerLat = fromLat + (clamp(lat, -85, 85) - fromLat) * e;
        centerLon = normLon(fromLon + dLon * e);
        var arc = Math.sin(t * Math.PI) * (opts.arc != null ? opts.arc : 0.22);
        if (mode === "globe") globeZoom = clamp(fromZoom + (toZoom - fromZoom) * e - arc, 0.35, 3.2);
        else mapZoom = Math.round(fromZoom + (toZoom - fromZoom) * e);
        render();
        if (t < 1) requestAnimationFrame(step);
        else { flyAnim = null; idleSince = performance.now(); }
      }
      requestAnimationFrame(step);
    }
    function zoomToStreet(pin) {
      centerLat = clamp(pin.lat, -85, 85);
      centerLon = normLon(pin.lon);
      setMode("map");
      mapZoom = 17;
      if (layer === "night") setLayer("hybrid");
      render();
      setStatus("Street level — " + (pin.name || fmtCoord(pin.lat, pin.lon)) +
        ". Drag to look around, scroll to zoom closer.");
      hint.textContent = "Street level · drag to pan · scroll to zoom · click to drop a marker";
    }

    /* ---------- mode / layer switching ---------- */
    function setMode(next) {
      if (next === "globe" && !glOk) {
        setStatus("3D globe is not available in this browser — staying on the map.");
        next = "map";
      }
      mode = next;
      glCanvas.hidden = mode !== "globe";
      mapEl.hidden = mode !== "map";
      body.querySelectorAll("[data-earth-mode]").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-earth-mode") === mode);
      });
      hint.textContent = mode === "globe"
        ? "Drag to spin Earth · scroll to zoom · click to drop a marker"
        : "Drag to pan · scroll to zoom · click to drop a marker";
      render();
    }
    function setLayer(next) {
      layer = next;
      body.querySelectorAll("[data-earth-layer]").forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-earth-layer") === layer);
      });
      setAttr();
      if (mode === "globe") loadTextures();
      render();
    }
    body.querySelectorAll("[data-earth-mode]").forEach(function (b) {
      b.addEventListener("click", function () {
        setMode(b.getAttribute("data-earth-mode"));
        if (mode === "map" && mapZoom < 3) mapZoom = 3;
        render();
      });
    });
    body.querySelectorAll("[data-earth-layer]").forEach(function (b) {
      b.addEventListener("click", function () { setLayer(b.getAttribute("data-earth-layer")); });
    });
    body.querySelectorAll("[data-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = PRESETS[Number(b.getAttribute("data-preset"))];
        userTarget = true; followingMe = false; stopSpin();
        var pin = addMarker(p[1], p[2], p[0]);
        if (mode === "map") mapZoom = Math.max(mapZoom, 5);
        flyTo(p[1], p[2], { zoom: mode === "globe" ? Math.max(globeZoom, 1.15) : mapZoom });
        selectPin(pin, true);
        setStatus("Flying to " + p[0] + "…");
      });
    });

    /* ---------- search + location ---------- */
    body.querySelector("#nxEarthSearch").addEventListener("submit", function (e) {
      e.preventDefault();
      var q = body.querySelector("#nxEarthQ").value.trim();
      if (!q) return;
      setStatus("Searching for “" + q + "”…");
      fetch("/api/geocode?q=" + encodeURIComponent(q))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (destroyed) return;
          if (!d || !d.found) {
            setStatus("Could not find “" + q + "”. Try adding a city or country.");
            return;
          }
          userTarget = true; followingMe = false; stopSpin();
          var pin = addMarker(d.lat, d.lon, d.name || q);
          var span = d.bbox ? Math.max(Math.abs(d.bbox[3] - d.bbox[2]), Math.abs(d.bbox[1] - d.bbox[0])) : 0;
          var globeZ = span > 60 ? 0.72 : span > 30 ? 0.88 : span > 12 ? 1.05 :
            span > 4 ? 1.3 : span > 1 ? 1.55 : 1.75;
          var mapZ = span > 0
            ? Math.max(2, Math.min(16, Math.floor(Math.log2(360 / span)) + 1))
            : (d.type === "country" ? 3 : 12);
          flyTo(d.lat, d.lon, { zoom: mode === "globe" ? globeZ : mapZ });
          selectPin(pin, true);
          setStatus("Here's " + (d.name || q) + " — scroll to zoom, or tap Zoom to street level to go all the way down.");
        })
        .catch(function () {
          if (!destroyed) setStatus("Place search could not load right now — check your connection and try again.");
        });
    });
    function onEarthPosition(pos, manual) {
      if (destroyed) return;
      prevMe = me;
      me = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      if (pos.coords.heading != null && !isNaN(pos.coords.heading) && pos.coords.heading >= 0) {
        heading = pos.coords.heading;
      } else if (prevMe) {
        var dLat = me.lat - prevMe.lat, dLon = (me.lon - prevMe.lon) * Math.cos(me.lat * Math.PI / 180);
        if (Math.hypot(dLat, dLon) > 0.00008) heading = (Math.atan2(dLon, dLat) * 180 / Math.PI + 360) % 360;
      }
      gpsRetryMs = 3000;
      if (manual) {
        userTarget = false;
        followingMe = true;
        stopSpin();
        flyTo(me.lat, me.lon, { zoom: mode === "globe" ? 1.35 : Math.max(mapZoom, 12) });
        selectPin({ lat: me.lat, lon: me.lon, name: "You are here", me: true }, true);
        setStatus("You are here — " + fmtCoord(me.lat, me.lon) +
          (pos.coords.accuracy ? " (GPS ±" + Math.round(pos.coords.accuracy) + " m)" : "") +
          ". Nexus Earth follows your live GPS; tap your marker to change the car/arrow.");
      } else if (followingMe && !userTarget) {
        centerLat = clamp(me.lat, -85, 85);
        centerLon = normLon(me.lon);
      }
      /* Auto-location never steals the view from a searched place. */
      renderMarkers();
    }
    function startEarthWatch() {
      if (watchId != null || !navigator.geolocation || destroyed) return;
      watchId = navigator.geolocation.watchPosition(
        function (pos) { onEarthPosition(pos, false); },
        function (err) {
          if (!userTarget) setStatus(err && err.code === 1
            ? "Location permission was denied, so Nexus Earth cannot show where you are. Allow location for this site, then tap ◎. Search and exploring still work."
            : "GPS reconnecting — weak satellite signal right now. Search still works anywhere in the world.");
          if (err && err.code !== 1 && !gpsRetryTimer) {
            gpsRetryTimer = setTimeout(function () {
              gpsRetryTimer = null;
              if (destroyed) return;
              if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
              watchId = null;
              startEarthWatch();
            }, gpsRetryMs);
            gpsRetryMs = Math.min(30000, gpsRetryMs * 2);
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    }
    function locate(manual) {
      if (!navigator.geolocation) {
        setStatus("Location is not available in this browser. Search a place or click the globe instead.");
        return;
      }
      if (manual) setStatus("Finding your location… allow location if your browser asks.");
      navigator.geolocation.getCurrentPosition(function (pos) {
        onEarthPosition(pos, manual);
        startEarthWatch();
      }, function (err) {
        if (destroyed) return;
        if (manual || !userTarget) setStatus(err && err.code === 1
          ? "Location permission was denied, so Nexus Earth cannot show where you are. Allow location for this site, then tap ◎. Search and exploring still work."
          : "Your position is unavailable right now (weak GPS signal). Search a place or tap ◎ to try again.");
        startEarthWatch();
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    }
    body.querySelector("#nxEarthLocate").addEventListener("click", function () { locate(true); });

    /* ---------- controls ---------- */
    function zoomBy(factor) {
      flyAnim = null;
      if (mode === "globe") {
        globeZoom = clamp(globeZoom * factor, 0.35, 3.2);
        if (globeZoom >= 3.2) {
          setStatus("Closest globe view — tap Zoom to street level on a marker, or switch to Map, to go further down.");
        }
      } else {
        mapZoom = clamp(Math.round(mapZoom + (factor > 1 ? 1 : -1)), 2, 19);
      }
      idleSince = performance.now();
      render();
    }
    body.querySelector("#nxEarthZoomIn").addEventListener("click", function () { zoomBy(1.35); });
    body.querySelector("#nxEarthZoomOut").addEventListener("click", function () { zoomBy(1 / 1.35); });
    var dnBtn = body.querySelector("#nxEarthDayNight");
    dnBtn.addEventListener("click", function () {
      dayNight = !dayNight;
      dnBtn.setAttribute("aria-pressed", String(dayNight));
      setAttr();
      setStatus(dayNight
        ? "Day / night on — the dark side shows real NASA city lights."
        : "Day / night off — whole Earth in daylight.");
      render();
    });
    var spinBtn = body.querySelector("#nxEarthSpin");
    spinBtn.setAttribute("aria-pressed", String(spin));
    spinBtn.addEventListener("click", function () {
      spin = !spin;
      spinBtn.setAttribute("aria-pressed", String(spin));
      idleSince = performance.now();
      setStatus(spin ? "Auto-rotate on." : "Auto-rotate off.");
    });
    var gridBtn = body.querySelector("#nxEarthGrid");
    gridBtn.addEventListener("click", function () {
      grid = !grid;
      gridBtn.setAttribute("aria-pressed", String(grid));
      if (mode === "map") setMode("globe");
      render();
    });

    /* ---------- drag rotate / pan, pinch + wheel zoom, click marker ---------- */
    var pointers = {}, dragStart = null, pinchDist = 0, moved = 0;
    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button,.nx-earth-card,.nx-earth-presets,.nx-earth-ctl")) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      flyAnim = null;
      velLon = 0; velLat = 0;
      moved = 0;
      dragStart = { x: e.clientX, y: e.clientY, t: performance.now() };
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var p = ids.map(function (id) { return pointers[id]; });
        pinchDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      }
      idleSince = performance.now();
    });
    stage.addEventListener("pointermove", function (e) {
      var prev = pointers[e.pointerId];
      if (!prev) return;
      var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      moved += Math.abs(dx) + Math.abs(dy);
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var p = ids.map(function (id) { return pointers[id]; });
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        if (pinchDist > 0 && d > 0) {
          if (mode === "globe") globeZoom = clamp(globeZoom * d / pinchDist, 0.35, 3.2);
          else mapZoom = clamp(Math.round(mapZoom + Math.log2(d / pinchDist)), 2, 19);
        }
        pinchDist = d;
        render();
        return;
      }
      var h = stage.clientHeight || 600;
      if (mode === "globe") {
        var k = 110 / (h * globeZoom);
        centerLon = normLon(centerLon - dx * k);
        centerLat = clamp(centerLat + dy * k, -85, 85);
        velLon = -dx * k; velLat = dy * k;
      } else {
        var c = project(centerLat, centerLon, mapZoom);
        var next = unproject(c.x - dx, c.y - dy, mapZoom);
        centerLat = clamp(next.lat, -85, 85);
        centerLon = next.lon;
      }
      idleSince = performance.now();
      render();
    });
    function endPointer(e) {
      var wasDrag = dragStart && moved > 7;
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) pinchDist = 0;
      if (!wasDrag && dragStart && performance.now() - dragStart.t < 450 &&
          !e.target.closest("button,.nx-earth-card,.nx-earth-presets,.nx-earth-ctl")) {
        dropMarkerAt(e);
      }
      dragStart = null;
      idleSince = performance.now();
    }
    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", function (e) {
      delete pointers[e.pointerId];
      dragStart = null;
    });
    function dropMarkerAt(e) {
      var rect = stage.getBoundingClientRect();
      var px = e.clientX - rect.left, py = e.clientY - rect.top;
      var ll = null;
      if (mode === "globe") {
        var gx = (px - rect.width / 2) / (globeZoom * rect.height / 2);
        var gy = (rect.height / 2 - py) / (globeZoom * rect.height / 2);
        ll = viewToLatLon(gx, gy, centerLat, centerLon);
        if (!ll) return;
      } else {
        var c = project(centerLat, centerLon, mapZoom);
        ll = unproject(c.x + px - rect.width / 2, c.y + py - rect.height / 2, mapZoom);
      }
      var pin = addMarker(ll.lat, ll.lon, "");
      selectPin(pin, true);
      setStatus("Marker dropped at " + fmtCoord(pin.lat, pin.lon) + " — looking up the place…");
      fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=" +
        pin.lat + "&lon=" + pin.lon)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (destroyed || !d || !d.display_name) return;
          pin.name = d.display_name.split(",").slice(0, 3).join(",");
          if (selected === pin) selectPin(pin, true);
          renderMarkers();
        }).catch(function () {});
    }
    stage.addEventListener("wheel", function (e) {
      e.preventDefault();
      flyAnim = null;
      var f = Math.exp(-e.deltaY * 0.0016);
      if (mode === "globe") globeZoom = clamp(globeZoom * f, 0.35, 3.2);
      else mapZoom = clamp(mapZoom + (e.deltaY < 0 ? 1 : -1), 2, 19);
      idleSince = performance.now();
      render();
    }, { passive: false });
    stage.addEventListener("dblclick", function (e) {
      if (e.target.closest("button")) return;
      zoomBy(1.6);
    });
    stage.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 12 : 4;
      if (e.key === "ArrowLeft") centerLon = normLon(centerLon - step);
      else if (e.key === "ArrowRight") centerLon = normLon(centerLon + step);
      else if (e.key === "ArrowUp") centerLat = clamp(centerLat + step, -85, 85);
      else if (e.key === "ArrowDown") centerLat = clamp(centerLat - step, -85, 85);
      else if (e.key === "+" || e.key === "=") { zoomBy(1.3); return; }
      else if (e.key === "-") { zoomBy(1 / 1.3); return; }
      else return;
      e.preventDefault();
      flyAnim = null;
      idleSince = performance.now();
      render();
    });

    /* ---------- animation loop: inertia + slow auto-rotate + terminator ---------- */
    function loop(now) {
      if (destroyed) return;
      raf = requestAnimationFrame(loop);
      var dt = Math.min(64, now - (lastT || now));
      lastT = now;
      if (mode !== "globe" || flyAnim || Object.keys(pointers).length) return;
      var changed = false;
      if (Math.abs(velLon) > 0.002 || Math.abs(velLat) > 0.002) {
        centerLon = normLon(centerLon + velLon * dt / 16);
        centerLat = clamp(centerLat + velLat * dt / 16, -85, 85);
        velLon *= 0.94; velLat *= 0.94;
        changed = true;
      } else if (spin && now - idleSince > 5000) {
        centerLon = normLon(centerLon + dt * 0.0008); // gentle 0.8°/s drift
        changed = true;
      }
      /* redraw ~4x/sec anyway so the day/night terminator stays live */
      if (changed || !loop.lastDraw || now - loop.lastDraw > 250) {
        loop.lastDraw = now;
        drawGlobe();
        renderMarkers();
        if (changed) updateCoords();
      }
    }

    var resizeObs = null;
    if ("ResizeObserver" in window) {
      resizeObs = new ResizeObserver(function () { render(); });
      resizeObs.observe(stage);
    }
    if (rec) rec.onFocus = function () { render(); };

    setMode(mode);
    loadTextures();
    render();
    raf = requestAnimationFrame(loop);
    idleSince = performance.now();
    /* Auto-ask location like Nexus Maps; denial is explained, never fatal. */
    setTimeout(function () { if (!destroyed) locate(false); }, 600);
    setTimeout(function () { if (!destroyed) hint.style.opacity = "0.85"; }, 4000);

    return function cleanup() {
      destroyed = true;
      if (gpsRetryTimer) clearTimeout(gpsRetryTimer);
      if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
      cancelAnimationFrame(raf);
      if (resizeObs) resizeObs.disconnect();
    };
  }

  window.NexusEarth = { build: buildEarth, layers: LAYERS, presets: PRESETS };
})();

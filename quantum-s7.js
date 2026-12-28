/* Nexus 2.0 Quantum pack S7 — Color, Design & Music (1,500 tools, v2)
   700 named-color WCAG contrast pairs + 344 gradient presets
   + 264 guitar chords (12 roots x 22 types) + 192 piano chords/scales
   (12 roots x 10 chord types + 12 roots x 6 scales). */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  var seq = 0;
  function add(icon, name, cat, desc, mount) {
    seq += 1;
    var id = "s7-" + ("0000" + seq).slice(-4);
    F.push({ id: id, icon: icon, name: name, cat: cat, desc: desc, mount: mount, v2: 1 });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- shared: clipboard + WebAudio (user gesture only) ---------- */
  function copyText(text, statusEl) {
    function done(ok) {
      if (statusEl) statusEl.textContent = ok ? "Copied to clipboard." : "Copy this manually: " + text;
    }
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else { done(false); }
    } catch (e) { done(false); }
  }
  var audioCtx = null;
  function playNotes(midis, staggerSec, statusEl) {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error("no WebAudio");
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.resume) audioCtx.resume();
      var t0 = audioCtx.currentTime + 0.03;
      midis.forEach(function (m, i) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        var start = t0 + i * staggerSec;
        osc.type = "triangle";
        osc.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(start); osc.stop(start + 1.5);
      });
      if (statusEl) statusEl.textContent = "Playing " + midis.length + " note" + (midis.length === 1 ? "" : "s") + "…";
      return true;
    } catch (e) {
      if (statusEl) statusEl.textContent = "Audio is not available in this browser.";
      return false;
    }
  }

  /* ================= (a) Named-color contrast pairs ================= */
  /* CSS named colors (display name, hex). Distinct hex values only. */
  var COLORS = [
    ["Black", "#000000"], ["White", "#FFFFFF"], ["Navy", "#000080"], ["Gold", "#FFD700"],
    ["Crimson", "#DC143C"], ["Teal", "#008080"], ["Coral", "#FF7F50"], ["Indigo", "#4B0082"],
    ["Ivory", "#FFFFF0"], ["Maroon", "#800000"], ["Olive", "#808000"], ["Silver", "#C0C0C0"],
    ["Purple", "#800080"], ["Lime", "#00FF00"], ["Fuchsia", "#FF00FF"], ["Aqua", "#00FFFF"],
    ["Salmon", "#FA8072"], ["Khaki", "#F0E68C"], ["Lavender", "#E6E6FA"], ["Turquoise", "#40E0D0"],
    ["Tomato", "#FF6347"], ["Steel Blue", "#4682B4"], ["Sea Green", "#2E8B57"], ["Sienna", "#A0522D"],
    ["Slate Gray", "#708090"], ["Sky Blue", "#87CEEB"], ["Royal Blue", "#4169E1"], ["Plum", "#DDA0DD"],
    ["Peru", "#CD853F"], ["Orchid", "#DA70D6"], ["Orange", "#FFA500"], ["Midnight Blue", "#191970"],
    ["Medium Sea Green", "#3CB371"], ["Light Coral", "#F08080"], ["Lawn Green", "#7CFC00"],
    ["Hot Pink", "#FF69B4"], ["Goldenrod", "#DAA520"], ["Forest Green", "#228B22"], ["Firebrick", "#B22222"],
    ["Dodger Blue", "#1E90FF"], ["Deep Pink", "#FF1493"], ["Dark Violet", "#9400D3"],
    ["Dark Turquoise", "#00CED1"], ["Dark Slate Gray", "#2F4F4F"], ["Dark Orange", "#FF8C00"],
    ["Dark Green", "#006400"], ["Dark Blue", "#00008B"], ["Cornflower Blue", "#6495ED"],
    ["Chocolate", "#D2691E"], ["Chartreuse", "#7FFF00"], ["Cadet Blue", "#5F9EA0"],
    ["Burlywood", "#DEB887"], ["Brown", "#A52A2A"], ["Blue Violet", "#8A2BE2"], ["Blue", "#0000FF"],
    ["Bisque", "#FFE4C4"], ["Beige", "#F5F5DC"], ["Azure", "#F0FFFF"], ["Aquamarine", "#7FFFD4"],
    ["Antique White", "#FAEBD7"], ["Alice Blue", "#F0F8FF"], ["Yellow", "#FFFF00"], ["Red", "#FF0000"],
    ["Green", "#008000"], ["Gray", "#808080"], ["Pink", "#FFC0CB"], ["Tan", "#D2B48C"],
    ["Wheat", "#F5DEB3"], ["Snow", "#FFFAFA"], ["Mint Cream", "#F5FFFA"], ["Lemon Chiffon", "#FFFACD"],
    ["Honeydew", "#F0FFF0"], ["Gainsboro", "#DCDCDC"], ["Dim Gray", "#696969"], ["Dark Gray", "#A9A9A9"],
    ["Light Gray", "#D3D3D3"], ["Rebecca Purple", "#663399"]
  ];
  function luminance(hex) {
    var n = parseInt(hex.slice(1), 16);
    var parts = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      var c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  }
  function contrastRatio(hexA, hexB) {
    var la = luminance(hexA), lb = luminance(hexB);
    var light = Math.max(la, lb), dark = Math.min(la, lb);
    return (light + 0.05) / (dark + 0.05);
  }
  function verdict(ratio, threshold) { return ratio >= threshold ? "✅ Pass" : "❌ Fail"; }

  function contrastMount(fg, bg) {
    return function (el) {
      var curFg = fg, curBg = bg;
      function render() {
        var ratio = contrastRatio(curFg[1], curBg[1]);
        el.innerHTML =
          '<div style="background:' + esc(curBg[1]) + ";color:" + esc(curFg[1]) +
          ';border:1px solid rgba(127,127,127,.45);border-radius:14px;padding:20px">' +
          '<div style="font-size:26px;font-weight:700;line-height:1.2">Large heading — ' +
          esc(curFg[0]) + " on " + esc(curBg[0]) + "</div>" +
          '<p style="font-size:16px;line-height:1.55;margin:10px 0 0">Normal body text at 16px. ' +
          "The quick brown fox jumps over the lazy dog 0123456789.</p>" +
          '<p style="font-size:12px;margin:8px 0 0">Small caption text at 12px.</p></div>' +
          '<div class="q-out"><b>Contrast ratio: ' + ratio.toFixed(2) + ":1</b> — " +
          esc(curFg[0]) + " " + esc(curFg[1]) + " text on " + esc(curBg[0]) + " " + esc(curBg[1]) +
          "<br>Relative luminance: text " + luminance(curFg[1]).toFixed(4) +
          " · background " + luminance(curBg[1]).toFixed(4) +
          "<br>WCAG AA normal text (≥ 4.5:1): " + verdict(ratio, 4.5) +
          "<br>WCAG AA large text (≥ 3:1): " + verdict(ratio, 3) +
          "<br>WCAG AAA normal text (≥ 7:1): " + verdict(ratio, 7) +
          "<br>WCAG AAA large text (≥ 4.5:1): " + verdict(ratio, 4.5) + "</div>" +
          '<div class="q-row" style="margin-top:10px">' +
          '<button type="button" class="q-btn" data-act="swap">⇄ Swap text / background</button>' +
          '<button type="button" class="q-btn" data-act="copy">Copy CSS</button>' +
          '<span class="q-label" data-role="status"></span></div>';
        el.querySelector('[data-act="swap"]').onclick = function () {
          var tmp = curFg; curFg = curBg; curBg = tmp; render();
        };
        el.querySelector('[data-act="copy"]').onclick = function () {
          copyText("color: " + curFg[1] + "; background-color: " + curBg[1] +
            "; /* " + curFg[0] + " on " + curBg[0] + ", contrast " + ratio.toFixed(2) + ":1 */",
            el.querySelector('[data-role="status"]'));
        };
      }
      render();
    };
  }

  /* Deterministic stride selection over every ordered fg/bg pair. */
  var allPairs = [];
  COLORS.forEach(function (fg) {
    COLORS.forEach(function (bg) { if (fg !== bg) allPairs.push([fg, bg]); });
  });
  var contrastPairs = [];
  for (var ci = 0; ci < 700; ci++) {
    contrastPairs.push(allPairs[Math.floor(ci * allPairs.length / 700)]);
  }
  contrastPairs.slice(0, 700).forEach(function (pair) {
    var fg = pair[0], bg = pair[1];
    var ratio = contrastRatio(fg[1], bg[1]);
    add("🎨", "Contrast: " + fg[0] + " Text on " + bg[0], "Color · Contrast Pairs",
      "WCAG contrast " + ratio.toFixed(2) + ":1 for " + fg[0] + " (" + fg[1] + ") text on " +
      bg[0] + " (" + bg[1] + ") — live preview, AA/AAA verdicts and swap.",
      contrastMount(fg, bg));
  });

  /* ================= (b) Gradient presets ================= */
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    function part(v) {
      var t = Math.round((v + m) * 255).toString(16).toUpperCase();
      return t.length === 1 ? "0" + t : t;
    }
    return "#" + part(r) + part(g) + part(b);
  }
  var GRAD_PREFIX = ["Sunset", "Ocean", "Forest", "Neon", "Royal", "Desert", "Arctic", "Berry",
    "Citrus", "Midnight", "Coral", "Velvet", "Solar", "Lunar", "Tropical", "Ember",
    "Glacier", "Meadow", "Orchid", "Amber"];
  var GRAD_SUFFIX = ["Glow", "Drift", "Horizon", "Bloom", "Wave", "Mist", "Flare", "Dream",
    "Dusk", "Dawn", "Pulse", "Shine", "Veil", "Spark", "Tide", "Aura", "Beam", "Haze"];

  function gradientMount(stops, startAngle) {
    return function (el) {
      var angle = startAngle;
      function css() {
        return "background: linear-gradient(" + angle + "deg, " + stops.join(", ") + ");";
      }
      el.innerHTML =
        '<div data-role="preview" style="height:170px;border-radius:14px;border:1px solid rgba(127,127,127,.45);background:linear-gradient(' +
        angle + "deg, " + esc(stops.join(", ")) + ')"></div>' +
        '<div class="q-row" style="margin-top:10px">' + stops.map(function (s) {
          return '<span style="display:inline-flex;align-items:center;gap:6px;margin-right:10px">' +
            '<span style="display:inline-block;width:20px;height:20px;border-radius:6px;border:1px solid rgba(127,127,127,.6);background:' +
            esc(s) + '"></span>' + esc(s) + "</span>";
        }).join("") + "</div>" +
        '<div class="q-row" style="margin-top:8px"><label class="q-label">Angle ' +
        '<span data-role="angle-label">' + angle + "°</span></label>" +
        '<input class="q-in" data-role="angle" type="range" min="0" max="360" step="1" value="' + angle +
        '" style="flex:1;min-width:160px"></div>' +
        '<div class="q-out" data-role="css">' + esc(css()) + "</div>" +
        '<div class="q-row" style="margin-top:10px">' +
        '<button type="button" class="q-btn" data-act="copy">Copy CSS</button>' +
        '<span class="q-label" data-role="status"></span></div>';
      var preview = el.querySelector('[data-role="preview"]');
      var slider = el.querySelector('[data-role="angle"]');
      var cssOut = el.querySelector('[data-role="css"]');
      var angleLabel = el.querySelector('[data-role="angle-label"]');
      function onAngle() {
        var v = parseInt(slider.value, 10);
        if (isFinite(v)) angle = Math.max(0, Math.min(360, v));
        preview.style.background = "linear-gradient(" + angle + "deg, " + stops.join(", ") + ")";
        cssOut.textContent = css();
        angleLabel.textContent = angle + "°";
      }
      if (slider.addEventListener) slider.addEventListener("input", onAngle);
      slider.oninput = onAngle;
      el.querySelector('[data-act="copy"]').onclick = function () {
        copyText(css(), el.querySelector('[data-role="status"]'));
      };
    };
  }

  var gradients = [];
  for (var gi = 0; gi < 360; gi++) {
    var gName = GRAD_PREFIX[gi % 20] + " " + GRAD_SUFFIX[Math.floor(gi / 20) % 18];
    var stops, gAngle;
    if (gi === 0) {
      stops = ["#FF6B6B", "#FFD93D"]; gAngle = 135;
    } else {
      var h1 = (gi * 137.508) % 360;
      var dh = 35 + (gi % 6) * 16;
      var sat = 62 + (gi % 5) * 7;
      var l1 = 42 + (gi % 3) * 8, l2 = 56 + (gi % 4) * 6;
      stops = gi % 3 === 0
        ? [hslToHex(h1, sat, l1), hslToHex(h1 + dh / 2, sat, (l1 + l2) / 2), hslToHex(h1 + dh, sat, l2)]
        : [hslToHex(h1, sat, l1), hslToHex(h1 + dh, sat, l2)];
      gAngle = (gi * 37) % 360;
    }
    gradients.push({ name: gName, stops: stops, angle: gAngle });
  }
  gradients.slice(0, 344).forEach(function (g) {
    add("🌈",
      "Gradient: " + g.name + " " + g.stops[0] + " → " + g.stops[g.stops.length - 1],
      "Design · Gradients",
      "Linear gradient preset " + g.stops.join(" → ") +
      " — live preview, angle slider and copy-ready CSS.",
      gradientMount(g.stops, g.angle));
  });

  /* ================= shared music data ================= */
  var NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  function pcName(pc) { return NOTE_NAMES[((pc % 12) + 12) % 12]; }
  /* [label, symbol suffix, semitone intervals from root, degree labels] */
  var CHORD_TYPES = [
    ["Major", "", [0, 4, 7], ["R", "3", "5"]],
    ["Minor", "m", [0, 3, 7], ["R", "♭3", "5"]],
    ["Dominant 7", "7", [0, 4, 7, 10], ["R", "3", "5", "♭7"]],
    ["Major 7", "maj7", [0, 4, 7, 11], ["R", "3", "5", "7"]],
    ["Minor 7", "m7", [0, 3, 7, 10], ["R", "♭3", "5", "♭7"]],
    ["Minor 7♭5", "m7♭5", [0, 3, 6, 10], ["R", "♭3", "♭5", "♭7"]],
    ["Diminished", "dim", [0, 3, 6], ["R", "♭3", "♭5"]],
    ["Diminished 7", "dim7", [0, 3, 6, 9], ["R", "♭3", "♭5", "♭♭7"]],
    ["Augmented", "aug", [0, 4, 8], ["R", "3", "♯5"]],
    ["Sus2", "sus2", [0, 2, 7], ["R", "2", "5"]],
    ["Sus4", "sus4", [0, 5, 7], ["R", "4", "5"]],
    ["6", "6", [0, 4, 7, 9], ["R", "3", "5", "6"]],
    ["Minor 6", "m6", [0, 3, 7, 9], ["R", "♭3", "5", "6"]],
    ["9", "9", [0, 4, 7, 10, 14], ["R", "3", "5", "♭7", "9"]],
    ["Major 9", "maj9", [0, 4, 7, 11, 14], ["R", "3", "5", "7", "9"]],
    ["Minor 9", "m9", [0, 3, 7, 10, 14], ["R", "♭3", "5", "♭7", "9"]],
    ["11", "11", [0, 4, 7, 10, 14, 17], ["R", "3", "5", "♭7", "9", "11"]],
    ["13", "13", [0, 4, 7, 10, 14, 21], ["R", "3", "5", "♭7", "9", "13"]],
    ["Add9", "add9", [0, 4, 7, 14], ["R", "3", "5", "9"]],
    ["Power 5", "5", [0, 7], ["R", "5"]],
    ["7sus4", "7sus4", [0, 5, 7, 10], ["R", "4", "5", "♭7"]],
    ["Augmented 7", "7♯5", [0, 4, 8, 10], ["R", "3", "♯5", "♭7"]]
  ];
  function chordNotes(rootPc, type) {
    return type[2].map(function (iv) { return pcName(rootPc + iv); });
  }
  function noteChips(rootPc, intervals, degrees) {
    return intervals.map(function (iv, i) {
      var isRoot = iv % 12 === 0;
      return '<span style="display:inline-block;padding:5px 11px;border-radius:999px;margin:0 6px 6px 0;font-weight:600;' +
        (isRoot ? "background:#f59e0b;color:#111" : "background:rgba(96,165,250,.25);color:inherit") +
        '">' + esc(pcName(rootPc + iv)) + " <small>(" + esc(degrees[i]) + ")</small></span>";
    }).join("");
  }

  /* ================= (c) Guitar chords ================= */
  /* Standard tuning, low to high: E A D G B e (pitch classes + MIDI). */
  var STRINGS = [
    { name: "E", pc: 4, midi: 40 }, { name: "A", pc: 9, midi: 45 },
    { name: "D", pc: 2, midi: 50 }, { name: "G", pc: 7, midi: 55 },
    { name: "B", pc: 11, midi: 59 }, { name: "e", pc: 4, midi: 64 }
  ];
  function guitarMount(rootPc, type) {
    return function (el) {
      var tonePcs = {};
      type[2].forEach(function (iv) { tonePcs[(rootPc + iv) % 12] = true; });
      var head = '<th style="padding:4px 6px;font-size:11px;opacity:.75">String</th>';
      for (var f = 0; f <= 12; f++) {
        head += '<th style="padding:4px 2px;font-size:11px;opacity:.75">' + f + "</th>";
      }
      var rows = STRINGS.slice().reverse().map(function (str) {
        var cells = '<td style="padding:4px 6px;font-weight:700;font-size:12px">' + esc(str.name) + "</td>";
        for (var fret = 0; fret <= 12; fret++) {
          var pc = (str.pc + fret) % 12;
          var style = "padding:4px 2px;text-align:center;font-size:11px;min-width:26px;" +
            "border:1px solid rgba(127,127,127,.35);";
          if (pc === rootPc) style += "background:#f59e0b;color:#111;font-weight:700;border-radius:6px";
          else if (tonePcs[pc]) style += "background:rgba(37,99,235,.75);color:#fff;border-radius:6px";
          else style += "opacity:.35";
          cells += '<td style="' + style + '">' + (tonePcs[pc] ? esc(pcName(pc)) : "·") + "</td>";
        }
        return "<tr>" + cells + "</tr>";
      }).join("");
      el.innerHTML =
        '<div class="q-row">' + noteChips(rootPc, type[2], type[3]) + "</div>" +
        '<p class="q-label" style="display:block;margin:4px 0 8px">Note map — every chord tone on ' +
        "frets 0–12 in standard tuning (E A D G B e), root notes in amber. This is a note map, " +
        "not a fingering chart: pick a playable voicing from the highlighted notes.</p>" +
        '<div style="overflow-x:auto"><table style="border-collapse:separate;border-spacing:2px">' +
        "<tr>" + head + "</tr>" + rows + "</table></div>" +
        '<div class="q-row" style="margin-top:10px">' +
        '<button type="button" class="q-btn" data-act="strum">▶ Strum chord</button>' +
        '<button type="button" class="q-btn" data-act="arp">▶ Arpeggiate</button>' +
        '<span class="q-label" data-role="status"></span></div>';
      var midis = type[2].map(function (iv) { return 48 + rootPc + iv; });
      el.querySelector('[data-act="strum"]').onclick = function () {
        playNotes(midis, 0.07, el.querySelector('[data-role="status"]'));
      };
      el.querySelector('[data-act="arp"]').onclick = function () {
        playNotes(midis, 0.28, el.querySelector('[data-role="status"]'));
      };
    };
  }

  var guitarChords = [];
  for (var gr = 0; gr < 12; gr++) {
    CHORD_TYPES.forEach(function (type) { guitarChords.push({ root: gr, type: type }); });
  }
  guitarChords.slice(0, 264).forEach(function (g) {
    var rootName = pcName(g.root);
    add("🎸",
      "Guitar Chord: " + rootName + " " + g.type[0] + " (" + rootName + g.type[1] + ")",
      "Music · Guitar Chords",
      "Chord tones " + chordNotes(g.root, g.type).join("–") +
      " — fretboard note map (frets 0–12, not a fingering chart) with playable tones.",
      guitarMount(g.root, g.type));
  });

  /* ================= (d) Piano chords & scales ================= */
  var PIANO_CHORD_LABELS = ["Major", "Minor", "Dominant 7", "Major 7", "Minor 7",
    "Diminished", "Augmented", "Sus2", "Sus4", "Add9"];
  var pianoChordTypes = CHORD_TYPES.filter(function (t) {
    return PIANO_CHORD_LABELS.indexOf(t[0]) >= 0;
  });
  var SCALE_TYPES = [
    ["Major", [0, 2, 4, 5, 7, 9, 11], ["R", "2", "3", "4", "5", "6", "7"]],
    ["Natural Minor", [0, 2, 3, 5, 7, 8, 10], ["R", "2", "♭3", "4", "5", "♭6", "♭7"]],
    ["Harmonic Minor", [0, 2, 3, 5, 7, 8, 11], ["R", "2", "♭3", "4", "5", "♭6", "7"]],
    ["Dorian", [0, 2, 3, 5, 7, 9, 10], ["R", "2", "♭3", "4", "5", "6", "♭7"]],
    ["Major Pentatonic", [0, 2, 4, 7, 9], ["R", "2", "3", "5", "6"]],
    ["Minor Pentatonic", [0, 3, 5, 7, 10], ["R", "♭3", "4", "5", "♭7"]]
  ];

  function keyboardHtml(rootPc, intervals) {
    var tonePcs = {};
    intervals.forEach(function (iv) { tonePcs[(rootPc + iv) % 12] = true; });
    var whitePcs = [0, 2, 4, 5, 7, 9, 11, 0, 2, 4, 5, 7, 9, 11, 0]; /* C..C, 2 octaves */
    var whites = whitePcs.map(function (pc) {
      var bg = pc === rootPc ? "#f59e0b" : (tonePcs[pc] ? "#60a5fa" : "#f8fafc");
      return '<div style="flex:1;height:150px;background:' + bg +
        ';border:1px solid #334155;border-radius:0 0 6px 6px;position:relative;box-sizing:border-box">' +
        (tonePcs[pc]
          ? '<span style="position:absolute;bottom:5px;left:0;right:0;text-align:center;' +
            'font-size:11px;font-weight:700;color:#111">' + esc(pcName(pc)) + "</span>"
          : "") + "</div>";
    }).join("");
    /* Black keys sit after white indices 0,1,3,4,5 in each octave. */
    var blackAfter = [[0, 1], [1, 3], [3, 6], [4, 8], [5, 10]];
    var blacks = "";
    for (var oct = 0; oct < 2; oct++) {
      blackAfter.forEach(function (pair) {
        var whiteIdx = oct * 7 + pair[0], pc = pair[1];
        var bg = pc === rootPc ? "#f59e0b" : (tonePcs[pc] ? "#2563eb" : "#111827");
        blacks += '<div style="position:absolute;top:0;left:' + ((whiteIdx + 1) / 15 * 100) +
          "%;width:4%;height:92px;background:" + bg +
          ';border:1px solid #000;border-radius:0 0 5px 5px;transform:translateX(-50%);z-index:2;box-sizing:border-box">' +
          (tonePcs[pc]
            ? '<span style="position:absolute;bottom:4px;left:0;right:0;text-align:center;' +
              'font-size:9px;font-weight:700;color:#fff">' + esc(pcName(pc)) + "</span>"
            : "") + "</div>";
      });
    }
    return '<div style="position:relative;display:flex;height:150px;border-radius:8px;overflow:hidden;' +
      'border:1px solid rgba(127,127,127,.5)">' + whites + blacks + "</div>" +
      '<p class="q-label" style="display:block;margin:6px 0 0">Two octaves (C to C). ' +
      "Root notes in amber, other highlighted notes in blue.</p>";
  }

  function pianoMount(rootPc, intervals, degrees, isScale) {
    return function (el) {
      el.innerHTML =
        '<div class="q-row">' + noteChips(rootPc, intervals, degrees) + "</div>" +
        keyboardHtml(rootPc, intervals) +
        '<div class="q-row" style="margin-top:10px">' +
        (isScale
          ? '<button type="button" class="q-btn" data-act="play">▶ Play scale</button>'
          : '<button type="button" class="q-btn" data-act="together">▶ Play chord</button>' +
            '<button type="button" class="q-btn" data-act="arp">▶ Arpeggiate</button>') +
        '<span class="q-label" data-role="status"></span></div>';
      var base = 60 + rootPc;
      var midis = intervals.map(function (iv) { return base + iv; });
      if (isScale) midis.push(base + 12);
      function status() { return el.querySelector('[data-role="status"]'); }
      if (isScale) {
        el.querySelector('[data-act="play"]').onclick = function () {
          playNotes(midis, 0.32, status());
        };
      } else {
        el.querySelector('[data-act="together"]').onclick = function () {
          playNotes(midis, 0, status());
        };
        el.querySelector('[data-act="arp"]').onclick = function () {
          playNotes(midis, 0.28, status());
        };
      }
    };
  }

  var pianoEntries = [];
  for (var pr = 0; pr < 12; pr++) {
    pianoChordTypes.forEach(function (type) {
      pianoEntries.push({ root: pr, kind: "chord", type: type });
    });
  }
  for (var ps = 0; ps < 12; ps++) {
    SCALE_TYPES.forEach(function (scale) {
      pianoEntries.push({ root: ps, kind: "scale", type: scale });
    });
  }
  pianoEntries.slice(0, 192).forEach(function (p) {
    var rootName = pcName(p.root);
    if (p.kind === "chord") {
      add("🎹",
        "Piano Chord: " + rootName + " " + p.type[0] + " (" + rootName + p.type[1] + ")",
        "Music · Piano",
        "Chord tones " + chordNotes(p.root, p.type).join("–") +
        " — highlighted keyboard diagram with playable tones.",
        pianoMount(p.root, p.type[2], p.type[3], false));
    } else {
      var notes = p.type[1].map(function (iv) { return pcName(p.root + iv); });
      add("🎹",
        "Piano Scale: " + rootName + " " + p.type[0],
        "Music · Piano",
        "Scale notes " + notes.join("–") +
        " — highlighted keyboard diagram, play it ascending.",
        pianoMount(p.root, p.type[1], p.type[2], true));
    }
  });
})();

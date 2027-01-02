/* Nexus Pro — Business & school mini-apps.
   Wraps window.NexusMiniApps.build and overrides only:
   account, meet, wallet, classroom, business, ads, analytics,
   merchant, searchconsole, cloudsearch. Everything else delegates
   to the previous build (nexus-apps.js / earlier pro packs).
   Honest scope: account + Search Console checks use real Nexus
   endpoints/files; Meet calls hand off to Nexus Messages (WebRTC);
   the rest is local-first planning data in this browser
   (localStorage keys "nexus-app-*"). No payments, no ad buying,
   no checkout, no server analytics are faked here. */
(function () {
  "use strict";
  if (!window.NexusMiniApps || typeof window.NexusMiniApps.build !== "function") return;
  if (window.NexusMiniApps.build.__nxbWrapped) return;
  var prevBuild = window.NexusMiniApps.build;

  /* ---------------- shared helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function num(v, fallback) {
    var n = Number(String(v == null ? "" : v).replace(/[^0-9.\-]/g, ""));
    return isFinite(n) ? n : (fallback || 0);
  }
  function money(n) {
    return "$" + (Number(n) || 0).toLocaleString(undefined,
      { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
      "-" + String(d.getDate()).padStart(2, "0");
  }
  function fmtDate(v) {
    if (!v) return "";
    var d = new Date(String(v).length <= 10 ? v + "T12:00:00" : v);
    return isNaN(d) ? String(v) : d.toLocaleDateString(undefined,
      { month: "short", day: "numeric", year: "numeric" });
  }
  function safeUrl(v) {
    var s = String(v || "").trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = "https://" + s;
    try {
      var u = new URL(s);
      return (u.protocol === "http:" || u.protocol === "https:") ? u.href : "";
    } catch (e) { return ""; }
  }
  function loadRaw(id, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem("nexus-app-" + id) || "null");
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function save(id, value) {
    try { localStorage.setItem("nexus-app-" + id, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function download(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function copyText(text, btn) {
    function done(ok) {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = ok ? "Copied ✓" : "Copy failed";
      setTimeout(function () { btn.textContent = old; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); },
        function () { done(fallbackCopy(text)); });
    } else done(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function csvCell(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }
  function toCsv(rows) {
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\n");
  }
  function openApp(id) {
    if (typeof window.NexusOpenApp === "function") window.NexusOpenApp(id);
    else if (id === "messages") location.href = "/messages";
    else location.href = "/#app-" + encodeURIComponent(id);
  }
  function bindOpen(root) {
    root.querySelectorAll("[data-nxb-open]").forEach(function (b) {
      b.addEventListener("click", function () { openApp(b.dataset.nxbOpen); });
    });
  }
  /* Secrets never leave through export/search: drop secret-named keys
     at any depth and redact long digit runs / bearer-style strings. */
  var SECRET_KEY = /(pass(word)?|secret|token|api[_-]?key|auth|credential|private|salt|hash|cookie|session|vault)/i;
  function isSecretStorageKey(k) {
    return /password|vault|secret|token|credential/i.test(k);
  }
  function scrub(value, depth) {
    depth = depth || 0;
    if (depth > 6) return "[…]";
    if (Array.isArray(value)) return value.slice(0, 500).map(function (v) {
      return scrub(v, depth + 1);
    });
    if (value && typeof value === "object") {
      var out = {};
      Object.keys(value).forEach(function (k) {
        if (!SECRET_KEY.test(k)) out[k] = scrub(value[k], depth + 1);
      });
      return out;
    }
    if (typeof value === "string") {
      return value
        .replace(/\b(?:\d[ -]?){12,18}\d\b/g, "[redacted number]")
        .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
        .slice(0, 20000);
    }
    return value;
  }
  function localAppData() {
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf("nexus-app-") !== 0 || isSecretStorageKey(k)) continue;
        var raw = localStorage.getItem(k), parsed = raw;
        try { parsed = JSON.parse(raw); } catch (e) {}
        out[k] = scrub(parsed);
      }
    } catch (e) {}
    return out;
  }

  /* ---------------- styles (nxb- only, 44px targets) ---------------- */
  function injectStyle() {
    if (document.getElementById("nxb-style")) return;
    var st = document.createElement("style");
    st.id = "nxb-style";
    st.textContent = [
      ".nxb-wrap{display:grid;gap:14px}",
      ".nxb-card{border:1px solid #e4e0f7;border-radius:18px;background:#fff;padding:16px;display:grid;gap:10px;min-width:0}",
      ".nxb-card h3{margin:0;font-size:17px}.nxb-card h4{margin:4px 0 0;font-size:14px}",
      ".nxb-note{color:#6b7099;font-size:13px;line-height:1.55;margin:0;overflow-wrap:anywhere}",
      ".nxb-status{font-size:13px;line-height:1.5;margin:0;min-height:20px;color:#4c2bb3;overflow-wrap:anywhere}",
      ".nxb-status.nxb-err{color:#b42318;font-weight:700}",
      ".nxb-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}",
      ".nxb-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}",
      ".nxb-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}",
      ".nxb-stat{border:1px solid #e4e0f7;border-radius:16px;background:#fff;padding:14px;display:grid;gap:2px}",
      ".nxb-stat b{font-size:24px;line-height:1.1}.nxb-stat span{color:#6b7099;font-size:12.5px}",
      ".nxb-form{display:grid;gap:10px}.nxb-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}",
      ".nxb-row>*{min-width:0}.nxb-grow{flex:1 1 180px}",
      ".nxb-field{display:grid;gap:5px;font-size:13px;font-weight:700;color:#3c4066;min-width:0}",
      ".nxb-field span{font-weight:700}",
      ".nxb-input,.nxb-select,.nxb-area{box-sizing:border-box;width:100%;min-height:44px;padding:11px 13px;border-radius:13px;border:1px solid #ddd6fe;background:#fff;color:#23264a;font:inherit;font-weight:400;outline:none}",
      ".nxb-area{min-height:88px;resize:vertical;line-height:1.5}",
      ".nxb-input:focus,.nxb-select:focus,.nxb-area:focus{border-color:#6d4bd8;box-shadow:0 0 0 3px rgba(109,75,216,.16)}",
      ".nxb-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:10px 17px;border:0;border-radius:999px;cursor:pointer;text-decoration:none;background:linear-gradient(135deg,var(--g1,#6d4bd8),var(--g2,#38c6d8));color:#fff;font:inherit;font-weight:750;text-align:center}",
      ".nxb-btn.ghost{background:#ece9fb;color:#4c2bb3}.nxb-btn.danger{background:#fdecea;color:#b42318}",
      ".nxb-btn.small{min-height:44px;padding:8px 13px;font-size:13.5px}",
      ".nxb-btn:focus-visible,.nxb-chip:focus-visible,.nxb-check:focus-visible{outline:3px solid rgba(109,75,216,.45);outline-offset:2px}",
      ".nxb-chip{display:inline-flex;align-items:center;min-height:44px;padding:8px 15px;border:1px solid #ddd6fe;border-radius:999px;background:#fff;color:#3c4066;font:inherit;font-weight:700;cursor:pointer}",
      ".nxb-chip.on{background:#6d4bd8;border-color:#6d4bd8;color:#fff}",
      ".nxb-check{display:flex;gap:10px;align-items:center;min-height:44px;padding:6px 2px;font-size:14px;cursor:pointer}",
      ".nxb-check input{width:22px;height:22px;flex:0 0 auto;accent-color:#6d4bd8}",
      ".nxb-list{display:grid;gap:9px}",
      ".nxb-item{display:flex;gap:12px;align-items:flex-start;border:1px solid #e4e0f7;border-radius:15px;background:#fff;padding:13px 15px;min-width:0}",
      ".nxb-item>div{flex:1;min-width:0;display:grid;gap:3px}",
      ".nxb-item strong{overflow-wrap:anywhere}.nxb-item span{color:#6b7099;font-size:13px;line-height:1.45;overflow-wrap:anywhere;white-space:pre-wrap}",
      ".nxb-badge{display:inline-flex;align-items:center;min-height:26px;padding:2px 10px;border-radius:999px;background:#ece9fb;color:#4c2bb3;font-size:12px;font-weight:800;width:max-content;max-width:100%}",
      ".nxb-badge.bad{background:#fdecea;color:#b42318}.nxb-badge.good{background:#e6f6ee;color:#0b7a5c}.nxb-badge.warn{background:#fff4e0;color:#9a5b00}",
      ".nxb-bar{display:block;height:10px;border-radius:99px;background:#ece9fb;overflow:hidden;margin-top:5px}",
      ".nxb-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--g1,#6d4bd8),var(--g2,#38c6d8))}",
      ".nxb-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:20px;font-weight:800;letter-spacing:.06em;overflow-wrap:anywhere}",
      ".nxb-pass{border-radius:20px;padding:18px;color:#fff;background:linear-gradient(135deg,#23264a,#6d4bd8);display:grid;gap:8px;min-width:0}",
      ".nxb-pass strong{font-size:19px;overflow-wrap:anywhere}.nxb-pass span{opacity:.88;font-size:13px;overflow-wrap:anywhere}",
      ".nxb-barcode{display:flex;align-items:stretch;gap:0;height:64px;background:#fff;border-radius:10px;padding:8px 10px;overflow:hidden}",
      ".nxb-barcode i{background:#141a3c;display:block;height:100%}.nxb-barcode i.gap{background:transparent}",
      ".nxb-preview{border:1px solid #e4e0f7;border-radius:18px;background:#fff;padding:18px;display:grid;gap:6px;min-width:0}",
      ".nxb-preview h3{margin:0;font-size:23px;overflow-wrap:anywhere}.nxb-preview p{margin:0;color:#555a85;line-height:1.55;overflow-wrap:anywhere;white-space:pre-wrap}",
      ".nxb-adurl{color:#0b7a5c;font-size:13px;overflow-wrap:anywhere}.nxb-adhead{color:#1a56c4;font-size:19px;font-weight:700;overflow-wrap:anywhere}",
      ".nxb-tablewrap{overflow-x:auto;border:1px solid #e4e0f7;border-radius:15px;background:#fff}",
      ".nxb-table{border-collapse:collapse;width:100%;min-width:560px;font-size:13.5px}",
      ".nxb-table th,.nxb-table td{padding:10px 12px;text-align:left;border-top:1px solid #eeeafd;vertical-align:top;overflow-wrap:anywhere}",
      ".nxb-table th{border-top:0;background:#f4f1fd;color:#4c2bb3}",
      ".nxb-file{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 17px;border-radius:999px;background:#ece9fb;color:#4c2bb3;font-weight:750;cursor:pointer;text-align:center}",
      ".nxb-file input{position:absolute;opacity:0;width:1px;height:1px}",
      ".nxb-empty{color:#6b7099;font-size:14px;line-height:1.55;margin:0;padding:6px 2px}",
      "@media(max-width:640px){.nxb-grid,.nxb-grid2{grid-template-columns:1fr}.nxb-item{flex-wrap:wrap}.nxb-row>.nxb-btn{flex:1 1 auto}.nxb-stat b{font-size:20px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  function shell(app, note, inner) {
    injectStyle();
    var g = app.g || ["#6d4bd8", "#38c6d8"];
    return '<div class="nx-mini nxb-root" style="--g1:' + esc(g[0]) + ";--g2:" + esc(g[1]) + '">' +
      '<div class="nx-app-hero"><h2>' + esc(app.title || "Nexus") + "</h2><p>" + esc(note) +
      '</p></div><div class="nxb-wrap">' + inner + "</div></div>";
  }
  function field(label, inner, cls) {
    return '<label class="nxb-field ' + (cls || "") + '"><span>' + esc(label) + "</span>" + inner + "</label>";
  }
  function input(name, value, ph, type, extra) {
    return '<input class="nxb-input" name="' + esc(name) + '" type="' + esc(type || "text") +
      '" value="' + esc(value == null ? "" : value) + '" placeholder="' + esc(ph || "") + '" ' +
      (extra || "") + ">";
  }
  function area(name, value, ph, rows) {
    return '<textarea class="nxb-area" name="' + esc(name) + '" rows="' + (rows || 3) +
      '" placeholder="' + esc(ph || "") + '">' + esc(value || "") + "</textarea>";
  }
  function select(name, options, value) {
    return '<select class="nxb-select" name="' + esc(name) + '">' + options.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? " selected" : "") +
        ">" + esc(l) + "</option>";
    }).join("") + "</select>";
  }
  function statusEl(body) { return body.querySelector("[data-nxb-status]"); }
  function setStatus(body, msg, isErr) {
    var el = statusEl(body);
    if (el) { el.textContent = msg || ""; el.classList.toggle("nxb-err", !!isErr); }
  }
  function formValues(form) {
    var out = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name) out[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    return out;
  }

  /* ================= Account ================= */
  function accountPrefs() {
    var raw = loadRaw("account", {});
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) raw = {};
    var ext = loadRaw("extensions", {});
    if (!ext || typeof ext !== "object" || Array.isArray(ext)) ext = {};
    return {
      preferredName: String(raw.preferredName || ""),
      compact: raw.compact != null ? !!raw.compact : !!ext.compact,
      holiday: raw.holiday != null ? !!raw.holiday : ext.holiday !== false,
      doodle: raw.doodle != null ? !!raw.doodle : ext.doodle !== false,
      reduceMotion: !!raw.reduceMotion,
      confirmLogout: raw.confirmLogout !== false
    };
  }
  function buildAccount(body, app) {
    var prefs = accountPrefs();
    body.innerHTML = shell(app,
      "Your real Nexus session and Messages account, checked live. Preferences and exports stay in this browser.",
      '<div class="nxb-grid2"><section class="nxb-card"><h3>Nexus session</h3>' +
      '<div data-nxb-session><p class="nxb-note">Checking /api/me…</p></div></section>' +
      '<section class="nxb-card"><h3>Nexus Messages account</h3>' +
      '<div data-nxb-messages><p class="nxb-note">Checking /api/messages/me…</p></div></section></div>' +
      '<section class="nxb-card"><h3>Preferences (this browser)</h3><form class="nxb-form" data-nxb-prefs>' +
      field("Preferred name (local label only)", input("preferredName", prefs.preferredName, "e.g. Murali", "text", 'maxlength="40" autocomplete="nickname"')) +
      '<label class="nxb-check"><input type="checkbox" name="compact"' + (prefs.compact ? " checked" : "") + '> Compact launcher</label>' +
      '<label class="nxb-check"><input type="checkbox" name="holiday"' + (prefs.holiday ? " checked" : "") + '> Holiday theme</label>' +
      '<label class="nxb-check"><input type="checkbox" name="doodle"' + (prefs.doodle ? " checked" : "") + '> Holiday doodle</label>' +
      '<label class="nxb-check"><input type="checkbox" name="reduceMotion"' + (prefs.reduceMotion ? " checked" : "") + '> Reduce motion in these apps</label>' +
      '<label class="nxb-check"><input type="checkbox" name="confirmLogout"' + (prefs.confirmLogout ? " checked" : "") + '> Ask before signing out</label>' +
      '<div class="nxb-row"><button class="nxb-btn" type="submit">Save preferences</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-refresh>Refresh account</button></div></form>' +
      '<p class="nxb-note">Compact launcher applies now. Holiday/doodle choices are saved to the same preference the theme code reads. Your preferred name here does not rename your Messages account.</p></section>' +
      '<section class="nxb-card"><h3>Your data</h3>' +
      '<p class="nxb-note">Export downloads this browser\'s nexus-app-* data as JSON. Passwords vault, secrets, tokens and session data are excluded, and long numbers are redacted.</p>' +
      '<div class="nxb-row"><button class="nxb-btn" type="button" data-nxb-export>Export my data (JSON)</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-open="storage">Storage</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-open="passwords">Passwords vault</button></div></section>' +
      '<section class="nxb-card"><h3>Sign in / out</h3>' +
      '<p class="nxb-note">Nexus sign-in is an optional display name — no site password. Messages keeps its own username + password account. Signing out below ends the Nexus session only; Messages stays signed in until you sign out inside Messages.</p>' +
      '<div class="nxb-row"><a class="nxb-btn" href="/signin?returnTo=%2F">Sign in to Nexus</a>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-open="messages">Open Messages</button>' +
      '<button class="nxb-btn danger" type="button" data-nxb-logout>Sign out of Nexus</button></div></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    bindOpen(body);

    function fetchJson(url) {
      return fetch(url, { credentials: "same-origin", cache: "no-store" })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error(d.error || ("HTTP " + r.status));
            return d;
          });
        });
    }
    function refresh() {
      var sBox = body.querySelector("[data-nxb-session]"),
          mBox = body.querySelector("[data-nxb-messages]");
      sBox.innerHTML = '<p class="nxb-note">Checking /api/me…</p>';
      mBox.innerHTML = '<p class="nxb-note">Checking /api/messages/me…</p>';
      fetchJson("/api/me").then(function (d) {
        var f = d.features || {}, ai = [];
        if (f.geminiConfigured) ai.push("Gemini");
        if (f.openaiConfigured) ai.push("OpenAI");
        if (f.museConfigured) ai.push("Muse");
        if (f.groqConfigured) ai.push("Groq");
        sBox.innerHTML =
          '<p style="margin:0"><span class="nxb-badge ' + (d.guest ? "warn" : "good") + '">' +
          (d.guest ? "Guest mode" : "Signed in") + '</span></p>' +
          '<p class="nxb-note"><strong style="color:#23264a;font-size:16px">' + esc(d.name || "Guest") +
          "</strong>" + (d.admin ? " · admin unlocked" : "") + "<br>Guest mode on this server: " +
          (d.guestMode ? "on" : "off") + (ai.length ? "<br>AI providers configured: " + esc(ai.join(", ")) : "") +
          "</p>" +
          (d.guest
            ? '<div class="nxb-row"><a class="nxb-btn small" href="/signin?returnTo=%2F">Sign in with a display name</a></div>'
            : '<p class="nxb-note">Model picker and account name are unlocked for this session.</p>');
      }).catch(function (e) {
        sBox.innerHTML = '<p class="nxb-note">Could not check your Nexus session (' + esc(e.message) +
          '). <a href="/signin?returnTo=%2F">Open sign-in</a></p>';
      });
      fetchJson("/api/messages/me").then(function (d) {
        var u = d.user;
        if (!u) {
          mBox.innerHTML = '<p style="margin:0"><span class="nxb-badge warn">Not signed in</span></p>' +
            '<p class="nxb-note">Create a Messages username to text and call other Nexus users. Sign-in lands you in Messages.</p>' +
            '<div class="nxb-row"><button class="nxb-btn small" type="button" data-nxb-open="messages">Sign in / create account in Messages</button></div>';
        } else {
          mBox.innerHTML =
            '<p style="margin:0"><span class="nxb-badge ' + (d.guest ? "warn" : "good") + '">' +
            (d.guest ? "Guest room visitor" : "Signed in") + "</span>" +
            (u.online ? ' <span class="nxb-badge good">Online</span>' : "") + "</p>" +
            '<p class="nxb-note"><strong style="color:#23264a;font-size:16px">' +
            esc(u.displayName || u.username || "Messages user") + "</strong>" +
            (u.username ? " · @" + esc(u.username) : "") +
            (u.createdAt ? "<br>Account created " + esc(fmtDate(u.createdAt)) : "") +
            (u.lastSeenAt ? "<br>Last seen " + esc(new Date(u.lastSeenAt).toLocaleString()) : "") +
            (u.discoverable != null ? "<br>Discoverable by username: " + (u.discoverable ? "yes" : "no") : "") +
            "</p>" + (d.note ? '<p class="nxb-note">' + esc(d.note) + "</p>" : "") +
            '<div class="nxb-row"><button class="nxb-btn small" type="button" data-nxb-open="messages">Open Messages</button></div>';
        }
        bindOpen(mBox);
      }).catch(function (e) {
        mBox.innerHTML = '<p class="nxb-note">Could not check your Messages account (' + esc(e.message) + ").</p>" +
          '<div class="nxb-row"><button class="nxb-btn small" type="button" data-nxb-open="messages">Open Messages</button></div>';
        bindOpen(mBox);
      });
    }
    refresh();
    body.querySelector("[data-nxb-refresh]").addEventListener("click", refresh);
    body.querySelector("[data-nxb-prefs]").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(e.target);
      prefs = {
        preferredName: String(v.preferredName || "").trim().slice(0, 40),
        compact: !!v.compact, holiday: !!v.holiday, doodle: !!v.doodle,
        reduceMotion: !!v.reduceMotion, confirmLogout: !!v.confirmLogout
      };
      var ok = save("account", prefs);
      var ext = loadRaw("extensions", {});
      if (!ext || typeof ext !== "object" || Array.isArray(ext)) ext = {};
      ext.compact = prefs.compact; ext.holiday = prefs.holiday; ext.doodle = prefs.doodle;
      save("extensions", ext);
      document.body.classList.toggle("nx-compact-launcher", prefs.compact);
      setStatus(body, ok ? "Preferences saved in this browser." :
        "Could not save — browser storage is full or blocked.", !ok);
    });
    body.querySelector("[data-nxb-export]").addEventListener("click", function () {
      var data = localAppData();
      download("nexus-my-data.json", JSON.stringify({
        app: "Nexus", exportedAt: new Date().toISOString(),
        note: "Local nexus-app-* data from this browser. Passwords vault, secrets, tokens and session data excluded; long numbers redacted.",
        keys: data
      }, null, 2), "application/json");
      setStatus(body, "Exported " + Object.keys(data).length +
        " local data sets. Vault/secrets were not included.");
    });
    body.querySelector("[data-nxb-logout]").addEventListener("click", function () {
      if (prefs.confirmLogout &&
          !window.confirm("Sign out of your Nexus session? Messages stays signed in.")) return;
      setStatus(body, "Signing out…");
      fetch("/api/logout", { method: "POST", credentials: "same-origin" })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          setStatus(body, "Signed out of Nexus. Guest mode may still let you search and use AI. Messages was not signed out.");
          refresh();
        })
        .catch(function (e) { setStatus(body, "Sign-out failed (" + e.message + ").", true); });
    });
  }

  /* ================= Meet ================= */
  function meetState() {
    var raw = loadRaw("meet", {});
    if (Array.isArray(raw)) raw = { recent: raw };
    if (!raw || typeof raw !== "object") raw = {};
    var recent = Array.isArray(raw.recent) ? raw.recent : [];
    return {
      recent: recent.filter(function (r) { return r && r.code; }).slice(0, 20).map(function (r) {
        return { code: String(r.code), title: String(r.title || ""),
          at: r.at || "", role: String(r.role || "joined") };
      })
    };
  }
  function meetCode() {
    var letters = "abcdefghjkmnpqrstuvwxyz", parts = [3, 4, 3];
    return parts.map(function (n) {
      var s = "";
      for (var i = 0; i < n; i++) {
        var r = (window.crypto && crypto.getRandomValues)
          ? crypto.getRandomValues(new Uint8Array(1))[0] % letters.length
          : Math.floor(Math.random() * letters.length);
        s += letters[r];
      }
      return s;
    }).join("-");
  }
  function normMeetCode(v) {
    return String(v || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "")
      .replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  }
  function calendarEvents() {
    var raw = loadRaw("calendar", []);
    if (raw && !Array.isArray(raw) && Array.isArray(raw.events)) raw = raw.events;
    return Array.isArray(raw) ? raw.filter(function (e) { return e && e.date; }) : [];
  }
  function buildMeet(body, app) {
    var state = meetState();
    var current = "";
    body.innerHTML = shell(app,
      "Meeting codes, invites and scheduling here — the actual voice/video call runs in Nexus Messages.",
      '<section class="nxb-card"><h3>Start or join</h3>' +
      '<p class="nxb-note">A Meet code is your meeting label/invite reference. Nexus calls are person-to-person or group calls inside Messages (WebRTC, camera-on supported) — there is no separate Meet server room, so share the code, then start the call in Messages.</p>' +
      '<div class="nxb-row"><button class="nxb-btn" type="button" data-nxb-new>New meeting code</button>' +
      '<span class="nxb-code" data-nxb-current aria-live="polite"></span></div>' +
      '<form class="nxb-form" data-nxb-join><div class="nxb-row">' +
      '<div class="nxb-grow">' + field("Join with a code", input("code", "", "abc-defg-hij", "text", 'autocomplete="off" autocapitalize="none"')) + "</div>" +
      '<div class="nxb-grow">' + field("Meeting title (optional)", input("title", "", "e.g. Project catch-up")) + "</div></div>" +
      '<div class="nxb-row"><button class="nxb-btn" type="submit">Join — open Messages call</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-copy>Copy invite</button></div></form></section>' +
      '<section class="nxb-card"><h3>Schedule a meeting</h3>' +
      '<form class="nxb-form" data-nxb-schedule><div class="nxb-grid">' +
      field("Title", input("title", "", "Meeting title", "text", "required")) +
      field("Date", input("date", todayKey(), "", "date", "required")) +
      field("Time", input("time", "", "", "time")) +
      field("Guests (usernames/names)", input("guests", "", "e.g. @friend")) +
      "</div>" + field("Notes", area("notes", "", "Agenda (optional)", 2)) +
      '<div class="nxb-row"><button class="nxb-btn" type="submit">Add to Calendar</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-open="calendar">Open Calendar</button></div></form>' +
      '<div data-nxb-scheduled></div></section>' +
      '<section class="nxb-card"><h3>Recent meetings</h3><div class="nxb-list" data-nxb-recent></div>' +
      '<div class="nxb-row"><button class="nxb-btn ghost small" type="button" data-nxb-clear>Clear recent</button></div></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    bindOpen(body);
    var codeInput = body.querySelector('[name="code"]'),
        titleInput = body.querySelector('[data-nxb-join] [name="title"]'),
        currentEl = body.querySelector("[data-nxb-current]");

    function inviteText(code, title) {
      return "Join my Nexus meeting" + (title ? " “" + title + "”" : "") +
        "\nMeet code: " + code + "\nOpen Nexus Messages to call: " +
        location.origin + "/messages\n(In Messages, start a voice call, then tap Camera on for video.)";
    }
    function remember(code, title, role) {
      state.recent = [{ code: code, title: title || "", at: new Date().toISOString(), role: role }]
        .concat(state.recent.filter(function (r) { return r.code !== code; })).slice(0, 20);
      save("meet", state); renderRecent();
    }
    function setCurrent(code, title) {
      current = code; codeInput.value = code;
      if (title) titleInput.value = title;
      currentEl.textContent = code;
    }
    function renderRecent() {
      var box = body.querySelector("[data-nxb-recent]");
      box.innerHTML = state.recent.length ? state.recent.map(function (r, i) {
        return '<div class="nxb-item"><div><strong>' + esc(r.title || "Nexus meeting") +
          '</strong><span class="nxb-code" style="font-size:15px">' + esc(r.code) + "</span><span>" +
          esc(r.role) + (r.at ? " · " + esc(new Date(r.at).toLocaleString()) : "") +
          '</span></div><div class="nxb-row"><button class="nxb-btn ghost small" type="button" data-rejoin="' + i +
          '">Rejoin</button><button class="nxb-btn ghost small" type="button" data-copy-recent="' + i +
          '">Copy invite</button><button class="nxb-btn danger small" type="button" data-del-recent="' + i +
          '">Remove</button></div></div>';
      }).join("") : '<p class="nxb-empty">No recent meetings yet. Create a code or join with one.</p>';
      box.querySelectorAll("[data-rejoin]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = state.recent[Number(b.dataset.rejoin)];
          setCurrent(r.code, r.title); remember(r.code, r.title, "rejoined");
          setStatus(body, "Opening Messages — start the call there. Code: " + r.code);
          openApp("messages");
        });
      });
      box.querySelectorAll("[data-copy-recent]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = state.recent[Number(b.dataset.copyRecent)];
          copyText(inviteText(r.code, r.title), b);
        });
      });
      box.querySelectorAll("[data-del-recent]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.recent.splice(Number(b.dataset.delRecent), 1);
          save("meet", state); renderRecent();
        });
      });
    }
    function renderScheduled() {
      var meets = calendarEvents().filter(function (e) {
        return e.meetCode || /Nexus Meet/i.test(e.place || "");
      }).filter(function (e) { return e.date >= todayKey(); })
        .sort(function (a, b) {
          return (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""));
        }).slice(0, 8);
      body.querySelector("[data-nxb-scheduled]").innerHTML = meets.length
        ? '<h4>Upcoming scheduled</h4><div class="nxb-list">' + meets.map(function (e) {
            return '<div class="nxb-item"><div><strong>' + esc(e.title || "Meeting") +
              "</strong><span>" + esc(fmtDate(e.date) + (e.time ? " · " + e.time : "") +
              (e.meetCode ? " · code " + e.meetCode : "") +
              (e.guests ? " · " + e.guests : "")) + "</span></div></div>";
          }).join("") + "</div>"
        : '<p class="nxb-empty">Nothing scheduled yet — meetings you add appear in Calendar too.</p>';
    }
    body.querySelector("[data-nxb-new]").addEventListener("click", function () {
      var code = meetCode();
      setCurrent(code, titleInput.value.trim());
      remember(code, titleInput.value.trim(), "created");
      setStatus(body, "New code " + code + " — copy the invite, then start the call in Messages.");
    });
    body.querySelector("[data-nxb-copy]").addEventListener("click", function () {
      var code = normMeetCode(codeInput.value) || current;
      if (!code) { setStatus(body, "Create or type a meeting code first.", true); return; }
      setCurrent(code, titleInput.value.trim());
      copyText(inviteText(code, titleInput.value.trim()), this);
    });
    body.querySelector("[data-nxb-join]").addEventListener("submit", function (e) {
      e.preventDefault();
      var code = normMeetCode(codeInput.value);
      if (code.length < 5) {
        setStatus(body, "Type a valid meeting code (at least 5 characters), or tap New meeting code.", true);
        return;
      }
      setCurrent(code, titleInput.value.trim());
      remember(code, titleInput.value.trim(), "joined");
      setStatus(body, "Opening Messages — pick the person/group and start a voice or video call. Code: " + code);
      openApp("messages");
    });
    body.querySelector("[data-nxb-schedule]").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(e.target);
      if (!String(v.title || "").trim() || !v.date) {
        setStatus(body, "Give the meeting a title and date.", true); return;
      }
      var code = normMeetCode(codeInput.value) || current || meetCode();
      var events = calendarEvents();
      events.push({
        id: uid(), date: v.date, title: String(v.title).trim(), time: v.time || "",
        place: "Nexus Meet · " + code, meetCode: code,
        guests: String(v.guests || "").trim(), notes: String(v.notes || "").trim()
      });
      if (!save("calendar", events)) {
        setStatus(body, "Could not save to Calendar — browser storage is full or blocked.", true);
        return;
      }
      setCurrent(code, String(v.title).trim());
      remember(code, String(v.title).trim(), "scheduled");
      e.target.reset();
      e.target.elements.date.value = todayKey();
      renderScheduled();
      setStatus(body, "Scheduled “" + String(v.title).trim() + "” for " + fmtDate(v.date) +
        " in Calendar. Code: " + code);
    });
    body.querySelector("[data-nxb-clear]").addEventListener("click", function () {
      state.recent = []; save("meet", state); renderRecent();
      setStatus(body, "Recent meetings cleared from this browser.");
    });
    renderRecent(); renderScheduled();
  }

  /* ================= Wallet ================= */
  function hasFullCardNumber(text) {
    var groups = String(text || "").match(/\d[\d -]{11,}\d/g) || [];
    return groups.some(function (g) { return g.replace(/\D/g, "").length >= 13; });
  }
  function cleanPass(p) {
    if (!p || typeof p !== "object") return null;
    var type = ["card", "pass", "ticket", "loyalty", "id", "other"].indexOf(p.type) >= 0
      ? p.type : "pass";
    var name = String(p.name || "").trim().slice(0, 80);
    if (!name || hasFullCardNumber(name) || hasFullCardNumber(p.note)) return null;
    var last4 = String(p.last4 || "").replace(/\D/g, "");
    if (last4 && last4.length !== 4) return null;
    var code = String(p.code || "").trim().slice(0, 120);
    if (type === "card" && code.replace(/\D/g, "").length >= 13) return null;
    return {
      id: String(p.id || uid()), type: type, name: name,
      holder: String(p.holder || "").trim().slice(0, 60),
      last4: last4, code: code,
      expiry: String(p.expiry || "").slice(0, 10),
      note: String(p.note || "").trim().slice(0, 240),
      color: /^#[0-9a-f]{6}$/i.test(p.color || "") ? p.color : "#6d4bd8"
    };
  }
  function walletState() {
    var raw = loadRaw("wallet", []);
    var list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.passes) ? raw.passes : []);
    var passes = list.map(function (p) {
      if (p && (p.detail != null) && p.last4 == null && p.code == null) {
        /* old list-app shape {name, detail}: keep only a trailing last-4 */
        var detail = String(p.detail || "");
        var m = detail.match(/(?:\*{2,}|••+|last\s*4[:\s]*|ending\s*)(\d{4})\b/i) ||
          detail.match(/^\s*(\d{4})\s*$/);
        return cleanPass({ name: p.name, type: "card", last4: m ? m[1] : "",
          note: hasFullCardNumber(detail) ? "" : detail.replace(/\b\d{5,}\b/g, "•••") });
      }
      return cleanPass(p);
    }).filter(Boolean);
    return { passes: passes };
  }
  function barcodeHtml(code) {
    var seed = String(code || "NEXUS"), bars = "";
    for (var i = 0; i < 42; i++) {
      var c = seed.charCodeAt(i % seed.length) + i * 7;
      bars += '<i style="width:' + (1 + (c % 4)) + 'px"></i><i class="gap" style="width:' +
        (1 + ((c >> 2) % 3)) + 'px"></i>';
    }
    return '<div class="nxb-barcode" aria-hidden="true">' + bars + "</div>";
  }
  function buildWallet(body, app) {
    var state = walletState(), editingId = "", filter = "all", query = "";
    save("wallet", state); /* persist migration (old shapes / stripped numbers) */
    body.innerHTML = shell(app,
      "Passes and card reminders — last 4 digits only. Nexus never stores a full card number and does not process payments.",
      '<section class="nxb-card"><h3 data-nxb-formtitle>Add a pass</h3>' +
      '<form class="nxb-form" data-nxb-form><div class="nxb-grid">' +
      field("Name", input("name", "", "e.g. Library card", "text", "required maxlength=\"80\"")) +
      field("Type", select("type", [["pass", "Pass"], ["card", "Card (last 4 only)"],
        ["ticket", "Ticket"], ["loyalty", "Loyalty"], ["id", "ID"], ["other", "Other"]], "pass")) +
      field("Last 4 digits (cards)", input("last4", "", "1234", "text",
        'inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{0,4}"')) +
      field("Holder / member name", input("holder", "", "Name on pass")) +
      field("Barcode / member code", input("code", "", "Code shown on the pass", "text", 'autocomplete="off"')) +
      field("Expiry", input("expiry", "", "", "date")) +
      field("Color", '<input class="nxb-input" name="color" type="color" value="#6d4bd8" style="padding:4px">') +
      "</div>" + field("Note", area("note", "", "Anything helpful — never a full card number, PIN or CVV", 2)) +
      '<div class="nxb-row"><button class="nxb-btn" type="submit" data-nxb-submit>Add pass</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-cancel hidden>Cancel edit</button></div></form>' +
      '<p class="nxb-note">Full card numbers (13+ digits) are rejected and never saved. The barcode below is a visual reminder from your code — it may not scan at a till; keep the original pass handy.</p></section>' +
      '<section class="nxb-card"><div class="nxb-row"><div class="nxb-grow">' +
      field("Search passes", input("q", "", "Search name, holder, code…", "search")) + "</div>" +
      '<div class="nxb-grow">' + field("Show", select("filter",
        [["all", "All"], ["card", "Cards"], ["pass", "Passes"], ["ticket", "Tickets"],
         ["loyalty", "Loyalty"], ["id", "IDs"], ["other", "Other"]], "all")) + "</div></div>" +
      '<div class="nxb-grid" data-nxb-list></div>' +
      '<div class="nxb-row"><button class="nxb-btn ghost" type="button" data-nxb-export>Export passes (JSON)</button>' +
      '<label class="nxb-file">Import passes<input type="file" accept="application/json,.json" data-nxb-import></label></div></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    var form = body.querySelector("[data-nxb-form]");

    function persist() { return save("wallet", state); }
    function render() {
      var rows = state.passes.filter(function (p) {
        if (filter !== "all" && p.type !== filter) return false;
        if (!query) return true;
        return (p.name + " " + p.holder + " " + p.code + " " + p.last4 + " " + p.note)
          .toLowerCase().indexOf(query) !== -1;
      });
      body.querySelector("[data-nxb-list]").innerHTML = rows.length ? rows.map(function (p) {
        return '<article class="nxb-pass" style="background:linear-gradient(135deg,#23264a,' +
          esc(p.color) + ')"><span>' + esc(p.type.toUpperCase()) +
          (p.expiry ? " · expires " + esc(fmtDate(p.expiry)) : "") + "</span><strong>" +
          esc(p.name) + "</strong>" +
          (p.last4 ? '<span class="nxb-code" style="font-size:16px">•••• ' + esc(p.last4) + "</span>" : "") +
          (p.holder ? "<span>" + esc(p.holder) + "</span>" : "") +
          (p.code ? barcodeHtml(p.code) + '<span class="nxb-code" style="font-size:14px">' +
            esc(p.code) + "</span>" : "") +
          (p.note ? "<span>" + esc(p.note) + "</span>" : "") +
          '<div class="nxb-row"><button class="nxb-btn ghost small" type="button" data-edit="' +
          esc(p.id) + '">Edit</button>' +
          (p.code ? '<button class="nxb-btn ghost small" type="button" data-copy-code="' +
            esc(p.id) + '">Copy code</button>' : "") +
          '<button class="nxb-btn danger small" type="button" data-del="' + esc(p.id) +
          '">Delete</button></div></article>';
      }).join("") : '<p class="nxb-empty">' +
        (state.passes.length ? "No pass matches that search/filter."
          : "No passes yet. Add your first pass above — last 4 digits only for cards.") + "</p>";
      body.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = state.passes.find(function (x) { return x.id === b.dataset.edit; });
          if (!p) return;
          editingId = p.id;
          ["name", "type", "last4", "holder", "code", "expiry", "color", "note"]
            .forEach(function (k) { form.elements[k].value = p[k] || ""; });
          body.querySelector("[data-nxb-formtitle]").textContent = "Edit pass";
          body.querySelector("[data-nxb-submit]").textContent = "Save pass";
          body.querySelector("[data-nxb-cancel]").hidden = false;
          form.elements.name.focus();
        });
      });
      body.querySelectorAll("[data-copy-code]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = state.passes.find(function (x) { return x.id === b.dataset.copyCode; });
          if (p) copyText(p.code, b);
        });
      });
      body.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.passes = state.passes.filter(function (x) { return x.id !== b.dataset.del; });
          persist(); render(); setStatus(body, "Pass deleted from this browser.");
        });
      });
    }
    function resetForm() {
      editingId = ""; form.reset(); form.elements.color.value = "#6d4bd8";
      body.querySelector("[data-nxb-formtitle]").textContent = "Add a pass";
      body.querySelector("[data-nxb-submit]").textContent = "Add pass";
      body.querySelector("[data-nxb-cancel]").hidden = true;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(form);
      if (hasFullCardNumber(v.name) || hasFullCardNumber(v.note) ||
          hasFullCardNumber(v.holder) ||
          (v.type === "card" && String(v.code || "").replace(/\D/g, "").length >= 13)) {
        setStatus(body, "That looks like a full card number — it was NOT saved. Enter only the last 4 digits.", true);
        return;
      }
      if (String(v.last4 || "").trim() && !/^\d{4}$/.test(String(v.last4).trim())) {
        setStatus(body, "Last 4 must be exactly 4 digits (or blank).", true); return;
      }
      var pass = cleanPass(Object.assign({}, v, { id: editingId || uid() }));
      if (!pass) { setStatus(body, "Give the pass a name, with last-4 only for cards.", true); return; }
      if (editingId) {
        state.passes = state.passes.map(function (p) { return p.id === editingId ? pass : p; });
      } else state.passes.unshift(pass);
      if (!persist()) { setStatus(body, "Could not save — browser storage is full or blocked.", true); return; }
      resetForm(); render();
      setStatus(body, "Saved “" + pass.name + "” in this browser.");
    });
    body.querySelector("[data-nxb-cancel]").addEventListener("click", resetForm);
    body.querySelector('[name="q"]').addEventListener("input", function () {
      query = this.value.trim().toLowerCase(); render();
    });
    body.querySelector('[name="filter"]').addEventListener("change", function () {
      filter = this.value; render();
    });
    body.querySelector("[data-nxb-export]").addEventListener("click", function () {
      download("nexus-wallet-passes.json", JSON.stringify({
        app: "Nexus Wallet", exportedAt: new Date().toISOString(),
        note: "Last-4 only. No full card numbers are stored or exported.",
        passes: state.passes
      }, null, 2), "application/json");
      setStatus(body, "Exported " + state.passes.length + " passes.");
    });
    body.querySelector("[data-nxb-import]").addEventListener("change", function () {
      var f = this.files && this.files[0]; this.value = "";
      if (!f) return;
      var read = f.text ? f.text() : new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.onerror = reject;
        reader.readAsText(f);
      });
      read.then(function (text) {
        var data = JSON.parse(text);
        var list = Array.isArray(data) ? data : (data.passes || []);
        var added = 0, rejected = 0;
        list.forEach(function (raw) {
          var p = cleanPass(Object.assign({}, raw, { id: uid() }));
          if (!p) { rejected++; return; }
          state.passes.unshift(p); added++;
        });
        persist(); render();
        setStatus(body, "Imported " + added + " passes" +
          (rejected ? "; rejected " + rejected + " (full card number or invalid)" : "") + ".",
          rejected > 0 && added === 0);
      }).catch(function () {
        setStatus(body, "That file was not a valid Nexus Wallet JSON export.", true);
      });
    });
    render();
  }

  /* ================= Classroom ================= */
  function classroomState() {
    var raw = loadRaw("classroom", {});
    var state = { classes: [], assignments: [], announcements: [], grades: [] };
    if (Array.isArray(raw)) {
      /* old list-app shape [{title, detail}] */
      state.assignments = raw.filter(function (r) { return r && r.title; }).map(function (r) {
        return { id: uid(), title: String(r.title), classId: "",
          className: String(r.detail || ""), due: "", status: "open",
          points: "", notes: "" };
      });
      return state;
    }
    if (!raw || typeof raw !== "object") return state;
    state.classes = (Array.isArray(raw.classes) ? raw.classes : [])
      .filter(function (c) { return c && c.name; }).map(function (c) {
        return { id: String(c.id || uid()), name: String(c.name),
          teacher: String(c.teacher || ""), room: String(c.room || "") };
      });
    state.assignments = (Array.isArray(raw.assignments) ? raw.assignments : [])
      .filter(function (a) { return a && a.title; }).map(function (a) {
        return { id: String(a.id || uid()), title: String(a.title),
          classId: String(a.classId || ""), className: String(a.className || ""),
          due: String(a.due || ""), status: a.status === "done" ? "done" : "open",
          points: a.points == null ? "" : String(a.points), notes: String(a.notes || "") };
      });
    state.announcements = (Array.isArray(raw.announcements) ? raw.announcements : [])
      .filter(function (a) { return a && a.title; }).map(function (a) {
        return { id: String(a.id || uid()), title: String(a.title),
          body: String(a.body || ""), classId: String(a.classId || ""),
          date: String(a.date || todayKey()) };
      });
    state.grades = (Array.isArray(raw.grades) ? raw.grades : [])
      .filter(function (g) { return g && g.title; }).map(function (g) {
        return { id: String(g.id || uid()), title: String(g.title),
          classId: String(g.classId || ""), score: num(g.score), max: num(g.max, 100) || 100,
          date: String(g.date || "") };
      });
    return state;
  }
  function buildClassroom(body, app) {
    var state = classroomState();
    var classFilter = "all", statusFilter = "all", query = "", editingId = "";
    body.innerHTML = shell(app,
      "Classes, assignments, announcements and grades saved in this browser. Overdue work is flagged automatically.",
      '<div class="nxb-stats" data-nxb-stats></div>' +
      '<section class="nxb-card"><h3>Filter</h3><div class="nxb-row">' +
      '<div class="nxb-grow">' + field("Search", input("q", "", "Search work, classes…", "search")) + "</div>" +
      '<div class="nxb-grow">' + field("Class", '<select class="nxb-select" name="classFilter"></select>') + "</div>" +
      '<div class="nxb-grow">' + field("Status", select("statusFilter",
        [["all", "All"], ["open", "Open"], ["overdue", "Overdue"], ["done", "Done"]], "all")) +
      "</div></div></section>" +
      '<div class="nxb-grid2"><section class="nxb-card"><h3>Classes</h3>' +
      '<form class="nxb-form" data-nxb-class-form><div class="nxb-grid">' +
      field("Class name", input("name", "", "e.g. Algebra", "text", "required")) +
      field("Teacher", input("teacher", "", "Teacher (optional)")) +
      field("Room / period", input("room", "", "e.g. Room 12")) + "</div>" +
      '<div class="nxb-row"><button class="nxb-btn" type="submit">Add class</button></div></form>' +
      '<div class="nxb-list" data-nxb-classes></div></section>' +
      '<section class="nxb-card"><h3 data-nxb-assign-title>Add assignment</h3>' +
      '<form class="nxb-form" data-nxb-assign-form>' +
      field("Assignment", input("title", "", "e.g. Chapter 4 problems", "text", "required")) +
      '<div class="nxb-grid"><div data-nxb-assign-class></div>' +
      field("Due date", input("due", "", "", "date")) +
      field("Points", input("points", "", "100", "number", 'min="0" step="any"')) +
      field("Status", select("status", [["open", "Open"], ["done", "Done"]], "open")) + "</div>" +
      field("Notes", area("notes", "", "Instructions (optional)", 2)) +
      '<div class="nxb-row"><button class="nxb-btn" type="submit" data-nxb-assign-submit>Add assignment</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-assign-cancel hidden>Cancel edit</button></div></form></section></div>' +
      '<section class="nxb-card"><h3>Assignments</h3><div class="nxb-list" data-nxb-assignments></div></section>' +
      '<div class="nxb-grid2"><section class="nxb-card"><h3>Announcements</h3>' +
      '<form class="nxb-form" data-nxb-ann-form>' +
      field("Title", input("title", "", "Announcement", "text", "required")) +
      '<div data-nxb-ann-class></div>' +
      field("Message", area("body", "", "Details…", 3)) +
      '<div class="nxb-row"><button class="nxb-btn" type="submit">Post announcement</button></div></form>' +
      '<div class="nxb-list" data-nxb-announcements></div></section>' +
      '<section class="nxb-card"><h3>Grades</h3>' +
      '<form class="nxb-form" data-nxb-grade-form>' +
      field("Assessment", input("title", "", "e.g. Quiz 2", "text", "required")) +
      '<div class="nxb-grid"><div data-nxb-grade-class></div>' +
      field("Score", input("score", "", "18", "number", 'min="0" step="any" required')) +
      field("Out of", input("max", "100", "20", "number", 'min="1" step="any" required')) +
      field("Date", input("date", todayKey(), "", "date")) + "</div>" +
      '<div class="nxb-row"><button class="nxb-btn" type="submit">Add grade</button></div></form>' +
      '<div data-nxb-grade-summary></div><div class="nxb-list" data-nxb-grades></div></section></div>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');

    function persist() { return save("classroom", state); }
    function className(id, fallback) {
      var c = state.classes.find(function (x) { return x.id === id; });
      return c ? c.name : (fallback || "No class");
    }
    function isOverdue(a) {
      return a.status !== "done" && a.due && a.due < todayKey();
    }
    function classOptions(selected, includeAll) {
      return (includeAll ? '<option value="all">All classes</option>' : "") +
        '<option value=""' + (selected === "" ? " selected" : "") + ">No class</option>" +
        state.classes.map(function (c) {
          return '<option value="' + esc(c.id) + '"' +
            (c.id === selected ? " selected" : "") + ">" + esc(c.name) + "</option>";
        }).join("");
    }
    function matchesClass(id) {
      return classFilter === "all" || id === classFilter;
    }
    function matchesQuery(text) {
      return !query || text.toLowerCase().indexOf(query) !== -1;
    }
    function renderClassPickers() {
      body.querySelector('[name="classFilter"]').innerHTML = classOptions(
        classFilter === "all" ? "all" : classFilter, true);
      body.querySelector('[name="classFilter"]').value = classFilter;
      [["[data-nxb-assign-class]", "classId"], ["[data-nxb-ann-class]", "classId"],
       ["[data-nxb-grade-class]", "classId"]].forEach(function (pair) {
        var host = body.querySelector(pair[0]);
        var current = host.querySelector("select") ? host.querySelector("select").value : "";
        host.innerHTML = field("Class",
          '<select class="nxb-select" name="' + pair[1] + '">' +
          classOptions(current, false) + "</select>");
      });
    }
    function render() {
      renderClassPickers();
      var overdue = state.assignments.filter(isOverdue).length;
      var open = state.assignments.filter(function (a) { return a.status !== "done"; }).length;
      var graded = state.grades.filter(function (g) { return matchesClass(g.classId); });
      var pct = graded.length
        ? graded.reduce(function (s, g) { return s + g.score / g.max; }, 0) / graded.length * 100
        : null;
      body.querySelector("[data-nxb-stats]").innerHTML =
        [["Classes", state.classes.length], ["Open work", open],
         ["Overdue", overdue], ["Grade average", pct == null ? "—" : pct.toFixed(1) + "%"]]
        .map(function (s) {
          return '<div class="nxb-stat"><b>' + esc(s[1]) + "</b><span>" + esc(s[0]) + "</span></div>";
        }).join("");

      body.querySelector("[data-nxb-classes]").innerHTML = state.classes.length
        ? state.classes.map(function (c) {
            var count = state.assignments.filter(function (a) { return a.classId === c.id; }).length;
            return '<div class="nxb-item"><div><strong>' + esc(c.name) + "</strong><span>" +
              esc([c.teacher, c.room, count + " assignments"].filter(Boolean).join(" · ")) +
              '</span></div><button class="nxb-btn danger small" type="button" data-del-class="' +
              esc(c.id) + '">Delete</button></div>';
          }).join("")
        : '<p class="nxb-empty">No classes yet. Add one, then attach assignments to it.</p>';

      var rows = state.assignments.filter(function (a) {
        if (!matchesClass(a.classId)) return false;
        if (statusFilter === "open" && (a.status === "done" || isOverdue(a))) return false;
        if (statusFilter === "overdue" && !isOverdue(a)) return false;
        if (statusFilter === "done" && a.status !== "done") return false;
        return matchesQuery(a.title + " " + className(a.classId, a.className) + " " + a.notes);
      }).sort(function (a, b) {
        return (a.due || "9999").localeCompare(b.due || "9999");
      });
      body.querySelector("[data-nxb-assignments]").innerHTML = rows.length
        ? rows.map(function (a) {
            var od = isOverdue(a);
            return '<div class="nxb-item"><div><strong>' + esc(a.title) + '</strong><span>' +
              esc(className(a.classId, a.className)) +
              (a.due ? " · due " + esc(fmtDate(a.due)) : " · no due date") +
              (a.points ? " · " + esc(a.points) + " pts" : "") +
              (a.notes ? "\n" + esc(a.notes) : "") + '</span><span class="nxb-badge ' +
              (a.status === "done" ? "good" : od ? "bad" : "warn") + '">' +
              (a.status === "done" ? "Done" : od ? "Overdue" : "Open") + '</span></div>' +
              '<div class="nxb-row"><button class="nxb-btn ghost small" type="button" data-toggle="' +
              esc(a.id) + '">' + (a.status === "done" ? "Reopen" : "Mark done") +
              '</button><button class="nxb-btn ghost small" type="button" data-edit-assign="' +
              esc(a.id) + '">Edit</button><button class="nxb-btn danger small" type="button" data-del-assign="' +
              esc(a.id) + '">Delete</button></div></div>';
          }).join("")
        : '<p class="nxb-empty">No assignments match. ' +
          (overdue && statusFilter !== "overdue" ? overdue + " overdue — switch Status to Overdue to see them." :
            "Add one above.") + "</p>";

      var anns = state.announcements.filter(function (a) {
        return matchesClass(a.classId) &&
          matchesQuery(a.title + " " + a.body + " " + className(a.classId));
      }).slice().reverse();
      body.querySelector("[data-nxb-announcements]").innerHTML = anns.length
        ? anns.map(function (a) {
            return '<div class="nxb-item"><div><strong>' + esc(a.title) + "</strong><span>" +
              esc(className(a.classId) + " · " + fmtDate(a.date)) +
              (a.body ? "\n" + esc(a.body) : "") +
              '</span></div><button class="nxb-btn danger small" type="button" data-del-ann="' +
              esc(a.id) + '">Delete</button></div>';
          }).join("")
        : '<p class="nxb-empty">No announcements yet.</p>';

      body.querySelector("[data-nxb-grade-summary]").innerHTML = pct == null
        ? '<p class="nxb-empty">Add a grade to see the average for the selected class.</p>'
        : '<p class="nxb-note">Average (' + graded.length + ' grades): <strong>' +
          pct.toFixed(1) + '%</strong></p><span class="nxb-bar"><i style="width:' +
          Math.max(0, Math.min(100, pct)) + '%"></i></span>';
      body.querySelector("[data-nxb-grades]").innerHTML = graded.length
        ? graded.slice().reverse().map(function (g) {
            return '<div class="nxb-item"><div><strong>' + esc(g.title) + "</strong><span>" +
              esc(className(g.classId) + (g.date ? " · " + fmtDate(g.date) : "")) +
              '</span></div><span class="nxb-badge ' +
              (g.score / g.max >= 0.7 ? "good" : g.score / g.max >= 0.5 ? "warn" : "bad") + '">' +
              esc(g.score + "/" + g.max + " · " + (g.score / g.max * 100).toFixed(0) + "%") +
              '</span><button class="nxb-btn danger small" type="button" data-del-grade="' +
              esc(g.id) + '">Delete</button></div>';
          }).join("")
        : "";

      body.querySelectorAll("[data-del-class]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.classes = state.classes.filter(function (c) { return c.id !== b.dataset.delClass; });
          if (classFilter === b.dataset.delClass) classFilter = "all";
          persist(); render();
          setStatus(body, "Class deleted. Its assignments/grades were kept as “No class”.");
        });
      });
      body.querySelectorAll("[data-toggle]").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = state.assignments.find(function (x) { return x.id === b.dataset.toggle; });
          if (a) a.status = a.status === "done" ? "open" : "done";
          persist(); render();
        });
      });
      body.querySelectorAll("[data-edit-assign]").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = state.assignments.find(function (x) { return x.id === b.dataset.editAssign; });
          if (!a) return;
          editingId = a.id;
          var f = body.querySelector("[data-nxb-assign-form]");
          f.elements.title.value = a.title; f.elements.classId.value = a.classId;
          f.elements.due.value = a.due; f.elements.points.value = a.points;
          f.elements.status.value = a.status; f.elements.notes.value = a.notes;
          body.querySelector("[data-nxb-assign-title]").textContent = "Edit assignment";
          body.querySelector("[data-nxb-assign-submit]").textContent = "Save assignment";
          body.querySelector("[data-nxb-assign-cancel]").hidden = false;
          f.elements.title.focus();
        });
      });
      [["[data-del-assign]", "assignments", "delAssign"],
       ["[data-del-ann]", "announcements", "delAnn"],
       ["[data-del-grade]", "grades", "delGrade"]].forEach(function (cfg) {
        body.querySelectorAll(cfg[0]).forEach(function (b) {
          b.addEventListener("click", function () {
            state[cfg[1]] = state[cfg[1]].filter(function (x) { return x.id !== b.dataset[cfg[2]]; });
            persist(); render();
          });
        });
      });
    }
    body.querySelector('[name="q"]').addEventListener("input", function () {
      query = this.value.trim().toLowerCase(); render();
    });
    body.querySelector('[name="classFilter"]').addEventListener("change", function () {
      classFilter = this.value; render();
    });
    body.querySelector('[name="statusFilter"]').addEventListener("change", function () {
      statusFilter = this.value; render();
    });
    body.querySelector("[data-nxb-class-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(e.target);
      if (!String(v.name || "").trim()) return;
      state.classes.push({ id: uid(), name: String(v.name).trim(),
        teacher: String(v.teacher || "").trim(), room: String(v.room || "").trim() });
      persist(); e.target.reset(); render();
      setStatus(body, "Class added.");
    });
    var assignForm = body.querySelector("[data-nxb-assign-form]");
    function resetAssign() {
      editingId = ""; assignForm.reset();
      body.querySelector("[data-nxb-assign-title]").textContent = "Add assignment";
      body.querySelector("[data-nxb-assign-submit]").textContent = "Add assignment";
      body.querySelector("[data-nxb-assign-cancel]").hidden = true;
    }
    body.querySelector("[data-nxb-assign-cancel]").addEventListener("click", resetAssign);
    assignForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(e.target);
      if (!String(v.title || "").trim()) return;
      var row = { id: editingId || uid(), title: String(v.title).trim(),
        classId: v.classId || "", className: "", due: v.due || "",
        status: v.status === "done" ? "done" : "open",
        points: String(v.points || ""), notes: String(v.notes || "").trim() };
      if (editingId) {
        state.assignments = state.assignments.map(function (a) {
          return a.id === editingId ? row : a;
        });
      } else state.assignments.push(row);
      persist(); resetAssign(); render();
      setStatus(body, isOverdue(row) ? "Saved — heads up, this is already overdue." :
        "Assignment saved in this browser.");
    });
    body.querySelector("[data-nxb-ann-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(e.target);
      if (!String(v.title || "").trim()) return;
      state.announcements.push({ id: uid(), title: String(v.title).trim(),
        body: String(v.body || "").trim(), classId: v.classId || "", date: todayKey() });
      persist(); e.target.reset(); render();
      setStatus(body, "Announcement posted locally.");
    });
    body.querySelector("[data-nxb-grade-form]").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(e.target);
      if (!String(v.title || "").trim() || num(v.max) <= 0) {
        setStatus(body, "Give the grade a title and an “out of” above 0.", true); return;
      }
      state.grades.push({ id: uid(), title: String(v.title).trim(),
        classId: v.classId || "", score: num(v.score), max: num(v.max),
        date: v.date || todayKey() });
      persist(); e.target.reset(); e.target.elements.max.value = "100";
      e.target.elements.date.value = todayKey(); render();
      setStatus(body, "Grade saved.");
    });
    render();
  }

  /* ================= Business Profile ================= */
  function businessState() {
    var raw = loadRaw("business", {});
    var profile = { name: "", category: "", phone: "", email: "", website: "",
      address: "", hours: "", description: "", services: "" };
    if (Array.isArray(raw)) {
      /* old list-app shape [{name, detail}] */
      if (raw[0]) {
        profile.name = String(raw[0].name || "");
        profile.description = String(raw[0].detail || "");
      }
      return profile;
    }
    if (raw && typeof raw === "object") {
      var src = raw.profile && typeof raw.profile === "object" ? raw.profile : raw;
      Object.keys(profile).forEach(function (k) { profile[k] = String(src[k] || ""); });
    }
    return profile;
  }
  function businessChecklist(p) {
    return [
      ["Business name", !!p.name.trim()],
      ["Category", !!p.category.trim()],
      ["Phone or email", !!(p.phone.trim() || p.email.trim())],
      ["Website", !!safeUrl(p.website)],
      ["Address / service area", !!p.address.trim()],
      ["Opening hours", !!p.hours.trim()],
      ["Description (40+ characters)", p.description.trim().length >= 40],
      ["Services listed", p.services.split(/\n/).filter(function (s) { return s.trim(); }).length >= 1]
    ];
  }
  function businessHtml(p) {
    var services = p.services.split(/\n/).map(function (s) { return s.trim(); })
      .filter(Boolean);
    var contact = [p.phone, p.email, p.address, p.hours].filter(Boolean);
    return "<!doctype html>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n" +
      "<title>" + esc(p.name || "Business") + "</title>\n" +
      "<body style=\"font-family:system-ui;margin:0;color:#141a3c;background:#f7f7fd\">\n" +
      "<main style=\"max-width:760px;margin:0 auto;padding:48px 20px\">\n" +
      "<p style=\"color:#6d4bd8;font-weight:800;letter-spacing:.08em;text-transform:uppercase\">" +
      esc(p.category || "Business") + "</p>\n<h1 style=\"font-size:42px;margin:8px 0\">" +
      esc(p.name || "Your business") + "</h1>\n<p style=\"font-size:18px;line-height:1.65\">" +
      esc(p.description) + "</p>\n" +
      (services.length ? "<h2>Services</h2><ul>" + services.map(function (s) {
        return "<li>" + esc(s) + "</li>";
      }).join("") + "</ul>\n" : "") +
      (contact.length ? "<h2>Contact</h2><p>" + contact.map(esc).join("<br>") + "</p>\n" : "") +
      (safeUrl(p.website) ? '<p><a href="' + esc(safeUrl(p.website)) + '">' +
        esc(p.website) + "</a></p>\n" : "") +
      "</main></body>\n";
  }
  function buildBusiness(body, app) {
    var profile = businessState();
    body.innerHTML = shell(app,
      "Draft your business profile locally, preview it like a listing, then export JSON or a ready-to-publish HTML page.",
      '<div class="nxb-grid2"><section class="nxb-card"><h3>Profile editor</h3>' +
      '<form class="nxb-form" data-nxb-form>' +
      field("Business name", input("name", profile.name, "e.g. Nexus Bakery")) +
      '<div class="nxb-grid">' +
      field("Category", input("category", profile.category, "e.g. Bakery")) +
      field("Phone", input("phone", profile.phone, "Phone", "tel", 'autocomplete="tel"')) +
      field("Email", input("email", profile.email, "you@example.com", "email", 'autocomplete="email"')) +
      field("Website", input("website", profile.website, "example.com", "url")) +
      "</div>" +
      field("Address / service area", input("address", profile.address, "Street, city — or areas you serve")) +
      field("Opening hours", input("hours", profile.hours, "e.g. Mon–Sat 9am–6pm")) +
      field("Description", area("description", profile.description,
        "What you do, who it is for, what makes it good…", 4)) +
      field("Services (one per line)", area("services", profile.services,
        "Fresh bread\nCustom cakes\nCatering", 4)) +
      '<p class="nxb-note">Autosaves in this browser as you type. Nothing is published until you export and post it.</p></form></section>' +
      '<div class="nxb-wrap"><section class="nxb-preview" data-nxb-preview aria-live="polite"></section>' +
      '<section class="nxb-card"><h3>Listing checklist</h3><div data-nxb-checklist></div></section></div></div>' +
      '<section class="nxb-card"><h3>Export</h3><div class="nxb-row">' +
      '<button class="nxb-btn" type="button" data-nxb-json>Export JSON</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-html>Export HTML page</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-copy>Copy summary</button></div>' +
      '<p class="nxb-note">Use the HTML file on any host, or paste the summary into a directory/marketplace listing.</p></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    var form = body.querySelector("[data-nxb-form]");

    function render() {
      var services = profile.services.split(/\n/).map(function (s) { return s.trim(); })
        .filter(Boolean);
      var url = safeUrl(profile.website);
      body.querySelector("[data-nxb-preview]").innerHTML =
        '<span class="nxb-badge">' + esc(profile.category || "Category") + "</span>" +
        "<h3>" + esc(profile.name || "Your business name") + "</h3>" +
        "<p>" + esc(profile.description || "Your description will appear here.") + "</p>" +
        (services.length ? "<p><strong>Services:</strong> " + esc(services.join(" · ")) + "</p>" : "") +
        "<p>" + esc([profile.address, profile.hours, profile.phone, profile.email]
          .filter(Boolean).join(" · ") || "Address · hours · contact") + "</p>" +
        (url ? '<p><a href="' + esc(url) + '">' + esc(profile.website) + "</a></p>" : "");
      var checks = businessChecklist(profile);
      var done = checks.filter(function (c) { return c[1]; }).length;
      body.querySelector("[data-nxb-checklist]").innerHTML =
        '<p class="nxb-note"><strong>' + done + " / " + checks.length +
        ' complete</strong></p><span class="nxb-bar"><i style="width:' +
        Math.round(done / checks.length * 100) + '%"></i></span>' +
        '<div class="nxb-list" style="margin-top:10px">' + checks.map(function (c) {
          return '<div class="nxb-item"><div><strong>' + esc(c[0]) + '</strong></div>' +
            '<span class="nxb-badge ' + (c[1] ? "good" : "warn") + '">' +
            (c[1] ? "Done ✓" : "To do") + "</span></div>";
        }).join("") + "</div>";
    }
    form.addEventListener("input", function () {
      var v = formValues(form);
      Object.keys(profile).forEach(function (k) { profile[k] = String(v[k] || ""); });
      save("business", profile);
      render();
      setStatus(body, "Saved " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ".");
    });
    body.querySelector("[data-nxb-json]").addEventListener("click", function () {
      download("nexus-business-profile.json", JSON.stringify({
        app: "Nexus Business Profile", exportedAt: new Date().toISOString(), profile: profile
      }, null, 2), "application/json");
      setStatus(body, "Business profile exported as JSON.");
    });
    body.querySelector("[data-nxb-html]").addEventListener("click", function () {
      download("business-profile.html", businessHtml(profile), "text/html");
      setStatus(body, "Standalone HTML page exported — publish it on any host.");
    });
    body.querySelector("[data-nxb-copy]").addEventListener("click", function () {
      copyText([profile.name, profile.category, profile.description,
        profile.services ? "Services:\n" + profile.services : "",
        [profile.address, profile.hours, profile.phone, profile.email, profile.website]
          .filter(Boolean).join(" · ")].filter(Boolean).join("\n\n"), this);
    });
    render();
  }

  /* ================= Ads ================= */
  function adsState() {
    var raw = loadRaw("ads", []);
    var list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.campaigns) ? raw.campaigns : []);
    return { campaigns: list.filter(function (c) { return c && (c.name || c.headline); })
      .map(function (c) {
        if (c.detail != null && c.audience == null && c.budgetDaily == null) {
          return { id: uid(), name: String(c.name || "Campaign"), objective: "traffic",
            status: "draft", budgetDaily: 10, days: 7, cpc: 0.5, ctr: 2, cvr: 5,
            audience: String(c.detail || ""), headline: String(c.name || ""),
            description: "", url: "", start: "" };
        }
        return { id: String(c.id || uid()), name: String(c.name || "Campaign"),
          objective: String(c.objective || "traffic"),
          status: ["draft", "ready", "paused", "done"].indexOf(c.status) >= 0 ? c.status : "draft",
          budgetDaily: num(c.budgetDaily), days: Math.max(1, num(c.days, 7)),
          cpc: num(c.cpc, 0.5), ctr: num(c.ctr, 2), cvr: num(c.cvr, 5),
          audience: String(c.audience || ""), headline: String(c.headline || ""),
          description: String(c.description || ""), url: String(c.url || ""),
          start: String(c.start || "") };
      }) };
  }
  function adEstimate(c) {
    var total = num(c.budgetDaily) * Math.max(1, num(c.days, 1));
    var clicks = num(c.cpc) > 0 ? total / num(c.cpc) : 0;
    var impressions = num(c.ctr) > 0 ? clicks / (num(c.ctr) / 100) : 0;
    var conversions = clicks * num(c.cvr) / 100;
    return { total: total, clicks: clicks, impressions: impressions,
      conversions: conversions,
      costPerConversion: conversions > 0 ? total / conversions : 0 };
  }
  function buildAds(body, app) {
    var state = adsState(), editingId = "", statusFilter = "all", query = "";
    body.innerHTML = shell(app,
      "Plan campaigns locally with a budget estimator and ad preview. Nexus does not buy, run or charge for ads.",
      '<section class="nxb-card"><h3 data-nxb-formtitle>New campaign</h3>' +
      '<form class="nxb-form" data-nxb-form><div class="nxb-grid">' +
      field("Campaign name", input("name", "", "e.g. Spring launch", "text", "required")) +
      field("Objective", select("objective", [["traffic", "Website traffic"],
        ["sales", "Sales"], ["leads", "Leads"], ["awareness", "Awareness"],
        ["app", "App installs"]], "traffic")) +
      field("Status", select("status", [["draft", "Draft"], ["ready", "Ready"],
        ["paused", "Paused"], ["done", "Done"]], "draft")) +
      field("Daily budget ($)", input("budgetDaily", "10", "10", "number", 'min="0" step="any"')) +
      field("Days", input("days", "7", "7", "number", 'min="1" step="1"')) +
      field("Est. cost per click ($)", input("cpc", "0.50", "0.50", "number", 'min="0" step="any"')) +
      field("Est. click-through rate (%)", input("ctr", "2", "2", "number", 'min="0" step="any"')) +
      field("Est. conversion rate (%)", input("cvr", "5", "5", "number", 'min="0" step="any"')) +
      field("Start date", input("start", "", "", "date")) +
      "</div>" +
      field("Audience", input("audience", "", "Who should see this? Age, place, interests…")) +
      field("Headline", input("headline", "", "Ad headline people see")) +
      field("Description", area("description", "", "Ad description…", 2)) +
      field("Destination URL", input("url", "", "example.com/landing", "url")) +
      '<div data-nxb-estimate></div>' +
      '<div class="nxb-row"><button class="nxb-btn" type="submit" data-nxb-submit>Add campaign</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-cancel hidden>Cancel edit</button></div></form>' +
      '<p class="nxb-note">Estimates are simple math from your CPC/CTR/conversion guesses — real ad platforms set actual prices by auction.</p></section>' +
      '<section class="nxb-card"><h3>Ad preview</h3><div data-nxb-preview></div></section>' +
      '<section class="nxb-card"><div class="nxb-row"><div class="nxb-grow">' +
      field("Search campaigns", input("q", "", "Search…", "search")) + '</div><div class="nxb-grow">' +
      field("Status", select("statusFilter", [["all", "All"], ["draft", "Draft"],
        ["ready", "Ready"], ["paused", "Paused"], ["done", "Done"]], "all")) + "</div></div>" +
      '<div data-nxb-totals></div><div class="nxb-list" data-nxb-list></div>' +
      '<div class="nxb-row"><button class="nxb-btn ghost" type="button" data-nxb-json>Export JSON</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-csv>Export CSV</button></div></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    var form = body.querySelector("[data-nxb-form]");

    function persist() { return save("ads", state); }
    function draft() {
      var v = formValues(form);
      return { name: v.name, objective: v.objective, status: v.status,
        budgetDaily: num(v.budgetDaily), days: Math.max(1, num(v.days, 1)),
        cpc: num(v.cpc), ctr: num(v.ctr), cvr: num(v.cvr),
        audience: v.audience, headline: v.headline, description: v.description,
        url: v.url, start: v.start };
    }
    function renderDraft() {
      var c = draft(), e = adEstimate(c);
      body.querySelector("[data-nxb-estimate]").innerHTML =
        '<div class="nxb-stats">' +
        [["Total budget", money(e.total)],
         ["Est. clicks", Math.round(e.clicks).toLocaleString()],
         ["Est. impressions", Math.round(e.impressions).toLocaleString()],
         ["Est. conversions", e.conversions.toFixed(1)],
         ["Cost / conversion", e.costPerConversion ? money(e.costPerConversion) : "—"]]
        .map(function (s) {
          return '<div class="nxb-stat"><b style="font-size:19px">' + esc(s[1]) +
            "</b><span>" + esc(s[0]) + "</span></div>";
        }).join("") + "</div>";
      var url = safeUrl(c.url);
      body.querySelector("[data-nxb-preview]").innerHTML =
        '<div class="nxb-preview"><span class="nxb-badge warn">Sponsored · preview only</span>' +
        '<p class="nxb-adhead">' + esc(c.headline || c.name || "Your headline") + "</p>" +
        (url ? '<p class="nxb-adurl">' + esc(url.replace(/^https?:\/\//, "")) + "</p>" : "") +
        "<p>" + esc(c.description || "Your ad description will appear here.") + "</p>" +
        (c.audience ? '<p class="nxb-note">Audience: ' + esc(c.audience) + "</p>" : "") + "</div>";
    }
    function render() {
      var rows = state.campaigns.filter(function (c) {
        if (statusFilter !== "all" && c.status !== statusFilter) return false;
        return !query || (c.name + " " + c.headline + " " + c.audience)
          .toLowerCase().indexOf(query) !== -1;
      });
      var totalBudget = rows.reduce(function (s, c) { return s + adEstimate(c).total; }, 0);
      body.querySelector("[data-nxb-totals]").innerHTML =
        '<p class="nxb-note">' + rows.length + " campaign(s) · planned budget " +
        "<strong>" + money(totalBudget) + "</strong></p>";
      body.querySelector("[data-nxb-list]").innerHTML = rows.length ? rows.map(function (c) {
        var e = adEstimate(c);
        return '<div class="nxb-item"><div><strong>' + esc(c.name) + "</strong><span>" +
          esc(c.objective + " · " + money(c.budgetDaily) + "/day × " + c.days +
            " days = " + money(e.total) + " · ~" + Math.round(e.clicks).toLocaleString() +
            " clicks · ~" + e.conversions.toFixed(1) + " conversions" +
            (c.start ? " · starts " + fmtDate(c.start) : "")) +
          (c.headline ? "\n“" + esc(c.headline) + "”" : "") +
          '</span><span class="nxb-badge ' + (c.status === "ready" ? "good" :
            c.status === "paused" ? "warn" : "") + '">' + esc(c.status) + "</span></div>" +
          '<div class="nxb-row"><button class="nxb-btn ghost small" type="button" data-edit="' +
          esc(c.id) + '">Edit</button><button class="nxb-btn ghost small" type="button" data-dup="' +
          esc(c.id) + '">Duplicate</button><button class="nxb-btn danger small" type="button" data-del="' +
          esc(c.id) + '">Delete</button></div></div>';
      }).join("") : '<p class="nxb-empty">No campaigns match. Plan your first one above.</p>';
      body.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          var c = state.campaigns.find(function (x) { return x.id === b.dataset.edit; });
          if (!c) return;
          editingId = c.id;
          ["name", "objective", "status", "budgetDaily", "days", "cpc", "ctr", "cvr",
           "start", "audience", "headline", "description", "url"].forEach(function (k) {
            form.elements[k].value = c[k] == null ? "" : c[k];
          });
          body.querySelector("[data-nxb-formtitle]").textContent = "Edit campaign";
          body.querySelector("[data-nxb-submit]").textContent = "Save campaign";
          body.querySelector("[data-nxb-cancel]").hidden = false;
          renderDraft(); form.elements.name.focus();
        });
      });
      body.querySelectorAll("[data-dup]").forEach(function (b) {
        b.addEventListener("click", function () {
          var c = state.campaigns.find(function (x) { return x.id === b.dataset.dup; });
          if (!c) return;
          var copy = JSON.parse(JSON.stringify(c));
          copy.id = uid(); copy.name = c.name + " copy"; copy.status = "draft";
          state.campaigns.unshift(copy); persist(); render();
          setStatus(body, "Duplicated as “" + copy.name + "” (draft).");
        });
      });
      body.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.campaigns = state.campaigns.filter(function (x) { return x.id !== b.dataset.del; });
          persist(); render(); setStatus(body, "Campaign deleted.");
        });
      });
    }
    function resetForm() {
      editingId = ""; form.reset();
      form.elements.budgetDaily.value = "10"; form.elements.days.value = "7";
      form.elements.cpc.value = "0.50"; form.elements.ctr.value = "2";
      form.elements.cvr.value = "5";
      body.querySelector("[data-nxb-formtitle]").textContent = "New campaign";
      body.querySelector("[data-nxb-submit]").textContent = "Add campaign";
      body.querySelector("[data-nxb-cancel]").hidden = true;
      renderDraft();
    }
    form.addEventListener("input", renderDraft);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var c = draft();
      if (!String(c.name || "").trim()) {
        setStatus(body, "Give the campaign a name.", true); return;
      }
      c.id = editingId || uid();
      c.name = String(c.name).trim();
      if (editingId) {
        state.campaigns = state.campaigns.map(function (x) {
          return x.id === editingId ? c : x;
        });
      } else state.campaigns.unshift(c);
      persist(); resetForm(); render();
      setStatus(body, "Campaign saved locally. Take the export to your ad platform to actually run it.");
    });
    body.querySelector("[data-nxb-cancel]").addEventListener("click", resetForm);
    body.querySelector('[name="q"]').addEventListener("input", function () {
      query = this.value.trim().toLowerCase(); render();
    });
    body.querySelector('[name="statusFilter"]').addEventListener("change", function () {
      statusFilter = this.value; render();
    });
    body.querySelector("[data-nxb-json]").addEventListener("click", function () {
      download("nexus-ads-campaigns.json", JSON.stringify({
        app: "Nexus Ads planner", exportedAt: new Date().toISOString(),
        note: "Local plan only — no ads were bought or run.",
        campaigns: state.campaigns.map(function (c) {
          return Object.assign({}, c, { estimate: adEstimate(c) });
        })
      }, null, 2), "application/json");
    });
    body.querySelector("[data-nxb-csv]").addEventListener("click", function () {
      var rows = [["Name", "Objective", "Status", "Daily budget", "Days", "Total budget",
        "CPC", "CTR %", "Conversion %", "Est clicks", "Est impressions",
        "Est conversions", "Audience", "Headline", "URL", "Start"]];
      state.campaigns.forEach(function (c) {
        var e = adEstimate(c);
        rows.push([c.name, c.objective, c.status, c.budgetDaily, c.days,
          e.total.toFixed(2), c.cpc, c.ctr, c.cvr, Math.round(e.clicks),
          Math.round(e.impressions), e.conversions.toFixed(1),
          c.audience, c.headline, c.url, c.start]);
      });
      download("nexus-ads-campaigns.csv", toCsv(rows), "text/csv");
    });
    renderDraft(); render();
  }

  /* ================= Analytics (honest local) ================= */
  function opensData() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem("nexus-app-opens") || "null"); } catch (e) {}
    var opens = {};
    if (Array.isArray(raw)) {
      raw.forEach(function (r) {
        if (typeof r === "string") opens[r] = (opens[r] || 0) + 1;
        else if (r && r.id) opens[r.id] = num(r.n || r.count || 1);
      });
    } else if (raw && typeof raw === "object") {
      Object.keys(raw).forEach(function (k) {
        var v = raw[k];
        opens[k] = num(v && typeof v === "object" ? (v.n || v.count) : v);
      });
    }
    return opens;
  }
  function buildAnalytics(body, app) {
    var prefsRaw = loadRaw("analytics", {});
    var prefs = {
      query: String((prefsRaw && prefsRaw.query) || ""),
      category: String((prefsRaw && prefsRaw.category) || "all"),
      sort: String((prefsRaw && prefsRaw.sort) || "opens"),
      min: num(prefsRaw && prefsRaw.min)
    };
    var registry = window.NEXUS_APP_REGISTRY || [];
    var byId = window.NEXUS_APPS_BY_ID || {};
    var cats = [];
    registry.forEach(function (a) {
      if (cats.indexOf(a.category) === -1) cats.push(a.category);
    });
    body.innerHTML = shell(app,
      "Your Nexus app opens in this browser only. No tracking leaves the device, and counts have no dates or people attached.",
      '<div class="nxb-stats" data-nxb-stats></div>' +
      '<section class="nxb-card"><h3>Filter</h3><div class="nxb-row">' +
      '<div class="nxb-grow">' + field("Search apps",
        input("q", prefs.query, "Search…", "search")) + '</div><div class="nxb-grow">' +
      field("Category", select("category",
        [["all", "All categories"]].concat(cats.map(function (c) { return [c, c]; })),
        prefs.category)) + '</div><div class="nxb-grow">' +
      field("Sort", select("sort", [["opens", "Most opened"], ["name", "Name A–Z"],
        ["share", "Share of opens"]], prefs.sort)) + '</div><div class="nxb-grow">' +
      field("Minimum opens", input("min", prefs.min || "", "0", "number", 'min="0" step="1"')) +
      "</div></div>" +
      '<p class="nxb-note">Honest limits: Nexus only stores a running count per app on this device — there is no history, so there is no date range, visitor, or traffic-source data to show.</p></section>' +
      '<section class="nxb-card"><h3>App opens</h3><div class="nxb-list" data-nxb-list></div>' +
      '<div class="nxb-row"><button class="nxb-btn ghost" type="button" data-nxb-csv>Export CSV</button>' +
      '<button class="nxb-btn danger" type="button" data-nxb-reset>Reset counts</button></div></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');

    function rows() {
      var opens = opensData();
      var total = Object.keys(opens).reduce(function (s, k) { return s + opens[k]; }, 0);
      var all = Object.keys(opens).map(function (id) {
        var meta = byId[id] || {};
        return { id: id, title: meta.title || id, category: meta.category || "Other",
          n: opens[id], share: total ? opens[id] / total * 100 : 0 };
      });
      var filtered = all.filter(function (r) {
        if (prefs.category !== "all" && r.category !== prefs.category) return false;
        if (r.n < prefs.min) return false;
        return !prefs.query ||
          (r.title + " " + r.id + " " + r.category).toLowerCase()
            .indexOf(prefs.query.toLowerCase()) !== -1;
      });
      filtered.sort(function (a, b) {
        if (prefs.sort === "name") return a.title.localeCompare(b.title);
        return b.n - a.n || a.title.localeCompare(b.title);
      });
      return { all: all, filtered: filtered, total: total };
    }
    function render() {
      save("analytics", prefs);
      var d = rows();
      var top = d.all.slice().sort(function (a, b) { return b.n - a.n; })[0];
      body.querySelector("[data-nxb-stats]").innerHTML =
        [["Total opens (this browser)", d.total.toLocaleString()],
         ["Apps used", d.all.length],
         ["Most opened", top ? top.title + " (" + top.n + ")" : "—"],
         ["Showing", d.filtered.length + " apps"]]
        .map(function (s) {
          return '<div class="nxb-stat"><b style="font-size:19px">' + esc(s[1]) +
            "</b><span>" + esc(s[0]) + "</span></div>";
        }).join("");
      var max = d.filtered.length
        ? Math.max.apply(null, d.filtered.map(function (r) { return r.n; })) : 1;
      body.querySelector("[data-nxb-list]").innerHTML = d.filtered.length
        ? d.filtered.map(function (r) {
            return '<div class="nxb-item"><div><strong>' + esc(r.title) + "</strong><span>" +
              esc(r.category) + " · " + r.share.toFixed(1) + '% of opens</span>' +
              '<span class="nxb-bar"><i style="width:' +
              Math.round(r.n / Math.max(1, max) * 100) + '%"></i></span></div>' +
              "<b>" + r.n.toLocaleString() + "</b>" +
              (byId[r.id] ? '<button class="nxb-btn ghost small" type="button" data-nxb-open="' +
                esc(r.id) + '">Open</button>' : "") + "</div>";
          }).join("")
        : '<p class="nxb-empty">No app opens match yet. Open a few Nexus apps from the launcher and they will chart here.</p>';
      bindOpen(body.querySelector("[data-nxb-list]"));
    }
    body.querySelector('[name="q"]').addEventListener("input", function () {
      prefs.query = this.value.trim(); render();
    });
    body.querySelector('[name="category"]').addEventListener("change", function () {
      prefs.category = this.value; render();
    });
    body.querySelector('[name="sort"]').addEventListener("change", function () {
      prefs.sort = this.value; render();
    });
    body.querySelector('[name="min"]').addEventListener("input", function () {
      prefs.min = Math.max(0, num(this.value)); render();
    });
    body.querySelector("[data-nxb-csv]").addEventListener("click", function () {
      var d = rows();
      var csv = [["App", "App ID", "Category", "Opens", "Share %"]].concat(
        d.filtered.map(function (r) {
          return [r.title, r.id, r.category, r.n, r.share.toFixed(2)];
        }));
      download("nexus-analytics-local.csv", toCsv(csv), "text/csv");
      setStatus(body, "Exported " + d.filtered.length + " rows (local counts only).");
    });
    body.querySelector("[data-nxb-reset]").addEventListener("click", function () {
      if (!window.confirm("Reset local app-open counts in this browser?")) return;
      try { localStorage.removeItem("nexus-app-opens"); } catch (e) {}
      render();
      setStatus(body, "Local counts reset. New opens will count from zero.");
    });
    render();
  }

  /* ================= Merchant ================= */
  function merchantState() {
    var raw = loadRaw("merchant", []);
    var list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.products) ? raw.products : []);
    return { products: list.filter(function (p) { return p && p.name; }).map(function (p) {
      if (p.detail != null && p.price == null) {
        var m = String(p.detail).match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
        return { id: uid(), name: String(p.name), sku: "", price: m ? num(m[1]) : 0,
          cost: 0, stock: 0, category: "", status: "active",
          description: String(p.detail || "") };
      }
      return { id: String(p.id || uid()), name: String(p.name),
        sku: String(p.sku || ""), price: Math.max(0, num(p.price)),
        cost: Math.max(0, num(p.cost)), stock: Math.max(0, Math.floor(num(p.stock))),
        category: String(p.category || ""),
        status: ["active", "draft", "archived"].indexOf(p.status) >= 0 ? p.status : "active",
        description: String(p.description || "") };
    }) };
  }
  function buildMerchant(body, app) {
    var state = merchantState(), editingId = "";
    var query = "", statusFilter = "all", categoryFilter = "all", sort = "name";
    body.innerHTML = shell(app,
      "Your product list and stock, saved locally. Nexus does not take checkout payments — export the CSV for your shop platform.",
      '<div class="nxb-stats" data-nxb-stats></div>' +
      '<section class="nxb-card"><h3 data-nxb-formtitle>Add product</h3>' +
      '<form class="nxb-form" data-nxb-form><div class="nxb-grid">' +
      field("Product name", input("name", "", "e.g. Nexus mug", "text", "required")) +
      field("SKU", input("sku", "", "SKU-001")) +
      field("Price ($)", input("price", "", "12.00", "number", 'min="0" step="any"')) +
      field("Cost ($)", input("cost", "", "5.00", "number", 'min="0" step="any"')) +
      field("Stock", input("stock", "0", "0", "number", 'min="0" step="1"')) +
      field("Category", input("category", "", "e.g. Merch")) +
      field("Status", select("status", [["active", "Active"], ["draft", "Draft"],
        ["archived", "Archived"]], "active")) +
      "</div>" + field("Description", area("description", "", "Product details…", 2)) +
      '<div class="nxb-row"><button class="nxb-btn" type="submit" data-nxb-submit>Add product</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-cancel hidden>Cancel edit</button></div></form></section>' +
      '<section class="nxb-card"><div class="nxb-row"><div class="nxb-grow">' +
      field("Search products", input("q", "", "Name, SKU, category…", "search")) +
      '</div><div class="nxb-grow"><div data-nxb-catfilter></div></div><div class="nxb-grow">' +
      field("Status", select("statusFilter", [["all", "All"], ["active", "Active"],
        ["draft", "Draft"], ["archived", "Archived"], ["low", "Low stock (≤5)"],
        ["out", "Out of stock"]], "all")) + '</div><div class="nxb-grow">' +
      field("Sort", select("sort", [["name", "Name A–Z"], ["priceAsc", "Price low→high"],
        ["priceDesc", "Price high→low"], ["stockAsc", "Stock low→high"],
        ["stockDesc", "Stock high→low"], ["value", "Inventory value"]], "name")) +
      '</div></div><div data-nxb-totals></div><div class="nxb-list" data-nxb-list></div>' +
      '<div class="nxb-row"><button class="nxb-btn ghost" type="button" data-nxb-csv>Export CSV</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-json>Export JSON</button></div>' +
      '<p class="nxb-note">No checkout here: this is inventory/planning data in this browser. Sell through your own shop and import the CSV there.</p></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    var form = body.querySelector("[data-nxb-form]");

    function persist() { return save("merchant", state); }
    function categories() {
      var cats = [];
      state.products.forEach(function (p) {
        if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category);
      });
      return cats.sort();
    }
    function visible() {
      var rows = state.products.filter(function (p) {
        if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
        if (statusFilter === "low" && !(p.stock > 0 && p.stock <= 5)) return false;
        if (statusFilter === "out" && p.stock !== 0) return false;
        if (["active", "draft", "archived"].indexOf(statusFilter) >= 0 &&
            p.status !== statusFilter) return false;
        return !query || (p.name + " " + p.sku + " " + p.category + " " + p.description)
          .toLowerCase().indexOf(query) !== -1;
      });
      rows.sort(function (a, b) {
        if (sort === "priceAsc") return a.price - b.price;
        if (sort === "priceDesc") return b.price - a.price;
        if (sort === "stockAsc") return a.stock - b.stock;
        if (sort === "stockDesc") return b.stock - a.stock;
        if (sort === "value") return b.price * b.stock - a.price * a.stock;
        return a.name.localeCompare(b.name);
      });
      return rows;
    }
    function render() {
      var cats = categories();
      body.querySelector("[data-nxb-catfilter]").innerHTML = field("Category",
        '<select class="nxb-select" name="categoryFilter"><option value="all">All categories</option>' +
        cats.map(function (c) {
          return '<option value="' + esc(c) + '"' +
            (c === categoryFilter ? " selected" : "") + ">" + esc(c) + "</option>";
        }).join("") + "</select>");
      body.querySelector('[name="categoryFilter"]').addEventListener("change", function () {
        categoryFilter = this.value; render();
      });
      var units = state.products.reduce(function (s, p) { return s + p.stock; }, 0);
      var retail = state.products.reduce(function (s, p) { return s + p.price * p.stock; }, 0);
      var cost = state.products.reduce(function (s, p) { return s + p.cost * p.stock; }, 0);
      var low = state.products.filter(function (p) { return p.stock <= 5; }).length;
      body.querySelector("[data-nxb-stats]").innerHTML =
        [["Products", state.products.length], ["Units in stock", units.toLocaleString()],
         ["Retail value", money(retail)], ["Cost value", money(cost)],
         ["Low / out (≤5)", low]]
        .map(function (s) {
          return '<div class="nxb-stat"><b style="font-size:19px">' + esc(s[1]) +
            "</b><span>" + esc(s[0]) + "</span></div>";
        }).join("");
      var rows = visible();
      body.querySelector("[data-nxb-totals]").innerHTML =
        '<p class="nxb-note">Showing ' + rows.length + " of " + state.products.length +
        " products · shown retail value <strong>" +
        money(rows.reduce(function (s, p) { return s + p.price * p.stock; }, 0)) +
        "</strong></p>";
      body.querySelector("[data-nxb-list]").innerHTML = rows.length ? rows.map(function (p) {
        var margin = p.price > 0 ? (p.price - p.cost) / p.price * 100 : 0;
        return '<div class="nxb-item"><div><strong>' + esc(p.name) + "</strong><span>" +
          esc([p.sku, p.category, p.status].filter(Boolean).join(" · ") +
            " · " + money(p.price) + (p.cost ? " (cost " + money(p.cost) +
            ", margin " + margin.toFixed(0) + "%)" : "") +
            " · value " + money(p.price * p.stock)) +
          (p.description ? "\n" + esc(p.description) : "") +
          '</span><span class="nxb-badge ' +
          (p.stock === 0 ? "bad" : p.stock <= 5 ? "warn" : "good") + '">' +
          (p.stock === 0 ? "Out of stock" : p.stock + " in stock") + "</span></div>" +
          '<div class="nxb-row"><button class="nxb-btn ghost small" type="button" data-stock="-1" data-id="' +
          esc(p.id) + '" aria-label="Decrease stock">−</button>' +
          '<button class="nxb-btn ghost small" type="button" data-stock="1" data-id="' +
          esc(p.id) + '" aria-label="Increase stock">+</button>' +
          '<button class="nxb-btn ghost small" type="button" data-edit="' + esc(p.id) +
          '">Edit</button><button class="nxb-btn ghost small" type="button" data-dup="' +
          esc(p.id) + '">Duplicate</button>' +
          '<button class="nxb-btn danger small" type="button" data-del="' + esc(p.id) +
          '">Delete</button></div></div>';
      }).join("") : '<p class="nxb-empty">No products match. Add one above.</p>';

      body.querySelectorAll("[data-stock]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = state.products.find(function (x) { return x.id === b.dataset.id; });
          if (p) p.stock = Math.max(0, p.stock + Number(b.dataset.stock));
          persist(); render();
        });
      });
      body.querySelectorAll("[data-edit]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = state.products.find(function (x) { return x.id === b.dataset.edit; });
          if (!p) return;
          editingId = p.id;
          ["name", "sku", "price", "cost", "stock", "category", "status", "description"]
            .forEach(function (k) { form.elements[k].value = p[k]; });
          body.querySelector("[data-nxb-formtitle]").textContent = "Edit product";
          body.querySelector("[data-nxb-submit]").textContent = "Save product";
          body.querySelector("[data-nxb-cancel]").hidden = false;
          form.elements.name.focus();
        });
      });
      body.querySelectorAll("[data-dup]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = state.products.find(function (x) { return x.id === b.dataset.dup; });
          if (!p) return;
          var copy = JSON.parse(JSON.stringify(p));
          copy.id = uid(); copy.name = p.name + " copy"; copy.status = "draft";
          state.products.unshift(copy); persist(); render();
          setStatus(body, "Duplicated as draft “" + copy.name + "”.");
        });
      });
      body.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          state.products = state.products.filter(function (x) { return x.id !== b.dataset.del; });
          persist(); render(); setStatus(body, "Product deleted.");
        });
      });
    }
    function resetForm() {
      editingId = ""; form.reset(); form.elements.stock.value = "0";
      body.querySelector("[data-nxb-formtitle]").textContent = "Add product";
      body.querySelector("[data-nxb-submit]").textContent = "Add product";
      body.querySelector("[data-nxb-cancel]").hidden = true;
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(form);
      if (!String(v.name || "").trim()) {
        setStatus(body, "Give the product a name.", true); return;
      }
      var p = { id: editingId || uid(), name: String(v.name).trim(),
        sku: String(v.sku || "").trim(), price: Math.max(0, num(v.price)),
        cost: Math.max(0, num(v.cost)),
        stock: Math.max(0, Math.floor(num(v.stock))),
        category: String(v.category || "").trim(), status: v.status,
        description: String(v.description || "").trim() };
      if (editingId) {
        state.products = state.products.map(function (x) {
          return x.id === editingId ? p : x;
        });
      } else state.products.unshift(p);
      persist(); resetForm(); render();
      setStatus(body, "Saved “" + p.name + "” (" + p.stock + " in stock).");
    });
    body.querySelector("[data-nxb-cancel]").addEventListener("click", resetForm);
    body.querySelector('[name="q"]').addEventListener("input", function () {
      query = this.value.trim().toLowerCase(); render();
    });
    body.querySelector('[name="statusFilter"]').addEventListener("change", function () {
      statusFilter = this.value; render();
    });
    body.querySelector('[name="sort"]').addEventListener("change", function () {
      sort = this.value; render();
    });
    body.querySelector("[data-nxb-csv]").addEventListener("click", function () {
      var rows = [["Name", "SKU", "Price", "Cost", "Stock", "Category", "Status",
        "Retail value", "Description"]].concat(visible().map(function (p) {
          return [p.name, p.sku, p.price.toFixed(2), p.cost.toFixed(2), p.stock,
            p.category, p.status, (p.price * p.stock).toFixed(2), p.description];
        }));
      download("nexus-merchant-products.csv", toCsv(rows), "text/csv");
      setStatus(body, "Exported " + (rows.length - 1) + " products to CSV.");
    });
    body.querySelector("[data-nxb-json]").addEventListener("click", function () {
      download("nexus-merchant-products.json", JSON.stringify({
        app: "Nexus Merchant", exportedAt: new Date().toISOString(),
        note: "Local inventory only — no checkout or payments.",
        products: state.products
      }, null, 2), "application/json");
    });
    render();
  }

  /* ================= Search Console ================= */
  var SEO_FILES = ["robots.txt", "sitemap.xml", "sitemap-index.xml",
    "sitemap-pages.xml", "sitemap-tools.xml", "sitemap-apps.xml",
    "sitemap-stocks.xml", "sitemap-images.xml", "sitemap-videos.xml",
    "sitemap-video.xml", "feed.xml"];
  function seoState() {
    var raw = loadRaw("searchconsole", {});
    if (Array.isArray(raw)) raw = { submitted: raw };
    if (!raw || typeof raw !== "object") raw = {};
    var submitted = {};
    if (Array.isArray(raw.submitted)) {
      raw.submitted.forEach(function (f) { submitted[f] = true; });
    } else if (raw.submitted && typeof raw.submitted === "object") {
      submitted = raw.submitted;
    }
    return { submitted: submitted,
      steps: (raw.steps && typeof raw.steps === "object") ? raw.steps : {} };
  }
  function buildSearchConsole(body, app) {
    var state = seoState();
    var steps = [
      ["property", "Search Console property verified for this site"],
      ["sitemaps", "Sitemaps submitted (copy each name below into Search Console → Sitemaps)"],
      ["indexing", "Request Indexing sent for the homepage URL"],
      ["coverage", "Coverage / Pages report checked for errors"],
      ["result", "Checked how “Nexus” appears in Google results"]
    ];
    body.innerHTML = shell(app,
      "Live checks of this site's robots, sitemaps, feed and homepage. Google alone decides indexing and ranking.",
      '<section class="nxb-card"><div class="nxb-row"><h3 class="nxb-grow" style="margin:0">Live file checks</h3>' +
      '<button class="nxb-btn ghost small" type="button" data-nxb-recheck>Recheck</button>' +
      '<a class="nxb-btn small" href="https://search.google.com/search-console" target="_blank" rel="noopener">Open Search Console</a></div>' +
      '<p class="nxb-note">Site: ' + esc(location.origin) +
      ' · checked from your browser just now, cache bypassed.</p>' +
      '<div class="nxb-list" data-nxb-files><p class="nxb-empty">Checking…</p></div>' +
      '<div class="nxb-row"><button class="nxb-btn" type="button" data-nxb-copy-all>Copy all sitemap names</button>' +
      '<button class="nxb-btn ghost" type="button" data-nxb-copy-home>Copy homepage URL</button></div>' +
      '<p class="nxb-note">In Search Console → Sitemaps, paste one name at a time (e.g. sitemap.xml) and submit. Each row below has its own copy button.</p></section>' +
      '<section class="nxb-card"><h3>Homepage check</h3><div data-nxb-home>' +
      '<p class="nxb-empty">Checking homepage…</p></div></section>' +
      '<section class="nxb-card"><h3>Submission checklist</h3><div data-nxb-steps>' +
      steps.map(function (s) {
        return '<label class="nxb-check"><input type="checkbox" data-step="' + esc(s[0]) + '"' +
          (state.steps[s[0]] ? " checked" : "") + "> " + esc(s[1]) + "</label>";
      }).join("") + '</div><p class="nxb-note">Checklist saves in this browser. Marking a step here does not submit anything to Google.</p></section>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');

    function persist() { save("searchconsole", state); }
    function describe(file, text) {
      if (file === "robots.txt") {
        var sitemaps = (text.match(/^Sitemap:/gim) || []).length;
        var allows = (text.match(/^Allow:/gim) || []).length;
        var disallows = (text.match(/^Disallow:/gim) || []).length;
        var blocksAll = /^Disallow:\s*\/\s*$/im.test(text);
        return { detail: allows + " Allow · " + disallows + " Disallow · " +
            sitemaps + " Sitemap lines",
          warn: blocksAll ? "Blocks everything (Disallow: /)!" : "" };
      }
      if (/\.xml$/.test(file)) {
        var locs = (text.match(/<loc>/gi) || []).length;
        var items = (text.match(/<(item|entry)[\s>]/gi) || []).length;
        var valid = /<\?xml|<urlset|<sitemapindex|<rss|<feed/i.test(text);
        return { detail: (locs ? locs + " URLs" : items ? items + " feed items" : "no URLs found") +
            (valid ? "" : " · does not look like XML"),
          warn: valid && (locs || items) ? "" : "Check this file" };
      }
      return { detail: text.length + " bytes", warn: "" };
    }
    function check() {
      var list = body.querySelector("[data-nxb-files]");
      list.innerHTML = '<p class="nxb-empty">Checking live files…</p>';
      Promise.all(SEO_FILES.map(function (f) {
        return fetch("/" + f, { cache: "no-store", credentials: "same-origin" })
          .then(function (r) {
            return r.text().then(function (text) {
              return { f: f, ok: r.ok, status: r.status, text: text };
            });
          })
          .catch(function () { return { f: f, ok: false, status: "offline", text: "" }; });
      })).then(function (rows) {
        var live = rows.filter(function (r) { return r.ok; }).length;
        list.innerHTML = rows.map(function (r) {
          var d = r.ok ? describe(r.f, r.text) : { detail: "Not reachable", warn: "" };
          var isSitemap = /^sitemap.*\.xml$/.test(r.f) || r.f === "feed.xml";
          return '<div class="nxb-item"><div><strong>' + esc(r.f) + "</strong><span>" +
            esc((r.ok ? "Live" : "Not live") + " · HTTP " + r.status + " · " + d.detail) +
            (d.warn ? "\n⚠ " + esc(d.warn) : "") + "</span>" +
            (isSitemap ? '<label class="nxb-check"><input type="checkbox" data-submitted="' +
              esc(r.f) + '"' + (state.submitted[r.f] ? " checked" : "") +
              "> Submitted in Search Console</label>" : "") +
            '</div><span class="nxb-badge ' + (r.ok && !d.warn ? "good" : "bad") + '">' +
            (r.ok ? (d.warn ? "Check" : "Live ✓") : "Missing") + "</span>" +
            '<button class="nxb-btn ghost small" type="button" data-copy-name="' + esc(r.f) +
            '">Copy name</button>' +
            '<a class="nxb-btn ghost small" href="/' + esc(r.f) +
            '" target="_blank" rel="noopener">Open</a></div>';
        }).join("");
        list.querySelectorAll("[data-copy-name]").forEach(function (b) {
          b.addEventListener("click", function () {
            copyText(b.dataset.copyName, b);
          });
        });
        list.querySelectorAll("[data-submitted]").forEach(function (box) {
          box.addEventListener("change", function () {
            state.submitted[box.dataset.submitted] = box.checked;
            persist();
            setStatus(body, box.dataset.submitted +
              (box.checked ? " marked submitted." : " unmarked."));
          });
        });
        setStatus(body, live + " / " + rows.length + " SEO files live on " +
          location.origin + ".", live < rows.length);
      });
      var home = body.querySelector("[data-nxb-home]");
      home.innerHTML = '<p class="nxb-empty">Checking homepage…</p>';
      fetch("/", { cache: "no-store", credentials: "same-origin" })
        .then(function (r) {
          return r.text().then(function (text) { return { ok: r.ok, status: r.status, text: text }; });
        })
        .then(function (r) {
          var title = (r.text.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "";
          var desc = (r.text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
            r.text.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) || [])[1] || "";
          var canonical = (r.text.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i) || [])[1] || "";
          var noindex = /<meta[^>]+name=["']robots["'][^>]+noindex/i.test(r.text);
          var checks = [
            ["Homepage loads", r.ok, "HTTP " + r.status],
            ["Title tag", !!title.trim(), title.trim() || "missing"],
            ["Meta description", !!desc.trim(),
              desc.trim() ? desc.trim().slice(0, 140) : "missing"],
            ["Canonical URL", !!canonical, canonical || "missing"],
            ["Indexable (no noindex)", !noindex,
              noindex ? "noindex found — Google will skip it" : "no noindex tag"]
          ];
          home.innerHTML = '<div class="nxb-list">' + checks.map(function (c) {
            return '<div class="nxb-item"><div><strong>' + esc(c[0]) + "</strong><span>" +
              esc(c[2]) + '</span></div><span class="nxb-badge ' +
              (c[1] ? "good" : "bad") + '">' + (c[1] ? "OK ✓" : "Fix") + "</span></div>";
          }).join("") + "</div>";
        })
        .catch(function () {
          home.innerHTML = '<p class="nxb-empty">Homepage check failed — are you online?</p>';
        });
    }
    body.querySelector("[data-nxb-recheck]").addEventListener("click", check);
    body.querySelector("[data-nxb-copy-all]").addEventListener("click", function () {
      copyText(SEO_FILES.filter(function (f) { return f !== "robots.txt"; }).join("\n"), this);
    });
    body.querySelector("[data-nxb-copy-home]").addEventListener("click", function () {
      copyText(location.origin + "/", this);
    });
    body.querySelectorAll("[data-step]").forEach(function (box) {
      box.addEventListener("change", function () {
        state.steps[box.dataset.step] = box.checked;
        persist();
      });
    });
    check();
  }

  /* ================= Cloud Search ================= */
  function flattenText(value, out, depth) {
    out = out || []; depth = depth || 0;
    if (depth > 5 || out.join(" ").length > 6000) return out;
    if (Array.isArray(value)) {
      value.slice(0, 60).forEach(function (v) { flattenText(v, out, depth + 1); });
    } else if (value && typeof value === "object") {
      Object.keys(value).forEach(function (k) {
        if (!SECRET_KEY.test(k)) flattenText(value[k], out, depth + 1);
      });
    } else if (value != null && value !== "") out.push(String(value));
    return out;
  }
  function buildCloudSearch(body, app) {
    var raw = loadRaw("cloudsearch", {});
    var recent = (raw && Array.isArray(raw.recent)) ? raw.recent.slice(0, 8) : [];
    body.innerHTML = shell(app,
      "Search Nexus apps, your local Nexus data in this browser, and the web — in one place. The vault is never searched.",
      '<form class="nxb-form" data-nxb-form><div class="nxb-row"><div class="nxb-grow">' +
      field("Search everything", input("q", "", "Search apps, your Nexus data, and the web…",
        "search", 'autocomplete="off"')) + "</div>" +
      '<button class="nxb-btn" type="submit" style="align-self:end">Search</button></div>' +
      '<div class="nxb-row">' +
      '<label class="nxb-check"><input type="checkbox" name="apps" checked> Nexus apps</label>' +
      '<label class="nxb-check"><input type="checkbox" name="local" checked> My local Nexus data</label>' +
      '<label class="nxb-check"><input type="checkbox" name="web" checked> Web</label></div></form>' +
      '<div class="nxb-row" data-nxb-recent></div>' +
      '<div class="nxb-wrap" data-nxb-out><p class="nxb-empty">Try a name, a product, an assignment, or anything on the web. Local results come only from this browser (nexus-app-* data, vault excluded) — this is not a cloud account search.</p></div>' +
      '<p class="nxb-status" data-nxb-status role="status" aria-live="polite"></p>');
    var form = body.querySelector("[data-nxb-form]"), out = body.querySelector("[data-nxb-out]");

    function renderRecent() {
      var box = body.querySelector("[data-nxb-recent]");
      box.innerHTML = recent.length
        ? '<span class="nxb-note" style="align-self:center">Recent:</span>' + recent.map(function (q, i) {
            return '<button class="nxb-chip" type="button" data-recent="' + i + '">' +
              esc(q) + "</button>";
          }).join("") +
          '<button class="nxb-chip" type="button" data-clear-recent>Clear</button>'
        : "";
      box.querySelectorAll("[data-recent]").forEach(function (b) {
        b.addEventListener("click", function () {
          form.elements.q.value = recent[Number(b.dataset.recent)];
          form.requestSubmit();
        });
      });
      var clear = box.querySelector("[data-clear-recent]");
      if (clear) clear.addEventListener("click", function () {
        recent = []; save("cloudsearch", { recent: recent }); renderRecent();
      });
    }
    function snippet(text, q) {
      var lower = text.toLowerCase(), idx = lower.indexOf(q);
      if (idx === -1) return text.slice(0, 180);
      var start = Math.max(0, idx - 70);
      return (start ? "…" : "") + text.slice(start, idx + q.length + 110) +
        (idx + q.length + 110 < text.length ? "…" : "");
    }
    function searchLocal(q) {
      var results = [];
      var data = localAppData(); /* vault/secrets already excluded + scrubbed */
      Object.keys(data).forEach(function (key) {
        if (key === "nexus-app-cloudsearch") return; /* own recent searches */
        var text = flattenText(data[key]).join(" · ");
        if (text.toLowerCase().indexOf(q) === -1) return;
        var id = key.replace(/^nexus-app-/, "");
        results.push({ key: key, id: id, text: text });
      });
      return results.slice(0, 12);
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = formValues(form);
      var qRaw = String(v.q || "").trim(), q = qRaw.toLowerCase();
      if (!q) { setStatus(body, "Type something to search.", true); return; }
      recent = [qRaw].concat(recent.filter(function (r) {
        return r.toLowerCase() !== q;
      })).slice(0, 8);
      save("cloudsearch", { recent: recent }); renderRecent();
      var html = "", counts = [];
      if (v.apps) {
        var apps = (window.NEXUS_APP_REGISTRY || []).filter(function (a) {
          return (a.title + " " + a.sub + " " + a.category + " " + (a.aliases || ""))
            .toLowerCase().indexOf(q) !== -1;
        }).slice(0, 12);
        counts.push(apps.length + " apps");
        html += '<section class="nxb-card"><h3>Nexus apps</h3>' +
          (apps.length ? '<div class="nxb-grid">' + apps.map(function (a) {
            return '<button class="nxb-btn ghost" type="button" data-nxb-open="' + esc(a.id) +
              '" style="justify-content:flex-start;text-align:left">' + esc(a.title) +
              " — " + esc(a.sub) + "</button>";
          }).join("") + "</div>"
          : '<p class="nxb-empty">No Nexus app matches “' + esc(qRaw) + '”.</p>') + "</section>";
      }
      if (v.local) {
        var local = searchLocal(q);
        counts.push(local.length + " local");
        html += '<section class="nxb-card"><h3>My local Nexus data</h3>' +
          (local.length ? '<div class="nxb-list">' + local.map(function (r) {
            var meta = (window.NEXUS_APPS_BY_ID || {})[r.id];
            var openId = meta ? r.id : (r.id === "opens" ? "analytics" : "");
            return '<div class="nxb-item"><div><strong>' +
              esc(meta ? meta.title : r.key) + "</strong><span>" +
              esc(snippet(r.text, q)) + "</span><span>" + esc(r.key) + "</span></div>" +
              (openId ? '<button class="nxb-btn ghost small" type="button" data-nxb-open="' +
                esc(openId) + '">Open</button>' : "") + "</div>";
          }).join("") + "</div>"
          : '<p class="nxb-empty">Nothing in this browser\'s Nexus data matches. (Vault is excluded on purpose.)</p>') +
          "</section>";
      }
      if (v.web) {
        html += '<section class="nxb-card"><h3>Web</h3><div data-nxb-web>' +
          '<p class="nxb-empty">Searching the web…</p></div></section>';
      }
      out.innerHTML = html || '<p class="nxb-empty">Pick at least one source above.</p>';
      bindOpen(out);
      setStatus(body, counts.length ? "Found " + counts.join(" · ") +
        (v.web ? " · web searching…" : ".") : "");
      if (!v.web) return;
      fetch("/api/search", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: qRaw, type: "all" })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) throw new Error(d.error || ("Search failed (" + r.status + ")"));
          return d.results || [];
        });
      }).then(function (rows) {
        var box = out.querySelector("[data-nxb-web]");
        if (!box) return;
        box.innerHTML = rows.length ? '<div class="nxb-list">' + rows.slice(0, 14).map(function (r) {
          var url = safeUrl(r.url);
          if (!url) return "";
          return '<a class="nxb-item" href="' + esc(url) +
            '" style="text-decoration:none;color:inherit"><div><strong>' +
            esc(r.title || "Result") + "</strong><span>" +
            esc([r.siteName || r.domain, r.snippet].filter(Boolean).join(" · ")) +
            "</span></div></a>";
        }).join("") + "</div>"
          : '<p class="nxb-empty">No web results came back. Try different words.</p>';
        setStatus(body, "Found " + counts.concat([rows.length + " web"]).join(" · ") + ".");
      }).catch(function (err) {
        var box = out.querySelector("[data-nxb-web]");
        if (box) box.innerHTML = '<p class="nxb-empty">Web search failed (' +
          esc(err.message) + "). App/local results above still work.</p>";
      });
    });
    renderRecent();
    setTimeout(function () { form.elements.q.focus(); }, 120);
  }

  /* ================= wrap ================= */
  var BUILDERS = {
    account: buildAccount, meet: buildMeet, wallet: buildWallet,
    classroom: buildClassroom, business: buildBusiness, ads: buildAds,
    analytics: buildAnalytics, merchant: buildMerchant,
    searchconsole: buildSearchConsole, cloudsearch: buildCloudSearch
  };
  function build(body, app) {
    var builder = app && BUILDERS[app.id];
    if (builder) return builder(body, app);
    return prevBuild(body, app);
  }
  build.__nxbWrapped = true;
  build.__nxbPrev = prevBuild;
  window.NexusMiniApps = Object.assign({}, window.NexusMiniApps, { build: build });
  window.NexusProBusiness = { apps: Object.keys(BUILDERS) };
})();

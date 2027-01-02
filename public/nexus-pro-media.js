/* Nexus Pro Media — real-service overrides for 12 mini-apps.
   Loaded AFTER nexus-apps.js: wraps window.NexusMiniApps.build and only
   intercepts the ids below; every other app falls through to the original.
   Sources are real and labelled: Nexus /api/search + /api/ai, Audius full
   songs, Apple iTunes 30-second previews (labelled), Open Library,
   iTunes podcasts + publisher RSS, Wikipedia, OpenStreetMap Nominatim.
   Fetch failures always render an error with Retry — never blank, never
   fake results. Shopping has no checkout; Ad Center is honest that Nexus
   shows no ads. All state is localStorage in this browser. */
(function () {
  "use strict";
  var IDS = ["translate","browser","store","music","tv","shopping","books",
             "arts","podcasts","travel","adcenter","extensions"];

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    if (/^\/(?!\/)/.test(u)) return u;
    try { var x = new URL(u); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : ""; }
    catch (e) { return ""; }
  }
  function load(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null");
      return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function fetchJson(url, opts, timeoutMs) {
    opts = opts || {};
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 15000) : null;
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.text().then(function (t) {
        var d = null; try { d = JSON.parse(t); } catch (e) {}
        if (!r.ok) throw new Error((d && d.error) || ("Request failed (HTTP " + r.status + ")"));
        if (d == null) throw new Error("The service sent an unreadable reply.");
        return d;
      });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      if (err && err.name === "AbortError") throw new Error("The service took too long to answer.");
      throw err instanceof Error ? err : new Error(String(err));
    });
  }
  function nexusSearch(q, type) {
    return fetchJson("/api/search", { method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: q, type: type || "web" }) }, 25000)
      .then(function (d) { return Array.isArray(d.results) ? d.results : []; });
  }
  /* iTunes Search API: fetch first, JSONP fallback (works where CORS blocks). */
  function itunes(params) {
    var url = "https://itunes.apple.com/search?" + params;
    return fetchJson(url, {}, 12000).catch(function () {
      return new Promise(function (resolve, reject) {
        var cb = "nxmCb" + Math.random().toString(36).slice(2, 9);
        var s = document.createElement("script");
        var timer = setTimeout(function () { cleanup(); reject(new Error("Apple catalog did not answer.")); }, 6000);
        function cleanup() { clearTimeout(timer); delete window[cb]; s.remove(); }
        window[cb] = function (d) { cleanup(); resolve(d || {}); };
        s.onerror = function () { cleanup(); reject(new Error("Apple catalog could not load.")); };
        s.src = url + "&callback=" + cb;
        document.head.appendChild(s);
      });
    });
  }
  function loading(el, msg) {
    el.innerHTML = '<p class="nxm-note nxm-loading" role="status">' + esc(msg || "Loading…") + "</p>";
  }
  function errorBox(el, err, retry, what) {
    el.innerHTML = '<div class="nxm-error" role="alert"><strong>' +
      esc(what || "That could not load.") + "</strong><span>" +
      esc((err && err.message) || String(err || "Unknown error")) +
      '</span><button type="button" class="nxm-btn" data-nxm-retry>Retry</button></div>';
    var b = el.querySelector("[data-nxm-retry]");
    if (b && retry) b.addEventListener("click", retry);
  }
  function emptyBox(el, msg) {
    el.innerHTML = '<p class="nxm-note nxm-empty">' + esc(msg) + "</p>";
  }
  function openApp(id) { if (window.NexusOpenApp) window.NexusOpenApp(id); }
  function shell(body, app, note, inner) {
    var g = (app && app.g) || ["#6d4bd8", "#38c6d8"];
    body.innerHTML = '<div class="nxm" data-nxm-app="' + esc(app.id) +
      '" style="--nxm-g1:' + esc(g[0]) + ";--nxm-g2:" + esc(g[1]) + '">' +
      '<div class="nxm-hero"><h2>' + esc(app.title || app.id) + "</h2><p>" +
      esc(note) + "</p></div>" + inner + "</div>";
    return body.querySelector(".nxm");
  }
  function tabsHtml(tabs, active) {
    return '<div class="nxm-tabs" role="tablist">' + tabs.map(function (t) {
      return '<button type="button" role="tab" class="nxm-tab' +
        (t[0] === active ? " nxm-on" : "") + '" data-nxm-tab="' + t[0] +
        '" aria-selected="' + (t[0] === active) + '">' + esc(t[1]) + "</button>";
    }).join("") + "</div>";
  }
  function bindTabs(root, onPick) {
    root.querySelectorAll("[data-nxm-tab]").forEach(function (b) {
      b.addEventListener("click", function () {
        root.querySelectorAll("[data-nxm-tab]").forEach(function (x) {
          x.classList.toggle("nxm-on", x === b);
          x.setAttribute("aria-selected", x === b ? "true" : "false");
        });
        onPick(b.dataset.nxmTab);
      });
    });
  }
  function resultCard(r, extra) {
    var url = safeUrl(r.url);
    return '<div class="nxm-card"><a class="nxm-card-main" href="' + esc(url || "#") + '">' +
      (r.thumb ? '<img class="nxm-thumb" src="' + esc(safeUrl(r.thumb)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
      "<span><strong>" + esc(r.title || "Result") + "</strong><small>" +
      esc([r.siteName || r.domain, r.snippet].filter(Boolean).join(" · ")) +
      "</small></span></a>" + (extra || "") + "</div>";
  }

  /* ---------------- style (nxm-*, 44px touch targets) ---------------- */
  function injectStyle() {
    if (document.getElementById("nxm-style")) return;
    var st = document.createElement("style");
    st.id = "nxm-style";
    st.textContent = [
      ".nxm{padding:20px;box-sizing:border-box;height:100%;overflow-y:auto;color:#23264a;background:#f7f7fd;font:inherit}",
      ".nxm *{box-sizing:border-box}",
      ".nxm-hero{border-radius:22px;padding:20px;color:#fff;margin-bottom:16px;background:linear-gradient(135deg,var(--nxm-g1,#6d4bd8),var(--nxm-g2,#38c6d8))}",
      ".nxm-hero h2{margin:0 0 6px;font-size:28px;letter-spacing:-.02em}",
      ".nxm-hero p{margin:0;opacity:.94;line-height:1.5;font-size:14px}",
      ".nxm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:10px 18px;border:0;border-radius:999px;cursor:pointer;text-decoration:none;background:linear-gradient(135deg,var(--nxm-accent,var(--nxm-g1,#6d4bd8)),var(--nxm-g2,#38c6d8));color:#fff;font:inherit;font-weight:750;font-size:14px}",
      ".nxm-btn.nxm-ghost{background:#ece9fb;color:#4c2bb3}",
      ".nxm-btn.nxm-on{outline:3px solid color-mix(in srgb,var(--nxm-accent,#6d4bd8) 45%,transparent)}",
      ".nxm-btn:disabled{opacity:.55;cursor:default}",
      ".nxm-iconbtn{min-width:44px;min-height:44px;padding:8px 12px;border:0;border-radius:999px;background:#ece9fb;color:#4c2bb3;cursor:pointer;font:inherit;font-weight:700}",
      ".nxm-iconbtn.nxm-on{background:var(--nxm-accent,#6d4bd8);color:#fff}",
      ".nxm-form{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}",
      ".nxm-form input[type=search],.nxm-form input:not([type]),.nxm-form select,.nxm-input,.nxm-select,.nxm-textarea{flex:1;min-width:160px;min-height:44px;padding:11px 14px;border-radius:14px;border:1px solid #ddd6fe;background:#fff;color:#23264a;font:inherit;outline:none}",
      ".nxm-textarea{width:100%;line-height:1.55;resize:vertical}",
      ".nxm-form input:focus,.nxm-input:focus,.nxm-select:focus,.nxm-textarea:focus{border-color:var(--nxm-accent,#6d4bd8);box-shadow:0 0 0 3px color-mix(in srgb,var(--nxm-accent,#6d4bd8) 22%,transparent)}",
      ".nxm-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}",
      ".nxm-tab{min-height:44px;padding:10px 18px;border:1px solid #ddd6fe;border-radius:999px;background:#fff;color:#4c2bb3;cursor:pointer;font:inherit;font-weight:750}",
      ".nxm-tab.nxm-on{background:var(--nxm-accent,#6d4bd8);color:#fff;border-color:transparent}",
      ".nxm-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}",
      ".nxm-chip{min-height:44px;padding:9px 16px;border:1px solid #e4e0f7;border-radius:999px;background:#fff;color:#23264a;cursor:pointer;font:inherit;font-weight:650;font-size:13.5px}",
      ".nxm-chip.nxm-on{background:#ece9fb;border-color:var(--nxm-accent,#6d4bd8);color:#4c2bb3}",
      ".nxm-note{color:#6b6f96;font-size:13.5px;line-height:1.55}",
      ".nxm-empty,.nxm-loading{padding:22px;text-align:center;background:#fff;border:1px dashed #ddd6fe;border-radius:16px}",
      ".nxm-error{display:grid;gap:8px;justify-items:start;padding:18px;background:#fff5f5;border:1px solid #f3c2c2;border-radius:16px;color:#7a1f1f;line-height:1.5}",
      ".nxm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}",
      ".nxm-list{display:grid;gap:10px}",
      ".nxm-card{display:flex;gap:12px;align-items:center;padding:14px 16px;background:#fff;border:1px solid #e4e0f7;border-radius:16px;line-height:1.45}",
      ".nxm-card-main{flex:1;min-width:0;display:flex;gap:12px;align-items:center;color:#23264a;text-decoration:none}",
      ".nxm-card strong{display:block;overflow-wrap:anywhere}",
      ".nxm-card small{color:#6b6f96;overflow-wrap:anywhere}",
      ".nxm-thumb{width:64px;height:64px;object-fit:cover;border-radius:12px;flex:0 0 auto;background:#ece9fb}",
      ".nxm-thumb-wide{width:112px;height:64px}",
      ".nxm-badge{display:inline-block;padding:2px 9px;border-radius:999px;background:#e7f7ee;color:#0b6b3a;font-size:11.5px;font-weight:800;white-space:nowrap}",
      ".nxm-badge.nxm-preview{background:#fff3d6;color:#8a5a00}",
      ".nxm-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}",
      ".nxm-rowbtns{display:flex;gap:6px;flex-wrap:wrap;align-items:center;flex:0 0 auto}",
      ".nxm-h3{margin:20px 0 10px;font-size:17px}",
      ".nxm-frame{width:100%;height:min(56dvh,560px);border:1px solid #ddd6fe;border-radius:18px;background:#fff}",
      ".nxm-toggle{display:flex;align-items:center;gap:12px;padding:14px 16px;background:#fff;border:1px solid #e4e0f7;border-radius:16px;cursor:pointer;min-height:44px}",
      ".nxm-toggle>span{flex:1;min-width:0}.nxm-toggle small{display:block;color:#6b6f96;line-height:1.45}",
      ".nxm-toggle input{width:26px;height:26px;accent-color:var(--nxm-accent,#6d4bd8);flex:0 0 auto}",
      ".nxm-swatches{display:flex;gap:10px;flex-wrap:wrap}",
      ".nxm-swatch{width:48px;height:48px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #ddd6fe;cursor:pointer;padding:0}",
      ".nxm-swatch.nxm-on{box-shadow:0 0 0 3px var(--nxm-accent,#6d4bd8)}",
      ".nxm-table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e4e0f7;border-radius:16px;overflow:hidden}",
      ".nxm-table th,.nxm-table td{padding:12px;text-align:left;border-top:1px solid #eeeafd;vertical-align:top;overflow-wrap:anywhere}",
      ".nxm-table th{background:#ece9fb;color:#4c2bb3;border-top:0}",
      ".nxm-player{position:sticky;bottom:0;margin-top:16px;padding:14px;background:#141a3c;color:#fff;border-radius:20px;box-shadow:0 14px 34px rgba(20,26,60,.35)}",
      ".nxm-player .nxm-now{display:flex;gap:12px;align-items:center;min-width:0}",
      ".nxm-player .nxm-now strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".nxm-player .nxm-now small{color:#c9cdf5}",
      ".nxm-player input[type=range]{flex:1;min-height:44px;accent-color:#5eead4}",
      ".nxm-player .nxm-iconbtn{background:#232a55;color:#eef2ff}",
      ".nxm-player .nxm-iconbtn.nxm-on{background:#5eead4;color:#141a3c}",
      ".nxm-track.nxm-playing{border-color:var(--nxm-accent,#6d4bd8);background:#f3f0ff}",
      ".nxm-browsertabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}",
      ".nxm-browsertab{display:inline-flex;align-items:center;gap:6px;min-height:44px;max-width:220px;padding:8px 8px 8px 14px;border:1px solid #ddd6fe;border-radius:12px 12px 0 0;background:#ece9fb;color:#23264a;cursor:pointer;font:inherit;font-weight:650}",
      ".nxm-browsertab.nxm-on{background:#fff;border-bottom-color:#fff}",
      ".nxm-browsertab .nxm-tabtitle{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".nxm-browsertab .nxm-tabclose{min-width:32px;min-height:32px;border:0;border-radius:50%;background:transparent;cursor:pointer;font:inherit}",
      "body.nxm-dark .nxm{background:#10182e;color:#eef2ff}",
      "body.nxm-dark .nxm-card,body.nxm-dark .nxm-toggle,body.nxm-dark .nxm-table,body.nxm-dark .nxm-empty,body.nxm-dark .nxm-loading{background:#1b2440;border-color:#33415e;color:#eef2ff}",
      "body.nxm-dark .nxm-card-main{color:#eef2ff}",
      "body.nxm-dark .nxm-card small,body.nxm-dark .nxm-note,body.nxm-dark .nxm-toggle small{color:#a5b4d8}",
      "body.nxm-dark .nxm-form input,body.nxm-dark .nxm-input,body.nxm-dark .nxm-select,body.nxm-dark .nxm-textarea{background:#1b2440;border-color:#33415e;color:#eef2ff}",
      "body.nxm-dark .nxm-tab,body.nxm-dark .nxm-chip{background:#1b2440;border-color:#33415e;color:#eef2ff}",
      "body.nxm-dark .nxm-btn.nxm-ghost,body.nxm-dark .nxm-iconbtn{background:#2b3560;color:#dbe4ff}",
      "body.nxm-dark .nxm-win{background:#10182e}",
      "body.nxm-dark .nxm-win-body{background:#10182e}",
      "body.nxm-hide-doodle [data-year-doodle]{display:none!important}",
      "body.nxm-reduce-motion *,body.nxm-reduce-motion *::before,body.nxm-reduce-motion *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}",
      "body.nxm-compact .nxm{padding:12px}body.nxm-compact .nxm-card{padding:10px 12px}body.nxm-compact .nxm-hero{padding:14px}",
      "@media(max-width:640px){.nxm{padding:14px}.nxm-hero h2{font-size:24px}.nxm-grid{grid-template-columns:1fr 1fr}.nxm-card{flex-wrap:wrap}.nxm-thumb-wide{width:100%;height:auto;aspect-ratio:16/9}.nxm-form>*{flex:1 1 auto}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  /* ---------------- Extensions prefs (applied on load too) ---------------- */
  var EXT_KEY = "nexus-app-extensions"; /* same key the original app used */
  function extPrefs() {
    var p = load(EXT_KEY, {}) || {};
    return {
      accent: /^#[0-9a-f]{6}$/i.test(p.accent || "") ? p.accent : "#6d4bd8",
      dark: !!p.dark, compact: !!p.compact,
      holiday: p.holiday !== false, doodle: p.doodle !== false,
      reduceMotion: !!p.reduceMotion,
      textSize: ["normal","large","xlarge"].indexOf(p.textSize) >= 0 ? p.textSize : "normal"
    };
  }
  function applyExtensions(p) {
    p = p || extPrefs();
    if (!document.body) return p;
    document.documentElement.style.setProperty("--nxm-accent", p.accent);
    document.body.style.setProperty("--nxm-accent", p.accent);
    document.body.style.setProperty("--nx-violet", p.accent);
    document.body.classList.toggle("nxm-dark", p.dark);
    document.body.classList.toggle("president-dark", p.dark);
    document.body.classList.toggle("nx-compact-launcher", p.compact);
    document.body.classList.toggle("nxm-compact", p.compact);
    document.body.classList.toggle("nxm-hide-doodle", !(p.holiday && p.doodle));
    document.body.classList.toggle("nxm-reduce-motion", p.reduceMotion);
    document.documentElement.style.fontSize =
      p.textSize === "xlarge" ? "125%" : p.textSize === "large" ? "112.5%" : "";
    return p;
  }

  /* ---------------- Translate (/api/ai, NDJSON stream) ---------------- */
  var LANGS = ["English","Spanish","French","German","Italian","Portuguese","Dutch",
    "Hindi","Telugu","Tamil","Bengali","Urdu","Japanese","Korean","Chinese (Simplified)",
    "Arabic","Russian","Turkish","Vietnamese","Thai","Indonesian","Polish","Ukrainian"];
  function buildTranslate(body, app) {
    var history = load("nexus-pro-translate-history", []);
    if (!Array.isArray(history)) history = [];
    var root = shell(body, app,
      "Translate with Nexus AI, streamed live. AI translation can err — check important text before relying on it.",
      '<div class="nxm-form"><select class="nxm-select" data-from aria-label="From language">' +
      '<option>Auto-detect</option>' + LANGS.map(function (l) { return "<option>" + l + "</option>"; }).join("") +
      '</select><button type="button" class="nxm-iconbtn" data-swap aria-label="Swap languages">⇄</button>' +
      '<select class="nxm-select" data-to aria-label="To language">' +
      LANGS.map(function (l) { return "<option" + (l === "Spanish" ? " selected" : "") + ">" + l + "</option>"; }).join("") +
      "</select></div>" +
      '<textarea class="nxm-textarea" data-in rows="6" maxlength="4000" placeholder="Type text to translate…" aria-label="Text to translate"></textarea>' +
      '<div class="nxm-actions"><button type="button" class="nxm-btn" data-go>Translate</button>' +
      '<span class="nxm-note" data-count>0 / 4000</span></div>' +
      '<div data-out style="margin-top:14px"><p class="nxm-note nxm-empty">Translation appears here.</p></div>' +
      '<h3 class="nxm-h3">History</h3><div data-history></div>');
    var input = root.querySelector("[data-in]"), from = root.querySelector("[data-from]"),
        to = root.querySelector("[data-to]"), out = root.querySelector("[data-out]"),
        histEl = root.querySelector("[data-history]"), count = root.querySelector("[data-count]");
    function renderHistory() {
      histEl.innerHTML = history.length
        ? '<div class="nxm-list">' + history.slice(0, 20).map(function (h, i) {
            return '<div class="nxm-card"><span class="nxm-card-main"><span><strong>' +
              esc(h.text.slice(0, 90)) + "</strong><small>" + esc(h.from + " → " + h.to + " · " +
              h.result.slice(0, 90)) + '</small></span></span><span class="nxm-rowbtns">' +
              '<button type="button" class="nxm-iconbtn" data-restore="' + i + '">Use</button></span></div>';
          }).join("") + '</div><div class="nxm-actions"><button type="button" class="nxm-btn nxm-ghost" data-clear>Clear history</button></div>'
        : '<p class="nxm-note">No translations yet. They are saved in this browser only.</p>';
      histEl.querySelectorAll("[data-restore]").forEach(function (b) {
        b.addEventListener("click", function () {
          var h = history[Number(b.dataset.restore)]; if (!h) return;
          input.value = h.text; from.value = h.from; to.value = h.to;
          count.textContent = input.value.length + " / 4000"; showResult(h.result);
        });
      });
      var clear = histEl.querySelector("[data-clear]");
      if (clear) clear.addEventListener("click", function () {
        history = []; save("nexus-pro-translate-history", history); renderHistory();
      });
    }
    function showResult(text) {
      out.innerHTML = '<div class="nxm-card"><span class="nxm-card-main"><span><strong style="white-space:pre-wrap">' +
        esc(text) + '</strong><small>Translated to ' + esc(to.value) + " by Nexus AI</small></span></span>" +
        '<span class="nxm-rowbtns"><button type="button" class="nxm-iconbtn" data-copy>Copy</button>' +
        '<button type="button" class="nxm-iconbtn" data-speak>🔊 Listen</button></span></div>';
      out.querySelector("[data-copy]").addEventListener("click", function (e) {
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () {
          e.target.textContent = "Copied ✓";
        }).catch(function () { e.target.textContent = "Copy failed"; });
      });
      out.querySelector("[data-speak]").addEventListener("click", function (e) {
        if (!("speechSynthesis" in window)) { e.target.textContent = "No voice here"; return; }
        speechSynthesis.cancel();
        speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      });
    }
    function translate() {
      var text = input.value.trim();
      if (!text) { emptyBox(out, "Type some text first, then tap Translate."); return; }
      loading(out, "Translating…");
      var prompt = "Translate the following text" +
        (from.value === "Auto-detect" ? "" : " from " + from.value) + " to " + to.value +
        ". Reply with only the translation, no quotes or explanation:\n\n" + text;
      fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }) })
        .then(function (r) {
          if (!r.ok) return r.text().then(function (t) {
            var d = null; try { d = JSON.parse(t); } catch (e) {}
            throw new Error((d && d.error) || ("Translation failed (HTTP " + r.status + ")"));
          });
          var answer = "", streamErr = "";
          function feed(chunk) {
            chunk.split(/\n/).forEach(function (line) {
              if (!line.trim()) return;
              try { var o = JSON.parse(line);
                if (o.content) answer += o.content;
                if (o.error) streamErr = o.error;
              } catch (e) {}
            });
            if (answer) out.innerHTML = '<div class="nxm-card"><span class="nxm-card-main"><span><strong style="white-space:pre-wrap">' +
              esc(answer) + "</strong><small>Translating…</small></span></span></div>";
          }
          if (r.body && r.body.getReader) {
            var reader = r.body.getReader(), dec = new TextDecoder(), buf = "";
            var pump = function () {
              return reader.read().then(function (res) {
                if (res.done) { if (buf) feed(buf); return; }
                buf += dec.decode(res.value, { stream: true });
                var cut = buf.lastIndexOf("\n");
                if (cut >= 0) { feed(buf.slice(0, cut)); buf = buf.slice(cut + 1); }
                return pump();
              });
            };
            return pump().then(function () { return { answer: answer, err: streamErr }; });
          }
          return r.text().then(function (t) { feed(t); return { answer: answer, err: streamErr }; });
        })
        .then(function (res) {
          var result = (res.answer || "").trim();
          if (!result) throw new Error(res.err || "No translation came back. Try again.");
          showResult(result);
          history.unshift({ text: text, from: from.value, to: to.value, result: result, at: Date.now() });
          history = history.slice(0, 30);
          save("nexus-pro-translate-history", history); renderHistory();
        })
        .catch(function (err) { errorBox(out, err, translate, "Translation failed."); });
    }
    input.addEventListener("input", function () {
      count.textContent = input.value.length + " / 4000";
    });
    root.querySelector("[data-go]").addEventListener("click", translate);
    root.querySelector("[data-swap]").addEventListener("click", function () {
      if (from.value === "Auto-detect") { from.value = to.value; return; }
      var t = from.value; from.value = to.value; to.value = t;
    });
    renderHistory();
    setTimeout(function () { input.focus(); }, 120);
  }

  /* ---------------- Browser (tabs / history / bookmarks / viewer) ---------------- */
  function buildBrowser(body, app) {
    var state = load("nexus-pro-browser", null) || {};
    var tabs = Array.isArray(state.tabs) && state.tabs.length ? state.tabs
      : [{ id: "t1", title: "Wikipedia", stack: ["https://en.wikipedia.org/wiki/Search_engine"], at: 0 }];
    var activeId = state.activeId || tabs[0].id;
    var history = Array.isArray(state.history) ? state.history : [];
    var bookmarks = Array.isArray(state.bookmarks) ? state.bookmarks : [];
    var panel = ""; /* "", "history", "bookmarks" */
    var root = shell(body, app,
      "Web in Nexus: pages open in the Nexus viewer. Some sites refuse embedding — use Open site if a page stays blank. Searches use Nexus web search.",
      '<div class="nxm-browsertabs" data-tabs></div>' +
      '<form class="nxm-form" data-addr-form>' +
      '<button type="button" class="nxm-iconbtn" data-back aria-label="Back">←</button>' +
      '<button type="button" class="nxm-iconbtn" data-fwd aria-label="Forward">→</button>' +
      '<button type="button" class="nxm-iconbtn" data-reload aria-label="Reload">↻</button>' +
      '<input type="search" data-addr placeholder="Website or search…" aria-label="Website or search" autocomplete="off">' +
      '<button class="nxm-btn">Go</button>' +
      '<button type="button" class="nxm-iconbtn" data-star aria-label="Bookmark this page">☆</button></form>' +
      '<div class="nxm-chips"><button type="button" class="nxm-chip" data-panel="history">History</button>' +
      '<button type="button" class="nxm-chip" data-panel="bookmarks">Bookmarks</button>' +
      '<a class="nxm-chip" data-external href="#" style="text-decoration:none;display:inline-flex;align-items:center">Open site ↗</a></div>' +
      '<div data-pane></div>');
    var tabsEl = root.querySelector("[data-tabs]"), pane = root.querySelector("[data-pane]"),
        addr = root.querySelector("[data-addr]"), star = root.querySelector("[data-star]"),
        external = root.querySelector("[data-external]");
    function active() {
      return tabs.filter(function (t) { return t.id === activeId; })[0] || tabs[0];
    }
    function persist() {
      save("nexus-pro-browser", { tabs: tabs.slice(0, 12), activeId: activeId,
        history: history.slice(0, 60), bookmarks: bookmarks.slice(0, 60) });
    }
    function titleFor(url) {
      try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return url; }
    }
    function renderTabs() {
      tabsEl.innerHTML = tabs.map(function (t) {
        return '<span class="nxm-browsertab' + (t.id === activeId ? " nxm-on" : "") +
          '" data-tab="' + t.id + '" role="tab" tabindex="0"><span class="nxm-tabtitle">' +
          esc(t.title || "New tab") + '</span><button type="button" class="nxm-tabclose" data-close="' +
          t.id + '" aria-label="Close tab">×</button></span>';
      }).join("") + '<button type="button" class="nxm-iconbtn" data-newtab aria-label="New tab">＋</button>';
      tabsEl.querySelectorAll("[data-tab]").forEach(function (el) {
        el.addEventListener("click", function (e) {
          if (e.target.dataset.close) return;
          activeId = el.dataset.tab; panel = ""; persist(); render();
        });
      });
      tabsEl.querySelectorAll("[data-close]").forEach(function (b) {
        b.addEventListener("click", function () {
          tabs = tabs.filter(function (t) { return t.id !== b.dataset.close; });
          if (!tabs.length) tabs = [{ id: "t" + Date.now(), title: "New tab", stack: [], at: -1 }];
          if (!tabs.some(function (t) { return t.id === activeId; })) activeId = tabs[0].id;
          persist(); render();
        });
      });
      tabsEl.querySelector("[data-newtab]").addEventListener("click", function () {
        var t = { id: "t" + Date.now(), title: "New tab", stack: [], at: -1 };
        tabs.push(t); activeId = t.id; panel = ""; persist(); render();
        addr.focus();
      });
    }
    function navigate(url, title) {
      url = safeUrl(url); if (!url) return;
      var t = active();
      t.stack = t.stack.slice(0, t.at + 1); t.stack.push(url); t.at = t.stack.length - 1;
      t.title = title || titleFor(url);
      history.unshift({ url: url, title: t.title, at: Date.now() });
      history = history.slice(0, 60);
      panel = ""; persist(); render();
    }
    function renderPane() {
      var t = active(), url = t.stack[t.at] || "";
      addr.value = url;
      external.href = url || "#";
      star.textContent = bookmarks.some(function (b) { return b.url === url; }) ? "★" : "☆";
      root.querySelector("[data-back]").disabled = t.at <= 0;
      root.querySelector("[data-fwd]").disabled = t.at >= t.stack.length - 1;
      root.querySelectorAll("[data-panel]").forEach(function (c) {
        c.classList.toggle("nxm-on", c.dataset.panel === panel);
      });
      if (panel === "history" || panel === "bookmarks") {
        var rows = panel === "history" ? history : bookmarks;
        pane.innerHTML = rows.length
          ? '<div class="nxm-list">' + rows.map(function (r, i) {
              return '<div class="nxm-card"><button type="button" class="nxm-card-main" data-go="' + i +
                '" style="background:none;border:0;font:inherit;text-align:left;cursor:pointer;min-height:44px"><span><strong>' +
                esc(r.title || r.url) + "</strong><small>" + esc(r.url) + '</small></span></button>' +
                '<span class="nxm-rowbtns"><button type="button" class="nxm-iconbtn" data-del="' + i + '">Remove</button></span></div>';
            }).join("") + "</div>" +
            (panel === "history" ? '<div class="nxm-actions"><button type="button" class="nxm-btn nxm-ghost" data-clear>Clear history</button></div>' : "")
          : '<p class="nxm-note nxm-empty">Nothing here yet — ' +
            (panel === "history" ? "pages you open will appear here." : "tap ☆ on a page to bookmark it.") + "</p>";
        pane.querySelectorAll("[data-go]").forEach(function (b) {
          b.addEventListener("click", function () {
            var r = rows[Number(b.dataset.go)]; if (r) navigate(r.url, r.title);
          });
        });
        pane.querySelectorAll("[data-del]").forEach(function (b) {
          b.addEventListener("click", function () {
            rows.splice(Number(b.dataset.del), 1); persist(); renderPane();
          });
        });
        var clear = pane.querySelector("[data-clear]");
        if (clear) clear.addEventListener("click", function () {
          history = []; persist(); renderPane();
        });
        return;
      }
      if (!url) {
        pane.innerHTML = '<p class="nxm-note nxm-empty">Type a website (like wikipedia.org) or a search above.</p>';
        return;
      }
      pane.innerHTML = '<iframe class="nxm-frame" title="Nexus Browser viewer" src="/view?url=' +
        esc(encodeURIComponent(url)) + '"></iframe>' +
        '<p class="nxm-note">Blank page? That site may block embedding. ' +
        '<a href="' + esc(url) + '">Open it directly</a> or search instead.</p>';
    }
    function render() { renderTabs(); renderPane(); }
    function go(raw) {
      var q = String(raw || "").trim(); if (!q) return;
      if (/^https?:\/\//i.test(q)) return navigate(q);
      if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q) && q.indexOf(" ") === -1)
        return navigate("https://" + q);
      panel = "";
      loading(pane, "Searching Nexus for “" + q + "”…");
      nexusSearch(q, "web").then(function (rows) {
        if (!rows.length) { emptyBox(pane, "No results for “" + q + "”. Try other words."); return; }
        pane.innerHTML = '<h3 class="nxm-h3">Results for “' + esc(q) + '”</h3><div class="nxm-list">' +
          rows.slice(0, 15).map(function (r, i) {
            return resultCard(r, '<span class="nxm-rowbtns"><button type="button" class="nxm-iconbtn" data-view="' +
              i + '">View here</button></span>');
          }).join("") + "</div>";
        pane.querySelectorAll("[data-view]").forEach(function (b) {
          b.addEventListener("click", function () {
            var r = rows[Number(b.dataset.view)]; if (r) navigate(r.url, r.title);
          });
        });
        /* plain result links go to the real site (same tab), View here stays in Nexus */
      }).catch(function (err) {
        errorBox(pane, err, function () { go(q); }, "Search failed.");
      });
    }
    root.querySelector("[data-addr-form]").addEventListener("submit", function (e) {
      e.preventDefault(); go(addr.value);
    });
    root.querySelector("[data-back]").addEventListener("click", function () {
      var t = active(); if (t.at > 0) { t.at--; t.title = titleFor(t.stack[t.at]); panel = ""; persist(); render(); }
    });
    root.querySelector("[data-fwd]").addEventListener("click", function () {
      var t = active();
      if (t.at < t.stack.length - 1) { t.at++; t.title = titleFor(t.stack[t.at]); panel = ""; persist(); render(); }
    });
    root.querySelector("[data-reload]").addEventListener("click", function () { panel = ""; renderPane(); });
    star.addEventListener("click", function () {
      var t = active(), url = t.stack[t.at]; if (!url) return;
      var i = bookmarks.findIndex(function (b) { return b.url === url; });
      if (i >= 0) bookmarks.splice(i, 1);
      else bookmarks.unshift({ url: url, title: t.title || titleFor(url), at: Date.now() });
      persist(); renderPane();
    });
    root.querySelectorAll("[data-panel]").forEach(function (c) {
      c.addEventListener("click", function () {
        panel = panel === c.dataset.panel ? "" : c.dataset.panel; renderPane();
      });
    });
    render();
  }

  /* ---------------- Store (registry; install = pin to favorites) ---------------- */
  function favorites() {
    var f = load("nexus2-favorites", []);
    return Array.isArray(f) ? f.filter(function (x) { return typeof x === "string"; }) : [];
  }
  function buildStore(body, app) {
    var root = shell(body, app,
      "Free Nexus apps from the real launcher registry. Install pins the app to your favorites — no download, no payment, nothing leaves this browser.",
      '<form class="nxm-form"><input type="search" data-q placeholder="Search apps…" aria-label="Search apps">' +
      '<button class="nxm-btn">Search</button></form>' +
      tabsHtml([["all","All apps"],["installed","Installed"]], "all") +
      '<div class="nxm-chips" data-cats></div><div data-out></div><div data-detail></div>');
    var out = root.querySelector("[data-out]"), detail = root.querySelector("[data-detail]"),
        qEl = root.querySelector("[data-q]"), catsEl = root.querySelector("[data-cats]");
    var view = "all", cat = "All";
    function registry() {
      return window.NEXUS_APP_REGISTRY ||
        (window.NexusMiniApps && window.NexusMiniApps.registry) || null;
    }
    function render() {
      var apps = registry();
      if (!apps || !apps.length) {
        errorBox(out, new Error("The Nexus app registry has not loaded yet."),
          render, "Store could not load.");
        return;
      }
      var cats = ["All"];
      apps.forEach(function (a) { if (cats.indexOf(a.category) === -1) cats.push(a.category); });
      catsEl.innerHTML = cats.map(function (c) {
        return '<button type="button" class="nxm-chip' + (c === cat ? " nxm-on" : "") +
          '" data-cat="' + esc(c) + '">' + esc(c) + "</button>";
      }).join("");
      catsEl.querySelectorAll("[data-cat]").forEach(function (b) {
        b.addEventListener("click", function () { cat = b.dataset.cat; render(); });
      });
      var favs = favorites(), q = qEl.value.trim().toLowerCase();
      var rows = apps.filter(function (a) {
        if (view === "installed" && favs.indexOf(a.id) === -1) return false;
        if (cat !== "All" && a.category !== cat) return false;
        if (q && (a.title + " " + a.sub + " " + a.category + " " + (a.aliases || ""))
            .toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      if (!rows.length) {
        emptyBox(out, view === "installed"
          ? "No installed (pinned) apps match. Install pins an app to your favorites."
          : "No app matches that search.");
        return;
      }
      out.innerHTML = '<div class="nxm-grid">' + rows.map(function (a) {
        var pinned = favs.indexOf(a.id) !== -1;
        return '<div class="nxm-card" style="display:grid"><button type="button" class="nxm-card-main" data-detail="' +
          esc(a.id) + '" style="background:none;border:0;font:inherit;text-align:left;cursor:pointer;min-height:44px">' +
          '<span class="nxm-thumb" style="display:grid;place-items:center;color:#fff;font-weight:900;background:linear-gradient(135deg,' +
          esc((a.g || [])[0] || "#6d4bd8") + "," + esc((a.g || [])[1] || "#38c6d8") + ')">' +
          esc((a.title || "?").charAt(0)) + "</span><span><strong>" + esc(a.title) +
          "</strong><small>" + esc(a.sub + " · " + a.category) + "</small></span></button>" +
          '<span class="nxm-rowbtns"><span class="nxm-badge">Free</span>' +
          '<button type="button" class="nxm-iconbtn' + (pinned ? " nxm-on" : "") + '" data-pin="' +
          esc(a.id) + '">' + (pinned ? "Installed ✓" : "Install") + "</button></span></div>";
      }).join("") + "</div>";
      out.querySelectorAll("[data-pin]").forEach(function (b) {
        b.addEventListener("click", function () { togglePin(b.dataset.pin); });
      });
      out.querySelectorAll("[data-detail]").forEach(function (b) {
        b.addEventListener("click", function () { showDetail(b.dataset.detail); });
      });
    }
    function togglePin(id) {
      var favs = favorites(), i = favs.indexOf(id);
      if (i >= 0) favs.splice(i, 1); else favs.push(id);
      save("nexus2-favorites", favs);
      render();
      if (detail.dataset.app === id) showDetail(id);
    }
    function showDetail(id) {
      var apps = registry() || [];
      var a = apps.filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      var pinned = favorites().indexOf(id) !== -1;
      detail.dataset.app = id;
      detail.innerHTML = '<div class="nxm-card" style="display:grid;margin-top:16px"><span>' +
        "<strong style=\"font-size:20px\">" + esc(a.title) + "</strong><small>" +
        esc(a.sub + " · " + a.category + " · Free") +
        (a.aliases ? "<br>Also found by: " + esc(a.aliases) : "") +
        "<br>Install = pin to your Nexus favorites in this browser. Uninstall = unpin. " +
        "The app itself is already part of Nexus; nothing downloads.</small></span>" +
        '<span class="nxm-actions"><button type="button" class="nxm-btn" data-open>Open app</button>' +
        '<button type="button" class="nxm-btn nxm-ghost" data-pin2>' +
        (pinned ? "Uninstall (unpin)" : "Install (pin)") + "</button>" +
        '<button type="button" class="nxm-btn nxm-ghost" data-close>Close</button></span></div>';
      detail.querySelector("[data-open]").addEventListener("click", function () { openApp(id); });
      detail.querySelector("[data-pin2]").addEventListener("click", function () { togglePin(id); });
      detail.querySelector("[data-close]").addEventListener("click", function () {
        detail.innerHTML = ""; detail.dataset.app = "";
      });
      detail.scrollIntoView && detail.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    root.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault(); render();
    });
    qEl.addEventListener("input", render);
    bindTabs(root, function (t) { view = t; render(); });
    render();
  }

  /* ---------------- Music (Audius full + Apple 30s previews) ---------------- */
  function audiusTrack(t) {
    return { id: "audius:" + t.id, source: "Audius", kind: "full",
      title: t.title || "Untitled", artist: (t.user && t.user.name) || "Audius artist",
      album: t.genre || "", dur: Number(t.duration) || 0,
      art: (t.artwork && (t.artwork["480x480"] || t.artwork["150x150"])) || "",
      url: "https://api.audius.co/v1/tracks/" + encodeURIComponent(t.id) + "/stream?app_name=Nexus",
      page: "https://audius.co" + (t.permalink || "") };
  }
  function appleTrack(t) {
    return { id: "apple:" + t.trackId, source: "Apple preview", kind: "preview",
      title: t.trackName || "Untitled", artist: t.artistName || "Unknown artist",
      album: t.collectionName || "", dur: 30,
      art: (t.artworkUrl100 || "").replace("100x100", "300x300"),
      url: t.previewUrl || "", page: t.trackViewUrl || "" };
  }
  function buildMusic(body, app) {
    var lib = load("nexus-pro-music", null) || {};
    var liked = Array.isArray(lib.liked) ? lib.liked : [];
    var playlists = Array.isArray(lib.playlists) ? lib.playlists : [];
    var queue = Array.isArray(lib.queue) ? lib.queue : [];
    var shuffle = !!lib.shuffle, repeat = lib.repeat || "off";
    var volume = typeof lib.volume === "number" ? lib.volume : 0.9;
    var current = null, view = "home", lastList = [];
    var root = shell(body, app,
      "Real songs: Audius tracks play in full; Apple catalog tracks are 30-second previews and are labelled that way. Liked songs, playlists and queue save in this browser.",
      tabsHtml([["home","Home"],["search","Search"],["library","Library"]], "home") +
      '<div data-pane></div>' +
      '<div class="nxm-player" data-player hidden>' +
      '<div class="nxm-now"><img class="nxm-thumb" data-p-art alt="" onerror="this.style.visibility=\'hidden\'">' +
      '<span style="flex:1;min-width:0"><strong data-p-title>Nothing playing</strong>' +
      '<small data-p-sub></small></span><span class="nxm-badge" data-p-badge></span></div>' +
      '<div class="nxm-actions" style="align-items:center"><span data-p-cur>0:00</span>' +
      '<input type="range" data-p-seek min="0" max="100" value="0" aria-label="Seek">' +
      '<span data-p-dur>0:00</span></div>' +
      '<div class="nxm-actions">' +
      '<button type="button" class="nxm-iconbtn" data-p-shuffle aria-label="Shuffle">⇄</button>' +
      '<button type="button" class="nxm-iconbtn" data-p-prev aria-label="Previous">⏮</button>' +
      '<button type="button" class="nxm-iconbtn" data-p-play aria-label="Play or pause">▶</button>' +
      '<button type="button" class="nxm-iconbtn" data-p-next aria-label="Next">⏭</button>' +
      '<button type="button" class="nxm-iconbtn" data-p-repeat aria-label="Repeat">↻</button>' +
      '<label style="display:inline-flex;align-items:center;gap:6px">🔊' +
      '<input type="range" data-p-vol min="0" max="100" aria-label="Volume" style="min-height:44px;accent-color:#5eead4"></label>' +
      '<button type="button" class="nxm-iconbtn" data-p-queue>Queue</button></div>' +
      '<div data-p-err></div><div data-p-qlist></div>' +
      '<audio data-audio preload="metadata"></audio></div>');
    var pane = root.querySelector("[data-pane]"), player = root.querySelector("[data-player]"),
        audio = root.querySelector("[data-audio]");
    function persist() {
      save("nexus-pro-music", { liked: liked.slice(0, 300), playlists: playlists,
        queue: queue.slice(0, 100), shuffle: shuffle, repeat: repeat, volume: volume });
    }
    function isLiked(t) { return liked.some(function (x) { return x.id === t.id; }); }
    function trackRow(t, list) {
      return '<div class="nxm-card nxm-track' + (current && current.id === t.id ? " nxm-playing" : "") + '">' +
        (t.art ? '<img class="nxm-thumb" src="' + esc(safeUrl(t.art)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
        '<span class="nxm-card-main"><span><strong>' + esc(t.title) + "</strong><small>" +
        esc([t.artist, t.album, t.dur ? fmtTime(t.dur) : ""].filter(Boolean).join(" · ")) +
        '</small></span></span><span class="nxm-badge' + (t.kind === "preview" ? " nxm-preview" : "") + '">' +
        (t.kind === "preview" ? "30s preview · Apple" : "Full song · Audius") + "</span>" +
        '<span class="nxm-rowbtns">' +
        '<button type="button" class="nxm-iconbtn" data-play="' + esc(t.id) + '" aria-label="Play">▶</button>' +
        '<button type="button" class="nxm-iconbtn' + (isLiked(t) ? " nxm-on" : "") + '" data-like="' +
        esc(t.id) + '" aria-label="Like">' + (isLiked(t) ? "♥" : "♡") + "</button>" +
        '<button type="button" class="nxm-iconbtn" data-enqueue="' + esc(t.id) + '">+ Queue</button>' +
        '<button type="button" class="nxm-iconbtn" data-toplaylist="' + esc(t.id) + '">+ Playlist</button>' +
        "</span></div>";
    }
    function renderList(el, tracks, emptyMsg) {
      lastList = tracks;
      el.innerHTML = tracks.length
        ? '<div class="nxm-list">' + tracks.map(function (t) { return trackRow(t, tracks); }).join("") + "</div>"
        : '<p class="nxm-note nxm-empty">' + esc(emptyMsg || "No songs here yet.") + "</p>";
      bindTrackButtons(el, tracks);
    }
    function bindTrackButtons(el, tracks) {
      function find(id) { return tracks.filter(function (t) { return t.id === id; })[0]; }
      el.querySelectorAll("[data-play]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = find(b.dataset.play); if (!t) return;
          queue = tracks.slice(); persist(); playTrack(t);
        });
      });
      el.querySelectorAll("[data-like]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = find(b.dataset.like); if (!t) return;
          if (isLiked(t)) liked = liked.filter(function (x) { return x.id !== t.id; });
          else liked.unshift(t);
          persist();
          if (view === "library") refreshView();
          else {
            var on = isLiked(t);
            b.classList.toggle("nxm-on", on); b.textContent = on ? "♥" : "♡";
          }
        });
      });
      el.querySelectorAll("[data-enqueue]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = find(b.dataset.enqueue); if (!t) return;
          queue.push(t); persist(); b.textContent = "Queued ✓"; renderQueueList();
        });
      });
      el.querySelectorAll("[data-toplaylist]").forEach(function (b) {
        b.addEventListener("click", function () {
          var t = find(b.dataset.toplaylist); if (!t) return;
          var sel = root.querySelector("[data-playlist-pick]");
          var name = sel && sel.value ? sel.value : null;
          var pl = name ? playlists.filter(function (p) { return p.name === name; })[0] : playlists[0];
          if (!pl) { pl = { name: "My playlist", tracks: [] }; playlists.push(pl); }
          if (!pl.tracks.some(function (x) { return x.id === t.id; })) pl.tracks.push(t);
          persist(); b.textContent = "Added ✓";
        });
      });
    }
    function playlistPicker() {
      if (!playlists.length)
        return '<p class="nxm-note">“+ Playlist” creates “My playlist”. Make named playlists in Library.</p>';
      return '<label class="nxm-note">Add to playlist: <select class="nxm-select" data-playlist-pick ' +
        'style="min-height:44px">' + playlists.map(function (p) {
          return "<option>" + esc(p.name) + "</option>";
        }).join("") + "</select></label>";
    }
    /* ---- player ---- */
    function playTrack(t) {
      current = t; player.hidden = false;
      root.querySelector("[data-p-title]").textContent = t.title;
      root.querySelector("[data-p-sub]").textContent = t.artist + (t.album ? " · " + t.album : "");
      var badge = root.querySelector("[data-p-badge]");
      badge.textContent = t.kind === "preview" ? "30s preview · Apple" : "Full song · Audius";
      badge.className = "nxm-badge" + (t.kind === "preview" ? " nxm-preview" : "");
      var art = root.querySelector("[data-p-art]");
      art.style.visibility = t.art ? "visible" : "hidden";
      if (t.art) art.src = t.art;
      root.querySelector("[data-p-err]").innerHTML = "";
      audio.src = t.url; audio.volume = volume;
      audio.play().catch(function (err) {
        errorBox(root.querySelector("[data-p-err]"),
          new Error("Playback was blocked or the stream failed (" + err.message + ")."),
          function () { playTrack(t); }, "Could not play “" + t.title + "”.");
      });
      renderQueueList(); markPlaying();
    }
    function markPlaying() {
      pane.querySelectorAll(".nxm-track").forEach(function (el) { el.classList.remove("nxm-playing"); });
    }
    function step(dir) {
      if (!queue.length) return;
      var i = current ? queue.findIndex(function (t) { return t.id === current.id; }) : -1;
      var next;
      if (shuffle && queue.length > 1) {
        do { next = Math.floor(Math.random() * queue.length); } while (next === i);
      } else {
        next = i + dir;
        if (next >= queue.length) next = repeat === "all" ? 0 : queue.length - 1;
        if (next < 0) next = 0;
      }
      if (queue[next]) playTrack(queue[next]);
    }
    function renderQueueList() {
      var el = root.querySelector("[data-p-qlist]");
      if (!el.dataset.open) { el.innerHTML = ""; return; }
      el.innerHTML = queue.length
        ? '<h3 class="nxm-h3" style="color:#fff">Queue (' + queue.length + ')</h3><div class="nxm-list">' +
          queue.map(function (t, i) {
            return '<div class="nxm-card"><span class="nxm-card-main"><span><strong>' + esc(t.title) +
              "</strong><small>" + esc(t.artist + " · " +
              (t.kind === "preview" ? "30s preview" : "full song")) + '</small></span></span>' +
              '<span class="nxm-rowbtns"><button type="button" class="nxm-iconbtn" data-qplay="' + i + '">▶</button>' +
              '<button type="button" class="nxm-iconbtn" data-qdel="' + i + '">Remove</button></span></div>';
          }).join("") + '</div><div class="nxm-actions"><button type="button" class="nxm-btn nxm-ghost" data-qclear>Clear queue</button></div>'
        : '<p class="nxm-note" style="color:#c9cdf5">Queue is empty. Use “+ Queue” on any song.</p>';
      el.querySelectorAll("[data-qplay]").forEach(function (b) {
        b.addEventListener("click", function () { playTrack(queue[Number(b.dataset.qplay)]); });
      });
      el.querySelectorAll("[data-qdel]").forEach(function (b) {
        b.addEventListener("click", function () {
          queue.splice(Number(b.dataset.qdel), 1); persist(); renderQueueList();
        });
      });
      var clear = el.querySelector("[data-qclear]");
      if (clear) clear.addEventListener("click", function () {
        queue = []; persist(); renderQueueList();
      });
    }
    var playBtn = root.querySelector("[data-p-play]"),
        seek = root.querySelector("[data-p-seek]"),
        vol = root.querySelector("[data-p-vol]");
    vol.value = Math.round(volume * 100);
    playBtn.addEventListener("click", function () {
      if (!current) { if (queue.length) playTrack(queue[0]); return; }
      if (audio.paused) audio.play().catch(function () {}); else audio.pause();
    });
    root.querySelector("[data-p-next]").addEventListener("click", function () { step(1); });
    root.querySelector("[data-p-prev]").addEventListener("click", function () {
      if (audio.currentTime > 4) { audio.currentTime = 0; return; } step(-1);
    });
    var shuffleBtn = root.querySelector("[data-p-shuffle]"),
        repeatBtn = root.querySelector("[data-p-repeat]");
    function syncToggles() {
      shuffleBtn.classList.toggle("nxm-on", shuffle);
      repeatBtn.classList.toggle("nxm-on", repeat !== "off");
      repeatBtn.textContent = repeat === "one" ? "↻¹" : "↻";
      repeatBtn.title = "Repeat: " + repeat;
    }
    shuffleBtn.addEventListener("click", function () { shuffle = !shuffle; persist(); syncToggles(); });
    repeatBtn.addEventListener("click", function () {
      repeat = repeat === "off" ? "all" : repeat === "all" ? "one" : "off";
      persist(); syncToggles();
    });
    syncToggles();
    vol.addEventListener("input", function () {
      volume = Number(vol.value) / 100; audio.volume = volume; persist();
    });
    seek.addEventListener("input", function () {
      if (audio.duration && isFinite(audio.duration))
        audio.currentTime = Number(seek.value) / 100 * audio.duration;
    });
    audio.addEventListener("play", function () { playBtn.textContent = "⏸"; });
    audio.addEventListener("pause", function () { playBtn.textContent = "▶"; });
    audio.addEventListener("timeupdate", function () {
      root.querySelector("[data-p-cur]").textContent = fmtTime(audio.currentTime);
      if (audio.duration && isFinite(audio.duration)) {
        root.querySelector("[data-p-dur]").textContent = fmtTime(audio.duration);
        if (document.activeElement !== seek)
          seek.value = Math.round(audio.currentTime / audio.duration * 100);
      }
    });
    audio.addEventListener("ended", function () {
      if (repeat === "one") { audio.currentTime = 0; audio.play().catch(function () {}); }
      else step(1);
    });
    audio.addEventListener("error", function () {
      if (!current) return;
      errorBox(root.querySelector("[data-p-err]"),
        new Error("The stream for “" + current.title + "” failed to load."),
        function () { playTrack(current); }, "Playback error.");
    });
    root.querySelector("[data-p-queue]").addEventListener("click", function () {
      var el = root.querySelector("[data-p-qlist]");
      el.dataset.open = el.dataset.open ? "" : "1"; renderQueueList();
    });
    if (queue.length) player.hidden = false;
    /* ---- views ---- */
    function homeView() {
      var genres = ["", "Electronic", "Hip-Hop/Rap", "Rock", "Pop", "Jazz", "Classical", "Lo-Fi"];
      pane.innerHTML = '<div class="nxm-chips">' + genres.map(function (g, i) {
        return '<button type="button" class="nxm-chip' + (i === 0 ? " nxm-on" : "") +
          '" data-genre="' + esc(g) + '">' + esc(g || "Trending") + "</button>";
      }).join("") + '</div><div data-home-list></div><div data-home-picker>' + playlistPicker() + "</div>";
      var list = pane.querySelector("[data-home-list]");
      function loadGenre(g) {
        loading(list, "Loading " + (g || "trending") + " full songs from Audius…");
        fetchJson("https://api.audius.co/v1/tracks/trending?app_name=Nexus&limit=30" +
          (g ? "&genre=" + encodeURIComponent(g) : ""), {}, 15000)
          .then(function (d) {
            var tracks = (d.data || []).filter(function (t) { return t.id; }).map(audiusTrack);
            renderList(list, tracks, "Audius returned no tracks for this genre. Try another.");
          })
          .catch(function (err) {
            errorBox(list, err, function () { loadGenre(g); }, "Audius could not load.");
          });
      }
      pane.querySelectorAll("[data-genre]").forEach(function (b) {
        b.addEventListener("click", function () {
          pane.querySelectorAll("[data-genre]").forEach(function (x) {
            x.classList.toggle("nxm-on", x === b);
          });
          loadGenre(b.dataset.genre);
        });
      });
      loadGenre("");
    }
    function searchView() {
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Search songs or artists…" aria-label="Search songs">' +
        '<button class="nxm-btn">Search</button></form><div data-results>' +
        '<p class="nxm-note nxm-empty">Search checks Audius (full songs) and Apple (30-second previews).</p></div>' +
        "<div>" + playlistPicker() + "</div>";
      var results = pane.querySelector("[data-results]"), qEl = pane.querySelector("[data-q]");
      function run() {
        var q = qEl.value.trim(); if (!q) return;
        loading(results, "Searching Audius and Apple…");
        var audius = fetchJson("https://api.audius.co/v1/tracks/search?app_name=Nexus&limit=25&query=" +
          encodeURIComponent(q), {}, 15000)
          .then(function (d) { return (d.data || []).filter(function (t) { return t.id; }).map(audiusTrack); });
        var apple = itunes("term=" + encodeURIComponent(q) + "&media=music&entity=song&limit=25")
          .then(function (d) {
            return (d.results || []).filter(function (t) { return t.previewUrl; }).map(appleTrack);
          });
        Promise.allSettled([audius, apple]).then(function (res) {
          var full = res[0].status === "fulfilled" ? res[0].value : [];
          var prev = res[1].status === "fulfilled" ? res[1].value : [];
          if (!full.length && !prev.length) {
            if (res[0].status === "rejected" || res[1].status === "rejected") {
              errorBox(results, (res[0].reason || res[1].reason), run, "Music search failed.");
            } else emptyBox(results, "No songs found for “" + q + "”. Try another artist or title.");
            return;
          }
          var note = "";
          if (res[0].status === "rejected") note = "Audius did not answer, so only Apple previews are shown. ";
          if (res[1].status === "rejected") note = "Apple did not answer, so only Audius full songs are shown. ";
          results.innerHTML = '<p class="nxm-note">' + esc(note + full.length +
            " full song(s) from Audius, " + prev.length + " 30-second preview(s) from Apple.") +
            '</p><div data-rlist></div>';
          renderList(results.querySelector("[data-rlist]"), full.concat(prev));
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault(); run();
      });
      setTimeout(function () { qEl.focus(); }, 120);
    }
    function libraryView() {
      pane.innerHTML = '<h3 class="nxm-h3">Liked songs (' + liked.length + ')</h3><div data-liked></div>' +
        '<h3 class="nxm-h3">Playlists</h3>' +
        '<form class="nxm-form"><input data-newpl placeholder="New playlist name" aria-label="New playlist name">' +
        '<button class="nxm-btn">Create playlist</button></form><div data-playlists></div>' +
        '<h3 class="nxm-h3">Queue (' + queue.length + ')</h3><div data-libqueue></div>';
      renderList(pane.querySelector("[data-liked]"), liked,
        "No liked songs yet. Tap ♡ on any song.");
      var plEl = pane.querySelector("[data-playlists]");
      if (!playlists.length) {
        plEl.innerHTML = '<p class="nxm-note nxm-empty">No playlists yet. Create one above, then use “+ Playlist” on songs.</p>';
      } else {
        plEl.innerHTML = playlists.map(function (p, pi) {
          return '<div class="nxm-card" style="display:grid"><span><strong>' + esc(p.name) +
            "</strong><small>" + p.tracks.length + ' song(s)</small></span>' +
            '<span class="nxm-actions"><button type="button" class="nxm-btn" data-plplay="' + pi + '">Play</button>' +
            '<button type="button" class="nxm-btn nxm-ghost" data-pldel="' + pi + '">Delete playlist</button></span>' +
            '<div data-pltracks="' + pi + '"></div></div>';
        }).join("");
        playlists.forEach(function (p, pi) {
          var el = plEl.querySelector('[data-pltracks="' + pi + '"]');
          if (p.tracks.length) renderList(el, p.tracks);
          else el.innerHTML = '<p class="nxm-note">Empty — add songs with “+ Playlist”.</p>';
        });
        plEl.querySelectorAll("[data-plplay]").forEach(function (b) {
          b.addEventListener("click", function () {
            var p = playlists[Number(b.dataset.plplay)];
            if (p && p.tracks.length) { queue = p.tracks.slice(); persist(); playTrack(queue[0]); }
          });
        });
        plEl.querySelectorAll("[data-pldel]").forEach(function (b) {
          b.addEventListener("click", function () {
            playlists.splice(Number(b.dataset.pldel), 1); persist(); libraryView();
          });
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var name = pane.querySelector("[data-newpl]").value.trim();
        if (!name) return;
        if (!playlists.some(function (p) { return p.name === name; }))
          playlists.push({ name: name, tracks: [] });
        persist(); libraryView();
      });
      var qEl = pane.querySelector("[data-libqueue]");
      renderList(qEl, queue, "Queue is empty. Use “+ Queue” on any song.");
    }
    function refreshView() {
      if (view === "home") homeView();
      else if (view === "search") searchView();
      else libraryView();
    }
    bindTabs(root, function (t) { view = t; refreshView(); });
    homeView();
  }

  /* ---------------- TV (watchlist / continue / Watch handoff) ---------------- */
  function ytThumb(url) {
    var m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
    return m ? "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" : "";
  }
  function watchHandoff(item) {
    /* Open Nexus Watch (media), then hand it the exact video if playable,
       otherwise run its search for the title. Falls back to source link. */
    try { localStorage.setItem("nexus-pro-tv-handoff",
      JSON.stringify({ url: item.url, title: item.title, at: Date.now() })); } catch (e) {}
    openApp("media");
    setTimeout(function () {
      var playable = /youtube\.com|youtu\.be|vimeo\.com\/\d+|\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(item.url || "");
      if (playable && typeof window.addMedia === "function") {
        var kind = /vimeo/i.test(item.url) ? "vimeo" : "youtube";
        if (/\.(mp4|webm|mov|m4v)/i.test(item.url)) kind = "video";
        window.addMedia({ url: item.url, title: item.title, kind: kind, saved: true }, true);
        if (window.NexusWatchLoad) window.NexusWatchLoad();
        return;
      }
      var input = document.getElementById("nxWatchQuery");
      var form = document.getElementById("nxWatchSearch");
      if (input && form) {
        input.value = item.title;
        if (form.requestSubmit) form.requestSubmit();
        else form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      } else if (window.NexusWatchLoad) window.NexusWatchLoad();
    }, 450);
  }
  function buildTv(body, app) {
    var watchlist = load("nexus-pro-tv-watchlist", []);
    var cont = load("nexus-pro-tv-continue", []);
    if (!Array.isArray(watchlist)) watchlist = [];
    if (!Array.isArray(cont)) cont = [];
    var view = "discover";
    var root = shell(body, app,
      "Find shows with Nexus video search, keep a watchlist, and pick up where you left off. Watch hands the video to Nexus Watch; playback depends on the source allowing embeds.",
      tabsHtml([["discover","Discover"],["watchlist","Watchlist"],["continue","Continue watching"]], "discover") +
      '<div data-pane></div>');
    var pane = root.querySelector("[data-pane]");
    function persist() {
      save("nexus-pro-tv-watchlist", watchlist.slice(0, 100));
      save("nexus-pro-tv-continue", cont.slice(0, 50));
    }
    function inList(list, url) { return list.some(function (x) { return x.url === url; }); }
    function card(r, mode) {
      var thumb = r.thumb || ytThumb(r.url);
      return '<div class="nxm-card" style="display:grid">' +
        (thumb ? '<img class="nxm-thumb nxm-thumb-wide" src="' + esc(safeUrl(thumb)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
        "<span><strong>" + esc(r.title || "Untitled") + "</strong><small>" +
        esc([r.channel || r.siteName || r.domain, r.duration, r.snippet].filter(Boolean).join(" · ")) +
        '</small></span><span class="nxm-actions">' +
        '<button type="button" class="nxm-btn" data-watch="' + esc(r.url) + '">▶ Watch</button>' +
        (mode === "discover"
          ? '<button type="button" class="nxm-btn nxm-ghost" data-save="' + esc(r.url) + '">' +
            (inList(watchlist, r.url) ? "In watchlist ✓" : "+ Watchlist") + "</button>"
          : '<button type="button" class="nxm-btn nxm-ghost" data-remove="' + esc(r.url) + '">Remove</button>') +
        '<a class="nxm-btn nxm-ghost" href="' + esc(safeUrl(r.url)) + '">Source ↗</a></span></div>';
    }
    function bindCards(el, rows, mode) {
      function find(url) { return rows.filter(function (r) { return r.url === url; })[0]; }
      el.querySelectorAll("[data-watch]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = find(b.dataset.watch); if (!r) return;
          cont = cont.filter(function (x) { return x.url !== r.url; });
          cont.unshift({ title: r.title, url: r.url, thumb: r.thumb || "",
            siteName: r.siteName || r.domain || "", at: Date.now() });
          persist(); watchHandoff(r);
        });
      });
      el.querySelectorAll("[data-save]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = find(b.dataset.save); if (!r) return;
          if (inList(watchlist, r.url))
            watchlist = watchlist.filter(function (x) { return x.url !== r.url; });
          else watchlist.unshift({ title: r.title, url: r.url, thumb: r.thumb || "",
            siteName: r.siteName || r.domain || "", snippet: r.snippet || "" });
          persist(); b.textContent = inList(watchlist, r.url) ? "In watchlist ✓" : "+ Watchlist";
        });
      });
      el.querySelectorAll("[data-remove]").forEach(function (b) {
        b.addEventListener("click", function () {
          if (mode === "watchlist")
            watchlist = watchlist.filter(function (x) { return x.url !== b.dataset.remove; });
          else cont = cont.filter(function (x) { return x.url !== b.dataset.remove; });
          persist(); refresh();
        });
      });
    }
    function discover() {
      var cats = ["trending tv shows", "comedy shows", "drama series", "documentaries",
                  "live news", "kids shows", "anime", "sports highlights"];
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Search shows, episodes, channels…" aria-label="Search TV">' +
        '<button class="nxm-btn">Search</button></form><div class="nxm-chips">' +
        cats.map(function (c, i) {
          return '<button type="button" class="nxm-chip' + (i === 0 ? " nxm-on" : "") +
            '" data-cat="' + esc(c) + '">' + esc(c.replace(/^\w/, function (m) { return m.toUpperCase(); })) + "</button>";
        }).join("") + '</div><div data-results></div>';
      var results = pane.querySelector("[data-results]"), qEl = pane.querySelector("[data-q]");
      function run(q) {
        loading(results, "Searching videos for “" + q + "”…");
        nexusSearch(q, "videos").then(function (rows) {
          rows = rows.filter(function (r) { return r.url; }).slice(0, 18);
          if (!rows.length) { emptyBox(results, "No videos came back for “" + q + "”. Try another title."); return; }
          results.innerHTML = '<div class="nxm-grid">' +
            rows.map(function (r) { return card(r, "discover"); }).join("") + "</div>";
          bindCards(results, rows, "discover");
        }).catch(function (err) {
          errorBox(results, err, function () { run(q); }, "TV search failed.");
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var q = qEl.value.trim(); if (q) run(q + " tv show episode");
      });
      pane.querySelectorAll("[data-cat]").forEach(function (b) {
        b.addEventListener("click", function () {
          pane.querySelectorAll("[data-cat]").forEach(function (x) {
            x.classList.toggle("nxm-on", x === b);
          });
          run(b.dataset.cat);
        });
      });
      run(cats[0]);
    }
    function listView(rows, mode, emptyMsg) {
      pane.innerHTML = rows.length
        ? '<div class="nxm-grid">' + rows.map(function (r) { return card(r, mode); }).join("") + "</div>"
        : '<p class="nxm-note nxm-empty">' + esc(emptyMsg) + "</p>";
      bindCards(pane, rows, mode);
    }
    function refresh() {
      if (view === "discover") discover();
      else if (view === "watchlist")
        listView(watchlist, "watchlist", "Your watchlist is empty. Add shows from Discover.");
      else listView(cont, "continue",
        "Nothing here yet. Shows you open with Watch appear here so you can continue.");
    }
    bindTabs(root, function (t) { view = t; refresh(); });
    discover();
  }

  /* ---------------- Shopping (compare / wishlist / cart, no checkout) ---------------- */
  function priceOf(r) {
    var m = String((r.title || "") + " " + (r.snippet || ""))
      .match(/\$\s?([\d,]+(?:\.\d{2})?)/);
    return m ? Number(m[1].replace(/,/g, "")) : null;
  }
  function buildShopping(body, app) {
    var wishlist = load("nexus-pro-shopping-wishlist", []);
    var cart = load("nexus-pro-shopping-cart", []);
    if (!Array.isArray(wishlist)) wishlist = [];
    if (!Array.isArray(cart)) cart = [];
    var compare = [], view = "search", lastRows = [];
    var root = shell(body, app,
      "Compare real store listings from Nexus shopping search. Nexus never takes payment — wishlist and cart live in this browser, and buying happens on the store's own site.",
      tabsHtml([["search","Search"],["compare","Compare"],["wishlist","Wishlist"],["cart","Cart"]], "search") +
      '<div data-pane></div>');
    var pane = root.querySelector("[data-pane]");
    function persist() {
      save("nexus-pro-shopping-wishlist", wishlist.slice(0, 100));
      save("nexus-pro-shopping-cart", cart.slice(0, 100));
    }
    function itemOf(r) {
      return { title: r.title || "Product", url: r.url, siteName: r.siteName || r.domain || "",
        snippet: r.snippet || "", price: priceOf(r), thumb: r.thumb || "" };
    }
    function productCard(r) {
      var p = priceOf(r);
      var inWish = wishlist.some(function (x) { return x.url === r.url; });
      var inCompare = compare.some(function (x) { return x.url === r.url; });
      return '<div class="nxm-card" style="display:grid">' +
        (r.thumb ? '<img class="nxm-thumb nxm-thumb-wide" src="' + esc(safeUrl(r.thumb)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
        "<span><strong>" + esc(r.title || "Product") + "</strong><small>" +
        esc([r.siteName || r.domain, r.snippet].filter(Boolean).join(" · ")) + "</small>" +
        (p != null ? '<span class="nxm-badge">$' + p.toFixed(2) + " in listing</span>"
                   : '<span class="nxm-badge nxm-preview">Price on store page</span>') +
        '</span><span class="nxm-actions">' +
        '<a class="nxm-btn" href="' + esc(safeUrl(r.url)) + '">View at store ↗</a>' +
        '<button type="button" class="nxm-iconbtn' + (inCompare ? " nxm-on" : "") + '" data-compare="' + esc(r.url) + '">Compare</button>' +
        '<button type="button" class="nxm-iconbtn' + (inWish ? " nxm-on" : "") + '" data-wish="' + esc(r.url) + '">' +
        (inWish ? "♥ Saved" : "♡ Wishlist") + "</button>" +
        '<button type="button" class="nxm-iconbtn" data-cart="' + esc(r.url) + '">+ Cart</button></span></div>';
    }
    function bindProducts(el) {
      function find(url) { return lastRows.filter(function (r) { return r.url === url; })[0]; }
      el.querySelectorAll("[data-compare]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = find(b.dataset.compare); if (!r) return;
          if (compare.some(function (x) { return x.url === r.url; }))
            compare = compare.filter(function (x) { return x.url !== r.url; });
          else if (compare.length >= 4) { b.textContent = "Max 4"; return; }
          else compare.push(itemOf(r));
          b.classList.toggle("nxm-on", compare.some(function (x) { return x.url === r.url; }));
        });
      });
      el.querySelectorAll("[data-wish]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = find(b.dataset.wish); if (!r) return;
          if (wishlist.some(function (x) { return x.url === r.url; }))
            wishlist = wishlist.filter(function (x) { return x.url !== r.url; });
          else wishlist.unshift(itemOf(r));
          persist();
          var on = wishlist.some(function (x) { return x.url === r.url; });
          b.classList.toggle("nxm-on", on); b.textContent = on ? "♥ Saved" : "♡ Wishlist";
        });
      });
      el.querySelectorAll("[data-cart]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = find(b.dataset.cart); if (!r) return;
          var hit = cart.filter(function (x) { return x.url === r.url; })[0];
          if (hit) hit.qty = (hit.qty || 1) + 1;
          else { var it = itemOf(r); it.qty = 1; cart.unshift(it); }
          persist(); b.textContent = "In cart ✓";
        });
      });
    }
    function searchView() {
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Search products…" aria-label="Search products">' +
        '<select class="nxm-select" data-sort aria-label="Sort results" style="flex:0 1 190px">' +
        '<option value="rel">Best match</option><option value="low">Price: low first</option>' +
        '<option value="high">Price: high first</option></select>' +
        '<button class="nxm-btn">Search</button></form><div data-results>' +
        '<p class="nxm-note nxm-empty">Search for a product to compare real store listings. Prices shown only when the listing itself states one.</p></div>';
      var results = pane.querySelector("[data-results]"), qEl = pane.querySelector("[data-q]"),
          sort = pane.querySelector("[data-sort]");
      function renderRows() {
        var rows = lastRows.slice();
        if (sort.value !== "rel") rows.sort(function (a, b) {
          var pa = priceOf(a), pb = priceOf(b);
          if (pa == null && pb == null) return 0;
          if (pa == null) return 1; if (pb == null) return -1;
          return sort.value === "low" ? pa - pb : pb - pa;
        });
        results.innerHTML = '<div class="nxm-grid">' + rows.map(productCard).join("") + "</div>";
        bindProducts(results);
      }
      function run() {
        var q = qEl.value.trim(); if (!q) return;
        loading(results, "Searching stores for “" + q + "”…");
        nexusSearch(q, "shopping").then(function (rows) {
          lastRows = rows.filter(function (r) { return r.url; }).slice(0, 20);
          if (!lastRows.length) {
            emptyBox(results, "No store listings came back for “" + q + "”. Try a shorter product name.");
            return;
          }
          renderRows();
        }).catch(function (err) {
          errorBox(results, err, run, "Shopping search failed.");
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault(); run();
      });
      sort.addEventListener("change", function () { if (lastRows.length) renderRows(); });
      setTimeout(function () { qEl.focus(); }, 120);
    }
    function compareView() {
      if (!compare.length) {
        pane.innerHTML = '<p class="nxm-note nxm-empty">Nothing to compare yet. Tap Compare on up to 4 products in Search.</p>';
        return;
      }
      pane.innerHTML = '<div style="overflow-x:auto"><table class="nxm-table"><tr><th></th>' +
        compare.map(function (c) { return "<th>" + esc(c.title) + "</th>"; }).join("") + "</tr>" +
        "<tr><th>Store</th>" + compare.map(function (c) { return "<td>" + esc(c.siteName || "—") + "</td>"; }).join("") + "</tr>" +
        "<tr><th>Price in listing</th>" + compare.map(function (c) {
          return "<td>" + (c.price != null ? "$" + c.price.toFixed(2) : "Not stated — check store") + "</td>";
        }).join("") + "</tr>" +
        "<tr><th>Details</th>" + compare.map(function (c) { return "<td>" + esc(c.snippet || "—") + "</td>"; }).join("") + "</tr>" +
        "<tr><th></th>" + compare.map(function (c, i) {
          return '<td><a class="nxm-btn" href="' + esc(safeUrl(c.url)) + '">View at store ↗</a> ' +
            '<button type="button" class="nxm-iconbtn" data-cdel="' + i + '">Remove</button></td>';
        }).join("") + "</tr></table></div>" +
        '<p class="nxm-note">Prices come from the listing text Nexus found and can change — the store page is the final price.</p>';
      pane.querySelectorAll("[data-cdel]").forEach(function (b) {
        b.addEventListener("click", function () {
          compare.splice(Number(b.dataset.cdel), 1); compareView();
        });
      });
    }
    function savedView(rows, mode) {
      if (!rows.length) {
        pane.innerHTML = '<p class="nxm-note nxm-empty">' +
          (mode === "cart" ? "Your cart is empty. Add products from Search — checkout always happens on the store site."
                           : "Your wishlist is empty. Tap ♡ Wishlist on any product.") + "</p>";
        return;
      }
      var known = 0, unknown = 0;
      rows.forEach(function (r) {
        if (r.price != null) known += r.price * (r.qty || 1); else unknown++;
      });
      pane.innerHTML = '<div class="nxm-list">' + rows.map(function (r, i) {
        return '<div class="nxm-card">' +
          (r.thumb ? '<img class="nxm-thumb" src="' + esc(safeUrl(r.thumb)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
          '<span class="nxm-card-main"><span><strong>' + esc(r.title) + "</strong><small>" +
          esc(r.siteName || "") + (r.price != null ? " · $" + r.price.toFixed(2) : " · price on store page") +
          '</small></span></span><span class="nxm-rowbtns">' +
          (mode === "cart"
            ? '<button type="button" class="nxm-iconbtn" data-dec="' + i + '" aria-label="One less">−</button>' +
              "<strong>" + (r.qty || 1) + "</strong>" +
              '<button type="button" class="nxm-iconbtn" data-inc="' + i + '" aria-label="One more">＋</button>'
            : '<button type="button" class="nxm-iconbtn" data-tocart="' + i + '">+ Cart</button>') +
          '<a class="nxm-iconbtn" href="' + esc(safeUrl(r.url)) + '" style="text-decoration:none;display:inline-flex;align-items:center">Store ↗</a>' +
          '<button type="button" class="nxm-iconbtn" data-del="' + i + '">Remove</button></span></div>';
      }).join("") + "</div>" +
      (mode === "cart"
        ? '<div class="nxm-card" style="margin-top:12px"><span class="nxm-card-main"><span><strong>Estimated total: $' +
          known.toFixed(2) + "</strong><small>From prices stated in listings" +
          (unknown ? "; " + unknown + " item(s) have no stated price and are not counted" : "") +
          ". No checkout in Nexus — open each store to buy.</small></span></span></div>"
        : "");
      pane.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          rows.splice(Number(b.dataset.del), 1); persist(); refresh();
        });
      });
      pane.querySelectorAll("[data-inc]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = rows[Number(b.dataset.inc)]; r.qty = (r.qty || 1) + 1; persist(); refresh();
        });
      });
      pane.querySelectorAll("[data-dec]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = rows[Number(b.dataset.dec)];
          r.qty = (r.qty || 1) - 1;
          if (r.qty < 1) rows.splice(Number(b.dataset.dec), 1);
          persist(); refresh();
        });
      });
      pane.querySelectorAll("[data-tocart]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = rows[Number(b.dataset.tocart)];
          var hit = cart.filter(function (x) { return x.url === r.url; })[0];
          if (hit) hit.qty = (hit.qty || 1) + 1;
          else { var it = Object.assign({}, r); it.qty = 1; cart.unshift(it); }
          persist(); b.textContent = "In cart ✓";
        });
      });
    }
    function refresh() {
      if (view === "search") searchView();
      else if (view === "compare") compareView();
      else if (view === "wishlist") savedView(wishlist, "wishlist");
      else savedView(cart, "cart");
    }
    bindTabs(root, function (t) { view = t; refresh(); });
    searchView();
  }

  /* ---------------- Books (Open Library) ---------------- */
  function buildBooks(body, app) {
    var shelf = load("nexus-pro-books-shelf", []);
    if (!Array.isArray(shelf)) shelf = [];
    var view = "discover";
    var root = shell(body, app,
      "Real books from Open Library (Internet Archive): covers, authors, editions and reading links. Your shelf saves in this browser.",
      tabsHtml([["discover","Discover"],["shelf","My shelf"]], "discover") + '<div data-pane></div>');
    var pane = root.querySelector("[data-pane]");
    function persist() { save("nexus-pro-books-shelf", shelf.slice(0, 200)); }
    function bookOf(d) {
      return { key: d.key, title: d.title || "Untitled",
        author: (d.author_name || []).join(", ") || "Unknown author",
        year: d.first_publish_year || "", pages: d.number_of_pages_median || "",
        editions: d.edition_count || "", cover: d.cover_i || "",
        rating: d.ratings_average ? Number(d.ratings_average).toFixed(1) : "" };
    }
    function card(b) {
      var onShelf = shelf.some(function (x) { return x.key === b.key; });
      return '<div class="nxm-card" style="display:grid">' +
        (b.cover ? '<img class="nxm-thumb" style="width:84px;height:126px" src="https://covers.openlibrary.org/b/id/' +
          encodeURIComponent(b.cover) + '-M.jpg" alt="" loading="lazy" onerror="this.remove()">' : "") +
        "<span><strong>" + esc(b.title) + "</strong><small>" +
        esc([b.author, b.year, b.pages ? b.pages + " pages" : "",
             b.editions ? b.editions + " editions" : "", b.rating ? "★ " + b.rating : ""]
            .filter(Boolean).join(" · ")) + '</small></span><span class="nxm-actions">' +
        '<button type="button" class="nxm-btn" data-detail="' + esc(b.key) + '">Details</button>' +
        '<button type="button" class="nxm-iconbtn' + (onShelf ? " nxm-on" : "") + '" data-shelf="' +
        esc(b.key) + '">' + (onShelf ? "On shelf ✓" : "+ Shelf") + "</button></span>" +
        '<div data-detail-out="' + esc(b.key) + '"></div></div>';
    }
    function bindBooks(el, books) {
      function find(key) { return books.filter(function (b) { return b.key === key; })[0]; }
      el.querySelectorAll("[data-shelf]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var b = find(btn.dataset.shelf); if (!b) return;
          if (shelf.some(function (x) { return x.key === b.key; }))
            shelf = shelf.filter(function (x) { return x.key !== b.key; });
          else shelf.unshift(b);
          persist();
          if (view === "shelf") refresh();
          else {
            var on = shelf.some(function (x) { return x.key === b.key; });
            btn.classList.toggle("nxm-on", on);
            btn.textContent = on ? "On shelf ✓" : "+ Shelf";
          }
        });
      });
      el.querySelectorAll("[data-detail]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var b = find(btn.dataset.detail); if (!b) return;
          var out = el.querySelector('[data-detail-out="' + CSS.escape(b.key) + '"]');
          if (!out) return;
          if (out.innerHTML) { out.innerHTML = ""; return; }
          loading(out, "Loading book details…");
          fetchJson("https://openlibrary.org" + b.key + ".json", {}, 15000)
            .then(function (d) {
              var desc = typeof d.description === "string" ? d.description
                : (d.description && d.description.value) || "";
              out.innerHTML = '<p class="nxm-note">' +
                esc(desc ? desc.slice(0, 700) : "Open Library has no description for this book yet.") +
                '</p><span class="nxm-actions">' +
                '<a class="nxm-btn" href="https://openlibrary.org' + esc(b.key) + '">Read / borrow on Open Library ↗</a>' +
                '<a class="nxm-btn nxm-ghost" href="https://archive.org/search?query=' +
                esc(encodeURIComponent(b.title + " " + b.author)) + '">Search Archive.org ↗</a></span>';
            })
            .catch(function (err) {
              errorBox(out, err, function () { btn.click(); btn.click(); },
                "Book details could not load.");
            });
        });
      });
    }
    function searchBooks(q, out) {
      loading(out, "Searching Open Library…");
      fetchJson("https://openlibrary.org/search.json?limit=24&fields=key,title,author_name," +
        "first_publish_year,number_of_pages_median,edition_count,cover_i,ratings_average&q=" +
        encodeURIComponent(q), {}, 20000)
        .then(function (d) {
          var books = (d.docs || []).map(bookOf);
          if (!books.length) { emptyBox(out, "No books found for “" + q + "”. Try a title or author."); return; }
          out.innerHTML = '<p class="nxm-note">' + (d.numFound || books.length) +
            ' result(s) on Open Library.</p><div class="nxm-grid">' + books.map(card).join("") + "</div>";
          bindBooks(out, books);
        })
        .catch(function (err) {
          errorBox(out, err, function () { searchBooks(q, out); }, "Open Library search failed.");
        });
    }
    function discover() {
      var subjects = ["fiction", "science fiction", "history", "biography",
                      "children", "poetry", "science", "art"];
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Search title or author…" aria-label="Search books">' +
        '<button class="nxm-btn">Search</button></form><div class="nxm-chips">' +
        subjects.map(function (s, i) {
          return '<button type="button" class="nxm-chip' + (i === 0 ? " nxm-on" : "") +
            '" data-subject="' + esc(s) + '">' + esc(s.replace(/^\w/, function (m) { return m.toUpperCase(); })) + "</button>";
        }).join("") + '</div><div data-results></div>';
      var results = pane.querySelector("[data-results]");
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var q = pane.querySelector("[data-q]").value.trim();
        if (q) searchBooks(q, results);
      });
      pane.querySelectorAll("[data-subject]").forEach(function (b) {
        b.addEventListener("click", function () {
          pane.querySelectorAll("[data-subject]").forEach(function (x) {
            x.classList.toggle("nxm-on", x === b);
          });
          searchBooks("subject:" + b.dataset.subject, results);
        });
      });
      searchBooks("subject:fiction", results);
    }
    function refresh() {
      if (view === "discover") discover();
      else {
        pane.innerHTML = shelf.length
          ? '<div class="nxm-grid">' + shelf.map(card).join("") + "</div>"
          : '<p class="nxm-note nxm-empty">Your shelf is empty. Add books with “+ Shelf” in Discover.</p>';
        bindBooks(pane, shelf);
      }
    }
    bindTabs(root, function (t) { view = t; refresh(); });
    discover();
  }

  /* ---------------- Arts & Culture (Wikipedia + Nominatim) ---------------- */
  function wikiSearch(q) {
    return fetchJson("https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*" +
      "&generator=search&gsrlimit=18&prop=pageimages|extracts&exintro=1&explaintext=1" +
      "&exsentences=3&pithumbsize=400&gsrsearch=" + encodeURIComponent(q), {}, 18000)
      .then(function (d) {
        var pages = (d.query && d.query.pages) || {};
        return Object.keys(pages).map(function (k) { return pages[k]; })
          .sort(function (a, b) { return (a.index || 99) - (b.index || 99); })
          .map(function (p) {
            return { title: p.title, extract: p.extract || "",
              thumb: (p.thumbnail && p.thumbnail.source) || "",
              url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(p.title.replace(/ /g, "_")) };
          });
      });
  }
  function nominatim(q, limit) {
    return fetchJson("https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=" +
      (limit || 10) + "&q=" + encodeURIComponent(q), {}, 18000);
  }
  function buildArts(body, app) {
    var saved = load("nexus-pro-arts-saved", []);
    if (!Array.isArray(saved)) saved = [];
    var view = "explore";
    var root = shell(body, app,
      "Artists, movements and museums from Wikipedia, plus real museum locations from OpenStreetMap. Saved pieces stay in this browser.",
      tabsHtml([["explore","Explore"],["museums","Museums near"],["saved","Saved"]], "explore") +
      '<div data-pane></div>');
    var pane = root.querySelector("[data-pane]");
    function persist() { save("nexus-pro-arts-saved", saved.slice(0, 100)); }
    function wikiCards(el, rows) {
      if (!rows.length) { emptyBox(el, "Wikipedia returned nothing for that. Try another artist or museum."); return; }
      el.innerHTML = '<div class="nxm-grid">' + rows.map(function (r) {
        var on = saved.some(function (x) { return x.url === r.url; });
        return '<div class="nxm-card" style="display:grid">' +
          (r.thumb ? '<img class="nxm-thumb nxm-thumb-wide" src="' + esc(safeUrl(r.thumb)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
          "<span><strong>" + esc(r.title) + "</strong><small>" + esc(r.extract.slice(0, 320)) +
          '</small></span><span class="nxm-actions">' +
          '<a class="nxm-btn" href="' + esc(r.url) + '">Wikipedia ↗</a>' +
          '<button type="button" class="nxm-iconbtn' + (on ? " nxm-on" : "") + '" data-save="' + esc(r.url) + '">' +
          (on ? "Saved ✓" : "Save") + "</button></span></div>";
      }).join("") + "</div>";
      el.querySelectorAll("[data-save]").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = rows.filter(function (x) { return x.url === b.dataset.save; })[0];
          if (!r) return;
          if (saved.some(function (x) { return x.url === r.url; }))
            saved = saved.filter(function (x) { return x.url !== r.url; });
          else saved.unshift(r);
          persist();
          if (view === "saved") refresh();
          else {
            var on = saved.some(function (x) { return x.url === r.url; });
            b.classList.toggle("nxm-on", on); b.textContent = on ? "Saved ✓" : "Save";
          }
        });
      });
    }
    function explore() {
      var topics = ["Impressionism", "Vincent van Gogh", "Renaissance art", "Frida Kahlo",
                    "Ancient Egyptian art", "Bauhaus", "Street art", "Photography history"];
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Search artist, artwork or museum…" aria-label="Search arts">' +
        '<button class="nxm-btn">Search</button></form><div class="nxm-chips">' +
        topics.map(function (t, i) {
          return '<button type="button" class="nxm-chip' + (i === 0 ? " nxm-on" : "") +
            '" data-topic="' + esc(t) + '">' + esc(t) + "</button>";
        }).join("") + '</div><div data-results></div>';
      var results = pane.querySelector("[data-results]");
      function run(q) {
        loading(results, "Asking Wikipedia about “" + q + "”…");
        wikiSearch(q).then(function (rows) { wikiCards(results, rows); })
          .catch(function (err) {
            errorBox(results, err, function () { run(q); }, "Wikipedia search failed.");
          });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var q = pane.querySelector("[data-q]").value.trim(); if (q) run(q);
      });
      pane.querySelectorAll("[data-topic]").forEach(function (b) {
        b.addEventListener("click", function () {
          pane.querySelectorAll("[data-topic]").forEach(function (x) {
            x.classList.toggle("nxm-on", x === b);
          });
          run(b.dataset.topic);
        });
      });
      run(topics[0]);
    }
    function museums() {
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-place placeholder="City or place — e.g. Paris" aria-label="Place">' +
        '<button class="nxm-btn">Find museums</button></form><div data-results>' +
        '<p class="nxm-note nxm-empty">Museum locations come from OpenStreetMap (Nominatim), so coverage depends on what mappers have added.</p></div>';
      var results = pane.querySelector("[data-results]");
      function run(place) {
        loading(results, "Finding museums near " + place + "…");
        nominatim("museum in " + place, 15).then(function (rows) {
          rows = (rows || []).filter(function (r) { return r.display_name; });
          if (!rows.length) {
            emptyBox(results, "OpenStreetMap lists no museums for “" + place + "”. Try a bigger nearby city.");
            return;
          }
          results.innerHTML = '<div class="nxm-list">' + rows.map(function (r) {
            var name = r.display_name.split(",")[0];
            return '<div class="nxm-card"><span class="nxm-card-main"><span><strong>' + esc(name) +
              "</strong><small>" + esc(r.display_name) + '</small></span></span>' +
              '<span class="nxm-rowbtns"><a class="nxm-iconbtn" style="text-decoration:none;display:inline-flex;align-items:center" href="https://www.openstreetmap.org/?mlat=' +
              esc(r.lat) + "&mlon=" + esc(r.lon) + '#map=16/' + esc(r.lat) + "/" + esc(r.lon) +
              '">Map ↗</a><button type="button" class="nxm-iconbtn" data-artsmaps>Maps app</button></span></div>';
          }).join("") + "</div>";
          results.querySelectorAll("[data-artsmaps]").forEach(function (b) {
            b.addEventListener("click", function () { openApp("maps"); });
          });
        }).catch(function (err) {
          errorBox(results, err, function () { run(place); }, "Museum lookup failed.");
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var place = pane.querySelector("[data-place]").value.trim();
        if (place) run(place);
      });
    }
    function refresh() {
      if (view === "explore") explore();
      else if (view === "museums") museums();
      else if (saved.length) wikiCards(pane, saved);
      else pane.innerHTML = '<p class="nxm-note nxm-empty">Nothing saved yet. Save artists or museums from Explore.</p>';
    }
    bindTabs(root, function (t) { view = t; refresh(); });
    explore();
  }

  /* ---------------- Podcasts (iTunes + publisher RSS, CORS-honest) ---------------- */
  function buildPodcasts(body, app) {
    var subs = load("nexus-pro-podcasts-subs", []);
    if (!Array.isArray(subs)) subs = [];
    var view = "discover";
    var root = shell(body, app,
      "Podcast shows from the Apple catalog. Episodes load from each publisher's own RSS feed — if a feed blocks browser access (CORS), Nexus says so and links out instead of faking episodes.",
      tabsHtml([["discover","Discover"],["subs","Subscriptions"]], "discover") +
      '<div data-pane></div><div data-episodes></div>' +
      '<div class="nxm-player" data-player hidden><div class="nxm-now">' +
      '<span style="flex:1;min-width:0"><strong data-p-title>Episode</strong>' +
      '<small data-p-sub></small></span></div>' +
      '<audio data-audio controls style="width:100%;margin-top:10px"></audio></div>');
    var pane = root.querySelector("[data-pane]"), epEl = root.querySelector("[data-episodes]"),
        player = root.querySelector("[data-player]"), audio = root.querySelector("[data-audio]");
    function persist() { save("nexus-pro-podcasts-subs", subs.slice(0, 100)); }
    function showOf(t) {
      return { id: t.collectionId, title: t.collectionName || t.trackName || "Podcast",
        artist: t.artistName || "", genre: t.primaryGenreName || "",
        art: t.artworkUrl100 || t.artworkUrl60 || "", feed: t.feedUrl || "",
        page: t.collectionViewUrl || "" };
    }
    function cards(el, shows) {
      if (!shows.length) { emptyBox(el, "No podcasts found. Try another topic or show name."); return; }
      el.innerHTML = '<div class="nxm-grid">' + shows.map(function (s) {
        var on = subs.some(function (x) { return x.id === s.id; });
        return '<div class="nxm-card" style="display:grid">' +
          (s.art ? '<img class="nxm-thumb" style="width:84px;height:84px" src="' + esc(safeUrl(s.art)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
          "<span><strong>" + esc(s.title) + "</strong><small>" +
          esc([s.artist, s.genre].filter(Boolean).join(" · ")) + '</small></span>' +
          '<span class="nxm-actions"><button type="button" class="nxm-btn" data-episodes="' + esc(s.id) + '">Episodes</button>' +
          '<button type="button" class="nxm-iconbtn' + (on ? " nxm-on" : "") + '" data-sub="' + esc(s.id) + '">' +
          (on ? "Subscribed ✓" : "Subscribe") + "</button></span></div>";
      }).join("") + "</div>";
      el.querySelectorAll("[data-sub]").forEach(function (b) {
        b.addEventListener("click", function () {
          var s = shows.filter(function (x) { return String(x.id) === b.dataset.sub; })[0];
          if (!s) return;
          if (subs.some(function (x) { return x.id === s.id; }))
            subs = subs.filter(function (x) { return x.id !== s.id; });
          else subs.unshift(s);
          persist();
          if (view === "subs") refresh();
          else {
            var on = subs.some(function (x) { return x.id === s.id; });
            b.classList.toggle("nxm-on", on);
            b.textContent = on ? "Subscribed ✓" : "Subscribe";
          }
        });
      });
      el.querySelectorAll("[data-episodes]").forEach(function (b) {
        b.addEventListener("click", function () {
          var s = shows.filter(function (x) { return String(x.id) === b.dataset.episodes; })[0];
          if (s) loadEpisodes(s);
        });
      });
    }
    function loadEpisodes(show) {
      if (!show.feed) {
        errorBox(epEl, new Error("Apple lists no RSS feed for this show."),
          function () { loadEpisodes(show); }, "No episode feed.");
        return;
      }
      loading(epEl, "Loading episodes from the publisher feed…");
      epEl.scrollIntoView && epEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      var ctrl = ("AbortController" in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 18000) : null;
      fetch(show.feed, ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) {
          if (timer) clearTimeout(timer);
          if (!r.ok) throw new Error("Feed answered HTTP " + r.status + ".");
          return r.text();
        })
        .then(function (xml) {
          var doc = new DOMParser().parseFromString(xml, "text/xml");
          var items = Array.prototype.slice.call(doc.querySelectorAll("item")).slice(0, 30);
          var eps = items.map(function (it) {
            var enc = it.querySelector("enclosure");
            return { title: (it.querySelector("title") || {}).textContent || "Episode",
              date: ((it.querySelector("pubDate") || {}).textContent || "").slice(0, 16),
              url: enc ? enc.getAttribute("url") : "" };
          }).filter(function (e) { return e.url; });
          if (!eps.length) throw new Error("The feed loaded but lists no playable episodes.");
          epEl.innerHTML = '<h3 class="nxm-h3">' + esc(show.title) + ' — episodes</h3><div class="nxm-list">' +
            eps.map(function (e, i) {
              return '<div class="nxm-card"><span class="nxm-card-main"><span><strong>' + esc(e.title) +
                "</strong><small>" + esc(e.date) + '</small></span></span>' +
                '<span class="nxm-rowbtns"><button type="button" class="nxm-iconbtn" data-play-ep="' + i + '">▶ Play</button></span></div>';
            }).join("") + "</div>";
          epEl.querySelectorAll("[data-play-ep]").forEach(function (b) {
            b.addEventListener("click", function () {
              var e = eps[Number(b.dataset.playEp)];
              player.hidden = false;
              root.querySelector("[data-p-title]").textContent = e.title;
              root.querySelector("[data-p-sub]").textContent = show.title;
              audio.src = e.url;
              audio.play().catch(function (err) {
                errorBox(epEl, err, function () { loadEpisodes(show); },
                  "That episode stream would not play.");
              });
              player.scrollIntoView && player.scrollIntoView({ behavior: "smooth", block: "nearest" });
            });
          });
        })
        .catch(function (err) {
          if (timer) clearTimeout(timer);
          epEl.innerHTML = '<div class="nxm-error" role="alert"><strong>Episodes could not load here.</strong>' +
            "<span>" + esc(err.message || String(err)) +
            " Many podcast feeds block direct browser access (CORS), so Nexus cannot read this one. " +
            "That is the publisher's setting, not a Nexus outage.</span>" +
            '<span class="nxm-actions"><button type="button" class="nxm-btn" data-ep-retry>Retry</button>' +
            (show.page ? '<a class="nxm-btn nxm-ghost" href="' + esc(safeUrl(show.page)) + '">Open in Apple Podcasts ↗</a>' : "") +
            '<a class="nxm-btn nxm-ghost" href="' + esc(safeUrl(show.feed)) + '">Open RSS feed ↗</a></span></div>';
          epEl.querySelector("[data-ep-retry]").addEventListener("click", function () {
            loadEpisodes(show);
          });
        });
    }
    function discover() {
      var topics = ["technology", "comedy", "true crime", "science", "history", "business", "sports", "news"];
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Search podcasts…" aria-label="Search podcasts">' +
        '<button class="nxm-btn">Search</button></form><div class="nxm-chips">' +
        topics.map(function (t, i) {
          return '<button type="button" class="nxm-chip' + (i === 0 ? " nxm-on" : "") +
            '" data-topic="' + esc(t) + '">' + esc(t.replace(/^\w/, function (m) { return m.toUpperCase(); })) + "</button>";
        }).join("") + '</div><div data-results></div>';
      var results = pane.querySelector("[data-results]");
      function run(q) {
        loading(results, "Searching the Apple podcast catalog…");
        itunes("term=" + encodeURIComponent(q) + "&media=podcast&entity=podcast&limit=24")
          .then(function (d) { cards(results, (d.results || []).map(showOf)); })
          .catch(function (err) {
            errorBox(results, err, function () { run(q); }, "Podcast search failed.");
          });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var q = pane.querySelector("[data-q]").value.trim(); if (q) run(q);
      });
      pane.querySelectorAll("[data-topic]").forEach(function (b) {
        b.addEventListener("click", function () {
          pane.querySelectorAll("[data-topic]").forEach(function (x) {
            x.classList.toggle("nxm-on", x === b);
          });
          run(b.dataset.topic);
        });
      });
      run(topics[0]);
    }
    function refresh() {
      epEl.innerHTML = "";
      if (view === "discover") discover();
      else if (subs.length) cards(pane, subs);
      else pane.innerHTML = '<p class="nxm-note nxm-empty">No subscriptions yet. Subscribe to a show in Discover.</p>';
    }
    bindTabs(root, function (t) { view = t; refresh(); });
    discover();
  }

  /* ---------------- Travel (Wikipedia + Nominatim + Nexus search) ---------------- */
  function buildTravel(body, app) {
    var trips = load("nexus-pro-travel-trips", []);
    if (!Array.isArray(trips)) trips = [];
    var view = "explore", currentPlace = null;
    var root = shell(body, app,
      "Research real places: location from OpenStreetMap, background from Wikipedia, flights and stays from Nexus search. Booking always happens on the provider's site.",
      tabsHtml([["explore","Explore"],["flights","Flights & stays"],["trips","Saved trips"]], "explore") +
      '<div data-pane></div>');
    var pane = root.querySelector("[data-pane]");
    function persist() { save("nexus-pro-travel-trips", trips.slice(0, 60)); }
    function explore() {
      var ideas = ["Kyoto", "Reykjavik", "Marrakech", "Queenstown", "Lisbon", "Banff", "Hanoi", "Cape Town"];
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Where do you want to go?" aria-label="Destination">' +
        '<button class="nxm-btn">Explore</button></form><div class="nxm-chips">' +
        ideas.map(function (t) {
          return '<button type="button" class="nxm-chip" data-idea="' + esc(t) + '">' + esc(t) + "</button>";
        }).join("") + '</div><div data-results>' +
        '<p class="nxm-note nxm-empty">Pick a destination to see where it is and what Wikipedia says about it.</p></div>';
      var results = pane.querySelector("[data-results]");
      function run(place) {
        loading(results, "Looking up " + place + "…");
        Promise.allSettled([nominatim(place, 5), wikiSearch(place)]).then(function (res) {
          var places = res[0].status === "fulfilled" ? (res[0].value || []) : null;
          var wiki = res[1].status === "fulfilled" ? res[1].value : null;
          if (!places && !wiki) {
            errorBox(results, res[0].reason || res[1].reason,
              function () { run(place); }, "Destination lookup failed.");
            return;
          }
          var html = "";
          if (places && places.length) {
            var p = places[0];
            currentPlace = { name: p.display_name.split(",")[0], full: p.display_name,
              lat: p.lat, lon: p.lon };
            html += '<div class="nxm-card" style="display:grid"><span><strong style="font-size:20px">' +
              esc(currentPlace.name) + "</strong><small>" + esc(p.display_name) +
              "<br>Coordinates: " + esc(Number(p.lat).toFixed(4)) + ", " + esc(Number(p.lon).toFixed(4)) +
              '</small></span><span class="nxm-actions">' +
              '<a class="nxm-btn" href="https://www.openstreetmap.org/?mlat=' + esc(p.lat) +
              "&mlon=" + esc(p.lon) + "#map=11/" + esc(p.lat) + "/" + esc(p.lon) + '">OpenStreetMap ↗</a>' +
              '<button type="button" class="nxm-btn nxm-ghost" data-mapsapp>Nexus Maps</button>' +
              '<button type="button" class="nxm-btn nxm-ghost" data-savetrip>Save trip</button></span></div>';
            if (places.length > 1) {
              html += '<p class="nxm-note">Other matches: ' +
                places.slice(1).map(function (x) { return esc(x.display_name.split(",").slice(0, 2).join(",")); }).join(" · ") + "</p>";
            }
          } else {
            html += '<p class="nxm-note">OpenStreetMap found no place matching “' + esc(place) +
              '”' + (res[0].status === "rejected" ? " (lookup failed: " + esc(res[0].reason.message) + ")" : "") + ".</p>";
          }
          if (wiki && wiki.length) {
            html += '<h3 class="nxm-h3">About it (Wikipedia)</h3><div class="nxm-grid">' +
              wiki.slice(0, 6).map(function (r) {
                return '<div class="nxm-card" style="display:grid">' +
                  (r.thumb ? '<img class="nxm-thumb nxm-thumb-wide" src="' + esc(safeUrl(r.thumb)) + '" alt="" loading="lazy" onerror="this.remove()">' : "") +
                  "<span><strong>" + esc(r.title) + "</strong><small>" + esc(r.extract.slice(0, 300)) +
                  '</small></span><span class="nxm-actions"><a class="nxm-btn nxm-ghost" href="' +
                  esc(r.url) + '">Wikipedia ↗</a></span></div>';
              }).join("") + "</div>";
          } else if (res[1].status === "rejected") {
            html += '<p class="nxm-note">Wikipedia lookup failed (' + esc(res[1].reason.message) + ").</p>";
          }
          results.innerHTML = html || '<p class="nxm-note nxm-empty">Nothing found for “' + esc(place) + '”.</p>';
          var mapsBtn = results.querySelector("[data-mapsapp]");
          if (mapsBtn) mapsBtn.addEventListener("click", function () { openApp("maps"); });
          var saveBtn = results.querySelector("[data-savetrip]");
          if (saveBtn) saveBtn.addEventListener("click", function () {
            if (!currentPlace) return;
            if (!trips.some(function (t) { return t.full === currentPlace.full; }))
              trips.unshift(Object.assign({ notes: "", dates: "" }, currentPlace));
            persist(); saveBtn.textContent = "Saved ✓";
          });
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var q = pane.querySelector("[data-q]").value.trim(); if (q) run(q);
      });
      pane.querySelectorAll("[data-idea]").forEach(function (b) {
        b.addEventListener("click", function () { run(b.dataset.idea); });
      });
    }
    function flights() {
      pane.innerHTML = '<form class="nxm-form"><input type="search" data-q placeholder="Destination — e.g. Tokyo" aria-label="Destination for flights and stays">' +
        '<button class="nxm-btn">Search</button></form>' +
        '<div class="nxm-chips"><button type="button" class="nxm-chip nxm-on" data-kind="flights">Flights</button>' +
        '<button type="button" class="nxm-chip" data-kind="hotels">Hotels & stays</button>' +
        '<button type="button" class="nxm-chip" data-kind="things">Things to do</button></div>' +
        '<div data-results><p class="nxm-note nxm-empty">Results are real provider listings from Nexus search. Prices and booking live on the provider site — Nexus takes no payment.</p></div>';
      var results = pane.querySelector("[data-results]"), kind = "flights";
      function run() {
        var dest = pane.querySelector("[data-q]").value.trim();
        if (!dest) { emptyBox(results, "Type a destination first."); return; }
        var q = kind === "flights" ? "flights to " + dest + " cheap tickets"
          : kind === "hotels" ? "hotels in " + dest + " book stay"
          : "things to do in " + dest + " attractions";
        loading(results, "Searching providers…");
        nexusSearch(q, "web").then(function (rows) {
          rows = rows.filter(function (r) { return r.url; }).slice(0, 15);
          if (!rows.length) { emptyBox(results, "No provider listings came back. Try another destination."); return; }
          results.innerHTML = '<div class="nxm-list">' +
            rows.map(function (r) { return resultCard(r); }).join("") + "</div>";
        }).catch(function (err) {
          errorBox(results, err, run, "Travel search failed.");
        });
      }
      pane.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault(); run();
      });
      pane.querySelectorAll("[data-kind]").forEach(function (b) {
        b.addEventListener("click", function () {
          kind = b.dataset.kind;
          pane.querySelectorAll("[data-kind]").forEach(function (x) {
            x.classList.toggle("nxm-on", x === b);
          });
          if (pane.querySelector("[data-q]").value.trim()) run();
        });
      });
    }
    function tripsView() {
      if (!trips.length) {
        pane.innerHTML = '<p class="nxm-note nxm-empty">No saved trips yet. Explore a place and tap Save trip.</p>';
        return;
      }
      pane.innerHTML = '<div class="nxm-list">' + trips.map(function (t, i) {
        return '<div class="nxm-card" style="display:grid"><span><strong>' + esc(t.name) +
          "</strong><small>" + esc(t.full) + '</small></span>' +
          '<div class="nxm-form" style="margin:0"><input data-dates="' + i + '" placeholder="Dates — e.g. Mar 12–18" value="' +
          esc(t.dates || "") + '" aria-label="Trip dates">' +
          '<input data-notes="' + i + '" placeholder="Notes" value="' + esc(t.notes || "") +
          '" aria-label="Trip notes"></div>' +
          '<span class="nxm-actions"><a class="nxm-btn nxm-ghost" href="https://www.openstreetmap.org/?mlat=' +
          esc(t.lat) + "&mlon=" + esc(t.lon) + "#map=11/" + esc(t.lat) + "/" + esc(t.lon) +
          '">Map ↗</a><button type="button" class="nxm-btn nxm-ghost" data-tripdel="' + i +
          '">Remove</button></span></div>';
      }).join("") + '</div><p class="nxm-note">Dates and notes autosave in this browser.</p>';
      pane.querySelectorAll("[data-dates],[data-notes]").forEach(function (input) {
        input.addEventListener("input", function () {
          var i = Number(input.dataset.dates != null ? input.dataset.dates : input.dataset.notes);
          if (!trips[i]) return;
          if (input.dataset.dates != null) trips[i].dates = input.value;
          else trips[i].notes = input.value;
          persist();
        });
      });
      pane.querySelectorAll("[data-tripdel]").forEach(function (b) {
        b.addEventListener("click", function () {
          trips.splice(Number(b.dataset.tripdel), 1); persist(); tripsView();
        });
      });
    }
    function refresh() {
      if (view === "explore") explore();
      else if (view === "flights") flights();
      else tripsView();
    }
    bindTabs(root, function (t) { view = t; refresh(); });
    explore();
  }

  /* ---------------- Ad Center (honest: Nexus shows no ads) ---------------- */
  function buildAdCenter(body, app) {
    var prefs = load("nexus-app-adcenter", null) || {};
    var defs = [
      ["personalized", "Personalized ads", "If Nexus ever showed ads, use my activity to personalize them. Currently nothing to personalize — Nexus runs no ads."],
      ["topics", "Ad topics", "Allow interest topics (like sports or travel) to be inferred for ads. No topics are inferred or stored today."],
      ["measurement", "Ad measurement", "Allow counting whether an ad was seen or clicked. With no ads, nothing is measured."],
      ["partners", "Share with ad partners", "Share identifiers with advertising partners. Nexus has no ad partners and shares nothing."],
      ["reminders", "Remind me if ads arrive", "Show a notice in Nexus if advertising is ever introduced, so these choices can be reviewed first."]
    ];
    var root = shell(body, app,
      "The honest state: Nexus shows no ads, runs no ad network, and sells no data. These toggles save your preference in this browser so it is already set if that ever changes — they send nothing anywhere today.",
      '<div class="nxm-card" style="margin-bottom:14px"><span class="nxm-card-main"><span>' +
      "<strong>No ads in Nexus</strong><small>No banners, no sponsored results, no ad trackers from Nexus. " +
      "Websites you open through Nexus may still show their own ads — these toggles cannot control other sites.</small></span></span>" +
      '<span class="nxm-badge">Ads: none</span></div>' +
      '<div class="nxm-list">' + defs.map(function (d) {
        var on = d[0] === "reminders" ? prefs[d[0]] !== false : !!prefs[d[0]];
        return '<label class="nxm-toggle"><span><strong>' + esc(d[1]) + "</strong><small>" +
          esc(d[2]) + '</small></span><input type="checkbox" data-pref="' + d[0] + '"' +
          (on ? " checked" : "") + "></label>";
      }).join("") + "</div>" +
      '<div class="nxm-actions"><button type="button" class="nxm-btn" data-download>Download my preferences</button>' +
      '<button type="button" class="nxm-btn nxm-ghost" data-reset>Reset to private defaults</button>' +
      '<span class="nxm-note" data-status></span></div>');
    var status = root.querySelector("[data-status]");
    function current() {
      var out = {};
      root.querySelectorAll("[data-pref]").forEach(function (box) {
        out[box.dataset.pref] = box.checked;
      });
      return out;
    }
    root.querySelectorAll("[data-pref]").forEach(function (box) {
      box.addEventListener("change", function () {
        save("nexus-app-adcenter", current());
        status.textContent = "Saved in this browser. Nothing was sent anywhere.";
      });
    });
    root.querySelector("[data-reset]").addEventListener("click", function () {
      root.querySelectorAll("[data-pref]").forEach(function (box) {
        box.checked = box.dataset.pref === "reminders";
      });
      save("nexus-app-adcenter", current());
      status.textContent = "Reset: personalization, topics, measurement and sharing off.";
    });
    root.querySelector("[data-download]").addEventListener("click", function () {
      var payload = { app: "Nexus Ad Center", adsInNexus: "none",
        preferences: current(), exportedAt: new Date().toISOString() };
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)],
        { type: "application/json" }));
      a.download = "nexus-ad-preferences.json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
  }

  /* ---------------- Extensions (applied + persisted) ---------------- */
  function buildExtensions(body, app) {
    var prefs = applyExtensions(extPrefs());
    var accents = ["#6d4bd8", "#2563eb", "#0e9f8a", "#e8542f", "#ff4d6d",
                   "#f59e0b", "#12a150", "#141a3c"];
    var root = shell(body, app,
      "Themes and add-on preferences that actually apply to Nexus right now and persist in this browser.",
      '<h3 class="nxm-h3">Accent color</h3><div class="nxm-swatches">' +
      accents.map(function (c) {
        return '<button type="button" class="nxm-swatch' + (prefs.accent === c ? " nxm-on" : "") +
          '" data-accent="' + c + '" style="background:' + c + '" aria-label="Accent ' + c + '"></button>';
      }).join("") +
      '<label class="nxm-note" style="display:inline-flex;align-items:center;gap:8px">Custom ' +
      '<input type="color" data-accent-custom value="' + esc(prefs.accent) +
      '" style="width:48px;height:48px;border:0;background:none;cursor:pointer" aria-label="Custom accent color"></label></div>' +
      '<h3 class="nxm-h3">Appearance</h3><div class="nxm-list">' +
      [["dark", "Dark mode", "Dark Nexus windows and panels."],
       ["compact", "Compact layout", "Smaller launcher tiles and tighter app spacing."],
       ["doodle", "Holiday doodle", "Show the holiday/season doodle on the homepage."],
       ["reduceMotion", "Reduce motion", "Turn off Nexus animations and transitions."]]
        .map(function (d) {
          return '<label class="nxm-toggle"><span><strong>' + d[1] + "</strong><small>" +
            d[2] + '</small></span><input type="checkbox" data-ext="' + d[0] + '"' +
            (prefs[d[0]] ? " checked" : "") + "></label>";
        }).join("") + "</div>" +
      '<h3 class="nxm-h3">Text size</h3><div class="nxm-chips">' +
      [["normal", "Normal"], ["large", "Large"], ["xlarge", "Extra large"]].map(function (t) {
        return '<button type="button" class="nxm-chip' + (prefs.textSize === t[0] ? " nxm-on" : "") +
          '" data-textsize="' + t[0] + '">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="nxm-actions"><button type="button" class="nxm-btn nxm-ghost" data-reset>Reset appearance</button>' +
      '<span class="nxm-note" data-status>Changes apply immediately.</span></div>');
    var status = root.querySelector("[data-status]");
    function commit() {
      prefs.holiday = prefs.doodle;
      save(EXT_KEY, prefs);
      applyExtensions(prefs);
      status.textContent = "Applied and saved in this browser.";
    }
    root.querySelectorAll("[data-accent]").forEach(function (b) {
      b.addEventListener("click", function () {
        prefs.accent = b.dataset.accent;
        root.querySelectorAll("[data-accent]").forEach(function (x) {
          x.classList.toggle("nxm-on", x === b);
        });
        root.querySelector("[data-accent-custom]").value = prefs.accent;
        commit();
      });
    });
    root.querySelector("[data-accent-custom]").addEventListener("input", function (e) {
      prefs.accent = e.target.value;
      root.querySelectorAll("[data-accent]").forEach(function (x) {
        x.classList.toggle("nxm-on", x.dataset.accent === prefs.accent);
      });
      commit();
    });
    root.querySelectorAll("[data-ext]").forEach(function (box) {
      box.addEventListener("change", function () {
        prefs[box.dataset.ext] = box.checked;
        commit();
      });
    });
    root.querySelectorAll("[data-textsize]").forEach(function (b) {
      b.addEventListener("click", function () {
        prefs.textSize = b.dataset.textsize;
        root.querySelectorAll("[data-textsize]").forEach(function (x) {
          x.classList.toggle("nxm-on", x === b);
        });
        commit();
      });
    });
    root.querySelector("[data-reset]").addEventListener("click", function () {
      prefs = { accent: "#6d4bd8", dark: false, compact: false, holiday: true,
                doodle: true, reduceMotion: false, textSize: "normal" };
      save(EXT_KEY, prefs); applyExtensions(prefs);
      buildExtensions(body, app);
    });
  }

  /* ---------------- wrap NexusMiniApps.build ---------------- */
  var BUILDERS = {
    translate: buildTranslate, browser: buildBrowser, store: buildStore,
    music: buildMusic, tv: buildTv, shopping: buildShopping, books: buildBooks,
    arts: buildArts, podcasts: buildPodcasts, travel: buildTravel,
    adcenter: buildAdCenter, extensions: buildExtensions
  };
  function install() {
    injectStyle();
    applyExtensions(extPrefs());
    var mini = window.NexusMiniApps;
    if (!mini || typeof mini.build !== "function") return false;
    if (mini.__nxmWrapped) return true;
    var original = mini.build;
    mini.build = function (body, app) {
      var id = app && app.id;
      if (id && BUILDERS[id]) {
        try { return BUILDERS[id](body, app); }
        catch (err) {
          /* Never a blank window: show the failure with a retry. */
          try {
            body.innerHTML = '<div class="nxm"><div class="nxm-error" role="alert">' +
              "<strong>" + esc(app.title || id) + " hit a problem opening.</strong><span>" +
              esc(err && err.message || String(err)) + "</span>" +
              '<button type="button" class="nxm-btn" data-nxm-reopen>Retry</button></div></div>';
            body.querySelector("[data-nxm-reopen]").addEventListener("click", function () {
              mini.build(body, app);
            });
          } catch (e) { return original(body, app); }
          return;
        }
      }
      return original(body, app);
    };
    mini.__nxmWrapped = true;
    window.NexusProMedia = { ids: IDS.slice(), applyExtensions: applyExtensions };
    return true;
  }
  if (!install()) {
    /* Loaded before nexus-apps.js: keep checking briefly, then give up
       quietly rather than breaking the page. */
    var tries = 0;
    var timer = setInterval(function () {
      if (install() || ++tries > 100) clearInterval(timer);
    }, 100);
    document.addEventListener("DOMContentLoaded", install);
  }
})();

/* 🧠 Nexus Flagship — Neural Resonance · Instant Micro-Apps · Reverse-Search
   Dark only, one Nexus AI®, free only, no payments, no external resources.
   AI/user text is always escaped with FS.esc before innerHTML; generated
   micro-app code only ever runs inside a sandboxed iframe (allow-scripts,
   no allow-same-origin) with an injected CSP that blocks all network. */
(function () {
  "use strict";
  if (!window.FS) return; // flagship-core.js must load first
  var FS = window.FS;
  var esc = FS.esc;

  function $(root, sel) { return root.querySelector(sel); }
  function norm(s) {
    return String(s == null ? "" : s).toLowerCase().replace(/^(the|a|an)\s+/, "")
      .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function hashStr(s) { var h = 0; for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return Math.abs(h); }

  /* =====================================================================
     1 · NEURAL RESONANCE (#fs-resonance, eager) + compact homepage mount
     Zero-input: cards merge server resonance + recent searches + saved
     memory/watchlist + time of day. Inference from saved context only —
     honest copy, no mind-reading claims.
     ===================================================================== */
  var resState = { cards: [], sources: [], updatedAt: 0, loading: false, error: "" };
  var resRenderers = []; // fns called after every (re)load

  function readRecentSearches() {
    var keys = ["nexus2-history", "nexus2-search-history", "nexus2-recent"];
    var out = [], seen = {};
    keys.forEach(function (k) {
      var raw = null;
      try { raw = localStorage.getItem(k); } catch (e) {}
      if (!raw) return;
      var v = null;
      try { v = JSON.parse(raw); } catch (e) { v = raw; }
      var arr = Array.isArray(v) ? v : (v && Array.isArray(v.items) ? v.items : (typeof v === "string" ? [v] : []));
      arr.forEach(function (item) {
        var q = typeof item === "string" ? item
          : (item && (item.q || item.query || item.title || item.text)) || "";
        q = String(q).trim();
        var key = norm(q);
        if (q && key && !seen[key]) { seen[key] = 1; out.push(q); }
      });
    });
    return out.slice(0, 6); // most-recent-first as stored; order preserved defensively
  }

  function timeCards(now) {
    var h = now.getHours(), day = now.getDay(), cards = [];
    function add(icon, title, detail, query) { cards.push({ icon: icon, title: title, detail: detail, query: query, kind: "time", why: "Time of day" }); }
    if (h >= 5 && h < 9) {
      add("🌅", "Morning briefing", "The headlines that matter before your day starts.", "top news today");
      if (day >= 1 && day <= 5) add("📈", "Markets before the open", "Premarket movers and what to watch today.", "stock market premarket today");
      else add("☕", "Slow weekend start", "Weekend headlines and something good to read.", "weekend news headlines");
    } else if (h >= 9 && h < 12) {
      add("📈", "Markets right now", "Where stocks are trading this morning.", "stock market today");
      add("💻", "Tech headlines", "The biggest tech stories so far today.", "technology news today");
    } else if (h >= 12 && h < 17) {
      add("📰", "What happened today so far", "Catch up on the day in one search.", "top stories today");
      add("📊", "Afternoon market check", "How the trading day is shaping up.", "stock market afternoon update");
    } else if (h >= 17 && h < 21) {
      add("🌆", "Evening recap", "Today's biggest stories, wrapped up.", "today top stories recap");
      add("🌦️", "Tomorrow's weather", "Plan tomorrow before it arrives.", "weather tomorrow");
    } else {
      add("🌙", "Wind down", "Tomorrow's weather and a calm end to the day.", "weather tomorrow");
      add("🔭", "A rabbit hole before bed", "One fascinating science story to end the day.", "fascinating science stories");
    }
    if (day === 1) add("🗓️", "The week ahead", "Key events and earnings to watch this week.", "week ahead events earnings");
    if (day === 5) add("🎉", "Weekend plans", "Ideas for the weekend, near and far.", "things to do this weekend");
    if (day === 0) add("🧭", "Set up your week", "A quick look at what's coming this week.", "week ahead preview");
    return cards;
  }

  function starterCards() {
    return [
      { icon: "🤖", title: "What's happening in AI", detail: "The latest AI news and breakthroughs.", query: "latest AI news", kind: "starter", why: "Starter" },
      { icon: "🌦️", title: "Weather today", detail: "Today's forecast at a glance.", query: "weather today", kind: "starter", why: "Starter" },
      { icon: "📰", title: "Top stories", detail: "The headlines everyone is talking about.", query: "top news stories today", kind: "starter", why: "Starter" }
    ];
  }

  function mergeCards(groups, cap) {
    var out = [], seen = {};
    groups.forEach(function (g) {
      g.cards.slice(0, g.max).forEach(function (c) {
        var key = norm(c.query || c.title);
        if (!key || seen[key] || out.length >= cap) return;
        seen[key] = 1; out.push(c);
      });
    });
    return out;
  }


  var __meP = null;
  function memoryItems() {
    if (!__meP) __meP = FS.get("/api/me").catch(function () { return { guest: true }; });
    return __meP.then(function (me) {
      if (!me || me.guest) return [];
      return FS.get("/api/memory").then(function (d) { return d.items || []; }).catch(function () { return []; });
    });
  }

  function loadResonance() {
    if (resState.loading) return Promise.resolve(resState);
    resState.loading = true;
    var recent = readRecentSearches().map(function (q) {
      return { icon: "🕘", title: FS.clip(q, 70), detail: "Pick up where you left off.", query: q, kind: "recent", why: "Recent search" };
    });
    var serverP = FS.get("/api/flagship/resonance").then(function (d) { return { ok: true, d: d || {} }; })
      .catch(function (e) { return { ok: false, error: e }; });
    return serverP.then(function (res) {
      var serverCards = [], memory = [], suggestionsP = Promise.resolve([]);
      if (res.ok) {
        serverCards = (res.d.cards || []).filter(function (c) { return c && (c.title || c.query); }).map(function (c) {
          return { icon: c.icon || "✨", title: FS.clip(c.title || c.query, 80), detail: FS.clip(c.detail || "", 160),
            query: c.query || c.title, kind: c.kind || "server", why: "Nexus resonance" };
        });
        memory = Array.isArray(res.d.memory) ? res.d.memory : [];
      }
      var needMemory = !memory.length;
      var extraP = needMemory
        ? memoryItems()
        : Promise.resolve(memory);
      if (!res.ok) { // resonance endpoint down: fall back to suggestions, honestly labelled
        suggestionsP = FS.get("/api/suggestions").then(function (d) { return d.suggestions || []; }).catch(function () { return []; });
      }
      return Promise.all([extraP, suggestionsP]).then(function (parts) {
        var memItems = (parts[0] || []).filter(function (m) { return m && m.text; });
        var memCards = memItems.map(function (m) {
          var watch = /watch/i.test(m.kind || "");
          return { icon: watch ? "👀" : "🧠", title: FS.clip(m.text, 70),
            detail: watch ? "On your watchlist — see the latest." : "From your saved memory — explore the latest.",
            query: FS.clip(m.text, 120), kind: m.kind || "memory", why: watch ? "Watchlist" : "Saved memory" };
        });
        var suggCards = (parts[1] || []).filter(function (s) { return s && (s.title || s.action); }).map(function (s) {
          return { icon: s.icon || "💡", title: FS.clip(s.title || s.action, 80), detail: FS.clip(s.detail || "", 160),
            query: s.action || s.title, kind: "suggestion", why: "Nexus suggestion" };
        });
        var time = timeCards(new Date());
        var cards = mergeCards([
          { cards: recent, max: 3 }, { cards: serverCards, max: 4 }, { cards: memCards, max: 3 },
          { cards: suggCards, max: 3 }, { cards: time, max: 3 }, { cards: starterCards(), max: 3 }
        ], 9);
        var sources = [];
        if (recent.length) sources.push(recent.length + " recent search" + (recent.length > 1 ? "es" : ""));
        if (memItems.length) sources.push(memItems.length + " saved memor" + (memItems.length > 1 ? "ies" : "y"));
        if (serverCards.length) sources.push("Nexus resonance feed");
        sources.push("time of day");
        resState.cards = cards;
        resState.sources = sources;
        resState.updatedAt = Date.now();
        resState.error = res.ok ? "" : "Live resonance feed unavailable right now — showing your saved memory, recent topics and time-of-day cards instead.";
        resState.loading = false;
        resRenderers.forEach(function (fn) { try { fn(); } catch (e) {} });
        return resState;
      });
    }).catch(function () { resState.loading = false; return resState; });
  }

  function resCardHtml(c, compact) {
    return '<div class="fs-card fm-card" role="button" tabindex="0" data-q="' + esc(c.query || c.title) + '" data-title="' + esc(c.title) + '" title="Search this in a new window">'
      + '<span class="fm-card-icon" aria-hidden="true">' + esc(c.icon || "✨") + "</span>"
      + "<strong>" + esc(c.title) + "</strong>"
      + (c.detail ? "<span>" + esc(c.detail) + "</span>" : "")
      + '<span class="fs-why">' + esc(c.why || "") + "</span>"
      + (compact ? "" : '<span class="fm-card-actions"><button type="button" class="fm-ask">Ask Nexus AI®</button></span>')
      + "</div>";
  }

  function wireResCards(container, onAsk) {
    container.querySelectorAll(".fm-card").forEach(function (card) {
      function open() { FS.feed("resonance", card.dataset.title); FS.searchNew(card.dataset.q); }
      card.addEventListener("click", function (e) { if (!e.target.closest(".fm-ask")) open(); });
      card.addEventListener("keydown", function (e) {
        if ((e.key === "Enter" || e.key === " ") && !e.target.closest(".fm-ask")) { e.preventDefault(); open(); }
      });
      var ask = card.querySelector(".fm-ask");
      if (ask && onAsk) ask.addEventListener("click", function (e) {
        e.stopPropagation(); FS.feed("resonance", card.dataset.title); onAsk(card.dataset.q, card.dataset.title);
      });
    });
  }

  var resTimerStarted = false;
  function startResonanceLoop() {
    if (resTimerStarted) return;
    resTimerStarted = true;
    loadResonance();
    setInterval(function () { if (!document.hidden) loadResonance(); }, 60000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) loadResonance(); });
  }

  FS.mount("fs-resonance", function (section) {
    var mount = $(section, ".fs-mount") || section;
    mount.innerHTML =
      '<div class="fm-res-head"><div class="fm-orb' + (FS.reduced ? " fm-static" : "") + '" aria-hidden="true"></div>'
      + '<div><div class="fm-res-title">Resonating with your context</div>'
      + '<div class="fm-res-sub">Built from your saved memory + recent topics + the time of day. '
      + "Inference from context you saved — not mind-reading. No typing needed: tap a card to search it in a new window.</div></div>"
      + '<span class="fm-spacer"></span><button type="button" class="fs-btn ghost small fm-refresh">↻ Refresh</button></div>'
      + '<div class="fm-status" style="margin-top:10px">Listening for resonance…</div>'
      + '<div class="fs-cards fm-res-cards"></div>'
      + '<div class="fm-answer fm-hidden"><h3></h3><div class="fs-out"></div>'
      + '<div class="fs-row" style="margin-top:12px"><button type="button" class="fs-btn ghost small fm-answer-search">Search this instead ↗</button>'
      + '<button type="button" class="fs-btn ghost small fm-answer-close">Close</button></div></div>';
    var statusEl = $(mount, ".fm-status"), cardsEl = $(mount, ".fm-res-cards");
    var answerEl = $(mount, ".fm-answer"), answerTitle = $(answerEl, "h3"), answerOut = $(answerEl, ".fs-out");
    var answerQuery = "";
    $(mount, ".fm-refresh").addEventListener("click", loadResonance);
    $(mount, ".fm-answer-close").addEventListener("click", function () { answerEl.classList.add("fm-hidden"); });
    $(mount, ".fm-answer-search").addEventListener("click", function () { if (answerQuery) FS.searchNew(answerQuery); });

    function ask(q, title) {
      answerQuery = q;
      answerTitle.textContent = "Nexus AI® on “" + title + "”";
      answerOut.textContent = "Thinking…";
      answerEl.classList.remove("fm-hidden");
      answerEl.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "nearest" });
      FS.aiStream({
        task: "standard",
        messages: [
          { role: "system", content: "You are Nexus AI®. Give a brief, useful update (under 180 words) on the topic. Be honest about anything you cannot verify live; suggest what to search for the very latest." },
          { role: "user", content: "What's the latest / most useful to know about: " + FS.clip(q, 300) }
        ],
        onToken: function (chunk, full) { answerOut.textContent = full; }
      }).then(function (full) {
        if (!full) answerOut.textContent = "Nexus AI® returned an empty answer. Try “Search this instead” for live results.";
      }).catch(function (e) {
        answerOut.innerHTML = '<span class="fs-error">Could not reach Nexus AI® (' + esc(e.message || "error") + "). Use “Search this instead” for live results.</span>";
      });
    }

    resRenderers.push(function () {
      var when = resState.updatedAt ? new Date(resState.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
      statusEl.innerHTML = (resState.error ? '<span class="fs-error">' + esc(resState.error) + "</span><br>" : "")
        + "From " + esc(resState.sources.join(" · ")) + (when ? " · updated " + esc(when) : "")
        + " · refreshes every minute.";
      cardsEl.innerHTML = resState.cards.map(function (c) { return resCardHtml(c, false); }).join("");
      wireResCards(cardsEl, ask);
    });
    startResonanceLoop();
  }, true); // eager

  /* Compact homepage version — only if the homepage provides the mount. */
  function mountResonanceHome() {
    var el = document.getElementById("fsResonanceHome");
    if (!el || el.dataset.fmMounted) return;
    el.dataset.fmMounted = "1";
    el.innerHTML = '<div class="fm-home"><div class="fm-res-head">'
      + '<div class="fm-orb' + (FS.reduced ? " fm-static" : "") + '" style="width:32px;height:32px" aria-hidden="true"></div>'
      + '<div><div class="fm-res-title">🧠 Neural Resonance</div>'
      + '<div class="fm-res-sub">From your saved memory + recent topics — before you type.</div></div></div>'
      + '<div class="fs-cards fm-res-cards"><div class="fm-status">Listening for resonance…</div></div>'
      + '<a class="fm-home-link" href="/flagship?f=resonance">Open Neural Resonance →</a></div>';
    var cardsEl = $(el, ".fm-res-cards");
    resRenderers.push(function () {
      cardsEl.innerHTML = resState.cards.slice(0, 4).map(function (c) { return resCardHtml(c, true); }).join("");
      wireResCards(cardsEl, null);
    });
    startResonanceLoop();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountResonanceHome);
  else mountResonanceHome();

  /* =====================================================================
     2 · INSTANT MICRO-APPS / APP BUILDER (#fs-microapps)
     Describe ANY browser mini-app (game, tool, dashboard, landing page,
     simulation, chatbot, chart, form, calendar, flashcards…) →
     Nexus AI® returns one self-contained HTML doc → robust extract →
     sanitize → JS syntax validation → ONE AI repair retry on
     empty/truncated/syntax-bad output → keyword-matched built-in
     template fallback (28 types) → runs in <iframe sandbox="allow-scripts">
     (opaque origin, no allow-same-origin) with a CSP blocking all network
     and an injected safety net (base styles + error banner + placeholder)
     so the preview is NEVER blank.
     Honest limits: browser mini-apps only — no native phone apps, no real
     backend/database, no payments, no network inside the sandbox.
     ===================================================================== */
  var APP_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
    + "img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; "
    + "form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";

  function jsStr(s) { return JSON.stringify(String(s == null ? "" : s)).replace(/</g, "\\u003c"); }
  function titleFromDesc(desc, fallback) {
    var t = String(desc || "").trim().replace(/\s+/g, " ");
    if (!t) return fallback || "Micro-App";
    t = FS.clip(t, 48);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function appDoc(title, bodyHtml, css, js) {
    return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"
      + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(title) + "</title>"
      + "<style>*{box-sizing:border-box}body{margin:0;background:#17181a;color:#e8eaed;min-height:100vh;"
      + "font-family:Arial,Helvetica,sans-serif;display:flex;flex-direction:column;align-items:center;"
      + "padding:24px 16px;gap:14px}h1{font-size:24px;margin:0;text-align:center}h2{font-size:18px;margin:0}"
      + "button{background:#78b2ff;color:#10233f;border:0;border-radius:999px;padding:11px 20px;"
      + "font-size:15px;font-weight:700;cursor:pointer}button:active{transform:scale(.97)}"
      + "button.ghost{background:transparent;color:#78b2ff;border:1px solid #3c4043}"
      + "input,select,textarea{background:#303134;border:1px solid #3c4043;border-radius:12px;color:#e8eaed;"
      + "padding:11px 14px;font-size:16px;font-family:inherit}"
      + ".muted{color:#9aa0a6;font-size:13px;text-align:center;line-height:1.5}"
      + ".row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}"
      + ".card{background:#202124;border:1px solid #3c4043;border-radius:16px;padding:16px}"
      + "canvas{background:#101114;border:1px solid #3c4043;border-radius:14px;max-width:95vw;touch-action:none}"
      + (css || "") + "</style></head>"
      + "<body>" + bodyHtml + "<script>" + (js || "") + "<\/script></body></html>";
  }

  /* ---------- robust extraction / repair / validation (pure, testable) ---------- */

  function tryJsonCode(t) {
    var candidates = [t];
    var a = t.indexOf("{"), b = t.lastIndexOf("}");
    if (a >= 0 && b > a) candidates.push(t.slice(a, b + 1));
    for (var i = 0; i < candidates.length; i++) {
      try {
        var o = JSON.parse(candidates[i]);
        if (typeof o === "string" && o.indexOf("<") >= 0) return o;
        if (o && typeof o === "object") {
          var keys = ["code", "html", "app", "source", "content", "text", "result"];
          for (var k = 0; k < keys.length; k++) {
            if (typeof o[keys[k]] === "string" && o[keys[k]].indexOf("<") >= 0) return o[keys[k]];
          }
          var best = "";
          Object.keys(o).forEach(function (key) {
            if (typeof o[key] === "string" && o[key].indexOf("<") >= 0 && o[key].length > best.length) best = o[key];
          });
          if (best) return best;
        }
      } catch (e) { /* not JSON — fall through */ }
    }
    return null;
  }

  function fenceSegments(t) {
    var out = [], re = /```[a-zA-Z0-9_-]*[ \t]*\r?\n?([\s\S]*?)(?:```|$)/g, m;
    while ((m = re.exec(t)) !== null) {
      if (m[1] && m[1].trim()) out.push(m[1]);
      if (m[0].length === 0) break;
      if (re.lastIndex >= t.length) break;
    }
    return out;
  }

  /* Close anything truncation left open; drop a trailing half-written tag. */
  function repairCode(code) {
    var c = String(code || "").replace(/```[a-zA-Z0-9_-]*/g, "").trim();
    var lastComment = c.lastIndexOf("<!--");
    if (lastComment >= 0 && c.indexOf("-->", lastComment) < 0) c = c.slice(0, lastComment); // unclosed comment tail
    c = c.replace(/<[^>]*$/, "");                  // trailing partial tag
    function count(re) { var m = c.match(re); return m ? m.length : 0; }
    if (count(/<style[\s>]/gi) > count(/<\/style\s*>/gi)) c += "</style>";
    if (count(/<script[\s>]/gi) > count(/<\/script\s*>/gi)) c += "<\/script>";
    if (/<head[\s>]/i.test(c) && !/<\/head\s*>/i.test(c)) {
      if (/<body[\s>]/i.test(c)) c = c.replace(/<body/i, "</head><body");
      else c += "</head>";
    }
    if (/<body[\s>]/i.test(c) && !/<\/body\s*>/i.test(c)) c += "</body>";
    if (/<html[\s>]/i.test(c) && !/<\/html\s*>/i.test(c)) c += "</html>";
    return c;
  }

  function ensureDoc(code, title) {
    var c = repairCode(code);
    if (!/<html[\s>]/i.test(c)) { // bare fragment (or body-only) → wrap
      var bodyInner = c;
      var bm = c.match(/<body[^>]*>([\s\S]*?)<\/body\s*>/i);
      if (bm) bodyInner = bm[1];
      c = "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"
        + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"
        + esc(title || "Micro-App") + "</title>"
        + "<style>body{margin:0;background:#17181a;color:#e8eaed;min-height:100vh;"
        + "font-family:Arial,Helvetica,sans-serif;padding:20px}</style></head>"
        + "<body>" + bodyInner + "</body></html>";
    } else if (!/<body[\s>]/i.test(c)) {
      c = c.replace(/<\/html\s*>/i, "<body><h1>" + esc(title || "Micro-App") + "</h1></body></html>");
    }
    if (!/<!doctype/i.test(c)) c = "<!DOCTYPE html>\n" + c;
    return c;
  }

  /* Returns {code, issue}: code is a full doc or null; issue explains failure. */
  function extractAppCode(text, model, title) {
    if (/mock/i.test(String(model || ""))) return { code: null, issue: "mock model (AI offline)" };
    var t = String(text || "").trim();
    if (!t) return { code: null, issue: "empty AI reply" };
    var candidate = tryJsonCode(t);
    if (!candidate) {
      var segs = fenceSegments(t).filter(function (s) { return s.indexOf("<") >= 0; });
      if (segs.length) {
        segs.sort(function (x, y) { return y.length - x.length; }); // largest fenced block
        candidate = tryJsonCode(segs[0].trim()) || segs[0];
      }
    }
    if (!candidate) candidate = t;
    candidate = String(candidate).trim();
    var start = candidate.search(/<!doctype html|<html[\s>]|<head[\s>]|<body[\s>]|<style[\s>]|<script[\s>]|<main[\s>]|<section[\s>]|<div[\s>]|<canvas[\s>]|<h1[\s>]|<button[\s>]|<form[\s>]|<svg[\s>]/i);
    if (start > 0) candidate = candidate.slice(start);       // drop explanation before code
    var end = candidate.search(/<\/html\s*>/i);
    if (end >= 0) candidate = candidate.slice(0, end + 7);   // drop explanation after code
    if (candidate.length < 40 || candidate.indexOf("<") < 0) {
      return { code: null, issue: "no usable HTML in AI reply" };
    }
    if (!/<(body|div|main|section|canvas|button|input|h1|p|form|svg|ul|table)[\s>]/i.test(candidate)) {
      return { code: null, issue: "AI reply had no visible app elements" };
    }
    return { code: ensureDoc(candidate, title), issue: "" };
  }

  /* Strip anything that could reach outside the sandbox. Inline scripts and
     inline handlers stay — they run in an opaque origin with no network. */
  function sanitizeApp(code) {
    var c = String(code || "").slice(0, 60000); // hard cap 60 KB
    c = c.replace(/<script\b[^>]*\bsrc\s*=[^>]*>[\s\S]*?<\/script\s*>/gi, "");
    c = c.replace(/<script\b[^>]*\bsrc\s*=[^>]*\/?>/gi, "");
    c = c.replace(/<(link|base|iframe|object|embed|frame|frameset)\b[^>]*>/gi, "");
    c = c.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh[^>]*>/gi, "");
    c = c.replace(/\b(href|src|action|formaction|xlink:href)\s*=\s*(["'])\s*(?:javascript|data\s*:\s*text\/html|vbscript)\s*:[^"']*\2/gi, '$1=$2#$2');
    c = c.replace(/\b(href|src|action|formaction)\s*=\s*(?:javascript|vbscript)\s*:[^\s>]*/gi, '$1="#"');
    c = c.replace(/url\(\s*["']?\s*(?:https?:)?\/\/[^)]*\)/gi, "none"); // external CSS assets
    return c;
  }

  /* Parse-only JS syntax check + blank/blocked-API detection. */
  function validateApp(code) {
    var errors = [], c = String(code || "");
    if (c.trim().length < 40) errors.push("code is empty or too short");
    var bodyM = c.match(/<body[^>]*>([\s\S]*?)<\/body\s*>/i);
    var bodyInner = bodyM ? bodyM[1] : c;
    var visibleText = bodyInner
      .replace(/<script[\s\S]*?<\/script\s*>/gi, " ")
      .replace(/<style[\s\S]*?<\/style\s*>/gi, " ")
      .replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").trim();
    var hasElement = /<(canvas|input|button|img|select|textarea|svg|video|a)[\s>]/i.test(bodyInner);
    if (!visibleText && !hasElement) errors.push("app body is empty (would render blank)");
    if (/\b(localStorage|sessionStorage)\b/.test(c)) errors.push("uses localStorage/sessionStorage, blocked in the sandbox");
    if (/\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(c)) errors.push("tries network access, blocked in the sandbox");
    if (/window\.(parent|top)\b/.test(c)) errors.push("tries to access the parent page, blocked in the sandbox");
    var re = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi, m, n = 0;
    while ((m = re.exec(c)) !== null) {
      n++;
      try { new Function(m[1]); } // parse only — never executed here
      catch (e) { errors.push("JavaScript syntax error in script " + n + ": " + (e && e.message ? e.message : e)); }
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /* Safety net injected into every rendered doc: visible base styles, a
     friendly in-app error banner (never a silent blank), and a placeholder
     heading if the body somehow ends up empty. Idempotent. */
  var SAFETY_MARK = "<!--nexus-safety-->";
  function injectSafety(code, title) {
    var c = ensureDoc(String(code || ""), title);
    if (c.indexOf(SAFETY_MARK) >= 0) return c;
    var safety = SAFETY_MARK
      + "<style>html,body{background:#17181a;color:#e8eaed;min-height:100%}"
      + "body{font-family:Arial,Helvetica,sans-serif}"
      + "#nexus-err{position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;"
      + "background:#3b2f13;color:#fde68a;border:1px solid #f59e0b;border-radius:12px;"
      + "padding:12px 14px;font-size:14px;line-height:1.5;display:none}</style>"
      + "<script>(function(){function show(msg){try{var b=document.getElementById('nexus-err');"
      + "if(!b){b=document.createElement('div');b.id='nexus-err';(document.body||document.documentElement).appendChild(b)}"
      + "b.textContent='\\u26a0\\ufe0f Something in this app hit a snag: '+msg+' — tap \\ud83d\\udd27 Fix it in Nexus to repair it, or Run again.';"
      + "b.style.display='block'}catch(e){}}"
      + "window.addEventListener('error',function(e){show((e&&e.message)||'script error')});"
      + "window.addEventListener('unhandledrejection',function(e){show(String((e&&e.reason&&e.reason.message)||(e&&e.reason)||'async error'))});"
      + "document.addEventListener('DOMContentLoaded',function(){try{"
      + "var t=(document.body&&document.body.innerText||'').trim();"
      + "var el=document.body&&document.body.querySelector('canvas,input,button,img,select,textarea,svg,video,a');"
      + "if(!t&&!el){var h=document.createElement('h1');h.textContent=" + jsStr(title || "Micro-App") + ";"
      + "h.style.cssText='color:#e8eaed;font-family:Arial,sans-serif;text-align:center;margin-top:40px';"
      + "var p=document.createElement('p');p.textContent='This app loaded without visible content. Tap \\ud83d\\udd27 Fix it in Nexus to rebuild it.';"
      + "p.style.cssText='color:#9aa0a6;font-family:Arial,sans-serif;text-align:center';"
      + "document.body.appendChild(h);document.body.appendChild(p)}}catch(e){}});})();<\/script>";
    if (/<head[\s>]/i.test(c)) return c.replace(/<head([^>]*)>/i, "<head$1>" + safety);
    return c.replace(/<html([^>]*)>/i, "<html$1><head>" + safety + "</head>");
  }

  function withCsp(code) {
    var meta = '<meta http-equiv="Content-Security-Policy" content="' + APP_CSP + '">';
    if (/<head[\s>]/i.test(code)) return code.replace(/<head([^>]*)>/i, "<head$1>" + meta);
    if (/<html[\s>]/i.test(code)) return code.replace(/<html([^>]*)>/i, "<html$1><head>" + meta + "</head>");
    return meta + code;
  }

  function appNameFrom(code, fallback) {
    var m = String(code || "").match(/<title[^>]*>([^<]{1,60})<\/title>/i);
    var name = m ? m[1].trim() : "";
    return name || FS.clip(fallback || "Micro-App", 48) || "Micro-App";
  }

  /* ---------- built-in template library (28 types, keyword-matched) ----------
     Every template is a complete working app, JS parse-checked in tests.
     Order = match priority (specific before generic). No localStorage /
     network anywhere: the sandbox blocks both. */
  function tpl(key, name, match, build) { return { key: key, name: name, match: match, build: build }; }

  var TEMPLATES = [
    tpl("car", "🏎️ Car Game", /\b(car|racing|race|driving|drive|racer|traffic|vehicle|highway)\b/, function (desc) {
      return appDoc(titleFromDesc(desc, "Car Game"), `
        <h1>🏎️ ${esc(titleFromDesc(desc, "Car Game"))}</h1>
        <div class="row"><span>Score <b id="score">0</b></span><span>Speed <b id="speed">0</b></span>
        <span>Best <b id="best">0</b></span></div>
        <canvas id="game" width="420" height="520"></canvas>
        <div class="row"><button id="left">◀</button><button id="toggle">▶ Start</button><button id="right">▶</button></div>
        <div class="muted">Steer with ◀ ▶ arrow keys, A/D, touch buttons, or drag on the road. Dodge the traffic — speed keeps rising!</div>`,
        `#left,#right{font-size:22px;padding:14px 34px}b{color:#78b2ff}`,
        `var cv=document.getElementById('game'),ctx=cv.getContext('2d');
        var W=420,H=520,player={x:210,vx:0,w:44,h:76},cars=[],road=0,speed=3,score=0,best=0,running=false,over=false,keys={},spawn=0;
        function reset(){player.x=210;player.vx=0;cars=[];speed=3;score=0;over=false;spawn=0}
        function drawCar(x,y,w,h,color,tilt){ctx.save();ctx.translate(x,y);ctx.rotate(tilt||0);
          ctx.fillStyle='#111';ctx.fillRect(-w/2-4,-h/2+8,8,16);ctx.fillRect(w/2-4,-h/2+8,8,16);
          ctx.fillRect(-w/2-4,h/2-24,8,16);ctx.fillRect(w/2-4,h/2-24,8,16);
          ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,12);ctx.fill();
          ctx.fillStyle='#bcd6ff';ctx.fillRect(-w/2+7,-h/2+16,w-14,18);ctx.fillRect(-w/2+7,h/2-30,w-14,12);
          ctx.fillStyle='#fde68a';ctx.fillRect(-w/2+5,-h/2+2,9,6);ctx.fillRect(w/2-14,-h/2+2,9,6);ctx.restore()}
        function draw(){ctx.fillStyle='#1f2937';ctx.fillRect(0,0,W,H);
          ctx.fillStyle='#374151';ctx.fillRect(40,0,W-80,H);
          ctx.fillStyle='#fbbf24';ctx.fillRect(44,0,5,H);ctx.fillRect(W-49,0,5,H);
          ctx.fillStyle='#e8eaed';[150,270].forEach(function(lx){for(var y=-60;y<H;y+=70)ctx.fillRect(lx-3,y+(road%70),6,38)});
          cars.forEach(function(c){drawCar(c.x,c.y,44,76,c.color,0)});
          drawCar(player.x,H-90,player.w,player.h,'#78b2ff',player.vx*0.012);
          if(!running){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';
            ctx.font='bold 30px Arial';ctx.textAlign='center';
            ctx.fillText(over?'💥 Crash!':'🏎️ Ready?',W/2,H/2-16);ctx.font='17px Arial';
            ctx.fillText(over?'Score '+Math.floor(score)+' — press Start to retry':'Press Start, then steer!',W/2,H/2+20)}
          document.getElementById('score').textContent=Math.floor(score);
          document.getElementById('speed').textContent=Math.round(speed*18)+' km/h';
          document.getElementById('best').textContent=Math.floor(best)}
        function step(){if(running){speed+=0.0022;score+=speed*0.12;road+=speed*2.2;
          var steer=(keys.left?-1:0)+(keys.right?1:0);
          player.vx+=steer*0.55;player.vx*=0.86;player.x+=player.vx; /* drift feel */
          player.x=Math.max(78,Math.min(W-78,player.x));
          spawn--;if(spawn<=0){var lanes=[105,210,315];var lane=lanes[Math.floor(Math.random()*3)];
            if(!cars.some(function(c){return Math.abs(c.x-lane)<50&&c.y<40}))
              cars.push({x:lane,y:-60,color:['#f87171','#34d399','#fbbf24','#c084fc'][Math.floor(Math.random()*4)],v:1+Math.random()*1.6});
            spawn=Math.max(26,64-speed*4)}
          cars.forEach(function(c){c.y+=speed+c.v});
          cars=cars.filter(function(c){return c.y<H+70});
          for(var i=0;i<cars.length;i++){var c=cars[i];
            if(Math.abs(c.x-player.x)<42&&Math.abs(c.y-(H-90))<72){running=false;over=true;
              best=Math.max(best,score);document.getElementById('toggle').textContent='↻ Restart';break}}}
          draw();requestAnimationFrame(step)}
        function toggle(){if(over)reset();running=!running;
          document.getElementById('toggle').textContent=running?'⏸ Pause':'▶ Start'}
        document.getElementById('toggle').onclick=toggle;
        function hold(id,key){var b=document.getElementById(id);
          b.addEventListener('pointerdown',function(e){e.preventDefault();keys[key]=true});
          ['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,function(){keys[key]=false})})}
        hold('left','left');hold('right','right');
        document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft'||e.key==='a')keys.left=true;
          if(e.key==='ArrowRight'||e.key==='d')keys.right=true;
          if(e.key===' '){e.preventDefault();toggle()}});
        document.addEventListener('keyup',function(e){if(e.key==='ArrowLeft'||e.key==='a')keys.left=false;
          if(e.key==='ArrowRight'||e.key==='d')keys.right=false});
        cv.addEventListener('pointermove',function(e){if(!running)return;var r=cv.getBoundingClientRect();
          player.x=Math.max(78,Math.min(W-78,(e.clientX-r.left)*W/r.width))});
        draw();requestAnimationFrame(step);`);
    }),
    tpl("snake", "🐍 Snake Game", /\bsnake\b/, function () {
      return appDoc("Snake Game", `
        <h1>🐍 Snake Game</h1><div class="row"><span>Score <b id="score">0</b></span>
        <button id="toggle">▶ Start</button></div>
        <canvas id="game" width="400" height="400"></canvas>
        <div class="row"><button data-d="up">▲</button></div>
        <div class="row"><button data-d="left">◀</button><button data-d="down">▼</button><button data-d="right">▶</button></div>
        <div class="muted">Arrow keys / WASD / buttons. Eat the apples, don't bite yourself!</div>`,
        `b{color:#34d399}[data-d]{font-size:20px;padding:12px 26px}`,
        `var cv=document.getElementById('game'),ctx=cv.getContext('2d'),N=20,S=20;
        var snake,dir,nextDir,food,score,running=false,over=false,timer=null;
        function reset(){snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};nextDir=dir;score=0;over=false;place()}
        function place(){do{food={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}}
          while(snake.some(function(s){return s.x===food.x&&s.y===food.y}))}
        function draw(){ctx.fillStyle='#101114';ctx.fillRect(0,0,400,400);
          ctx.font='17px Arial';ctx.fillText('🍎',food.x*S+1,food.y*S+16);
          snake.forEach(function(s,i){ctx.fillStyle=i===0?'#34d399':'#22c55e';
            ctx.beginPath();ctx.roundRect(s.x*S+1,s.y*S+1,S-2,S-2,5);ctx.fill()});
          if(!running){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(0,0,400,400);ctx.fillStyle='#fff';
            ctx.font='bold 28px Arial';ctx.textAlign='center';
            ctx.fillText(over?'💀 Game over':'🐍 Ready?',200,190);ctx.font='16px Arial';
            ctx.fillText(over?'Score '+score+' — press Start':'Press Start!',200,222)}
          document.getElementById('score').textContent=score}
        function step(){dir=nextDir;var head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
          if(head.x<0||head.y<0||head.x>=N||head.y>=N||snake.some(function(s){return s.x===head.x&&s.y===head.y})){
            running=false;over=true;clearInterval(timer);
            document.getElementById('toggle').textContent='↻ Restart';draw();return}
          snake.unshift(head);
          if(head.x===food.x&&head.y===food.y){score+=10;place()}else snake.pop();
          draw()}
        function setDir(x,y){if(dir.x===-x&&dir.y===-y)return;nextDir={x:x,y:y}}
        document.getElementById('toggle').onclick=function(){if(over)reset();running=!running;
          this.textContent=running?'⏸ Pause':'▶ Start';
          clearInterval(timer);if(running)timer=setInterval(step,130);draw()};
        var D={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
        document.querySelectorAll('[data-d]').forEach(function(b){b.onclick=function(){var d=D[b.dataset.d];setDir(d[0],d[1])}});
        document.addEventListener('keydown',function(e){var k=e.key.toLowerCase();
          if(k==='arrowup'||k==='w')setDir(0,-1);if(k==='arrowdown'||k==='s')setDir(0,1);
          if(k==='arrowleft'||k==='a')setDir(-1,0);if(k==='arrowright'||k==='d')setDir(1,0);
          if(k.indexOf('arrow')===0)e.preventDefault()});
        reset();draw();`);
    }),
    tpl("platformer", "🦘 Platformer", /\b(platformer|platform|jump(ing)? game|mario)\b/, function () {
      return appDoc("Platformer", `
        <h1>🦘 Platformer</h1><div class="row"><span>🪙 <b id="coins">0</b>/6</span>
        <button id="toggle">▶ Start</button></div>
        <canvas id="game" width="640" height="360"></canvas>
        <div class="row"><button id="left">◀</button><button id="jump">⬆ Jump</button><button id="right">▶</button></div>
        <div class="muted">◀ ▶ / A D to run, Space / W / ⬆ to jump. Grab every coin, reach the flag!</div>`,
        `b{color:#fbbf24}#left,#right{font-size:20px;padding:12px 30px}`,
        `var cv=document.getElementById('game'),ctx=cv.getContext('2d');
        var plats=[{x:0,y:320,w:640,h:40},{x:90,y:255,w:110,h:14},{x:270,y:205,w:110,h:14},
          {x:450,y:255,w:110,h:14},{x:170,y:140,w:100,h:14},{x:400,y:120,w:100,h:14},{x:540,y:180,w:90,h:14}];
        var coinSpots=[[130,225],[315,175],[495,225],[210,110],[440,90],[575,150]];
        var p,coins,got,running=false,won=false,keys={};
        function reset(){p={x:30,y:280,vx:0,vy:0,w:28,h:36,onGround:false};
          coins=coinSpots.map(function(c){return{x:c[0],y:c[1],taken:false}});got=0;won=false}
        function draw(){ctx.fillStyle='#16202e';ctx.fillRect(0,0,640,360);
          ctx.fillStyle='#fde68a';ctx.beginPath();ctx.arc(590,45,22,0,7);ctx.fill();
          plats.forEach(function(pl){ctx.fillStyle='#374151';ctx.fillRect(pl.x,pl.y,pl.w,pl.h);
            ctx.fillStyle='#34d399';ctx.fillRect(pl.x,pl.y,pl.w,5)});
          coins.forEach(function(c){if(c.taken)return;ctx.font='20px Arial';ctx.fillText('🪙',c.x-10,c.y+7)});
          ctx.font='26px Arial';ctx.fillText('🏁',596,318);
          ctx.font='30px Arial';ctx.fillText('🦘',p.x-4,p.y+30);
          if(!running||won){ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(0,0,640,360);ctx.fillStyle='#fff';
            ctx.font='bold 28px Arial';ctx.textAlign='center';
            ctx.fillText(won?'🎉 You win! Coins '+got+'/6':'🦘 Ready?',320,170);ctx.font='16px Arial';
            ctx.fillText(won?'Press Start to play again':'Press Start, collect coins, reach the flag',320,200)}
          document.getElementById('coins').textContent=got}
        function step(){if(running&&!won){p.vx=((keys.right?3.4:0)-(keys.left?3.4:0));
          p.vy+=0.55;p.x+=p.vx;p.y+=p.vy;p.onGround=false;
          plats.forEach(function(pl){if(p.x+p.w>pl.x&&p.x<pl.x+pl.w&&p.y+p.h>=pl.y&&p.y+p.h<=pl.y+22&&p.vy>=0){
            p.y=pl.y-p.h;p.vy=0;p.onGround=true}});
          p.x=Math.max(0,Math.min(612,p.x));if(p.y>360){p.x=30;p.y=280;p.vy=0}
          coins.forEach(function(c){if(!c.taken&&Math.abs(c.x-(p.x+14))<26&&Math.abs(c.y-(p.y+18))<30){c.taken=true;got++}});
          if(p.x>585&&p.y>270){won=true;running=false;document.getElementById('toggle').textContent='↻ Play again'}}
          draw();requestAnimationFrame(step)}
        function jump(){if(p.onGround&&running)p.vy=-11.5}
        document.getElementById('toggle').onclick=function(){if(won)reset();running=!running;
          this.textContent=running?'⏸ Pause':'▶ Start'};
        document.getElementById('jump').onclick=jump;
        function hold(id,key){var b=document.getElementById(id);
          b.addEventListener('pointerdown',function(e){e.preventDefault();keys[key]=true});
          ['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,function(){keys[key]=false})})}
        hold('left','left');hold('right','right');
        document.addEventListener('keydown',function(e){var k=e.key.toLowerCase();
          if(k==='arrowleft'||k==='a')keys.left=true;if(k==='arrowright'||k==='d')keys.right=true;
          if(k==='arrowup'||k==='w'||k===' '){e.preventDefault();jump()}});
        document.addEventListener('keyup',function(e){var k=e.key.toLowerCase();
          if(k==='arrowleft'||k==='a')keys.left=false;if(k==='arrowright'||k==='d')keys.right=false});
        reset();draw();requestAnimationFrame(step);`);
    }),
    tpl("shooter", "🚀 Space Shooter", /\b(shooter|shooting|space invaders|blaster|galaga|asteroids?)\b/, function () {
      return appDoc("Space Shooter", `
        <h1>🚀 Space Shooter</h1>
        <div class="row"><span>Score <b id="score">0</b></span><span>Lives <b id="lives">3</b></span>
        <button id="toggle">▶ Start</button></div>
        <canvas id="game" width="480" height="520"></canvas>
        <div class="row"><button id="left">◀</button><button id="fire">🔥 Fire</button><button id="right">▶</button></div>
        <div class="muted">Move with ◀ ▶ / mouse / touch. Space or 🔥 to shoot the invaders!</div>`,
        `b{color:#c084fc}#left,#right{font-size:20px;padding:12px 30px}`,
        `var cv=document.getElementById('game'),ctx=cv.getContext('2d'),W=480,H=520;
        var ship,bullets,enemies,stars,score,lives,running=false,over=false,keys={},spawn=0,cool=0;
        stars=[];for(var i=0;i<70;i++)stars.push({x:Math.random()*W,y:Math.random()*H});
        function reset(){ship={x:W/2};bullets=[];enemies=[];score=0;lives=3;over=false;spawn=0}
        function draw(){ctx.fillStyle='#0b1020';ctx.fillRect(0,0,W,H);ctx.fillStyle='#e8eaed';
          stars.forEach(function(s){ctx.fillRect(s.x,s.y,2,2)});
          ctx.font='34px Arial';ctx.textAlign='center';ctx.fillText('🚀',ship.x,H-24);
          bullets.forEach(function(b){ctx.fillStyle='#fde68a';ctx.fillRect(b.x-2,b.y-10,4,12)});
          enemies.forEach(function(e){ctx.font='30px Arial';ctx.fillText('👾',e.x,e.y)});
          if(!running){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';
            ctx.font='bold 30px Arial';ctx.fillText(over?'💥 Game over':'🚀 Ready?',W/2,H/2-14);
            ctx.font='16px Arial';ctx.fillText(over?'Score '+score+' — press Start':'Press Start and defend Earth!',W/2,H/2+20)}
          document.getElementById('score').textContent=score;
          document.getElementById('lives').textContent=Math.max(0,lives)}
        function fire(){if(running&&cool<=0){bullets.push({x:ship.x,y:H-58});cool=9}}
        function step(){if(running){cool--;
          if(keys.left)ship.x-=5;if(keys.right)ship.x+=5;
          ship.x=Math.max(24,Math.min(W-24,ship.x));
          stars.forEach(function(s){s.y+=1.6;if(s.y>H){s.y=0;s.x=Math.random()*W}});
          spawn--;if(spawn<=0){enemies.push({x:30+Math.random()*(W-60),y:-20,v:1.1+Math.random()*1.4+score/900});
            spawn=Math.max(24,58-score/60)}
          bullets.forEach(function(b){b.y-=9});bullets=bullets.filter(function(b){return b.y>-16});
          enemies.forEach(function(e){e.y+=e.v;e.x+=Math.sin(e.y/28)*1.1});
          bullets=bullets.filter(function(b){var hit=false;
            enemies=enemies.filter(function(e){if(!hit&&Math.abs(e.x-b.x)<24&&Math.abs(e.y-12-b.y)<24){hit=true;score+=10;return false}return true});
            return !hit});
          enemies=enemies.filter(function(e){if(e.y>H-44){lives--;return false}return true});
          if(lives<=0){running=false;over=true;document.getElementById('toggle').textContent='↻ Restart'}}
          draw();requestAnimationFrame(step)}
        document.getElementById('toggle').onclick=function(){if(over)reset();running=!running;
          this.textContent=running?'⏸ Pause':'▶ Start'};
        document.getElementById('fire').onclick=fire;
        function hold(id,key){var b=document.getElementById(id);
          b.addEventListener('pointerdown',function(e){e.preventDefault();keys[key]=true});
          ['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,function(){keys[key]=false})})}
        hold('left','left');hold('right','right');
        document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')keys.left=true;
          if(e.key==='ArrowRight')keys.right=true;if(e.key===' '){e.preventDefault();fire()}});
        document.addEventListener('keyup',function(e){if(e.key==='ArrowLeft')keys.left=false;
          if(e.key==='ArrowRight')keys.right=false});
        cv.addEventListener('pointermove',function(e){var r=cv.getBoundingClientRect();
          ship.x=Math.max(24,Math.min(W-24,(e.clientX-r.left)*W/r.width))});
        cv.addEventListener('pointerdown',fire);
        reset();draw();requestAnimationFrame(step);`);
    }),
    tpl("memory", "🧠 Memory Game", /\b(memory|matching|match pairs|concentration)\b/, function () {
      return appDoc("Memory Game", `
        <h1>🧠 Memory Game</h1>
        <div class="row"><span>Moves <b id="moves">0</b></span><span>Pairs <b id="pairs">0</b>/8</span>
        <button id="restart">↻ Shuffle</button></div>
        <div id="grid"></div><div class="muted" id="msg">Flip two cards. Find all 8 pairs!</div>`,
        `#grid{display:grid;grid-template-columns:repeat(4,74px);gap:10px}b{color:#78b2ff}
         .tile{height:84px;font-size:36px;background:#26272b;border:1px solid #3c4043;border-radius:14px;color:#e8eaed}
         .tile.open{background:#303134}.tile.done{background:#14532d;border-color:#34d399}`,
        `var EMOJI=['🚀','🍕','🐶','⚽','🎸','🌈','🍎','🚗'],open=[],moves=0,pairs=0,lock=false;
        function start(){var deck=EMOJI.concat(EMOJI).sort(function(){return Math.random()-0.5});
          open=[];moves=0;pairs=0;lock=false;draw();
          var g=document.getElementById('grid');g.innerHTML='';
          deck.forEach(function(e){var b=document.createElement('button');b.className='tile';b.textContent='❓';
            b.dataset.e=e;b.onclick=function(){flip(b)};g.appendChild(b)});
          document.getElementById('msg').textContent='Flip two cards. Find all 8 pairs!'}
        function draw(){document.getElementById('moves').textContent=moves;
          document.getElementById('pairs').textContent=pairs}
        function flip(b){if(lock||b.classList.contains('open')||b.classList.contains('done'))return;
          b.classList.add('open');b.textContent=b.dataset.e;open.push(b);
          if(open.length<2)return;moves++;draw();lock=true;
          var a=open[0],c=open[1];open=[];
          if(a.dataset.e===c.dataset.e){a.classList.add('done');c.classList.add('done');pairs++;lock=false;draw();
            document.getElementById('msg').textContent=pairs===8?'🎉 You win in '+moves+' moves!':'✅ Match! '+pairs+'/8 pairs'}
          else setTimeout(function(){a.classList.remove('open');c.classList.remove('open');
            a.textContent='❓';c.textContent='❓';lock=false},750)}
        document.getElementById('restart').onclick=start;start();`);
    }),
    tpl("clicker", "🍪 Clicker Game", /\b(clicker|idle game|cookie|tap game|incremental)\b/, function (desc) {
      return appDoc(titleFromDesc(desc, "Clicker Game"), `
        <h1>🍪 ${esc(titleFromDesc(desc, "Clicker Game"))}</h1>
        <div id="count">0</div><div class="muted" id="rate">1 per click · 0 per second</div>
        <button id="big">🍪</button>
        <div class="row"><button id="upClick" class="ghost">👆 Stronger clicks (50)</button>
        <button id="upAuto" class="ghost">🤖 Auto-clicker (100)</button></div>
        <div class="muted" id="msg">Tap the cookie. Spend cookies on upgrades!</div>`,
        `#count{font-size:56px;font-weight:700}#big{font-size:110px;background:transparent;padding:6px;line-height:1}
         #big:active{transform:scale(.92)}`,
        `var n=0,perClick=1,perSec=0,costClick=50,costAuto=100;
        function fmt(x){return Math.floor(x).toLocaleString()}
        function draw(){document.getElementById('count').textContent=fmt(n);
          document.getElementById('rate').textContent=perClick+' per click · '+perSec+' per second';
          document.getElementById('upClick').textContent='👆 Stronger clicks ('+fmt(costClick)+')';
          document.getElementById('upAuto').textContent='🤖 Auto-clicker ('+fmt(costAuto)+')'}
        document.getElementById('big').onclick=function(){n+=perClick;draw();
          if(n>=1000)document.getElementById('msg').textContent='🏆 1,000 cookies! Cookie empire rising…'};
        document.getElementById('upClick').onclick=function(){if(n<costClick)return;n-=costClick;perClick*=2;costClick*=3;draw()};
        document.getElementById('upAuto').onclick=function(){if(n<costAuto)return;n-=costAuto;perSec+=5;costAuto*=3;draw()};
        setInterval(function(){n+=perSec/4;draw()},250);draw();`);
    }),
    tpl("flashcards", "🃏 Flashcards", /\b(flashcards?|study cards?|vocabulary|revision)\b/, function (desc) {
      return appDoc(titleFromDesc(desc, "Flashcards"), `
        <h1>🃏 ${esc(titleFromDesc(desc, "Flashcards"))}</h1>
        <div class="muted" id="pos"></div>
        <button id="card"><span id="cardText"></span><span class="hint">tap to flip</span></button>
        <div class="row"><button id="prev" class="ghost">◀ Prev</button>
        <button id="know">✅ I know this</button><button id="next" class="ghost">Next ▶</button>
        <button id="shuffle" class="ghost">🔀 Shuffle</button></div>
        <div class="muted" id="score"></div>`,
        `#card{width:min(460px,92vw);min-height:220px;background:#202124;border:1px solid #3c4043;
          border-radius:20px;color:#e8eaed;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;padding:26px}
         #cardText{font-size:26px;font-weight:700;line-height:1.4}.hint{color:#9aa0a6;font-size:13px;font-weight:400}`,
        `var DECK=[['What is the capital of France?','Paris'],['H2O is better known as…','Water'],
          ['How many sides does a hexagon have?','6'],['Which planet is the Red Planet?','Mars'],
          ['What is 15% of 200?','30'],['Who painted the Mona Lisa?','Leonardo da Vinci'],
          ['What force keeps us on the ground?','Gravity'],['How many minutes in 2.5 hours?','150']];
        var i=0,flipped=false,known={};
        function draw(){document.getElementById('cardText').textContent=flipped?DECK[i][1]:DECK[i][0];
          document.getElementById('pos').textContent='Card '+(i+1)+' of '+DECK.length+(flipped?' · answer':' · question');
          var k=Object.keys(known).length;
          document.getElementById('score').textContent='✅ Known: '+k+' / '+DECK.length+(k===DECK.length?' — deck mastered! 🎉':'')}
        document.getElementById('card').onclick=function(){flipped=!flipped;draw()};
        document.getElementById('next').onclick=function(){i=(i+1)%DECK.length;flipped=false;draw()};
        document.getElementById('prev').onclick=function(){i=(i-1+DECK.length)%DECK.length;flipped=false;draw()};
        document.getElementById('know').onclick=function(){known[i]=1;i=(i+1)%DECK.length;flipped=false;draw()};
        document.getElementById('shuffle').onclick=function(){DECK.sort(function(){return Math.random()-0.5});
          i=0;flipped=false;known={};draw()};
        draw();`);
    }),
    tpl("quiz", "❓ Quiz", /\b(quiz|trivia)\b/, function (desc) {
      var topic = String(desc || "").replace(/.*\babout\b/i, "").trim();
      var heading = topic && topic.length < 40 ? "Quiz: " + topic : "Quiz";
      return appDoc(heading, `
        <h1>❓ ${esc(heading)}</h1>
        <div class="muted" id="pos"></div><div id="barWrap"><div id="bar"></div></div>
        <h2 id="q"></h2><div id="opts"></div>
        <div class="muted" id="msg"></div><button id="restart" class="ghost" style="display:none">↻ Play again</button>`,
        `#barWrap{width:min(440px,90vw);height:10px;background:#303134;border-radius:999px;overflow:hidden}
         #bar{height:100%;background:#78b2ff;transition:width .3s}#q{text-align:center;max-width:520px;line-height:1.4}
         #opts{display:flex;flex-direction:column;gap:10px;width:min(440px,92vw)}
         #opts button{background:#26272b;color:#e8eaed;border:1px solid #3c4043;text-align:left}
         #opts button.right{background:#14532d;border-color:#34d399}#opts button.wrong{background:#7f1d1d;border-color:#f87171}`,
        `var QS=[['Which planet is closest to the Sun?',['Venus','Mercury','Mars','Earth'],1],
          ['How many continents are there on Earth?',['5','6','7','8'],2],
          ['What is the largest ocean on Earth?',['Atlantic','Indian','Arctic','Pacific'],3],
          ['Which gas do plants absorb from the air?',['Oxygen','Carbon dioxide','Nitrogen','Helium'],1],
          ['How many legs does a spider have?',['6','8','10','12'],1],
          ['What is the fastest land animal?',['Lion','Horse','Cheetah','Gazelle'],2]];
        var i=0,score=0,locked=false;
        function draw(){var pos=document.getElementById('pos'),q=document.getElementById('q'),
            opts=document.getElementById('opts'),msg=document.getElementById('msg');
          document.getElementById('bar').style.width=(100*i/QS.length)+'%';
          if(i>=QS.length){pos.textContent='Finished!';q.textContent='🏆 Score: '+score+' / '+QS.length;
            opts.innerHTML='';msg.textContent=score===QS.length?'Perfect score — quiz master! 🎉':
              score>=4?'Great job!':'Good try — play again to beat it!';
            document.getElementById('restart').style.display='';return}
          document.getElementById('restart').style.display='none';
          pos.textContent='Question '+(i+1)+' of '+QS.length+' · Score '+score;
          q.textContent=QS[i][0];msg.textContent='';opts.innerHTML='';locked=false;
          QS[i][1].forEach(function(text,idx){var b=document.createElement('button');b.textContent=text;
            b.onclick=function(){if(locked)return;locked=true;var right=QS[i][2];
              opts.children[right].className='right';
              if(idx===right){score++;msg.textContent='✅ Correct!'}
              else{b.className='wrong';msg.textContent='❌ Not quite — the green one is right.'}
              setTimeout(function(){i++;draw()},1100)};
            opts.appendChild(b)})}
        document.getElementById('restart').onclick=function(){i=0;score=0;draw()};draw();`);
    }),
    tpl("photo", "📸 Photo Filter", /\b(photo|picture|image filter|filter|selfie|camera)\b/, function () {
      return appDoc("Photo Filter", `
        <h1>📸 Photo Filter</h1>
        <canvas id="cv" width="520" height="380"></canvas>
        <div class="row"><label class="pick">📁 Choose a photo<input id="file" type="file" accept="image/*" hidden></label>
        <button data-f="none" class="ghost">Normal</button><button data-f="grayscale(1)" class="ghost">B&W</button>
        <button data-f="sepia(0.85)" class="ghost">Sepia</button><button data-f="invert(1)" class="ghost">Invert</button>
        <button data-f="saturate(2.2) contrast(1.15)" class="ghost">Vivid</button>
        <button data-f="hue-rotate(120deg)" class="ghost">Alien</button></div>
        <label class="muted">Brightness <input id="bright" type="range" min="40" max="180" value="100"></label>
        <div class="muted">Your photo never leaves this app — it is processed on-device in the sandbox.</div>`,
        `.pick{background:#78b2ff;color:#10233f;border-radius:999px;padding:11px 20px;font-weight:700;cursor:pointer;font-size:15px}`,
        `var cv=document.getElementById('cv'),ctx=cv.getContext('2d'),img=null,filter='none';
        function placeholder(){var g=ctx.createLinearGradient(0,0,520,380);
          g.addColorStop(0,'#1e3a5f');g.addColorStop(0.6,'#5b21b6');g.addColorStop(1,'#b45309');
          ctx.fillStyle=g;ctx.fillRect(0,0,520,380);ctx.font='90px Arial';ctx.textAlign='center';
          ctx.fillText('🌄',260,185);ctx.fillStyle='#fff';ctx.font='bold 22px Arial';
          ctx.fillText('Choose a photo, then tap a filter!',260,255)}
        function draw(){var b=document.getElementById('bright').value;
          ctx.filter=(filter==='none'?'':filter+' ')+'brightness('+b+'%)';
          if(!img){placeholder();return}
          var s=Math.max(520/img.width,380/img.height),w=img.width*s,h=img.height*s;
          ctx.drawImage(img,(520-w)/2,(380-h)/2,w,h)}
        document.getElementById('file').onchange=function(e){var f=e.target.files[0];if(!f)return;
          var r=new FileReader();r.onload=function(){img=new Image();
            img.onload=draw;img.src=r.result};r.readAsDataURL(f)};
        document.querySelectorAll('[data-f]').forEach(function(btn){btn.onclick=function(){filter=btn.dataset.f;draw()}});
        document.getElementById('bright').oninput=draw;placeholder();`);
    }),
    tpl("music", "🎹 Piano / Music", /\b(piano|music|keyboard|instrument|synth|melody|song maker|drums?)\b/, function () {
      return appDoc("Piano", `
        <h1>🎹 Piano</h1>
        <div class="row"><button id="demo">▶ Play a tune</button>
        <select id="wave"><option value="sine">Soft</option><option value="triangle" selected>Warm</option>
        <option value="square">Retro</option><option value="sawtooth">Synth</option></select></div>
        <div id="keys"></div>
        <div class="muted">Tap the keys, or play with A S D F G H J K on your keyboard. 🎵</div>`,
        `#keys{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
         .key{width:62px;height:190px;background:#e8eaed;color:#17181a;border-radius:0 0 12px 12px;
           display:flex;align-items:flex-end;justify-content:center;padding-bottom:14px;font-size:14px}
         .key.hit{background:#78b2ff}`,
        `var NOTES=[['C',261.63,'a'],['D',293.66,'s'],['E',329.63,'d'],['F',349.23,'f'],
          ['G',392,'g'],['A',440,'h'],['B',493.88,'j'],['C5',523.25,'k']];
        var actx=null;
        function tone(freq){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();
          var o=actx.createOscillator(),g=actx.createGain();
          o.type=document.getElementById('wave').value;o.frequency.value=freq;
          g.gain.setValueAtTime(0.22,actx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+1.1);
          o.connect(g);g.connect(actx.destination);o.start();o.stop(actx.currentTime+1.15)}catch(e){}}
        var wrap=document.getElementById('keys'),btns=[];
        NOTES.forEach(function(n){var b=document.createElement('button');b.className='key';b.textContent=n[0];
          b.onclick=function(){tone(n[1]);b.classList.add('hit');setTimeout(function(){b.classList.remove('hit')},220)};
          wrap.appendChild(b);btns.push(b)});
        document.addEventListener('keydown',function(e){var i=NOTES.findIndex(function(n){return n[2]===e.key.toLowerCase()});
          if(i>=0)btns[i].click()});
        document.getElementById('demo').onclick=function(){[0,0,4,4,5,5,4,3,3,2,2,1,1,0].forEach(function(n,i){
          setTimeout(function(){btns[n].click()},i*360)})};`);
    }),
    tpl("drawing", "🎨 Drawing Pad", /\b(drawing|draw|paint|sketch|doodle|whiteboard|art)\b/, function () {
      return appDoc("Drawing Pad", `
        <h1>🎨 Drawing Pad</h1>
        <canvas id="cv" width="560" height="420"></canvas>
        <div class="row"><input id="color" type="color" value="#78b2ff">
        <label class="muted">Brush <input id="size" type="range" min="2" max="40" value="6"></label>
        <button id="erase" class="ghost">🧽 Eraser</button><button id="clear" class="ghost">🗑 Clear</button>
        <button id="rainbow" class="ghost">🌈 Rainbow</button></div>
        <div class="muted">Draw with mouse or finger.</div>`,
        `input[type=color]{width:56px;height:44px;padding:4px}`,
        `var cv=document.getElementById('cv'),ctx=cv.getContext('2d'),down=false,last=null,erasing=false,rainbow=false,hue=0;
        ctx.lineCap='round';ctx.lineJoin='round';
        function pos(e){var r=cv.getBoundingClientRect();
          return{x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}}
        cv.addEventListener('pointerdown',function(e){down=true;last=pos(e);cv.setPointerCapture(e.pointerId)});
        cv.addEventListener('pointermove',function(e){if(!down)return;var p=pos(e);
          ctx.strokeStyle=erasing?'#101114':rainbow?'hsl('+(hue=(hue+4)%360)+',90%,65%)':document.getElementById('color').value;
          ctx.lineWidth=+document.getElementById('size').value;
          ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p});
        ['pointerup','pointercancel'].forEach(function(ev){cv.addEventListener(ev,function(){down=false})});
        document.getElementById('erase').onclick=function(){erasing=!erasing;rainbow=false;
          this.textContent=erasing?'✏️ Pen':'🧽 Eraser'};
        document.getElementById('rainbow').onclick=function(){rainbow=!rainbow;erasing=false;
          this.textContent=rainbow?'🌈 Rainbow on':'🌈 Rainbow'};
        document.getElementById('clear').onclick=function(){ctx.fillStyle='#101114';ctx.fillRect(0,0,cv.width,cv.height)};`);
    }),
    tpl("weather", "🌦️ Weather Card", /\b(weather|forecast|temperature outside)\b/, function (desc) {
      return appDoc("Weather", `
        <h1>🌦️ Weather</h1>
        <div class="row"><input id="city" type="text" placeholder="City name…" value="New York">
        <button id="go">Look up</button></div>
        <div id="out" class="card"></div><div id="days" class="row"></div>
        <div class="muted">⚠️ Demo data generated in-app — the sandbox has no network, so this is not a real forecast. Ask Nexus AI® or search for live weather.</div>`,
        `#out{text-align:center;min-width:min(420px,92vw)}#out .big{font-size:64px;font-weight:700}
         .day{background:#202124;border:1px solid #3c4043;border-radius:14px;padding:12px 16px;text-align:center;line-height:1.6}`,
        `function hash(s){var h=7;for(var i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return Math.abs(h)}
        var CONDS=[['☀️','Sunny'],['⛅','Partly cloudy'],['☁️','Cloudy'],['🌧️','Rain showers'],['⛈️','Thunderstorms'],['🌤️','Mostly sunny']];
        function show(){var city=document.getElementById('city').value.trim()||'Your city',h=hash(city.toLowerCase());
          var temp=8+h%24,cond=CONDS[h%CONDS.length];
          document.getElementById('out').innerHTML='<div style="font-size:20px;font-weight:700">'+city.replace(/[<>&]/g,'')+'</div>'
            +'<div class="big">'+cond[0]+' '+temp+'°C</div><div>'+cond[1]+' · Feels like '+(temp-2)+'°C</div>'
            +'<div class="muted">💧 Humidity '+(35+h%55)+'% · 💨 Wind '+(4+h%26)+' km/h · (demo data)</div>';
          var names=['Today','Tomorrow','Day 3','Day 4','Day 5'],html='';
          names.forEach(function(n,i){var hh=hash(city+i),c=CONDS[hh%CONDS.length],t=8+hh%24;
            html+='<div class="day"><b>'+n+'</b><br>'+c[0]+'<br>'+t+'° / '+(t-6)+'°</div>'});
          document.getElementById('days').innerHTML=html}
        document.getElementById('go').onclick=show;
        document.getElementById('city').addEventListener('keydown',function(e){if(e.key==='Enter')show()});show();`);
    }),
    tpl("dashboard", "📊 Dashboard", /\b(dashboard|analytics|stats|metrics|kpi|admin panel)\b/, function (desc) {
      return appDoc(titleFromDesc(desc, "Dashboard"), `
        <h1>📊 ${esc(titleFromDesc(desc, "Dashboard"))}</h1>
        <div class="row"><button data-r="7">7 days</button><button data-r="30" class="ghost">30 days</button>
        <button data-r="90" class="ghost">90 days</button></div>
        <div id="cards" class="row"></div>
        <canvas id="cv" width="560" height="280"></canvas>
        <div class="muted">Demo data generated in-app (sandbox has no network / database).</div>`,
        `.stat{background:#202124;border:1px solid #3c4043;border-radius:16px;padding:16px 20px;text-align:center;min-width:128px}
         .stat b{font-size:28px;display:block}.up{color:#34d399}.down{color:#f87171}`,
        `var cv=document.getElementById('cv'),ctx=cv.getContext('2d');
        function series(n,seed){var out=[],v=seed;for(var i=0;i<n;i++){v=Math.max(8,v+Math.sin(i/3.1)*9+((i*37)%13)-6);out.push(Math.round(v))}return out}
        function render(days){var data=series(days,42),total=data.reduce(function(a,b){return a+b},0);
          var peak=Math.max.apply(null,data),avg=Math.round(total/days);
          var growth=Math.round((data[data.length-1]-data[0])/data[0]*100);
          document.getElementById('cards').innerHTML=
            '<div class="stat"><span class="muted">Total</span><b>'+total.toLocaleString()+'</b></div>'
            +'<div class="stat"><span class="muted">Daily average</span><b>'+avg+'</b></div>'
            +'<div class="stat"><span class="muted">Peak day</span><b>'+peak+'</b></div>'
            +'<div class="stat"><span class="muted">Trend</span><b class="'+(growth>=0?'up':'down')+'">'
            +(growth>=0?'▲ +':'▼ ')+growth+'%</b></div>';
          ctx.clearRect(0,0,560,280);var max=peak*1.15,bw=520/data.length;
          data.forEach(function(v,i){var h=v/max*230;ctx.fillStyle='#78b2ff';
            ctx.beginPath();ctx.roundRect(20+i*bw+1,255-h,Math.max(2,bw-3),h,3);ctx.fill()});
          ctx.strokeStyle='#3c4043';ctx.beginPath();ctx.moveTo(16,255);ctx.lineTo(545,255);ctx.stroke();
          ctx.fillStyle='#9aa0a6';ctx.font='13px Arial';ctx.textAlign='center';
          ctx.fillText('Last '+days+' days',280,274)}
        document.querySelectorAll('[data-r]').forEach(function(b){b.onclick=function(){
          document.querySelectorAll('[data-r]').forEach(function(x){x.className='ghost'});
          b.className='';render(+b.dataset.r)}});
        render(7);`);
    }),
    tpl("chart", "📈 Chart Maker", /\b(chart|graph|data viz|visualize|visualise|plot)\b/, function () {
      return appDoc("Chart Maker", `
        <h1>📈 Chart Maker</h1>
        <div class="row"><input id="vals" type="text" value="12, 19, 8, 24, 16, 30" style="width:min(380px,80vw)">
        <button id="drawBtn">Draw</button></div>
        <div class="row"><button data-t="bar">Bars</button><button data-t="line" class="ghost">Line</button>
        <button data-t="pie" class="ghost">Pie</button><button id="random" class="ghost">🎲 Random data</button></div>
        <canvas id="cv" width="560" height="340"></canvas>
        <div class="muted">Type numbers separated by commas, pick a chart type.</div>`,
        ``,
        `var cv=document.getElementById('cv'),ctx=cv.getContext('2d'),type='bar';
        var COLORS=['#78b2ff','#34d399','#fbbf24','#f87171','#c084fc','#38bdf8','#fb923c','#a3e635'];
        function values(){return document.getElementById('vals').value.split(/[,\\s]+/)
          .map(Number).filter(function(n){return isFinite(n)}).slice(0,12)}
        function draw(){var d=values();ctx.clearRect(0,0,560,340);
          if(!d.length){ctx.fillStyle='#9aa0a6';ctx.font='17px Arial';ctx.textAlign='center';
            ctx.fillText('Enter some numbers above',280,170);return}
          var max=Math.max.apply(null,d.concat([1]));
          if(type==='pie'){var total=d.reduce(function(a,b){return a+Math.abs(b)},0)||1,a0=-Math.PI/2;
            d.forEach(function(v,i){var a=Math.abs(v)/total*Math.PI*2;ctx.fillStyle=COLORS[i%8];
              ctx.beginPath();ctx.moveTo(280,165);ctx.arc(280,165,130,a0,a0+a);ctx.closePath();ctx.fill();
              var mid=a0+a/2;ctx.fillStyle='#fff';ctx.font='bold 15px Arial';ctx.textAlign='center';
              ctx.fillText(v,280+Math.cos(mid)*88,170+Math.sin(mid)*88);a0+=a});return}
          ctx.strokeStyle='#3c4043';ctx.beginPath();ctx.moveTo(36,300);ctx.lineTo(540,300);ctx.stroke();
          var step=490/d.length;
          if(type==='bar')d.forEach(function(v,i){var h=v/max*250;ctx.fillStyle=COLORS[i%8];
            ctx.beginPath();ctx.roundRect(44+i*step,300-h,step*0.68,h,5);ctx.fill();
            ctx.fillStyle='#e8eaed';ctx.font='14px Arial';ctx.textAlign='center';
            ctx.fillText(v,44+i*step+step*0.34,290-h)});
          else{ctx.strokeStyle='#78b2ff';ctx.lineWidth=3;ctx.beginPath();
            d.forEach(function(v,i){var x=54+i*step,y=300-v/max*250;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});
            ctx.stroke();d.forEach(function(v,i){var x=54+i*step,y=300-v/max*250;
              ctx.fillStyle='#78b2ff';ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fill();
              ctx.fillStyle='#e8eaed';ctx.font='14px Arial';ctx.textAlign='center';ctx.fillText(v,x,y-12)})}}
        document.getElementById('drawBtn').onclick=draw;
        document.getElementById('vals').oninput=draw;
        document.querySelectorAll('[data-t]').forEach(function(b){b.onclick=function(){type=b.dataset.t;
          document.querySelectorAll('[data-t]').forEach(function(x){x.className='ghost'});b.className='';draw()}});
        document.getElementById('random').onclick=function(){
          document.getElementById('vals').value=Array.from({length:7},function(){return 4+Math.floor(Math.random()*30)}).join(', ');draw()};
        draw();`);
    }),
    tpl("landing", "🌐 Landing Page", /\b(landing|website|web ?page|homepage|portfolio|business site|product page)\b/, function (desc) {
      var name = titleFromDesc(desc, "My Product");
      return appDoc(name, `
        <nav><b>✨ ${esc(name)}</b><span><a href="#features">Features</a><a href="#pricing">Pricing</a></span></nav>
        <header><h1>${esc(name)}</h1>
        <p class="sub">The simple, beautiful way to get things done — built for people who value their time.</p>
        <div class="row"><button id="cta">Get started free</button><button class="ghost" id="demo">Watch demo ▶</button></div>
        <div class="muted" id="ctaMsg"></div></header>
        <section id="features"><div class="feat">⚡<b>Fast</b><span>Set up in minutes, no manual needed.</span></div>
        <div class="feat">🔒<b>Private</b><span>Your data stays yours, always.</span></div>
        <div class="feat">📱<b>Everywhere</b><span>Phone, tablet and desktop, in sync.</span></div></section>
        <section id="pricing"><div class="feat"><b>Free</b><span class="price">$0</span><span>For getting started</span></div>
        <div class="feat hot"><b>Pro ⭐</b><span class="price">$9/mo</span><span>Everything, unlimited</span></div>
        <div class="feat"><b>Team</b><span class="price">$29/mo</span><span>For groups &amp; companies</span></div></section>
        <form id="join"><input id="email" type="email" placeholder="you@example.com" required>
        <button type="submit">Join the waitlist</button></form>
        <div class="muted" id="joinMsg">Demo landing page — the form stays inside this app (no backend).</div>`,
        `body{align-items:stretch;padding:0;gap:0}nav{display:flex;justify-content:space-between;align-items:center;
          padding:16px 24px;border-bottom:1px solid #3c4043}nav a{color:#78b2ff;text-decoration:none;margin-left:18px}
         header{text-align:center;padding:56px 20px 40px;display:flex;flex-direction:column;gap:16px;align-items:center}
         header h1{font-size:42px}.sub{color:#9aa0a6;font-size:18px;max-width:560px;line-height:1.6;margin:0}
         section{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;padding:24px}
         .feat{background:#202124;border:1px solid #3c4043;border-radius:16px;padding:22px;width:210px;
           display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center;color:#9aa0a6;line-height:1.5}
         .feat b{color:#e8eaed;font-size:18px}.feat.hot{border-color:#78b2ff}.price{font-size:30px;color:#78b2ff;font-weight:700}
         form{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;padding:10px 20px 6px}
         #joinMsg{padding-bottom:34px}`,
        `document.getElementById('cta').onclick=function(){
          document.getElementById('ctaMsg').textContent='🎉 Welcome aboard! (Demo — no real signup happens.)';
          document.getElementById('email').focus()};
        document.getElementById('demo').onclick=function(){
          document.getElementById('ctaMsg').textContent='▶ Imagine a slick 60-second demo video here.'};
        document.getElementById('join').onsubmit=function(e){e.preventDefault();
          var v=document.getElementById('email').value.trim();
          document.getElementById('joinMsg').textContent='✅ Thanks! '+v+' is on the (demo) waitlist.'};`);
    }),
    tpl("simulation", "🌍 Gravity Simulation", /\b(simulation|simulate|gravity|physics|bouncing|particles?|orbit|solar system)\b/, function () {
      return appDoc("Gravity Simulation", `
        <h1>🌍 Gravity Simulation</h1>
        <canvas id="cv" width="560" height="400"></canvas>
        <div class="row"><label class="muted">Gravity <input id="grav" type="range" min="0" max="100" value="45"></label>
        <label class="muted">Bounciness <input id="bounce" type="range" min="10" max="98" value="82"></label>
        <button id="add" class="ghost">➕ Add ball</button><button id="clear" class="ghost">🗑 Clear</button></div>
        <div class="muted">Click / tap the canvas to drop a ball. Drag gravity to zero for space mode! 🚀</div>`,
        ``,
        `var cv=document.getElementById('cv'),ctx=cv.getContext('2d'),balls=[];
        var COLORS=['#78b2ff','#34d399','#fbbf24','#f87171','#c084fc','#38bdf8'];
        function add(x,y){balls.push({x:x||60+Math.random()*440,y:y||40,
          vx:(Math.random()-0.5)*5,vy:0,r:10+Math.random()*16,
          c:COLORS[balls.length%COLORS.length]})}
        for(var i=0;i<8;i++)add();
        function step(){var g=+document.getElementById('grav').value/90,
            b=+document.getElementById('bounce').value/100;
          ctx.fillStyle='#101114';ctx.fillRect(0,0,560,400);
          ctx.fillStyle='#1f2937';ctx.fillRect(0,384,560,16);
          balls.forEach(function(ball){ball.vy+=g;ball.x+=ball.vx;ball.y+=ball.vy;
            if(ball.y+ball.r>384){ball.y=384-ball.r;ball.vy*=-b;ball.vx*=0.985;
              if(Math.abs(ball.vy)<0.6)ball.vy=0}
            if(ball.y-ball.r<0){ball.y=ball.r;ball.vy*=-b}
            if(ball.x-ball.r<0||ball.x+ball.r>560){ball.vx*=-b;
              ball.x=Math.max(ball.r,Math.min(560-ball.r,ball.x))}
            ctx.fillStyle=ball.c;ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,7);ctx.fill();
            ctx.fillStyle='rgba(255,255,255,.55)';ctx.beginPath();
            ctx.arc(ball.x-ball.r*0.35,ball.y-ball.r*0.35,ball.r*0.28,0,7);ctx.fill()});
          requestAnimationFrame(step)}
        cv.addEventListener('pointerdown',function(e){var r=cv.getBoundingClientRect();
          add((e.clientX-r.left)*560/r.width,(e.clientY-r.top)*400/r.height)});
        document.getElementById('add').onclick=function(){add()};
        document.getElementById('clear').onclick=function(){balls=[]};
        requestAnimationFrame(step);`);
    }),
    tpl("chatbot", "🤖 Chatbot", /\b(chatbot|chat bot|assistant bot|talk to|virtual assistant)\b/, function (desc) {
      var name = titleFromDesc(desc, "Nexus Buddy");
      return appDoc(name, `
        <h1>🤖 ${esc(name)}</h1>
        <div id="log"></div>
        <div class="row"><button class="ghost quick">Tell me a joke</button>
        <button class="ghost quick">What can you do?</button><button class="ghost quick">Motivate me</button></div>
        <div class="row"><input id="inp" type="text" placeholder="Say something…" style="width:min(380px,72vw)">
        <button id="send">Send</button></div>
        <div class="muted">Rule-based demo bot that lives entirely in this app — for real AI answers, ask Nexus AI®.</div>`,
        `#log{width:min(520px,94vw);height:340px;overflow-y:auto;background:#202124;border:1px solid #3c4043;
          border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px}
         .msg{max-width:82%;padding:10px 14px;border-radius:16px;line-height:1.5}
         .bot{background:#303134;align-self:flex-start}.me{background:#78b2ff;color:#10233f;align-self:flex-end}`,
        `var log=document.getElementById('log');
        function add(text,who){var d=document.createElement('div');d.className='msg '+who;
          d.textContent=text;log.appendChild(d);log.scrollTop=log.scrollHeight}
        var JOKES=['Why did the robot go on holiday? It needed to recharge its batteries! 🔋',
          'I told my computer I needed a break. Now it will not stop sending me Kit Kat ads. 🍫',
          'Why do programmers prefer dark mode? Because light attracts bugs! 🐛'];
        function reply(t){t=t.toLowerCase();
          if(/\\b(hi|hello|hey)\\b/.test(t))return 'Hello! 👋 Great to see you. Ask me for a joke, motivation, or what I can do.';
          if(t.indexOf('joke')>=0)return JOKES[Math.floor(Math.random()*JOKES.length)];
          if(t.indexOf('motivat')>=0)return '💪 Small steps every day beat big plans someday. Start with one tiny thing right now.';
          if(t.indexOf('what can you do')>=0||t.indexOf('help')>=0)
            return 'I can chat, tell jokes, motivate you, flip a coin (say "coin"), roll a dice (say "dice"), and tell the time (say "time").';
          if(t.indexOf('coin')>=0)return '🪙 It landed on '+(Math.random()<0.5?'HEADS':'TAILS')+'!';
          if(t.indexOf('dice')>=0||t.indexOf('roll')>=0)return '🎲 You rolled a '+(1+Math.floor(Math.random()*6))+'!';
          if(t.indexOf('time')>=0)return '🕐 It is '+new Date().toLocaleTimeString()+'.';
          if(t.indexOf('thank')>=0)return 'Anytime! 😊';
          if(t.indexOf('bye')>=0)return 'Goodbye for now — come back soon! 👋';
          if(t.indexOf('your name')>=0)return 'I am your friendly in-app chatbot, built by the Nexus App Builder.';
          return 'Interesting! I am a simple rule-based bot, so try: joke, motivate me, coin, dice, time, or "what can you do?"'}
        function send(){var inp=document.getElementById('inp'),v=inp.value.trim();if(!v)return;
          add(v,'me');inp.value='';setTimeout(function(){add(reply(v),'bot')},350)}
        document.getElementById('send').onclick=send;
        document.getElementById('inp').addEventListener('keydown',function(e){if(e.key==='Enter')send()});
        document.querySelectorAll('.quick').forEach(function(b){b.onclick=function(){
          document.getElementById('inp').value=b.textContent;send()}});
        add('Hi! 👋 I am your chatbot. Tap a suggestion below or type something.','bot');`);
    }),
    tpl("calendar", "🗓️ Calendar", /\b(calendar|schedule|planner|month view)\b/, function () {
      return appDoc("Calendar", `
        <h1>🗓️ Calendar</h1>
        <div class="row"><button id="prev" class="ghost">◀</button><h2 id="label"></h2>
        <button id="next" class="ghost">▶</button><button id="todayBtn" class="ghost">Today</button></div>
        <div id="grid"></div>
        <div class="row"><input id="note" type="text" placeholder="Note for selected day…" style="width:min(320px,70vw)">
        <button id="saveNote">Save note</button></div>
        <div class="muted" id="sel">Tap a day, add a note. Notes live for this session only.</div>`,
        `#grid{display:grid;grid-template-columns:repeat(7,52px);gap:6px}
         .dow{text-align:center;color:#9aa0a6;font-size:12px;font-weight:700}
         .day{height:52px;background:#202124;border:1px solid #3c4043;border-radius:12px;color:#e8eaed;
           font-size:15px;position:relative;padding:0}
         .day.today{border-color:#78b2ff;color:#78b2ff;font-weight:700}
         .day.sel{background:#78b2ff;color:#10233f;font-weight:700}
         .day .dot{position:absolute;bottom:5px;left:50%;transform:translateX(-50%);width:6px;height:6px;
           border-radius:50%;background:#fbbf24}.blank{height:52px}`,
        `var view=new Date();view.setDate(1);var selected=null,notes={};
        var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
        function key(y,m,d){return y+'-'+m+'-'+d}
        function draw(){var y=view.getFullYear(),m=view.getMonth(),today=new Date();
          document.getElementById('label').textContent=MONTHS[m]+' '+y;
          var first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate(),g=document.getElementById('grid');
          g.innerHTML=['Su','Mo','Tu','We','Th','Fr','Sa'].map(function(d){return '<div class="dow">'+d+'</div>'}).join('');
          for(var i=0;i<first;i++)g.innerHTML+='<div class="blank"></div>';
          for(var d=1;d<=days;d++){(function(day){var b=document.createElement('button');b.className='day';
            b.textContent=day;
            if(day===today.getDate()&&m===today.getMonth()&&y===today.getFullYear())b.classList.add('today');
            if(selected===key(y,m,day))b.classList.add('sel');
            if(notes[key(y,m,day)])b.innerHTML=day+'<span class="dot"></span>';
            b.onclick=function(){selected=key(y,m,day);
              document.getElementById('note').value=notes[selected]||'';
              document.getElementById('sel').textContent='Selected: '+MONTHS[m]+' '+day+', '+y
                +(notes[selected]?' — 📌 '+notes[selected]:'');
              draw()};
            g.appendChild(b)})(d)}}
        document.getElementById('prev').onclick=function(){view.setMonth(view.getMonth()-1);draw()};
        document.getElementById('next').onclick=function(){view.setMonth(view.getMonth()+1);draw()};
        document.getElementById('todayBtn').onclick=function(){view=new Date();view.setDate(1);draw()};
        document.getElementById('saveNote').onclick=function(){if(!selected){
            document.getElementById('sel').textContent='Tap a day first, then save your note.';return}
          var v=document.getElementById('note').value.trim();
          if(v)notes[selected]=v;else delete notes[selected];draw();
          document.getElementById('sel').textContent=v?'📌 Saved for '+selected+': '+v:'Note cleared.'};
        draw();`);
    }),
    tpl("form", "📝 Form", /\b(form|survey|sign ?up|registration|questionnaire|feedback|rsvp|booking form)\b/, function (desc) {
      var name = titleFromDesc(desc, "Sign-up Form");
      return appDoc(name, `
        <h1>📝 ${esc(name)}</h1>
        <form id="f">
          <label>Your name<input id="name" type="text" placeholder="Alex Rivera" required></label>
          <label>Email<input id="email" type="email" placeholder="you@example.com" required></label>
          <label>Topic<select id="topic"><option>General</option><option>Support</option>
          <option>Feedback</option><option>Partnership</option></select></label>
          <label>Message<textarea id="msg" rows="4" placeholder="Tell us more…" required></textarea></label>
          <label class="check"><input id="agree" type="checkbox"> Email me updates</label>
          <button type="submit">Submit</button>
        </form>
        <div id="out"></div>
        <div class="muted">Demo form — submissions stay inside this app (no backend/database).</div>`,
        `form{display:flex;flex-direction:column;gap:14px;width:min(440px,92vw)}
         label{display:flex;flex-direction:column;gap:7px;font-size:14px;color:#9aa0a6}
         label.check{flex-direction:row;align-items:center;gap:10px}
         #out{width:min(440px,92vw)}#out .card{line-height:1.7}`,
        `document.getElementById('f').onsubmit=function(e){e.preventDefault();
          function v(id){return document.getElementById(id).value.trim().replace(/[<>&]/g,'')}
          var name=v('name'),email=v('email'),topic=v('topic'),msg=v('msg');
          var agree=document.getElementById('agree').checked;
          document.getElementById('out').innerHTML='<div class="card">✅ <b>Thanks, '+name+'!</b><br>'
            +'📧 '+email+'<br>🏷️ Topic: '+topic+'<br>💬 '+msg+'<br>'
            +(agree?'🔔 Updates: on':'🔕 Updates: off')
            +'<br><span class="muted">Saved in-app only — nothing was sent anywhere.</span></div>';
          this.reset()};`);
    }),
    tpl("habit", "✅ Habit Tracker", /\b(habits?|streaks?|routine tracker)\b/, function () {
      return appDoc("Habit Tracker", `
        <h1>✅ Habit Tracker</h1>
        <div class="row"><input id="newHabit" type="text" placeholder="New habit… e.g. Read 10 pages" style="width:min(320px,70vw)">
        <button id="add">Add</button></div>
        <div id="list"></div><div class="muted" id="summary"></div>
        <div class="muted">Tap the day dots to check off. Lives for this session only.</div>`,
        `#list{display:flex;flex-direction:column;gap:10px;width:min(520px,94vw)}
         .habit{background:#202124;border:1px solid #3c4043;border-radius:16px;padding:14px 16px}
         .habit b{display:block;margin-bottom:10px}.days{display:flex;gap:7px;flex-wrap:wrap}
         .dot{width:40px;height:40px;border-radius:50%;background:#303134;color:#9aa0a6;
           border:1px solid #3c4043;padding:0;font-size:12px}
         .dot.on{background:#34d399;color:#06281a;border-color:#34d399}`,
        `var DAYS=['M','T','W','T','F','S','S'];
        var habits=[{name:'💧 Drink water',days:[1,1,1,0,0,0,0]},{name:'🏃 Exercise',days:[1,0,1,0,0,0,0]},
          {name:'📚 Read 10 pages',days:[0,1,1,1,0,0,0]}];
        function draw(){var list=document.getElementById('list');list.innerHTML='';
          var done=0,total=habits.length*7;
          habits.forEach(function(h,hi){var div=document.createElement('div');div.className='habit';
            var title=document.createElement('b');title.textContent=h.name;div.appendChild(title);
            var row=document.createElement('div');row.className='days';
            h.days.forEach(function(on,di){if(on)done++;var b=document.createElement('button');
              b.className='dot'+(on?' on':'');b.textContent=on?'✓':DAYS[di];
              b.onclick=function(){h.days[di]=h.days[di]?0:1;draw()};row.appendChild(b)});
            var del=document.createElement('button');del.className='ghost';del.textContent='✕';
            del.onclick=function(){habits.splice(hi,1);draw()};row.appendChild(del);
            div.appendChild(row);list.appendChild(div)});
          document.getElementById('summary').textContent=total?
            '📊 Week progress: '+done+' / '+total+' check-ins ('+Math.round(100*done/total)+'%)':
            'Add your first habit above!'}
        function add(){var inp=document.getElementById('newHabit'),v=inp.value.trim();if(!v)return;
          habits.push({name:v,days:[0,0,0,0,0,0,0]});inp.value='';draw()}
        document.getElementById('add').onclick=add;
        document.getElementById('newHabit').addEventListener('keydown',function(e){if(e.key==='Enter')add()});
        draw();`);
    }),
    tpl("todo", "📋 To-Do List", /\b(todo|to-do|task list|tasks|checklist|shopping list)\b/, function (desc) {
      return appDoc(titleFromDesc(desc, "To-Do List"), `
        <h1>📋 ${esc(titleFromDesc(desc, "To-Do List"))}</h1>
        <div class="row"><input id="inp" type="text" placeholder="Add a task…" style="width:min(340px,70vw)">
        <button id="add">Add</button></div>
        <div class="row"><button data-f="all">All</button><button data-f="open" class="ghost">Open</button>
        <button data-f="done" class="ghost">Done</button><button id="clear" class="ghost">Clear done</button></div>
        <div id="list"></div><div class="muted" id="count"></div>`,
        `#list{display:flex;flex-direction:column;gap:8px;width:min(480px,94vw)}
         .task{display:flex;gap:12px;align-items:center;background:#202124;border:1px solid #3c4043;
           border-radius:14px;padding:12px 14px}.task span{flex:1;line-height:1.4}
         .task.done span{text-decoration:line-through;color:#9aa0a6}
         .task button{padding:6px 12px}.check{width:34px;height:34px;border-radius:50%;padding:0}`,
        `var tasks=[{t:'Try the Nexus App Builder',done:true},{t:'Build a car game',done:false},
          {t:'Share it with a friend',done:false}],filter='all';
        function draw(){var list=document.getElementById('list');list.innerHTML='';
          tasks.forEach(function(task,i){if(filter==='open'&&task.done)return;
            if(filter==='done'&&!task.done)return;
            var row=document.createElement('div');row.className='task'+(task.done?' done':'');
            var check=document.createElement('button');check.className='check'+(task.done?'':' ghost');
            check.textContent=task.done?'✓':'';
            check.onclick=function(){task.done=!task.done;draw()};
            var span=document.createElement('span');span.textContent=task.t;
            var del=document.createElement('button');del.className='ghost';del.textContent='✕';
            del.onclick=function(){tasks.splice(i,1);draw()};
            row.appendChild(check);row.appendChild(span);row.appendChild(del);list.appendChild(row)});
          var open=tasks.filter(function(t){return !t.done}).length;
          document.getElementById('count').textContent=tasks.length?
            open+' open · '+(tasks.length-open)+' done':'All clear — add a task above! 🎉'}
        function add(){var inp=document.getElementById('inp'),v=inp.value.trim();if(!v)return;
          tasks.unshift({t:v,done:false});inp.value='';draw()}
        document.getElementById('add').onclick=add;
        document.getElementById('inp').addEventListener('keydown',function(e){if(e.key==='Enter')add()});
        document.querySelectorAll('[data-f]').forEach(function(b){b.onclick=function(){filter=b.dataset.f;
          document.querySelectorAll('[data-f]').forEach(function(x){x.className='ghost'});
          b.className='';draw()}});
        document.getElementById('clear').onclick=function(){
          tasks=tasks.filter(function(t){return !t.done});draw()};
        draw();`);
    }),
    tpl("notes", "🗒️ Notes", /\b(notes?|notebook|journal|diary|memo)\b/, function () {
      return appDoc("Notes", `
        <h1>🗒️ Notes</h1>
        <textarea id="pad" rows="7" placeholder="Write something brilliant…" style="width:min(520px,94vw)"></textarea>
        <div class="row"><span class="muted" id="words">0 words</span>
        <button id="save">📌 Pin note</button><button id="clear" class="ghost">Clear</button></div>
        <div id="pinned"></div>
        <div class="muted">Notes live for this session only — copy anything important.</div>`,
        `#pinned{display:flex;flex-direction:column;gap:10px;width:min(520px,94vw)}
         .note{background:#202124;border:1px solid #3c4043;border-left:4px solid #fbbf24;
           border-radius:12px;padding:13px 15px;line-height:1.6;white-space:pre-wrap}
         .note button{float:right;padding:4px 10px}`,
        `var pad=document.getElementById('pad');
        function count(){var w=pad.value.trim()?pad.value.trim().split(/\\s+/).length:0;
          document.getElementById('words').textContent=w+' word'+(w===1?'':'s')+' · '+pad.value.length+' characters'}
        pad.oninput=count;count();
        document.getElementById('save').onclick=function(){var v=pad.value.trim();if(!v)return;
          var d=document.createElement('div');d.className='note';
          var del=document.createElement('button');del.className='ghost';del.textContent='✕';
          del.onclick=function(){d.remove()};
          d.appendChild(del);d.appendChild(document.createTextNode(v));
          document.getElementById('pinned').prepend(d);pad.value='';count()};
        document.getElementById('clear').onclick=function(){pad.value='';count();pad.focus()};`);
    }),
    tpl("converter", "🔁 Unit Converter", /\b(convert|converter|conversion|units?|celsius|fahrenheit|kilometers?|miles|pounds|kilograms?)\b/, function () {
      return appDoc("Unit Converter", `
        <h1>🔁 Unit Converter</h1>
        <div class="row"><button data-c="length">📏 Length</button>
        <button data-c="weight" class="ghost">⚖️ Weight</button>
        <button data-c="temp" class="ghost">🌡️ Temperature</button></div>
        <div class="row"><input id="val" type="number" value="100" style="width:150px">
        <select id="from"></select><span>→</span><select id="to"></select></div>
        <div id="out"></div><button id="swap" class="ghost">⇄ Swap</button>`,
        `#out{font-size:30px;font-weight:700;color:#78b2ff;text-align:center}`,
        `var CATS={length:{units:{Meters:1,Kilometers:1000,Centimeters:0.01,Miles:1609.34,Feet:0.3048,Inches:0.0254}},
          weight:{units:{Kilograms:1,Grams:0.001,Pounds:0.453592,Ounces:0.0283495,Tonnes:1000}},
          temp:{units:{Celsius:'C',Fahrenheit:'F',Kelvin:'K'}}};
        var cat='length';
        function fill(){var names=Object.keys(CATS[cat].units);
          ['from','to'].forEach(function(id,i){var s=document.getElementById(id);s.innerHTML='';
            names.forEach(function(n){var o=document.createElement('option');o.textContent=n;s.appendChild(o)});
            s.selectedIndex=i===0?0:Math.min(1,names.length-1)});calc()}
        function calc(){var v=parseFloat(document.getElementById('val').value)||0;
          var f=document.getElementById('from').value,t=document.getElementById('to').value,result;
          if(cat==='temp'){var c=f==='Celsius'?v:f==='Fahrenheit'?(v-32)*5/9:v-273.15;
            result=t==='Celsius'?c:t==='Fahrenheit'?c*9/5+32:c+273.15}
          else result=v*CATS[cat].units[f]/CATS[cat].units[t];
          document.getElementById('out').textContent=v+' '+f+' = '
            +(Math.round(result*10000)/10000).toLocaleString()+' '+t}
        document.querySelectorAll('[data-c]').forEach(function(b){b.onclick=function(){cat=b.dataset.c;
          document.querySelectorAll('[data-c]').forEach(function(x){x.className='ghost'});
          b.className='';fill()}});
        document.getElementById('val').oninput=calc;
        document.getElementById('from').onchange=calc;document.getElementById('to').onchange=calc;
        document.getElementById('swap').onclick=function(){var f=document.getElementById('from'),
          t=document.getElementById('to'),tmp=f.value;f.value=t.value;t.value=tmp;calc()};
        fill();`);
    }),
    tpl("tip", "🧾 Tip Calculator", /\b(tip|bill split|split the bill|restaurant bill)\b/, function () {
      return appDoc("Tip Calculator", `
        <h1>🧾 Tip Calculator</h1>
        <label>Bill amount $<input id="bill" type="number" min="0" step="0.01" value="50"></label>
        <div class="row" id="tips"></div>
        <label>Split between <input id="people" type="number" min="1" step="1" value="2" style="width:80px"> people</label>
        <div id="out"></div>`,
        `label{font-size:14px;color:#9aa0a6;display:flex;flex-direction:column;gap:8px;align-items:center}
         #tips button{background:#26272b;color:#e8eaed;border:1px solid #3c4043}
         #tips button.on{background:#78b2ff;color:#10233f;border-color:#78b2ff}
         #out{font-size:18px;line-height:1.7;text-align:center}#out b{color:#78b2ff;font-size:26px}`,
        `var pct=18,tips=document.getElementById('tips');
        [10,15,18,20,25].forEach(function(p){var b=document.createElement('button');b.textContent=p+'%';
          if(p===pct)b.className='on';
          b.onclick=function(){pct=p;tips.querySelectorAll('button').forEach(function(x){x.className=''});
            b.className='on';calc()};
          tips.appendChild(b)});
        function money(n){return '$'+n.toFixed(2)}
        function calc(){var bill=Math.max(0,parseFloat(document.getElementById('bill').value)||0);
          var people=Math.max(1,parseInt(document.getElementById('people').value,10)||1);
          var tip=bill*pct/100,total=bill+tip;
          document.getElementById('out').innerHTML='Tip ('+pct+'%): '+money(tip)+'<br>Total: '+money(total)
            +'<br><b>'+money(total/people)+'</b> per person'}
        document.getElementById('bill').oninput=calc;
        document.getElementById('people').oninput=calc;calc();`);
    }),
    tpl("calculator", "🧮 Calculator", /\b(calculator|calc|maths?|arithmetic)\b/, function () {
      return appDoc("Calculator", `
        <h1>🧮 Calculator</h1>
        <div id="display">0</div><div class="muted" id="expr"></div>
        <div id="pad"></div>`,
        `#display{width:min(340px,92vw);background:#202124;border:1px solid #3c4043;border-radius:16px;
          padding:18px;font-size:40px;font-weight:700;text-align:right;overflow:hidden}
         #pad{display:grid;grid-template-columns:repeat(4,78px);gap:9px}
         #pad button{height:62px;font-size:21px;background:#26272b;color:#e8eaed;border:1px solid #3c4043}
         #pad button.op{background:#303134;color:#78b2ff}#pad button.eq{background:#78b2ff;color:#10233f}`,
        `var expr='',display=document.getElementById('display'),exprEl=document.getElementById('expr');
        var KEYS=['C','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','='];
        function show(v){display.textContent=v===''?'0':v;exprEl.textContent=expr}
        KEYS.forEach(function(k){var b=document.createElement('button');b.textContent=k;
          if('÷×−+%'.indexOf(k)>=0)b.className='op';if(k==='=')b.className='eq';
          if(k==='0')b.style.gridColumn='span 2';
          b.onclick=function(){press(k)};
          document.getElementById('pad').appendChild(b)});
        function press(k){if(k==='C'){expr='';show('0');return}
          if(k==='⌫'){expr=expr.slice(0,-1);show(expr);return}
          if(k==='='){var js=expr.replace(/÷/g,'/').replace(/×/g,'*').replace(/−/g,'-');
            if(!/^[0-9+\\-*/.()% ]+$/.test(js)||!js){show('Error');return}
            try{var r=Function('return ('+js+')')();
              expr=String(Math.round(r*1e10)/1e10);show(expr)}
            catch(e){show('Error');expr=''}return}
          expr+=k;show(expr)}
        document.addEventListener('keydown',function(e){
          if(/^[0-9.+\\-*/%]$/.test(e.key))press(e.key==='-'?'−':e.key==='*'?'×':e.key==='/'?'÷':e.key);
          if(e.key==='Enter'||e.key==='=')press('=');
          if(e.key==='Backspace')press('⌫');if(e.key==='Escape')press('C')});
        show('0');`);
    }),
    tpl("pomodoro", "🍅 Pomodoro Timer", /\b(pomodoro|timer|countdown|stopwatch|focus session)\b/, function () {
      return appDoc("Pomodoro Timer", `
        <h1>🍅 Pomodoro Timer</h1>
        <div id="mode" class="muted">Focus · 25 minutes</div>
        <div id="clock">25:00</div><div id="barWrap"><div id="bar"></div></div>
        <div class="row"><button id="toggle">Start</button>
        <button id="reset" class="ghost">Reset</button><button id="skip" class="ghost">Skip</button></div>
        <div class="muted" id="sessions">Sessions completed: 0</div>`,
        `#clock{font-size:76px;font-weight:700;font-variant-numeric:tabular-nums}
         #barWrap{width:min(420px,90vw);height:12px;background:#303134;border-radius:999px;overflow:hidden}
         #bar{height:100%;width:100%;background:#78b2ff;transition:width .5s linear}`,
        `var FOCUS=25*60,BREAK=5*60,left=FOCUS,total=FOCUS,running=false,focus=true,done=0,timer=null;
        var clock=document.getElementById('clock'),bar=document.getElementById('bar'),
          mode=document.getElementById('mode'),toggle=document.getElementById('toggle'),
          sessions=document.getElementById('sessions');
        function fmt(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
        function draw(){clock.textContent=fmt(left);bar.style.width=(100*left/total)+'%';
          bar.style.background=focus?'#78b2ff':'#34d399';
          mode.textContent=focus?'Focus · 25 minutes':'Break · 5 minutes';
          toggle.textContent=running?'Pause':'Start';
          sessions.textContent='Sessions completed: '+done}
        function beep(){try{var ctx=new (window.AudioContext||window.webkitAudioContext)();
          var o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);
          o.frequency.value=880;g.gain.value=0.15;o.start();o.stop(ctx.currentTime+0.6)}catch(e){}}
        function switchMode(){focus=!focus;total=left=focus?FOCUS:BREAK;draw()}
        function tick(){left--;if(left<0){beep();if(focus)done++;switchMode();return}draw()}
        toggle.onclick=function(){running=!running;
          if(running)timer=setInterval(tick,1000);else clearInterval(timer);draw()};
        document.getElementById('reset').onclick=function(){running=false;clearInterval(timer);
          focus=true;total=left=FOCUS;draw()};
        document.getElementById('skip').onclick=function(){if(focus)done++;switchMode()};
        draw();`);
    }),
    tpl("dice", "🎲 Dice Roller", /\b(dice|die|roll)\b/, function () {
      return appDoc("Dice Roller", `
        <h1>🎲 Dice Roller</h1>
        <label>Number of dice <select id="count"><option>1</option><option selected>2</option>
        <option>3</option><option>4</option><option>5</option><option>6</option></select></label>
        <div id="dice"></div><button id="roll">Roll!</button>
        <div id="total"></div><div class="muted" id="history"></div>`,
        `label{font-size:14px;color:#9aa0a6;display:flex;gap:10px;align-items:center}
         #dice{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;min-height:96px}
         .die{width:92px;height:92px;background:#e8eaed;border-radius:18px;display:grid;
           grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:14px;
           box-shadow:0 6px 18px rgba(0,0,0,.45)}
         .pip{width:16px;height:16px;border-radius:50%;background:#17181a;place-self:center}
         .pip.off{background:transparent}#total{font-size:20px;font-weight:700}`,
        `var PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]},history=[];
        function dieHtml(v){var s='<div class="die">';
          for(var i=0;i<9;i++)s+='<div class="pip'+(PIPS[v].indexOf(i)>=0?'':' off')+'"></div>';
          return s+'</div>'}
        function roll(){var n=parseInt(document.getElementById('count').value,10),vals=[],sum=0;
          for(var i=0;i<n;i++){var v=1+Math.floor(Math.random()*6);vals.push(v);sum+=v}
          document.getElementById('dice').innerHTML=vals.map(dieHtml).join('');
          document.getElementById('total').textContent='Total: '+sum+'  ('+vals.join(' + ')+')';
          history.unshift(sum);history=history.slice(0,10);
          document.getElementById('history').textContent='Recent totals: '+history.join(', ')}
        document.getElementById('roll').onclick=roll;
        document.getElementById('count').onchange=roll;roll();`);
    }),
    tpl("generic", "✨ Interactive App", null, function (desc) {
      var name = titleFromDesc(desc, "My App");
      return appDoc(name, `
        <h1>✨ ${esc(name)}</h1>
        <p class="muted" style="max-width:520px">A working interactive starter for “${esc(FS.clip(desc || name, 120))}”.
        Add items, track progress, jot notes — then use ✏️ Edit with AI in Nexus to shape it further.</p>
        <div class="row"><span>Score <b id="score">0</b></span>
        <button id="tap">⭐ Tap for points</button></div>
        <div class="row"><input id="inp" type="text" placeholder="Add an item…" style="width:min(320px,70vw)">
        <button id="add">Add</button></div>
        <div id="list"></div>
        <textarea id="notes" rows="3" placeholder="Notes…" style="width:min(480px,94vw)"></textarea>
        <div class="row"><span class="muted">Accent:</span>
        <button class="ghost accent" data-c="#78b2ff">Blue</button>
        <button class="ghost accent" data-c="#34d399">Green</button>
        <button class="ghost accent" data-c="#c084fc">Purple</button>
        <button class="ghost accent" data-c="#fbbf24">Gold</button></div>`,
        `#list{display:flex;flex-direction:column;gap:8px;width:min(480px,94vw)}b{color:#78b2ff}
         .item{display:flex;gap:12px;align-items:center;background:#202124;border:1px solid #3c4043;
           border-radius:14px;padding:12px 14px}.item span{flex:1}
         .item.done span{text-decoration:line-through;color:#9aa0a6}`,
        `var score=0,items=['Start','Build','Test','Share'].map(function(t){return{t:t,done:false}});
        function draw(){var list=document.getElementById('list');list.innerHTML='';
          items.forEach(function(item,i){var row=document.createElement('div');
            row.className='item'+(item.done?' done':'');
            var check=document.createElement('button');check.className=item.done?'':'ghost';
            check.textContent=item.done?'✓':'○';
            check.onclick=function(){item.done=!item.done;if(item.done)score+=10;draw()};
            var span=document.createElement('span');span.textContent=item.t;
            var del=document.createElement('button');del.className='ghost';del.textContent='✕';
            del.onclick=function(){items.splice(i,1);draw()};
            row.appendChild(check);row.appendChild(span);row.appendChild(del);list.appendChild(row)});
          document.getElementById('score').textContent=score}
        document.getElementById('tap').onclick=function(){score++;draw()};
        function add(){var inp=document.getElementById('inp'),v=inp.value.trim();if(!v)return;
          items.push({t:v,done:false});inp.value='';draw()}
        document.getElementById('add').onclick=add;
        document.getElementById('inp').addEventListener('keydown',function(e){if(e.key==='Enter')add()});
        document.querySelectorAll('.accent').forEach(function(b){b.onclick=function(){
          document.querySelectorAll('button').forEach(function(x){
            if(!x.classList.contains('ghost'))x.style.background=b.dataset.c})}});
        draw();`);
    })
  ];

  function templateFor(desc) {
    var d = String(desc || "").toLowerCase();
    for (var i = 0; i < TEMPLATES.length; i++) {
      if (TEMPLATES[i].match && TEMPLATES[i].match.test(d)) return TEMPLATES[i];
    }
    return TEMPLATES[TEMPLATES.length - 1]; // generic shell — always something working
  }
  function buildTemplate(desc) {
    var t = templateFor(desc);
    return { key: t.key, name: appNameFrom(t.build(desc), t.name), code: t.build(desc), templateName: t.name };
  }

  /* ---------- saved apps (device-local) ---------- */
  function loadSavedApps() {
    var v = FS.store.get("nexus2-microapps", []);
    // Keep entries even if code is empty/corrupt — reopen rebuilds them.
    return Array.isArray(v) ? v.filter(function (a) { return a && (a.code || a.name || a.desc); }) : [];
  }
  function persistApps(apps) { // returns false on quota failure (FS.store swallows it)
    try { localStorage.setItem("nexus2-microapps", JSON.stringify(apps)); return true; }
    catch (e) { return false; }
  }
  /* Resolve a saved entry to a guaranteed non-blank, valid doc. */
  function resolveSavedCode(app) {
    var stored = sanitizeApp(app && app.code || "");
    if (stored && validateApp(stored).ok) {
      return { code: injectSafety(stored, app.name), rebuilt: false };
    }
    var t = buildTemplate((app && (app.desc || app.name)) || "app");
    return { code: injectSafety(sanitizeApp(t.code), app && app.name), rebuilt: true, templateName: t.templateName };
  }

  // Exposed for tests / debugging (pure helpers + template library).
  FS._microApps = {
    extractAppCode: extractAppCode, validateApp: validateApp, sanitizeApp: sanitizeApp,
    injectSafety: injectSafety, repairCode: repairCode, ensureDoc: ensureDoc,
    templateFor: templateFor, buildTemplate: buildTemplate, resolveSavedCode: resolveSavedCode,
    TEMPLATES: TEMPLATES
  };

  var APP_SYSTEM_PROMPT =
    "You are the Nexus App Builder. Build ANY browser mini-app the user describes: games (car, snake, "
    + "platformer, shooter, puzzle, quiz, racing), tools (calculator, converter, timer, todo, notes, drawing, "
    + "music, photo filter), dashboards, landing pages, simulations, rule-based chatbots, data-viz charts, "
    + "forms, calendars, flashcards, and anything else that can run in one web page. "
    + "Return ONLY one complete HTML document — no markdown fences, no explanation before or after, no JSON wrapper. "
    + "Rules: all CSS in one inline <style>, all JS in one inline <script> at the end of <body>; "
    + "dark theme (background #17181a, text #e8eaed, accent #78b2ff); visible heading and content immediately on load; "
    + "mobile + desktop friendly, touch controls for games, keyboard controls where sensible; "
    + "NO external resources of any kind (no CDN, fonts, images, links, imports); "
    + "NO fetch/XMLHttpRequest/WebSocket/form submission to a server; "
    + "NO localStorage/sessionStorage/cookies (blocked in the sandbox — keep state in memory); "
    + "no access to window.parent or window.top; canvas + emoji are your graphics; "
    + "close every tag, finish the whole document, keep it under 30 KB; "
    + "make it genuinely working and complete, with a short <title>. "
    + "If the request needs a real backend, database, payments or a native phone app, build the best "
    + "in-browser demo version instead and label demo data honestly inside the app.";

  FS.mount("fs-microapps", function (section) {
    var mount = $(section, ".fs-mount") || section;
    var examples = [
      ["🏎️ Car game", "A car game: steer with arrow keys and touch buttons, dodge traffic, score and rising speed"],
      ["🐍 Snake game", "A playable snake game on a canvas with arrow keys, on-screen buttons and score"],
      ["🦘 Platformer", "A platformer game: run and jump between platforms, collect coins, reach the flag"],
      ["🚀 Space shooter", "A space shooter game: move your ship, blast waves of invaders, score and lives"],
      ["🧠 Memory game", "A memory matching game with emoji cards, moves counter and win message"],
      ["❓ Quiz", "A fun general-knowledge quiz with score and progress bar"],
      ["🃏 Flashcards", "Flashcards for studying: tap to flip, next/prev, shuffle, track what I know"],
      ["🧮 Calculator", "A calculator with a big display and button pad"],
      ["🎨 Drawing pad", "A drawing pad with color picker, brush size, rainbow mode and clear button"],
      ["🎹 Piano", "A playable piano with keyboard keys and a demo tune"],
      ["📸 Photo filter", "A photo filter app: choose a photo and apply B&W, sepia, vivid filters"],
      ["📊 Dashboard", "A sales dashboard with stat cards and a bar chart"],
      ["📈 Chart maker", "A chart maker: enter numbers, see bar, line and pie charts"],
      ["🌐 Landing page", "A landing page for my new app with hero, features, pricing and waitlist form"],
      ["🌍 Gravity sim", "A gravity simulation with bouncing balls and gravity/bounciness sliders"],
      ["🤖 Chatbot", "A friendly chatbot that tells jokes, flips coins and motivates me"],
      ["✅ Habit tracker", "A daily habit tracker: add habits, check off days of the week"],
      ["🗓️ Calendar", "A month calendar with notes on days"]
    ];
    mount.innerHTML =
      '<textarea class="fs-textarea fm-desc" rows="3" maxlength="600" '
      + 'placeholder="Describe ANY app… “a car game”, “a sales dashboard”, “a landing page for my bakery”, “a gravity simulation”"></textarea>'
      + '<div class="fm-remix-label">🎛️ Remix gallery — one click builds it:</div>'
      + '<div class="fm-chips">' + examples.map(function (e, i) {
          return '<button type="button" class="fs-chip" data-ex="' + i + '" title="Build: ' + esc(e[1]) + '">' + esc(e[0]) + "</button>";
        }).join("") + "</div>"
      + '<div class="fs-row fm-gen-row"><button type="button" class="fs-btn fm-generate">⚡ Build my app</button>'
      + '<span class="fm-status fm-gen-status">Runs in a safe sandbox — no network, no access to your Nexus data.</span></div>'
      + '<div class="fm-limits">Browser mini-apps only — no native phone apps, no real backend/database, no payments. '
      + 'Anything needing those becomes an honest in-browser demo.</div>'
      + '<ol class="fm-progress fm-hidden"><li>Asking Nexus AI®</li><li>Checking the code</li>'
      + '<li>Repairing if needed</li><li>Rendering your app</li></ol>'
      + '<div class="fs-row" style="margin-top:12px"><span class="fm-status">Built-in starters (instant, work offline):</span>'
      + '<select class="fm-starter-select" aria-label="Built-in starter apps">'
      + TEMPLATES.map(function (t) { return '<option value="' + esc(t.key) + '">' + esc(t.name) + "</option>"; }).join("")
      + '</select><button type="button" class="fs-btn ghost small fm-starter-open">Open starter</button></div>'
      + '<div class="fm-frame-wrap fm-hidden"><div class="fm-frame-bar"><span class="fm-frame-name"></span>'
      + '<span class="fm-source-badge"></span><span class="fm-spacer"></span>'
      + '<button type="button" class="fs-btn ghost small fm-tab-preview fm-tab-on">▶ Preview</button>'
      + '<button type="button" class="fs-btn ghost small fm-tab-code">&lt;/&gt; Code</button>'
      + '<button type="button" class="fs-btn ghost small fm-rerun" title="Run again">↻ Run again</button>'
      + '<button type="button" class="fs-btn ghost small fm-fix" title="Ask Nexus AI® to repair this app">🔧 Fix it</button>'
      + '<button type="button" class="fs-btn ghost small fm-edit-toggle" title="Describe a change">✏️ Edit with AI</button>'
      + '<button type="button" class="fs-btn ghost small fm-fullscreen" title="Fullscreen">⛶ Fullscreen</button>'
      + '<button type="button" class="fs-btn ghost small fm-share" title="Copy a share link">🔗 Share</button>'
      + '<button type="button" class="fs-btn ghost small fm-save">💾 Save</button>'
      + '<button type="button" class="fs-btn ghost small fm-copy">Copy code</button>'
      + '<button type="button" class="fs-btn ghost small fm-download">Download .html</button>'
      + '<button type="button" class="fs-btn ghost small fm-close">Close</button></div>'
      + '<div class="fm-edit-row fm-hidden"><input class="fs-input fm-edit-input" type="text" maxlength="400" '
      + 'placeholder="Describe the change… e.g. “make the car red and add nitro”">'
      + '<button type="button" class="fs-btn small fm-edit-apply">Apply edit</button></div>'
      + '<iframe class="fm-frame" sandbox="allow-scripts" title="Nexus micro-app sandbox"></iframe>'
      + '<pre class="fm-code fm-hidden"><code></code></pre></div>'
      + '<div class="fm-saved"><h3>💾 Your saved apps</h3><div class="fm-saved-list"></div></div>';

    var descEl = $(mount, ".fm-desc"), genBtn = $(mount, ".fm-generate"), statusEl = $(mount, ".fm-gen-status");
    var progressEl = $(mount, ".fm-progress");
    var wrapEl = $(mount, ".fm-frame-wrap"), frameEl = $(mount, ".fm-frame"), nameEl = $(mount, ".fm-frame-name");
    var badgeEl = $(mount, ".fm-source-badge"), codeEl = $(mount, ".fm-code");
    var editRow = $(mount, ".fm-edit-row"), editInput = $(mount, ".fm-edit-input");
    var listEl = $(mount, ".fm-saved-list");
    var current = null; // {name, code, desc, source}
    var busy = false;

    function setStep(n) { // 0..3 active, -1 hide, 4 all done
      if (n < 0) { progressEl.classList.add("fm-hidden"); return; }
      progressEl.classList.remove("fm-hidden");
      Array.prototype.forEach.call(progressEl.children, function (li, i) {
        li.className = i < n ? "fm-step-done" : (i === n ? "fm-step-active" : "");
      });
    }
    function setBusy(on) {
      busy = on;
      genBtn.disabled = on;
      mount.querySelectorAll(".fm-fix,.fm-edit-apply").forEach(function (b) { b.disabled = on; });
    }

    /* ----- save / reopen (never blank: corrupt saves rebuild) ----- */
    function saveApp(name, code, desc, source) {
      var apps = loadSavedApps().filter(function (a) { return a.code !== code; });
      apps.unshift({ name: name, code: code, desc: desc || "", source: source || "", at: Date.now() });
      apps = apps.slice(0, 20);
      while (apps.length > 1 && !persistApps(apps)) apps.pop(); // shed oldest on quota
      if (!persistApps(apps)) {
        statusEl.innerHTML = '<span class="fs-error">App built, but this device\'s storage is full — copy or download the code to keep it.</span>';
      }
      renderSaved();
    }
    function renderSaved() {
      var apps = loadSavedApps();
      if (!apps.length) {
        listEl.innerHTML = '<div class="fm-status">No saved apps yet — build one above and it will live here on this device.</div>';
        return;
      }
      listEl.innerHTML = apps.map(function (a, i) {
        var when = a.at ? new Date(a.at).toLocaleDateString([], { month: "short", day: "numeric" }) : "";
        return '<div class="fm-saved-row"><span class="fm-saved-name">' + esc(a.name || "Micro-App") + "</span>"
          + (a.source ? '<span class="fm-source-badge">' + esc(a.source) + "</span>" : "")
          + '<span class="fm-saved-date">' + esc(when) + '</span><span class="fm-spacer"></span>'
          + '<button type="button" class="fs-btn small fm-open" data-i="' + i + '">Open</button>'
          + '<button type="button" class="fs-btn ghost small fm-saved-copy" data-i="' + i + '">Copy</button>'
          + '<button type="button" class="fs-btn ghost small fm-saved-download" data-i="' + i + '">Download</button>'
          + '<button type="button" class="fs-btn ghost small fm-delete" data-i="' + i + '">Delete</button></div>';
      }).join("");
      listEl.querySelectorAll(".fm-open").forEach(function (b) {
        b.addEventListener("click", function () { openSaved(+b.dataset.i); });
      });
      listEl.querySelectorAll(".fm-saved-copy").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = loadSavedApps()[+b.dataset.i]; if (a) copyCode(resolveSavedCode(a).code, b);
        });
      });
      listEl.querySelectorAll(".fm-saved-download").forEach(function (b) {
        b.addEventListener("click", function () {
          var a = loadSavedApps()[+b.dataset.i]; if (a) downloadApp(a.name, resolveSavedCode(a).code);
        });
      });
      listEl.querySelectorAll(".fm-delete").forEach(function (b) {
        b.addEventListener("click", function () {
          var apps2 = loadSavedApps(); apps2.splice(+b.dataset.i, 1); persistApps(apps2); renderSaved();
        });
      });
    }
    function openSaved(i) {
      var apps = loadSavedApps(), a = apps[i];
      if (!a) return;
      var resolved = resolveSavedCode(a);
      if (resolved.rebuilt || resolved.code !== a.code) {
        apps[i] = { name: a.name || appNameFrom(resolved.code, a.desc), code: resolved.code,
          desc: a.desc || a.name || "", source: resolved.rebuilt ? "Template (rebuilt)" : (a.source || ""),
          at: a.at || Date.now() };
        persistApps(apps); renderSaved();
      }
      showApp(a.name || appNameFrom(resolved.code, a.desc), resolved.code, {
        desc: a.desc || a.name || "", source: resolved.rebuilt ? "Template (rebuilt)" : (a.source || "Saved"),
        note: resolved.rebuilt
          ? "That saved copy was blank/broken, so I rebuilt it from a built-in " + resolved.templateName
            + " template matched to “" + (a.name || a.desc || "your app") + "” — it works now, and the rebuilt version is saved."
          : "Reopened from your saved apps."
      });
    }

    /* ----- render (srcdoc always a non-empty, safety-netted doc) ----- */
    function showApp(name, code, opts) {
      opts = opts || {};
      var clean = injectSafety(sanitizeApp(code), name);
      if (!clean || clean.length < 60 || !validateApp(clean).ok) {
        var t = buildTemplate(opts.desc || name);
        clean = injectSafety(sanitizeApp(t.code), name);
        opts.source = "Template";
        opts.note = (opts.note ? opts.note + " " : "")
          + "Swapped in a built-in " + t.templateName + " template so you never get a blank app.";
      }
      current = { name: name, code: clean, desc: opts.desc || "", source: opts.source || "" };
      nameEl.textContent = name;
      badgeEl.textContent = current.source || "";
      badgeEl.classList.toggle("fm-hidden", !current.source);
      frameEl.srcdoc = withCsp(clean); // property assignment: no attribute escaping issues
      codeEl.querySelector("code").textContent = clean;
      setTab("preview");
      wrapEl.classList.remove("fm-hidden");
      if (opts.note) statusEl.textContent = opts.note;
      if (opts.save) saveApp(name, clean, current.desc, current.source);
      FS.feed("microapp", name);
      wrapEl.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "nearest" });
    }
    function setTab(which) {
      var preview = which === "preview";
      frameEl.classList.toggle("fm-hidden", !preview);
      codeEl.classList.toggle("fm-hidden", preview);
      $(mount, ".fm-tab-preview").classList.toggle("fm-tab-on", preview);
      $(mount, ".fm-tab-code").classList.toggle("fm-tab-on", !preview);
    }
    $(mount, ".fm-tab-preview").addEventListener("click", function () { setTab("preview"); });
    $(mount, ".fm-tab-code").addEventListener("click", function () { setTab("code"); });
    $(mount, ".fm-rerun").addEventListener("click", function () {
      if (!current) return;
      frameEl.srcdoc = "";
      setTimeout(function () { if (current) frameEl.srcdoc = withCsp(current.code); }, 40);
      setTab("preview");
    });
    $(mount, ".fm-fullscreen").addEventListener("click", function () {
      var target = wrapEl.requestFullscreen ? wrapEl : frameEl;
      try {
        var p = target.requestFullscreen && target.requestFullscreen();
        if (p && p.catch) p.catch(function () { statusEl.textContent = "Fullscreen was blocked by the browser — the app still works right here."; });
      } catch (e) { statusEl.textContent = "Fullscreen is not available here — the app still works right here."; }
    });
    $(mount, ".fm-save").addEventListener("click", function () {
      if (!current) return;
      saveApp(current.name, current.code, current.desc, current.source);
      statusEl.textContent = "💾 Saved “" + current.name + "” on this device.";
    });
    $(mount, ".fm-share").addEventListener("click", function () {
      if (!current) return;
      var payload = JSON.stringify({ name: current.name, desc: current.desc, code: current.code });
      if (payload.length <= 6000) {
        var link = location.origin + location.pathname + location.search
          + "#app=" + encodeURIComponent(btoa(unescape(encodeURIComponent(payload))));
        copyText(link, this, "Link copied ✓");
        statusEl.textContent = "🔗 Share link copied — anyone opening it gets this app in their App Builder.";
      } else {
        copyCode(current.code, this);
        statusEl.textContent = "This app is too big for a share link, so I copied its code instead — paste it anywhere as an .html file.";
      }
    });
    $(mount, ".fm-copy").addEventListener("click", function () { if (current) copyCode(current.code, this); });
    $(mount, ".fm-download").addEventListener("click", function () { if (current) downloadApp(current.name, current.code); });
    $(mount, ".fm-close").addEventListener("click", function () {
      wrapEl.classList.add("fm-hidden"); frameEl.srcdoc = ""; current = null;
    });
    $(mount, ".fm-edit-toggle").addEventListener("click", function () {
      editRow.classList.toggle("fm-hidden");
      if (!editRow.classList.contains("fm-hidden")) editInput.focus();
    });

    function copyText(text, btn, okLabel) {
      function done(ok) {
        var old = btn.textContent;
        btn.textContent = ok ? (okLabel || "Copied ✓") : "Copy failed";
        setTimeout(function () { btn.textContent = old; }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
        ta.remove(); done(ok);
      }
    }
    function copyCode(code, btn) { copyText(code, btn, "Copied ✓"); }
    function downloadApp(name, code) {
      var slug = norm(name).replace(/ /g, "-") || "nexus-micro-app";
      var url = URL.createObjectURL(new Blob([code], { type: "text/html" }));
      var a = document.createElement("a");
      a.href = url; a.download = slug + ".html";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }

    /* ----- AI generate → validate → one repair retry ----- */
    function aiAttempt(userPrompt, title) {
      return FS.aiJson({ task: "smart", maxTokens: 5000, system: APP_SYSTEM_PROMPT, user: userPrompt })
        .then(function (d) {
          var truncated = !!(d && d.finishReason === "length");
          var extracted = extractAppCode(d && d.text, d && d.model, title);
          var code = extracted.code ? sanitizeApp(extracted.code) : null;
          var check = code ? validateApp(code) : { ok: false, errors: [extracted.issue || "no code"] };
          var issues = check.errors.slice();
          if (truncated) issues.unshift("reply was truncated (hit the token limit)");
          return {
            code: code, ok: !!code && check.ok && !truncated,
            usable: !!code && check.ok, // repaired truncation that still validates
            issues: issues, mock: /mock/i.test(String((d && d.model) || ""))
          };
        });
    }
    /* Resolves {name, code, source:"AI"} or null (caller falls back). */
    function generateWithAi(desc, opts) {
      opts = opts || {};
      var title = titleFromDesc(desc, "Micro-App");
      var firstPrompt;
      if (opts.editInstruction && opts.existingCode) {
        firstPrompt = "Here is an existing app the user wants changed.\n\nCHANGE REQUESTED: "
          + FS.clip(opts.editInstruction, 400)
          + "\n\nReturn the COMPLETE updated HTML document with the change applied, keeping everything else working."
          + "\n\nCURRENT APP CODE:\n" + FS.clip(opts.existingCode, 6500);
      } else if (opts.repairOnly && opts.existingCode) {
        firstPrompt = "This app is broken (blank or erroring). Fix it and return the COMPLETE corrected HTML document. "
          + "Original request: " + FS.clip(desc, 400) + "\n\nBROKEN CODE:\n" + FS.clip(opts.existingCode, 6500);
      } else {
        firstPrompt = "Build this app: " + FS.clip(desc, 600);
      }
      setStep(0);
      statusEl.innerHTML = '<span class="fm-dots' + (FS.reduced ? " fm-static" : "") + '">Nexus AI® is building your app</span>';
      return aiAttempt(firstPrompt, title).then(function (r1) {
        setStep(1);
        if (r1.ok) return r1;
        if (r1.mock) return null; // AI offline — a retry would mock again
        setStep(2);
        statusEl.textContent = "First draft had a problem (" + FS.clip(r1.issues.join("; "), 160)
          + ") — asking Nexus AI® to repair it…";
        var repairPrompt = "Your previous app attempt had these problems: " + r1.issues.join("; ")
          + ".\nOriginal request: " + FS.clip(desc, 400)
          + (opts.editInstruction ? "\nChange requested: " + FS.clip(opts.editInstruction, 400) : "")
          + "\nReturn the COMPLETE corrected HTML document only — close every tag, no localStorage, no network."
          + (r1.code ? "\n\nPREVIOUS CODE:\n" + FS.clip(r1.code, 6000) : "");
        return aiAttempt(repairPrompt, title).then(function (r2) {
          if (r2.ok || r2.usable) return r2;
          if (r1.usable) return r1; // repaired-truncated original still beats a template
          return null;
        }).catch(function () { return r1.usable ? r1 : null; });
      }).then(function (r) {
        if (!r || !r.code) return null;
        setStep(3);
        return { name: appNameFrom(r.code, desc), code: r.code, source: "AI" };
      });
    }
    function templateFallback(desc, reason) {
      var t = buildTemplate(desc);
      setStep(3);
      showApp(t.name, t.code, {
        desc: desc, source: "Template", save: true,
        note: reason + " Here's a built-in " + t.templateName
          + " template matched to your request instead — fully working, offline, and saved below. "
          + "Use ✏️ Edit with AI to customize it."
      });
    }
    function build(desc) {
      if (busy) return;
      setBusy(true);
      generateWithAi(desc).then(function (built) {
        if (built) {
          showApp(built.name, built.code, {
            desc: desc, source: "AI", save: true,
            note: "Built by Nexus AI®, checked, and saved below. It runs sandboxed: no network, no access to your Nexus data."
          });
        } else {
          templateFallback(desc, "Nexus AI® couldn't return a working app this time.");
        }
      }).catch(function (e) {
        templateFallback(desc, "Could not reach Nexus AI® (" + (e.message || "error") + ").");
      }).then(function () { setBusy(false); setTimeout(function () { setStep(-1); }, 900); });
    }

    genBtn.addEventListener("click", function () {
      var desc = descEl.value.trim();
      if (!desc) {
        statusEl.innerHTML = '<span class="fs-error">Describe your app first — or tap a remix starter above.</span>';
        descEl.focus(); return;
      }
      build(desc);
    });
    mount.querySelectorAll("[data-ex]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        descEl.value = examples[+chip.dataset.ex][1];
        build(descEl.value); // one-click remix: AI first, template-backed if AI fails
      });
    });
    $(mount, ".fm-starter-open").addEventListener("click", function () {
      var key = $(mount, ".fm-starter-select").value;
      var t = TEMPLATES.filter(function (x) { return x.key === key; })[0];
      if (!t) return;
      var desc = descEl.value.trim();
      showApp(appNameFrom(t.build(desc), t.name), t.build(desc), {
        desc: desc || t.name, source: "Template", save: true,
        note: "Built-in " + t.name + " starter — works fully offline. ✏️ Edit with AI can customize it."
      });
    });
    $(mount, ".fm-fix").addEventListener("click", function () {
      if (!current || busy) return;
      var desc = current.desc || current.name, code = current.code;
      setBusy(true);
      generateWithAi(desc, { repairOnly: true, existingCode: code }).then(function (built) {
        if (built) {
          showApp(built.name, built.code, { desc: desc, source: "AI (fixed)", save: true,
            note: "🔧 Fixed by Nexus AI® and saved." });
        } else {
          templateFallback(desc, "Nexus AI® couldn't repair that app.");
        }
      }).catch(function () {
        templateFallback(desc, "Could not reach Nexus AI® to repair that app.");
      }).then(function () { setBusy(false); setTimeout(function () { setStep(-1); }, 900); });
    });
    function applyEdit() {
      if (!current || busy) return;
      var instruction = editInput.value.trim();
      if (!instruction) { editInput.focus(); return; }
      var desc = current.desc || current.name, code = current.code, name = current.name;
      setBusy(true);
      generateWithAi(desc, { editInstruction: instruction, existingCode: code }).then(function (built) {
        if (built) {
          editInput.value = ""; editRow.classList.add("fm-hidden");
          showApp(built.name || name, built.code, { desc: desc, source: "AI (edited)", save: true,
            note: "✏️ Edit applied by Nexus AI® and saved." });
        } else {
          statusEl.innerHTML = '<span class="fs-error">Nexus AI® couldn\'t apply that edit — your app is unchanged. Try rewording it.</span>';
        }
      }).catch(function (e) {
        statusEl.innerHTML = '<span class="fs-error">Could not reach Nexus AI® (' + esc(e.message || "error")
          + ') — your app is unchanged.</span>';
      }).then(function () { setBusy(false); setTimeout(function () { setStep(-1); }, 900); });
    }
    $(mount, ".fm-edit-apply").addEventListener("click", applyEdit);
    editInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyEdit(); });

    renderSaved();

    /* Shared app in URL hash (#app=…) → open it (validated / rebuilt). */
    try {
      if (location.hash.indexOf("#app=") === 0) {
        var shared = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(location.hash.slice(5))))));
        if (shared && (shared.code || shared.name)) {
          var resolved = resolveSavedCode(shared);
          showApp(shared.name || appNameFrom(resolved.code, shared.desc), resolved.code, {
            desc: shared.desc || shared.name || "", source: resolved.rebuilt ? "Template (rebuilt)" : "Shared",
            note: resolved.rebuilt
              ? "That shared app was blank/broken, so I rebuilt it from a built-in template — it works now."
              : "Opened a shared app from your link. 💾 Save it to keep it on this device."
          });
        }
      }
    } catch (e) { /* malformed share link — ignore, builder still works */ }
  });

  /* =====================================================================
     3 · REVERSE-SEARCH (#fs-reverse)
     Nexus challenges you. Daily mystery is seeded by date from the built-in
     bank (same puzzle all day, works offline); "New challenge" asks Nexus
     AI® for a puzzle built from your saved interests, with the bank as
     fallback. Streak/solved live in localStorage 'nexus2-reverse'.
     ===================================================================== */
  var PUZZLES = [
    { title: "The Point of No Return", answer: "black hole", aliases: ["a black hole", "supermassive black hole"],
      clues: ["I am born when a massive star collapses under its own gravity.",
        "Nothing that crosses my event horizon can escape — not even light.",
        "In 2019, astronomers released the first-ever image of one of me, in galaxy M87."],
      hint: "Think gravity so strong that light itself is trapped.",
      rabbitHole: "black hole event horizon explained" },
    { title: "Three Hearts", answer: "octopus", aliases: ["an octopus"],
      clues: ["I have three hearts and blue blood.",
        "Two-thirds of my neurons are in my arms, which can taste what they touch.",
        "I can squeeze through any gap larger than my beak — my only hard part."],
      hint: "Eight arms, remarkable camouflage, very clever.",
      rabbitHole: "octopus intelligence three hearts" },
    { title: "The Food That Never Dies", answer: "honey", aliases: ["raw honey"],
      clues: ["Archaeologists found pots of me in ancient Egyptian tombs — still perfectly edible after 3,000 years.",
        "I am made by an insect that visits around two million flowers to produce a single pound of me.",
        "My low water content and natural acidity mean bacteria essentially cannot grow in me."],
      hint: "Sweet, golden, and made by bees.",
      rabbitHole: "why honey never spoils" },
    { title: "The Largest Desert on Earth", answer: "Antarctica", aliases: ["antarctic", "the antarctic"],
      clues: ["I am the largest desert on Earth — bigger than the Sahara.",
        "I hold about 70% of the planet's fresh water, yet I get almost no precipitation.",
        "I am a continent with no permanent human population, only research stations."],
      hint: "A desert is defined by precipitation, not heat. Think cold.",
      rabbitHole: "Antarctica largest desert on Earth" },
    { title: "Blue Blood, Eight Arms… No — Wings", answer: "emperor penguin", aliases: ["penguin", "emperor penguins"],
      clues: ["The males of my species balance an egg on their feet through the darkest, coldest winter on Earth.",
        "We huddle in groups of thousands, rotating positions so everyone takes a turn on the freezing edge.",
        "I am the tallest and heaviest of all penguins, standing over a metre tall."],
      hint: "A flightless bird of Antarctica, famous from documentaries.",
      rabbitHole: "emperor penguin breeding winter Antarctica" },
    { title: "The Lights in the Sky", answer: "aurora borealis", aliases: ["northern lights", "aurora", "the northern lights"],
      clues: ["I appear when charged particles from the Sun collide with gases high in Earth's atmosphere.",
        "My green colour comes mostly from oxygen about 100 km above the ground.",
        "In the Southern Hemisphere I have a twin with a different name: aurora australis."],
      hint: "Best seen on clear, dark nights near the Arctic.",
      rabbitHole: "aurora borealis northern lights how they form" },
    { title: "The Growing Mountain", answer: "Mount Everest", aliases: ["everest", "mount everest", "sagarmatha", "chomolungma"],
      clues: ["I grow roughly 4 millimetres taller every year as tectonic plates collide.",
        "Before I got my current name, surveyors simply called me Peak XV.",
        "At 8,849 metres, my summit is the highest point on Earth above sea level."],
      hint: "The Himalayas' most famous peak.",
      rabbitHole: "Mount Everest height growing Peak XV" },
    { title: "The World's Favourite Drug", answer: "caffeine", aliases: [],
      clues: ["I am the most widely consumed psychoactive substance on Earth — and I am completely legal.",
        "Plants evolved me as a pesticide; in small doses I paralyse and kill insects that eat their leaves.",
        "I work by blocking adenosine receptors in your brain, masking tiredness rather than removing it."],
      hint: "You probably had some this morning, in a cup.",
      rabbitHole: "caffeine how it works adenosine" },
    { title: "The 1989 Invention", answer: "World Wide Web", aliases: ["the web", "www", "world wide web", "the world wide web"],
      clues: ["I was invented in 1989 at CERN by a British scientist who gave me away for free.",
        "I am not the same thing as the internet — I run on top of it, using URLs and hyperlinks.",
        "The first website ever made explained what I was, and it is still online."],
      hint: "Tim Berners-Lee is the name to remember.",
      rabbitHole: "Tim Berners-Lee invented World Wide Web 1989 CERN" },
    { title: "The Twisted Ladder", answer: "DNA", aliases: ["deoxyribonucleic acid", "dna double helix"],
      clues: ["I am shaped like a twisted ladder, and I fit inside almost every cell of your body.",
        "My rungs are made of four letters: A, T, C and G.",
        "Rosalind Franklin's Photo 51 was key evidence for my double-helix structure, published in 1953."],
      hint: "The molecule that carries your genetic instructions.",
      rabbitHole: "DNA double helix Rosalind Franklin Photo 51" },
    { title: "The Berry That Isn't", answer: "banana", aliases: ["bananas"],
      clues: ["Botanically speaking, I am a berry — but a strawberry is not.",
        "I am slightly radioactive, thanks to the potassium inside me.",
        "The variety most people eat today, the Cavendish, is a clone: every plant is genetically identical."],
      hint: "Yellow, curved, and monkeys are famous fans.",
      rabbitHole: "banana is a berry Cavendish clone" },
    { title: "The Silent Hunter of the Deep", answer: "anglerfish", aliases: ["angler fish", "deep sea anglerfish"],
      clues: ["I live in the pitch-black deep ocean, where sunlight never reaches.",
        "I dangle a glowing lure in front of my mouth, lit by symbiotic bacteria.",
        "In some of my species, the tiny male fuses permanently into the female's body."],
      hint: "Remember the glowing fish from Finding Nemo?",
      rabbitHole: "deep sea anglerfish glowing lure" }
  ];

  function levenshtein(a, b) {
    var m = a.length, n = b.length, prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }
  function singular(s) { return s.replace(/s\b/g, ""); }
  function isCorrectGuess(guess, puzzle) {
    var g = norm(guess);
    if (!g) return false;
    var targets = [puzzle.answer].concat(puzzle.aliases || []).map(norm).filter(Boolean);
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (g === t || singular(g) === singular(t)) return true;
      if (g.indexOf(t) >= 0 && t.length >= 3) return true; // "it's a black hole!"
      var tol = t.length >= 9 ? 2 : (t.length >= 5 ? 1 : 0);
      if (tol && levenshtein(g, t) <= tol) return true;
      var words = t.split(" ");
      if (words.length > 1 && words.every(function (w) { return (" " + g + " ").indexOf(" " + w + " ") >= 0; })) return true;
    }
    return false;
  }

  function reverseStats() {
    var s = FS.store.get("nexus2-reverse", {});
    return {
      streak: s.streak || 0, best: s.best || 0, solved: s.solved || 0, attempts: s.attempts || 0,
      lastSolvedDate: s.lastSolvedDate || "", dailySolvedDate: s.dailySolvedDate || ""
    };
  }
  function saveReverseStats(s) { FS.store.set("nexus2-reverse", s); }

  FS.mount("fs-reverse", function (section) {
    var mount = $(section, ".fs-mount") || section;
    mount.innerHTML =
      '<div class="fm-stats"></div>'
      + '<div class="fm-puzzle-kind"></div><div class="fm-puzzle-title"></div>'
      + '<div class="fm-status fm-puzzle-note"></div>'
      + '<ol class="fm-clues"></ol>'
      + '<div class="fm-hint fm-hidden"></div>'
      + '<div class="fs-row"><input class="fs-input fm-guess" type="text" maxlength="120" '
      + 'placeholder="Your guess…" autocomplete="off" aria-label="Your guess">'
      + '<button type="button" class="fs-btn fm-check">Check</button></div>'
      + '<div class="fs-row" style="margin-top:12px">'
      + '<button type="button" class="fs-btn ghost small fm-next-clue">Reveal next clue</button>'
      + '<button type="button" class="fs-btn ghost small fm-hint-btn">Hint</button>'
      + '<button type="button" class="fs-btn ghost small fm-judge fm-hidden">Ask Nexus AI® to judge my guess</button>'
      + '<button type="button" class="fs-btn ghost small fm-reveal">Reveal answer</button>'
      + '<span class="fm-spacer"></span>'
      + '<button type="button" class="fs-btn small fm-new">🔮 New challenge</button></div>'
      + '<div class="fm-feedback" aria-live="polite"></div>'
      + '<div class="fm-answer-reveal fm-hidden"></div>';

    var statsEl = $(mount, ".fm-stats"), kindEl = $(mount, ".fm-puzzle-kind"), titleEl = $(mount, ".fm-puzzle-title");
    var noteEl = $(mount, ".fm-puzzle-note"), cluesEl = $(mount, ".fm-clues"), hintEl = $(mount, ".fm-hint");
    var guessEl = $(mount, ".fm-guess"), feedbackEl = $(mount, ".fm-feedback"), revealEl = $(mount, ".fm-answer-reveal");
    var nextClueBtn = $(mount, ".fm-next-clue"), hintBtn = $(mount, ".fm-hint-btn");
    var judgeBtn = $(mount, ".fm-judge"), revealBtn = $(mount, ".fm-reveal"), newBtn = $(mount, ".fm-new");
    var puzzle = null, cluesShown = 1, finished = false, isDaily = false, lastGuess = "";

    function renderStats() {
      var s = reverseStats();
      statsEl.innerHTML =
        '<span class="fm-stat">🔥 Streak <b>' + s.streak + "</b> day" + (s.streak === 1 ? "" : "s") + "</span>"
        + '<span class="fm-stat">✅ Solved <b>' + s.solved + "</b></span>"
        + '<span class="fm-stat">🏆 Best streak <b>' + s.best + "</b></span>"
        + '<span class="fm-stat">🎯 Guesses <b>' + s.attempts + "</b></span>";
    }
    function renderClues(animateLast) {
      var html = "";
      puzzle.clues.forEach(function (clue, i) {
        if (i < cluesShown) {
          html += '<li class="fm-clue' + (animateLast && i === cluesShown - 1 && !FS.reduced ? " fm-new" : "")
            + '"><b>Clue ' + (i + 1) + "</b>" + esc(clue) + "</li>";
        } else {
          html += '<li class="fm-clue fm-locked"><b>Clue ' + (i + 1) + "</b>🔒 Locked — reveal it when you're stuck.</li>";
        }
      });
      cluesEl.innerHTML = html;
      nextClueBtn.disabled = finished || cluesShown >= puzzle.clues.length;
      nextClueBtn.textContent = cluesShown >= puzzle.clues.length ? "All clues revealed" : "Reveal next clue (" + (cluesShown + 1) + "/" + puzzle.clues.length + ")";
    }
    function startPuzzle(p, daily, note) {
      puzzle = p; isDaily = !!daily; cluesShown = 1; finished = false; lastGuess = "";
      kindEl.textContent = daily ? "Daily mystery · " + new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }) : "Nexus challenge";
      titleEl.textContent = p.title;
      noteEl.textContent = note || "Nexus knows something. Three clues stand between you and the answer.";
      hintEl.classList.add("fm-hidden"); hintEl.textContent = "";
      feedbackEl.textContent = ""; feedbackEl.className = "fm-feedback";
      revealEl.classList.add("fm-hidden"); revealEl.innerHTML = "";
      guessEl.value = ""; guessEl.disabled = false;
      judgeBtn.classList.add("fm-hidden");
      revealBtn.disabled = false; hintBtn.disabled = false;
      renderClues(false); renderStats();
    }
    function finish(solvedIt) {
      finished = true;
      guessEl.disabled = true; revealBtn.disabled = true; hintBtn.disabled = true;
      judgeBtn.classList.add("fm-hidden");
      cluesShown = puzzle.clues.length; renderClues(false);
      var rabbit = puzzle.rabbitHole || puzzle.answer;
      revealEl.innerHTML = (solvedIt ? "🎉 Solved! The answer is <b>" : "The answer was <b>") + esc(puzzle.answer) + "</b>."
        + '<div class="fs-row" style="margin-top:12px"><button type="button" class="fs-btn small fm-rabbit">🐇 Go down the rabbit hole ↗</button>'
        + '<button type="button" class="fs-btn ghost small fm-again">Another challenge</button></div>';
      revealEl.classList.remove("fm-hidden");
      $(revealEl, ".fm-rabbit").addEventListener("click", function () {
        FS.feed("reverse", puzzle.title); FS.searchNew(rabbit);
      });
      $(revealEl, ".fm-again").addEventListener("click", newChallenge);
      if (solvedIt) {
        var s = reverseStats(), today = todayKey();
        var yesterday = todayKey(new Date(Date.now() - 86400000));
        if (s.lastSolvedDate !== today) s.streak = (s.lastSolvedDate === yesterday) ? s.streak + 1 : 1;
        s.best = Math.max(s.best, s.streak);
        s.solved += 1; s.lastSolvedDate = today;
        if (isDaily) s.dailySolvedDate = today;
        saveReverseStats(s); renderStats();
        FS.feed("reverse", puzzle.title);
      }
    }
    function checkGuess() {
      if (finished || !puzzle) return;
      var guess = guessEl.value.trim();
      if (!guess) { feedbackEl.className = "fm-feedback fm-bad"; feedbackEl.textContent = "Type a guess first — Nexus believes in you."; return; }
      lastGuess = guess;
      var s = reverseStats(); s.attempts += 1; saveReverseStats(s); renderStats();
      if (isCorrectGuess(guess, puzzle)) {
        feedbackEl.className = "fm-feedback fm-good";
        feedbackEl.textContent = "✅ Correct — with " + cluesShown + " of " + puzzle.clues.length + " clues showing!";
        finish(true);
      } else {
        feedbackEl.className = "fm-feedback fm-bad";
        feedbackEl.textContent = "❌ Not quite. Reveal another clue, take the hint — or ask Nexus AI® to judge if your guess was close.";
        judgeBtn.classList.remove("fm-hidden");
        guessEl.select();
      }
    }
    $(mount, ".fm-check").addEventListener("click", checkGuess);
    guessEl.addEventListener("keydown", function (e) { if (e.key === "Enter") checkGuess(); });
    nextClueBtn.addEventListener("click", function () {
      if (cluesShown < puzzle.clues.length) { cluesShown += 1; renderClues(true); }
    });
    hintBtn.addEventListener("click", function () {
      hintEl.textContent = "💡 Hint: " + (puzzle.hint || "Re-read the clues — the answer is hiding in plain sight.");
      hintEl.classList.remove("fm-hidden"); hintBtn.disabled = true;
    });
    revealBtn.addEventListener("click", function () {
      feedbackEl.className = "fm-feedback";
      feedbackEl.textContent = "No shame — Nexus keeps its secrets well. (Revealing doesn't break your streak.)";
      finish(false);
    });
    judgeBtn.addEventListener("click", function () {
      if (!lastGuess || finished) return;
      judgeBtn.disabled = true;
      feedbackEl.className = "fm-feedback"; feedbackEl.textContent = "Nexus AI® is judging your guess…";
      FS.aiJson({
        task: "standard", maxTokens: 200,
        system: "You judge puzzle guesses fairly. Reply with ONLY JSON: {\"correct\":true|false,\"feedback\":\"one short sentence\"}. "
          + "Mark correct only if the guess clearly names the same thing as the answer (synonyms count). "
          + "If incorrect, the feedback must NOT reveal or hint at the answer beyond saying how close it was.",
        user: "Answer: " + puzzle.answer + "\nGuess: " + FS.clip(lastGuess, 120)
      }).then(function (d) {
        var v = FS.parseJson(d && d.text, null);
        if (v && v.correct) {
          feedbackEl.className = "fm-feedback fm-good";
          feedbackEl.textContent = "✅ Nexus AI® says that counts" + (v.feedback ? " — " + FS.clip(v.feedback, 160) : "") + "!";
          finish(true);
        } else if (v) {
          feedbackEl.className = "fm-feedback fm-bad";
          feedbackEl.textContent = "❌ Nexus AI® agrees: not it" + (v.feedback ? " — " + FS.clip(v.feedback, 160) : "") + ". Keep going!";
        } else {
          feedbackEl.className = "fm-feedback fm-bad";
          feedbackEl.textContent = "Nexus AI® couldn't judge that one clearly — your guess still counts as a miss. Try another angle!";
        }
      }).catch(function (e) {
        feedbackEl.className = "fm-feedback fm-bad";
        feedbackEl.textContent = "Could not reach Nexus AI® to judge (" + (e.message || "error") + "). Your guess still counts as a miss.";
      }).then(function () { judgeBtn.disabled = false; });
    });

    function bankPuzzle(excludeTitle) {
      var pool = PUZZLES.filter(function (p) { return p.title !== excludeTitle; });
      return pool[Math.floor(Math.random() * pool.length)];
    }
    function newChallenge() {
      newBtn.disabled = true;
      noteEl.textContent = "Nexus is crafting a challenge from your interests…";
      memoryItems()
        .then(function (items) {
          var interests = items.map(function (m) { return m.text; }).filter(Boolean).slice(0, 8).join("; ");
          return FS.aiJson({
            task: "smart", maxTokens: 700,
            system: "You create short guessing puzzles for Nexus Reverse-Search. Reply with ONLY JSON, no markdown: "
              + "{\"title\":\"...\",\"clues\":[\"clue 1\",\"clue 2\",\"clue 3\"],\"answer\":\"...\",\"hint\":\"...\",\"rabbitHole\":\"search query\"}. "
              + "Rules: the answer is a specific thing, person, place or concept, 1-4 words. Clues get progressively easier; "
              + "clue 1 is intriguing but hard, clue 3 nearly gives it away. No clue, the title or the hint may contain the answer or its obvious root word. "
              + "Facts must be accurate. rabbitHole is a search query to explore the answer afterwards.",
            user: interests
              ? "Build the puzzle around one of these user interests (pick one, don't list them): " + FS.clip(interests, 600)
              : "Build a puzzle about a fascinating topic in science, history, nature or technology."
          });
        }).then(function (d) {
          if (/mock/i.test(String((d && d.model) || ""))) throw new Error("mock");
          var p = FS.parseJson(d && d.text, null);
          if (!p || !p.answer || !Array.isArray(p.clues) || p.clues.length < 2) throw new Error("unparseable");
          startPuzzle({
            title: FS.clip(p.title || "The Nexus Mystery", 80),
            clues: p.clues.slice(0, 3).map(function (c) { return FS.clip(c, 300); }),
            answer: FS.clip(p.answer, 60), aliases: [],
            hint: FS.clip(p.hint || "", 200), rabbitHole: FS.clip(p.rabbitHole || p.answer, 120)
          }, false, "Crafted by Nexus AI® from your saved interests. Three clues, one answer.");
          FS.feed("reverse", puzzle.title);
        }).catch(function () {
          startPuzzle(bankPuzzle(puzzle && puzzle.title), false,
            "Nexus AI® is unreachable right now, so here's a hand-written mystery from the Nexus vault instead.");
        }).then(function () { newBtn.disabled = false; });
    }
    newBtn.addEventListener("click", newChallenge);

    /* Daily mystery: seeded by date so it's the same puzzle all day. */
    var daily = PUZZLES[hashStr("nexus-reverse-" + todayKey()) % PUZZLES.length];
    var stats = reverseStats();
    startPuzzle(daily, true, stats.dailySolvedDate === todayKey()
      ? "You already solved today's mystery — replay it for fun, or hit New challenge. (Solving again still counts.)"
      : "Today's mystery, seeded by the date — the same for everyone today. Solve it to keep your streak alive.");
  });
})();

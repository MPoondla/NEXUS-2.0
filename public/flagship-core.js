/* 🚀 Nexus Flagship core — shared helpers for the 12 flagship features.
   Dark default, one Nexus AI®, free APIs only, no payments. */
(function () {
  "use strict";
  var FS = {};
  FS.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  FS.clip = function (s, n) { return String(s == null ? "" : s).slice(0, n || 300); };
  FS.param = function (k) { try { return new URLSearchParams(location.search).get(k) || ""; } catch (e) { return ""; } };
  FS.reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  FS.store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  FS.get = function (url) {
    return fetch(url, { credentials: "same-origin" }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || ("HTTP " + r.status));
        return d;
      });
    });
  };
  FS.post = function (url, body) {
    return fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) throw new Error(d.error || ("HTTP " + r.status));
          return d;
        });
      });
  };
  /* Non-streaming AI via flagship endpoint. Resolves {text, model, sources}. */
  FS.aiJson = function (opts) {
    opts = opts || {};
    return FS.post("/api/flagship/ai-json", {
      system: FS.clip(opts.system || "", 4000), user: FS.clip(opts.user || "", 8000),
      task: opts.task || "standard", maxTokens: opts.maxTokens || 900, liveSearch: !!opts.liveSearch
    });
  };
  /* Streaming AI via existing /api/ai NDJSON. onToken(chunk, full), onSources(list). Resolves full text. */
  FS.aiStream = function (opts) {
    opts = opts || {};
    return fetch("/api/ai", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: opts.messages || [], task: opts.task || "standard", live_search: !!opts.liveSearch })
    }).then(function (r) {
      if (!r.ok || !r.body) return r.json().catch(function () { return {}; }).then(function (d) { throw new Error(d.error || ("HTTP " + r.status)); });
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = "", full = "";
      function pump() {
        return reader.read().then(function (step) {
          if (step.done) return full;
          buf += dec.decode(step.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop() || "";
          lines.forEach(function (line) {
            if (!line.trim()) return;
            try {
              var o = JSON.parse(line);
              if (o.content) { full += o.content; if (opts.onToken) opts.onToken(o.content, full); }
              if (o.sources && opts.onSources) opts.onSources(o.sources);
              if (o.error) throw new Error(o.error);
            } catch (e) { if (e.message && !/JSON/.test(e.message)) throw e; }
          });
          return pump();
        });
      }
      return pump();
    });
  };
  FS.search = function (q, type) {
    return FS.post("/api/search", { q: FS.clip(q, 300), type: type || "web" }).then(function (d) { return d.results || []; });
  };
  FS.parseJson = function (text, fallback) {
    try {
      var m = String(text || "").match(/\[[\s\S]*\]|\{[\s\S]*\}/);
      return m ? JSON.parse(m[0]) : fallback;
    } catch (e) { return fallback; }
  };
  /* Open a real site in a new window (synchronous-safe when called from click). */
  FS.openNew = function (url) { window.open(url, "_blank", "noopener"); };
  FS.searchNew = function (q) { FS.openNew("/?q=" + encodeURIComponent(q)); };
  /* Feed the Living Organism (feature 10) — it listens for this event. */
  FS.feed = function (kind, detail) {
    try {
      var log = FS.store.get("nexus2-organism-feed", []);
      log.push({ kind: kind || "search", detail: FS.clip(detail || "", 120), at: Date.now() });
      FS.store.set("nexus2-organism-feed", log.slice(-200));
      window.dispatchEvent(new CustomEvent("nexus:organism-feed", { detail: { kind: kind, detail: detail } }));
    } catch (e) {}
  };
  /* Mount helper: run fn(el) when section exists; lazy via IntersectionObserver when available. */
  FS.mount = function (id, fn, eager) {
    function go() {
      var el = document.getElementById(id);
      if (!el || el.dataset.fsMounted) return;
      el.dataset.fsMounted = "1";
      if (!eager && "IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(el); }
        }, { rootMargin: "400px" });
        io.observe(el);
      } else fn(el);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  };
  window.FS = FS;
  /* Deep link: /flagship?f=chrono&q=... or /flagship#fs-chrono -> scroll to section. */
  document.addEventListener("DOMContentLoaded", function () {
    var f = FS.param("f");
    var target = f ? document.getElementById("fs-" + f) : null;
    if (target) setTimeout(function () { target.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "start" }); }, 350);
  });
})();

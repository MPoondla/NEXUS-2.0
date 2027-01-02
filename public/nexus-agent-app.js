/* Nexus Agent — a distinct Nexus widget app (id "nexusagent").
   Agent projects, parallel tasks, and a browser-local code workspace.
   Original Nexus code and branding. Projects, files, tasks and settings
   live in this browser's localStorage; agent runs go to POST /api/ai
   (NDJSON streaming) and the model list to GET /api/ai/models.
   Honest limits: this app cannot control your PC or Google account.
   That needs the Nexus companion / sign-in, which this widget does not
   have. File edits proposed by the agent are only applied after you
   approve them. */
(function () {
  "use strict";
  if (window.__nexusAgentAppLoaded) return;
  window.__nexusAgentAppLoaded = true;

  var STORE_KEY = "nexus-agent-v1";
  var MAX_FILE_CHARS = 200000;

  /* ---------------- tiny utils ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid(p) {
    return (p || "id") + "-" + Date.now().toString(36) + "-" +
      Math.random().toString(36).slice(2, 9);
  }
  function nowIso() { return new Date().toISOString(); }
  function fmtTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString([], { month: "short", day: "numeric",
      hour: "numeric", minute: "2-digit" });
  }
  function fmtClock(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function validModel(v) {
    return /^(gemini|openai|muse|groq):.+/.test(String(v || "")) ? String(v) : "";
  }
  function cleanPath(p) {
    p = String(p || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
    var parts = p.split("/").filter(function (x) { return x && x !== "." && x !== ".."; });
    return parts.join("/").slice(0, 180);
  }
  function extOf(path) {
    var m = String(path || "").toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : "";
  }

  /* Safe markdown-lite: escape first, then code fences / inline code /
     bold / headings / simple lists. Never injects raw HTML. */
  function renderMd(text) {
    var src = String(text || "");
    var blocks = src.split(/```(\w*)\n?([\s\S]*?)(?:```|$)/g);
    var out = "";
    for (var i = 0; i < blocks.length; i++) {
      if (i % 3 === 0) {
        out += renderMdText(blocks[i]);
      } else if (i % 3 === 2) {
        var lang = blocks[i - 1] || "";
        out += '<pre class="nxa-codeblock"><code>' + esc(blocks[i].replace(/\n$/, "")) +
          "</code>" + (lang ? '<span class="nxa-codelang">' + esc(lang) + "</span>" : "") + "</pre>";
      }
    }
    return out || '<p class="nxa-muted">…</p>';
  }
  function renderMdText(text) {
    var lines = String(text || "").split("\n"), out = "", inList = false;
    function inline(s) {
      return esc(s)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    }
    lines.forEach(function (line) {
      var li = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)$/);
      var h = line.match(/^(#{1,4})\s+(.*)$/);
      if (li) {
        if (!inList) { out += "<ul>"; inList = true; }
        out += "<li>" + inline(li[1]) + "</li>";
        return;
      }
      if (inList) { out += "</ul>"; inList = false; }
      if (h) out += "<h4>" + inline(h[2]) + "</h4>";
      else if (line.trim()) out += "<p>" + inline(line) + "</p>";
    });
    if (inList) out += "</ul>";
    return out;
  }

  /* Line diff (LCS, capped) -> [{t:' '|'-'|'+', s}] */
  function diffLines(aText, bText) {
    var a = String(aText || "").split("\n"), b = String(bText || "").split("\n");
    if (a.length > 600 || b.length > 600) {
      return [{ t: " ", s: "(diff too large to show line by line — " +
        a.length + " → " + b.length + " lines)" }];
    }
    var m = a.length, n = b.length, dp = [], i, j;
    for (i = 0; i <= m; i++) { dp.push(new Array(n + 1).fill(0)); }
    for (i = m - 1; i >= 0; i--)
      for (j = n - 1; j >= 0; j--)
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var out = []; i = 0; j = 0;
    while (i < m && j < n) {
      if (a[i] === b[j]) { out.push({ t: " ", s: a[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ t: "-", s: a[i] }); i++; }
      else { out.push({ t: "+", s: b[j] }); j++; }
    }
    while (i < m) { out.push({ t: "-", s: a[i] }); i++; }
    while (j < n) { out.push({ t: "+", s: b[j] }); j++; }
    return out;
  }
  function diffHtml(aText, bText, cap) {
    var rows = diffLines(aText, bText);
    var changed = rows.filter(function (r) { return r.t !== " "; }).length;
    if (!changed) return '<p class="nxa-muted">No differences.</p>';
    var shown = rows.slice(0, cap || 240);
    return '<div class="nxa-diff">' + shown.map(function (r) {
      return '<div class="nxa-diff-row nxa-diff-' +
        (r.t === "+" ? "add" : r.t === "-" ? "del" : "ctx") + '"><span>' +
        (r.t === " " ? " " : r.t) + "</span><code>" + esc(r.s || " ") + "</code></div>";
    }).join("") + (rows.length > shown.length
      ? '<p class="nxa-muted">… ' + (rows.length - shown.length) + " more diff lines</p>" : "") +
      "</div>";
  }

  /* ---------------- @ connectors & skills ----------------
     Tokens are inserted into the composer and really change the run:
     web/news turn on the server's live search, file tokens choose which
     project files are sent as context, skills add instructions. */
  var AT_ITEMS = [
    { token: "web", kind: "Connector", label: "@web", desc: "Live web search (server) + sources" },
    { token: "news", kind: "Connector", label: "@news", desc: "Live news search (server) + sources" },
    { token: "files", kind: "Connector", label: "@files", desc: "Send every project file as context" },
    { token: "nofiles", kind: "Connector", label: "@nofiles", desc: "Send no project files this run" },
    { token: "preview", kind: "Connector", label: "@preview", desc: "Keep result previewable in this app" },
    { token: "code", kind: "Skill", label: "@code", desc: "Coding skill: correct, idiomatic code" },
    { token: "plan", kind: "Skill", label: "@plan", desc: "Plan first, then step-by-step work" },
    { token: "review", kind: "Skill", label: "@review", desc: "Review mode: find problems, no edits" },
    { token: "write", kind: "Skill", label: "@write", desc: "Writing skill: polished natural prose" },
    { token: "study", kind: "Skill", label: "@study", desc: "Study skill: teach step by step" },
    { token: "stocks", kind: "Skill", label: "@stocks", desc: "Markets skill: precise, no trading advice" },
    { token: "maps", kind: "Skill", label: "@maps", desc: "Maps skill: places, routes, directions" },
    { token: "short", kind: "Skill", label: "@short", desc: "Keep the answer short" }
  ];
  var SKILL_NOTES = {
    code: "Use your coding skill: give correct, idiomatic code with brief explanations. Prefer complete files over fragments when editing this project.",
    plan: "First give a short numbered plan, then do the work step by step, and end with a checklist of what was done and anything left for the user.",
    review: "Review mode: inspect the provided project files, list problems by severity with file names, and do not propose file edits unless the user explicitly asked for fixes.",
    write: "Use your writing skill: polished, natural writing in the requested tone.",
    study: "Use your study skill: teach step by step and check understanding.",
    stocks: "Use your markets skill: be precise with numbers, name what is priced in and what would break the setup. No trading advice.",
    maps: "Use your maps skill: give clear places, routes and directions.",
    short: "Keep the answer short and direct.",
    preview: "Keep the result previewable inside Nexus Agent: a self-contained index.html (inline or linked style.css / app.js from this project), no build step, no external assets unless the user asked for them.",
    web: "Use live web results where relevant and name your sources.",
    news: "Use live news results where relevant, say when things happened, and name your sources."
  };
  function parseTokens(text) {
    var seen = {}, out = [];
    String(text || "").replace(/@([A-Za-z0-9_:\/.\-]+)/g, function (_, t) {
      t = t.replace(/[.,;]+$/, "");
      var key = t.toLowerCase();
      if (t && !seen[key]) { seen[key] = 1; out.push(t); }
      return _;
    });
    return out;
  }

  /* ---------------- model catalog (defensive parse) ----------------
     Server shape: {canSelect, groups:[{id,label,error?,models:
     [{id,label,chat}]}]}. Also tolerate {models:[...]}, {data:[...]},
     a bare array, {providers:{name:[...]}}, and string entries. */
  function parseCatalog(data) {
    var groups = [], canSelect = null;
    function normModel(m, groupId) {
      if (typeof m === "string") return { id: m, label: m, chat: true };
      if (!m || typeof m !== "object") return null;
      var id = m.id || m.model || m.name || m.value || "";
      if (!id) return null;
      if (groupId && String(id).indexOf(":") < 0 && groupId !== "default")
        id = groupId + ":" + id;
      return { id: String(id), label: String(m.label || m.displayName || m.name || id),
        chat: m.chat !== false && m.type !== "embedding" && m.kind !== "embedding" };
    }
    function normGroup(g, fallbackId) {
      if (!g || typeof g !== "object") return null;
      var id = String(g.id || g.provider || fallbackId || "models").toLowerCase();
      var raw = g.models || g.items || g.list || [];
      var models = (Array.isArray(raw) ? raw : [])
        .map(function (m) { return normModel(m, id); }).filter(Boolean);
      return { id: id, label: String(g.label || g.name || id),
        error: g.error ? String(g.error) : "", models: models };
    }
    if (Array.isArray(data)) {
      groups = [{ id: "models", label: "Models",
        models: data.map(function (m) { return normModel(m, ""); }).filter(Boolean), error: "" }];
    } else if (data && typeof data === "object") {
      if (typeof data.canSelect === "boolean") canSelect = data.canSelect;
      else if (typeof data.can_select === "boolean") canSelect = data.can_select;
      else if (data.guest === true || data.signedIn === false) canSelect = false;
      if (Array.isArray(data.groups)) groups = data.groups.map(function (g) { return normGroup(g); }).filter(Boolean);
      else if (Array.isArray(data.models))
        groups = [{ id: "models", label: "Models", error: "",
          models: data.models.map(function (m) { return normModel(m, ""); }).filter(Boolean) }];
      else if (Array.isArray(data.data))
        groups = [{ id: "models", label: "Models", error: "",
          models: data.data.map(function (m) { return normModel(m, ""); }).filter(Boolean) }];
      else if (data.providers && typeof data.providers === "object")
        groups = Object.keys(data.providers).map(function (k) {
          var v = data.providers[k];
          return normGroup(Array.isArray(v) ? { id: k, label: k, models: v } : v, k);
        }).filter(Boolean);
    }
    var selectable = groups.some(function (g) {
      return g.id !== "default" && g.models.some(function (m) { return m.chat && validModel(m.id); });
    });
    if (canSelect === null) canSelect = selectable;
    return { groups: groups, canSelect: !!canSelect && selectable };
  }

  /* ---------------- state ---------------- */
  function starterProject() {
    var t = nowIso();
    function f(path, content) {
      return { id: uid("file"), path: path, content: content, snapshot: content, updatedAt: t };
    }
    var files = [
      f("index.html",
        "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n" +
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n" +
        "<title>My Nexus Agent project</title>\n<link rel=\"stylesheet\" href=\"style.css\">\n" +
        "</head>\n<body>\n<main class=\"card\">\n<h1>Hello from Nexus Agent</h1>\n" +
        "<p>Edit these files, press Preview, or ask the agent to change them.</p>\n" +
        "<button id=\"btn\" type=\"button\">Tap me</button>\n<p id=\"out\"></p>\n</main>\n" +
        "<script src=\"app.js\"></" + "script>\n</body>\n</html>\n"),
      f("style.css",
        "body{font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:grid;" +
        "place-items:center;background:#141a3c;color:#fff}\n" +
        ".card{background:rgba(255,255,255,.08);padding:28px;border-radius:18px;" +
        "max-width:420px;margin:16px}\nbutton{min-height:44px;padding:10px 18px;" +
        "border:0;border-radius:999px;background:#f5b921;font-weight:700;cursor:pointer}\n"),
      f("app.js",
        "\"use strict\";\nvar taps = 0;\ndocument.getElementById(\"btn\")" +
        ".addEventListener(\"click\", function () {\n  taps++;\n" +
        "  document.getElementById(\"out\").textContent = \"Tapped \" + taps + \" time(s)\";\n" +
        "  console.log(\"tap\", taps);\n});\n"),
      f("README.md",
        "# My Nexus Agent project\n\nFiles live in this browser (localStorage).\n" +
        "Ask the agent for changes — it proposes edits, and nothing is\n" +
        "applied until you approve it.\n")
    ];
    return { id: uid("proj"), name: "My first project",
      desc: "Browser-local workspace. Ask the agent to build something.",
      createdAt: t, updatedAt: t, files: files, tasks: [],
      openTabs: files.slice(0, 3).map(function (x) { return x.id; }),
      activeFileId: files[0].id, selectedTaskId: null };
  }
  function defaultSettings() {
    return { theme: "dark", fontSize: 14, wrap: false, tabSize: 2,
      autosave: false, includeFiles: true, liveSearch: false,
      maxContext: 60000 };
  }
  function loadState() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) {}
    if (!raw || !Array.isArray(raw.projects) || !raw.projects.length) {
      var p = starterProject();
      return { projects: [p], activeProjectId: p.id,
        settings: defaultSettings(), model: "" };
    }
    raw.settings = Object.assign(defaultSettings(), raw.settings || {});
    raw.model = validModel(raw.model);
    raw.projects.forEach(function (p) {
      p.files = Array.isArray(p.files) ? p.files : [];
      p.tasks = Array.isArray(p.tasks) ? p.tasks : [];
      p.openTabs = Array.isArray(p.openTabs) ? p.openTabs : [];
      /* A task left "running" by a reload did not finish — say so. */
      p.tasks.forEach(function (t) {
        if (t.status === "running" || t.status === "queued") {
          t.status = "error";
          t.error = "Interrupted — Nexus Agent was closed or reloaded before this task finished. Retry to run it again.";
          t.endedAt = t.endedAt || nowIso();
          (t.steps || []).forEach(function (s) {
            if (s.status === "active") s.status = "error";
          });
        }
      });
    });
    if (!raw.projects.some(function (p) { return p.id === raw.activeProjectId; }))
      raw.activeProjectId = raw.projects[0].id;
    return raw;
  }

  /* ---------------- styles (nxa- prefix, injected once) ---------------- */
  function injectStyle() {
    if (document.getElementById("nxa-style")) return;
    var css = [
".nxa-root{--nxa-bg:#10142e;--nxa-panel:#171c3d;--nxa-panel2:#1e2450;--nxa-line:rgba(255,255,255,.13);--nxa-text:#f4f5ff;--nxa-muted:#a9aede;--nxa-accent:#7c5cff;--nxa-gold:#f5b921;--nxa-good:#2fce8f;--nxa-bad:#ff6b7a;--nxa-code:#0b0e22;height:100%;min-height:440px;display:flex;flex-direction:column;background:var(--nxa-bg);color:var(--nxa-text);font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;overflow:hidden}",
".nxa-root[data-theme=light]{--nxa-bg:#f4f5fb;--nxa-panel:#fff;--nxa-panel2:#eceefb;--nxa-line:rgba(20,26,60,.14);--nxa-text:#171c3d;--nxa-muted:#5b6285;--nxa-code:#141a3c}",
".nxa-root *{box-sizing:border-box}",
".nxa-root button,.nxa-root select,.nxa-root input,.nxa-root textarea{font:inherit;color:inherit}",
".nxa-btn{min-height:44px;padding:8px 14px;border:1px solid var(--nxa-line);border-radius:12px;background:var(--nxa-panel2);cursor:pointer;font-weight:600;display:inline-flex;align-items:center;gap:6px;justify-content:center}",
".nxa-btn:hover{border-color:var(--nxa-accent)}",
".nxa-btn:disabled{opacity:.45;cursor:not-allowed}",
".nxa-btn-primary{background:linear-gradient(135deg,#6d4bd8,#2f7df6);color:#fff;border:0}",
".nxa-btn-gold{background:var(--nxa-gold);color:#241a00;border:0}",
".nxa-btn-danger{background:transparent;color:var(--nxa-bad);border-color:var(--nxa-bad)}",
".nxa-btn-sm{min-height:44px;padding:6px 10px;font-size:13px}",
".nxa-icon-btn{width:44px;height:44px;flex:0 0 44px;padding:0;border-radius:12px;border:1px solid var(--nxa-line);background:var(--nxa-panel2);cursor:pointer;font-size:16px;display:inline-flex;align-items:center;justify-content:center}",
".nxa-icon-btn:disabled{opacity:.4;cursor:not-allowed}",
".nxa-head{display:flex;align-items:center;gap:10px;padding:8px 12px;background:linear-gradient(120deg,#141a3c,#3b2a7a);color:#fff;flex-wrap:wrap}",
".nxa-mark{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#f5b921,#ff6b7a 55%,#6d4bd8);display:grid;place-items:center;font-weight:900;font-size:19px;color:#fff;flex:0 0 auto}",
".nxa-head h2{margin:0;font-size:17px;line-height:1.15}",
".nxa-head .nxa-sub{font-size:12px;opacity:.82}",
".nxa-head-spacer{flex:1}",
".nxa-model-wrap{display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
".nxa-model-wrap select{min-height:44px;max-width:230px;border-radius:12px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;padding:6px 8px}",
".nxa-model-wrap select option,.nxa-model-wrap select optgroup{color:#171c3d}",
".nxa-model-status{font-size:12px;opacity:.85;max-width:220px}",
".nxa-main{flex:1;min-height:0;display:grid;grid-template-columns:248px minmax(0,1fr) minmax(0,1.15fr)}",
".nxa-pane{min-height:0;min-width:0;display:flex;flex-direction:column;border-right:1px solid var(--nxa-line);background:var(--nxa-panel)}",
".nxa-pane:last-child{border-right:0}",
".nxa-pane-head{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--nxa-line);flex-wrap:wrap}",
".nxa-pane-head h3{margin:0;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--nxa-muted);flex:1}",
".nxa-scroll{flex:1;min-height:0;overflow:auto;padding:10px}",
".nxa-muted{color:var(--nxa-muted);font-size:13px}",
".nxa-empty{border:1.5px dashed var(--nxa-line);border-radius:14px;padding:18px;text-align:center;color:var(--nxa-muted)}",
".nxa-empty strong{color:var(--nxa-text);display:block;margin-bottom:4px}",
".nxa-proj{width:100%;text-align:left;border:1px solid var(--nxa-line);background:var(--nxa-panel2);border-radius:14px;padding:10px 12px;margin-bottom:8px;cursor:pointer;min-height:44px}",
".nxa-proj.on{border-color:var(--nxa-gold);box-shadow:0 0 0 1px var(--nxa-gold)}",
".nxa-proj strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
".nxa-proj span{font-size:12px;color:var(--nxa-muted);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
".nxa-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}",
".nxa-input,.nxa-select{min-height:44px;border:1px solid var(--nxa-line);border-radius:12px;background:var(--nxa-bg);padding:8px 10px;width:100%}",
".nxa-task{width:100%;text-align:left;border:1px solid var(--nxa-line);background:var(--nxa-panel2);border-radius:14px;padding:10px 12px;margin-bottom:8px;cursor:pointer;min-height:44px}",
".nxa-task.on{border-color:var(--nxa-accent);box-shadow:0 0 0 1px var(--nxa-accent)}",
".nxa-task strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px}",
".nxa-task-meta{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:12px;color:var(--nxa-muted)}",
".nxa-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid var(--nxa-line)}",
".nxa-pill-running{color:var(--nxa-gold);border-color:var(--nxa-gold)}",
".nxa-pill-done{color:var(--nxa-good);border-color:var(--nxa-good)}",
".nxa-pill-error,.nxa-pill-cancelled{color:var(--nxa-bad);border-color:var(--nxa-bad)}",
".nxa-dot{width:8px;height:8px;border-radius:50%;background:currentColor;display:inline-block}",
".nxa-pill-running .nxa-dot{animation:nxa-pulse 1s infinite alternate}",
"@keyframes nxa-pulse{from{opacity:.35}to{opacity:1}}",
".nxa-msg{border:1px solid var(--nxa-line);border-radius:16px;padding:12px 14px;margin-bottom:10px;background:var(--nxa-panel2);overflow-wrap:anywhere}",
".nxa-msg-user{background:linear-gradient(135deg,rgba(109,75,216,.35),rgba(47,125,246,.25))}",
".nxa-msg-who{font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--nxa-muted);margin-bottom:6px}",
".nxa-msg p{margin:0 0 8px}.nxa-msg p:last-child{margin-bottom:0}",
".nxa-msg ul{margin:0 0 8px;padding-left:20px}",
".nxa-msg code{background:rgba(127,127,200,.22);padding:1px 5px;border-radius:6px;font-size:.92em}",
".nxa-codeblock{position:relative;background:var(--nxa-code);color:#e8ebff;border-radius:12px;padding:12px;overflow:auto;font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace}",
".nxa-codeblock code{background:none;padding:0}",
".nxa-codelang{position:absolute;top:6px;right:10px;font-size:11px;color:#a9aede}",
".nxa-steps{list-style:none;margin:0 0 12px;padding:0;border:1px solid var(--nxa-line);border-radius:14px;overflow:hidden}",
".nxa-step{display:flex;gap:10px;align-items:flex-start;padding:8px 12px;border-bottom:1px solid var(--nxa-line);font-size:13px;background:var(--nxa-panel2)}",
".nxa-step:last-child{border-bottom:0}",
".nxa-step-ic{width:22px;height:22px;flex:0 0 22px;border-radius:50%;display:grid;place-items:center;font-size:12px;border:1.5px solid var(--nxa-line);color:var(--nxa-muted)}",
".nxa-step-done .nxa-step-ic{border-color:var(--nxa-good);color:var(--nxa-good)}",
".nxa-step-active .nxa-step-ic{border-color:var(--nxa-gold);color:var(--nxa-gold);animation:nxa-pulse 1s infinite alternate}",
".nxa-step-error .nxa-step-ic{border-color:var(--nxa-bad);color:var(--nxa-bad)}",
".nxa-step small{color:var(--nxa-muted);display:block}",
".nxa-error{border:1px solid var(--nxa-bad);color:var(--nxa-bad);border-radius:14px;padding:12px;margin-bottom:10px;background:rgba(255,107,122,.08);overflow-wrap:anywhere}",
".nxa-note{border:1px solid var(--nxa-line);border-radius:14px;padding:10px 12px;margin-bottom:10px;font-size:13px;color:var(--nxa-muted);background:var(--nxa-panel2)}",
".nxa-proposal{border:1.5px solid var(--nxa-gold);border-radius:16px;padding:12px;margin-bottom:10px;background:var(--nxa-panel2)}",
".nxa-proposal h4{margin:0 0 4px;font-size:14px;overflow-wrap:anywhere}",
".nxa-proposal details{margin:8px 0}",
".nxa-proposal summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}",
".nxa-diff{font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;background:var(--nxa-code);color:#e8ebff;border-radius:10px;padding:8px;overflow:auto;max-height:320px}",
".nxa-diff-row{display:flex;gap:8px;white-space:pre}",
".nxa-diff-row span{flex:0 0 12px;text-align:center}",
".nxa-diff-add{background:rgba(47,206,143,.16)}",
".nxa-diff-del{background:rgba(255,107,122,.16)}",
".nxa-diff-ctx{opacity:.65}",
".nxa-composer{border-top:1px solid var(--nxa-line);padding:10px;background:var(--nxa-panel);position:relative}",
".nxa-composer-box{border:1.5px solid var(--nxa-line);border-radius:18px;background:var(--nxa-bg);padding:8px}",
".nxa-composer-box:focus-within{border-color:var(--nxa-accent)}",
".nxa-composer textarea{width:100%;border:0;background:transparent;resize:vertical;min-height:52px;max-height:180px;padding:6px;outline:none}",
".nxa-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}",
".nxa-chip{display:inline-flex;align-items:center;gap:4px;min-height:32px;padding:3px 6px 3px 10px;border-radius:999px;background:rgba(124,92,255,.22);border:1px solid var(--nxa-accent);font-size:12.5px;font-weight:700}",
".nxa-chip button{width:26px;height:26px;border-radius:50%;border:0;background:transparent;cursor:pointer;color:inherit;font-size:14px}",
".nxa-at-menu{position:absolute;left:10px;right:10px;bottom:calc(100% - 4px);max-height:300px;overflow:auto;background:var(--nxa-panel);border:1.5px solid var(--nxa-accent);border-radius:16px;box-shadow:0 18px 44px rgba(0,0,0,.45);z-index:30;padding:6px}",
".nxa-at-item{width:100%;display:flex;gap:10px;align-items:center;text-align:left;min-height:48px;padding:8px 10px;border:0;border-radius:12px;background:transparent;cursor:pointer}",
".nxa-at-item:hover,.nxa-at-item.sel{background:var(--nxa-panel2)}",
".nxa-at-item strong{flex:0 0 auto}.nxa-at-item span{color:var(--nxa-muted);font-size:12.5px}",
".nxa-at-kind{margin-left:auto;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--nxa-gold)}",
".nxa-suggest{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}",
".nxa-tabs{display:flex;gap:4px;overflow-x:auto;padding:6px 8px 0;border-bottom:1px solid var(--nxa-line);scrollbar-width:thin}",
".nxa-tab{display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:6px 6px 6px 12px;border:1px solid var(--nxa-line);border-bottom:0;border-radius:12px 12px 0 0;background:var(--nxa-panel2);cursor:pointer;white-space:nowrap;font-size:13px}",
".nxa-tab.on{background:var(--nxa-bg);border-color:var(--nxa-accent);font-weight:700}",
".nxa-tab .nxa-tab-x{width:30px;height:30px;border:0;border-radius:8px;background:transparent;cursor:pointer;color:inherit}",
".nxa-dirty{color:var(--nxa-gold);font-size:16px;line-height:1}",
".nxa-code-wrap{flex:1;min-height:0;display:grid;grid-template-columns:158px minmax(0,1fr)}",
".nxa-tree{border-right:1px solid var(--nxa-line);overflow:auto;padding:8px;background:var(--nxa-panel)}",
".nxa-tree-file{width:100%;display:flex;align-items:center;gap:6px;min-height:44px;padding:6px 8px;border:0;border-radius:10px;background:transparent;cursor:pointer;text-align:left;font-size:13px;overflow-wrap:anywhere}",
".nxa-tree-file:hover{background:var(--nxa-panel2)}",
".nxa-tree-file.on{background:rgba(124,92,255,.25);font-weight:700}",
".nxa-tree-folder{font-size:12px;font-weight:800;letter-spacing:.04em;color:var(--nxa-muted);padding:8px 8px 2px;overflow-wrap:anywhere}",
".nxa-editor-wrap{position:relative;min-height:0;display:flex;background:var(--nxa-code)}",
".nxa-gutter{flex:0 0 46px;overflow:hidden;padding:12px 8px 12px 0;text-align:right;color:#6f76a8;font:12.5px/1.55 ui-monospace,Menlo,Consolas,monospace;user-select:none}",
".nxa-editor{flex:1;min-width:0;border:0;outline:none;resize:none;background:transparent;color:#eef0ff;padding:12px;font:13px/1.55 ui-monospace,Menlo,Consolas,monospace;white-space:pre;overflow:auto}",
".nxa-editor.nxa-wrap{white-space:pre-wrap;overflow-wrap:anywhere}",
".nxa-preview{flex:1;min-height:0;width:100%;border:0;background:#fff}",
".nxa-console{flex:1;min-height:0;overflow:auto;background:var(--nxa-code);color:#dfe4ff;padding:12px;font:12.5px/1.6 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}",
".nxa-console .nxa-log-error{color:#ff8b96}.nxa-console .nxa-log-warn{color:#ffd166}.nxa-console .nxa-log-sys{color:#8f97c9}",
".nxa-mobile-nav{display:none}",
".nxa-modal-back{--nxa-panel:#171c3d;--nxa-panel2:#1e2450;--nxa-line:rgba(255,255,255,.13);--nxa-text:#f4f5ff;--nxa-muted:#a9aede;--nxa-accent:#7c5cff;--nxa-gold:#f5b921;--nxa-bad:#ff6b7a;--nxa-bg:#10142e;position:fixed;inset:0;background:rgba(6,8,24,.66);z-index:9999;display:grid;place-items:center;padding:16px;font:14px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif}",
".nxa-modal-back[data-theme=light]{--nxa-panel:#fff;--nxa-panel2:#eceefb;--nxa-line:rgba(20,26,60,.14);--nxa-text:#171c3d;--nxa-muted:#5b6285;--nxa-bg:#f4f5fb}",
".nxa-modal{background:var(--nxa-panel,#171c3d);color:var(--nxa-text,#f4f5ff);border:1px solid var(--nxa-line,rgba(255,255,255,.15));border-radius:20px;max-width:520px;width:100%;max-height:88vh;overflow:auto;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,.5)}",
".nxa-modal h3{margin:0 0 8px;font-size:18px}",
".nxa-modal .nxa-row{margin-top:16px;justify-content:flex-end}",
".nxa-field{margin-bottom:14px}.nxa-field label{display:block;font-weight:700;margin-bottom:6px}",
".nxa-field .nxa-muted{display:block;margin-top:4px}",
".nxa-check{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}",
".nxa-check input{width:22px;height:22px;flex:0 0 auto}",
".nxa-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:10000;background:#141a3c;color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:11px 18px;font-weight:600;box-shadow:0 14px 36px rgba(0,0,0,.45);max-width:92vw;text-align:center}",
"@media (max-width:1080px){.nxa-main{grid-template-columns:212px minmax(0,1fr) minmax(0,1fr)}}",
"@media (max-width:760px){.nxa-root{min-height:0}.nxa-main{grid-template-columns:minmax(0,1fr)}.nxa-pane{display:none;border-right:0}.nxa-pane.nxa-show{display:flex}.nxa-mobile-nav{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--nxa-line);background:var(--nxa-panel)}.nxa-mobile-nav button{min-height:56px;border:0;background:transparent;cursor:pointer;font-weight:700;color:var(--nxa-muted)}.nxa-mobile-nav button.on{color:var(--nxa-gold)}.nxa-code-wrap{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.nxa-tree{border-right:0;border-bottom:1px solid var(--nxa-line);max-height:132px}.nxa-model-status{display:none}.nxa-head h2{font-size:15px}}"
    ].join("\n");
    var st = document.createElement("style");
    st.id = "nxa-style";
    st.textContent = css;
    document.head.appendChild(st);
  }

  /* ---------------- the app ---------------- */
  function buildAgent(body) {
    injectStyle();
    var state = loadState();
    var drafts = {};            /* fileId -> unsaved editor text */
    var controllers = {};       /* taskId -> AbortController (parallel runs) */
    var followUpTaskId = null;
    var codeView = "code";      /* code | preview | console | diff */
    var mobilePane = "chat";    /* side | chat | code */
    var taskFilter = "", taskStatusFilter = "all", fileFilter = "";
    var consoleLogs = [];
    var modelInfo = { loading: true, error: "", canSelect: false, groups: [] };
    var modalQueue = [], modalOpen = false;
    var saveWarned = false, autosaveTimer = null, runSeq = 0;

    body.innerHTML =
    '<div class="nxa-root" data-theme="' + esc(state.settings.theme) + '">' +
      '<header class="nxa-head">' +
        '<div class="nxa-mark" aria-hidden="true">N</div>' +
        '<div><h2>Nexus Agent</h2><div class="nxa-sub" data-nxa="headSub">Agent projects &amp; tasks</div></div>' +
        '<div class="nxa-head-spacer"></div>' +
        '<div class="nxa-model-wrap">' +
          '<label class="nxa-sub" for="nxaModelSel">Model</label>' +
          '<select id="nxaModelSel" data-nxa="modelSel" aria-label="Agent model" disabled>' +
            '<option value="">Default</option></select>' +
          '<span class="nxa-model-status" data-nxa="modelStatus">Loading models…</span>' +
          '<button type="button" class="nxa-icon-btn" data-act="refresh-models" title="Refresh model list" aria-label="Refresh model list">↻</button>' +
        '</div>' +
        '<button type="button" class="nxa-icon-btn" data-act="limits" title="What Nexus Agent can and cannot do" aria-label="Limits">?</button>' +
        '<button type="button" class="nxa-icon-btn" data-act="settings" title="Settings" aria-label="Settings">⚙</button>' +
      '</header>' +
      '<div class="nxa-main">' +
        /* left: projects + tasks */
        '<aside class="nxa-pane" data-nxa="paneSide">' +
          '<div class="nxa-pane-head"><h3>Projects</h3>' +
            '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-primary" data-act="new-project">+ New</button></div>' +
          '<div class="nxa-scroll" style="flex:0 1 auto;max-height:38%">' +
            '<div data-nxa="projectList"></div>' +
            '<div class="nxa-row" data-nxa="projectActions"></div>' +
          '</div>' +
          '<div class="nxa-pane-head"><h3>Agent tasks</h3>' +
            '<button type="button" class="nxa-btn nxa-btn-sm" data-act="clear-finished" title="Clear finished tasks">Clear done</button></div>' +
          '<div style="padding:8px 10px 0;display:grid;gap:6px">' +
            '<input class="nxa-input" data-nxa="taskSearch" type="search" placeholder="Search task history…" aria-label="Search task history">' +
            '<select class="nxa-select" data-nxa="taskStatus" aria-label="Filter tasks by status">' +
              '<option value="all">All statuses</option><option value="running">Running</option>' +
              '<option value="done">Done</option><option value="error">Failed</option>' +
              '<option value="cancelled">Cancelled</option></select>' +
          '</div>' +
          '<div class="nxa-scroll" data-nxa="taskList"></div>' +
        '</aside>' +
        /* center: task detail + composer */
        '<section class="nxa-pane" data-nxa="paneChat">' +
          '<div class="nxa-pane-head"><h3 data-nxa="chatTitle">Task</h3>' +
            '<span data-nxa="chatHeadActions" class="nxa-row"></span></div>' +
          '<div class="nxa-scroll" data-nxa="chatScroll"></div>' +
          '<div class="nxa-composer">' +
            '<div class="nxa-at-menu" data-nxa="atMenu" hidden></div>' +
            '<div class="nxa-chips" data-nxa="chips"></div>' +
            '<div class="nxa-composer-box">' +
              '<textarea data-nxa="composer" rows="2" aria-label="Ask the agent" ' +
                'placeholder="Ask the agent to build, fix or explain…  Type @ for connectors &amp; skills"></textarea>' +
              '<div class="nxa-row">' +
                '<button type="button" class="nxa-btn nxa-btn-sm" data-act="at-open" title="Connectors and skills">@ Connect</button>' +
                '<button type="button" class="nxa-btn nxa-btn-sm" data-act="import-file" title="Import a file into this project">⇪ File</button>' +
                '<span class="nxa-muted" data-nxa="composerHint" style="flex:1">Enter sends · Shift+Enter new line · tasks run in parallel</span>' +
                '<button type="button" class="nxa-btn nxa-btn-primary" data-act="send">Run task ▸</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
        /* right: code workspace */
        '<section class="nxa-pane" data-nxa="paneCode">' +
          '<div class="nxa-pane-head"><h3>Workspace</h3>' +
            '<button type="button" class="nxa-btn nxa-btn-sm" data-act="view-code">Code</button>' +
            '<button type="button" class="nxa-btn nxa-btn-sm" data-act="view-preview">Preview</button>' +
            '<button type="button" class="nxa-btn nxa-btn-sm" data-act="view-console">Console</button>' +
            '<button type="button" class="nxa-btn nxa-btn-sm" data-act="view-diff">Diff</button></div>' +
          '<div data-nxa="codeArea" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>' +
        '</section>' +
      '</div>' +
      '<nav class="nxa-mobile-nav" aria-label="Nexus Agent sections">' +
        '<button type="button" data-act="pane-side">Projects</button>' +
        '<button type="button" data-act="pane-chat">Agent</button>' +
        '<button type="button" data-act="pane-code">Code</button>' +
        '<button type="button" data-act="settings">Settings</button>' +
      '</nav>' +
      '<input type="file" data-nxa="fileInput" hidden multiple>' +
      '<input type="file" data-nxa="projectInput" hidden accept=".json,application/json">' +
    '</div>';

    var root = body.querySelector(".nxa-root");
    function q(sel) { return root.querySelector(sel); }
    function qa(sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

    function project() {
      return state.projects.filter(function (p) { return p.id === state.activeProjectId; })[0]
        || state.projects[0];
    }
    function fileById(p, id) {
      return p.files.filter(function (f) { return f.id === id; })[0] || null;
    }
    function fileByPath(p, path) {
      path = cleanPath(path).toLowerCase();
      return p.files.filter(function (f) { return f.path.toLowerCase() === path; })[0] || null;
    }
    function taskById(p, id) {
      return p.tasks.filter(function (t) { return t.id === id; })[0] || null;
    }
    function selectedTask() {
      var p = project();
      return taskById(p, p.selectedTaskId) || p.tasks[0] || null;
    }
    function save() {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } catch (e) {
        if (!saveWarned) {
          saveWarned = true;
          toast("Browser storage is full — changes may not survive a reload. Export the project from Settings.");
        }
      }
    }
    var toastTimer = null;
    function toast(msg) {
      var old = document.querySelector(".nxa-toast");
      if (old) old.remove();
      var el = document.createElement("div");
      el.className = "nxa-toast"; el.textContent = msg;
      document.body.appendChild(el);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.remove(); }, 3600);
    }
    function download(name, text, type) {
      var blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    }

    /* ---------- approvals / prompts (queued modals) ---------- */
    function openModal(build) {
      return new Promise(function (resolve) {
        modalQueue.push({ build: build, resolve: resolve });
        pumpModal();
      });
    }
    function pumpModal() {
      if (modalOpen || !modalQueue.length) return;
      modalOpen = true;
      var job = modalQueue.shift();
      var back = document.createElement("div");
      back.className = "nxa-modal-back";
      back.setAttribute("data-theme", state.settings.theme);
      back.innerHTML = '<div class="nxa-modal" role="dialog" aria-modal="true"></div>';
      var box = back.querySelector(".nxa-modal");
      document.body.appendChild(back);
      var done = false;
      function close(value) {
        if (done) return; done = true;
        back.remove(); modalOpen = false;
        job.resolve(value);
        pumpModal();
      }
      back.addEventListener("mousedown", function (e) { if (e.target === back) close(null); });
      back.addEventListener("keydown", function (e) { if (e.key === "Escape") close(null); });
      job.build(box, close);
      var first = box.querySelector("input,textarea,select,button");
      if (first) first.focus();
    }
    /* Approval gate for destructive actions. Resolves true/false. */
    function approve(title, bodyText, confirmLabel) {
      return openModal(function (box, close) {
        box.innerHTML = "<h3>" + esc(title) + "</h3><p>" + esc(bodyText) + "</p>" +
          '<div class="nxa-row">' +
          '<button type="button" class="nxa-btn" data-m="no">Cancel</button>' +
          '<button type="button" class="nxa-btn nxa-btn-danger" data-m="yes">' +
          esc(confirmLabel || "Yes, do it") + "</button></div>";
        box.querySelector('[data-m="no"]').addEventListener("click", function () { close(false); });
        box.querySelector('[data-m="yes"]').addEventListener("click", function () { close(true); });
      }).then(function (v) { return v === true; });
    }
    function promptText(title, label, initial, hint) {
      return openModal(function (box, close) {
        box.innerHTML = "<h3>" + esc(title) + "</h3>" +
          '<div class="nxa-field"><label>' + esc(label) +
          '<input class="nxa-input" data-m="input" value="' + esc(initial || "") + '"></label>' +
          (hint ? '<span class="nxa-muted">' + esc(hint) + "</span>" : "") + "</div>" +
          '<div class="nxa-row"><button type="button" class="nxa-btn" data-m="no">Cancel</button>' +
          '<button type="button" class="nxa-btn nxa-btn-primary" data-m="yes">Save</button></div>';
        var input = box.querySelector('[data-m="input"]');
        input.select();
        input.addEventListener("keydown", function (e) {
          if (e.key === "Enter") close(input.value.trim() || null);
        });
        box.querySelector('[data-m="no"]').addEventListener("click", function () { close(null); });
        box.querySelector('[data-m="yes"]').addEventListener("click", function () {
          close(input.value.trim() || null);
        });
      });
    }
    function infoModal(title, html) {
      return openModal(function (box, close) {
        box.innerHTML = "<h3>" + esc(title) + "</h3>" + html +
          '<div class="nxa-row"><button type="button" class="nxa-btn nxa-btn-primary" data-m="ok">Got it</button></div>';
        box.querySelector('[data-m="ok"]').addEventListener("click", function () { close(true); });
      });
    }

    /* ---------- renders ---------- */
    function renderHead() {
      var p = project();
      q('[data-nxa="headSub"]').textContent =
        p.name + " · " + p.files.length + " file(s) · " +
        p.tasks.filter(function (t) { return t.status === "running"; }).length + " running";
      qa(".nxa-mobile-nav button").forEach(function (b) {
        var act = b.getAttribute("data-act");
        b.classList.toggle("on", act === "pane-" + mobilePane);
      });
      q('[data-nxa="paneSide"]').classList.toggle("nxa-show", mobilePane === "side");
      q('[data-nxa="paneChat"]').classList.toggle("nxa-show", mobilePane === "chat");
      q('[data-nxa="paneCode"]').classList.toggle("nxa-show", mobilePane === "code");
    }
    function renderProjects() {
      var list = q('[data-nxa="projectList"]');
      if (!state.projects.length) {
        list.innerHTML = '<div class="nxa-empty"><strong>No projects</strong>Create one to start.</div>';
      } else {
        list.innerHTML = state.projects.map(function (p) {
          var running = p.tasks.filter(function (t) { return t.status === "running"; }).length;
          return '<button type="button" class="nxa-proj' +
            (p.id === state.activeProjectId ? " on" : "") + '" data-act="open-project" data-id="' +
            esc(p.id) + '"><strong>' + esc(p.name) + "</strong><span>" +
            esc(p.desc || "") + "</span><span>" + p.files.length + " files · " +
            p.tasks.length + " tasks" + (running ? " · " + running + " running" : "") +
            "</span></button>";
        }).join("");
      }
      q('[data-nxa="projectActions"]').innerHTML =
        '<button type="button" class="nxa-btn nxa-btn-sm" data-act="rename-project">Rename</button>' +
        '<button type="button" class="nxa-btn nxa-btn-sm" data-act="duplicate-project">Duplicate</button>' +
        '<button type="button" class="nxa-btn nxa-btn-sm" data-act="export-project">Export</button>' +
        '<button type="button" class="nxa-btn nxa-btn-sm" data-act="import-project">Import</button>' +
        '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-danger" data-act="delete-project">Delete</button>';
    }
    function statusPill(t) {
      var label = { queued: "Queued", running: "Running", done: "Done",
        error: "Failed", cancelled: "Cancelled" }[t.status] || t.status;
      return '<span class="nxa-pill nxa-pill-' + esc(t.status) +
        '"><span class="nxa-dot"></span>' + esc(label) + "</span>";
    }
    function renderTasks() {
      var p = project(), list = q('[data-nxa="taskList"]');
      var rows = p.tasks.filter(function (t) {
        if (taskStatusFilter !== "all" && t.status !== taskStatusFilter) return false;
        if (taskFilter && (t.title + " " + t.prompt).toLowerCase()
          .indexOf(taskFilter.toLowerCase()) < 0) return false;
        return true;
      });
      if (!p.tasks.length) {
        list.innerHTML = '<div class="nxa-empty"><strong>No agent tasks yet</strong>' +
          "Describe a job in the composer and press Run task. Several tasks can run at once.</div>";
        return;
      }
      if (!rows.length) {
        list.innerHTML = '<div class="nxa-empty"><strong>No matching tasks</strong>' +
          "Try a different search or status filter.</div>";
        return;
      }
      var sel = selectedTask();
      list.innerHTML = rows.map(function (t) {
        return '<button type="button" class="nxa-task' +
          (sel && sel.id === t.id ? " on" : "") + '" data-act="open-task" data-id="' +
          esc(t.id) + '"><strong>' + esc(t.title) + "</strong>" +
          '<span class="nxa-task-meta">' + statusPill(t) +
          "<span>" + esc(fmtTime(t.createdAt)) + "</span>" +
          (t.model ? "<span>" + esc(t.model) + "</span>" : "<span>Default model</span>") +
          "</span></button>";
      }).join("");
    }

    function stepIcon(s) {
      return { done: "✓", active: "…", error: "!", pending: "○" }[s.status] || "○";
    }
    function proposalHtml(p, t, prop) {
      var existing = fileByPath(p, prop.path);
      var kind = prop.action === "delete" ? "Delete file"
        : existing ? "Overwrite file" : "Create file";
      var status = prop.status === "applied" ? " · Applied ✓"
        : prop.status === "rejected" ? " · Rejected" : "";
      var diff = prop.action === "delete"
        ? diffHtml(existing ? existing.content : "", "")
        : diffHtml(existing ? existing.content : "", prop.content || "");
      return '<div class="nxa-proposal"><h4>' + esc(kind) + ": " + esc(prop.path) +
        esc(status) + "</h4>" +
        '<p class="nxa-muted">Proposed by the agent. Nothing changes until you approve.</p>' +
        "<details><summary>Show diff</summary>" + diff + "</details>" +
        (prop.status === "pending"
          ? '<div class="nxa-row">' +
            '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-gold" data-act="apply-proposal" data-task="' +
            esc(t.id) + '" data-id="' + esc(prop.id) + '">Approve &amp; apply</button>' +
            '<button type="button" class="nxa-btn nxa-btn-sm" data-act="reject-proposal" data-task="' +
            esc(t.id) + '" data-id="' + esc(prop.id) + '">Reject</button></div>'
          : "") +
        "</div>";
    }
    function renderDetail(keepScroll) {
      var p = project(), t = selectedTask();
      var scroll = q('[data-nxa="chatScroll"]');
      var prevTop = scroll.scrollTop;
      q('[data-nxa="chatTitle"]').textContent = t ? "Task" : "Agent";
      q('[data-nxa="chatHeadActions"]').innerHTML = t
        ? (t.status === "running"
            ? '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-danger" data-act="cancel-task" data-id="' + esc(t.id) + '">■ Cancel</button>' : "") +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="follow-up" data-id="' + esc(t.id) + '">Follow up</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="delete-task" data-id="' + esc(t.id) + '">Delete</button>'
        : "";
      if (!t) {
        scroll.innerHTML =
          '<div class="nxa-note"><strong>How Nexus Agent works.</strong> ' +
          "Pick a project, describe a job, and the agent works with that project's " +
          "browser-local files. It can propose file edits — you approve each one " +
          "before anything changes. Run several tasks in parallel and watch their " +
          "plan timelines here.</div>" +
          '<div class="nxa-suggest">' +
          ["Build a small landing page in index.html @preview",
           "Review my files and list problems @review @files",
           "Explain what app.js does @code",
           "What is in the news today? @news"].map(function (s) {
            return '<button type="button" class="nxa-btn nxa-btn-sm" data-act="suggest" data-text="' +
              esc(s) + '">' + esc(s) + "</button>";
          }).join("") + "</div>" +
          '<div class="nxa-empty"><strong>No task selected</strong>' +
          "Your finished and running tasks stay in history on the left.</div>";
        return;
      }
      var html = '<div class="nxa-row" style="margin-bottom:8px">' + statusPill(t) +
        '<span class="nxa-muted">' + esc(fmtTime(t.createdAt)) +
        (t.model ? " · " + esc(t.model) : " · Default model") +
        (t.tokens && t.tokens.length ? " · " + t.tokens.map(function (x) {
          return "@" + esc(x); }).join(" ") : "") + "</span></div>";
      if (t.steps && t.steps.length) {
        html += '<ol class="nxa-steps" aria-label="Plan and steps">' + t.steps.map(function (s) {
          return '<li class="nxa-step nxa-step-' + esc(s.status) + '">' +
            '<span class="nxa-step-ic">' + stepIcon(s) + "</span><span>" +
            esc(s.label) + (s.detail ? "<small>" + esc(s.detail) + "</small>" : "") +
            (s.at ? "<small>" + esc(fmtClock(s.at)) + "</small>" : "") + "</span></li>";
        }).join("") + "</ol>";
      }
      (t.messages || []).forEach(function (m) {
        html += '<div class="nxa-msg' + (m.role === "user" ? " nxa-msg-user" : "") + '">' +
          '<div class="nxa-msg-who">' + (m.role === "user" ? "You" : "Nexus Agent") + "</div>" +
          renderMd(m.content) + "</div>";
      });
      if (t.status === "running") {
        html += '<div class="nxa-msg"><div class="nxa-msg-who">Nexus Agent · working…</div>' +
          '<div data-nxa="liveOut">' +
          (t.output ? renderMd(t.output) : '<p class="nxa-muted">Waiting for the model…</p>') +
          "</div></div>";
      }
      (t.proposals || []).forEach(function (prop) { html += proposalHtml(p, t, prop); });
      if ((t.proposals || []).some(function (x) { return x.status === "pending"; })) {
        html += '<div class="nxa-row" style="margin-bottom:10px">' +
          '<button type="button" class="nxa-btn nxa-btn-gold" data-act="apply-all-proposals" data-task="' +
          esc(t.id) + '">Approve &amp; apply all pending edits</button></div>';
      }
      if (t.status === "error") {
        html += '<div class="nxa-error"><strong>Task failed.</strong> ' + esc(t.error || "Unknown error.") +
          '<div class="nxa-row" style="margin-top:8px">' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="retry-task" data-id="' +
          esc(t.id) + '">↻ Retry task</button></div></div>';
      }
      if (t.status === "cancelled") {
        html += '<div class="nxa-note">This task was cancelled. Any partial reply above was kept; ' +
          "no file edits were applied from it unless you approved them.</div>" +
          '<div class="nxa-row"><button type="button" class="nxa-btn nxa-btn-sm" data-act="retry-task" data-id="' +
          esc(t.id) + '">↻ Run again</button></div>';
      }
      if (t.notice) html += '<div class="nxa-note">' + esc(t.notice) + "</div>";
      scroll.innerHTML = html;
      scroll.scrollTop = keepScroll ? prevTop : scroll.scrollHeight;
    }
    function renderChips() {
      var text = q('[data-nxa="composer"]').value;
      var tokens = parseTokens(text);
      var p = project();
      var chips = tokens.map(function (tok) {
        var known = AT_ITEMS.some(function (i) { return i.token === tok.toLowerCase(); }) ||
          /^file:/i.test(tok);
        return '<span class="nxa-chip" title="' + (known
          ? "This token changes what the agent receives"
          : "Unknown token — it will be ignored and noted on the task") + '">@' + esc(tok) +
          (known ? "" : " (?)") +
          '<button type="button" data-act="remove-token" data-token="' + esc(tok) +
          '" aria-label="Remove @' + esc(tok) + '">×</button></span>';
      });
      if (followUpTaskId) {
        var t = taskById(p, followUpTaskId);
        chips.unshift('<span class="nxa-chip">↩ Follow-up: ' + esc(t ? t.title : "task") +
          '<button type="button" data-act="clear-follow-up" aria-label="Stop following up">×</button></span>');
      }
      q('[data-nxa="chips"]').innerHTML = chips.join("");
      q('[data-nxa="composerHint"]').textContent = followUpTaskId
        ? "Sending continues the selected task · Enter sends"
        : "Enter sends · Shift+Enter new line · tasks run in parallel";
    }

    /* ---------- code workspace ---------- */
    function activeFile() {
      var p = project();
      return fileById(p, p.activeFileId) || p.files[0] || null;
    }
    function editorText(f) {
      return f && Object.prototype.hasOwnProperty.call(drafts, f.id)
        ? drafts[f.id] : (f ? f.content : "");
    }
    function isDirty(f) { return !!f && editorText(f) !== f.content; }
    function treeHtml(p) {
      var files = p.files.filter(function (f) {
        return !fileFilter || f.path.toLowerCase().indexOf(fileFilter.toLowerCase()) >= 0;
      }).slice().sort(function (a, b) { return a.path.localeCompare(b.path); });
      if (!p.files.length)
        return '<div class="nxa-empty"><strong>No files</strong>Create or import one.</div>';
      if (!files.length)
        return '<div class="nxa-empty"><strong>No matching files</strong>Clear the file search.</div>';
      var out = "", lastFolder = null;
      files.forEach(function (f) {
        var slash = f.path.lastIndexOf("/");
        var folder = slash >= 0 ? f.path.slice(0, slash) : "";
        if (folder !== lastFolder) {
          lastFolder = folder;
          if (folder) out += '<div class="nxa-tree-folder">▸ ' + esc(folder) + "/</div>";
        }
        var depth = folder ? folder.split("/").length : 0;
        out += '<button type="button" class="nxa-tree-file' +
          (p.activeFileId === f.id ? " on" : "") + '" style="padding-left:' +
          (8 + depth * 14) + 'px" data-act="open-file" data-id="' + esc(f.id) +
          '" title="' + esc(f.path) + '"><span aria-hidden="true">' +
          ({ html: "🌐", css: "🎨", js: "⚡", json: "{}", md: "📝" }[extOf(f.path)] || "📄") +
          "</span><span>" + esc(slash >= 0 ? f.path.slice(slash + 1) : f.path) +
          (isDirty(f) ? ' <span class="nxa-dirty">●</span>' : "") + "</span></button>";
      });
      return out;
    }
    function renderCode() {
      var p = project(), area = q('[data-nxa="codeArea"]'), f = activeFile();
      qa('[data-act^="view-"]').forEach(function (b) {
        b.classList.toggle("nxa-btn-primary",
          b.getAttribute("data-act") === "view-" + codeView);
      });
      if (codeView === "preview") {
        area.innerHTML =
          '<div class="nxa-pane-head"><span class="nxa-muted" style="flex:1">Sandboxed preview — ' +
          "page scripts cannot reach Nexus or your account.</span>" +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="reload-preview">↻ Reload</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="open-preview">Open in tab</button></div>' +
          '<iframe class="nxa-preview" data-nxa="previewFrame" title="Project preview" ' +
          'sandbox="allow-scripts"></iframe>';
        var frame = area.querySelector('[data-nxa="previewFrame"]');
        frame.srcdoc = buildPreviewDoc(p);
        return;
      }
      if (codeView === "console") {
        area.innerHTML =
          '<div class="nxa-pane-head"><span class="nxa-muted" style="flex:1">Run the active .js file ' +
          "in a sandbox (no Nexus/account access, 6s limit).</span>" +
          '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-primary" data-act="run-js">▶ Run JS</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="clear-console">Clear</button></div>' +
          '<div class="nxa-console" data-nxa="consoleOut">' +
          (consoleLogs.length ? consoleLogs.map(function (l) {
            return '<div class="nxa-log-' + esc(l.kind) + '">' + esc(l.text) + "</div>";
          }).join("") : '<div class="nxa-log-sys">Console is empty. Open a .js file and press Run JS.</div>') +
          "</div>";
        var out = area.querySelector('[data-nxa="consoleOut"]');
        out.scrollTop = out.scrollHeight;
        return;
      }
      if (codeView === "diff") {
        area.innerHTML =
          '<div class="nxa-pane-head"><span class="nxa-muted" style="flex:1">' +
          (f ? "Diff vs snapshot: " + esc(f.path) : "No file selected") + "</span>" +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="snapshot" ' +
          (f ? "" : "disabled") + '>Take snapshot</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="revert-snapshot" ' +
          (f ? "" : "disabled") + ">Revert to snapshot</button></div>" +
          '<div class="nxa-scroll">' + (f
            ? diffHtml(f.snapshot != null ? f.snapshot : f.content, editorText(f), 500)
            : '<div class="nxa-empty"><strong>No file</strong>Create a file first.</div>') +
          "</div>";
        return;
      }
      /* code view */
      var tabs = p.openTabs.map(function (id) { return fileById(p, id); }).filter(Boolean);
      area.innerHTML =
        '<div class="nxa-tabs" role="tablist">' + (tabs.length ? tabs.map(function (tf) {
          return '<span class="nxa-tab' + (f && tf.id === f.id ? " on" : "") +
            '" role="tab" data-act="open-file" data-id="' + esc(tf.id) + '" title="' + esc(tf.path) + '">' +
            esc(tf.path.split("/").pop()) + (isDirty(tf) ? ' <span class="nxa-dirty">●</span>' : "") +
            '<button type="button" class="nxa-tab-x" data-act="close-tab" data-id="' + esc(tf.id) +
            '" aria-label="Close tab ' + esc(tf.path) + '">×</button></span>';
        }).join("") : '<span class="nxa-muted" style="padding:10px">No open files</span>') + "</div>" +
        '<div class="nxa-pane-head">' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="new-file">+ File</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="import-file">⇪ Import</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-primary" data-act="save-file" ' +
            (f ? "" : "disabled") + ">Save" + (f && isDirty(f) ? " ●" : "") + "</button>" +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="rename-file" ' + (f ? "" : "disabled") + ">Rename</button>" +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="duplicate-file" ' + (f ? "" : "disabled") + ">Duplicate</button>" +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="download-file" ' + (f ? "" : "disabled") + ">Download</button>" +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-act="snapshot" ' + (f ? "" : "disabled") + ">Snapshot</button>" +
          '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-danger" data-act="delete-file" ' + (f ? "" : "disabled") + ">Delete</button>" +
        "</div>" +
        '<div class="nxa-code-wrap">' +
          '<div class="nxa-tree"><input class="nxa-input" data-nxa="fileSearch" type="search" ' +
            'placeholder="Filter files…" aria-label="Filter files" value="' + esc(fileFilter) +
            '" style="margin-bottom:6px">' + treeHtml(p) + "</div>" +
          (f
            ? '<div class="nxa-editor-wrap"><div class="nxa-gutter" data-nxa="gutter"></div>' +
              '<textarea class="nxa-editor' + (state.settings.wrap ? " nxa-wrap" : "") +
              '" data-nxa="editor" spellcheck="false" aria-label="Editor for ' + esc(f.path) +
              '" style="font-size:' + clamp(state.settings.fontSize, 11, 20) + 'px"></textarea></div>'
            : '<div class="nxa-scroll"><div class="nxa-empty"><strong>No file open</strong>' +
              "Create a file, import one, or ask the agent to propose one.</div></div>") +
        "</div>";
      var editor = area.querySelector('[data-nxa="editor"]');
      if (editor && f) {
        editor.value = editorText(f);
        updateGutter();
        editor.addEventListener("input", function () {
          drafts[f.id] = editor.value;
          updateGutter();
          if (state.settings.autosave) {
            clearTimeout(autosaveTimer);
            autosaveTimer = setTimeout(function () { saveFile(f, true); }, 700);
          }
        });
        editor.addEventListener("scroll", function () {
          var g = area.querySelector('[data-nxa="gutter"]');
          if (g) g.scrollTop = editor.scrollTop;
        });
        editor.addEventListener("keydown", function (e) {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault(); saveFile(f);
          } else if (e.key === "Tab") {
            e.preventDefault();
            var pad = " ".repeat(clamp(state.settings.tabSize, 2, 8));
            var s = editor.selectionStart;
            editor.setRangeText(pad, s, editor.selectionEnd, "end");
            editor.dispatchEvent(new Event("input"));
          }
        });
      }
      var fs = area.querySelector('[data-nxa="fileSearch"]');
      if (fs) fs.addEventListener("input", function () {
        fileFilter = fs.value;
        var pos = fs.selectionStart;
        renderCode();
        var next = q('[data-nxa="fileSearch"]');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
    }
    function updateGutter() {
      var editor = q('[data-nxa="editor"]'), g = q('[data-nxa="gutter"]');
      if (!editor || !g) return;
      var lines = editor.value.split("\n").length;
      var nums = [];
      for (var i = 1; i <= lines; i++) nums.push(i);
      g.textContent = nums.join("\n");
      g.scrollTop = editor.scrollTop;
    }
    function renderAll(keepScroll) {
      renderHead(); renderProjects(); renderTasks();
      renderDetail(keepScroll); renderChips(); renderCode();
    }

    /* ---------- preview & sandboxed run ---------- */
    function buildPreviewDoc(p) {
      var htmlFile = fileByPath(p, "index.html") ||
        p.files.filter(function (f) { return extOf(f.path) === "html"; })[0] || null;
      var cssFiles = p.files.filter(function (f) { return extOf(f.path) === "css"; });
      var jsFiles = p.files.filter(function (f) { return extOf(f.path) === "js"; });
      function text(f) { return editorText(f); }
      if (!htmlFile) {
        var f = activeFile();
        if (f && extOf(f.path) === "js") {
          return "<!DOCTYPE html><meta charset=utf-8><body style=\"font-family:system-ui\">" +
            "<p>Running " + esc(f.path) + " (open Console for output)</p><script>" +
            text(f).replace(/<\/script/gi, "<\\/script") + "</" + "script></body>";
        }
        return "<!DOCTYPE html><meta charset=utf-8><body style=\"font-family:system-ui;padding:20px\">" +
          "<h2>No HTML file yet</h2><p>Create <code>index.html</code> or ask the agent " +
          "to build a page with @preview.</p>" +
          (f ? "<pre>" + esc(text(f).slice(0, 4000)) + "</pre>" : "") + "</body>";
      }
      var doc = text(htmlFile);
      cssFiles.forEach(function (cf) {
        var base = cf.path.split("/").pop().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        var linkRe = new RegExp("<link[^>]+href=[\"'][^\"']*" + base + "[\"'][^>]*>", "i");
        var style = "<style>\n" + text(cf) + "\n</style>";
        doc = linkRe.test(doc) ? doc.replace(linkRe, style)
          : doc.replace(/<\/head>/i, style + "</head>");
        if (doc.indexOf(style) < 0) doc = style + doc;
      });
      jsFiles.forEach(function (jf) {
        var base = jf.path.split("/").pop().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        var scriptRe = new RegExp("<script[^>]+src=[\"'][^\"']*" + base + "[\"'][^>]*>\\s*</" + "script>", "i");
        var inline = "<script>\n" + text(jf).replace(/<\/script/gi, "<\\/script") + "\n</" + "script>";
        doc = scriptRe.test(doc) ? doc.replace(scriptRe, inline)
          : doc.replace(/<\/body>/i, inline + "</body>");
        if (doc.indexOf(inline) < 0) doc += inline;
      });
      return doc;
    }
    function logConsole(kind, text) {
      consoleLogs.push({ kind: kind, text: text });
      if (consoleLogs.length > 300) consoleLogs = consoleLogs.slice(-300);
      if (codeView === "console") renderCode();
    }
    function runJs() {
      var f = activeFile();
      if (!f || extOf(f.path) !== "js") {
        toast("Open a .js file first, then Run JS.");
        codeView = "code"; renderCode();
        return;
      }
      codeView = "console"; renderCode();
      var runId = "run-" + (++runSeq);
      logConsole("sys", "▶ Running " + f.path + " in a sandbox…");
      var frame = document.createElement("iframe");
      frame.setAttribute("sandbox", "allow-scripts");
      frame.style.display = "none";
      frame.title = "Sandboxed JS runner";
      var wrapper =
        "<script>(function(){" +
        "var send=function(kind,args){try{parent.postMessage({nxaRun:" +
        JSON.stringify(runId) + ",kind:kind,text:Array.prototype.map.call(args,function(a){" +
        "try{return typeof a==='string'?a:JSON.stringify(a)}catch(e){return String(a)}}).join(' ')},'*')}catch(e){}};" +
        "['log','info','warn','error'].forEach(function(k){var old=console[k];" +
        "console[k]=function(){send(k==='log'?'log':k,arguments);if(old)old.apply(console,arguments)}});" +
        "window.addEventListener('error',function(e){send('error',['Error: '+(e.message||e.error||'unknown')])});" +
        "window.addEventListener('unhandledrejection',function(e){send('error',['Unhandled rejection: '+String(e.reason&&e.reason.message||e.reason)])});" +
        "try{\n" + editorText(f).replace(/<\/script/gi, "<\\/script") + "\n" +
        "send('sys',['✓ Finished (synchronous part)']);" +
        "}catch(e){send('error',['Error: '+(e&&e.message||e)])}" +
        "setTimeout(function(){send('done',[])},50);" +
        "})();</" + "script>";
      frame.srcdoc = "<!DOCTYPE html><meta charset=utf-8><body>" + wrapper + "</body>";
      document.body.appendChild(frame);
      var finished = false;
      function onMsg(e) {
        if (e.source !== frame.contentWindow) return;
        var d = e.data || {};
        if (d.nxaRun !== runId) return;
        if (d.kind === "done") { finish(); return; }
        logConsole(d.kind || "log", String(d.text || ""));
      }
      function finish(timedOut) {
        if (finished) return; finished = true;
        window.removeEventListener("message", onMsg);
        frame.remove();
        if (timedOut) logConsole("error", "⏱ Stopped after 6 seconds (sandbox limit).");
      }
      window.addEventListener("message", onMsg);
      setTimeout(function () { finish(true); }, 6000);
    }

    /* ---------- file & project operations ---------- */
    function saveFile(f, quiet) {
      if (!f) return;
      f.content = editorText(f);
      delete drafts[f.id];
      f.updatedAt = nowIso();
      project().updatedAt = nowIso();
      save(); renderCode(); renderProjects();
      if (!quiet) toast("Saved " + f.path + " (in this browser)");
    }
    function openFile(id) {
      var p = project(), f = fileById(p, id);
      if (!f) return;
      p.activeFileId = id;
      if (p.openTabs.indexOf(id) < 0) p.openTabs.push(id);
      save(); renderCode();
    }
    async function newFile() {
      var p = project();
      var path = await promptText("New file", "File path",
        "untitled-" + (p.files.length + 1) + ".txt",
        "Use / for folders, e.g. src/app.js. The file is created in this browser only.");
      if (!path) return;
      path = cleanPath(path);
      if (!path) { toast("That file name is not usable."); return; }
      var existing = fileByPath(p, path);
      if (existing) {
        var ok = await approve("File already exists",
          path + " already exists in this project. Open it instead of overwriting it?",
          "Open existing file");
        if (ok) openFile(existing.id);
        return;
      }
      var f = { id: uid("file"), path: path, content: "", snapshot: "", updatedAt: nowIso() };
      p.files.push(f); p.updatedAt = nowIso();
      save(); openFile(f.id); renderProjects();
      toast("Created " + path);
    }
    async function deleteFile() {
      var p = project(), f = activeFile();
      if (!f) return;
      var ok = await approve("Delete file?",
        "Delete " + f.path + " from this project? This only affects this browser's copy and cannot be undone.",
        "Delete file");
      if (!ok) return;
      p.files = p.files.filter(function (x) { return x.id !== f.id; });
      p.openTabs = p.openTabs.filter(function (id) { return id !== f.id; });
      delete drafts[f.id];
      p.activeFileId = p.openTabs[0] || (p.files[0] && p.files[0].id) || null;
      p.updatedAt = nowIso();
      save(); renderAll(true);
      toast("Deleted " + f.path);
    }
    async function renameFile() {
      var p = project(), f = activeFile();
      if (!f) return;
      var path = await promptText("Rename file", "New path", f.path,
        "Use / to move it into a folder.");
      if (!path) return;
      path = cleanPath(path);
      if (!path || path === f.path) return;
      var clash = fileByPath(p, path);
      if (clash && clash.id !== f.id) {
        var ok = await approve("Overwrite existing file?",
          path + " already exists. Renaming will overwrite and delete that file's current content.",
          "Overwrite it");
        if (!ok) return;
        p.files = p.files.filter(function (x) { return x.id !== clash.id; });
        p.openTabs = p.openTabs.filter(function (id) { return id !== clash.id; });
        delete drafts[clash.id];
      }
      f.path = path; f.updatedAt = nowIso(); p.updatedAt = nowIso();
      save(); renderAll(true);
      toast("Renamed to " + path);
    }
    function importFiles(fileList) {
      var p = project();
      Array.prototype.slice.call(fileList || []).forEach(function (file) {
        if (file.size > MAX_FILE_CHARS) {
          toast(file.name + " is too large for browser storage (200 KB limit).");
          return;
        }
        var reader = new FileReader();
        reader.onload = async function () {
          var path = cleanPath(file.name) || "imported.txt";
          var content = String(reader.result || "");
          var existing = fileByPath(p, path);
          if (existing) {
            var ok = await approve("Overwrite existing file?",
              path + " already exists in this project. Importing will overwrite its content.",
              "Overwrite " + path);
            if (!ok) return;
            existing.content = content; existing.snapshot = content;
            existing.updatedAt = nowIso();
            delete drafts[existing.id];
            openFile(existing.id);
          } else {
            var f = { id: uid("file"), path: path, content: content,
              snapshot: content, updatedAt: nowIso() };
            p.files.push(f);
            openFile(f.id);
          }
          p.updatedAt = nowIso();
          save(); renderProjects();
          toast("Imported " + path);
        };
        reader.onerror = function () { toast("Could not read " + file.name + "."); };
        reader.readAsText(file);
      });
    }
    async function newProject() {
      var name = await promptText("New project", "Project name",
        "Project " + (state.projects.length + 1),
        "Projects and their files stay in this browser until you export them.");
      if (!name) return;
      var p = starterProject();
      p.name = name.slice(0, 80);
      p.desc = "Browser-local workspace.";
      state.projects.unshift(p);
      state.activeProjectId = p.id;
      followUpTaskId = null;
      save(); renderAll();
      toast("Created project " + p.name);
    }
    async function deleteProject() {
      var p = project();
      var running = p.tasks.filter(function (t) { return t.status === "running"; }).length;
      var ok = await approve("Delete project?",
        "Delete “" + p.name + "” with " + p.files.length + " file(s) and " +
        p.tasks.length + " task(s)" + (running ? " (" + running + " still running — they will be cancelled)" : "") +
        "? This only affects this browser and cannot be undone. Export first if you want a copy.",
        "Delete project");
      if (!ok) return;
      p.tasks.forEach(function (t) {
        if (controllers[t.id]) { controllers[t.id].abort(); delete controllers[t.id]; }
      });
      state.projects = state.projects.filter(function (x) { return x.id !== p.id; });
      if (!state.projects.length) state.projects.push(starterProject());
      state.activeProjectId = state.projects[0].id;
      followUpTaskId = null;
      save(); renderAll();
      toast("Deleted project " + p.name);
    }
    function exportProject(p) {
      download(p.name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() +
        ".nexus-agent.json",
        JSON.stringify({ kind: "nexus-agent-project", version: 1, project: p }, null, 2),
        "application/json");
      toast("Exported " + p.name + " as JSON");
    }
    function importProjectFile(file) {
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(String(reader.result || ""));
          var p = data && data.project ? data.project : data;
          if (!p || !Array.isArray(p.files)) throw new Error("not a project");
          p.id = uid("proj");
          p.name = String(p.name || "Imported project").slice(0, 80);
          p.desc = String(p.desc || "Imported project.");
          p.tasks = Array.isArray(p.tasks) ? p.tasks : [];
          p.files = p.files.filter(function (f) { return f && f.path; }).map(function (f) {
            return { id: uid("file"), path: cleanPath(f.path),
              content: String(f.content || "").slice(0, MAX_FILE_CHARS),
              snapshot: String(f.snapshot != null ? f.snapshot : f.content || ""),
              updatedAt: f.updatedAt || nowIso() };
          });
          p.openTabs = p.files.slice(0, 3).map(function (f) { return f.id; });
          p.activeFileId = p.files[0] ? p.files[0].id : null;
          p.selectedTaskId = null;
          p.createdAt = p.createdAt || nowIso(); p.updatedAt = nowIso();
          state.projects.unshift(p);
          state.activeProjectId = p.id;
          save(); renderAll();
          toast("Imported project " + p.name);
        } catch (e) {
          toast("That file is not a Nexus Agent project export.");
        }
      };
      reader.readAsText(file);
    }

    /* ---------- model picker ---------- */
    function renderModels() {
      var sel = q('[data-nxa="modelSel"]'), status = q('[data-nxa="modelStatus"]');
      if (modelInfo.loading) {
        sel.innerHTML = '<option value="">Default</option>';
        sel.disabled = true;
        status.textContent = "Loading models…";
        return;
      }
      if (modelInfo.error) {
        sel.innerHTML = '<option value="">Default</option>';
        sel.disabled = true;
        status.textContent = "Models unavailable — Default (↻ to retry)";
        return;
      }
      var html = '<option value="">Default</option>';
      modelInfo.groups.forEach(function (g) {
        if (g.id === "default") return;
        var chat = g.models.filter(function (m) { return m.chat; }).length;
        html += '<optgroup label="' + esc(g.label) + (g.models.length
          ? " — " + chat + " chat / " + g.models.length + " total" : " — unavailable") + '">';
        if (!g.models.length)
          html += '<option value="" disabled>' + esc(g.error || g.label + " models unavailable") + "</option>";
        g.models.forEach(function (m) {
          html += '<option value="' + esc(m.id) + '"' + (m.chat ? "" : " disabled") +
            (m.chat ? "" : ' title="Visible from your key, but not a chat model in Nexus"') +
            ">" + esc(m.label) + "</option>";
        });
        html += "</optgroup>";
      });
      sel.innerHTML = html;
      var available = modelInfo.canSelect && Array.prototype.some.call(sel.options,
        function (o) { return o.value === state.model && !o.disabled; });
      if (state.model && !available) state.model = "";
      sel.value = available ? state.model : "";
      sel.disabled = !modelInfo.canSelect;
      sel.title = modelInfo.canSelect
        ? "Pick any Gemini, OpenAI, Muse or Groq model your keys can access"
        : "Guests use Default — sign in to pick a model";
      status.textContent = modelInfo.canSelect
        ? modelInfo.groups.filter(function (g) { return g.id !== "default"; })
            .map(function (g) {
              return g.label + " " + g.models.filter(function (m) { return m.chat; }).length +
                "/" + g.models.length;
            }).join(" · ")
        : "Guest: Default only";
    }
    async function loadModels() {
      modelInfo = { loading: true, error: "", canSelect: false, groups: [] };
      renderModels();
      try {
        var res = await fetch("/api/ai/models", { credentials: "same-origin", cache: "no-store" });
        var data = await res.json().catch(function () { return {}; });
        if (!res.ok) throw new Error(data.error || "Model list failed (HTTP " + res.status + ")");
        var parsed = parseCatalog(data);
        modelInfo = { loading: false, error: "", canSelect: parsed.canSelect, groups: parsed.groups };
      } catch (e) {
        modelInfo = { loading: false, error: String(e && e.message || e),
          canSelect: false, groups: [] };
      }
      renderModels(); save();
    }

    /* ---------- agent execution ---------- */
    function setStep(t, idx, status, detail) {
      if (!t.steps[idx]) return;
      t.steps[idx].status = status;
      if (detail) t.steps[idx].detail = detail;
      t.steps[idx].at = nowIso();
    }
    function buildContext(p, tokens) {
      var lower = tokens.map(function (t) { return t.toLowerCase(); });
      var includeAll = lower.indexOf("files") >= 0;
      var includeNone = lower.indexOf("nofiles") >= 0;
      var wanted = tokens.filter(function (t) { return /^file:/i.test(t); })
        .map(function (t) { return t.slice(5).toLowerCase(); });
      var budget = clamp(Number(state.settings.maxContext) || 60000, 4000, 200000);
      var chosen = [];
      if (!includeNone) {
        var ordered = p.files.slice().sort(function (a, b) {
          function rank(f) {
            if (wanted.indexOf(f.path.toLowerCase()) >= 0) return 0;
            if (f.id === p.activeFileId) return 1;
            return 2;
          }
          return rank(a) - rank(b) || a.path.localeCompare(b.path);
        });
        ordered.forEach(function (f) {
          var must = includeAll || wanted.indexOf(f.path.toLowerCase()) >= 0 ||
            f.id === p.activeFileId;
          if (!must && !state.settings.includeFiles) return;
          chosen.push(f);
        });
      }
      var used = 0, parts = [], included = [], truncated = [];
      chosen.forEach(function (f) {
        var text = editorText(f);
        var room = budget - used;
        if (room <= 0) { truncated.push(f.path); return; }
        var slice = text.slice(0, room);
        used += slice.length;
        included.push(f.path);
        if (slice.length < text.length) truncated.push(f.path);
        parts.push("--- " + f.path + (slice.length < text.length ? " (truncated)" : "") +
          " ---\n" + slice);
      });
      var tree = p.files.map(function (f) { return f.path; }).sort().join("\n") || "(no files)";
      return {
        text: "Project: " + p.name + "\nFile tree:\n" + tree +
          (parts.length ? "\n\nProject files:\n" + parts.join("\n\n")
            : "\n\n(No project file contents were sent with this run.)"),
        included: included, truncated: truncated
      };
    }
    function parseProposals(text) {
      var out = [];
      var re = /```(?:nexus-edits|json)\s*\n?([\s\S]*?)```/g, m;
      while ((m = re.exec(String(text || "")))) {
        var data = null;
        try { data = JSON.parse(m[1].trim()); } catch (e) { continue; }
        var edits = Array.isArray(data) ? data : (data && data.edits);
        if (!Array.isArray(edits)) continue;
        edits.forEach(function (e) {
          if (!e || typeof e !== "object") return;
          var path = cleanPath(e.path || e.file || "");
          if (!path) return;
          var action = e.action === "delete" ? "delete"
            : (e.action === "create" ? "create" : "update");
          if (action !== "delete" && typeof e.content !== "string") return;
          out.push({ id: uid("edit"), path: path, action: action,
            content: action === "delete" ? "" : String(e.content).slice(0, MAX_FILE_CHARS),
            status: "pending" });
        });
      }
      return out;
    }
    async function applyProposal(p, t, prop, skipApproval) {
      var existing = fileByPath(p, prop.path);
      if (!skipApproval && (prop.action === "delete" || existing)) {
        var ok = await approve(
          prop.action === "delete" ? "Approve deleting a file?" : "Approve overwriting a file?",
          (prop.action === "delete"
            ? "The agent proposed deleting " + prop.path + "."
            : "The agent proposed replacing the full content of " + prop.path + ".") +
          " A snapshot of the current content is kept for Diff/Revert.",
          prop.action === "delete" ? "Delete " + prop.path : "Overwrite " + prop.path);
        if (!ok) return false;
      }
      if (prop.action === "delete") {
        if (existing) {
          p.files = p.files.filter(function (x) { return x.id !== existing.id; });
          p.openTabs = p.openTabs.filter(function (id) { return id !== existing.id; });
          delete drafts[existing.id];
          if (p.activeFileId === existing.id)
            p.activeFileId = p.openTabs[0] || (p.files[0] && p.files[0].id) || null;
        }
      } else if (existing) {
        existing.snapshot = existing.content;
        existing.content = prop.content;
        existing.updatedAt = nowIso();
        delete drafts[existing.id];
        p.activeFileId = existing.id;
        if (p.openTabs.indexOf(existing.id) < 0) p.openTabs.push(existing.id);
      } else {
        var f = { id: uid("file"), path: prop.path, content: prop.content,
          snapshot: "", updatedAt: nowIso() };
        p.files.push(f);
        p.activeFileId = f.id;
        if (p.openTabs.indexOf(f.id) < 0) p.openTabs.push(f.id);
      }
      prop.status = "applied";
      p.updatedAt = nowIso();
      save(); renderAll(true);
      toast("Applied edit: " + prop.path);
      return true;
    }
    async function runTask(p, t, promptText) {
      var tokens = parseTokens(promptText);
      var lower = tokens.map(function (x) { return x.toLowerCase(); });
      var known = AT_ITEMS.map(function (i) { return i.token; });
      var unknown = tokens.filter(function (x) {
        return known.indexOf(x.toLowerCase()) < 0 && !/^file:/i.test(x);
      });
      t.status = "running"; t.error = ""; t.output = ""; t.notice = "";
      t.startedAt = nowIso(); t.endedAt = null;
      t.model = modelInfo.canSelect ? validModel(state.model) : "";
      t.tokens = tokens;
      t.steps = [
        { label: "Queued", status: "done", at: nowIso() },
        { label: "Gather project context", status: "active", at: nowIso() },
        { label: "Contact Nexus AI" + (t.model ? " (" + t.model + ")" : " (Default)"),
          status: "pending" },
        { label: "Stream the reply", status: "pending" },
        { label: "Check for proposed file edits", status: "pending" },
        { label: "Finish", status: "pending" }
      ];
      p.selectedTaskId = t.id;
      save(); renderAll();

      var ctx = buildContext(p, tokens);
      setStep(t, 1, "done",
        ctx.included.length ? "Sent " + ctx.included.length + " file(s): " +
          ctx.included.slice(0, 6).join(", ") +
          (ctx.truncated.length ? " · truncated: " + ctx.truncated.join(", ") : "")
          : "No file contents sent" +
            (lower.indexOf("nofiles") >= 0 ? " (@nofiles)" : ""));
      if (unknown.length)
        t.notice = "Ignored unknown token(s): " +
          unknown.map(function (x) { return "@" + x; }).join(", ") +
          ". Use @ to pick a real connector or skill.";
      setStep(t, 2, "active",
        (lower.indexOf("web") >= 0 || lower.indexOf("news") >= 0 || state.settings.liveSearch)
          ? "Live search on" : "Live search off");
      save(); renderTasks(); renderDetail(true); renderHead();

      var skillNotes = lower.map(function (x) { return SKILL_NOTES[x]; }).filter(Boolean);
      var instructions = [
        "You are Nexus Agent, working inside the user's Nexus project workspace.",
        "Be concrete and honest about limits: you cannot control the user's PC, " +
          "browser, or Google account from here, and you must not claim you did.",
        "If the task needs file changes, explain briefly, then end with exactly one " +
          "fenced block labelled nexus-edits containing JSON like " +
          "{\"edits\":[{\"path\":\"index.html\",\"action\":\"update\",\"content\":\"<full new file content>\"}]}. " +
          "Use action \"create\" for new files, \"update\" to replace a whole file, " +
          "\"delete\" (no content) to remove one. Always send full file content, never a diff. " +
          "Edits are only applied after the user approves them, so say they are proposals.",
        "If no file change is needed, do not include a nexus-edits block."
      ].concat(skillNotes).join("\n");

      var history = (t.messages || []).slice(-12).map(function (m) {
        return { role: m.role, content: m.content };
      });
      /* Attach context to the newest user message only. */
      for (var i = history.length - 1; i >= 0; i--) {
        if (history[i].role === "user") {
          history[i] = { role: "user",
            content: history[i].content + "\n\n" + ctx.text };
          break;
        }
      }
      var ctrl = ("AbortController" in window) ? new AbortController() : null;
      if (ctrl) controllers[t.id] = ctrl;
      var acc = "", meta = {};
      try {
        var res = await fetch("/api/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify({
            messages: history,
            persona: "coder",
            model: t.model || undefined,
            live_search: !!(lower.indexOf("web") >= 0 ||
              lower.indexOf("news") >= 0 || state.settings.liveSearch),
            instructions: instructions,
            intelligence: "super"
          })
        });
        if (!res.ok) {
          var errData = await res.json().catch(function () { return {}; });
          throw new Error(errData.error ||
            "Nexus AI failed (HTTP " + res.status + "). Nothing was changed.");
        }
        setStep(t, 2, "done"); setStep(t, 3, "active");
        renderDetail(true);
        function handleLine(line) {
          if (!line.trim()) return;
          var o;
          try { o = JSON.parse(line); } catch (e) { return; }
          if (o.error) throw new Error(typeof o.error === "string"
            ? o.error : (o.error.message || "Nexus AI failed."));
          if (o.model) meta.model = o.model;
          if (o.notice) meta.notice = o.notice;
          if (o.sources) meta.sources = o.sources;
          if (o.content) {
            acc += o.content;
            t.output = acc;
            var live = q('[data-nxa="liveOut"]');
            if (live && selectedTask() && selectedTask().id === t.id) {
              live.innerHTML = renderMd(acc);
              var sc = q('[data-nxa="chatScroll"]');
              sc.scrollTop = sc.scrollHeight;
            }
          }
        }
        if (res.body && res.body.getReader) {
          var reader = res.body.getReader(), dec = new TextDecoder(), buf = "";
          for (;;) {
            var chunk = await reader.read();
            if (chunk.done) break;
            buf += dec.decode(chunk.value, { stream: true });
            var lines = buf.split("\n");
            buf = lines.pop() || "";
            lines.forEach(handleLine);
          }
          handleLine(buf);
        } else {
          var text = await res.text();
          var parsedJson = null;
          try { parsedJson = JSON.parse(text); } catch (e) {}
          if (parsedJson && typeof parsedJson.content === "string") acc = parsedJson.content;
          else text.split("\n").forEach(handleLine);
          if (!acc && text.trim() && !parsedJson) acc = text;
        }
        if (!acc.trim())
          throw new Error("Nexus AI returned an empty reply. Nothing was changed — retry the task.");
        setStep(t, 3, "done", acc.length + " characters received");
        setStep(t, 4, "active");
        var proposals = parseProposals(acc);
        t.proposals = (t.proposals || []).concat(proposals);
        setStep(t, 4, "done", proposals.length
          ? proposals.length + " edit(s) proposed — waiting for your approval"
          : "No file edits proposed");
        t.messages.push({ role: "assistant", content: acc, at: nowIso() });
        t.output = "";
        if (meta.model) t.model = meta.model;
        if (meta.notice) t.notice = (t.notice ? t.notice + " " : "") + meta.notice;
        if (meta.sources && meta.sources.length)
          t.notice = (t.notice ? t.notice + " " : "") + "Sources: " +
            meta.sources.map(function (s) { return s.domain || s.url || ""; })
              .filter(Boolean).slice(0, 5).join(", ");
        t.status = "done"; t.endedAt = nowIso();
        setStep(t, 5, "done", proposals.length
          ? "Done — approve edits above to apply them" : "Done");
      } catch (e) {
        t.endedAt = nowIso();
        if (e && e.name === "AbortError") {
          t.status = "cancelled";
          if (acc.trim()) t.messages.push({ role: "assistant",
            content: acc + "\n\n_(cancelled — partial reply)_", at: nowIso() });
          t.output = "";
          t.steps.forEach(function (s) { if (s.status === "active") s.status = "error"; });
          setStep(t, 5, "error", "Cancelled by you");
        } else {
          t.status = "error";
          t.error = String(e && e.message || e || "Nexus AI failed.") +
            " No file edits were applied.";
          if (acc.trim()) t.messages.push({ role: "assistant",
            content: acc + "\n\n_(reply cut off by an error)_", at: nowIso() });
          t.output = "";
          t.steps.forEach(function (s) { if (s.status === "active") s.status = "error"; });
          setStep(t, 5, "error", "Failed — retry is available");
        }
      } finally {
        delete controllers[t.id];
        p.updatedAt = nowIso();
        save(); renderAll(true);
      }
    }
    function sendTask() {
      var composer = q('[data-nxa="composer"]');
      var text = composer.value.trim();
      if (!text) { toast("Describe the task first."); composer.focus(); return; }
      var p = project();
      var t = followUpTaskId ? taskById(p, followUpTaskId) : null;
      if (t && t.status === "running") {
        toast("That task is still running — cancel it or start a new task.");
        return;
      }
      if (!t) {
        t = { id: uid("task"), title: text.replace(/@\S+/g, "").trim().slice(0, 90) || "Agent task",
          prompt: text, status: "queued", createdAt: nowIso(), messages: [],
          proposals: [], steps: [], tokens: [], model: "", output: "", error: "" };
        p.tasks.unshift(t);
      }
      t.messages.push({ role: "user", content: text, at: nowIso() });
      t.prompt = text;
      p.selectedTaskId = t.id;
      composer.value = "";
      hideAtMenu();
      mobilePane = "chat";
      save(); renderAll();
      runTask(p, t, text);   /* not awaited: tasks run in parallel */
    }

    /* ---------- settings & limits ---------- */
    function showLimits() {
      infoModal("What Nexus Agent can and cannot do",
        "<p><strong>It can:</strong> keep projects and files in this browser, " +
        "run several agent tasks in parallel with Nexus AI, use live web/news " +
        "search with @web / @news, propose file edits for your approval, " +
        "preview pages in a sandbox, and run JavaScript in a sandbox with " +
        "console output.</p>" +
        "<p><strong>It cannot:</strong> control your PC, open your real files, " +
        "or use your Google account. That needs the Nexus companion on your " +
        "computer and/or signing in — this widget has neither, so it will " +
        "never claim to have done those things.</p>" +
        "<p>Guests use the Default model. Sign in to pick a specific Gemini, " +
        "OpenAI, Muse or Groq model your keys can access. Projects live in " +
        "this browser's storage — export a project from Settings to keep a copy.</p>");
    }
    function showSettings() {
      var s = state.settings;
      openModal(function (box, close) {
        box.innerHTML = "<h3>Nexus Agent settings</h3>" +
          '<div class="nxa-field"><label>Theme<select class="nxa-select" data-s="theme">' +
          '<option value="dark"' + (s.theme === "dark" ? " selected" : "") + ">Dark</option>" +
          '<option value="light"' + (s.theme === "light" ? " selected" : "") + ">Light</option>" +
          "</select></label></div>" +
          '<div class="nxa-field"><label>Editor font size (' + s.fontSize + 'px)' +
          '<input class="nxa-input" type="range" min="11" max="20" step="1" data-s="fontSize" value="' +
          s.fontSize + '"></label></div>' +
          '<div class="nxa-field"><label>Tab size<select class="nxa-select" data-s="tabSize">' +
          [2, 4, 8].map(function (n) {
            return '<option value="' + n + '"' + (s.tabSize === n ? " selected" : "") + ">" + n + " spaces</option>";
          }).join("") + "</select></label></div>" +
          '<label class="nxa-check"><input type="checkbox" data-s="wrap"' +
          (s.wrap ? " checked" : "") + "> Wrap long lines in the editor</label>" +
          '<label class="nxa-check"><input type="checkbox" data-s="autosave"' +
          (s.autosave ? " checked" : "") + "> Autosave files while typing</label>" +
          '<label class="nxa-check"><input type="checkbox" data-s="includeFiles"' +
          (s.includeFiles ? " checked" : "") + "> Send project files as agent context by default (@nofiles overrides)</label>" +
          '<label class="nxa-check"><input type="checkbox" data-s="liveSearch"' +
          (s.liveSearch ? " checked" : "") + "> Live web search on every task (@web / @news also turn it on)</label>" +
          '<div class="nxa-field" style="margin-top:10px"><label>File context limit per run' +
          '<select class="nxa-select" data-s="maxContext">' +
          [[20000, "20k characters (fast)"], [60000, "60k characters"],
           [120000, "120k characters"], [200000, "200k characters (slow)"]].map(function (o) {
            return '<option value="' + o[0] + '"' +
              (s.maxContext === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
          }).join("") + "</select>" +
          '<span class="nxa-muted">Bigger context can be slower and may hit model limits.</span></label></div>' +
          '<div class="nxa-note">Approvals are always required before the agent\'s ' +
          "edits overwrite or delete a file, and before deletes/clears here. " +
          "That safety step cannot be turned off.</div>" +
          '<div class="nxa-row" style="justify-content:flex-start">' +
          '<button type="button" class="nxa-btn nxa-btn-sm" data-s="export">Export project</button>' +
          '<button type="button" class="nxa-btn nxa-btn-sm nxa-btn-danger" data-s="wipe">Clear all Nexus Agent data</button></div>' +
          '<div class="nxa-row"><button type="button" class="nxa-btn nxa-btn-primary" data-s="done">Done</button></div>';
        function bind(name, fn) {
          var el = box.querySelector('[data-s="' + name + '"]');
          el.addEventListener("change", function () { fn(el); save(); });
          el.addEventListener("input", function () { fn(el); save(); });
        }
        bind("theme", function (el) {
          s.theme = el.value; root.setAttribute("data-theme", s.theme);
        });
        bind("fontSize", function (el) { s.fontSize = clamp(Number(el.value) || 14, 11, 20); });
        bind("tabSize", function (el) { s.tabSize = clamp(Number(el.value) || 2, 2, 8); });
        bind("wrap", function (el) { s.wrap = el.checked; });
        bind("autosave", function (el) { s.autosave = el.checked; });
        bind("includeFiles", function (el) { s.includeFiles = el.checked; });
        bind("liveSearch", function (el) { s.liveSearch = el.checked; });
        bind("maxContext", function (el) { s.maxContext = Number(el.value) || 60000; });
        box.querySelector('[data-s="export"]').addEventListener("click", function () {
          exportProject(project());
        });
        box.querySelector('[data-s="wipe"]').addEventListener("click", async function () {
          close(true);
          var ok = await approve("Clear all Nexus Agent data?",
            "This deletes every Nexus Agent project, file, task and setting stored in this browser. Export projects first if you want copies. This cannot be undone.",
            "Clear everything");
          if (!ok) return;
          Object.keys(controllers).forEach(function (id) { controllers[id].abort(); });
          controllers = {}; drafts = {}; consoleLogs = []; followUpTaskId = null;
          try { localStorage.removeItem(STORE_KEY); } catch (e) {}
          state = loadState();
          root.setAttribute("data-theme", state.settings.theme);
          save(); renderAll(); loadModels();
          toast("Nexus Agent data cleared. A fresh starter project was created.");
        });
        box.querySelector('[data-s="done"]').addEventListener("click", function () {
          close(true); renderAll(true);
        });
      });
    }

    /* ---------- @ menu ---------- */
    function atItemsFor(filter) {
      var p = project();
      var fileItems = p.files.map(function (f) {
        return { token: "file:" + f.path, kind: "File",
          label: "@file:" + f.path, desc: "Send this file as context" };
      });
      var all = AT_ITEMS.concat(fileItems);
      if (!filter) return all;
      var f = filter.toLowerCase();
      return all.filter(function (i) {
        return i.token.toLowerCase().indexOf(f) >= 0 ||
          i.desc.toLowerCase().indexOf(f) >= 0;
      });
    }
    function showAtMenu(filter) {
      var menu = q('[data-nxa="atMenu"]');
      var items = atItemsFor(filter || "");
      menu.innerHTML = items.length ? items.map(function (i, idx) {
        return '<button type="button" class="nxa-at-item' + (idx === 0 ? " sel" : "") +
          '" data-act="at-pick" data-token="' + esc(i.token) + '"><strong>' + esc(i.label) +
          "</strong><span>" + esc(i.desc) + '</span><span class="nxa-at-kind">' +
          esc(i.kind) + "</span></button>";
      }).join("") : '<div class="nxa-empty"><strong>No matches</strong>Try @web, @code or @file:</div>';
      menu.hidden = false;
    }
    function hideAtMenu() { q('[data-nxa="atMenu"]').hidden = true; }
    function insertToken(token) {
      var composer = q('[data-nxa="composer"]');
      var text = composer.value;
      var caret = composer.selectionStart == null ? text.length : composer.selectionStart;
      var before = text.slice(0, caret), after = text.slice(caret);
      /* Replace a partial @word right before the caret, if there is one. */
      before = before.replace(/@([A-Za-z0-9_:\/.\-]*)$/, "");
      var insert = "@" + token + " ";
      composer.value = before + insert + after;
      var pos = (before + insert).length;
      composer.focus();
      composer.setSelectionRange(pos, pos);
      hideAtMenu(); renderChips();
    }

    /* ---------- events (delegated; every button wired) ---------- */
    root.addEventListener("click", async function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn || btn.disabled) return;
      var act = btn.getAttribute("data-act");
      var id = btn.getAttribute("data-id");
      var p = project();
      switch (act) {
        case "pane-side": mobilePane = "side"; renderHead(); break;
        case "pane-chat": mobilePane = "chat"; renderHead(); break;
        case "pane-code": mobilePane = "code"; renderHead(); break;
        case "limits": showLimits(); break;
        case "settings": showSettings(); break;
        case "refresh-models": loadModels(); break;
        case "new-project": newProject(); break;
        case "open-project":
          state.activeProjectId = id; followUpTaskId = null;
          save(); renderAll(); break;
        case "rename-project": {
          var name = await promptText("Rename project", "Project name", p.name);
          if (name) { p.name = name.slice(0, 80); p.updatedAt = nowIso(); save(); renderAll(true); }
          break;
        }
        case "duplicate-project": {
          var copy = JSON.parse(JSON.stringify(p));
          copy.id = uid("proj"); copy.name = (p.name + " copy").slice(0, 80);
          copy.createdAt = nowIso(); copy.updatedAt = nowIso();
          var idMap = {};
          copy.files.forEach(function (f) { idMap[f.id] = uid("file"); f.id = idMap[f.id]; });
          copy.openTabs = copy.openTabs.map(function (x) { return idMap[x]; }).filter(Boolean);
          copy.activeFileId = idMap[copy.activeFileId] || (copy.files[0] && copy.files[0].id);
          copy.tasks = []; copy.selectedTaskId = null;
          state.projects.unshift(copy); state.activeProjectId = copy.id;
          save(); renderAll(); toast("Duplicated as " + copy.name + " (task history not copied)");
          break;
        }
        case "export-project": exportProject(p); break;
        case "import-project": q('[data-nxa="projectInput"]').click(); break;
        case "delete-project": deleteProject(); break;
        case "open-task":
          p.selectedTaskId = id; mobilePane = "chat";
          save(); renderTasks(); renderDetail(); renderHead(); break;
        case "cancel-task": {
          var ct = taskById(p, id);
          if (controllers[id]) controllers[id].abort();
          else if (ct && ct.status === "running") {
            ct.status = "cancelled"; ct.endedAt = nowIso();
            save(); renderAll(true);
          }
          toast("Cancelling task…");
          break;
        }
        case "retry-task": {
          var rt = taskById(p, id);
          if (rt && rt.status !== "running") {
            rt.messages.push({ role: "user", content: rt.prompt, at: nowIso() });
            runTask(p, rt, rt.prompt);
          }
          break;
        }
        case "follow-up": {
          var ft = taskById(p, id);
          if (ft && ft.status === "running") { toast("Wait for this task to finish, or cancel it first."); break; }
          followUpTaskId = id; mobilePane = "chat";
          renderHead(); renderChips();
          q('[data-nxa="composer"]').focus();
          break;
        }
        case "clear-follow-up": followUpTaskId = null; renderChips(); break;
        case "delete-task": {
          var dt = taskById(p, id);
          if (!dt) break;
          var okDel = await approve("Delete task?",
            "Delete “" + dt.title + "” from task history?" +
            (dt.status === "running" ? " It is running and will be cancelled." : ""),
            "Delete task");
          if (!okDel) break;
          if (controllers[id]) { controllers[id].abort(); delete controllers[id]; }
          p.tasks = p.tasks.filter(function (x) { return x.id !== id; });
          if (p.selectedTaskId === id) p.selectedTaskId = p.tasks[0] ? p.tasks[0].id : null;
          if (followUpTaskId === id) followUpTaskId = null;
          save(); renderAll(true); toast("Task deleted");
          break;
        }
        case "clear-finished": {
          var doneCount = p.tasks.filter(function (t) { return t.status !== "running"; }).length;
          if (!doneCount) { toast("No finished tasks to clear."); break; }
          var okClear = await approve("Clear finished tasks?",
            "Remove " + doneCount + " finished/failed/cancelled task(s) from this project's history? Running tasks are kept.",
            "Clear finished tasks");
          if (!okClear) break;
          p.tasks = p.tasks.filter(function (t) { return t.status === "running"; });
          if (!taskById(p, p.selectedTaskId))
            p.selectedTaskId = p.tasks[0] ? p.tasks[0].id : null;
          save(); renderAll(true); toast("Finished tasks cleared");
          break;
        }
        case "suggest":
          q('[data-nxa="composer"]').value = btn.getAttribute("data-text") || "";
          renderChips(); q('[data-nxa="composer"]').focus();
          break;
        case "at-open": {
          var menu = q('[data-nxa="atMenu"]');
          if (menu.hidden) showAtMenu(""); else hideAtMenu();
          break;
        }
        case "at-pick": insertToken(btn.getAttribute("data-token")); break;
        case "remove-token": {
          var tok = btn.getAttribute("data-token");
          var composer = q('[data-nxa="composer"]');
          composer.value = composer.value
            .replace(new RegExp("@" + tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s?", "g"), "")
            .replace(/\s{2,}/g, " ");
          renderChips(); composer.focus();
          break;
        }
        case "send": sendTask(); break;
        case "view-code": codeView = "code"; mobilePane = "code"; renderHead(); renderCode(); break;
        case "view-preview": codeView = "preview"; mobilePane = "code"; renderHead(); renderCode(); break;
        case "view-console": codeView = "console"; mobilePane = "code"; renderHead(); renderCode(); break;
        case "view-diff": codeView = "diff"; mobilePane = "code"; renderHead(); renderCode(); break;
        case "reload-preview": renderCode(); toast("Preview reloaded"); break;
        case "open-preview": {
          var blob = new Blob([buildPreviewDoc(p)], { type: "text/html" });
          var url = URL.createObjectURL(blob);
          window.open(url, "_blank", "noopener");
          setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
          break;
        }
        case "run-js": runJs(); break;
        case "clear-console": {
          if (!consoleLogs.length) { toast("Console is already empty."); break; }
          var okConsole = await approve("Clear console?",
            "Clear all console output shown here? Your files are not affected.",
            "Clear console");
          if (okConsole) { consoleLogs = []; renderCode(); }
          break;
        }
        case "new-file": newFile(); break;
        case "import-file": q('[data-nxa="fileInput"]').click(); break;
        case "open-file": openFile(id); break;
        case "close-tab": {
          e.stopPropagation();
          var cf = fileById(p, id);
          if (cf && isDirty(cf)) {
            var okClose = await approve("Close tab with unsaved changes?",
              cf.path + " has unsaved edits. Closing the tab discards them (the saved file stays as it was).",
              "Discard edits & close");
            if (!okClose) break;
            delete drafts[id];
          }
          p.openTabs = p.openTabs.filter(function (x) { return x !== id; });
          if (p.activeFileId === id)
            p.activeFileId = p.openTabs[p.openTabs.length - 1] ||
              (p.files[0] && p.files[0].id) || null;
          save(); renderCode();
          break;
        }
        case "save-file": saveFile(activeFile()); break;
        case "rename-file": renameFile(); break;
        case "duplicate-file": {
          var df = activeFile();
          if (!df) break;
          var base = df.path.replace(/(\.[^.]+)$/, "-copy$1");
          if (base === df.path) base = df.path + "-copy";
          var n = 2, candidate = base;
          while (fileByPath(p, candidate)) {
            candidate = base.replace(/(-copy)(\.[^.]+)?$/, "-copy" + n + "$2"); n++;
          }
          var nf = { id: uid("file"), path: candidate, content: editorText(df),
            snapshot: editorText(df), updatedAt: nowIso() };
          p.files.push(nf); p.updatedAt = nowIso();
          save(); openFile(nf.id); renderProjects();
          toast("Duplicated as " + candidate);
          break;
        }
        case "download-file": {
          var dl = activeFile();
          if (dl) download(dl.path.split("/").pop(), editorText(dl));
          break;
        }
        case "delete-file": deleteFile(); break;
        case "snapshot": {
          var sf = activeFile();
          if (!sf) break;
          sf.snapshot = editorText(sf);
          save(); renderCode();
          toast("Snapshot taken for " + sf.path + " — Diff compares against it");
          break;
        }
        case "revert-snapshot": {
          var rf = activeFile();
          if (!rf) break;
          var okRevert = await approve("Revert to snapshot?",
            "Replace the current content of " + rf.path + " with its snapshot? Unsaved edits and the current saved content will be overwritten.",
            "Revert " + rf.path);
          if (!okRevert) break;
          rf.content = rf.snapshot != null ? rf.snapshot : rf.content;
          delete drafts[rf.id];
          rf.updatedAt = nowIso(); p.updatedAt = nowIso();
          save(); renderAll(true);
          toast("Reverted " + rf.path + " to its snapshot");
          break;
        }
        case "apply-proposal": {
          var at = taskById(p, btn.getAttribute("data-task"));
          var prop = at && (at.proposals || []).filter(function (x) { return x.id === id; })[0];
          if (at && prop) applyProposal(p, at, prop, false);
          break;
        }
        case "reject-proposal": {
          var rjT = taskById(p, btn.getAttribute("data-task"));
          var rjP = rjT && (rjT.proposals || []).filter(function (x) { return x.id === id; })[0];
          if (rjP) { rjP.status = "rejected"; save(); renderDetail(true); toast("Edit rejected — file unchanged"); }
          break;
        }
        case "apply-all-proposals": {
          var allT = taskById(p, btn.getAttribute("data-task"));
          if (!allT) break;
          var pending = (allT.proposals || []).filter(function (x) { return x.status === "pending"; });
          var overwrites = pending.filter(function (x) {
            return x.action === "delete" || fileByPath(p, x.path);
          }).length;
          var okAll = await approve("Apply all pending edits?",
            "Apply " + pending.length + " proposed edit(s)" +
            (overwrites ? ", including " + overwrites + " overwrite/delete of existing file(s)" : "") +
            "? Snapshots of overwritten files are kept for Diff/Revert.",
            "Apply all edits");
          if (!okAll) break;
          for (var k = 0; k < pending.length; k++)
            await applyProposal(p, allT, pending[k], true);
          renderAll(true);
          break;
        }
      }
    });

    var composer = q('[data-nxa="composer"]');
    composer.addEventListener("input", function () {
      renderChips();
      var caret = composer.selectionStart == null ? composer.value.length : composer.selectionStart;
      var m = composer.value.slice(0, caret).match(/@([A-Za-z0-9_:\/.\-]*)$/);
      if (m) showAtMenu(m[1]); else hideAtMenu();
    });
    composer.addEventListener("keydown", function (e) {
      var menu = q('[data-nxa="atMenu"]');
      if (!menu.hidden && e.key === "Escape") { hideAtMenu(); return; }
      if (!menu.hidden && e.key === "Enter" && !e.shiftKey) {
        var first = menu.querySelector("[data-token]");
        /* Only hijack Enter while typing a partial @token. */
        var caret = composer.selectionStart || 0;
        if (first && /@[A-Za-z0-9_:\/.\-]*$/.test(composer.value.slice(0, caret))) {
          e.preventDefault();
          insertToken(first.getAttribute("data-token"));
          return;
        }
      }
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendTask();
      }
    });
    document.addEventListener("mousedown", function (e) {
      if (!root.contains(e.target)) hideAtMenu();
    });
    q('[data-nxa="modelSel"]').addEventListener("change", function (e) {
      state.model = modelInfo.canSelect ? validModel(e.target.value) : "";
      save();
      toast(state.model ? "Nexus Agent model: " + state.model : "Nexus Agent model: Default");
    });
    q('[data-nxa="taskSearch"]').addEventListener("input", function (e) {
      taskFilter = e.target.value; renderTasks();
    });
    q('[data-nxa="taskStatus"]').addEventListener("change", function (e) {
      taskStatusFilter = e.target.value; renderTasks();
    });
    q('[data-nxa="fileInput"]').addEventListener("change", function (e) {
      importFiles(e.target.files);
      e.target.value = "";
    });
    q('[data-nxa="projectInput"]').addEventListener("change", function (e) {
      importProjectFile(e.target.files && e.target.files[0]);
      e.target.value = "";
    });

    renderAll();
    loadModels();
    return root;
  }

  /* Wrap the mini-app builder: Nexus Agent replaces only its own app id;
     every other app delegates to the original builder untouched. */
  function wrap() {
    var mini = window.NexusMiniApps;
    if (!mini || typeof mini.build !== "function") return false;
    if (mini.__nexusAgentWrapped) return true;
    var originalBuild = mini.build;
    mini.build = function (body, app) {
      if (app && app.id === "nexusagent") return buildAgent(body, app);
      return originalBuild.apply(this, arguments);
    };
    mini.__nexusAgentWrapped = true;
    return true;
  }
  if (!wrap()) {
    /* nexus-apps.js normally loads first (defer order); if it has not,
       wait briefly rather than breaking the other mini apps. */
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (wrap() || tries > 100) clearInterval(timer);
    }, 50);
  }
  window.NexusAgentApp = { build: buildAgent };
})();

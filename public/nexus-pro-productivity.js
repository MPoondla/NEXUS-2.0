/* Nexus Pro Productivity — real-app-like, honest browser-local upgrades.
   Loaded after nexus-apps.js; wraps window.NexusMiniApps.build and overrides
   only: mail, contacts, docs, sheets, slides, vids, forms, keep, sites,
   tasks, notebook, storage, code, appbuilder, photos, passwords, blogger.
   Everything is saved in this browser under the existing nexus-app-<id>
   localStorage keys (old single-doc/list shapes are migrated in place).
   Nothing here hosts mail, files, sites or blogs, takes payments, or sends
   data anywhere: sending/publishing/AI are explicit handoffs (mailto, a
   downloaded file, or opening Nexus AI) and are labelled as such. */
(function () {
  "use strict";
  if (!window.NexusMiniApps || typeof window.NexusMiniApps.build !== "function" ||
      window.NexusMiniApps.__nxpProductivity) return;
  var prevBuild = window.NexusMiniApps.build;

  /* ---------------- shared helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  }
  function now() { return Date.now(); }
  function fmtDate(ts) {
    if (!ts) return "";
    var d = new Date(ts);
    if (isNaN(d)) return "";
    var today = new Date();
    var sameDay = d.toDateString() === today.toDateString();
    return sameDay
      ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
  }
  function fmtFull(ts) {
    if (!ts) return "";
    var d = new Date(ts);
    return isNaN(d) ? "" : d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }
  function loadRaw(id) {
    try { return JSON.parse(localStorage.getItem("nexus-app-" + id) || "null"); }
    catch (e) { return null; }
  }
  function save(id, value) {
    try { localStorage.setItem("nexus-app-" + id, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function slug(s, fallback) {
    var out = String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return out || fallback || "nexus";
  }
  function words(text) {
    var m = String(text || "").trim().match(/\S+/g);
    return m ? m.length : 0;
  }
  function download(name, content, type) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: type || "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function exportJson(name, data) { download(name, JSON.stringify(data, null, 2), "application/json"); }
  function pickFile(accept, multiple, cb) {
    var input = document.createElement("input");
    input.type = "file"; input.accept = accept || ""; input.multiple = !!multiple;
    input.style.display = "none";
    document.body.appendChild(input);
    input.addEventListener("change", function () {
      var files = Array.prototype.slice.call(input.files || []);
      input.remove();
      if (files.length) cb(files);
    });
    input.click();
  }
  function readText(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || "")); };
      r.onerror = function () { reject(new Error("Could not read that file.")); };
      r.readAsText(file);
    });
  }
  function importJson(root, cb) {
    pickFile(".json,application/json", false, function (files) {
      readText(files[0]).then(function (text) {
        var data;
        try { data = JSON.parse(text); }
        catch (e) { setStatus(root, "That file is not valid JSON, so nothing was imported.", true); return; }
        cb(data, files[0].name);
      }).catch(function (e) { setStatus(root, e.message, true); });
    });
  }
  function copyText(root, text, label) {
    function done() { setStatus(root, (label || "Copied") + " to clipboard."); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { setStatus(root, "Copy failed — select the text and copy it manually.", true); }
      ta.remove();
    }
  }
  function shareText(root, title, text) {
    if (navigator.share) {
      navigator.share({ title: title, text: text }).catch(function () {});
    } else {
      copyText(root, text, "Share text copied (no share sheet here) —");
    }
  }
  function confirmDo(message) {
    try { return window.confirm(message); } catch (e) { return false; }
  }
  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(rows) {
    return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
  }
  function parseCsv(text) {
    var rows = [], row = [], cell = "", quoted = false, i, c;
    text = String(text || "").replace(/^\uFEFF/, "");
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
        } else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = ""; rows.push(row); row = [];
      } else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ""; }); });
  }
  function sanitizeHtml(html) {
    var tpl = document.createElement("template");
    tpl.innerHTML = String(html || "");
    tpl.content.querySelectorAll("script,style,iframe,object,embed,form,link,meta,base").forEach(function (el) { el.remove(); });
    tpl.content.querySelectorAll("*").forEach(function (el) {
      Array.prototype.slice.call(el.attributes).forEach(function (attr) {
        var name = attr.name.toLowerCase(), val = String(attr.value || "").trim().toLowerCase();
        if (name.indexOf("on") === 0 || ((name === "href" || name === "src") && val.indexOf("javascript:") === 0)) {
          el.removeAttribute(attr.name);
        }
      });
    });
    return tpl.innerHTML;
  }
  function textToHtml(text) {
    return String(text || "").split(/\n{2,}/).map(function (p) {
      return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>";
    }).join("") || "<p></p>";
  }
  function htmlToText(html) {
    var d = document.createElement("div");
    d.innerHTML = sanitizeHtml(html);
    d.querySelectorAll("br").forEach(function (br) { br.replaceWith("\n"); });
    d.querySelectorAll("p,div,li,h1,h2,h3,h4,blockquote,tr").forEach(function (el) { el.appendChild(document.createTextNode("\n")); });
    return (d.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
  }
  /* tiny markdown-lite: escape first, then headings/bold/italic/code/links/lists */
  function mdLite(text) {
    var lines = String(text || "").split("\n"), out = [], inList = false;
    function inline(s) {
      return esc(s)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+|mailto:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    }
    lines.forEach(function (line) {
      var li = /^\s*[-*]\s+(.*)$/.exec(line);
      if (li) {
        if (!inList) { out.push("<ul>"); inList = true; }
        out.push("<li>" + inline(li[1]) + "</li>");
        return;
      }
      if (inList) { out.push("</ul>"); inList = false; }
      var h = /^(#{1,3})\s+(.*)$/.exec(line);
      if (h) out.push("<h" + (h[1].length + 1) + ">" + inline(h[2]) + "</h" + (h[1].length + 1) + ">");
      else if (/^\s*>\s?(.*)$/.test(line)) out.push("<blockquote>" + inline(line.replace(/^\s*>\s?/, "")) + "</blockquote>");
      else if (line.trim()) out.push("<p>" + inline(line) + "</p>");
    });
    if (inList) out.push("</ul>");
    return out.join("\n") || '<p class="nxp-muted">Nothing to preview yet.</p>';
  }
  function safeUrl(url) {
    var u = String(url || "").trim();
    if (/^(https?:\/\/|mailto:|#)/i.test(u)) return u;
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(u)) return "https://" + u;
    return "#";
  }

  /* ---------------- shell / chrome ---------------- */
  function head(app, note) {
    var g = (app && app.g) || ["#6d4bd8", "#38c6d8"];
    return '<div class="nxp-root" style="--g1:' + esc(g[0]) + ";--g2:" + esc(g[1]) + '">' +
      '<div class="nxp-hero"><h2>' + esc(app.title || "Nexus") + "</h2><p>" + esc(note) + "</p>" +
      '<span class="nxp-badge">Browser-local · saved on this device only</span></div>' +
      '<div class="nxp-status" role="status" aria-live="polite" hidden></div>';
  }
  function setStatus(root, msg, isError) {
    var el = root && root.querySelector(".nxp-status");
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || "";
    el.classList.toggle("nxp-error", !!isError);
    if (msg && !isError) {
      clearTimeout(el._nxpTimer);
      el._nxpTimer = setTimeout(function () { el.hidden = true; }, 4200);
    }
  }
  function saver(id, root) {
    return function (data) {
      var ok = save(id, data);
      if (!ok) setStatus(root, "This browser's storage is full, so the last change was not saved. Export a backup, then delete large items (Photos first).", true);
      return ok;
    };
  }
  function btn(act, label, cls, extra) {
    return '<button type="button" class="nxp-btn ' + (cls || "") + '" data-act="' + act + '"' +
      (extra || "") + ">" + esc(label) + "</button>";
  }
  function iconBtn(act, label, glyph, extra) {
    return '<button type="button" class="nxp-icon-btn" data-act="' + act + '" aria-label="' +
      esc(label) + '" title="' + esc(label) + '"' + (extra || "") + ">" + glyph + "</button>";
  }
  function searchSortBar(placeholder, sortOptions, extra) {
    return '<div class="nxp-toolbar"><label class="nxp-search"><span aria-hidden="true">⌕</span>' +
      '<input type="search" class="nxp-q" placeholder="' + esc(placeholder) + '" aria-label="' + esc(placeholder) + '"></label>' +
      (sortOptions ? '<select class="nxp-sort" aria-label="Sort">' + sortOptions.map(function (o) {
        return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + "</option>";
      }).join("") + "</select>" : "") + (extra || "") + "</div>";
  }
  function emptyState(title, hint) {
    return '<div class="nxp-empty"><strong>' + esc(title) + "</strong><span>" + esc(hint) + "</span></div>";
  }
  function on(root, type, selector, fn) {
    root.addEventListener(type, function (e) {
      var el = e.target.closest ? e.target.closest(selector) : null;
      if (el && root.contains(el)) fn(e, el);
    });
  }
  function sortBy(items, mode, titleKey) {
    var arr = items.slice();
    arr.sort(function (a, b) {
      if (mode === "title") return String(a[titleKey] || "").localeCompare(String(b[titleKey] || ""));
      if (mode === "oldest") return (a.updated || a.created || 0) - (b.updated || b.created || 0);
      if (mode === "created") return (b.created || 0) - (a.created || 0);
      return (b.updated || b.created || 0) - (a.updated || a.created || 0);
    });
    return arr;
  }
  function matches(item, q, keys) {
    if (!q) return true;
    var hay = keys.map(function (k) {
      var v = item[k];
      return Array.isArray(v) ? v.join(" ") : String(v == null ? "" : v);
    }).join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (part) { return hay.indexOf(part) !== -1; });
  }
  function dupOf(item, titleKey) {
    var copy = clone(item);
    copy.id = uid(); copy.created = now(); copy.updated = now();
    if (titleKey && copy[titleKey]) copy[titleKey] = copy[titleKey] + " copy";
    return copy;
  }

  /* ---------------- one injected stylesheet ---------------- */
  function injectCss() {
    if (document.getElementById("nxp-style")) return;
    var style = document.createElement("style");
    style.id = "nxp-style";
    style.textContent = [
      ".nxp-root{padding:20px;overflow-y:auto;height:100%;box-sizing:border-box;color:#23264a;background:#f7f7fd;font:inherit}",
      ".nxp-root *{box-sizing:border-box}",
      ".nxp-hero{border-radius:22px;padding:22px;color:#fff;margin-bottom:14px;background:linear-gradient(135deg,var(--g1),var(--g2))}",
      ".nxp-hero h2{margin:0 0 6px;font-size:30px;letter-spacing:-.02em}",
      ".nxp-hero p{margin:0 0 10px;opacity:.94;line-height:1.5;max-width:72ch}",
      ".nxp-badge{display:inline-block;padding:4px 11px;border-radius:999px;background:rgba(255,255,255,.22);font-size:12px;font-weight:750}",
      ".nxp-status{padding:11px 15px;border-radius:14px;background:#e7f8ef;color:#0b6b43;margin-bottom:12px;font-size:14px;line-height:1.45}",
      ".nxp-status.nxp-error{background:#fdeceb;color:#a42318}",
      ".nxp-toolbar{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin-bottom:12px}",
      ".nxp-search{flex:1;min-width:180px;display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #ddd6fe;border-radius:999px;padding:0 15px;min-height:44px}",
      ".nxp-search input{flex:1;border:0;outline:none;font:inherit;background:transparent;color:inherit;min-height:44px;min-width:0}",
      ".nxp-root input:not([type=checkbox]):not([type=radio]):not([type=color]):not([type=file]),.nxp-root textarea,.nxp-root select{padding:11px 14px;border-radius:14px;border:1px solid #ddd6fe;background:#fff;color:#23264a;font:inherit;outline:none;min-height:44px}",
      ".nxp-root input:focus,.nxp-root textarea:focus,.nxp-root select:focus{border-color:#6d4bd8;box-shadow:0 0 0 3px rgba(109,75,216,.16)}",
      ".nxp-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:10px 17px;border:0;border-radius:999px;cursor:pointer;text-decoration:none;background:linear-gradient(135deg,var(--g1),var(--g2));color:#fff;font:inherit;font-weight:750}",
      ".nxp-btn.ghost{background:#ece9fb;color:#4c2bb3}",
      ".nxp-btn.danger{background:#fdeceb;color:#a42318}",
      ".nxp-btn.small{min-height:44px;padding:8px 13px;font-size:13.5px}",
      ".nxp-icon-btn{min-width:44px;min-height:44px;padding:8px;border:0;border-radius:999px;background:#ece9fb;color:#4c2bb3;cursor:pointer;font:inherit;font-weight:750}",
      ".nxp-icon-btn.on{background:linear-gradient(135deg,var(--g1),var(--g2));color:#fff}",
      ".nxp-btn:focus-visible,.nxp-icon-btn:focus-visible,.nxp-chip:focus-visible,.nxp-card:focus-visible{outline:3px solid rgba(109,75,216,.55);outline-offset:2px}",
      ".nxp-chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}",
      ".nxp-chip{min-height:44px;padding:9px 15px;border:1px solid #ddd6fe;border-radius:999px;background:#fff;color:#4c2bb3;font:inherit;font-weight:700;cursor:pointer}",
      ".nxp-chip.on{background:linear-gradient(135deg,var(--g1),var(--g2));color:#fff;border-color:transparent}",
      ".nxp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}",
      ".nxp-list{display:grid;gap:9px}",
      ".nxp-card{display:grid;gap:5px;text-align:left;padding:16px;border:1px solid #e4e0f7;border-radius:18px;background:#fff;color:#23264a;font:inherit;width:100%}",
      "button.nxp-card{cursor:pointer;min-height:44px}",
      "button.nxp-card:hover,.nxp-row:hover{border-color:#b7a8f5}",
      ".nxp-card strong{overflow-wrap:anywhere}",
      ".nxp-card span,.nxp-muted{color:#7a80a8;font-size:13px;line-height:1.45;overflow-wrap:anywhere}",
      ".nxp-row{display:flex;align-items:center;gap:10px;padding:11px 14px;border:1px solid #e4e0f7;border-radius:16px;background:#fff;min-height:44px}",
      ".nxp-row-main{flex:1;min-width:0;display:grid;gap:2px;text-align:left;background:none;border:0;font:inherit;color:inherit;cursor:pointer;padding:4px 0;min-height:44px}",
      ".nxp-row-main strong{overflow-wrap:anywhere}",
      ".nxp-row-main span{color:#7a80a8;font-size:13px;overflow-wrap:anywhere}",
      ".nxp-row.unread{border-left:5px solid var(--g1)}",
      ".nxp-actions{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin:12px 0}",
      ".nxp-stack{display:grid;gap:11px}",
      ".nxp-stack>input,.nxp-stack>textarea,.nxp-stack>select{width:100%}",
      ".nxp-field{display:grid;gap:5px;font-size:13px;font-weight:700;color:#555a85}",
      ".nxp-field input,.nxp-field textarea,.nxp-field select{width:100%;font-weight:400}",
      ".nxp-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:11px}",
      ".nxp-empty{display:grid;gap:5px;place-items:center;text-align:center;padding:36px 20px;border:1.5px dashed #cfc6f5;border-radius:20px;background:#fff;color:#555a85}",
      ".nxp-empty span{font-size:13.5px;color:#7a80a8;max-width:52ch;line-height:1.5}",
      ".nxp-panel{border:1px solid #e4e0f7;border-radius:20px;background:#fff;padding:18px;margin-bottom:12px}",
      ".nxp-panel h3{margin:0 0 10px}",
      ".nxp-editor{min-height:320px;padding:20px;border:1px solid #ddd6fe;border-radius:16px;background:#fff;line-height:1.65;outline:none;overflow-wrap:anywhere}",
      ".nxp-editor:focus{border-color:#6d4bd8;box-shadow:0 0 0 3px rgba(109,75,216,.16)}",
      ".nxp-formatbar{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}",
      ".nxp-formatbar .nxp-icon-btn{min-width:44px}",
      ".nxp-frame{width:100%;height:min(58dvh,560px);border:1px solid #ddd6fe;border-radius:18px;background:#fff}",
      ".nxp-note{color:#7a80a8;font-size:13px;line-height:1.55}",
      ".nxp-tag{display:inline-block;padding:2px 9px;border-radius:999px;background:#ece9fb;color:#4c2bb3;font-size:12px;font-weight:700;margin-right:5px}",
      ".nxp-table-wrap{overflow:auto;border:1px solid #ddd6fe;border-radius:16px;background:#fff;max-height:62dvh}",
      ".nxp-table{border-collapse:collapse;min-width:100%}",
      ".nxp-table th{background:#ece9fb;color:#4c2bb3;padding:9px;font-size:12px;position:sticky;top:0;z-index:1}",
      ".nxp-table td{border-top:1px solid #eeeafd;padding:6px 9px;vertical-align:top;overflow-wrap:anywhere}",
      ".nxp-sheet td{padding:0;min-width:118px}",
      ".nxp-sheet th:first-child{position:sticky;left:0;z-index:2}",
      ".nxp-sheet input{width:100%;border:0!important;border-radius:0!important;min-height:44px;background:transparent;padding:10px}",
      ".nxp-sheet input:focus{box-shadow:inset 0 0 0 2px #6d4bd8!important}",
      ".nxp-sheet td.sel{background:#f1edfd}",
      ".nxp-stage{min-height:300px;display:grid;place-content:center;text-align:center;gap:12px;padding:34px;border-radius:22px;color:#fff;margin-bottom:14px;overflow-wrap:anywhere}",
      ".nxp-stage h3{font-size:clamp(28px,5vw,44px);margin:0;letter-spacing:-.02em}",
      ".nxp-stage p{font-size:19px;line-height:1.55;margin:0;white-space:pre-wrap}",
      ".nxp-stage ul{text-align:left;font-size:19px;line-height:1.7;margin:0}",
      ".nxp-present{position:fixed;inset:0;z-index:9999;display:grid;place-content:center;text-align:center;gap:16px;padding:6vw;color:#fff;cursor:pointer}",
      ".nxp-present h3{font-size:clamp(34px,7vw,72px);margin:0}",
      ".nxp-present p,.nxp-present ul{font-size:clamp(19px,3.4vw,32px);line-height:1.6;margin:0;white-space:pre-wrap}",
      ".nxp-present ul{text-align:left}",
      ".nxp-present-bar{position:absolute;bottom:18px;left:0;right:0;display:flex;gap:10px;justify-content:center;align-items:center}",
      ".nxp-photo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}",
      ".nxp-photo{margin:0;background:#fff;border:1px solid #e4e0f7;border-radius:16px;overflow:hidden;text-align:left;padding:0;font:inherit;color:inherit;cursor:pointer}",
      ".nxp-photo img{width:100%;height:150px;object-fit:cover;display:block}",
      ".nxp-photo figcaption{padding:9px 11px;font-size:12.5px;color:#555a85;overflow-wrap:anywhere;display:grid;gap:2px}",
      ".nxp-viewer{position:fixed;inset:0;z-index:9999;background:rgba(10,10,26,.94);display:grid;place-items:center;padding:20px}",
      ".nxp-viewer img{max-width:94vw;max-height:78dvh;border-radius:14px}",
      ".nxp-viewer-bar{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin-top:14px;color:#fff;align-items:center}",
      ".nxp-code-wrap{display:flex;border:1px solid #23264a;border-radius:16px;overflow:hidden;background:#141a3c}",
      ".nxp-gutter{padding:14px 8px;text-align:right;color:#7a80a8;font:12.5px/1.55 ui-monospace,Menlo,monospace;overflow:hidden;user-select:none;min-width:44px}",
      ".nxp-code{flex:1;min-height:300px;border:0!important;border-radius:0!important;background:#141a3c!important;color:#e6f4ff!important;font:13.5px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;resize:vertical;white-space:pre;overflow:auto}",
      ".nxp-console{background:#0d1026;color:#c8f7d4;border-radius:14px;padding:13px 15px;font:12.5px/1.6 ui-monospace,Menlo,monospace;max-height:220px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}",
      ".nxp-console .err{color:#ffb4ab}",
      ".nxp-check{display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer}",
      ".nxp-check input{width:22px;height:22px;accent-color:#6d4bd8;flex:none}",
      ".nxp-meter{height:9px;border-radius:99px;background:#ece9fb;overflow:hidden}",
      ".nxp-meter i{display:block;height:100%;background:linear-gradient(90deg,#e8542f,#f5b921,#12c48b);transition:width .25s}",
      ".nxp-bar{height:9px;border-radius:99px;background:#ece9fb;overflow:hidden}",
      ".nxp-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--g1),var(--g2))}",
      ".nxp-kbd{font:12px ui-monospace,Menlo,monospace;background:#ece9fb;border-radius:6px;padding:2px 7px}",
      ".nxp-hidden{display:none!important}",
      "@media(max-width:640px){.nxp-root{padding:13px}.nxp-hero h2{font-size:25px}.nxp-grid{grid-template-columns:1fr 1fr}.nxp-photo-grid{grid-template-columns:1fr 1fr}}",
      "@media(max-width:420px){.nxp-grid{grid-template-columns:1fr}}",
      "@media(prefers-color-scheme:dark){.nxp-root{background:#12142b;color:#eceaff}.nxp-card,.nxp-row,.nxp-panel,.nxp-empty,.nxp-search,.nxp-chip,.nxp-table-wrap{background:#1c1f3d;border-color:#33376b;color:#eceaff}.nxp-root input:not([type=checkbox]):not([type=radio]):not([type=color]),.nxp-root textarea,.nxp-root select,.nxp-editor{background:#1c1f3d;border-color:#33376b;color:#eceaff}.nxp-btn.ghost,.nxp-icon-btn{background:#2a2e57;color:#cfc6ff}.nxp-card span,.nxp-row-main span,.nxp-note,.nxp-muted{color:#a5a9d6}.nxp-table th{background:#2a2e57;color:#cfc6ff}.nxp-table td{border-color:#2a2e57}.nxp-sheet input{background:transparent!important}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  /* ================= MAIL =================
     Honest scope: no hosted inbox. Drafts/sent copies live here; "Send"
     hands off to the device mail app via mailto and keeps a local copy in
     Sent labelled as handed off. Inbox holds messages you import. */
  function mailState() {
    var raw = loadRaw("mail");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (Array.isArray(raw)) { /* old listApp shape [{to,subject,body}] */
      items = raw.map(function (m) {
        return { id: uid(), folder: "drafts", to: m.to || "", from: "", subject: m.subject || "",
          body: m.body || "", starred: false, read: true, created: now(), updated: now() };
      });
    }
    var state = { v: 2, items: items };
    save("mail", state);
    return state;
  }
  function buildMail(body, app) {
    var state = mailState(), folder = "inbox", view = "list", currentId = null;
    body.innerHTML = head(app, "Draft, organise and import mail here. Nexus does not host an inbox — Send opens your mail app, and a copy stays in Sent.") +
      '<div class="nxp-chips" role="tablist"></div>' +
      searchSortBar("Search mail…", [["newest", "Newest first"], ["oldest", "Oldest first"], ["title", "Subject A–Z"]],
        btn("compose", "＋ Compose") + btn("import", "Import", "ghost") + btn("export", "Export", "ghost")) +
      '<div class="nxp-main"></div><p class="nxp-note">Import accepts a Nexus Mail JSON export or a plain .txt/.eml file (added to Inbox). ' +
      'Starred and Trash work across folders; deleting from Trash is permanent.</p></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        chips = root.querySelector(".nxp-chips"), persist = saver("mail", root);
    var FOLDERS = [["inbox", "Inbox"], ["drafts", "Drafts"], ["sent", "Sent"], ["starred", "★ Starred"], ["trash", "Trash"]];
    function counts(f) {
      return state.items.filter(function (m) {
        return f === "starred" ? m.starred && m.folder !== "trash" : m.folder === f;
      }).length;
    }
    function renderChips() {
      chips.innerHTML = FOLDERS.map(function (f) {
        var unread = f[0] === "inbox" ? state.items.filter(function (m) { return m.folder === "inbox" && !m.read; }).length : 0;
        return '<button type="button" class="nxp-chip' + (folder === f[0] && view === "list" ? " on" : "") +
          '" data-folder="' + f[0] + '">' + f[1] + " (" + counts(f[0]) + ")" + (unread ? " · " + unread + " unread" : "") + "</button>";
      }).join("");
    }
    function visible() {
      var q = root.querySelector(".nxp-q").value.trim();
      var sort = root.querySelector(".nxp-sort").value;
      var items = state.items.filter(function (m) {
        var inFolder = folder === "starred" ? m.starred && m.folder !== "trash" : m.folder === folder;
        return inFolder && matches(m, q, ["to", "from", "subject", "body"]);
      });
      return sortBy(items, sort === "title" ? "title" : sort, "subject");
    }
    function renderList() {
      view = "list"; renderChips();
      var items = visible();
      if (!items.length) {
        var hints = {
          inbox: "No imported mail yet. Compose a message, or Import a .txt/.eml/JSON file — Nexus cannot fetch a real inbox.",
          drafts: "No drafts. Tap Compose and Save draft to keep one here.",
          sent: "Nothing handed off yet. Copies of mail you send via your mail app appear here.",
          starred: "Star a message and it will collect here.",
          trash: "Trash is empty."
        };
        main.innerHTML = emptyState("Nothing here", hints[folder]);
        return;
      }
      main.innerHTML = '<div class="nxp-list">' + items.map(function (m) {
        var who = m.folder === "inbox" ? (m.from || "Unknown sender") : ("To: " + (m.to || "—"));
        return '<div class="nxp-row' + (!m.read && m.folder === "inbox" ? " unread" : "") + '">' +
          iconBtn("star", m.starred ? "Unstar" : "Star", m.starred ? "★" : "☆", ' data-id="' + m.id + '" class="nxp-icon-btn' + (m.starred ? " on" : "") + '"') +
          '<button type="button" class="nxp-row-main" data-act="open" data-id="' + m.id + '"><strong>' +
          esc(m.subject || "(no subject)") + "</strong><span>" + esc(who) + " · " + fmtDate(m.updated) +
          (m.body ? " · " + esc(m.body.slice(0, 90)) : "") + "</span></button>" +
          iconBtn("dup", "Duplicate", "⧉", ' data-id="' + m.id + '"') +
          iconBtn("del", m.folder === "trash" ? "Delete forever" : "Move to Trash", "🗑", ' data-id="' + m.id + '"') + "</div>";
      }).join("") + "</div>";
    }
    function renderRead(m) {
      view = "read"; currentId = m.id; renderChips();
      if (!m.read) { m.read = true; persist(state); }
      main.innerHTML = '<div class="nxp-panel"><h3>' + esc(m.subject || "(no subject)") + "</h3>" +
        '<p class="nxp-muted">' + esc(m.folder === "inbox" ? "From: " + (m.from || "—") : "To: " + (m.to || "—")) +
        " · " + fmtFull(m.updated) + (m.handoff ? " · handed to your mail app (delivery not confirmed by Nexus)" : "") + "</p>" +
        '<div style="white-space:pre-wrap;line-height:1.65;overflow-wrap:anywhere">' + esc(m.body || "") + "</div>" +
        '<div class="nxp-actions">' + btn("back", "← Back", "ghost") +
        btn("reply", "Reply") + btn("forward", "Forward", "ghost") + btn("edit", "Edit", "ghost") +
        btn("star", m.starred ? "★ Starred" : "☆ Star", "ghost", ' data-id="' + m.id + '"') +
        btn("share", "Share / copy", "ghost") +
        (m.folder === "trash" ? btn("restore", "Restore", "ghost") : "") +
        btn("del", m.folder === "trash" ? "Delete forever" : "Trash", "danger", ' data-id="' + m.id + '"') +
        "</div></div>";
    }
    function renderCompose(m) {
      view = "compose"; currentId = m ? m.id : null; renderChips();
      m = m || { to: "", subject: "", body: "" };
      main.innerHTML = '<div class="nxp-panel"><h3>' + (currentId ? "Edit message" : "New message") + '</h3><div class="nxp-stack">' +
        '<label class="nxp-field">To<input class="nxp-to" type="email" placeholder="name@example.com" value="' + esc(m.to) + '"></label>' +
        '<label class="nxp-field">Subject<input class="nxp-subject" value="' + esc(m.subject) + '"></label>' +
        '<label class="nxp-field">Message<textarea class="nxp-body" rows="10">' + esc(m.body) + "</textarea></label>" +
        '<div class="nxp-actions">' + btn("send", "Send via mail app ↗") + btn("save-draft", "Save draft", "ghost") +
        btn("back", "Cancel", "ghost") + "</div>" +
        '<p class="nxp-note">Send opens your device mail app with this message filled in — you press send there. ' +
        "A copy is kept in Sent. Nothing is sent by Nexus itself.</p></div></div>";
      main.querySelector(".nxp-to").focus();
    }
    function composeData() {
      return { to: main.querySelector(".nxp-to").value.trim(),
        subject: main.querySelector(".nxp-subject").value.trim(),
        body: main.querySelector(".nxp-body").value };
    }
    function upsert(data, targetFolder, handoff) {
      var m = state.items.filter(function (x) { return x.id === currentId; })[0];
      if (!m) { m = { id: uid(), created: now(), starred: false, from: "" }; state.items.unshift(m); }
      m.to = data.to; m.subject = data.subject; m.body = data.body;
      m.folder = targetFolder; m.read = true; m.updated = now();
      if (handoff) m.handoff = true;
      persist(state);
      return m;
    }
    on(root, "click", "[data-folder]", function (e, el) { folder = el.dataset.folder; renderList(); });
    on(root, "input", ".nxp-q", function () { if (view === "list") renderList(); });
    on(root, "change", ".nxp-sort", function () { if (view === "list") renderList(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, id = el.dataset.id || currentId;
      var m = state.items.filter(function (x) { return x.id === id; })[0];
      if (act === "compose") renderCompose(null);
      else if (act === "back") renderList();
      else if (act === "open" && m) renderRead(m);
      else if (act === "edit" && m) renderCompose(m);
      else if (act === "reply" && m) renderCompose({ to: m.from || m.to, subject: /^re:/i.test(m.subject) ? m.subject : "Re: " + m.subject, body: "\n\n— On " + fmtFull(m.updated) + ", " + (m.from || m.to) + " wrote:\n" + m.body });
      else if (act === "forward" && m) renderCompose({ to: "", subject: "Fwd: " + m.subject, body: m.body });
      else if (act === "star" && m) { m.starred = !m.starred; persist(state); view === "read" ? renderRead(m) : renderList(); }
      else if (act === "dup" && m) { var c = dupOf(m, "subject"); state.items.unshift(c); persist(state); renderList(); setStatus(root, "Duplicated."); }
      else if (act === "restore" && m) { m.folder = "inbox"; persist(state); folder = "inbox"; renderList(); }
      else if (act === "del" && m) {
        if (m.folder === "trash") {
          if (!confirmDo("Delete this message forever?")) return;
          state.items = state.items.filter(function (x) { return x.id !== m.id; });
        } else { m.folder = "trash"; m.updated = now(); }
        persist(state); renderList();
      }
      else if (act === "share" && m) shareText(root, m.subject, (m.subject ? m.subject + "\n\n" : "") + m.body);
      else if (act === "save-draft") { upsert(composeData(), "drafts"); folder = "drafts"; renderList(); setStatus(root, "Draft saved in this browser."); }
      else if (act === "send") {
        var data = composeData();
        if (!data.to) { setStatus(root, "Add a recipient first.", true); return; }
        upsert(data, "sent", true);
        window.location.href = "mailto:" + encodeURIComponent(data.to) +
          "?subject=" + encodeURIComponent(data.subject) + "&body=" + encodeURIComponent(data.body);
        folder = "sent"; renderList();
        setStatus(root, "Opened your mail app — press send there. A copy is in Sent.");
      }
      else if (act === "export") exportJson("nexus-mail.json", state);
      else if (act === "import") {
        pickFile(".json,.txt,.eml", false, function (files) {
          readText(files[0]).then(function (text) {
            var added = 0;
            try {
              var data = JSON.parse(text);
              var items = Array.isArray(data) ? data : data.items;
              if (!Array.isArray(items)) throw new Error("shape");
              items.forEach(function (m2) {
                state.items.unshift({ id: uid(), folder: ["inbox", "drafts", "sent", "trash"].indexOf(m2.folder) !== -1 ? m2.folder : "inbox",
                  to: m2.to || "", from: m2.from || "", subject: m2.subject || "", body: m2.body || "",
                  starred: !!m2.starred, read: !!m2.read, created: m2.created || now(), updated: m2.updated || now() });
                added++;
              });
            } catch (err) {
              var subject = (/^Subject:\s*(.+)$/im.exec(text) || [])[1] || files[0].name.replace(/\.(txt|eml)$/i, "");
              var from = (/^From:\s*(.+)$/im.exec(text) || [])[1] || "";
              state.items.unshift({ id: uid(), folder: "inbox", to: "", from: from, subject: subject,
                body: text, starred: false, read: false, created: now(), updated: now() });
              added = 1;
            }
            persist(state); folder = "inbox"; renderList();
            setStatus(root, "Imported " + added + " message" + (added === 1 ? "" : "s") + ".");
          }).catch(function (err) { setStatus(root, err.message, true); });
        });
      }
    });
    renderList();
  }

  /* ================= CONTACTS ================= */
  function contactsState() {
    var raw = loadRaw("contacts");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (Array.isArray(raw)) { /* old [{name,detail}] */
      items = raw.map(function (c) {
        var detail = c.detail || "";
        return { id: uid(), name: c.name || "", email: /@/.test(detail) ? detail : "",
          phone: !/@/.test(detail) && /[\d+][\d\s()-]{5,}/.test(detail) ? detail : "",
          username: !/@/.test(detail) && !/[\d+][\d\s()-]{5,}/.test(detail) ? detail : "",
          group: "", notes: "", favorite: false, created: now(), updated: now() };
      });
    }
    var state = { v: 2, items: items };
    save("contacts", state);
    return state;
  }
  function buildContacts(body, app) {
    var state = contactsState(), group = "all", editingId = null;
    body.innerHTML = head(app, "People you save here stay in this browser. Export vCard/CSV to move them to a real address book.") +
      '<div class="nxp-chips"></div>' +
      searchSortBar("Search contacts…", [["title", "Name A–Z"], ["newest", "Recently updated"], ["oldest", "Oldest first"]],
        btn("new", "＋ New contact") + btn("import", "Import", "ghost") + btn("export-vcard", "vCard", "ghost") + btn("export-csv", "CSV", "ghost")) +
      '<div class="nxp-editor-slot"></div><div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        chips = root.querySelector(".nxp-chips"), slot = root.querySelector(".nxp-editor-slot"),
        persist = saver("contacts", root);
    function groups() {
      var seen = {};
      state.items.forEach(function (c) { if (c.group) seen[c.group] = 1; });
      return Object.keys(seen).sort();
    }
    function renderChips() {
      var all = [["all", "All"], ["fav", "★ Favorites"]].concat(groups().map(function (g) { return [g, g]; }));
      chips.innerHTML = all.map(function (g) {
        return '<button type="button" class="nxp-chip' + (group === g[0] ? " on" : "") + '" data-group="' + esc(g[0]) + '">' + esc(g[1]) + "</button>";
      }).join("");
    }
    function render() {
      renderChips();
      var q = root.querySelector(".nxp-q").value.trim();
      var items = state.items.filter(function (c) {
        var inGroup = group === "all" || (group === "fav" ? c.favorite : c.group === group);
        return inGroup && matches(c, q, ["name", "email", "phone", "username", "group", "notes"]);
      });
      items = sortBy(items, root.querySelector(".nxp-sort").value, "name");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No contacts match" : "No contacts yet",
          state.items.length ? "Try another search or group." : "Add someone, or Import a .vcf/.csv/JSON file.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (c) {
        var detail = [c.email, c.phone, c.username ? "@" + c.username : ""].filter(Boolean).join(" · ");
        return '<div class="nxp-card"><strong>' + (c.favorite ? "★ " : "") + esc(c.name || "Unnamed") + "</strong>" +
          "<span>" + esc(detail || "No details") + "</span>" +
          (c.group ? '<span><span class="nxp-tag">' + esc(c.group) + "</span></span>" : "") +
          (c.notes ? "<span>" + esc(c.notes) + "</span>" : "") +
          '<div class="nxp-actions" style="margin:6px 0 0">' +
          (c.email ? '<a class="nxp-btn ghost small" href="mailto:' + esc(c.email) + '">Email</a>' : "") +
          (c.phone ? '<a class="nxp-btn ghost small" href="tel:' + esc(c.phone.replace(/[^\d+]/g, "")) + '">Call</a>' : "") +
          btn("edit", "Edit", "ghost small", ' data-id="' + c.id + '"') +
          btn("fav", c.favorite ? "★" : "☆", "ghost small", ' data-id="' + c.id + '" aria-label="Toggle favorite"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + c.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + c.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderEditor(c) {
      editingId = c ? c.id : null;
      c = c || { name: "", email: "", phone: "", username: "", group: "", notes: "", favorite: false };
      slot.innerHTML = '<div class="nxp-panel"><h3>' + (editingId ? "Edit contact" : "New contact") + '</h3><div class="nxp-stack">' +
        '<div class="nxp-cols">' +
        '<label class="nxp-field">Name<input class="f-name" value="' + esc(c.name) + '"></label>' +
        '<label class="nxp-field">Email<input class="f-email" type="email" value="' + esc(c.email) + '"></label>' +
        '<label class="nxp-field">Phone<input class="f-phone" type="tel" value="' + esc(c.phone) + '"></label>' +
        '<label class="nxp-field">Nexus username<input class="f-username" value="' + esc(c.username) + '"></label>' +
        '<label class="nxp-field">Group<input class="f-group" list="nxp-groups" value="' + esc(c.group) + '" placeholder="Family, Work…">' +
        '<datalist id="nxp-groups">' + groups().map(function (g) { return '<option value="' + esc(g) + '">'; }).join("") + "</datalist></label></div>" +
        '<label class="nxp-field">Notes<textarea class="f-notes" rows="3">' + esc(c.notes) + "</textarea></label>" +
        '<label class="nxp-check"><input type="checkbox" class="f-fav"' + (c.favorite ? " checked" : "") + "> Favorite</label>" +
        '<div class="nxp-actions">' + btn("save", "Save contact") + btn("cancel", "Cancel", "ghost") + "</div></div></div>";
      slot.querySelector(".f-name").focus();
      slot.scrollIntoView && slot.scrollIntoView({ block: "nearest" });
    }
    function vcard(c) {
      return ["BEGIN:VCARD", "VERSION:3.0", "FN:" + (c.name || ""),
        c.email ? "EMAIL:" + c.email : "", c.phone ? "TEL:" + c.phone : "",
        c.group ? "CATEGORIES:" + c.group : "",
        c.notes || c.username ? "NOTE:" + [c.username ? "@" + c.username : "", c.notes].filter(Boolean).join(" ") : "",
        "END:VCARD"].filter(Boolean).join("\r\n");
    }
    on(root, "click", "[data-group]", function (e, el) { group = el.dataset.group; render(); });
    on(root, "input", ".nxp-q", render);
    on(root, "change", ".nxp-sort", render);
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act;
      var c = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") renderEditor(null);
      else if (act === "edit" && c) renderEditor(c);
      else if (act === "cancel") slot.innerHTML = "";
      else if (act === "save") {
        var data = { name: slot.querySelector(".f-name").value.trim(),
          email: slot.querySelector(".f-email").value.trim(),
          phone: slot.querySelector(".f-phone").value.trim(),
          username: slot.querySelector(".f-username").value.trim().replace(/^@/, ""),
          group: slot.querySelector(".f-group").value.trim(),
          notes: slot.querySelector(".f-notes").value.trim(),
          favorite: slot.querySelector(".f-fav").checked };
        if (!data.name) { setStatus(root, "A name is required.", true); return; }
        var existing = state.items.filter(function (x) { return x.id === editingId; })[0];
        if (existing) { Object.assign(existing, data); existing.updated = now(); }
        else state.items.unshift(Object.assign({ id: uid(), created: now(), updated: now() }, data));
        persist(state); slot.innerHTML = ""; render(); setStatus(root, "Contact saved.");
      }
      else if (act === "fav" && c) { c.favorite = !c.favorite; c.updated = now(); persist(state); render(); }
      else if (act === "dup" && c) { state.items.unshift(dupOf(c, "name")); persist(state); render(); }
      else if (act === "del" && c) {
        if (!confirmDo("Delete " + (c.name || "this contact") + "?")) return;
        state.items = state.items.filter(function (x) { return x.id !== c.id; });
        persist(state); render();
      }
      else if (act === "export-vcard") {
        if (!state.items.length) { setStatus(root, "No contacts to export.", true); return; }
        download("nexus-contacts.vcf", state.items.map(vcard).join("\r\n"), "text/vcard");
      }
      else if (act === "export-csv") {
        download("nexus-contacts.csv", toCsv([["name", "email", "phone", "username", "group", "notes", "favorite"]]
          .concat(state.items.map(function (x) { return [x.name, x.email, x.phone, x.username, x.group, x.notes, x.favorite ? "yes" : ""]; }))), "text/csv");
      }
      else if (act === "import") {
        pickFile(".vcf,.csv,.json", false, function (files) {
          readText(files[0]).then(function (text) {
            var added = 0;
            function add(data) {
              if (!data.name && !data.email) return;
              state.items.unshift(Object.assign({ id: uid(), email: "", phone: "", username: "",
                group: "", notes: "", favorite: false, created: now(), updated: now() }, data));
              added++;
            }
            if (/BEGIN:VCARD/i.test(text)) {
              text.split(/BEGIN:VCARD/i).slice(1).forEach(function (card) {
                function field(name) {
                  var m = new RegExp("^" + name + "(?:;[^:]*)?:(.*)$", "im").exec(card);
                  return m ? m[1].trim() : "";
                }
                add({ name: field("FN"), email: field("EMAIL"), phone: field("TEL"),
                  group: field("CATEGORIES"), notes: field("NOTE") });
              });
            } else if (/^\s*[[{]/.test(text)) {
              var data = JSON.parse(text);
              (Array.isArray(data) ? data : data.items || []).forEach(function (x) {
                add({ name: x.name || "", email: x.email || "", phone: x.phone || "",
                  username: x.username || "", group: x.group || "", notes: x.notes || "", favorite: !!x.favorite });
              });
            } else {
              var rows = parseCsv(text);
              var header = (rows[0] || []).map(function (h) { return h.trim().toLowerCase(); });
              var hasHeader = header.indexOf("name") !== -1 || header.indexOf("email") !== -1;
              (hasHeader ? rows.slice(1) : rows).forEach(function (r) {
                function col(name, idx) {
                  var i = header.indexOf(name);
                  return (hasHeader && i !== -1 ? r[i] : r[idx]) || "";
                }
                add({ name: col("name", 0), email: col("email", 1), phone: col("phone", 2),
                  username: col("username", 3), group: col("group", 4), notes: col("notes", 5) });
              });
            }
            if (!added) { setStatus(root, "No contacts found in that file.", true); return; }
            persist(state); render(); setStatus(root, "Imported " + added + " contact" + (added === 1 ? "" : "s") + ".");
          }).catch(function (err) { setStatus(root, "Import failed: " + err.message, true); });
        });
      }
    });
    render();
  }

  /* ================= DOCS ================= */
  function docsState() {
    var raw = loadRaw("docs");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.title || raw.text)) { /* old single editor {title,text} */
      items.push({ id: uid(), title: raw.title || "Untitled document",
        html: textToHtml(raw.text || ""), created: now(), updated: now() });
    }
    var state = { v: 2, items: items };
    save("docs", state);
    return state;
  }
  var DOC_TEMPLATES = {
    blank: ["Untitled document", "<p></p>"],
    letter: ["Letter", "<h2>Dear …,</h2><p>Write your letter here.</p><p>Kind regards,<br>Your name</p>"],
    meeting: ["Meeting notes", "<h2>Meeting notes</h2><p><strong>Date:</strong> </p><p><strong>Attendees:</strong> </p><h3>Discussion</h3><ul><li></li></ul><h3>Action items</h3><ul><li></li></ul>"],
    resume: ["Resume outline", "<h2>Your name</h2><p>Email · Phone · City</p><h3>Experience</h3><p><strong>Role — Company</strong> (dates)</p><ul><li>Achievement</li></ul><h3>Education</h3><p></p><h3>Skills</h3><p></p>"],
    essay: ["Essay", "<h2>Title</h2><h3>Introduction</h3><p></p><h3>Body</h3><p></p><h3>Conclusion</h3><p></p>"]
  };
  function buildDocs(body, app) {
    var state = docsState(), view = "list", currentId = null, saveTimer = null;
    body.innerHTML = head(app, "Write documents with formatting. Autosaves in this browser; download or copy to share — there is no cloud copy.") +
      searchSortBar("Search documents…", [["newest", "Recently edited"], ["oldest", "Oldest first"], ["title", "Title A–Z"]],
        '<select class="nxp-template" aria-label="Template">' +
        Object.keys(DOC_TEMPLATES).map(function (k) { return '<option value="' + k + '">' + DOC_TEMPLATES[k][0] + "</option>"; }).join("") +
        "</select>" + btn("new", "＋ New") + btn("import", "Import", "ghost") + btn("export-all", "Export all", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("docs", root);
    function current() { return state.items.filter(function (d) { return d.id === currentId; })[0]; }
    function renderList() {
      view = "list";
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (d) {
        return matches({ title: d.title, text: htmlToText(d.html) }, q, ["title", "text"]);
      }), root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No documents match" : "No documents yet",
          "Pick a template and tap New, or Import a .txt/.md/.html file.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (d) {
        var text = htmlToText(d.html);
        return '<div class="nxp-card"><button type="button" class="nxp-row-main" data-act="open" data-id="' + d.id +
          '"><strong>' + esc(d.title || "Untitled") + "</strong><span>" + esc(text.slice(0, 140) || "Empty document") +
          "</span><span>" + words(text) + " words · edited " + fmtDate(d.updated) + "</span></button>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + d.id + '"') +
          btn("download", "Download", "ghost small", ' data-id="' + d.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + d.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderEditor(doc) {
      view = "edit"; currentId = doc.id;
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All documents", "ghost") +
        '<span class="nxp-muted" data-saved>Autosaves in this browser</span></div>' +
        '<div class="nxp-stack"><input class="nxp-title" aria-label="Document title" value="' + esc(doc.title) + '" style="font-size:20px;font-weight:800">' +
        '<div class="nxp-formatbar" role="toolbar" aria-label="Formatting">' +
        [["bold", "B", "Bold (Ctrl+B)"], ["italic", "I", "Italic (Ctrl+I)"], ["underline", "U", "Underline (Ctrl+U)"],
         ["strikeThrough", "S", "Strikethrough"], ["insertUnorderedList", "• List", "Bulleted list"],
         ["insertOrderedList", "1. List", "Numbered list"], ["justifyLeft", "⇤", "Align left"],
         ["justifyCenter", "↔", "Align center"], ["justifyRight", "⇥", "Align right"],
         ["undo", "↩", "Undo"], ["redo", "↪", "Redo"], ["removeFormat", "Clear", "Clear formatting"]]
          .map(function (f) {
            return '<button type="button" class="nxp-icon-btn" data-cmd="' + f[0] + '" title="' + f[2] + '" aria-label="' + f[2] + '">' + f[1] + "</button>";
          }).join("") +
        '<select class="nxp-block" aria-label="Paragraph style"><option value="P">Text</option>' +
        '<option value="H2">Heading 1</option><option value="H3">Heading 2</option>' +
        '<option value="BLOCKQUOTE">Quote</option><option value="PRE">Code</option></select>' +
        btn("link", "Link", "ghost small") + "</div>" +
        '<div class="nxp-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Document body"></div>' +
        '<div class="nxp-cols"><label class="nxp-field">Find<input class="nxp-find"></label>' +
        '<label class="nxp-field">Replace with<input class="nxp-replace"></label></div>' +
        '<div class="nxp-actions">' + btn("replace-all", "Replace all", "ghost") +
        '<span class="nxp-muted" data-count></span></div>' +
        '<div class="nxp-actions">' + btn("download-html", "Download HTML") +
        btn("download-txt", "Download text", "ghost") + btn("print", "Print / PDF", "ghost") +
        btn("copy", "Copy text", "ghost") + btn("share", "Share / copy", "ghost") +
        btn("dup", "Duplicate", "ghost", ' data-id="' + doc.id + '"') + "</div>" +
        '<div class="nxp-panel"><h3>Outline</h3><div class="nxp-outline"></div></div></div>';
      var editor = main.querySelector(".nxp-editor");
      editor.innerHTML = sanitizeHtml(doc.html);
      function refreshMeta() {
        var text = editor.innerText || "";
        main.querySelector("[data-count]").textContent =
          words(text) + " words · " + text.length + " characters · ~" + Math.max(1, Math.round(words(text) / 200)) + " min read";
        var heads = editor.querySelectorAll("h2,h3");
        main.querySelector(".nxp-outline").innerHTML = heads.length
          ? Array.prototype.map.call(heads, function (h, i) {
              return '<button type="button" class="nxp-chip" data-outline="' + i + '">' + esc(h.textContent || "Heading") + "</button> ";
            }).join("")
          : '<span class="nxp-muted">Add Heading styles and they will list here.</span>';
      }
      function persistDoc() {
        var d = current(); if (!d) return;
        d.title = main.querySelector(".nxp-title").value;
        d.html = sanitizeHtml(editor.innerHTML);
        d.updated = now();
        if (persist(state)) {
          main.querySelector("[data-saved]").textContent =
            "Saved " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        }
        refreshMeta();
      }
      function schedule() { clearTimeout(saveTimer); saveTimer = setTimeout(persistDoc, 350); }
      editor.addEventListener("input", schedule);
      main.querySelector(".nxp-title").addEventListener("input", schedule);
      main.querySelector(".nxp-block").addEventListener("change", function (e) {
        editor.focus();
        document.execCommand("formatBlock", false, e.target.value);
        schedule();
      });
      on(main, "click", "[data-cmd]", function (e, el) {
        e.preventDefault();
        editor.focus();
        document.execCommand(el.dataset.cmd, false, null);
        schedule();
      });
      on(main, "click", "[data-outline]", function (e, el) {
        var h = editor.querySelectorAll("h2,h3")[Number(el.dataset.outline)];
        if (h) h.scrollIntoView && h.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      refreshMeta();
    }
    function docHtmlFile(doc) {
      return "<!doctype html><html><head><meta charset=utf-8><title>" + esc(doc.title) +
        "</title><style>body{font-family:Georgia,serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.7;color:#1c1f3d}</style></head><body><h1>" +
        esc(doc.title) + "</h1>" + sanitizeHtml(doc.html) + "</body></html>";
    }
    on(root, "input", ".nxp-q", function () { if (view === "list") renderList(); });
    on(root, "change", ".nxp-sort", function () { if (view === "list") renderList(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act;
      var doc = state.items.filter(function (d) { return d.id === (el.dataset.id || currentId); })[0];
      if (act === "new") {
        var tpl = DOC_TEMPLATES[root.querySelector(".nxp-template").value] || DOC_TEMPLATES.blank;
        var created = { id: uid(), title: tpl[0], html: tpl[1], created: now(), updated: now() };
        state.items.unshift(created); persist(state); renderEditor(created);
      }
      else if (act === "open" && doc) renderEditor(doc);
      else if (act === "back") renderList();
      else if (act === "dup" && doc) {
        state.items.unshift(dupOf(doc, "title")); persist(state);
        if (view === "list") renderList(); else setStatus(root, "Duplicated — find the copy in All documents.");
      }
      else if (act === "del" && doc) {
        if (!confirmDo('Delete "' + (doc.title || "Untitled") + '"?')) return;
        state.items = state.items.filter(function (d) { return d.id !== doc.id; });
        persist(state); renderList();
      }
      else if (act === "download" && doc) download(slug(doc.title, "document") + ".html", docHtmlFile(doc), "text/html");
      else if (act === "download-html" && doc) download(slug(doc.title, "document") + ".html", docHtmlFile(doc), "text/html");
      else if (act === "download-txt" && doc) download(slug(doc.title, "document") + ".txt", doc.title + "\n\n" + htmlToText(doc.html));
      else if (act === "copy" && doc) copyText(root, htmlToText(doc.html));
      else if (act === "share" && doc) shareText(root, doc.title, doc.title + "\n\n" + htmlToText(doc.html));
      else if (act === "print" && doc) {
        var frame = document.createElement("iframe");
        frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
        frame.srcdoc = docHtmlFile(doc);
        document.body.appendChild(frame);
        frame.onload = function () {
          try { frame.contentWindow.focus(); frame.contentWindow.print(); }
          catch (err) { setStatus(root, "Printing was blocked — download the HTML and print that.", true); }
          setTimeout(function () { frame.remove(); }, 1500);
        };
      }
      else if (act === "link") {
        var url = window.prompt("Link URL (https://…)");
        if (url) {
          main.querySelector(".nxp-editor").focus();
          document.execCommand("createLink", false, safeUrl(url));
        }
      }
      else if (act === "replace-all" && doc) {
        var find = main.querySelector(".nxp-find").value;
        if (!find) { setStatus(root, "Type something to find first.", true); return; }
        var editor = main.querySelector(".nxp-editor");
        var count = (editor.innerText.split(find).length - 1);
        /* replace in text nodes only, keeping formatting */
        var walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (n) {
          if (n.nodeValue.indexOf(find) !== -1) {
            n.nodeValue = n.nodeValue.split(find).join(main.querySelector(".nxp-replace").value);
          }
        });
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        setStatus(root, count ? "Replaced " + count + " occurrence" + (count === 1 ? "" : "s") + " (within formatted runs)." : "No matches found.", !count);
      }
      else if (act === "export-all") exportJson("nexus-docs.json", state);
      else if (act === "import") {
        pickFile(".txt,.md,.html,.json", false, function (files) {
          readText(files[0]).then(function (text) {
            var added = 0;
            if (/\.json$/i.test(files[0].name)) {
              var data = JSON.parse(text);
              (Array.isArray(data) ? data : data.items || []).forEach(function (d) {
                state.items.unshift({ id: uid(), title: d.title || "Imported document",
                  html: sanitizeHtml(d.html || textToHtml(d.text || "")), created: now(), updated: now() });
                added++;
              });
            } else {
              state.items.unshift({ id: uid(), title: files[0].name.replace(/\.[^.]+$/, ""),
                html: /\.html?$/i.test(files[0].name) ? sanitizeHtml(text) : textToHtml(text),
                created: now(), updated: now() });
              added = 1;
            }
            persist(state); renderList();
            setStatus(root, "Imported " + added + " document" + (added === 1 ? "" : "s") + ".");
          }).catch(function (err) { setStatus(root, "Import failed: " + err.message, true); });
        });
      }
    });
    renderList();
  }

  /* ================= SHEETS =================
     Safe formula engine: hand-written parser, no eval. Supports arithmetic,
     comparisons, ranges and SUM/AVERAGE/MIN/MAX/COUNT/COUNTA/PRODUCT/ROUND/
     ABS/SQRT/POWER/IF/LEN/UPPER/LOWER/CONCAT with Excel-style error codes. */
  function colName(c) {
    var s = "";
    c += 1;
    while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); }
    return s;
  }
  function colIndex(letters) {
    var n = 0;
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }
  function sheetError(code) { var e = new Error(code); e.sheetCode = code; return e; }
  function tokenizeFormula(src) {
    var tokens = [], i = 0;
    while (i < src.length) {
      var c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var num = /^[0-9]*\.?[0-9]+([eE][+-]?[0-9]+)?/.exec(src.slice(i));
        if (!num) throw sheetError("#VALUE!");
        tokens.push({ t: "num", v: parseFloat(num[0]) }); i += num[0].length; continue;
      }
      if (c === '"') {
        var end = src.indexOf('"', i + 1);
        if (end === -1) throw sheetError("#VALUE!");
        tokens.push({ t: "str", v: src.slice(i + 1, end) }); i = end + 1; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var word = /^[A-Za-z_]+/.exec(src.slice(i))[0];
        var rest = src.slice(i + word.length);
        var rowMatch = /^[0-9]+/.exec(rest);
        if (rowMatch && rest[rowMatch[0].length] !== "(") {
          tokens.push({ t: "ref", v: (word + rowMatch[0]).toUpperCase() });
          i += word.length + rowMatch[0].length;
        } else {
          tokens.push({ t: "name", v: word.toUpperCase() });
          i += word.length;
        }
        continue;
      }
      var two = src.slice(i, i + 2);
      if (["<=", ">=", "<>"].indexOf(two) !== -1) { tokens.push({ t: "op", v: two }); i += 2; continue; }
      if ("+-*/%^(),:=<>".indexOf(c) !== -1) { tokens.push({ t: "op", v: c }); i++; continue; }
      throw sheetError("#NAME?");
    }
    return tokens;
  }
  function parseFormula(src) {
    var tokens = tokenizeFormula(src), pos = 0;
    function peek() { return tokens[pos]; }
    function eat(v) {
      if (peek() && peek().t === "op" && peek().v === v) { pos++; return true; }
      return false;
    }
    function expect(v) { if (!eat(v)) throw sheetError("#VALUE!"); }
    function parseComparison() {
      var left = parseAdditive();
      var t = peek();
      if (t && t.t === "op" && ["=", "<>", "<", ">", "<=", ">="].indexOf(t.v) !== -1) {
        pos++;
        return { t: "cmp", op: t.v, a: left, b: parseAdditive() };
      }
      return left;
    }
    function parseAdditive() {
      var left = parseMultiplicative();
      while (peek() && peek().t === "op" && (peek().v === "+" || peek().v === "-")) {
        var op = tokens[pos++].v;
        left = { t: "bin", op: op, a: left, b: parseMultiplicative() };
      }
      return left;
    }
    function parseMultiplicative() {
      var left = parsePower();
      while (peek() && peek().t === "op" && ["*", "/", "%"].indexOf(peek().v) !== -1) {
        var op = tokens[pos++].v;
        left = { t: "bin", op: op, a: left, b: parsePower() };
      }
      return left;
    }
    function parsePower() {
      var left = parseUnary();
      if (eat("^")) return { t: "bin", op: "^", a: left, b: parsePower() };
      return left;
    }
    function parseUnary() {
      if (eat("-")) return { t: "un", op: "-", a: parseUnary() };
      if (eat("+")) return parseUnary();
      return parsePrimary();
    }
    function parsePrimary() {
      var t = tokens[pos++];
      if (!t) throw sheetError("#VALUE!");
      if (t.t === "num" || t.t === "str") return t;
      if (t.t === "ref") {
        if (eat(":")) {
          var end = tokens[pos++];
          if (!end || end.t !== "ref") throw sheetError("#REF!");
          return { t: "range", a: t.v, b: end.v };
        }
        return t;
      }
      if (t.t === "name") {
        if (t.v === "TRUE") return { t: "num", v: 1 };
        if (t.v === "FALSE") return { t: "num", v: 0 };
        expect("(");
        var args = [];
        if (!eat(")")) {
          args.push(parseComparison());
          while (eat(",")) args.push(parseComparison());
          expect(")");
        }
        return { t: "call", name: t.v, args: args };
      }
      if (t.t === "op" && t.v === "(") {
        var inner = parseComparison();
        expect(")");
        return inner;
      }
      throw sheetError("#VALUE!");
    }
    var ast = parseComparison();
    if (pos < tokens.length) throw sheetError("#VALUE!");
    return ast;
  }
  function refCoords(ref) {
    var m = /^([A-Z]+)([0-9]+)$/.exec(ref);
    if (!m) throw sheetError("#REF!");
    var r = parseInt(m[2], 10) - 1, c = colIndex(m[1]);
    if (r < 0 || r > 9999 || c > 255) throw sheetError("#REF!");
    return { r: r, c: c };
  }
  function cellValue(tab, r, c, stack) {
    var raw = String(((tab.rows[r] || [])[c]) == null ? "" : tab.rows[r][c]);
    if (raw === "") return "";
    if (raw.charAt(0) !== "=") {
      var n = Number(raw.replace(/[$,]/g, ""));
      return raw.trim() !== "" && !isNaN(n) && /^[+-]?[$]?[0-9][0-9,]*(\.[0-9]+)?%?$/.test(raw.trim())
        ? (/%$/.test(raw.trim()) ? n / 100 : n) : raw;
    }
    var key = r + ":" + c;
    if (stack[key]) throw sheetError("#CYCLE!");
    stack[key] = 1;
    try {
      var result = evalNode(parseFormula(raw.slice(1)), tab, stack);
      if (typeof result === "number" && !isFinite(result)) throw sheetError("#NUM!");
      return result;
    } finally { delete stack[key]; }
  }
  function toNumber(v) {
    if (typeof v === "number") return v;
    if (v === "" || v == null) return 0;
    var n = Number(v);
    if (isNaN(n)) throw sheetError("#VALUE!");
    return n;
  }
  function evalNode(node, tab, stack) {
    var a, b, i;
    switch (node.t) {
      case "num": case "str": return node.v;
      case "ref": {
        var rc = refCoords(node.v);
        return cellValue(tab, rc.r, rc.c, stack);
      }
      case "range": throw sheetError("#VALUE!"); /* ranges only inside functions */
      case "un": return -toNumber(evalNode(node.a, tab, stack));
      case "bin": {
        a = toNumber(evalNode(node.a, tab, stack));
        b = toNumber(evalNode(node.b, tab, stack));
        if (node.op === "+") return a + b;
        if (node.op === "-") return a - b;
        if (node.op === "*") return a * b;
        if (node.op === "/") { if (b === 0) throw sheetError("#DIV/0!"); return a / b; }
        if (node.op === "%") { if (b === 0) throw sheetError("#DIV/0!"); return a % b; }
        if (node.op === "^") return Math.pow(a, b);
        throw sheetError("#VALUE!");
      }
      case "cmp": {
        a = evalNode(node.a, tab, stack); b = evalNode(node.b, tab, stack);
        if (typeof a === "string" && typeof b === "string") { a = a.toLowerCase(); b = b.toLowerCase(); }
        else { a = toNumber(a); b = toNumber(b); }
        var res = node.op === "=" ? a === b : node.op === "<>" ? a !== b :
          node.op === "<" ? a < b : node.op === ">" ? a > b :
          node.op === "<=" ? a <= b : a >= b;
        return res ? 1 : 0;
      }
      case "call": return evalCall(node, tab, stack);
    }
    throw sheetError("#VALUE!");
  }
  function evalCall(node, tab, stack) {
    var name = node.name;
    if (name === "IF") {
      if (node.args.length < 2) throw sheetError("#VALUE!");
      var cond = evalNode(node.args[0], tab, stack);
      var truthy = typeof cond === "string" ? cond.toLowerCase() === "true" : toNumber(cond) !== 0;
      return truthy ? evalNode(node.args[1], tab, stack)
        : (node.args[2] ? evalNode(node.args[2], tab, stack) : 0);
    }
    var values = [];
    node.args.forEach(function (arg) {
      if (arg.t === "range") {
        var a = refCoords(arg.a), b = refCoords(arg.b);
        var r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r);
        var c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
        if ((r2 - r1 + 1) * (c2 - c1 + 1) > 20000) throw sheetError("#VALUE!");
        for (var r = r1; r <= r2; r++)
          for (var c = c1; c <= c2; c++) values.push(cellValue(tab, r, c, stack));
      } else values.push(evalNode(arg, tab, stack));
    });
    var nums = values.filter(function (v) { return typeof v === "number"; });
    switch (name) {
      case "SUM": return nums.reduce(function (s, n) { return s + n; }, 0);
      case "PRODUCT": return nums.length ? nums.reduce(function (s, n) { return s * n; }, 1) : 0;
      case "AVERAGE": case "AVG":
        if (!nums.length) throw sheetError("#DIV/0!");
        return nums.reduce(function (s, n) { return s + n; }, 0) / nums.length;
      case "MIN": return nums.length ? Math.min.apply(null, nums) : 0;
      case "MAX": return nums.length ? Math.max.apply(null, nums) : 0;
      case "COUNT": return nums.length;
      case "COUNTA": return values.filter(function (v) { return v !== "" && v != null; }).length;
      case "ROUND": {
        var places = values.length > 1 ? toNumber(values[1]) : 0;
        var f = Math.pow(10, places);
        return Math.round(toNumber(values[0]) * f) / f;
      }
      case "ABS": return Math.abs(toNumber(values[0]));
      case "SQRT": {
        var x = toNumber(values[0]);
        if (x < 0) throw sheetError("#NUM!");
        return Math.sqrt(x);
      }
      case "POWER": return Math.pow(toNumber(values[0]), toNumber(values[1]));
      case "LEN": return String(values[0] == null ? "" : values[0]).length;
      case "UPPER": return String(values[0] == null ? "" : values[0]).toUpperCase();
      case "LOWER": return String(values[0] == null ? "" : values[0]).toLowerCase();
      case "CONCAT": return values.map(function (v) { return String(v == null ? "" : v); }).join("");
      default: throw sheetError("#NAME?");
    }
  }
  function displayCell(tab, r, c) {
    try {
      var v = cellValue(tab, r, c, {});
      if (typeof v === "number") return String(Math.round(v * 1e10) / 1e10);
      return String(v);
    } catch (e) { return e.sheetCode || "#ERROR!"; }
  }
  function sheetsState() {
    var raw = loadRaw("sheets");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var rows = Array.isArray(raw) && raw.length ? raw
      : [["Item", "Amount"], ["Example", "10"], ["Example 2", "20"], ["Total", "=SUM(B2:B3)"]];
    var state = { v: 2, items: [{ id: uid(), title: "My spreadsheet", created: now(), updated: now(),
      tabs: [{ id: uid(), name: "Sheet1", rows: rows }] }] };
    save("sheets", state);
    return state;
  }
  function buildSheets(body, app) {
    var state = sheetsState(), bookId = null, tabId = null, sel = { r: 0, c: 0 };
    body.innerHTML = head(app, "Spreadsheets with safe formulas — try =SUM(B2:B9), =AVERAGE(A1:A5) or =IF(B2>10,\"big\",\"small\"). Autosaves here.") +
      searchSortBar("Search spreadsheets…", [["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("new", "＋ New") + btn("import", "Import CSV/JSON", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("sheets", root);
    function book() { return state.items.filter(function (b) { return b.id === bookId; })[0]; }
    function tab() {
      var b = book();
      return b && (b.tabs.filter(function (t) { return t.id === tabId; })[0] || b.tabs[0]);
    }
    function renderList() {
      bookId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (b) { return matches(b, q, ["title"]); }),
        root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No spreadsheets match" : "No spreadsheets yet",
          "Tap New, or Import a CSV file.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (b) {
        return '<div class="nxp-card"><button type="button" class="nxp-row-main" data-act="open" data-id="' + b.id +
          '"><strong>' + esc(b.title) + "</strong><span>" + b.tabs.length + " tab" + (b.tabs.length === 1 ? "" : "s") +
          " · edited " + fmtDate(b.updated) + "</span></button>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + b.id + '"') +
          btn("export-book", "Export JSON", "ghost small", ' data-id="' + b.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + b.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderBook() {
      var b = book(), t = tab();
      if (!b || !t) { renderList(); return; }
      tabId = t.id;
      var cols = Math.max(4, Math.max.apply(null, t.rows.map(function (r) { return r.length; }).concat([0])));
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All spreadsheets", "ghost") +
        '<input class="nxp-book-title" aria-label="Spreadsheet title" value="' + esc(b.title) + '" style="flex:1;min-width:160px;font-weight:800"></div>' +
        '<div class="nxp-chips">' + b.tabs.map(function (tb) {
          return '<button type="button" class="nxp-chip' + (tb.id === t.id ? " on" : "") + '" data-tab="' + tb.id + '">' + esc(tb.name) + "</button>";
        }).join("") + btn("add-tab", "＋ Tab", "ghost small") +
        btn("rename-tab", "Rename tab", "ghost small") + btn("dup-tab", "Duplicate tab", "ghost small") +
        (b.tabs.length > 1 ? btn("del-tab", "Delete tab", "danger small") : "") + "</div>" +
        '<div class="nxp-toolbar"><span class="nxp-tag" data-cellref>A1</span>' +
        '<input class="nxp-formula" aria-label="Formula bar" placeholder="Cell value or =FORMULA" style="flex:1;min-width:180px">' +
        btn("apply-formula", "Set cell", "ghost small") + "</div>" +
        '<div class="nxp-table-wrap"><table class="nxp-table nxp-sheet"><thead><tr><th></th>' +
        Array.from({ length: cols }, function (_, c) { return "<th>" + colName(c) + "</th>"; }).join("") +
        "</tr></thead><tbody>" +
        t.rows.map(function (row, r) {
          return "<tr><th>" + (r + 1) + "</th>" + Array.from({ length: cols }, function (_, c) {
            var raw = row[c] == null ? "" : String(row[c]);
            var shown = raw.charAt(0) === "=" ? displayCell(t, r, c) : raw;
            return '<td' + (sel.r === r && sel.c === c ? ' class="sel"' : "") + '><input data-r="' + r + '" data-c="' + c +
              '" value="' + esc(shown) + '" data-raw="' + esc(raw) + '" aria-label="Cell ' + colName(c) + (r + 1) +
              (raw.charAt(0) === "=" ? ", formula " + raw : "") + '"></td>';
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>" +
        '<div class="nxp-actions">' + btn("add-row", "Add row", "ghost") + btn("add-col", "Add column", "ghost") +
        btn("del-row", "Delete selected row", "ghost") + btn("del-col", "Delete selected column", "ghost") +
        btn("csv-values", "CSV (values)") + btn("csv-formulas", "CSV (formulas)", "ghost") +
        btn("export-book", "Export JSON", "ghost", ' data-id="' + b.id + '"') + "</div>" +
        '<p class="nxp-note">Functions: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, PRODUCT, ROUND, ABS, SQRT, POWER, IF, LEN, UPPER, LOWER, CONCAT. ' +
        "Errors show as #DIV/0!, #VALUE!, #REF!, #NAME?, #NUM! or #CYCLE!. Enter moves down; arrow keys move between cells.</p>";
      updateFormulaBar();
    }
    function updateFormulaBar() {
      var t = tab(); if (!t) return;
      var ref = main.querySelector("[data-cellref]"), bar = main.querySelector(".nxp-formula");
      if (!ref || !bar) return;
      ref.textContent = colName(sel.c) + (sel.r + 1);
      bar.value = String(((t.rows[sel.r] || [])[sel.c]) || "");
    }
    function refreshCells() {
      /* Recalculate in place so focus, Tab order and selection survive edits. */
      var t = tab(); if (!t) return;
      main.querySelectorAll(".nxp-sheet input").forEach(function (input) {
        var r = Number(input.dataset.r), c = Number(input.dataset.c);
        var raw = String(((t.rows[r] || [])[c]) == null ? "" : t.rows[r][c]);
        input.dataset.raw = raw;
        if (document.activeElement !== input) {
          input.value = raw.charAt(0) === "=" ? displayCell(t, r, c) : raw;
        }
      });
      updateFormulaBar();
    }
    function setCell(r, c, value) {
      var b = book(), t = tab();
      while (t.rows.length <= r) t.rows.push([]);
      t.rows[r][c] = value;
      b.updated = now();
      persist(state);
      refreshCells();
    }
    on(root, "input", ".nxp-q", function () { if (!bookId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!bookId) renderList(); });
    on(main, "focusin", ".nxp-sheet input", function (e, el) {
      sel = { r: Number(el.dataset.r), c: Number(el.dataset.c) };
      el.value = el.dataset.raw;
      main.querySelectorAll(".nxp-sheet td.sel").forEach(function (td) { td.classList.remove("sel"); });
      el.closest("td").classList.add("sel");
      updateFormulaBar();
    });
    on(main, "focusout", ".nxp-sheet input", function (e, el) {
      var r = Number(el.dataset.r), c = Number(el.dataset.c);
      if (el.value !== el.dataset.raw) setCell(r, c, el.value);
      else {
        var t = tab();
        el.value = el.dataset.raw.charAt(0) === "=" ? displayCell(t, r, c) : el.dataset.raw;
      }
    });
    on(main, "keydown", ".nxp-sheet input", function (e, el) {
      var r = Number(el.dataset.r), c = Number(el.dataset.c), t = tab();
      var cols = Math.max.apply(null, t.rows.map(function (row) { return row.length; }).concat([4]));
      var target = null;
      if (e.key === "Enter") target = [Math.min(r + 1, t.rows.length - 1), c];
      else if (e.key === "ArrowDown") target = [Math.min(r + 1, t.rows.length - 1), c];
      else if (e.key === "ArrowUp") target = [Math.max(r - 1, 0), c];
      else if (e.key === "ArrowRight" && el.selectionStart === el.value.length) target = [r, Math.min(c + 1, cols - 1)];
      else if (e.key === "ArrowLeft" && el.selectionStart === 0) target = [r, Math.max(c - 1, 0)];
      if (target) {
        e.preventDefault();
        if (el.value !== el.dataset.raw) { setCell(r, c, el.value); }
        var next = main.querySelector('input[data-r="' + target[0] + '"][data-c="' + target[1] + '"]');
        if (next) { next.focus(); next.select(); }
      }
    });
    on(main, "input", ".nxp-book-title", function (e, el) {
      var b = book(); if (!b) return;
      b.title = el.value; b.updated = now(); persist(state);
    });
    on(root, "click", "[data-tab]", function (e, el) { tabId = el.dataset.tab; sel = { r: 0, c: 0 }; renderBook(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, b = book(), t = tab();
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled spreadsheet", created: now(), updated: now(),
          tabs: [{ id: uid(), name: "Sheet1", rows: [["", ""], ["", ""], ["", ""], ["", ""]] }] };
        state.items.unshift(created); persist(state);
        bookId = created.id; tabId = created.tabs[0].id; sel = { r: 0, c: 0 }; renderBook();
      }
      else if (act === "open" && target) { bookId = target.id; tabId = target.tabs[0].id; sel = { r: 0, c: 0 }; renderBook(); }
      else if (act === "back") renderList();
      else if (act === "dup" && target) {
        var copy = dupOf(target, "title");
        copy.tabs = copy.tabs.map(function (tb) { tb.id = uid(); return tb; });
        state.items.unshift(copy); persist(state); renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete "' + target.title + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "export-book" && (target || b)) exportJson(slug((target || b).title, "spreadsheet") + ".json", target || b);
      else if (act === "add-tab" && b) {
        var nt = { id: uid(), name: "Sheet" + (b.tabs.length + 1), rows: [["", ""], ["", ""]] };
        b.tabs.push(nt); tabId = nt.id; b.updated = now(); persist(state); renderBook();
      }
      else if (act === "rename-tab" && b && t) {
        var name = window.prompt("Tab name", t.name);
        if (name && name.trim()) { t.name = name.trim(); b.updated = now(); persist(state); renderBook(); }
      }
      else if (act === "dup-tab" && b && t) {
        var dt = clone(t); dt.id = uid(); dt.name = t.name + " copy";
        b.tabs.push(dt); tabId = dt.id; b.updated = now(); persist(state); renderBook();
      }
      else if (act === "del-tab" && b && t && b.tabs.length > 1) {
        if (!confirmDo('Delete tab "' + t.name + '"?')) return;
        b.tabs = b.tabs.filter(function (x) { return x.id !== t.id; });
        tabId = b.tabs[0].id; b.updated = now(); persist(state); renderBook();
      }
      else if (act === "apply-formula" && t) setCell(sel.r, sel.c, main.querySelector(".nxp-formula").value);
      else if (act === "add-row" && t) { t.rows.push([]); b.updated = now(); persist(state); renderBook(); }
      else if (act === "add-col" && t) {
        t.rows.forEach(function (row) { row.push(""); });
        b.updated = now(); persist(state); renderBook();
      }
      else if (act === "del-row" && t) {
        if (t.rows.length <= 1) { setStatus(root, "A sheet needs at least one row.", true); return; }
        t.rows.splice(sel.r, 1); sel.r = Math.max(0, sel.r - 1);
        b.updated = now(); persist(state); renderBook();
      }
      else if (act === "del-col" && t) {
        t.rows.forEach(function (row) { row.splice(sel.c, 1); });
        sel.c = Math.max(0, sel.c - 1);
        b.updated = now(); persist(state); renderBook();
      }
      else if ((act === "csv-values" || act === "csv-formulas") && t) {
        var cols = Math.max.apply(null, t.rows.map(function (r) { return r.length; }).concat([0]));
        var rows = t.rows.map(function (row, r) {
          return Array.from({ length: cols }, function (_, c) {
            return act === "csv-values" ? displayCell(t, r, c) : String(row[c] || "");
          });
        });
        download(slug(b.title, "spreadsheet") + "-" + slug(t.name, "sheet") + ".csv", toCsv(rows), "text/csv");
      }
      else if (act === "import") {
        pickFile(".csv,.json", false, function (files) {
          readText(files[0]).then(function (text) {
            if (/\.json$/i.test(files[0].name)) {
              var data = JSON.parse(text);
              var books = Array.isArray(data) ? data : (data.items || [data]);
              var added = 0;
              books.forEach(function (bk) {
                if (!bk || !Array.isArray(bk.tabs)) return;
                state.items.unshift({ id: uid(), title: bk.title || "Imported spreadsheet",
                  created: now(), updated: now(),
                  tabs: bk.tabs.map(function (tb) {
                    return { id: uid(), name: tb.name || "Sheet1",
                      rows: (tb.rows || []).map(function (r) { return (r || []).map(function (c) { return String(c == null ? "" : c); }); }) };
                  }) });
                added++;
              });
              if (!added) { setStatus(root, "No spreadsheet found in that JSON.", true); return; }
              persist(state); renderList(); setStatus(root, "Imported " + added + " spreadsheet(s).");
            } else {
              var rows = parseCsv(text);
              if (!rows.length) { setStatus(root, "That CSV looks empty.", true); return; }
              var created2 = { id: uid(), title: files[0].name.replace(/\.csv$/i, ""),
                created: now(), updated: now(), tabs: [{ id: uid(), name: "Sheet1", rows: rows }] };
              state.items.unshift(created2); persist(state);
              bookId = created2.id; tabId = created2.tabs[0].id; renderBook();
              setStatus(root, "Imported " + rows.length + " rows. Formulas in the CSV are live.");
            }
          }).catch(function (err) { setStatus(root, "Import failed: " + err.message, true); });
        });
      }
    });
    renderList();
  }

  /* ================= SLIDES ================= */
  var SLIDE_THEMES = {
    violet: ["#6d4bd8", "#38c6d8"], sunset: ["#e8542f", "#f59e0b"],
    forest: ["#0b7a5c", "#12c48b"], ocean: ["#2563eb", "#06b6d4"],
    rose: ["#ff4d6d", "#7c3aed"], mono: ["#141a3c", "#334155"]
  };
  function slidesState() {
    var raw = loadRaw("slides");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (Array.isArray(raw) && raw.length) { /* old [{title,body}] */
      items.push({ id: uid(), title: raw[0].title || "My presentation", theme: "violet",
        created: now(), updated: now(),
        slides: raw.map(function (s) {
          return { id: uid(), layout: "bullets", title: s.title || "", body: s.body || "", notes: "" };
        }) });
    }
    var state = { v: 2, items: items };
    save("slides", state);
    return state;
  }
  function slideInner(s) {
    var lines = String(s.body || "").split("\n").filter(function (l) { return l.trim(); });
    if (s.layout === "title") return "<h3>" + esc(s.title || "Untitled") + "</h3><p>" + esc(s.body || "") + "</p>";
    if (s.layout === "quote") return "<p>“" + esc(s.body || s.title || "") + "”</p><p>— " + esc(s.title || "") + "</p>";
    return "<h3>" + esc(s.title || "Untitled") + "</h3>" +
      (lines.length ? "<ul>" + lines.map(function (l) { return "<li>" + esc(l.replace(/^[-•]\s*/, "")) + "</li>"; }).join("") + "</ul>" : "");
  }
  function buildSlides(body, app) {
    var state = slidesState(), deckId = null, idx = 0;
    body.innerHTML = head(app, "Build decks with themes, present full-screen, and download a standalone HTML deck. Saved in this browser.") +
      searchSortBar("Search decks…", [["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("new", "＋ New deck") + btn("import", "Import", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("slides", root);
    function deck() { return state.items.filter(function (d) { return d.id === deckId; })[0]; }
    function renderList() {
      deckId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (d) { return matches(d, q, ["title"]); }),
        root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No decks match" : "No decks yet",
          "Tap New deck to start, or Import a Nexus Slides JSON file.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (d) {
        var theme = SLIDE_THEMES[d.theme] || SLIDE_THEMES.violet;
        return '<div class="nxp-card"><div class="nxp-stage" style="min-height:130px;padding:18px;margin:0;background:linear-gradient(140deg,' +
          theme[0] + "," + theme[1] + ')"><h3 style="font-size:24px">' + esc(d.title || "Untitled") + "</h3></div>" +
          "<span>" + d.slides.length + " slides · edited " + fmtDate(d.updated) + "</span>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("open", "Edit", "", ' data-id="' + d.id + '"') +
          btn("present", "Present", "ghost small", ' data-id="' + d.id + '"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + d.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + d.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderDeck() {
      var d = deck(); if (!d) { renderList(); return; }
      idx = Math.max(0, Math.min(idx, d.slides.length - 1));
      var s = d.slides[idx], theme = SLIDE_THEMES[d.theme] || SLIDE_THEMES.violet;
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All decks", "ghost") +
        '<input class="nxp-deck-title" aria-label="Deck title" value="' + esc(d.title) + '" style="flex:1;min-width:150px;font-weight:800">' +
        '<select class="nxp-theme" aria-label="Theme">' + Object.keys(SLIDE_THEMES).map(function (k) {
          return '<option value="' + k + '"' + (d.theme === k ? " selected" : "") + ">" + k[0].toUpperCase() + k.slice(1) + "</option>";
        }).join("") + "</select>" + btn("present", "▶ Present") + "</div>" +
        '<div class="nxp-stage" style="background:linear-gradient(140deg,' + theme[0] + "," + theme[1] + ')">' +
        slideInner(s) + "<small>" + (idx + 1) + " / " + d.slides.length + "</small></div>" +
        '<div class="nxp-chips">' + d.slides.map(function (sl, i) {
          return '<button type="button" class="nxp-chip' + (i === idx ? " on" : "") + '" data-slide="' + i + '">' +
            (i + 1) + ". " + esc((sl.title || "Untitled").slice(0, 22)) + "</button>";
        }).join("") + "</div>" +
        '<div class="nxp-stack">' +
        '<div class="nxp-cols"><label class="nxp-field">Slide title<input class="nxp-s-title" value="' + esc(s.title) + '"></label>' +
        '<label class="nxp-field">Layout<select class="nxp-s-layout">' +
        [["title", "Title slide"], ["bullets", "Title + bullets"], ["quote", "Quote"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (s.layout === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label></div>" +
        '<label class="nxp-field">Body (one bullet per line)<textarea class="nxp-s-body" rows="6">' + esc(s.body) + "</textarea></label>" +
        '<label class="nxp-field">Speaker notes<textarea class="nxp-s-notes" rows="3">' + esc(s.notes || "") + "</textarea></label>" +
        '<div class="nxp-actions">' + btn("prev", "‹ Prev", "ghost") + btn("next", "Next ›", "ghost") +
        btn("add-slide", "＋ Slide") + btn("dup-slide", "Duplicate slide", "ghost") +
        btn("move-left", "Move ←", "ghost") + btn("move-right", "Move →", "ghost") +
        (d.slides.length > 1 ? btn("del-slide", "Delete slide", "danger") : "") + "</div>" +
        '<div class="nxp-actions">' + btn("download-html", "Download deck HTML") +
        btn("download-txt", "Download text + notes", "ghost") + btn("export", "Export JSON", "ghost") +
        btn("share", "Share / copy outline", "ghost") + "</div></div>";
      function bindField(selector, key) {
        main.querySelector(selector).addEventListener("input", function (e) {
          s[key] = e.target.value; d.updated = now(); persist(state);
          var stage = main.querySelector(".nxp-stage");
          stage.innerHTML = slideInner(s) + "<small>" + (idx + 1) + " / " + d.slides.length + "</small>";
        });
      }
      bindField(".nxp-s-title", "title");
      bindField(".nxp-s-body", "body");
      bindField(".nxp-s-notes", "notes");
      main.querySelector(".nxp-s-layout").addEventListener("change", function (e) {
        s.layout = e.target.value; d.updated = now(); persist(state); renderDeck();
      });
      main.querySelector(".nxp-deck-title").addEventListener("input", function (e) {
        d.title = e.target.value; d.updated = now(); persist(state);
      });
      main.querySelector(".nxp-theme").addEventListener("change", function (e) {
        d.theme = e.target.value; d.updated = now(); persist(state); renderDeck();
      });
    }
    function present(d) {
      if (!d || !d.slides.length) return;
      var theme = SLIDE_THEMES[d.theme] || SLIDE_THEMES.violet, pIdx = 0;
      var overlay = document.createElement("div");
      overlay.className = "nxp-present";
      overlay.style.background = "linear-gradient(140deg," + theme[0] + "," + theme[1] + ")";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-label", "Presenting " + d.title);
      document.body.appendChild(overlay);
      function draw() {
        overlay.innerHTML = slideInner(d.slides[pIdx]) +
          '<div class="nxp-present-bar"><button type="button" class="nxp-btn ghost" data-p="prev">‹</button>' +
          "<span>" + (pIdx + 1) + " / " + d.slides.length + "</span>" +
          '<button type="button" class="nxp-btn ghost" data-p="next">›</button>' +
          '<button type="button" class="nxp-btn ghost" data-p="exit">Exit (Esc)</button></div>';
      }
      function close() {
        document.removeEventListener("keydown", onKey, true);
        overlay.remove();
        if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      }
      function onKey(e) {
        if (e.key === "Escape") { e.preventDefault(); close(); }
        else if (["ArrowRight", "ArrowDown", " ", "PageDown"].indexOf(e.key) !== -1) {
          e.preventDefault(); pIdx = Math.min(pIdx + 1, d.slides.length - 1); draw();
        } else if (["ArrowLeft", "ArrowUp", "PageUp"].indexOf(e.key) !== -1) {
          e.preventDefault(); pIdx = Math.max(pIdx - 1, 0); draw();
        }
      }
      overlay.addEventListener("click", function (e) {
        var b = e.target.closest("[data-p]");
        if (b) {
          e.stopPropagation();
          if (b.dataset.p === "exit") close();
          else if (b.dataset.p === "next") { pIdx = Math.min(pIdx + 1, d.slides.length - 1); draw(); }
          else { pIdx = Math.max(pIdx - 1, 0); draw(); }
        } else { pIdx = Math.min(pIdx + 1, d.slides.length - 1); draw(); }
      });
      document.addEventListener("keydown", onKey, true);
      draw();
      if (overlay.requestFullscreen) overlay.requestFullscreen().catch(function () {});
    }
    function deckHtml(d) {
      var theme = SLIDE_THEMES[d.theme] || SLIDE_THEMES.violet;
      var slides = d.slides.map(function (s) {
        return '<section class="slide">' + slideInner(s) + "</section>";
      }).join("\n");
      return "<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" +
        esc(d.title) + "</title><style>body{margin:0;font-family:system-ui;background:linear-gradient(140deg," + theme[0] + "," + theme[1] +
        ");color:#fff}.slide{min-height:100dvh;display:grid;place-content:center;text-align:center;padding:6vw;box-sizing:border-box}" +
        "h3{font-size:clamp(32px,6vw,64px);margin:0 0 16px}p,ul{font-size:clamp(18px,3vw,28px);line-height:1.6;white-space:pre-wrap}ul{text-align:left}" +
        ".bar{position:fixed;bottom:16px;left:0;right:0;text-align:center}button{min-height:44px;padding:10px 18px;border-radius:999px;border:0;cursor:pointer;font:inherit;font-weight:700}</style></head><body>" +
        slides + '<div class="bar"><button onclick="go(-1)">‹ Prev</button> <span id="n"></span> <button onclick="go(1)">Next ›</button></div>' +
        "<script>var i=0,s=[].slice.call(document.querySelectorAll('.slide'));" +
        "function show(){s.forEach(function(el,j){el.style.display=j===i?'grid':'none'});document.getElementById('n').textContent=(i+1)+' / '+s.length}" +
        "function go(d){i=Math.max(0,Math.min(s.length-1,i+d));show()}" +
        "document.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key===' ')go(1);if(e.key==='ArrowLeft')go(-1)});show();<\/script></body></html>";
    }
    on(root, "input", ".nxp-q", function () { if (!deckId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!deckId) renderList(); });
    on(root, "click", "[data-slide]", function (e, el) { idx = Number(el.dataset.slide); renderDeck(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, d = deck();
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled deck", theme: "violet", created: now(), updated: now(),
          slides: [{ id: uid(), layout: "title", title: "Untitled deck", body: "Your subtitle", notes: "" }] };
        state.items.unshift(created); persist(state); deckId = created.id; idx = 0; renderDeck();
      }
      else if (act === "open" && target) { deckId = target.id; idx = 0; renderDeck(); }
      else if (act === "back") renderList();
      else if (act === "present") present(target || d);
      else if (act === "dup" && target) {
        var copy = dupOf(target, "title");
        copy.slides = copy.slides.map(function (s) { s.id = uid(); return s; });
        state.items.unshift(copy); persist(state); renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete deck "' + target.title + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "prev" && d) { idx--; renderDeck(); }
      else if (act === "next" && d) { idx++; renderDeck(); }
      else if (act === "add-slide" && d) {
        d.slides.splice(idx + 1, 0, { id: uid(), layout: "bullets", title: "New slide", body: "", notes: "" });
        idx++; d.updated = now(); persist(state); renderDeck();
      }
      else if (act === "dup-slide" && d) {
        var sc = clone(d.slides[idx]); sc.id = uid();
        d.slides.splice(idx + 1, 0, sc); idx++; d.updated = now(); persist(state); renderDeck();
      }
      else if (act === "del-slide" && d && d.slides.length > 1) {
        d.slides.splice(idx, 1); d.updated = now(); persist(state); renderDeck();
      }
      else if (act === "move-left" && d && idx > 0) {
        var tmp = d.slides[idx - 1]; d.slides[idx - 1] = d.slides[idx]; d.slides[idx] = tmp;
        idx--; d.updated = now(); persist(state); renderDeck();
      }
      else if (act === "move-right" && d && idx < d.slides.length - 1) {
        var tmp2 = d.slides[idx + 1]; d.slides[idx + 1] = d.slides[idx]; d.slides[idx] = tmp2;
        idx++; d.updated = now(); persist(state); renderDeck();
      }
      else if (act === "download-html" && d) download(slug(d.title, "deck") + ".html", deckHtml(d), "text/html");
      else if (act === "download-txt" && d) {
        download(slug(d.title, "deck") + ".txt", d.title + "\n\n" + d.slides.map(function (s, i) {
          return "Slide " + (i + 1) + ": " + s.title + "\n" + s.body + (s.notes ? "\nNotes: " + s.notes : "");
        }).join("\n\n"));
      }
      else if (act === "export" && d) exportJson(slug(d.title, "deck") + ".json", d);
      else if (act === "share" && d) {
        shareText(root, d.title, d.title + "\n" + d.slides.map(function (s, i) {
          return (i + 1) + ". " + s.title;
        }).join("\n"));
      }
      else if (act === "import") {
        importJson(root, function (data) {
          var decks = Array.isArray(data) ? data : (data.items || [data]);
          var added = 0;
          decks.forEach(function (dk) {
            if (!dk || !Array.isArray(dk.slides)) return;
            state.items.unshift({ id: uid(), title: dk.title || "Imported deck",
              theme: SLIDE_THEMES[dk.theme] ? dk.theme : "violet", created: now(), updated: now(),
              slides: dk.slides.map(function (s) {
                return { id: uid(), layout: s.layout || "bullets", title: s.title || "", body: s.body || "", notes: s.notes || "" };
              }) });
            added++;
          });
          if (!added) { setStatus(root, "No deck found in that file.", true); return; }
          persist(state); renderList(); setStatus(root, "Imported " + added + " deck(s).");
        });
      }
    });
    renderList();
  }

  /* ================= VIDS ================= */
  function vidsState() {
    var raw = loadRaw("vids");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.title || raw.script)) { /* old {title,script} */
      items.push({ id: uid(), title: raw.title || "Untitled video", created: now(), updated: now(),
        scenes: [{ id: uid(), title: "Scene 1", visual: "", script: raw.script || "", seconds: 30 }] });
    }
    var state = { v: 2, items: items };
    save("vids", state);
    return state;
  }
  function buildVids(body, app) {
    var state = vidsState(), projectId = null, previewUrl = null;
    body.innerHTML = head(app, "Plan videos as storyboards, preview a local clip, and export the script. Clips are previewed from your device and never uploaded or stored.") +
      searchSortBar("Search projects…", [["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("new", "＋ New project") + btn("import", "Import", "ghost") +
        '<button type="button" class="nxp-btn ghost" data-open-app="media">Open Watch</button>') +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("vids", root);
    function project() { return state.items.filter(function (p) { return p.id === projectId; })[0]; }
    function runtime(p) {
      var s = p.scenes.reduce(function (sum, sc) { return sum + (Number(sc.seconds) || 0); }, 0);
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }
    function renderList() {
      projectId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (p) { return matches(p, q, ["title"]); }),
        root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No projects match" : "No video projects yet",
          "Tap New project to storyboard your first video.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (p) {
        return '<div class="nxp-card"><button type="button" class="nxp-row-main" data-act="open" data-id="' + p.id +
          '"><strong>🎬 ' + esc(p.title || "Untitled") + "</strong><span>" + p.scenes.length + " scenes · ~" +
          runtime(p) + " · edited " + fmtDate(p.updated) + "</span></button>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + p.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + p.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderProject() {
      var p = project(); if (!p) { renderList(); return; }
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All projects", "ghost") +
        '<input class="nxp-p-title" aria-label="Project title" value="' + esc(p.title) + '" style="flex:1;min-width:150px;font-weight:800">' +
        '<span class="nxp-tag">Runtime ~' + runtime(p) + "</span></div>" +
        '<div class="nxp-panel"><h3>Local preview</h3>' +
        '<label class="nxp-btn ghost">Choose a video file<input type="file" accept="video/*" class="nxp-video-file" hidden></label>' +
        '<video class="nxp-frame nxp-video" controls playsinline style="height:auto;max-height:55dvh;background:#000;margin-top:12px" hidden></video>' +
        '<p class="nxp-note">Preview plays straight from your device. The file is not saved in Nexus, so re-choose it next visit.</p></div>' +
        '<h3>Storyboard</h3><div class="nxp-stack">' +
        p.scenes.map(function (sc, i) {
          return '<div class="nxp-panel" style="margin:0"><div class="nxp-cols">' +
            '<label class="nxp-field">Scene ' + (i + 1) + ' title<input data-scene="' + i + '" data-key="title" value="' + esc(sc.title) + '"></label>' +
            '<label class="nxp-field">Seconds<input data-scene="' + i + '" data-key="seconds" type="number" min="0" value="' + esc(sc.seconds) + '"></label></div>' +
            '<label class="nxp-field">Visual / shot<textarea data-scene="' + i + '" data-key="visual" rows="2">' + esc(sc.visual) + "</textarea></label>" +
            '<label class="nxp-field">Script / voiceover<textarea data-scene="' + i + '" data-key="script" rows="3">' + esc(sc.script) + "</textarea></label>" +
            '<div class="nxp-actions">' + btn("scene-up", "Move ↑", "ghost small", ' data-i="' + i + '"') +
            btn("scene-down", "Move ↓", "ghost small", ' data-i="' + i + '"') +
            btn("scene-dup", "Duplicate", "ghost small", ' data-i="' + i + '"') +
            (p.scenes.length > 1 ? btn("scene-del", "Delete scene", "danger small", ' data-i="' + i + '"') : "") +
            "</div></div>";
        }).join("") + "</div>" +
        '<div class="nxp-actions">' + btn("add-scene", "＋ Add scene") +
        btn("export-script", "Download script", "ghost") + btn("export-md", "Download storyboard (.md)", "ghost") +
        btn("export", "Export JSON", "ghost") + btn("share", "Share / copy script", "ghost") + "</div>";
      main.querySelector(".nxp-p-title").addEventListener("input", function (e) {
        p.title = e.target.value; p.updated = now(); persist(state);
      });
      on(main, "input", "[data-scene]", function (e, el) {
        var sc = p.scenes[Number(el.dataset.scene)];
        sc[el.dataset.key] = el.dataset.key === "seconds" ? Math.max(0, Number(el.value) || 0) : el.value;
        p.updated = now(); persist(state);
      });
      main.querySelector(".nxp-video-file").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0]; if (!f) return;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(f);
        var video = main.querySelector(".nxp-video");
        video.src = previewUrl; video.hidden = false;
        setStatus(root, "Previewing " + f.name + " from this device (not uploaded).");
      });
    }
    function scriptText(p) {
      return p.title + "\nRuntime ~" + runtime(p) + "\n\n" + p.scenes.map(function (sc, i) {
        return "Scene " + (i + 1) + ": " + sc.title + " (" + sc.seconds + "s)\n" +
          (sc.visual ? "[Visual: " + sc.visual + "]\n" : "") + sc.script;
      }).join("\n\n");
    }
    on(root, "input", ".nxp-q", function () { if (!projectId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!projectId) renderList(); });
    on(root, "click", "[data-open-app]", function (e, el) {
      if (window.NexusOpenApp) window.NexusOpenApp(el.dataset.openApp);
    });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, p = project(), i = Number(el.dataset.i);
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled video", created: now(), updated: now(),
          scenes: [{ id: uid(), title: "Hook", visual: "", script: "", seconds: 15 }] };
        state.items.unshift(created); persist(state); projectId = created.id; renderProject();
      }
      else if (act === "open" && target) { projectId = target.id; renderProject(); }
      else if (act === "back") renderList();
      else if (act === "dup" && target) {
        var copy = dupOf(target, "title");
        copy.scenes = copy.scenes.map(function (s) { s.id = uid(); return s; });
        state.items.unshift(copy); persist(state); renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete project "' + target.title + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "add-scene" && p) {
        p.scenes.push({ id: uid(), title: "Scene " + (p.scenes.length + 1), visual: "", script: "", seconds: 30 });
        p.updated = now(); persist(state); renderProject();
      }
      else if (act === "scene-up" && p && i > 0) {
        var tmp = p.scenes[i - 1]; p.scenes[i - 1] = p.scenes[i]; p.scenes[i] = tmp;
        p.updated = now(); persist(state); renderProject();
      }
      else if (act === "scene-down" && p && i < p.scenes.length - 1) {
        var tmp2 = p.scenes[i + 1]; p.scenes[i + 1] = p.scenes[i]; p.scenes[i] = tmp2;
        p.updated = now(); persist(state); renderProject();
      }
      else if (act === "scene-dup" && p) {
        var sc = clone(p.scenes[i]); sc.id = uid();
        p.scenes.splice(i + 1, 0, sc); p.updated = now(); persist(state); renderProject();
      }
      else if (act === "scene-del" && p && p.scenes.length > 1) {
        p.scenes.splice(i, 1); p.updated = now(); persist(state); renderProject();
      }
      else if (act === "export-script" && p) download(slug(p.title, "video") + "-script.txt", scriptText(p));
      else if (act === "export-md" && p) {
        download(slug(p.title, "video") + "-storyboard.md",
          "# " + p.title + "\n\nRuntime ~" + runtime(p) + "\n\n" + p.scenes.map(function (sc, j) {
            return "## Scene " + (j + 1) + ": " + sc.title + " (" + sc.seconds + "s)\n\n" +
              (sc.visual ? "**Visual:** " + sc.visual + "\n\n" : "") + sc.script;
          }).join("\n\n"), "text/markdown");
      }
      else if (act === "export" && p) exportJson(slug(p.title, "video") + ".json", p);
      else if (act === "share" && p) shareText(root, p.title, scriptText(p));
      else if (act === "import") {
        importJson(root, function (data) {
          var projects = Array.isArray(data) ? data : (data.items || [data]);
          var added = 0;
          projects.forEach(function (pr) {
            if (!pr || !Array.isArray(pr.scenes)) return;
            state.items.unshift({ id: uid(), title: pr.title || "Imported video", created: now(), updated: now(),
              scenes: pr.scenes.map(function (s) {
                return { id: uid(), title: s.title || "", visual: s.visual || "", script: s.script || "", seconds: Number(s.seconds) || 0 };
              }) });
            added++;
          });
          if (!added) { setStatus(root, "No video project found in that file.", true); return; }
          persist(state); renderList(); setStatus(root, "Imported " + added + " project(s).");
        });
      }
    });
    renderList();
  }

  /* ================= FORMS ================= */
  var QUESTION_TYPES = [["short", "Short answer"], ["long", "Paragraph"], ["choice", "Multiple choice"],
    ["checkboxes", "Checkboxes"], ["dropdown", "Dropdown"], ["rating", "Rating 1–5"],
    ["yesno", "Yes / No"], ["number", "Number"], ["email", "Email"], ["date", "Date"]];
  function formsState() {
    var raw = loadRaw("forms");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.title || raw.question)) { /* old {title,question,responses:[str]} */
      var qid = uid();
      items.push({ id: uid(), title: raw.title || "My form", description: "", created: now(), updated: now(),
        questions: [{ id: qid, label: raw.question || "Your answer?", type: "short", options: [], required: false }],
        responses: (raw.responses || []).map(function (r) {
          var answers = {}; answers[qid] = String(r);
          return { id: uid(), at: now(), answers: answers };
        }) });
    }
    var state = { v: 2, items: items };
    save("forms", state);
    return state;
  }
  function buildForms(body, app) {
    var state = formsState(), formId = null, mode = "list";
    body.innerHTML = head(app, "Build forms, collect responses in this browser, and export CSV. A downloaded form file cannot send answers back to Nexus — share it with a collection method you control.") +
      searchSortBar("Search forms…", [["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("new", "＋ New form") + btn("import", "Import", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("forms", root);
    function form() { return state.items.filter(function (f) { return f.id === formId; })[0]; }
    function renderList() {
      mode = "list"; formId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (f) { return matches(f, q, ["title", "description"]); }),
        root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No forms match" : "No forms yet",
          "Tap New form to build a survey or quiz.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (f) {
        return '<div class="nxp-card"><strong>' + esc(f.title || "Untitled form") + "</strong>" +
          "<span>" + esc(f.description || "") + "</span><span>" + f.questions.length + " questions · " +
          f.responses.length + " responses · edited " + fmtDate(f.updated) + "</span>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("build", "Build", "", ' data-id="' + f.id + '"') +
          btn("respond", "Respond", "ghost small", ' data-id="' + f.id + '"') +
          btn("responses", "Responses", "ghost small", ' data-id="' + f.id + '"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + f.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + f.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function header(f) {
      return '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All forms", "ghost") +
        btn("build", "Build", mode === "build" ? "" : "ghost") +
        btn("respond", "Respond", mode === "respond" ? "" : "ghost") +
        btn("responses", "Responses (" + f.responses.length + ")", mode === "responses" ? "" : "ghost") + "</div>";
    }
    function renderBuild() {
      var f = form(); if (!f) { renderList(); return; }
      mode = "build";
      main.innerHTML = header(f) + '<div class="nxp-stack">' +
        '<label class="nxp-field">Form title<input class="nxp-f-title" value="' + esc(f.title) + '"></label>' +
        '<label class="nxp-field">Description<textarea class="nxp-f-desc" rows="2">' + esc(f.description) + "</textarea></label>" +
        f.questions.map(function (q, i) {
          var needsOptions = ["choice", "checkboxes", "dropdown"].indexOf(q.type) !== -1;
          return '<div class="nxp-panel" style="margin:0"><div class="nxp-cols">' +
            '<label class="nxp-field">Question ' + (i + 1) + '<input data-q="' + i + '" data-key="label" value="' + esc(q.label) + '"></label>' +
            '<label class="nxp-field">Type<select data-q="' + i + '" data-key="type">' +
            QUESTION_TYPES.map(function (t) {
              return '<option value="' + t[0] + '"' + (q.type === t[0] ? " selected" : "") + ">" + t[1] + "</option>";
            }).join("") + "</select></label></div>" +
            (needsOptions ? '<label class="nxp-field">Options (one per line)<textarea data-q="' + i + '" data-key="options" rows="4">' +
              esc((q.options || []).join("\n")) + "</textarea></label>" : "") +
            '<label class="nxp-check"><input type="checkbox" data-q="' + i + '" data-key="required"' +
            (q.required ? " checked" : "") + "> Required</label>" +
            '<div class="nxp-actions">' + btn("q-up", "Move ↑", "ghost small", ' data-i="' + i + '"') +
            btn("q-down", "Move ↓", "ghost small", ' data-i="' + i + '"') +
            btn("q-dup", "Duplicate", "ghost small", ' data-i="' + i + '"') +
            (f.questions.length > 1 ? btn("q-del", "Delete question", "danger small", ' data-i="' + i + '"') : "") +
            "</div></div>";
        }).join("") +
        '<div class="nxp-actions">' + btn("add-q", "＋ Add question") +
        btn("download-html", "Download form HTML", "ghost") + btn("export", "Export JSON", "ghost") +
        btn("share", "Share / copy questions", "ghost") + "</div></div>";
      main.querySelector(".nxp-f-title").addEventListener("input", function (e) {
        f.title = e.target.value; f.updated = now(); persist(state);
      });
      main.querySelector(".nxp-f-desc").addEventListener("input", function (e) {
        f.description = e.target.value; f.updated = now(); persist(state);
      });
      on(main, "input", "[data-q]", function (e, el) {
        var q = f.questions[Number(el.dataset.q)];
        if (el.dataset.key === "options") q.options = el.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
        else if (el.dataset.key === "required") q.required = el.checked;
        else q[el.dataset.key] = el.value;
        f.updated = now(); persist(state);
        if (el.dataset.key === "type") renderBuild();
      });
    }
    function questionInput(q) {
      var name = "q-" + q.id, req = q.required ? " required" : "";
      var label = '<span>' + esc(q.label || "Question") + (q.required ? ' <span aria-hidden="true">*</span>' : "") + "</span>";
      if (q.type === "long") return '<label class="nxp-field">' + label + '<textarea name="' + name + '" rows="4"' + req + "></textarea></label>";
      if (q.type === "choice" || q.type === "yesno" || q.type === "rating") {
        var options = q.type === "yesno" ? ["Yes", "No"]
          : q.type === "rating" ? ["1", "2", "3", "4", "5"] : (q.options || []);
        return '<fieldset class="nxp-field" style="border:0;padding:0;margin:0"><legend>' + label + "</legend>" +
          (options.length ? options.map(function (o) {
            return '<label class="nxp-check"><input type="radio" name="' + name + '" value="' + esc(o) + '"' + req + "> " + esc(o) + "</label>";
          }).join("") : '<span class="nxp-muted">No options set — add some in Build.</span>') + "</fieldset>";
      }
      if (q.type === "checkboxes") {
        return '<fieldset class="nxp-field" style="border:0;padding:0;margin:0"><legend>' + label + "</legend>" +
          (q.options || []).map(function (o) {
            return '<label class="nxp-check"><input type="checkbox" name="' + name + '" value="' + esc(o) + '"> ' + esc(o) + "</label>";
          }).join("") + "</fieldset>";
      }
      if (q.type === "dropdown") {
        return '<label class="nxp-field">' + label + '<select name="' + name + '"' + req + '><option value="">Choose…</option>' +
          (q.options || []).map(function (o) { return '<option value="' + esc(o) + '">' + esc(o) + "</option>"; }).join("") + "</select></label>";
      }
      var type = q.type === "number" ? "number" : q.type === "email" ? "email" : q.type === "date" ? "date" : "text";
      return '<label class="nxp-field">' + label + '<input type="' + type + '" name="' + name + '"' + req + "></label>";
    }
    function renderRespond() {
      var f = form(); if (!f) { renderList(); return; }
      mode = "respond";
      main.innerHTML = header(f) + '<form class="nxp-panel nxp-respond"><h3>' + esc(f.title) + "</h3>" +
        (f.description ? '<p class="nxp-muted">' + esc(f.description) + "</p>" : "") +
        '<div class="nxp-stack">' + f.questions.map(questionInput).join("") +
        '<div class="nxp-actions"><button type="submit" class="nxp-btn">Submit response</button></div>' +
        '<p class="nxp-note">Responses are saved in this browser only.</p></div></form>';
      main.querySelector(".nxp-respond").addEventListener("submit", function (e) {
        e.preventDefault();
        var data = new FormData(e.target), answers = {}, missing = [];
        f.questions.forEach(function (q) {
          var values = data.getAll("q-" + q.id).map(String).filter(function (v) { return v.trim() !== ""; });
          answers[q.id] = values.join(", ");
          if (q.required && !values.length) missing.push(q.label || "a required question");
        });
        if (missing.length) {
          setStatus(root, "Please answer: " + missing.join(", ") + ".", true);
          return;
        }
        f.responses.unshift({ id: uid(), at: now(), answers: answers });
        f.updated = now(); persist(state);
        main.innerHTML = header(f) + emptyState("Response saved ✓",
          "It is stored in this browser. Open Responses to review or export CSV.") +
          '<div class="nxp-actions">' + btn("respond", "Submit another") + btn("responses", "View responses", "ghost") + "</div>";
      });
    }
    function renderResponses() {
      var f = form(); if (!f) { renderList(); return; }
      mode = "responses";
      var summary = f.questions.map(function (q) {
        var counts = {};
        f.responses.forEach(function (r) {
          var v = r.answers[q.id];
          if (v) counts[v] = (counts[v] || 0) + 1;
        });
        var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 3);
        return { q: q, top: top.map(function (v) { return v + " (" + counts[v] + ")"; }).join(" · ") };
      });
      main.innerHTML = header(f) +
        '<div class="nxp-actions" style="margin-top:0">' + btn("csv", "Download responses CSV") +
        btn("export", "Export form + responses JSON", "ghost") +
        (f.responses.length ? btn("clear-responses", "Clear all responses", "danger") : "") + "</div>" +
        (f.responses.length
          ? '<div class="nxp-panel"><h3>Summary</h3>' + summary.map(function (s) {
              return '<p><strong>' + esc(s.q.label) + '</strong><br><span class="nxp-muted">' +
                esc(s.top || "No answers yet") + "</span></p>";
            }).join("") + "</div>" +
            '<div class="nxp-table-wrap"><table class="nxp-table"><thead><tr><th>When</th>' +
            f.questions.map(function (q) { return "<th>" + esc(q.label) + "</th>"; }).join("") +
            "<th></th></tr></thead><tbody>" +
            f.responses.map(function (r) {
              return "<tr><td>" + esc(fmtFull(r.at)) + "</td>" +
                f.questions.map(function (q) { return "<td>" + esc(r.answers[q.id] || "") + "</td>"; }).join("") +
                '<td>' + btn("del-response", "Delete", "danger small", ' data-id="' + r.id + '"') + "</td></tr>";
            }).join("") + "</tbody></table></div>"
          : emptyState("No responses yet", "Open Respond to submit the first one in this browser."));
    }
    function formHtml(f) {
      return "<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" +
        esc(f.title) + "</title><style>body{font-family:system-ui;max-width:680px;margin:40px auto;padding:0 20px;color:#1c1f3d;line-height:1.6}" +
        "label{display:grid;gap:6px;margin:18px 0;font-weight:700}input,textarea,select{padding:12px;border:1px solid #cfc6f5;border-radius:12px;font:inherit;min-height:44px}" +
        "button{min-height:44px;padding:12px 22px;border:0;border-radius:999px;background:#6d4bd8;color:#fff;font:inherit;font-weight:750;cursor:pointer}" +
        ".check{display:flex;gap:10px;align-items:center;font-weight:400}.check input{min-height:auto}</style></head><body><h1>" +
        esc(f.title) + "</h1><p>" + esc(f.description) + "</p><form id=f>" +
        f.questions.map(function (q) {
          var name = esc(q.label || "Question");
          if (q.type === "long") return "<label>" + name + "<textarea name='" + esc(q.id) + "'></textarea></label>";
          if (q.type === "choice" || q.type === "checkboxes" || q.type === "yesno" || q.type === "rating") {
            var options = q.type === "yesno" ? ["Yes", "No"] : q.type === "rating" ? ["1", "2", "3", "4", "5"] : (q.options || []);
            var inputType = q.type === "checkboxes" ? "checkbox" : "radio";
            return "<fieldset><legend>" + name + "</legend>" + options.map(function (o) {
              return "<label class=check><input type=" + inputType + " name='" + esc(q.id) + "' value='" + esc(o) + "'> " + esc(o) + "</label>";
            }).join("") + "</fieldset>";
          }
          if (q.type === "dropdown") {
            return "<label>" + name + "<select name='" + esc(q.id) + "'><option value=''>Choose…</option>" +
              (q.options || []).map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + "</select></label>";
          }
          var type = q.type === "number" ? "number" : q.type === "email" ? "email" : q.type === "date" ? "date" : "text";
          return "<label>" + name + "<input type=" + type + " name='" + esc(q.id) + "'></label>";
        }).join("") +
        "<button>Download my answers</button><p>This standalone file cannot send answers anywhere. " +
        "Submitting downloads a text file of your answers to share however you like.</p></form>" +
        "<script>document.getElementById('f').addEventListener('submit',function(e){e.preventDefault();" +
        "var lines=[];new FormData(e.target).forEach(function(v,k){lines.push(k+': '+v)});" +
        "var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\\n')],{type:'text/plain'}));" +
        "a.download='form-answers.txt';a.click()});<\/script></body></html>";
    }
    on(root, "input", ".nxp-q", function () { if (mode === "list") renderList(); });
    on(root, "change", ".nxp-sort", function () { if (mode === "list") renderList(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, f = form(), i = Number(el.dataset.i);
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled form", description: "", created: now(), updated: now(),
          questions: [{ id: uid(), label: "Your answer?", type: "short", options: [], required: false }], responses: [] };
        state.items.unshift(created); persist(state); formId = created.id; renderBuild();
      }
      else if (act === "back") renderList();
      else if (act === "build") { formId = (target || f).id; renderBuild(); }
      else if (act === "respond") { formId = (target || f).id; renderRespond(); }
      else if (act === "responses") { formId = (target || f).id; renderResponses(); }
      else if (act === "dup" && target) {
        var copy = dupOf(target, "title");
        copy.questions = copy.questions.map(function (q) { q.id = uid(); return q; });
        copy.responses = [];
        state.items.unshift(copy); persist(state); renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete form "' + target.title + '" and its ' + target.responses.length + " responses?")) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "add-q" && f) {
        f.questions.push({ id: uid(), label: "New question", type: "short", options: [], required: false });
        f.updated = now(); persist(state); renderBuild();
      }
      else if (act === "q-up" && f && i > 0) {
        var tmp = f.questions[i - 1]; f.questions[i - 1] = f.questions[i]; f.questions[i] = tmp;
        f.updated = now(); persist(state); renderBuild();
      }
      else if (act === "q-down" && f && i < f.questions.length - 1) {
        var tmp2 = f.questions[i + 1]; f.questions[i + 1] = f.questions[i]; f.questions[i] = tmp2;
        f.updated = now(); persist(state); renderBuild();
      }
      else if (act === "q-dup" && f) {
        var qc = clone(f.questions[i]); qc.id = uid();
        f.questions.splice(i + 1, 0, qc); f.updated = now(); persist(state); renderBuild();
      }
      else if (act === "q-del" && f && f.questions.length > 1) {
        f.questions.splice(i, 1); f.updated = now(); persist(state); renderBuild();
      }
      else if (act === "download-html" && f) download(slug(f.title, "form") + ".html", formHtml(f), "text/html");
      else if (act === "export" && f) exportJson(slug(f.title, "form") + ".json", f);
      else if (act === "share" && f) {
        shareText(root, f.title, f.title + "\n" + f.questions.map(function (q, j) {
          return (j + 1) + ". " + q.label;
        }).join("\n"));
      }
      else if (act === "csv" && f) {
        download(slug(f.title, "form") + "-responses.csv", toCsv(
          [["submitted_at"].concat(f.questions.map(function (q) { return q.label; }))]
            .concat(f.responses.map(function (r) {
              return [new Date(r.at).toISOString()].concat(f.questions.map(function (q) { return r.answers[q.id] || ""; }));
            }))), "text/csv");
      }
      else if (act === "del-response" && f) {
        f.responses = f.responses.filter(function (r) { return r.id !== el.dataset.id; });
        persist(state); renderResponses();
      }
      else if (act === "clear-responses" && f) {
        if (!confirmDo("Delete all " + f.responses.length + " responses? Export CSV first if you need them.")) return;
        f.responses = []; persist(state); renderResponses();
      }
      else if (act === "import") {
        importJson(root, function (data) {
          var forms = Array.isArray(data) ? data : (data.items || [data]);
          var added = 0;
          forms.forEach(function (fm) {
            if (!fm || !Array.isArray(fm.questions)) return;
            state.items.unshift({ id: uid(), title: fm.title || "Imported form",
              description: fm.description || "", created: now(), updated: now(),
              questions: fm.questions.map(function (q) {
                return { id: q.id || uid(), label: q.label || "", type: q.type || "short",
                  options: q.options || [], required: !!q.required };
              }),
              responses: Array.isArray(fm.responses) ? fm.responses : [] });
            added++;
          });
          if (!added) { setStatus(root, "No form found in that file.", true); return; }
          persist(state); renderList(); setStatus(root, "Imported " + added + " form(s).");
        });
      }
    });
    renderList();
  }

  /* ================= KEEP ================= */
  var KEEP_COLORS = { plain: "#ffffff", yellow: "#fff3bf", green: "#d3f9d8", blue: "#d0ebff",
    pink: "#ffe3ec", violet: "#e5dbff", orange: "#ffe8cc", gray: "#e9ecef" };
  function keepState() {
    var raw = loadRaw("keep");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.title || raw.text)) { /* old single editor {title,text} */
      items.push({ id: uid(), title: raw.title || "", text: raw.text || "", color: "plain",
        pinned: false, archived: false, checklist: null, labels: [], created: now(), updated: now() });
    }
    var state = { v: 2, items: items };
    save("keep", state);
    return state;
  }
  function buildKeep(body, app) {
    var state = keepState(), filter = "all", editingId = null;
    body.innerHTML = head(app, "Quick notes and checklists with pins and colors. Saved in this browser only.") +
      '<div class="nxp-chips"></div>' +
      searchSortBar("Search notes…", [["newest", "Recently edited"], ["oldest", "Oldest first"], ["title", "Title A–Z"]],
        btn("new", "＋ Note") + btn("new-list", "＋ Checklist", "ghost") +
        btn("import", "Import", "ghost") + btn("export", "Export", "ghost")) +
      '<div class="nxp-editor-slot"></div><div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        chips = root.querySelector(".nxp-chips"), slot = root.querySelector(".nxp-editor-slot"),
        persist = saver("keep", root);
    function labels() {
      var seen = {};
      state.items.forEach(function (n) { (n.labels || []).forEach(function (l) { seen[l] = 1; }); });
      return Object.keys(seen).sort();
    }
    function renderChips() {
      var all = [["all", "All"], ["pinned", "📌 Pinned"], ["archived", "Archived"]]
        .concat(labels().map(function (l) { return ["label:" + l, "#" + l]; }));
      chips.innerHTML = all.map(function (f) {
        return '<button type="button" class="nxp-chip' + (filter === f[0] ? " on" : "") + '" data-filter="' + esc(f[0]) + '">' + esc(f[1]) + "</button>";
      }).join("");
    }
    function render() {
      renderChips();
      var q = root.querySelector(".nxp-q").value.trim();
      var items = state.items.filter(function (n) {
        var inFilter = filter === "all" ? !n.archived
          : filter === "pinned" ? n.pinned && !n.archived
          : filter === "archived" ? n.archived
          : (n.labels || []).indexOf(filter.slice(6)) !== -1 && !n.archived;
        var hay = { title: n.title, text: n.text,
          list: (n.checklist || []).map(function (i) { return i.text; }).join(" "),
          labels: (n.labels || []).join(" ") };
        return inFilter && matches(hay, q, ["title", "text", "list", "labels"]);
      });
      items = sortBy(items, root.querySelector(".nxp-sort").value, "title");
      items.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No notes here" : "No notes yet",
          "Tap Note or Checklist to capture something. Pin the important ones.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (n) {
        var bodyHtml = n.checklist
          ? n.checklist.slice(0, 6).map(function (item, i) {
              return '<label class="nxp-check"><input type="checkbox" data-check="' + n.id + ":" + i + '"' +
                (item.done ? " checked" : "") + "><span" + (item.done ? ' style="text-decoration:line-through;opacity:.6"' : "") +
                ">" + esc(item.text) + "</span></label>";
            }).join("") + (n.checklist.length > 6 ? '<span class="nxp-muted">+' + (n.checklist.length - 6) + " more</span>" : "")
          : "<span style=\"white-space:pre-wrap\">" + esc((n.text || "").slice(0, 300)) + "</span>";
        return '<div class="nxp-card" style="background:' + (KEEP_COLORS[n.color] || "#fff") + '">' +
          "<strong>" + (n.pinned ? "📌 " : "") + esc(n.title || "Untitled note") + "</strong>" + bodyHtml +
          ((n.labels || []).length ? "<span>" + n.labels.map(function (l) {
            return '<span class="nxp-tag">#' + esc(l) + "</span>";
          }).join("") + "</span>" : "") +
          '<span class="nxp-muted">Edited ' + fmtDate(n.updated) + "</span>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("edit", "Edit", "ghost small", ' data-id="' + n.id + '"') +
          btn("pin", n.pinned ? "Unpin" : "Pin", "ghost small", ' data-id="' + n.id + '"') +
          btn("archive", n.archived ? "Unarchive" : "Archive", "ghost small", ' data-id="' + n.id + '"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + n.id + '"') +
          btn("share", "Share", "ghost small", ' data-id="' + n.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + n.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderEditor(note, asChecklist) {
      editingId = note ? note.id : null;
      note = note || { title: "", text: "", color: "plain", pinned: false, labels: [],
        checklist: asChecklist ? [{ text: "", done: false }] : null };
      var isList = !!note.checklist;
      slot.innerHTML = '<div class="nxp-panel" style="background:' + (KEEP_COLORS[note.color] || "#fff") + '">' +
        "<h3>" + (editingId ? "Edit note" : isList ? "New checklist" : "New note") + '</h3><div class="nxp-stack">' +
        '<label class="nxp-field">Title<input class="f-title" value="' + esc(note.title) + '"></label>' +
        (isList
          ? '<label class="nxp-field">Items (one per line, start with [x] when done)<textarea class="f-list" rows="7">' +
            esc(note.checklist.map(function (i) { return (i.done ? "[x] " : "") + i.text; }).join("\n")) + "</textarea></label>"
          : '<label class="nxp-field">Note<textarea class="f-text" rows="7">' + esc(note.text) + "</textarea></label>") +
        '<div class="nxp-cols"><label class="nxp-field">Color<select class="f-color">' +
        Object.keys(KEEP_COLORS).map(function (c) {
          return '<option value="' + c + '"' + (note.color === c ? " selected" : "") + ">" + c[0].toUpperCase() + c.slice(1) + "</option>";
        }).join("") + "</select></label>" +
        '<label class="nxp-field">Labels (comma separated)<input class="f-labels" value="' + esc((note.labels || []).join(", ")) + '"></label></div>' +
        '<label class="nxp-check"><input type="checkbox" class="f-pin"' + (note.pinned ? " checked" : "") + "> Pin to top</label>" +
        '<div class="nxp-actions">' + btn("save", "Save note") + btn("cancel", "Cancel", "ghost") +
        (isList ? btn("to-text", "Convert to text note", "ghost") : btn("to-list", "Convert to checklist", "ghost")) +
        "</div></div></div>";
      slot.querySelector(".f-title").focus();
      slot.dataset.isList = isList ? "1" : "";
    }
    function editorData() {
      var isList = slot.dataset.isList === "1";
      var data = { title: slot.querySelector(".f-title").value.trim(),
        color: slot.querySelector(".f-color").value,
        labels: slot.querySelector(".f-labels").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
        pinned: slot.querySelector(".f-pin").checked, text: "", checklist: null };
      if (isList) {
        data.checklist = slot.querySelector(".f-list").value.split("\n")
          .map(function (line) { return line.trim(); }).filter(Boolean)
          .map(function (line) {
            var done = /^\[x\]\s*/i.test(line);
            return { text: line.replace(/^\[x\]\s*/i, ""), done: done };
          });
      } else data.text = slot.querySelector(".f-text").value;
      return data;
    }
    on(root, "click", "[data-filter]", function (e, el) { filter = el.dataset.filter; render(); });
    on(root, "input", ".nxp-q", render);
    on(root, "change", ".nxp-sort", render);
    on(root, "change", "[data-check]", function (e, el) {
      var parts = el.dataset.check.split(":");
      var note = state.items.filter(function (n) { return n.id === parts[0]; })[0];
      if (note && note.checklist[Number(parts[1])]) {
        note.checklist[Number(parts[1])].done = el.checked;
        note.updated = now(); persist(state); render();
      }
    });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act;
      var note = state.items.filter(function (n) { return n.id === el.dataset.id; })[0];
      if (act === "new") renderEditor(null, false);
      else if (act === "new-list") renderEditor(null, true);
      else if (act === "edit" && note) renderEditor(note);
      else if (act === "cancel") slot.innerHTML = "";
      else if (act === "to-list" || act === "to-text") {
        var data = editorData();
        var converted = Object.assign({}, data);
        if (act === "to-list") {
          converted.checklist = data.text.split("\n").map(function (s) { return s.trim(); }).filter(Boolean)
            .map(function (text) { return { text: text, done: false }; });
          converted.text = "";
        } else {
          converted.text = (data.checklist || []).map(function (i) { return (i.done ? "[x] " : "") + i.text; }).join("\n");
          converted.checklist = null;
        }
        renderEditor(Object.assign(converted, { archived: false }));
        slot.dataset.isList = act === "to-list" ? "1" : "";
      }
      else if (act === "save") {
        var data2 = editorData();
        if (!data2.title && !data2.text && !(data2.checklist || []).length) {
          setStatus(root, "Write something first.", true); return;
        }
        var existing = state.items.filter(function (n) { return n.id === editingId; })[0];
        if (existing) { Object.assign(existing, data2); existing.updated = now(); }
        else state.items.unshift(Object.assign({ id: uid(), archived: false, created: now(), updated: now() }, data2));
        persist(state); slot.innerHTML = ""; render(); setStatus(root, "Note saved.");
      }
      else if (act === "pin" && note) { note.pinned = !note.pinned; note.updated = now(); persist(state); render(); }
      else if (act === "archive" && note) { note.archived = !note.archived; note.updated = now(); persist(state); render(); }
      else if (act === "dup" && note) { state.items.unshift(dupOf(note, "title")); persist(state); render(); }
      else if (act === "share" && note) {
        shareText(root, note.title || "Note", (note.title ? note.title + "\n" : "") +
          (note.checklist ? note.checklist.map(function (i) { return (i.done ? "☑ " : "☐ ") + i.text; }).join("\n") : note.text));
      }
      else if (act === "del" && note) {
        if (!confirmDo('Delete note "' + (note.title || "Untitled") + '"?')) return;
        state.items = state.items.filter(function (n) { return n.id !== note.id; });
        persist(state); render();
      }
      else if (act === "export") exportJson("nexus-keep.json", state);
      else if (act === "import") {
        importJson(root, function (data) {
          var notes = Array.isArray(data) ? data : (data.items || []);
          var added = 0;
          notes.forEach(function (n) {
            if (!n || (!n.title && !n.text && !n.checklist)) return;
            state.items.unshift({ id: uid(), title: n.title || "", text: n.text || "",
              color: KEEP_COLORS[n.color] ? n.color : "plain", pinned: !!n.pinned,
              archived: !!n.archived, checklist: Array.isArray(n.checklist) ? n.checklist : null,
              labels: Array.isArray(n.labels) ? n.labels : [], created: now(), updated: now() });
            added++;
          });
          if (!added) { setStatus(root, "No notes found in that file.", true); return; }
          persist(state); render(); setStatus(root, "Imported " + added + " note(s).");
        });
      }
    });
    render();
  }

  /* ================= SITES ================= */
  function sitesState() {
    var raw = loadRaw("sites");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.name || raw.headline)) { /* old {name,headline,text} */
      items.push({ id: uid(), name: raw.name || "My Site", color: "#6d4bd8", created: now(), updated: now(),
        pages: [{ id: uid(), name: "Home", headline: raw.headline || "Welcome",
          text: raw.text || "", buttonLabel: "", buttonUrl: "" }] });
    }
    var state = { v: 2, items: items };
    save("sites", state);
    return state;
  }
  function siteHtml(site) {
    var nav = site.pages.map(function (p, i) {
      return '<a href="#page-' + i + '" data-page="' + i + '">' + esc(p.name) + "</a>";
    }).join("");
    var pages = site.pages.map(function (p, i) {
      return '<section id="page-' + i + '" class="page"><h1>' + esc(p.headline || p.name) + "</h1><p>" +
        esc(p.text || "").replace(/\n/g, "<br>") + "</p>" +
        (p.buttonLabel ? '<a class="cta" href="' + esc(safeUrl(p.buttonUrl)) + '">' + esc(p.buttonLabel) + "</a>" : "") +
        "</section>";
    }).join("\n");
    return "<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" +
      esc(site.name) + "</title><style>body{font-family:system-ui;margin:0;color:#141a3c}" +
      "header{display:flex;gap:22px;align-items:center;flex-wrap:wrap;padding:18px 6vw;border-bottom:1px solid #eee}" +
      "header strong{font-size:20px}nav{display:flex;gap:16px;flex-wrap:wrap}nav a{color:" + esc(site.color) +
      ";text-decoration:none;font-weight:700;min-height:44px;display:inline-flex;align-items:center}" +
      "main{padding:8vh 6vw;max-width:900px}h1{font-size:clamp(36px,6vw,58px);letter-spacing:-.02em;margin:0 0 18px}" +
      "p{font-size:20px;line-height:1.65}.cta{display:inline-flex;align-items:center;min-height:44px;padding:12px 24px;" +
      "border-radius:999px;background:" + esc(site.color) + ";color:#fff;text-decoration:none;font-weight:750;margin-top:14px}" +
      ".page{display:none}.page.on{display:block}footer{padding:24px 6vw;color:#7a80a8;font-size:13px}</style></head><body>" +
      "<header><strong>" + esc(site.name) + "</strong><nav>" + nav + "</nav></header><main>" + pages +
      "</main><footer>Built with Nexus Sites</footer>" +
      "<script>function show(){var h=location.hash||'#page-0';" +
      "document.querySelectorAll('.page').forEach(function(p){p.classList.toggle('on','#'+p.id===h)})}" +
      "addEventListener('hashchange',show);show();<\/script></body></html>";
  }
  function buildSites(body, app) {
    var state = sitesState(), siteId = null, pageIdx = 0;
    body.innerHTML = head(app, "Build multi-page sites locally, preview them, and download one HTML file to publish anywhere. Nexus does not host the site for you.") +
      searchSortBar("Search sites…", [["newest", "Recently edited"], ["title", "Name A–Z"]],
        btn("new", "＋ New site") + btn("import", "Import", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("sites", root);
    function site() { return state.items.filter(function (s) { return s.id === siteId; })[0]; }
    function renderList() {
      siteId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (s) { return matches(s, q, ["name"]); }),
        root.querySelector(".nxp-sort").value, "name");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No sites match" : "No sites yet",
          "Tap New site to build your first page.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (s) {
        return '<div class="nxp-card"><strong>🌐 ' + esc(s.name) + "</strong><span>" + s.pages.length +
          " page" + (s.pages.length === 1 ? "" : "s") + " · edited " + fmtDate(s.updated) + "</span>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("open", "Edit", "", ' data-id="' + s.id + '"') +
          btn("download", "Download HTML", "ghost small", ' data-id="' + s.id + '"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + s.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + s.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderSite() {
      var s = site(); if (!s) { renderList(); return; }
      pageIdx = Math.max(0, Math.min(pageIdx, s.pages.length - 1));
      var p = s.pages[pageIdx];
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All sites", "ghost") +
        '<input class="nxp-site-name" aria-label="Site name" value="' + esc(s.name) + '" style="flex:1;min-width:150px;font-weight:800">' +
        '<label class="nxp-note">Accent <input type="color" class="nxp-site-color" value="' + esc(s.color) + '" style="min-height:44px"></label></div>' +
        '<div class="nxp-chips">' + s.pages.map(function (pg, i) {
          return '<button type="button" class="nxp-chip' + (i === pageIdx ? " on" : "") + '" data-page="' + i + '">' + esc(pg.name) + "</button>";
        }).join("") + btn("add-page", "＋ Page", "ghost small") +
        (s.pages.length > 1 ? btn("del-page", "Delete page", "danger small") : "") + "</div>" +
        '<div class="nxp-stack"><div class="nxp-cols">' +
        '<label class="nxp-field">Page name (nav label)<input class="f-name" value="' + esc(p.name) + '"></label>' +
        '<label class="nxp-field">Headline<input class="f-headline" value="' + esc(p.headline) + '"></label></div>' +
        '<label class="nxp-field">Page text<textarea class="f-text" rows="6">' + esc(p.text) + "</textarea></label>" +
        '<div class="nxp-cols"><label class="nxp-field">Button label (optional)<input class="f-btn" value="' + esc(p.buttonLabel) + '"></label>' +
        '<label class="nxp-field">Button link<input class="f-url" placeholder="https://…" value="' + esc(p.buttonUrl) + '"></label></div>' +
        '<h3>Preview</h3><iframe class="nxp-frame" title="Site preview" sandbox="allow-scripts"></iframe>' +
        '<div class="nxp-actions">' + btn("download", "Download site HTML", "", ' data-id="' + s.id + '"') +
        btn("export", "Export JSON", "ghost") + btn("share", "Share / copy summary", "ghost") + "</div>" +
        '<p class="nxp-note">The download is one self-contained HTML file with all pages. Put it on any static host to publish; ' +
        "until then it only exists in this browser and your downloads.</p></div>";
      var frame = main.querySelector("iframe");
      function refresh() {
        s.updated = now(); persist(state);
        frame.srcdoc = siteHtml(s);
      }
      [[".f-name", "name"], [".f-headline", "headline"], [".f-text", "text"],
       [".f-btn", "buttonLabel"], [".f-url", "buttonUrl"]].forEach(function (pair) {
        main.querySelector(pair[0]).addEventListener("input", function (e) {
          p[pair[1]] = e.target.value; refresh();
        });
      });
      main.querySelector(".nxp-site-name").addEventListener("input", function (e) {
        s.name = e.target.value; refresh();
      });
      main.querySelector(".nxp-site-color").addEventListener("input", function (e) {
        s.color = e.target.value; refresh();
      });
      frame.srcdoc = siteHtml(s);
    }
    on(root, "input", ".nxp-q", function () { if (!siteId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!siteId) renderList(); });
    on(root, "click", "[data-page]", function (e, el) { pageIdx = Number(el.dataset.page); renderSite(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, s = site();
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), name: "My Site", color: "#6d4bd8", created: now(), updated: now(),
          pages: [{ id: uid(), name: "Home", headline: "Welcome", text: "Built with Nexus Sites.", buttonLabel: "", buttonUrl: "" }] };
        state.items.unshift(created); persist(state); siteId = created.id; pageIdx = 0; renderSite();
      }
      else if (act === "open" && target) { siteId = target.id; pageIdx = 0; renderSite(); }
      else if (act === "back") renderList();
      else if (act === "download" && (target || s)) {
        var dl = target || s;
        download(slug(dl.name, "site") + ".html", siteHtml(dl), "text/html");
      }
      else if (act === "dup" && target) {
        var copy = dupOf(target, "name");
        copy.pages = copy.pages.map(function (p) { p.id = uid(); return p; });
        state.items.unshift(copy); persist(state); renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete site "' + target.name + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "add-page" && s) {
        s.pages.push({ id: uid(), name: "Page " + (s.pages.length + 1), headline: "", text: "", buttonLabel: "", buttonUrl: "" });
        pageIdx = s.pages.length - 1; s.updated = now(); persist(state); renderSite();
      }
      else if (act === "del-page" && s && s.pages.length > 1) {
        if (!confirmDo('Delete page "' + s.pages[pageIdx].name + '"?')) return;
        s.pages.splice(pageIdx, 1); pageIdx = 0; s.updated = now(); persist(state); renderSite();
      }
      else if (act === "export" && s) exportJson(slug(s.name, "site") + ".json", s);
      else if (act === "share" && s) {
        shareText(root, s.name, s.name + " — " + s.pages.map(function (p) { return p.name; }).join(", ") +
          "\n(Built locally in Nexus Sites; download the HTML to publish.)");
      }
      else if (act === "import") {
        importJson(root, function (data) {
          var sites = Array.isArray(data) ? data : (data.items || [data]);
          var added = 0;
          sites.forEach(function (st) {
            if (!st || !Array.isArray(st.pages)) return;
            state.items.unshift({ id: uid(), name: st.name || "Imported site",
              color: /^#[0-9a-f]{6}$/i.test(st.color || "") ? st.color : "#6d4bd8",
              created: now(), updated: now(),
              pages: st.pages.map(function (p) {
                return { id: uid(), name: p.name || "Page", headline: p.headline || "",
                  text: p.text || "", buttonLabel: p.buttonLabel || "", buttonUrl: p.buttonUrl || "" };
              }) });
            added++;
          });
          if (!added) { setStatus(root, "No site found in that file.", true); return; }
          persist(state); renderList(); setStatus(root, "Imported " + added + " site(s).");
        });
      }
    });
    renderList();
  }

  /* ================= TASKS ================= */
  function tasksState() {
    var raw = loadRaw("tasks");
    if (raw && raw.v === 2 && Array.isArray(raw.items) && Array.isArray(raw.lists)) return raw;
    var list = { id: uid(), name: "My tasks" };
    var items = [];
    if (Array.isArray(raw)) { /* old [{title,when}] */
      items = raw.map(function (t) {
        var due = /^\d{4}-\d{2}-\d{2}/.test(t.when || "") ? t.when.slice(0, 10) : "";
        return { id: uid(), listId: list.id, title: t.title || "", notes: due ? "" : (t.when || ""),
          due: due, priority: "normal", done: false, starred: false, created: now(), updated: now() };
      });
    }
    var state = { v: 2, lists: [list], items: items };
    save("tasks", state);
    return state;
  }
  function buildTasks(body, app) {
    var state = tasksState(), filter = "all", listFilter = "all", editingId = null;
    body.innerHTML = head(app, "To-do lists with due dates and priorities. Saved in this browser; no reminders are sent.") +
      '<div class="nxp-chips nxp-filters"></div><div class="nxp-chips nxp-lists"></div>' +
      searchSortBar("Search tasks…", [["due", "Due date"], ["priority", "Priority"], ["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("import", "Import", "ghost") + btn("export", "Export", "ghost")) +
      '<form class="nxp-toolbar nxp-quick"><input class="nxp-quick-title" placeholder="Add a task and press Enter…" ' +
      'aria-label="New task" style="flex:1;min-width:180px"><input type="date" class="nxp-quick-due" aria-label="Due date">' +
      '<select class="nxp-quick-pri" aria-label="Priority"><option value="low">Low</option>' +
      '<option value="normal" selected>Normal</option><option value="high">High</option></select>' +
      '<button type="submit" class="nxp-btn">Add</button></form>' +
      '<div class="nxp-editor-slot"></div><div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        slot = root.querySelector(".nxp-editor-slot"), persist = saver("tasks", root);
    function todayStr() {
      var d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function listName(id) {
      var l = state.lists.filter(function (x) { return x.id === id; })[0];
      return l ? l.name : "My tasks";
    }
    function renderChips() {
      var today = todayStr();
      var counts = {
        all: state.items.filter(function (t) { return !t.done; }).length,
        today: state.items.filter(function (t) { return !t.done && t.due === today; }).length,
        overdue: state.items.filter(function (t) { return !t.done && t.due && t.due < today; }).length,
        upcoming: state.items.filter(function (t) { return !t.done && t.due && t.due > today; }).length,
        starred: state.items.filter(function (t) { return !t.done && t.starred; }).length,
        done: state.items.filter(function (t) { return t.done; }).length
      };
      root.querySelector(".nxp-filters").innerHTML =
        [["all", "All open"], ["today", "Today"], ["overdue", "Overdue"], ["upcoming", "Upcoming"],
         ["starred", "★ Starred"], ["done", "Done"]].map(function (f) {
          return '<button type="button" class="nxp-chip' + (filter === f[0] ? " on" : "") + '" data-filter="' + f[0] + '">' +
            f[1] + " (" + counts[f[0]] + ")</button>";
        }).join("");
      root.querySelector(".nxp-lists").innerHTML =
        '<button type="button" class="nxp-chip' + (listFilter === "all" ? " on" : "") + '" data-list="all">All lists</button>' +
        state.lists.map(function (l) {
          return '<button type="button" class="nxp-chip' + (listFilter === l.id ? " on" : "") + '" data-list="' + l.id + '">' + esc(l.name) + "</button>";
        }).join("") + btn("new-list", "＋ List", "ghost small") +
        (listFilter !== "all" && state.lists.length > 1 ? btn("del-list", "Delete this list", "danger small") : "");
    }
    function render() {
      renderChips();
      var q = root.querySelector(".nxp-q").value.trim(), today = todayStr();
      var items = state.items.filter(function (t) {
        var inFilter = filter === "all" ? !t.done
          : filter === "today" ? !t.done && t.due === today
          : filter === "overdue" ? !t.done && t.due && t.due < today
          : filter === "upcoming" ? !t.done && t.due && t.due > today
          : filter === "starred" ? !t.done && t.starred
          : t.done;
        return inFilter && (listFilter === "all" || t.listId === listFilter) &&
          matches(t, q, ["title", "notes"]);
      });
      var sort = root.querySelector(".nxp-sort").value;
      var priRank = { high: 0, normal: 1, low: 2 };
      items.sort(function (a, b) {
        if (sort === "priority") return priRank[a.priority] - priRank[b.priority] || String(a.due || "9999").localeCompare(String(b.due || "9999"));
        if (sort === "title") return String(a.title).localeCompare(String(b.title));
        if (sort === "newest") return b.updated - a.updated;
        return String(a.due || "9999-99-99").localeCompare(String(b.due || "9999-99-99")) ||
          priRank[a.priority] - priRank[b.priority];
      });
      if (!items.length) {
        main.innerHTML = emptyState(filter === "done" ? "Nothing completed yet" : "All clear here",
          filter === "overdue" ? "Nothing is overdue. Nice." : "Add a task above, or switch filters.");
        return;
      }
      main.innerHTML = '<div class="nxp-list">' + items.map(function (t) {
        var overdue = !t.done && t.due && t.due < today;
        var dueLabel = t.due ? (t.due === today ? "Today" : new Date(t.due + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" })) : "";
        return '<div class="nxp-row"><label class="nxp-check" style="min-height:44px">' +
          '<input type="checkbox" data-done="' + t.id + '"' + (t.done ? " checked" : "") +
          ' aria-label="Mark done: ' + esc(t.title) + '"></label>' +
          '<div class="nxp-row-main" style="cursor:default"><strong' + (t.done ? ' style="text-decoration:line-through;opacity:.6"' : "") + ">" +
          esc(t.title) + "</strong><span>" +
          [listName(t.listId), dueLabel ? (overdue ? "⚠ Overdue · " : "") + dueLabel : "",
           t.priority === "high" ? "🔴 High" : t.priority === "low" ? "Low" : "", t.notes]
            .filter(Boolean).map(esc).join(" · ") + "</span></div>" +
          iconBtn("star", t.starred ? "Unstar" : "Star", t.starred ? "★" : "☆", ' data-id="' + t.id + '"') +
          iconBtn("edit", "Edit task", "✎", ' data-id="' + t.id + '"') +
          iconBtn("dup", "Duplicate", "⧉", ' data-id="' + t.id + '"') +
          iconBtn("del", "Delete task", "🗑", ' data-id="' + t.id + '"') + "</div>";
      }).join("") + "</div>" +
        (filter === "done" && items.length ? '<div class="nxp-actions">' + btn("clear-done", "Clear completed", "danger") + "</div>" : "");
    }
    function renderEditor(task) {
      editingId = task.id;
      slot.innerHTML = '<div class="nxp-panel"><h3>Edit task</h3><div class="nxp-stack">' +
        '<label class="nxp-field">Title<input class="f-title" value="' + esc(task.title) + '"></label>' +
        '<label class="nxp-field">Notes<textarea class="f-notes" rows="3">' + esc(task.notes) + "</textarea></label>" +
        '<div class="nxp-cols"><label class="nxp-field">List<select class="f-list">' +
        state.lists.map(function (l) {
          return '<option value="' + l.id + '"' + (task.listId === l.id ? " selected" : "") + ">" + esc(l.name) + "</option>";
        }).join("") + "</select></label>" +
        '<label class="nxp-field">Due date<input type="date" class="f-due" value="' + esc(task.due) + '"></label>' +
        '<label class="nxp-field">Priority<select class="f-pri">' +
        ["low", "normal", "high"].map(function (p) {
          return '<option value="' + p + '"' + (task.priority === p ? " selected" : "") + ">" + p[0].toUpperCase() + p.slice(1) + "</option>";
        }).join("") + "</select></label></div>" +
        '<div class="nxp-actions">' + btn("save", "Save task") + btn("cancel", "Cancel", "ghost") + "</div></div></div>";
      slot.querySelector(".f-title").focus();
    }
    root.querySelector(".nxp-quick").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = root.querySelector(".nxp-quick-title").value.trim();
      if (!title) return;
      state.items.unshift({ id: uid(),
        listId: listFilter !== "all" ? listFilter : state.lists[0].id,
        title: title, notes: "", due: root.querySelector(".nxp-quick-due").value,
        priority: root.querySelector(".nxp-quick-pri").value,
        done: false, starred: false, created: now(), updated: now() });
      persist(state);
      root.querySelector(".nxp-quick-title").value = "";
      render();
    });
    on(root, "click", "[data-filter]", function (e, el) { filter = el.dataset.filter; render(); });
    on(root, "click", "[data-list]", function (e, el) { listFilter = el.dataset.list; render(); });
    on(root, "input", ".nxp-q", render);
    on(root, "change", ".nxp-sort", render);
    on(root, "change", "[data-done]", function (e, el) {
      var t = state.items.filter(function (x) { return x.id === el.dataset.done; })[0];
      if (t) { t.done = el.checked; t.updated = now(); persist(state); render(); }
    });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act;
      var t = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new-list") {
        var name = window.prompt("List name");
        if (name && name.trim()) {
          var l = { id: uid(), name: name.trim() };
          state.lists.push(l); listFilter = l.id; persist(state); render();
        }
      }
      else if (act === "del-list" && listFilter !== "all" && state.lists.length > 1) {
        var inList = state.items.filter(function (x) { return x.listId === listFilter; }).length;
        if (!confirmDo("Delete this list" + (inList ? " and its " + inList + " tasks" : "") + "?")) return;
        state.items = state.items.filter(function (x) { return x.listId !== listFilter; });
        state.lists = state.lists.filter(function (x) { return x.id !== listFilter; });
        listFilter = "all"; persist(state); render();
      }
      else if (act === "edit" && t) renderEditor(t);
      else if (act === "cancel") slot.innerHTML = "";
      else if (act === "save") {
        var task = state.items.filter(function (x) { return x.id === editingId; })[0];
        if (!task) return;
        task.title = slot.querySelector(".f-title").value.trim() || task.title;
        task.notes = slot.querySelector(".f-notes").value;
        task.listId = slot.querySelector(".f-list").value;
        task.due = slot.querySelector(".f-due").value;
        task.priority = slot.querySelector(".f-pri").value;
        task.updated = now(); persist(state); slot.innerHTML = ""; render();
      }
      else if (act === "star" && t) { t.starred = !t.starred; t.updated = now(); persist(state); render(); }
      else if (act === "dup" && t) { var c = dupOf(t, "title"); c.done = false; state.items.unshift(c); persist(state); render(); }
      else if (act === "del" && t) {
        state.items = state.items.filter(function (x) { return x.id !== t.id; });
        persist(state); render();
      }
      else if (act === "clear-done") {
        if (!confirmDo("Delete all completed tasks?")) return;
        state.items = state.items.filter(function (x) { return !x.done; });
        persist(state); render();
      }
      else if (act === "export") exportJson("nexus-tasks.json", state);
      else if (act === "import") {
        importJson(root, function (data) {
          var added = 0;
          if (data && Array.isArray(data.lists) && Array.isArray(data.items)) {
            var idMap = {};
            data.lists.forEach(function (l) {
              var nl = { id: uid(), name: l.name || "Imported list" };
              idMap[l.id] = nl.id; state.lists.push(nl);
            });
            data.items.forEach(function (x) {
              state.items.unshift({ id: uid(), listId: idMap[x.listId] || state.lists[0].id,
                title: x.title || "", notes: x.notes || "", due: x.due || "",
                priority: ["low", "normal", "high"].indexOf(x.priority) !== -1 ? x.priority : "normal",
                done: !!x.done, starred: !!x.starred, created: now(), updated: now() });
              added++;
            });
          } else if (Array.isArray(data)) {
            data.forEach(function (x) {
              if (!x || !x.title) return;
              state.items.unshift({ id: uid(), listId: state.lists[0].id, title: x.title,
                notes: x.notes || x.when || "", due: x.due || "", priority: "normal",
                done: !!x.done, starred: false, created: now(), updated: now() });
              added++;
            });
          }
          if (!added) { setStatus(root, "No tasks found in that file.", true); return; }
          persist(state); render(); setStatus(root, "Imported " + added + " task(s).");
        });
      }
    });
    render();
  }

  /* ================= NOTEBOOK ================= */
  function notebookState() {
    var raw = loadRaw("notebook");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.title || raw.text)) { /* old single editor {title,text} */
      items.push({ id: uid(), title: raw.title || "My notebook", created: now(), updated: now(),
        sources: [], notes: [{ id: uid(), title: raw.title || "Note", text: raw.text || "", updated: now() }] });
    }
    var state = { v: 2, items: items };
    save("notebook", state);
    return state;
  }
  function buildNotebook(body, app) {
    var state = notebookState(), nbId = null;
    body.innerHTML = head(app, "Collect sources and notes, search inside them, and hand a ready-made prompt to Nexus AI. Nexus AI answers in the AI app — nothing is answered or uploaded here.") +
      searchSortBar("Search notebooks…", [["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("new", "＋ New notebook") + btn("import", "Import", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("notebook", root);
    function nb() { return state.items.filter(function (n) { return n.id === nbId; })[0]; }
    function renderList() {
      nbId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (n) {
        return matches({ title: n.title,
          text: n.sources.map(function (s) { return s.title + " " + s.text; }).join(" ") +
            n.notes.map(function (x) { return x.title + " " + x.text; }).join(" ") }, q, ["title", "text"]);
      }), root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No notebooks match" : "No notebooks yet",
          "Create one, add sources (paste text or a link), then ask Nexus AI about them.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (n) {
        return '<div class="nxp-card"><button type="button" class="nxp-row-main" data-act="open" data-id="' + n.id +
          '"><strong>📓 ' + esc(n.title) + "</strong><span>" + n.sources.length + " sources · " +
          n.notes.length + " notes · edited " + fmtDate(n.updated) + "</span></button>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + n.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + n.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderNb() {
      var n = nb(); if (!n) { renderList(); return; }
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All notebooks", "ghost") +
        '<input class="nxp-nb-title" aria-label="Notebook title" value="' + esc(n.title) + '" style="flex:1;min-width:150px;font-weight:800"></div>' +
        '<div class="nxp-panel"><h3>Ask Nexus AI about these sources</h3><div class="nxp-stack">' +
        '<label class="nxp-field">Your question<input class="nxp-ask" placeholder="Summarize the key points…"></label>' +
        '<div class="nxp-actions" style="margin:0">' + btn("ask-ai", "Copy prompt & open Nexus AI ↗") +
        btn("copy-prompt", "Copy prompt only", "ghost") + "</div>" +
        '<p class="nxp-note">This copies a prompt containing your question and source text, then opens Nexus AI where you paste it. ' +
        "Long sources are trimmed to about 12,000 characters in the prompt.</p></div></div>" +
        '<div class="nxp-panel"><h3>Find in sources</h3><div class="nxp-toolbar" style="margin:0">' +
        '<label class="nxp-search"><span aria-hidden="true">⌕</span><input type="search" class="nxp-find" placeholder="Search source text…"></label>' +
        btn("find", "Find", "ghost") + '</div><div class="nxp-find-out"></div></div>' +
        "<h3>Sources (" + n.sources.length + ")</h3>" +
        '<div class="nxp-stack">' +
        (n.sources.length ? n.sources.map(function (s, i) {
          return '<div class="nxp-panel" style="margin:0"><strong>' + esc(s.title || "Source") + "</strong>" +
            (s.url ? ' <a href="' + esc(safeUrl(s.url)) + '" target="_blank" rel="noopener">' + esc(s.url) + "</a>" : "") +
            '<p class="nxp-muted" style="white-space:pre-wrap">' + esc(s.text.slice(0, 600)) + (s.text.length > 600 ? "…" : "") + "</p>" +
            '<div class="nxp-actions">' + btn("source-note", "Save as note", "ghost small", ' data-i="' + i + '"') +
            btn("source-del", "Delete source", "danger small", ' data-i="' + i + '"') + "</div></div>";
        }).join("") : emptyState("No sources yet", "Paste text below or import a .txt/.md file.")) +
        '<div class="nxp-panel" style="margin:0"><h3>Add source</h3><div class="nxp-stack">' +
        '<div class="nxp-cols"><label class="nxp-field">Title<input class="s-title"></label>' +
        '<label class="nxp-field">Link (optional, not fetched)<input class="s-url" placeholder="https://…"></label></div>' +
        '<label class="nxp-field">Source text<textarea class="s-text" rows="6" placeholder="Paste the text Nexus AI should use…"></textarea></label>' +
        '<div class="nxp-actions" style="margin:0">' + btn("add-source", "Add source") +
        btn("import-source", "Import .txt/.md", "ghost") + "</div></div></div></div>" +
        "<h3>Notes (" + n.notes.length + ")</h3>" +
        '<div class="nxp-stack">' +
        n.notes.map(function (note, i) {
          return '<div class="nxp-panel" style="margin:0"><label class="nxp-field">Note title' +
            '<input data-note="' + i + '" data-key="title" value="' + esc(note.title) + '"></label>' +
            '<label class="nxp-field">Note<textarea data-note="' + i + '" data-key="text" rows="4">' + esc(note.text) + "</textarea></label>" +
            '<div class="nxp-actions">' + btn("note-copy", "Copy", "ghost small", ' data-i="' + i + '"') +
            btn("note-del", "Delete note", "danger small", ' data-i="' + i + '"') + "</div></div>";
        }).join("") +
        '<div class="nxp-actions">' + btn("add-note", "＋ Add note") +
        btn("export-md", "Download notebook (.md)", "ghost") + btn("export", "Export JSON", "ghost") + "</div></div>";
      main.querySelector(".nxp-nb-title").addEventListener("input", function (e) {
        n.title = e.target.value; n.updated = now(); persist(state);
      });
      on(main, "input", "[data-note]", function (e, el) {
        var note = n.notes[Number(el.dataset.note)];
        note[el.dataset.key] = el.value; note.updated = now();
        n.updated = now(); persist(state);
      });
    }
    function promptText(n, question) {
      var budget = 12000, parts = [];
      n.sources.forEach(function (s, i) {
        if (budget <= 0) return;
        var text = s.text.slice(0, budget);
        budget -= text.length;
        parts.push("[Source " + (i + 1) + ": " + (s.title || "Untitled") +
          (s.url ? " (" + s.url + ")" : "") + "]\n" + text);
      });
      return "Using only the sources below, answer this question and cite sources like [Source 1]. " +
        "If the sources do not cover it, say so.\n\nQuestion: " + question + "\n\n" +
        (parts.length ? parts.join("\n\n") : "(No source text added yet.)");
    }
    on(root, "input", ".nxp-q", function () { if (!nbId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!nbId) renderList(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, n = nb(), i = Number(el.dataset.i);
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled notebook", created: now(), updated: now(), sources: [], notes: [] };
        state.items.unshift(created); persist(state); nbId = created.id; renderNb();
      }
      else if (act === "open" && target) { nbId = target.id; renderNb(); }
      else if (act === "back") renderList();
      else if (act === "dup" && target) {
        var copy = dupOf(target, "title");
        copy.sources = copy.sources.map(function (s) { s.id = uid(); return s; });
        copy.notes = copy.notes.map(function (x) { x.id = uid(); return x; });
        state.items.unshift(copy); persist(state); renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete notebook "' + target.title + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if ((act === "ask-ai" || act === "copy-prompt") && n) {
        var question = main.querySelector(".nxp-ask").value.trim();
        if (!question) { setStatus(root, "Type a question first.", true); return; }
        if (!n.sources.length) { setStatus(root, "Add at least one source first.", true); return; }
        copyText(root, promptText(n, question), "Prompt copied —");
        if (act === "ask-ai") {
          var opened = window.open("/ai", "_blank");
          if (!opened) setStatus(root, "Prompt copied. Open Nexus AI from the launcher and paste it.", true);
          else setStatus(root, "Prompt copied — paste it into Nexus AI in the new tab.");
        }
      }
      else if (act === "find" && n) {
        var q = main.querySelector(".nxp-find").value.trim().toLowerCase();
        var out = main.querySelector(".nxp-find-out");
        if (!q) { out.innerHTML = ""; return; }
        var hits = [];
        n.sources.forEach(function (s) {
          var lower = s.text.toLowerCase(), at = lower.indexOf(q), found = 0;
          while (at !== -1 && found < 3) {
            hits.push({ title: s.title, snippet: s.text.slice(Math.max(0, at - 70), at + q.length + 90) });
            at = lower.indexOf(q, at + q.length); found++;
          }
        });
        out.innerHTML = hits.length
          ? '<div class="nxp-list" style="margin-top:12px">' + hits.map(function (h) {
              return '<div class="nxp-row"><div class="nxp-row-main" style="cursor:default"><strong>' +
                esc(h.title || "Source") + "</strong><span>…" + esc(h.snippet) + "…</span></div></div>";
            }).join("") + "</div>"
          : '<p class="nxp-note">No matches in your sources.</p>';
      }
      else if (act === "add-source" && n) {
        var title = main.querySelector(".s-title").value.trim();
        var text = main.querySelector(".s-text").value.trim();
        var url = main.querySelector(".s-url").value.trim();
        if (!text && !url) { setStatus(root, "Paste source text (a link alone is not fetched).", true); return; }
        n.sources.unshift({ id: uid(), title: title || "Source " + (n.sources.length + 1), url: url, text: text });
        n.updated = now(); persist(state); renderNb();
      }
      else if (act === "import-source" && n) {
        pickFile(".txt,.md", true, function (files) {
          Promise.all(files.map(function (f) {
            return readText(f).then(function (text) {
              n.sources.unshift({ id: uid(), title: f.name.replace(/\.[^.]+$/, ""), url: "", text: text });
            });
          })).then(function () {
            n.updated = now(); persist(state); renderNb();
            setStatus(root, "Added " + files.length + " source file(s).");
          }).catch(function (err) { setStatus(root, err.message, true); });
        });
      }
      else if (act === "source-del" && n) {
        n.sources.splice(i, 1); n.updated = now(); persist(state); renderNb();
      }
      else if (act === "source-note" && n) {
        var s = n.sources[i];
        n.notes.unshift({ id: uid(), title: s.title, text: s.text, updated: now() });
        n.updated = now(); persist(state); renderNb();
      }
      else if (act === "add-note" && n) {
        n.notes.unshift({ id: uid(), title: "Note", text: "", updated: now() });
        n.updated = now(); persist(state); renderNb();
      }
      else if (act === "note-del" && n) {
        n.notes.splice(i, 1); n.updated = now(); persist(state); renderNb();
      }
      else if (act === "note-copy" && n) copyText(root, n.notes[i].title + "\n\n" + n.notes[i].text);
      else if (act === "export-md" && n) {
        download(slug(n.title, "notebook") + ".md",
          "# " + n.title + "\n\n## Sources\n\n" + n.sources.map(function (s, j) {
            return "### Source " + (j + 1) + ": " + s.title + (s.url ? "\n" + s.url : "") + "\n\n" + s.text;
          }).join("\n\n") + "\n\n## Notes\n\n" + n.notes.map(function (note) {
            return "### " + note.title + "\n\n" + note.text;
          }).join("\n\n"), "text/markdown");
      }
      else if (act === "export" && n) exportJson(slug(n.title, "notebook") + ".json", n);
      else if (act === "import") {
        importJson(root, function (data) {
          var books = Array.isArray(data) ? data : (data.items || [data]);
          var added = 0;
          books.forEach(function (bk) {
            if (!bk || (!Array.isArray(bk.sources) && !Array.isArray(bk.notes))) return;
            state.items.unshift({ id: uid(), title: bk.title || "Imported notebook",
              created: now(), updated: now(),
              sources: (bk.sources || []).map(function (s) {
                return { id: uid(), title: s.title || "", url: s.url || "", text: s.text || "" };
              }),
              notes: (bk.notes || []).map(function (x) {
                return { id: uid(), title: x.title || "", text: x.text || "", updated: now() };
              }) });
            added++;
          });
          if (!added) { setStatus(root, "No notebook found in that file.", true); return; }
          persist(state); renderList(); setStatus(root, "Imported " + added + " notebook(s).");
        });
      }
    });
    renderList();
  }

  /* ================= STORAGE ================= */
  function buildStorage(body, app) {
    body.innerHTML = head(app, "This browser's Nexus data, app by app. Back it up before clearing — free hosting and browser storage can both reset.") +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main");
    function fmt(bytes) {
      if (!bytes) return "0 B";
      var units = ["B", "KB", "MB", "GB"];
      var i = Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)));
      return (bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0) + " " + units[i];
    }
    function entries() {
      var rows = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var key = localStorage.key(i);
          if (!key || key.indexOf("nexus-app-") !== 0) continue;
          var value = localStorage.getItem(key) || "";
          rows.push({ key: key, id: key.slice("nexus-app-".length),
            bytes: (key.length + value.length) * 2, value: value });
        }
      } catch (e) {}
      return rows.sort(function (a, b) { return b.bytes - a.bytes; });
    }
    function render(estimate) {
      var rows = entries();
      var total = rows.reduce(function (s, r) { return s + r.bytes; }, 0);
      var quota = estimate && estimate.quota ? estimate.quota : 0;
      var used = estimate && estimate.usage ? estimate.usage : total;
      var pct = quota ? Math.min(100, Math.round(used / quota * 100)) : 0;
      main.innerHTML =
        '<div class="nxp-panel"><h3>' + fmt(total) + " of Nexus app data</h3>" +
        (quota ? '<div class="nxp-bar"><i style="width:' + pct + '%"></i></div><p class="nxp-muted">' +
          fmt(used) + " used of about " + fmt(quota) + " browser quota (" + pct + "%). " +
          "Photos usually take the most room.</p>"
          : '<p class="nxp-muted">Your browser did not report a quota. Local storage is typically capped around 5 MB per site.</p>') +
        '<div class="nxp-actions">' + btn("backup", "⬇ Backup all Nexus data") +
        btn("restore", "Restore backup", "ghost") + btn("refresh", "Refresh", "ghost") +
        (rows.length ? btn("clear-all", "Clear all Nexus app data", "danger") : "") + "</div>" +
        '<p class="nxp-note">Backup includes the Passwords vault only as its encrypted blob — it stays locked without your master password. ' +
        "Restore replaces matching app data after you confirm.</p></div>" +
        (rows.length
          ? '<div class="nxp-list">' + rows.map(function (r) {
              var title = ((window.NEXUS_APPS_BY_ID || {})[r.id] || {}).title || r.id;
              return '<div class="nxp-row"><div class="nxp-row-main" style="cursor:default"><strong>' +
                esc(title) + "</strong><span>" + esc(r.key) + " · " + fmt(r.bytes) + "</span></div>" +
                '<div class="nxp-bar" style="width:110px"><i style="width:' +
                Math.max(2, Math.round(r.bytes / (total || 1) * 100)) + '%"></i></div>' +
                btn("export-one", "Export", "ghost small", ' data-key="' + esc(r.key) + '"') +
                btn("clear-one", "Clear", "danger small", ' data-key="' + esc(r.key) + '"') + "</div>";
            }).join("") + "</div>"
          : emptyState("No Nexus app data yet", "Open a Nexus app and save something — it will show up here."));
    }
    function refresh() {
      if (navigator.storage && navigator.storage.estimate) {
        navigator.storage.estimate().then(render, function () { render(null); });
      } else render(null);
    }
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, key = el.dataset.key;
      if (act === "refresh") refresh();
      else if (act === "backup") {
        var data = { app: "nexus-backup", version: 1, exportedAt: new Date().toISOString(), keys: {} };
        entries().forEach(function (r) { data.keys[r.key] = r.value; });
        if (!Object.keys(data.keys).length) { setStatus(root, "Nothing to back up yet.", true); return; }
        exportJson("nexus-backup-" + new Date().toISOString().slice(0, 10) + ".json", data);
        setStatus(root, "Backup downloaded. Keep it somewhere safe — it contains your local app data.");
      }
      else if (act === "export-one" && key) {
        var value = localStorage.getItem(key);
        if (value == null) { setStatus(root, "That data is already gone.", true); refresh(); return; }
        download(key + ".json", value, "application/json");
      }
      else if (act === "clear-one" && key) {
        if (!confirmDo("Clear " + key + "? That app's local data will be deleted. Export first if unsure.")) return;
        try { localStorage.removeItem(key); } catch (err) {}
        refresh(); setStatus(root, "Cleared " + key + ".");
      }
      else if (act === "clear-all") {
        var rows = entries();
        if (!confirmDo("Delete ALL Nexus app data in this browser (" + rows.length + " keys)? This cannot be undone.")) return;
        if (!confirmDo("Really delete everything, including Docs, Photos and the encrypted Passwords vault?")) return;
        rows.forEach(function (r) { try { localStorage.removeItem(r.key); } catch (err) {} });
        refresh(); setStatus(root, "All Nexus app data cleared from this browser.");
      }
      else if (act === "restore") {
        importJson(root, function (data) {
          var keys = data && data.keys;
          if (!keys || typeof keys !== "object") {
            setStatus(root, "That is not a Nexus backup file (no keys found).", true);
            return;
          }
          var names = Object.keys(keys).filter(function (k) { return k.indexOf("nexus-app-") === 0; });
          if (!names.length) { setStatus(root, "Backup contains no Nexus app data.", true); return; }
          if (!confirmDo("Restore " + names.length + " app data keys? Matching current data will be replaced.")) return;
          var restored = 0, failed = [];
          names.forEach(function (k) {
            try { localStorage.setItem(k, String(keys[k])); restored++; }
            catch (err) { failed.push(k); }
          });
          refresh();
          setStatus(root, "Restored " + restored + " keys." +
            (failed.length ? " Could not fit: " + failed.join(", ") + " (storage full)." : ""),
            failed.length > 0);
        });
      }
    });
    refresh();
  }

  /* ================= CODE ================= */
  function codeState() {
    var raw = loadRaw("code");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var js = typeof raw === "string" && raw ? raw
      : "console.log('Hello from Nexus Code');\ndocument.getElementById('app').textContent = 'Hello from Nexus Code';";
    var state = { v: 2, items: [{ id: uid(), title: "My project", created: now(), updated: now(),
      files: [
        { name: "index.html", content: "<h1 id=\"app\">Hello</h1>\n<p>Edit index.html, style.css and script.js, then press Run.</p>" },
        { name: "style.css", content: "body{font-family:system-ui;margin:40px;color:#1c1f3d}\nh1{color:#6d4bd8}" },
        { name: "script.js", content: js }
      ] }] };
    save("code", state);
    return state;
  }
  function projectHtml(project, captureConsole) {
    function file(name) {
      var f = project.files.filter(function (x) { return x.name.toLowerCase() === name; })[0];
      return f ? f.content : "";
    }
    var html = file("index.html") || "<h1>" + esc(project.title) + "</h1>";
    var css = project.files.filter(function (f) { return /\.css$/i.test(f.name); })
      .map(function (f) { return f.content; }).join("\n");
    var js = project.files.filter(function (f) { return /\.m?js$/i.test(f.name); })
      .map(function (f) { return f.content; }).join("\n;\n");
    var capture = captureConsole
      ? "<script>(function(){function send(kind,args){try{parent.postMessage({nxpConsole:true,kind:kind," +
        "text:[].map.call(args,function(a){try{return typeof a==='object'?JSON.stringify(a):String(a)}catch(e){return String(a)}}).join(' ')},'*')}catch(e){}}" +
        "['log','info','warn','error'].forEach(function(k){var orig=console[k];console[k]=function(){send(k,arguments);orig.apply(console,arguments)}});" +
        "addEventListener('error',function(e){send('error',[e.message+' (line '+e.lineno+')'])});" +
        "addEventListener('unhandledrejection',function(e){send('error',['Unhandled promise: '+(e.reason&&e.reason.message||e.reason)])});})();<\/script>"
      : "";
    var styleTag = css ? "<style>" + css.replace(/<\/style>/gi, "<\\/style>") + "</style>" : "";
    var scriptTag = js ? "<script>" + js.replace(/<\/script>/gi, "<\\/script>") + "<\/script>" : "";
    if (/<html[\s>]/i.test(html)) {
      var out = html;
      if (styleTag) out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, styleTag + "</head>") : styleTag + out;
      if (capture) out = /<body[^>]*>/i.test(out) ? out.replace(/<body[^>]*>/i, function (m) { return m + capture; }) : capture + out;
      if (scriptTag) out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, scriptTag + "</body>") : out + scriptTag;
      return out;
    }
    return "<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" +
      esc(project.title) + "</title>" + styleTag + "</head><body>" + capture + html + scriptTag + "</body></html>";
  }
  function buildCode(body, app) {
    var state = codeState(), projectId = null, fileName = null, onMessage = null;
    body.innerHTML = head(app, "Multi-file projects with a sandboxed preview and console. Code runs only in the preview frame — server code stays admin-gated.") +
      searchSortBar("Search projects…", [["newest", "Recently edited"], ["title", "Title A–Z"]],
        btn("new", "＋ New project") + btn("import", "Import", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("code", root);
    function project() { return state.items.filter(function (p) { return p.id === projectId; })[0]; }
    function renderList() {
      projectId = null;
      if (onMessage) { window.removeEventListener("message", onMessage); onMessage = null; }
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (p) {
        return matches({ title: p.title,
          files: p.files.map(function (f) { return f.name; }).join(" ") }, q, ["title", "files"]);
      }), root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No projects match" : "No projects yet",
          "Tap New project — you get index.html, style.css and script.js.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (p) {
        return '<div class="nxp-card"><button type="button" class="nxp-row-main" data-act="open" data-id="' + p.id +
          '"><strong>&lt;/&gt; ' + esc(p.title) + "</strong><span>" +
          esc(p.files.map(function (f) { return f.name; }).join(" · ")) +
          "</span><span>Edited " + fmtDate(p.updated) + "</span></button>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + p.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + p.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderProject() {
      var p = project(); if (!p) { renderList(); return; }
      if (!p.files.some(function (f) { return f.name === fileName; })) fileName = p.files[0].name;
      var file = p.files.filter(function (f) { return f.name === fileName; })[0];
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All projects", "ghost") +
        '<input class="nxp-p-title" aria-label="Project title" value="' + esc(p.title) + '" style="flex:1;min-width:150px;font-weight:800">' +
        btn("run", "▶ Run") + "</div>" +
        '<div class="nxp-chips">' + p.files.map(function (f) {
          return '<button type="button" class="nxp-chip' + (f.name === fileName ? " on" : "") + '" data-file="' + esc(f.name) + '">' + esc(f.name) + "</button>";
        }).join("") + btn("add-file", "＋ File", "ghost small") + btn("rename-file", "Rename", "ghost small") +
        (p.files.length > 1 ? btn("del-file", "Delete file", "danger small") : "") + "</div>" +
        '<div class="nxp-code-wrap"><div class="nxp-gutter" aria-hidden="true"></div>' +
        '<textarea class="nxp-code" spellcheck="false" aria-label="Code editor for ' + esc(fileName) + '">' +
        esc(file.content) + "</textarea></div>" +
        '<p class="nxp-note"><span class="nxp-kbd">Tab</span> indents · autosaves · ' +
        '<span data-lines></span></p>' +
        "<h3>Preview (sandboxed)</h3>" +
        '<iframe class="nxp-frame" title="Code preview" sandbox="allow-scripts"></iframe>' +
        '<div class="nxp-actions">' + btn("clear-console", "Clear console", "ghost small") +
        '<span class="nxp-muted">Console output from the preview:</span></div>' +
        '<div class="nxp-console" aria-live="polite"></div>' +
        '<div class="nxp-actions">' + btn("download-html", "Download standalone HTML") +
        btn("download-file", "Download this file", "ghost") + btn("export", "Export project JSON", "ghost") +
        btn("copy", "Copy file", "ghost") + "</div>";
      var editor = main.querySelector(".nxp-code"), gutter = main.querySelector(".nxp-gutter"),
          frame = main.querySelector("iframe"), consoleEl = main.querySelector(".nxp-console");
      function refreshGutter() {
        var count = editor.value.split("\n").length;
        gutter.innerHTML = Array.from({ length: count }, function (_, i) { return i + 1; }).join("<br>");
        gutter.scrollTop = editor.scrollTop;
        main.querySelector("[data-lines]").textContent = count + " lines · " + editor.value.length + " characters";
      }
      function run() {
        consoleEl.innerHTML = "";
        frame.srcdoc = projectHtml(p, true);
      }
      editor.addEventListener("input", function () {
        file.content = editor.value;
        p.updated = now(); persist(state); refreshGutter();
      });
      editor.addEventListener("scroll", function () { gutter.scrollTop = editor.scrollTop; });
      editor.addEventListener("keydown", function (e) {
        if (e.key === "Tab") {
          e.preventDefault();
          var start = editor.selectionStart;
          editor.setRangeText("  ", start, editor.selectionEnd, "end");
          editor.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
      main.querySelector(".nxp-p-title").addEventListener("input", function (e) {
        p.title = e.target.value; p.updated = now(); persist(state);
      });
      if (onMessage) window.removeEventListener("message", onMessage);
      onMessage = function (e) {
        if (!e.data || e.data.nxpConsole !== true) return;
        if (e.source !== frame.contentWindow) return;
        var line = document.createElement("div");
        if (e.data.kind === "error" || e.data.kind === "warn") line.className = "err";
        line.textContent = (e.data.kind === "log" ? "› " : e.data.kind + ": ") + e.data.text;
        consoleEl.appendChild(line);
        consoleEl.scrollTop = consoleEl.scrollHeight;
      };
      window.addEventListener("message", onMessage);
      main._nxpRun = run;
      refreshGutter();
      run();
    }
    on(root, "input", ".nxp-q", function () { if (!projectId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!projectId) renderList(); });
    on(root, "click", "[data-file]", function (e, el) { fileName = el.dataset.file; renderProject(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, p = project();
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled project", created: now(), updated: now(),
          files: [
            { name: "index.html", content: "<h1 id=\"app\">Hello</h1>" },
            { name: "style.css", content: "body{font-family:system-ui;margin:40px}" },
            { name: "script.js", content: "console.log('ready');" }
          ] };
        state.items.unshift(created); persist(state);
        projectId = created.id; fileName = "index.html"; renderProject();
      }
      else if (act === "open" && target) { projectId = target.id; fileName = null; renderProject(); }
      else if (act === "back") renderList();
      else if (act === "run" && main._nxpRun) main._nxpRun();
      else if (act === "clear-console") {
        var c = main.querySelector(".nxp-console");
        if (c) c.innerHTML = "";
      }
      else if (act === "dup" && target) { state.items.unshift(dupOf(target, "title")); persist(state); renderList(); }
      else if (act === "del" && target) {
        if (!confirmDo('Delete project "' + target.title + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "add-file" && p) {
        var name = window.prompt("File name (e.g. extra.js, notes.txt)");
        if (!name || !name.trim()) return;
        name = name.trim();
        if (p.files.some(function (f) { return f.name.toLowerCase() === name.toLowerCase(); })) {
          setStatus(root, "A file with that name already exists.", true); return;
        }
        p.files.push({ name: name, content: "" });
        fileName = name; p.updated = now(); persist(state); renderProject();
      }
      else if (act === "rename-file" && p) {
        var renamed = window.prompt("Rename file", fileName);
        if (!renamed || !renamed.trim()) return;
        renamed = renamed.trim();
        if (p.files.some(function (f) { return f.name !== fileName && f.name.toLowerCase() === renamed.toLowerCase(); })) {
          setStatus(root, "A file with that name already exists.", true); return;
        }
        p.files.forEach(function (f) { if (f.name === fileName) f.name = renamed; });
        fileName = renamed; p.updated = now(); persist(state); renderProject();
      }
      else if (act === "del-file" && p && p.files.length > 1) {
        if (!confirmDo("Delete " + fileName + "?")) return;
        p.files = p.files.filter(function (f) { return f.name !== fileName; });
        fileName = p.files[0].name; p.updated = now(); persist(state); renderProject();
      }
      else if (act === "download-html" && p) download(slug(p.title, "project") + ".html", projectHtml(p, false), "text/html");
      else if (act === "download-file" && p) {
        var f = p.files.filter(function (x) { return x.name === fileName; })[0];
        download(f.name, f.content);
      }
      else if (act === "copy" && p) {
        var f2 = p.files.filter(function (x) { return x.name === fileName; })[0];
        copyText(root, f2.content, fileName + " copied —");
      }
      else if (act === "export" && p) exportJson(slug(p.title, "project") + ".json", p);
      else if (act === "import") {
        pickFile(".json,.html,.css,.js,.txt", false, function (files) {
          readText(files[0]).then(function (text) {
            if (/\.json$/i.test(files[0].name)) {
              var data = JSON.parse(text);
              var projects = Array.isArray(data) ? data : (data.items || [data]);
              var added = 0;
              projects.forEach(function (pr) {
                if (!pr || !Array.isArray(pr.files)) return;
                state.items.unshift({ id: uid(), title: pr.title || "Imported project",
                  created: now(), updated: now(),
                  files: pr.files.map(function (f) {
                    return { name: String(f.name || "file.txt"), content: String(f.content || "") };
                  }) });
                added++;
              });
              if (!added) { setStatus(root, "No project found in that file.", true); return; }
              persist(state); renderList(); setStatus(root, "Imported " + added + " project(s).");
            } else {
              var created2 = { id: uid(), title: files[0].name.replace(/\.[^.]+$/, ""),
                created: now(), updated: now(),
                files: [{ name: files[0].name, content: text }] };
              if (!/index\.html$/i.test(files[0].name)) {
                created2.files.unshift({ name: "index.html", content: "<h1>" + esc(created2.title) + "</h1>" });
              }
              state.items.unshift(created2); persist(state);
              projectId = created2.id; fileName = files[0].name; renderProject();
            }
          }).catch(function (err) { setStatus(root, "Import failed: " + err.message, true); });
        });
      }
    });
    renderList();
  }

  /* ================= APP BUILDER ================= */
  var APP_TEMPLATES = {
    calculator: { label: "Calculator", blurb: "Working calculator with history" },
    todo: { label: "To-do list", blurb: "Add, check off, delete — saves in the app" },
    quiz: { label: "Quiz", blurb: "Your questions, instant score" },
    counter: { label: "Counter", blurb: "Tap counter with goal" },
    landing: { label: "Landing page", blurb: "Headline, text and a button" }
  };
  function appBuilderState() {
    var raw = loadRaw("appbuilder");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.name || raw.text)) { /* old {name,text,color} */
      items.push({ id: uid(), template: "landing", name: raw.name || "My Nexus App",
        text: raw.text || "Hello!", color: raw.color || "#6d4bd8", items: "", goal: 100,
        created: now(), updated: now() });
    }
    var state = { v: 2, items: items };
    save("appbuilder", state);
    return state;
  }
  function generatedAppHtml(app) {
    var color = /^#[0-9a-f]{6}$/i.test(app.color || "") ? app.color : "#6d4bd8";
    var head = "<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" +
      esc(app.name) + "</title><style>body{font-family:system-ui;margin:0;min-height:100dvh;display:grid;place-items:center;" +
      "background:linear-gradient(150deg," + color + ",#141a3c);color:#fff;padding:20px;box-sizing:border-box}" +
      "main{background:rgba(255,255,255,.96);color:#1c1f3d;border-radius:24px;padding:28px;width:min(440px,100%);box-sizing:border-box;" +
      "box-shadow:0 24px 60px rgba(0,0,0,.35)}h1{margin:0 0 6px;font-size:28px;letter-spacing:-.02em}" +
      "button{min-height:44px;padding:11px 18px;border:0;border-radius:999px;background:" + color +
      ";color:#fff;font:inherit;font-weight:750;cursor:pointer}button.ghost{background:#ece9fb;color:#4c2bb3}" +
      "input{padding:12px 14px;border:1px solid #ddd6fe;border-radius:14px;font:inherit;min-height:44px;box-sizing:border-box}" +
      ".row{display:flex;gap:9px;flex-wrap:wrap;align-items:center}.muted{color:#7a80a8;font-size:13px}</style></head><body><main>";
    var foot = "</main></body></html>";
    var title = "<h1>" + esc(app.name) + "</h1>";
    if (app.template === "calculator") {
      return head + title + '<p class="muted">' + esc(app.text || "Tap the keys or type an expression.") + "</p>" +
        '<input id="d" style="width:100%;font-size:26px;text-align:right" value="0" aria-label="Display">' +
        '<div id="keys" style="display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:14px"></div>' +
        '<p class="muted" id="hist"></p><script>' +
        "var d=document.getElementById('d'),hist=[];" +
        "['C','(',')','/','7','8','9','*','4','5','6','-','1','2','3','+','0','.','⌫','='].forEach(function(k){" +
        "var b=document.createElement('button');b.textContent=k;b.className=(k==='='?'':'ghost');" +
        "b.onclick=function(){press(k)};document.getElementById('keys').appendChild(b)});" +
        "function press(k){if(k==='C')d.value='0';else if(k==='⌫')d.value=d.value.slice(0,-1)||'0';" +
        "else if(k==='=')calc();else d.value=(d.value==='0'&&/[0-9.]/.test(k))?k:d.value+k}" +
        "function calc(){var expr=d.value;if(!/^[0-9+\\-*/(). %]+$/.test(expr)){d.value='Error';return}" +
        "try{var v=Function('return('+expr+')')();hist.unshift(expr+' = '+v);" +
        "document.getElementById('hist').textContent=hist.slice(0,4).join('  ·  ');d.value=String(Math.round(v*1e10)/1e10)}" +
        "catch(e){d.value='Error'}}" +
        "d.addEventListener('keydown',function(e){if(e.key==='Enter')calc()});<\/script>" + foot;
    }
    if (app.template === "todo") {
      var seed = (app.items || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      return head + title + '<p class="muted">' + esc(app.text || "Your list saves in this browser.") + "</p>" +
        '<form id="f" class="row"><input id="t" placeholder="New task…" style="flex:1;min-width:160px"><button>Add</button></form>' +
        '<ul id="list" style="list-style:none;padding:0;display:grid;gap:9px"></ul>' +
        '<p class="muted" id="count"></p><script>' +
        "var KEY='nxp-todo-'+" + JSON.stringify(slug(app.name, "app")) + ";" +
        "var items;try{items=JSON.parse(localStorage.getItem(KEY))}catch(e){}" +
        "if(!Array.isArray(items))items=" + JSON.stringify(seed.map(function (text) { return { text: text, done: false }; })) + ";" +
        "function save(){try{localStorage.setItem(KEY,JSON.stringify(items))}catch(e){}}" +
        "function draw(){var ul=document.getElementById('list');ul.innerHTML='';" +
        "items.forEach(function(it,i){var li=document.createElement('li');li.className='row';" +
        "var box=document.createElement('input');box.type='checkbox';box.checked=it.done;box.style.width='24px';box.style.height='24px';" +
        "box.onchange=function(){it.done=box.checked;save();draw()};" +
        "var span=document.createElement('span');span.textContent=it.text;span.style.flex='1';" +
        "if(it.done)span.style.textDecoration='line-through';" +
        "var del=document.createElement('button');del.textContent='Delete';del.className='ghost';" +
        "del.onclick=function(){items.splice(i,1);save();draw()};" +
        "li.append(box,span,del);ul.appendChild(li)});" +
        "document.getElementById('count').textContent=items.filter(function(i){return !i.done}).length+' open · '+items.length+' total'}" +
        "document.getElementById('f').addEventListener('submit',function(e){e.preventDefault();" +
        "var t=document.getElementById('t');if(!t.value.trim())return;" +
        "items.unshift({text:t.value.trim(),done:false});t.value='';save();draw()});draw();<\/script>" + foot;
    }
    if (app.template === "quiz") {
      var questions = (app.items || "").split("\n").map(function (line) { return line.trim(); }).filter(Boolean)
        .map(function (line) {
          var parts = line.split("|").map(function (s) { return s.trim(); });
          return { q: parts[0] || "", options: parts.slice(1, -1), answer: parts[parts.length - 1] || "" };
        }).filter(function (q) { return q.q && q.options.length >= 2; });
      if (!questions.length) {
        questions = [{ q: "What is 2 + 2?", options: ["3", "4", "5"], answer: "4" },
          { q: "Which planet is closest to the Sun?", options: ["Venus", "Mercury", "Mars"], answer: "Mercury" }];
      }
      return head + title + '<p class="muted">' + esc(app.text || "Pick an answer for each question.") + "</p>" +
        '<div id="quiz"></div><div class="row"><button id="check">Check answers</button>' +
        '<button id="again" class="ghost">Reset</button></div><p id="score" style="font-weight:800"></p><script>' +
        "var QS=" + JSON.stringify(questions) + ";" +
        "function draw(){document.getElementById('score').textContent='';" +
        "document.getElementById('quiz').innerHTML=QS.map(function(q,i){" +
        "return '<fieldset style=\"border:1px solid #e4e0f7;border-radius:16px;margin:12px 0;padding:14px\">'+'<legend><strong>'+(i+1)+'. '+q.q+'</strong></legend>'+" +
        "q.options.map(function(o){return '<label style=\"display:flex;gap:10px;align-items:center;min-height:44px;cursor:pointer\">'+'<input type=radio name=q'+i+' value=\"'+o.replace(/\"/g,'&quot;')+'\" style=\"width:22px;height:22px\"> '+o+'</label>'}).join('')+'</fieldset>'}).join('')}" +
        "document.getElementById('check').onclick=function(){var score=0;" +
        "QS.forEach(function(q,i){var picked=document.querySelector('input[name=q'+i+']:checked');" +
        "if(picked&&picked.value===q.answer)score++});" +
        "document.getElementById('score').textContent='You scored '+score+' / '+QS.length;" +
        "try{localStorage.setItem('nxp-quiz-'+" + JSON.stringify(slug(app.name, "app")) + ",score)}catch(e){}};" +
        "document.getElementById('again').onclick=draw;draw();<\/script>" + foot;
    }
    if (app.template === "counter") {
      var goal = Math.max(1, Number(app.goal) || 100);
      return head + title + '<p class="muted">' + esc(app.text || "Tap to count toward your goal.") + "</p>" +
        '<div id="n" style="font-size:84px;font-weight:850;text-align:center;line-height:1.1">0</div>' +
        '<div style="height:12px;border-radius:99px;background:#ece9fb;overflow:hidden"><div id="bar" style="height:100%;width:0;background:' +
        color + ';transition:width .25s"></div></div><p class="muted" id="goal"></p>' +
        '<div class="row" style="justify-content:center"><button id="minus" class="ghost">−1</button>' +
        '<button id="plus" style="font-size:20px;padding:16px 34px">+1</button>' +
        '<button id="reset" class="ghost">Reset</button></div><script>' +
        "var KEY='nxp-counter-'+" + JSON.stringify(slug(app.name, "app")) + ",GOAL=" + goal + ";" +
        "var n=0;try{n=Number(localStorage.getItem(KEY))||0}catch(e){}" +
        "function draw(){document.getElementById('n').textContent=n;" +
        "document.getElementById('bar').style.width=Math.min(100,n/GOAL*100)+'%';" +
        "document.getElementById('goal').textContent=n>=GOAL?'Goal reached: '+GOAL+' 🎉':(GOAL-n)+' to go (goal '+GOAL+')';" +
        "try{localStorage.setItem(KEY,n)}catch(e){}}" +
        "document.getElementById('plus').onclick=function(){n++;draw()};" +
        "document.getElementById('minus').onclick=function(){n=Math.max(0,n-1);draw()};" +
        "document.getElementById('reset').onclick=function(){n=0;draw()};draw();<\/script>" + foot;
    }
    return head + title + "<p>" + esc(app.text || "Hello!") + "</p>" +
      '<button onclick="this.textContent=\'It works! 🎉\'">Tap me</button>' + foot;
  }
  function buildAppBuilder(body, app) {
    var state = appBuilderState(), appId = null;
    body.innerHTML = head(app, "Pick a template, make it yours, preview it live, and download one standalone HTML app. No code needed.") +
      searchSortBar("Search your apps…", [["newest", "Recently edited"], ["title", "Name A–Z"]],
        btn("import", "Import", "ghost")) +
      '<div class="nxp-chips">' + Object.keys(APP_TEMPLATES).map(function (k) {
        return '<button type="button" class="nxp-chip" data-template="' + k + '">＋ ' + APP_TEMPLATES[k].label + "</button>";
      }).join("") + '</div><div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("appbuilder", root);
    function current() { return state.items.filter(function (a) { return a.id === appId; })[0]; }
    function renderList() {
      appId = null;
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (a) { return matches(a, q, ["name", "text", "template"]); }),
        root.querySelector(".nxp-sort").value, "name");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No apps match" : "No apps yet",
          "Tap a template above — Calculator, To-do, Quiz, Counter or Landing page.");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (a) {
        return '<div class="nxp-card"><strong>' + esc(a.name) + '</strong><span><span class="nxp-tag">' +
          esc((APP_TEMPLATES[a.template] || {}).label || a.template) + "</span> edited " + fmtDate(a.updated) + "</span>" +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("open", "Edit & preview", "", ' data-id="' + a.id + '"') +
          btn("download", "Download app", "ghost small", ' data-id="' + a.id + '"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + a.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + a.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function renderEditor() {
      var a = current(); if (!a) { renderList(); return; }
      var itemsLabel = a.template === "quiz"
        ? "Questions — one per line: Question | wrong | correct option | … | Correct answer (repeat it last)"
        : a.template === "todo" ? "Starter tasks (one per line)" : null;
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All apps", "ghost") +
        '<span class="nxp-tag">' + esc((APP_TEMPLATES[a.template] || {}).label || a.template) + "</span></div>" +
        '<div class="nxp-stack"><div class="nxp-cols">' +
        '<label class="nxp-field">App name<input class="f-name" value="' + esc(a.name) + '"></label>' +
        '<label class="nxp-field">Accent color<input type="color" class="f-color" value="' + esc(a.color) + '" style="min-height:44px"></label>' +
        (a.template === "counter"
          ? '<label class="nxp-field">Goal<input type="number" min="1" class="f-goal" value="' + esc(a.goal) + '"></label>' : "") +
        "</div>" +
        '<label class="nxp-field">Subtitle / intro text<textarea class="f-text" rows="2">' + esc(a.text) + "</textarea></label>" +
        (itemsLabel ? '<label class="nxp-field">' + esc(itemsLabel) +
          '<textarea class="f-items" rows="6" placeholder="' +
          (a.template === "quiz" ? "What color is the sky? | Green | Blue | Blue" : "First task") + '">' +
          esc(a.items) + "</textarea></label>" : "") +
        "<h3>Live preview</h3>" +
        '<iframe class="nxp-frame" title="App preview" sandbox="allow-scripts"></iframe>' +
        '<div class="nxp-actions">' + btn("download", "Download standalone app HTML", "", ' data-id="' + a.id + '"') +
        btn("export", "Export JSON", "ghost") + btn("share", "Share / copy summary", "ghost") + "</div>" +
        '<p class="nxp-note">The downloaded file is a complete app — open it in any browser or put it on a static host. ' +
        "To-do, quiz score and counter data save in that browser.</p></div>";
      var frame = main.querySelector("iframe");
      function refresh() {
        a.updated = now(); persist(state);
        frame.srcdoc = generatedAppHtml(a);
      }
      [[".f-name", "name"], [".f-text", "text"], [".f-color", "color"],
       [".f-items", "items"], [".f-goal", "goal"]].forEach(function (pair) {
        var el = main.querySelector(pair[0]);
        if (!el) return;
        el.addEventListener("input", function () {
          a[pair[1]] = pair[1] === "goal" ? Math.max(1, Number(el.value) || 1) : el.value;
          refresh();
        });
      });
      frame.srcdoc = generatedAppHtml(a);
    }
    on(root, "input", ".nxp-q", function () { if (!appId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!appId) renderList(); });
    on(root, "click", "[data-template]", function (e, el) {
      var template = el.dataset.template;
      var created = { id: uid(), template: template,
        name: "My " + APP_TEMPLATES[template].label, text: APP_TEMPLATES[template].blurb,
        color: "#6d4bd8", goal: 100, created: now(), updated: now(),
        items: template === "quiz"
          ? "What is 2 + 2? | 3 | 4 | 5 | 4\nWhich planet is closest to the Sun? | Venus | Mercury | Mars | Mercury"
          : template === "todo" ? "First task\nSecond task" : "" };
      state.items.unshift(created); persist(state);
      appId = created.id; renderEditor();
    });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, a = current();
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "open" && target) { appId = target.id; renderEditor(); }
      else if (act === "back") renderList();
      else if (act === "download" && (target || a)) {
        var dl = target || a;
        download(slug(dl.name, "app") + ".html", generatedAppHtml(dl), "text/html");
      }
      else if (act === "dup" && target) { state.items.unshift(dupOf(target, "name")); persist(state); renderList(); }
      else if (act === "del" && target) {
        if (!confirmDo('Delete app "' + target.name + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "export" && a) exportJson(slug(a.name, "app") + ".json", a);
      else if (act === "share" && a) {
        shareText(root, a.name, a.name + " — a " + ((APP_TEMPLATES[a.template] || {}).label || a.template) +
          " app built in Nexus App Builder. Download the HTML file to run it anywhere.");
      }
      else if (act === "import") {
        importJson(root, function (data) {
          var apps = Array.isArray(data) ? data : (data.items || [data]);
          var added = 0;
          apps.forEach(function (ap) {
            if (!ap || !APP_TEMPLATES[ap.template]) return;
            state.items.unshift({ id: uid(), template: ap.template, name: ap.name || "Imported app",
              text: ap.text || "", color: ap.color || "#6d4bd8", items: ap.items || "",
              goal: Number(ap.goal) || 100, created: now(), updated: now() });
            added++;
          });
          if (!added) { setStatus(root, "No app found in that file.", true); return; }
          persist(state); renderList(); setStatus(root, "Imported " + added + " app(s).");
        });
      }
    });
    renderList();
  }

  /* ================= PHOTOS ================= */
  function photosState() {
    var raw = loadRaw("photos");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (Array.isArray(raw)) { /* old [{name,src}] */
      items = raw.filter(function (p) { return p && p.src; }).map(function (p) {
        return { id: uid(), name: p.name || "Photo", src: p.src, album: "", favorite: false,
          created: now(), updated: now() };
      });
    }
    var state = { v: 2, items: items };
    save("photos", state);
    return state;
  }
  function downscaleImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var max = 1600;
        var scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ src: canvas.toDataURL("image/jpeg", 0.85),
          width: canvas.width, height: canvas.height, scaled: scale < 1 });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read " + file.name + " as an image."));
      };
      img.src = url;
    });
  }
  function buildPhotos(body, app) {
    var state = photosState(), album = "all", viewerId = null;
    body.innerHTML = head(app, "Your photo library in this browser. Photos are downscaled to fit local storage (about 5 MB total) — export a backup to keep originals safe elsewhere.") +
      '<div class="nxp-chips"></div>' +
      searchSortBar("Search photos or albums…", [["newest", "Newest first"], ["oldest", "Oldest first"], ["title", "Name A–Z"]],
        '<label class="nxp-btn">Add photos<input type="file" accept="image/*" multiple class="nxp-add" hidden></label>' +
        btn("export", "Export backup", "ghost") + btn("import", "Import backup", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        chips = root.querySelector(".nxp-chips"), persist = saver("photos", root);
    function albums() {
      var seen = {};
      state.items.forEach(function (p) { if (p.album) seen[p.album] = 1; });
      return Object.keys(seen).sort();
    }
    function visible() {
      var q = root.querySelector(".nxp-q").value.trim();
      var items = state.items.filter(function (p) {
        var inAlbum = album === "all" || (album === "fav" ? p.favorite : p.album === album);
        return inAlbum && matches(p, q, ["name", "album"]);
      });
      return sortBy(items, root.querySelector(".nxp-sort").value, "name");
    }
    function render() {
      var all = [["all", "All photos"], ["fav", "★ Favorites"]]
        .concat(albums().map(function (a) { return [a, a]; }));
      chips.innerHTML = all.map(function (a) {
        return '<button type="button" class="nxp-chip' + (album === a[0] ? " on" : "") + '" data-album="' + esc(a[0]) + '">' + esc(a[1]) + "</button>";
      }).join("");
      var items = visible();
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No photos match" : "No photos yet",
          "Tap Add photos to bring pictures in from this device. They stay in this browser.");
        return;
      }
      main.innerHTML = '<div class="nxp-photo-grid">' + items.map(function (p) {
        return '<figure class="nxp-photo"><button type="button" data-act="view" data-id="' + p.id +
          '" style="border:0;padding:0;background:none;cursor:pointer;width:100%" aria-label="View ' + esc(p.name) + '">' +
          '<img src="' + p.src + '" alt="' + esc(p.name) + '" loading="lazy"></button>' +
          "<figcaption><strong>" + (p.favorite ? "★ " : "") + esc(p.name) + "</strong><span>" +
          esc([p.album, fmtDate(p.created)].filter(Boolean).join(" · ")) + "</span></figcaption></figure>";
      }).join("") + "</div>";
    }
    function openViewer(id) {
      var items = visible();
      var index = items.findIndex(function (p) { return p.id === id; });
      if (index === -1) return;
      viewerId = id;
      var overlay = document.createElement("div");
      overlay.className = "nxp-viewer";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-label", "Photo viewer");
      document.body.appendChild(overlay);
      function photo() { return state.items.filter(function (p) { return p.id === viewerId; })[0]; }
      function draw() {
        var p = photo(); if (!p) { close(); return; }
        overlay.innerHTML = '<div><img src="' + p.src + '" alt="' + esc(p.name) + '">' +
          '<div class="nxp-viewer-bar"><strong>' + esc(p.name) + "</strong>" +
          '<span>' + (index + 1) + " / " + items.length + "</span>" +
          '<button type="button" class="nxp-btn ghost" data-v="prev">‹ Prev</button>' +
          '<button type="button" class="nxp-btn ghost" data-v="next">Next ›</button>' +
          '<button type="button" class="nxp-btn ghost" data-v="fav">' + (p.favorite ? "★ Favorited" : "☆ Favorite") + "</button>" +
          '<button type="button" class="nxp-btn ghost" data-v="album">Album</button>' +
          '<button type="button" class="nxp-btn ghost" data-v="rename">Rename</button>' +
          '<button type="button" class="nxp-btn ghost" data-v="download">Download</button>' +
          '<button type="button" class="nxp-btn ghost" data-v="share">Share</button>' +
          '<button type="button" class="nxp-btn danger" data-v="del">Delete</button>' +
          '<button type="button" class="nxp-btn" data-v="close">Close (Esc)</button></div></div>';
      }
      function close() {
        document.removeEventListener("keydown", onKey, true);
        overlay.remove(); viewerId = null; render();
      }
      function step(delta) {
        index = (index + delta + items.length) % items.length;
        viewerId = items[index].id; draw();
      }
      function onKey(e) {
        if (e.key === "Escape") { e.preventDefault(); close(); }
        else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      }
      overlay.addEventListener("click", function (e) {
        var b = e.target.closest("[data-v]");
        if (!b) { if (e.target === overlay) close(); return; }
        var p = photo(), act = b.dataset.v;
        if (act === "close") close();
        else if (act === "prev") step(-1);
        else if (act === "next") step(1);
        else if (act === "fav" && p) { p.favorite = !p.favorite; p.updated = now(); persist(state); draw(); }
        else if (act === "album" && p) {
          var name = window.prompt("Album name (blank for none)", p.album || "");
          if (name !== null) { p.album = name.trim(); p.updated = now(); persist(state); draw(); }
        }
        else if (act === "rename" && p) {
          var renamed = window.prompt("Photo name", p.name);
          if (renamed && renamed.trim()) { p.name = renamed.trim(); p.updated = now(); persist(state); draw(); }
        }
        else if (act === "download" && p) download(p.name.replace(/\.[^.]+$/, "") + ".jpg", dataUrlBlob(p.src));
        else if (act === "share" && p) sharePhoto(p);
        else if (act === "del" && p) {
          if (!confirmDo('Delete photo "' + p.name + '" from this browser?')) return;
          state.items = state.items.filter(function (x) { return x.id !== p.id; });
          persist(state); close();
        }
      });
      document.addEventListener("keydown", onKey, true);
      draw();
    }
    function dataUrlBlob(src) {
      var parts = src.split(","), mime = (/data:([^;]+)/.exec(parts[0]) || [])[1] || "image/jpeg";
      var binary = atob(parts[1] || "");
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new Blob([bytes], { type: mime });
    }
    function sharePhoto(p) {
      var file = null;
      try { file = new File([dataUrlBlob(p.src)], p.name, { type: "image/jpeg" }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: p.name }).catch(function () {});
      } else {
        download(p.name.replace(/\.[^.]+$/, "") + ".jpg", dataUrlBlob(p.src));
        setStatus(root, "No share sheet for files here — downloaded the photo instead.");
      }
    }
    root.querySelector(".nxp-add").addEventListener("change", function (e) {
      var files = Array.prototype.slice.call(e.target.files || []).slice(0, 24);
      e.target.value = "";
      if (!files.length) return;
      setStatus(root, "Adding " + files.length + " photo(s)…");
      var added = 0, failed = [];
      files.reduce(function (chain, file) {
        return chain.then(function () {
          return downscaleImage(file).then(function (result) {
            var item = { id: uid(), name: file.name, src: result.src,
              album: album !== "all" && album !== "fav" ? album : "",
              favorite: false, created: now(), updated: now() };
            state.items.unshift(item);
            if (persist(state)) added++;
            else {
              state.items.shift();
              failed.push(file.name + " (storage full)");
            }
          }).catch(function (err) { failed.push(err.message); });
        });
      }, Promise.resolve()).then(function () {
        render();
        setStatus(root, "Added " + added + " photo(s), downscaled to fit." +
          (failed.length ? " Skipped: " + failed.join("; ") : ""), failed.length > 0 && !added);
      });
    });
    on(root, "click", "[data-album]", function (e, el) { album = el.dataset.album; render(); });
    on(root, "input", ".nxp-q", render);
    on(root, "change", ".nxp-sort", render);
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act;
      if (act === "view") openViewer(el.dataset.id);
      else if (act === "export") {
        if (!state.items.length) { setStatus(root, "No photos to export.", true); return; }
        exportJson("nexus-photos-backup.json", state);
        setStatus(root, "Backup downloaded with " + state.items.length + " photo(s).");
      }
      else if (act === "import") {
        importJson(root, function (data) {
          var photos = Array.isArray(data) ? data : (data.items || []);
          var added = 0, skipped = 0;
          photos.forEach(function (p) {
            if (!p || !p.src || String(p.src).indexOf("data:image/") !== 0) { skipped++; return; }
            state.items.unshift({ id: uid(), name: p.name || "Photo", src: p.src,
              album: p.album || "", favorite: !!p.favorite, created: p.created || now(), updated: now() });
            if (persist(state)) added++;
            else { state.items.shift(); skipped++; }
          });
          render();
          setStatus(root, "Imported " + added + " photo(s)." +
            (skipped ? " Skipped " + skipped + " (invalid or storage full)." : ""), !added);
        });
      }
    });
    render();
  }

  /* ================= PASSWORDS =================
     Same vault format as before: nexus-app-passwords = {salt, iv, data}
     (base64), PBKDF2-SHA256 210k iterations -> AES-GCM-256. Existing vaults
     open unchanged; entries gain ids/notes on first save after unlock. */
  function b64encode(buf) {
    var bytes = new Uint8Array(buf), out = "";
    for (var i = 0; i < bytes.length; i += 0x8000) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(out);
  }
  function b64decode(s) {
    return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); });
  }
  function buildPasswords(body, app) {
    var key = null, entries = [], lockTimer = null, autoLockMinutes = 5, editingId = null;
    body.innerHTML = head(app, "Encrypted on this device with your master password (PBKDF2 + AES-GCM). Nexus never sees it. If you forget the master password, the vault cannot be opened — export an encrypted backup.") +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main");
    var hasVault = !!loadRaw("passwords");
    function derive(password, salt) {
      return crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"])
        .then(function (material) {
          return crypto.subtle.deriveKey(
            { name: "PBKDF2", salt: salt, iterations: 210000, hash: "SHA-256" },
            material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        });
    }
    function persistVault() {
      var stored = loadRaw("passwords");
      if (!stored || !key) return Promise.resolve(false);
      var iv = crypto.getRandomValues(new Uint8Array(12));
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key,
        new TextEncoder().encode(JSON.stringify(entries)))
        .then(function (cipher) {
          var ok = save("passwords", { salt: stored.salt, iv: b64encode(iv), data: b64encode(cipher) });
          if (!ok) setStatus(root, "Storage is full — the vault change was not saved.", true);
          return ok;
        });
    }
    function armAutoLock() {
      clearTimeout(lockTimer);
      if (autoLockMinutes > 0 && key) {
        lockTimer = setTimeout(function () { lock("Auto-locked after " + autoLockMinutes + " minutes."); },
          autoLockMinutes * 60000);
      }
    }
    function lock(message) {
      key = null; entries = []; editingId = null;
      clearTimeout(lockTimer);
      hasVault = !!loadRaw("passwords");
      renderLocked();
      if (message) setStatus(root, message);
    }
    function strength(pw) {
      var score = 0;
      if (pw.length >= 8) score++;
      if (pw.length >= 12) score++;
      if (pw.length >= 16) score++;
      if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
      if (/\d/.test(pw)) score++;
      if (/[^A-Za-z0-9]/.test(pw)) score++;
      return Math.min(6, score);
    }
    function renderLocked() {
      main.innerHTML = '<div class="nxp-panel"><h3>' + (hasVault ? "Unlock vault" : "Create vault") + '</h3><div class="nxp-stack">' +
        '<label class="nxp-field">Master password<input type="password" class="nxp-master" autocomplete="' +
        (hasVault ? "current-password" : "new-password") + '" placeholder="8+ characters"></label>' +
        (hasVault ? "" : '<label class="nxp-field">Confirm master password<input type="password" class="nxp-master2" autocomplete="new-password"></label>' +
          '<div class="nxp-meter"><i style="width:0%"></i></div><span class="nxp-muted" data-strength></span>') +
        '<div class="nxp-actions" style="margin:0">' + btn("unlock", hasVault ? "Unlock" : "Create encrypted vault") +
        btn("import-backup", "Import encrypted backup", "ghost") + "</div>" +
        '<p class="nxp-note">The vault is encrypted before it is saved. Importing a backup replaces the current vault, ' +
        "and it opens only with the master password it was created with.</p></div></div>";
      var master = main.querySelector(".nxp-master");
      master.focus();
      master.addEventListener("keydown", function (e) { if (e.key === "Enter") unlock(); });
      if (!hasVault) {
        master.addEventListener("input", function () {
          var s = strength(master.value);
          main.querySelector(".nxp-meter i").style.width = (s / 6 * 100) + "%";
          main.querySelector("[data-strength]").textContent =
            ["Very weak", "Weak", "Weak", "Okay", "Good", "Strong", "Excellent"][s] +
            " — longer is stronger; a passphrase works well.";
        });
      }
    }
    function unlock() {
      var master = main.querySelector(".nxp-master");
      var password = master.value;
      if (!window.crypto || !crypto.subtle) {
        setStatus(root, "Web Crypto is unavailable in this browser context, so the vault cannot open.", true);
        return;
      }
      if (password.length < 8) { setStatus(root, "Use a master password of 8+ characters.", true); return; }
      var stored = loadRaw("passwords");
      setStatus(root, hasVault ? "Unlocking…" : "Creating vault…");
      if (!stored) {
        var confirmEl = main.querySelector(".nxp-master2");
        if (confirmEl && confirmEl.value !== password) {
          setStatus(root, "Master passwords do not match.", true); return;
        }
        var salt = crypto.getRandomValues(new Uint8Array(16));
        save("passwords", { salt: b64encode(salt), iv: "", data: "" });
        derive(password, salt).then(function (derived) {
          key = derived; entries = [];
          return persistVault();
        }).then(function () {
          hasVault = true;
          renderUnlocked();
          setStatus(root, "Vault created and unlocked on this device.");
          armAutoLock();
        }).catch(function () { setStatus(root, "Could not create the vault.", true); });
        return;
      }
      derive(password, b64decode(stored.salt)).then(function (derived) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64decode(stored.iv) }, derived, b64decode(stored.data))
          .then(function (plain) {
            key = derived;
            entries = JSON.parse(new TextDecoder().decode(plain));
            if (!Array.isArray(entries)) entries = [];
            entries = entries.map(function (e) {
              return { id: e.id || uid(), site: e.site || "", user: e.user || "",
                secret: e.secret || "", url: e.url || "", notes: e.notes || "",
                updated: e.updated || now() };
            });
            renderUnlocked();
            setStatus(root, "Vault unlocked on this device.");
            armAutoLock();
          });
      }).catch(function () {
        key = null;
        setStatus(root, "Wrong master password, or the vault is damaged.", true);
      });
    }
    function generatePassword(length, useSymbols) {
      var lower = "abcdefghjkmnpqrstuvwxyz", upper = "ABCDEFGHJKMNPQRSTUVWXYZ",
          digits = "23456789", symbols = "!@#$%^&*()-_=+[]{}";
      var pools = [lower, upper, digits].concat(useSymbols ? [symbols] : []);
      var all = pools.join("");
      function pick(str) {
        var buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return str[buf[0] % str.length];
      }
      var chars = pools.map(pick);
      while (chars.length < length) chars.push(pick(all));
      for (var i = chars.length - 1; i > 0; i--) {
        var buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        var j = buf[0] % (i + 1);
        var tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
      }
      return chars.join("");
    }
    function renderUnlocked() {
      main.innerHTML =
        '<div class="nxp-toolbar">' +
        '<label class="nxp-search"><span aria-hidden="true">⌕</span><input type="search" class="nxp-q" placeholder="Search vault…"></label>' +
        '<select class="nxp-sort" aria-label="Sort"><option value="title">Site A–Z</option>' +
        '<option value="newest">Recently updated</option></select>' +
        '<label class="nxp-note">Auto-lock <select class="nxp-autolock" aria-label="Auto-lock">' +
        [[1, "1 min"], [5, "5 min"], [15, "15 min"], [0, "Never"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (autoLockMinutes === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label>" +
        btn("lock", "🔒 Lock now", "ghost") + "</div>" +
        '<div class="nxp-editor-slot"></div><div class="nxp-list-slot"></div>' +
        '<div class="nxp-panel"><h3>Password generator</h3><div class="nxp-stack">' +
        '<div class="nxp-cols"><label class="nxp-field">Length<input type="number" class="gen-len" min="8" max="64" value="20"></label>' +
        '<label class="nxp-check"><input type="checkbox" class="gen-symbols" checked> Include symbols</label></div>' +
        '<div class="nxp-toolbar" style="margin:0"><input class="gen-out" readonly aria-label="Generated password" style="flex:1;min-width:180px;font-family:ui-monospace,Menlo,monospace">' +
        btn("generate", "Generate") + btn("copy-generated", "Copy", "ghost") + "</div></div></div>" +
        '<div class="nxp-panel"><h3>Vault tools</h3><div class="nxp-actions" style="margin:0">' +
        btn("export-backup", "Export encrypted backup") +
        btn("change-master", "Change master password", "ghost") +
        btn("delete-vault", "Delete vault", "danger") + "</div>" +
        '<p class="nxp-note">The backup is the same encrypted blob — useless without your master password, ' +
        "so it is safe to store in your files.</p></div>";
      renderEditor(null);
      renderList();
      main.querySelector(".nxp-autolock").addEventListener("change", function (e) {
        autoLockMinutes = Number(e.target.value);
        armAutoLock();
        setStatus(root, autoLockMinutes ? "Auto-lock set to " + autoLockMinutes + " minutes." : "Auto-lock off. Remember to lock manually.");
      });
      on(main, "input", ".nxp-q", renderList);
      on(main, "change", ".nxp-sort", renderList);
    }
    function renderEditor(entry) {
      editingId = entry ? entry.id : null;
      var slot = main.querySelector(".nxp-editor-slot");
      if (!slot) return;
      entry = entry || { site: "", user: "", secret: "", url: "", notes: "" };
      slot.innerHTML = '<div class="nxp-panel"><h3>' + (editingId ? "Edit entry" : "Add entry") + '</h3><div class="nxp-stack">' +
        '<div class="nxp-cols"><label class="nxp-field">Site / app<input class="f-site" value="' + esc(entry.site) + '"></label>' +
        '<label class="nxp-field">Username<input class="f-user" autocomplete="off" value="' + esc(entry.user) + '"></label>' +
        '<label class="nxp-field">Website (optional)<input class="f-url" placeholder="https://…" value="' + esc(entry.url) + '"></label></div>' +
        '<div class="nxp-toolbar" style="margin:0"><label class="nxp-field" style="flex:1;min-width:180px">Password' +
        '<input type="password" class="f-secret" autocomplete="new-password" value="' + esc(entry.secret) + '"></label>' +
        btn("toggle-secret", "Show", "ghost") + btn("fill-generated", "Generate", "ghost") + "</div>" +
        '<div class="nxp-meter"><i class="f-meter" style="width:' + (strength(entry.secret) / 6 * 100) + '%"></i></div>' +
        '<label class="nxp-field">Notes<textarea class="f-notes" rows="2">' + esc(entry.notes) + "</textarea></label>" +
        '<div class="nxp-actions" style="margin:0">' + btn("save-entry", editingId ? "Save changes" : "Save encrypted") +
        (editingId ? btn("cancel-edit", "Cancel", "ghost") : "") + "</div></div></div>";
      slot.querySelector(".f-secret").addEventListener("input", function (e) {
        slot.querySelector(".f-meter").style.width = (strength(e.target.value) / 6 * 100) + "%";
      });
    }
    function renderList() {
      var slot = main.querySelector(".nxp-list-slot");
      if (!slot) return;
      var q = (main.querySelector(".nxp-q") || {}).value || "";
      var sort = (main.querySelector(".nxp-sort") || {}).value || "title";
      var items = sortBy(entries.filter(function (e) {
        return matches(e, q.trim(), ["site", "user", "url", "notes"]);
      }), sort, "site");
      if (!items.length) {
        slot.innerHTML = emptyState(entries.length ? "No entries match" : "No saved passwords yet",
          "Add your first entry above — it is encrypted before saving.");
        return;
      }
      slot.innerHTML = '<div class="nxp-list" style="margin-bottom:12px">' + items.map(function (e) {
        return '<div class="nxp-row"><div class="nxp-row-main" style="cursor:default"><strong>' + esc(e.site) + "</strong>" +
          "<span>" + esc(e.user || "—") + " · " + '<span data-secret="' + e.id + '">••••••••</span>' +
          (e.url ? " · " + esc(e.url) : "") + "</span></div>" +
          btn("reveal", "Show", "ghost small", ' data-id="' + e.id + '"') +
          btn("copy-pass", "Copy password", "ghost small", ' data-id="' + e.id + '"') +
          btn("copy-user", "Copy user", "ghost small", ' data-id="' + e.id + '"') +
          btn("edit", "Edit", "ghost small", ' data-id="' + e.id + '"') +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + e.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + e.id + '"') + "</div>";
      }).join("") + "</div>";
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && key && autoLockMinutes > 0) {
        /* restart the countdown from when the tab was hidden */
        armAutoLock();
      }
    });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act;
      var entry = entries.filter(function (x) { return x.id === el.dataset.id; })[0];
      armAutoLock();
      if (act === "unlock") unlock();
      else if (act === "lock") lock("Vault locked.");
      else if (act === "import-backup") {
        importJson(root, function (data) {
          if (!data || !data.salt || !data.iv || !data.data) {
            setStatus(root, "That file is not an encrypted Nexus vault backup.", true);
            return;
          }
          if (loadRaw("passwords") && !confirmDo("Replace the current vault with this backup? The current vault will be gone.")) return;
          if (save("passwords", { salt: String(data.salt), iv: String(data.iv), data: String(data.data) })) {
            hasVault = true;
            lock("Encrypted backup imported. Unlock with its master password.");
          } else setStatus(root, "Storage is full — backup not imported.", true);
        });
      }
      else if (act === "export-backup") {
        var stored = loadRaw("passwords");
        if (!stored) { setStatus(root, "No vault to export.", true); return; }
        exportJson("nexus-vault-backup.json", stored);
        setStatus(root, "Encrypted backup downloaded.");
      }
      else if (act === "generate") {
        var len = Math.max(8, Math.min(64, Number(main.querySelector(".gen-len").value) || 20));
        main.querySelector(".gen-out").value =
          generatePassword(len, main.querySelector(".gen-symbols").checked);
      }
      else if (act === "copy-generated") {
        var out = main.querySelector(".gen-out").value;
        if (!out) { setStatus(root, "Generate a password first.", true); return; }
        copyText(root, out, "Generated password copied —");
      }
      else if (act === "fill-generated") {
        var secret = main.querySelector(".f-secret");
        secret.value = generatePassword(20, true);
        secret.type = "text";
        secret.dispatchEvent(new Event("input", { bubbles: true }));
      }
      else if (act === "toggle-secret") {
        var secretEl = main.querySelector(".f-secret");
        secretEl.type = secretEl.type === "password" ? "text" : "password";
        el.textContent = secretEl.type === "password" ? "Show" : "Hide";
      }
      else if (act === "save-entry") {
        var data = { site: main.querySelector(".f-site").value.trim(),
          user: main.querySelector(".f-user").value.trim(),
          secret: main.querySelector(".f-secret").value,
          url: main.querySelector(".f-url").value.trim(),
          notes: main.querySelector(".f-notes").value.trim() };
        if (!data.site || !data.secret) { setStatus(root, "Site and password are required.", true); return; }
        var existing = entries.filter(function (x) { return x.id === editingId; })[0];
        if (existing) { Object.assign(existing, data); existing.updated = now(); }
        else entries.unshift(Object.assign({ id: uid(), updated: now() }, data));
        persistVault().then(function () {
          renderEditor(null); renderList();
          setStatus(root, "Saved encrypted.");
        });
      }
      else if (act === "cancel-edit") renderEditor(null);
      else if (act === "edit" && entry) {
        renderEditor(entry);
        var _es=main.querySelector(".nxp-editor-slot"); _es && _es.scrollIntoView && _es.scrollIntoView({ block: "nearest" });
      }
      else if (act === "reveal" && entry) {
        var span = main.querySelector('[data-secret="' + entry.id + '"]');
        var showing = span.textContent !== "••••••••";
        span.textContent = showing ? "••••••••" : entry.secret;
        el.textContent = showing ? "Show" : "Hide";
        if (!showing) setTimeout(function () {
          if (span.isConnected) { span.textContent = "••••••••"; el.textContent = "Show"; }
        }, 20000);
      }
      else if (act === "copy-pass" && entry) copyText(root, entry.secret, "Password copied — clear your clipboard after pasting. ");
      else if (act === "copy-user" && entry) copyText(root, entry.user, "Username copied —");
      else if (act === "dup" && entry) {
        entries.unshift(dupOf(entry, "site"));
        persistVault().then(renderList);
      }
      else if (act === "del" && entry) {
        if (!confirmDo('Delete the saved password for "' + entry.site + '"?')) return;
        entries = entries.filter(function (x) { return x.id !== entry.id; });
        persistVault().then(renderList);
      }
      else if (act === "change-master") {
        var next = window.prompt("New master password (8+ characters). You will use this from now on:");
        if (next === null) return;
        if (next.length < 8) { setStatus(root, "Use 8+ characters.", true); return; }
        var again = window.prompt("Type the new master password again:");
        if (again !== next) { setStatus(root, "New master passwords do not match.", true); return; }
        var salt = crypto.getRandomValues(new Uint8Array(16));
        derive(next, salt).then(function (derived) {
          key = derived;
          save("passwords", { salt: b64encode(salt), iv: "", data: "" });
          return persistVault();
        }).then(function () {
          setStatus(root, "Master password changed. Old backups still open with the old password.");
        }).catch(function () { setStatus(root, "Could not change the master password.", true); });
      }
      else if (act === "delete-vault") {
        if (!confirmDo("Delete the entire vault from this browser? Export an encrypted backup first if unsure.")) return;
        if (!confirmDo("Really delete all " + entries.length + " saved passwords?")) return;
        try { localStorage.removeItem("nexus-app-passwords"); } catch (err) {}
        lock("Vault deleted from this browser.");
      }
    });
    renderLocked();
  }

  /* ================= BLOGGER ================= */
  function bloggerState() {
    var raw = loadRaw("blogger");
    if (raw && raw.v === 2 && Array.isArray(raw.items)) return raw;
    var items = [];
    if (raw && (raw.title || raw.text)) { /* old single editor {title,text} */
      items.push({ id: uid(), title: raw.title || "Untitled post", body: raw.text || "",
        tags: [], status: "draft", created: now(), updated: now() });
    }
    var state = { v: 2, items: items };
    save("blogger", state);
    return state;
  }
  function buildBlogger(body, app) {
    var state = bloggerState(), postId = null, tagFilter = "all", statusFilter = "all";
    body.innerHTML = head(app, "Draft posts with tags and a live preview. Publishing here marks a post ready and downloads its HTML — Nexus does not host your blog.") +
      '<div class="nxp-chips nxp-status-chips"></div><div class="nxp-chips nxp-tag-chips"></div>' +
      searchSortBar("Search posts…", [["newest", "Recently edited"], ["oldest", "Oldest first"], ["title", "Title A–Z"]],
        btn("new", "＋ New post") + btn("import", "Import", "ghost") + btn("export", "Export all", "ghost")) +
      '<div class="nxp-main"></div></div>';
    var root = body.querySelector(".nxp-root"), main = root.querySelector(".nxp-main"),
        persist = saver("blogger", root);
    function post() { return state.items.filter(function (p) { return p.id === postId; })[0]; }
    function allTags() {
      var seen = {};
      state.items.forEach(function (p) { (p.tags || []).forEach(function (t) { seen[t] = 1; }); });
      return Object.keys(seen).sort();
    }
    function renderChips() {
      root.querySelector(".nxp-status-chips").innerHTML =
        [["all", "All posts"], ["draft", "Drafts"], ["published", "Published (local)"]].map(function (f) {
          return '<button type="button" class="nxp-chip' + (statusFilter === f[0] ? " on" : "") +
            '" data-status="' + f[0] + '">' + f[1] + "</button>";
        }).join("");
      root.querySelector(".nxp-tag-chips").innerHTML =
        '<button type="button" class="nxp-chip' + (tagFilter === "all" ? " on" : "") + '" data-tag="all">All tags</button>' +
        allTags().map(function (t) {
          return '<button type="button" class="nxp-chip' + (tagFilter === t ? " on" : "") + '" data-tag="' + esc(t) + '">#' + esc(t) + "</button>";
        }).join("");
    }
    function renderList() {
      postId = null;
      renderChips();
      var q = root.querySelector(".nxp-q").value.trim();
      var items = sortBy(state.items.filter(function (p) {
        return (statusFilter === "all" || p.status === statusFilter) &&
          (tagFilter === "all" || (p.tags || []).indexOf(tagFilter) !== -1) &&
          matches({ title: p.title, body: p.body, tags: (p.tags || []).join(" ") }, q, ["title", "body", "tags"]);
      }), root.querySelector(".nxp-sort").value, "title");
      if (!items.length) {
        main.innerHTML = emptyState(state.items.length ? "No posts match" : "No posts yet",
          "Tap New post. Markdown-lite works: ## headings, **bold**, *italic*, - lists, [links](https://…).");
        return;
      }
      main.innerHTML = '<div class="nxp-grid">' + items.map(function (p) {
        return '<div class="nxp-card"><button type="button" class="nxp-row-main" data-act="open" data-id="' + p.id +
          '"><strong>' + esc(p.title || "Untitled post") + "</strong><span>" +
          esc(p.body.replace(/[#*_>`-]/g, "").slice(0, 140)) + "</span><span>" +
          (p.status === "published" ? "Published (local)" : "Draft") + " · " + words(p.body) +
          " words · edited " + fmtDate(p.updated) + "</span></button>" +
          ((p.tags || []).length ? "<span>" + p.tags.map(function (t) {
            return '<span class="nxp-tag">#' + esc(t) + "</span>";
          }).join("") + "</span>" : "") +
          '<div class="nxp-actions" style="margin:4px 0 0">' +
          btn("dup", "Duplicate", "ghost small", ' data-id="' + p.id + '"') +
          btn("download", "Download HTML", "ghost small", ' data-id="' + p.id + '"') +
          btn("del", "Delete", "danger small", ' data-id="' + p.id + '"') + "</div></div>";
      }).join("") + "</div>";
    }
    function postHtml(p) {
      return "<!doctype html><html><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" +
        esc(p.title) + "</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;" +
        "line-height:1.75;color:#1c1f3d}h1{font-family:system-ui;letter-spacing:-.02em}.meta{color:#7a80a8;font-family:system-ui;font-size:14px}" +
        "code{background:#f1edfd;padding:2px 6px;border-radius:6px}blockquote{border-left:4px solid #6d4bd8;margin-left:0;padding-left:16px;color:#555a85}</style></head><body>" +
        "<h1>" + esc(p.title) + '</h1><p class="meta">' + esc(fmtFull(p.updated)) +
        ((p.tags || []).length ? " · " + p.tags.map(function (t) { return "#" + esc(t); }).join(" ") : "") +
        "</p>" + mdLite(p.body) + "</body></html>";
    }
    function renderEditor() {
      var p = post(); if (!p) { renderList(); return; }
      renderChips();
      main.innerHTML =
        '<div class="nxp-actions" style="margin-top:0">' + btn("back", "← All posts", "ghost") +
        '<span class="nxp-tag">' + (p.status === "published" ? "Published (local)" : "Draft") + "</span>" +
        '<span class="nxp-muted" data-count></span></div>' +
        '<div class="nxp-stack"><label class="nxp-field">Title<input class="f-title" value="' + esc(p.title) + '" style="font-size:19px;font-weight:800"></label>' +
        '<label class="nxp-field">Tags (comma separated)<input class="f-tags" value="' + esc((p.tags || []).join(", ")) + '"></label>' +
        '<label class="nxp-field">Post (markdown-lite: ## heading, **bold**, *italic*, - list, &gt; quote, [text](https://…))' +
        '<textarea class="f-body" rows="14">' + esc(p.body) + "</textarea></label>" +
        "<h3>Preview</h3>" +
        '<div class="nxp-panel" style="line-height:1.7"><h2 style="margin-top:0" data-preview-title></h2><div data-preview></div></div>' +
        '<div class="nxp-actions">' +
        (p.status === "published"
          ? btn("unpublish", "Move back to draft", "ghost")
          : btn("publish", "Publish (mark + download HTML)")) +
        btn("download", "Download HTML", "ghost", ' data-id="' + p.id + '"') +
        btn("download-md", "Download Markdown", "ghost") +
        btn("copy", "Copy post text", "ghost") + btn("share", "Share / copy", "ghost") +
        btn("dup", "Duplicate", "ghost", ' data-id="' + p.id + '"') + "</div></div>";
      function refresh() {
        main.querySelector("[data-preview-title]").textContent = p.title || "Untitled post";
        main.querySelector("[data-preview]").innerHTML = mdLite(p.body);
        main.querySelector("[data-count]").textContent =
          words(p.body) + " words · ~" + Math.max(1, Math.round(words(p.body) / 200)) + " min read · autosaved";
      }
      [[".f-title", function (v) { p.title = v; }],
       [".f-tags", function (v) { p.tags = v.split(",").map(function (s) { return s.trim(); }).filter(Boolean); }],
       [".f-body", function (v) { p.body = v; }]].forEach(function (pair) {
        main.querySelector(pair[0]).addEventListener("input", function (e) {
          pair[1](e.target.value);
          p.updated = now(); persist(state); refresh();
        });
      });
      refresh();
    }
    on(root, "input", ".nxp-q", function () { if (!postId) renderList(); });
    on(root, "change", ".nxp-sort", function () { if (!postId) renderList(); });
    on(root, "click", "[data-status]", function (e, el) { statusFilter = el.dataset.status; renderList(); });
    on(root, "click", "[data-tag]", function (e, el) { tagFilter = el.dataset.tag; renderList(); });
    on(root, "click", "[data-act]", function (e, el) {
      var act = el.dataset.act, p = post();
      var target = state.items.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (act === "new") {
        var created = { id: uid(), title: "Untitled post", body: "", tags: [],
          status: "draft", created: now(), updated: now() };
        state.items.unshift(created); persist(state); postId = created.id; renderEditor();
      }
      else if (act === "open" && target) { postId = target.id; renderEditor(); }
      else if (act === "back") renderList();
      else if (act === "publish" && p) {
        p.status = "published"; p.updated = now(); persist(state);
        download(slug(p.title, "post") + ".html", postHtml(p), "text/html");
        renderEditor();
        setStatus(root, "Marked published locally and downloaded the post HTML — upload it to your blog host to go live.");
      }
      else if (act === "unpublish" && p) {
        p.status = "draft"; p.updated = now(); persist(state); renderEditor();
      }
      else if (act === "download" && (target || p)) {
        var dl = target || p;
        download(slug(dl.title, "post") + ".html", postHtml(dl), "text/html");
      }
      else if (act === "download-md" && p) {
        download(slug(p.title, "post") + ".md",
          "# " + p.title + "\n\n" + ((p.tags || []).length ? "Tags: " + p.tags.join(", ") + "\n\n" : "") + p.body,
          "text/markdown");
      }
      else if (act === "copy" && p) copyText(root, p.title + "\n\n" + p.body);
      else if (act === "share" && p) shareText(root, p.title, p.title + "\n\n" + p.body.slice(0, 2000));
      else if (act === "dup" && target) {
        var copy = dupOf(target, "title"); copy.status = "draft";
        state.items.unshift(copy); persist(state);
        if (postId) setStatus(root, "Duplicated as a draft — find it in All posts.");
        else renderList();
      }
      else if (act === "del" && target) {
        if (!confirmDo('Delete post "' + target.title + '"?')) return;
        state.items = state.items.filter(function (x) { return x.id !== target.id; });
        persist(state); renderList();
      }
      else if (act === "export") exportJson("nexus-blogger.json", state);
      else if (act === "import") {
        pickFile(".json,.md,.txt", false, function (files) {
          readText(files[0]).then(function (text) {
            var added = 0;
            if (/\.json$/i.test(files[0].name)) {
              var data = JSON.parse(text);
              (Array.isArray(data) ? data : data.items || []).forEach(function (post2) {
                if (!post2 || (!post2.title && !post2.body)) return;
                state.items.unshift({ id: uid(), title: post2.title || "Imported post",
                  body: post2.body || post2.text || "", tags: Array.isArray(post2.tags) ? post2.tags : [],
                  status: post2.status === "published" ? "published" : "draft",
                  created: now(), updated: now() });
                added++;
              });
            } else {
              var titleMatch = /^#\s+(.+)$/m.exec(text);
              state.items.unshift({ id: uid(),
                title: titleMatch ? titleMatch[1].trim() : files[0].name.replace(/\.[^.]+$/, ""),
                body: titleMatch ? text.replace(titleMatch[0], "").trim() : text,
                tags: [], status: "draft", created: now(), updated: now() });
              added = 1;
            }
            if (!added) { setStatus(root, "No posts found in that file.", true); return; }
            persist(state); renderList(); setStatus(root, "Imported " + added + " post(s).");
          }).catch(function (err) { setStatus(root, "Import failed: " + err.message, true); });
        });
      }
    });
    renderList();
  }

  /* ---------------- register overrides ---------------- */
  var BUILDERS = {
    mail: buildMail, contacts: buildContacts, docs: buildDocs, sheets: buildSheets,
    slides: buildSlides, vids: buildVids, forms: buildForms, keep: buildKeep,
    sites: buildSites, tasks: buildTasks, notebook: buildNotebook,
    storage: buildStorage, code: buildCode, appbuilder: buildAppBuilder,
    photos: buildPhotos, passwords: buildPasswords, blogger: buildBlogger
  };
  injectCss();
  window.NexusMiniApps.build = function (body, app) {
    var builder = app && BUILDERS[app.id];
    if (!builder) return prevBuild(body, app);
    try {
      builder(body, app);
    } catch (err) {
      body.innerHTML = head(app, "This app hit a problem opening your saved data.") +
        '<div class="nxp-empty"><strong>Something went wrong</strong><span>' +
        esc(err && err.message ? err.message : "Unknown error") +
        '</span></div><div class="nxp-actions">' +
        '<button type="button" class="nxp-btn" data-nxp-fallback>Open the classic version</button></div></div>';
      var fallback = body.querySelector("[data-nxp-fallback]");
      if (fallback) fallback.addEventListener("click", function () { prevBuild(body, app); });
    }
  };
  window.NexusMiniApps.__nxpProductivity = true;
  window.NexusMiniApps.proProductivity = Object.keys(BUILDERS);
})();

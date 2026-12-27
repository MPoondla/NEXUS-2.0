"use strict";
/* Mega apps: regex, markdown, kanban, base converter, habit grid, encrypted
   vault, CSV viewer, mini console, API tester, cron, diff, JWT, dummy data,
   screen ruler, plugin loader. Loaded after app.js + mega-core.js. */
(function () {
  if (!window.Mega || window.__megaAppsLoaded) return;
  window.__megaAppsLoaded = true;
  const M = window.Mega;
  const q = (s, r) => (r || document).querySelector(s);
  const qa = (s, r) => [...(r || document).querySelectorAll(s)];
  const E = (typeof esc !== "undefined" && typeof esc === "function") ? esc : M.esc;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function copy(t, btn) {
    if (typeof copyText !== "undefined" && typeof copyText === "function") copyText(t, btn);
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => M.toast("Copied")).catch(() => {});
  }
  async function apiCall(path, body) {
    if (typeof api !== "undefined" && typeof api === "function") return api(path, body);
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ("HTTP " + r.status));
    return d;
  }
  function tool(id, label, fn) {
    M.registerTool(id, label, fn);
    if (M.registerCommand) M.registerCommand(label, () => M.openTool(id));
  }

  /* ================= 8. Mini console capture (install at load) ================= */
  const consoleEntries = [];
  const consoleListeners = new Set();
  function fmtArg(a) {
    if (a instanceof Error) return a.stack || (a.name + ": " + a.message);
    if (typeof a === "string") return a;
    try {
      const seen = new WeakSet();
      return JSON.stringify(a, (k, v) => {
        if (typeof v === "object" && v !== null) { if (seen.has(v)) return "[circular]"; seen.add(v); }
        if (typeof v === "bigint") return v.toString() + "n";
        if (typeof v === "function") return "[function " + (v.name || "anon") + "]";
        return v;
      }, 1) ?? String(a);
    } catch { return String(a); }
  }
  function pushEntry(level, msg) {
    consoleEntries.push({ t: new Date(), level, msg: String(msg).slice(0, 4000) });
    if (consoleEntries.length > 300) consoleEntries.splice(0, consoleEntries.length - 300);
    consoleListeners.forEach((fn) => { try { fn(); } catch {} });
  }
  if (!window.__megaConsoleInstalled) {
    window.__megaConsoleInstalled = true;
    ["log", "info", "warn", "error", "debug"].forEach((level) => {
      const orig = console[level] ? console[level].bind(console) : () => {};
      console[level] = function (...args) {
        try { pushEntry(level === "info" || level === "debug" ? "log" : level, args.map(fmtArg).join(" ")); } catch {}
        return orig(...args);
      };
    });
    window.addEventListener("error", (e) => {
      pushEntry("error", "window.onerror: " + (e.message || "error") + (e.filename ? " (" + e.filename.split("/").pop() + ":" + e.lineno + ")" : ""));
    });
    window.addEventListener("unhandledrejection", (e) => {
      pushEntry("error", "Unhandled rejection: " + fmtArg(e.reason));
    });
    if (window.fetch) {
      const origFetch = window.fetch.bind(window);
      window.fetch = function (input, init) {
        const t0 = performance.now();
        let method = "GET", url = "";
        try {
          method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
          url = typeof input === "string" ? input : (input && input.url) || String(input);
        } catch {}
        return origFetch(input, init).then((r) => {
          try { pushEntry("fetch", method + " " + url + " → " + r.status + " (" + Math.round(performance.now() - t0) + " ms)"); } catch {}
          return r;
        }, (err) => {
          try { pushEntry("fetch", method + " " + url + " → FAILED " + fmtArg(err) + " (" + Math.round(performance.now() - t0) + " ms)"); } catch {}
          throw err;
        });
      };
    }
  }

  /* ================= 1. Regex tester ================= */
  const REGEX_PRESETS = {
    "Email": ["[\\w.+-]+@[\\w-]+\\.[\\w.]+", "gi", "Contact jane.doe+news@example.co.uk or bob@test.io today."],
    "URL": ["https?:\\/\\/[^\\s/$.?#].[^\\s]*", "gi", "See https://example.com/path?q=1 and http://nexus.local/tools now."],
    "IPv4": ["\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b", "g", "Servers 192.168.1.1 and 10.0.0.255, not 999.1.1 or 1.2.3.4.5"],
    "Hex color": ["#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b", "g", "Accent #3f8cff, bg #fff, border #C4D4E8, not #xyz"],
    "Date YYYY-MM-DD": ["(\\d{4})-(\\d{2})-(\\d{2})", "g", "From 2026-12-27 to 2027-01-03."],
    "UUID": ["[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", "gi", "id=550e8400-e29b-41d4-a716-446655440000 done"],
    "Phone (loose)": ["\\+?\\d[\\d\\s().-]{7,}\\d", "g", "Call +1 (555) 123-4567 or 020 7946 0958."],
    "Words x3": ["\\b(\\w+)\\s+\\1\\s+\\1\\b", "gi", "ha ha ha and no no yes"],
  };
  tool("regex-tester", "🔎 Regex tester", () => {
    const body = M.modal("🔎 Regex tester", `
      <div class="mega-row"><select id="rxPreset"><option value="">Common patterns…</option>${Object.keys(REGEX_PRESETS).map((k) => `<option>${E(k)}</option>`).join("")}</select></div>
      <div class="mega-row"><span class="muted">/</span><input id="rxPattern" placeholder="pattern" spellcheck="false" value="\\b(\\w+)@(\\w+)\\.com\\b"><span class="muted">/</span>
      <input id="rxFlags" value="gi" maxlength="8" style="flex:0 0 70px;min-width:70px" spellcheck="false" title="Flags: g i m s u y"></div>
      <textarea id="rxText" spellcheck="false">Mail alice@example.com, BOB@test.com, or carol@site.org</textarea>
      <p id="rxStatus" class="small muted"></p>
      <h4>Highlighted</h4><div id="rxHl" class="mega-pre"></div>
      <h4>Matches &amp; capture groups</h4><div id="rxGroups" class="mega-pre"></div>`);
    const run = () => {
      const pat = q("#rxPattern", body).value, flags = q("#rxFlags", body).value.trim(), text = q("#rxText", body).value;
      const status = q("#rxStatus", body), hl = q("#rxHl", body), groups = q("#rxGroups", body);
      let re;
      try { re = new RegExp(pat, flags); } catch (err) {
        status.textContent = "⚠ " + err.message; hl.textContent = text; groups.textContent = ""; return;
      }
      const matches = [];
      let m, guard = 0;
      while ((m = re.exec(text)) !== null && guard++ < 500) {
        matches.push(m);
        if (!re.global) break;
        if (m[0] === "") re.lastIndex++;
        if (re.lastIndex > text.length) break;
      }
      status.textContent = matches.length + " match" + (matches.length === 1 ? "" : "es") + (re.global ? "" : " (add g flag for all matches)");
      let html = "", last = 0;
      matches.forEach((mm) => {
        html += E(text.slice(last, mm.index)) + `<mark style="background:#ffd54f;color:#111;border-radius:3px;padding:0 1px">${E(mm[0]) || "∅"}</mark>`;
        last = mm.index + mm[0].length;
      });
      hl.innerHTML = html + E(text.slice(last)) || "<span class='muted'>(empty)</span>";
      groups.textContent = matches.length ? matches.map((mm, i) => {
        const parts = ["#" + (i + 1) + " @" + mm.index + " " + JSON.stringify(mm[0])];
        for (let g = 1; g < mm.length; g++) parts.push("  $" + g + " = " + (mm[g] === undefined ? "(no match)" : JSON.stringify(mm[g])));
        if (mm.groups) Object.entries(mm.groups).forEach(([k, v]) => parts.push("  <" + k + "> = " + JSON.stringify(v)));
        return parts.join("\n");
      }).join("\n") : "No matches.";
    };
    ["#rxPattern", "#rxFlags", "#rxText"].forEach((s) => q(s, body).addEventListener("input", run));
    q("#rxPreset", body).onchange = (e) => {
      const p = REGEX_PRESETS[e.target.value]; if (!p) return;
      q("#rxPattern", body).value = p[0]; q("#rxFlags", body).value = p[1]; q("#rxText", body).value = p[2]; run();
    };
    run();
  });

  /* ================= 2. Markdown previewer ================= */
  function mdInline(s) {
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return "\u0001" + (codes.length - 1) + "\u0002"; });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+|#[^\s)]*)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>").replace(/(^|[^_])_([^_\n]+)_/g, "$1<em>$2</em>");
    s = s.replace(/\u0001(\d+)\u0002/g, (m, i) => "<code>" + codes[Number(i)] + "</code>");
    return s;
  }
  function renderMarkdown(src) {
    const lines = String(src || "").split(/\r?\n/);
    const out = [];
    let i = 0;
    const isBlockStart = (l) => /^(#{1,6}\s|```|>\s?|[-*+]\s|\d+[.)]\s|---+\s*$|\*\*\*+\s*$)/.test(l);
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        const buf = []; i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push("<pre class='mega-pre'><code>" + E(buf.join("\n")) + "</code></pre>");
      } else if (/^#{1,6}\s/.test(line)) {
        const level = line.match(/^#{1,6}/)[0].length;
        out.push("<h" + level + ">" + mdInline(E(line.slice(level + 1))) + "</h" + level + ">"); i++;
      } else if (/^(---+\s*|\*\*\*+\s*)$/.test(line)) { out.push("<hr>"); i++; }
      else if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
        out.push("<blockquote style='border-left:3px solid var(--accent);margin:8px 0;padding:2px 12px' class='muted'>" + mdInline(E(buf.join(" "))) + "</blockquote>");
      } else if (/^[-*+]\s/.test(line)) {
        const buf = [];
        while (i < lines.length && /^[-*+]\s/.test(lines[i])) buf.push(lines[i++].replace(/^[-*+]\s/, ""));
        out.push("<ul>" + buf.map((b) => "<li>" + mdInline(E(b)) + "</li>").join("") + "</ul>");
      } else if (/^\d+[.)]\s/.test(line)) {
        const buf = [];
        while (i < lines.length && /^\d+[.)]\s/.test(lines[i])) buf.push(lines[i++].replace(/^\d+[.)]\s/, ""));
        out.push("<ol>" + buf.map((b) => "<li>" + mdInline(E(b)) + "</li>").join("") + "</ol>");
      } else if (!line.trim()) { i++; }
      else {
        const buf = [line]; i++;
        while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++]);
        out.push("<p>" + mdInline(E(buf.join(" "))) + "</p>");
      }
    }
    return out.join("\n");
  }
  tool("markdown-preview", "📝 Markdown previewer", () => {
    const draft = M.store("nexus2-md-draft", "# Hello Nexus\n\nWrite **bold**, *italic*, `code`, and [links](https://example.com).\n\n- one\n- two\n\n> A quote\n\n```\ncode block\n```\n");
    const body = M.modal("📝 Markdown live previewer", `
      <div class="mega-row"><button class="btn ghost" id="mdDlMd">⬇ Download .md</button>
      <button class="btn ghost" id="mdDlHtml">⬇ Download .html</button>
      <button class="btn ghost" id="mdCopyHtml">Copy HTML</button><span class="muted small" id="mdCount"></span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start">
        <textarea id="mdSrc" spellcheck="false" style="min-height:340px"></textarea>
        <div id="mdPreview" style="border:1px solid var(--line);border-radius:12px;padding:4px 14px;min-height:340px;overflow:auto"></div>
      </div>`);
    const src = q("#mdSrc", body);
    src.value = draft;
    const run = () => {
      q("#mdPreview", body).innerHTML = renderMarkdown(src.value) || "<p class='muted'>Nothing yet.</p>";
      q("#mdCount", body).textContent = src.value.length + " chars · " + (src.value.trim() ? src.value.trim().split(/\s+/).length : 0) + " words";
      M.setStore("nexus2-md-draft", src.value);
    };
    src.addEventListener("input", run); run();
    q("#mdDlMd", body).onclick = () => M.download("note.md", src.value, "text/markdown");
    q("#mdDlHtml", body).onclick = () => M.download("note.html",
      "<!DOCTYPE html>\n<html><head><meta charset='utf-8'><title>Note</title></head><body style='font-family:system-ui;max-width:760px;margin:40px auto;padding:0 16px'>\n" +
      renderMarkdown(src.value) + "\n</body></html>", "text/html");
    q("#mdCopyHtml", body).onclick = (e) => copy(renderMarkdown(src.value), e.target);
  });

  /* ================= 3. Kanban board ================= */
  tool("kanban-board", "🗂 Kanban board", () => {
    const COLS = [["todo", "📥 To Do"], ["doing", "🔨 Doing"], ["done", "✅ Done"]];
    let board = M.store("nexus2-kanban", null);
    if (!board || !Array.isArray(board.todo)) {
      board = { todo: [{ id: uid(), text: "Try dragging this card →" }], doing: [], done: [{ id: uid(), text: "Opened the Kanban board" }] };
    }
    const body = M.modal("🗂 Kanban board", `
      <p class="muted small">Drag cards between columns, or use ◀ ▶. Saved in this browser.</p>
      <div class="mega-kanban" id="kbBoard"></div>`);
    const save = () => M.setStore("nexus2-kanban", board);
    let dragId = null;
    function findCard(id) {
      for (const [col] of COLS) { const idx = board[col].findIndex((c) => c.id === id); if (idx >= 0) return { col, idx, card: board[col][idx] }; }
      return null;
    }
    function move(id, toCol, beforeId) {
      const f = findCard(id); if (!f) return;
      board[f.col].splice(f.idx, 1);
      const at = beforeId ? board[toCol].findIndex((c) => c.id === beforeId) : -1;
      if (at >= 0) board[toCol].splice(at, 0, f.card); else board[toCol].push(f.card);
      save(); draw();
    }
    function draw() {
      q("#kbBoard", body).innerHTML = COLS.map(([col, label], ci) => `
        <div class="mega-col" data-col="${col}">
          <strong>${label}</strong> <span class="muted small">${board[col].length}</span>
          ${board[col].map((c) => `
            <div class="mega-task" draggable="true" data-card="${c.id}">
              <div>${E(c.text)}</div>
              <div class="mega-row" style="margin:4px 0 0">
                ${ci > 0 ? `<button class="btn ghost" data-kb="left" data-id="${c.id}" title="Move left">◀</button>` : ""}
                ${ci < 2 ? `<button class="btn ghost" data-kb="right" data-id="${c.id}" title="Move right">▶</button>` : ""}
                <button class="btn ghost" data-kb="edit" data-id="${c.id}" title="Edit">✎</button>
                <button class="btn ghost" data-kb="del" data-id="${c.id}" title="Delete">✕</button>
              </div>
            </div>`).join("")}
          <div class="mega-row"><input data-kbinput="${col}" placeholder="Add card…" style="min-width:80px"><button class="btn ghost" data-kbadd="${col}">＋</button></div>
        </div>`).join("");
      qa("[data-card]", body).forEach((el) => {
        el.addEventListener("dragstart", (e) => { dragId = el.dataset.card; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", dragId); } catch {} });
        el.addEventListener("dragover", (e) => e.preventDefault());
        el.addEventListener("drop", (e) => { e.preventDefault(); e.stopPropagation(); const col = el.closest("[data-col]").dataset.col; if (dragId && dragId !== el.dataset.card) move(dragId, col, el.dataset.card); dragId = null; });
      });
      qa("[data-col]", body).forEach((el) => {
        el.addEventListener("dragover", (e) => e.preventDefault());
        el.addEventListener("drop", (e) => { e.preventDefault(); if (dragId) move(dragId, el.dataset.col, null); dragId = null; });
      });
      qa("[data-kbinput]", body).forEach((inp) => inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") q(`[data-kbadd="${inp.dataset.kbinput}"]`, body).click();
      }));
    }
    body.addEventListener("click", (e) => {
      const add = e.target.closest("[data-kbadd]");
      if (add) {
        const inp = q(`[data-kbinput="${add.dataset.kbadd}"]`, body);
        const text = inp.value.trim(); if (!text) return;
        board[add.dataset.kbadd].push({ id: uid(), text }); save(); draw();
        q(`[data-kbinput="${add.dataset.kbadd}"]`, body)?.focus();
        return;
      }
      const b = e.target.closest("[data-kb]"); if (!b) return;
      const f = findCard(b.dataset.id); if (!f) return;
      const ci = COLS.findIndex(([c]) => c === f.col);
      if (b.dataset.kb === "left" && ci > 0) move(f.card.id, COLS[ci - 1][0], null);
      else if (b.dataset.kb === "right" && ci < 2) move(f.card.id, COLS[ci + 1][0], null);
      else if (b.dataset.kb === "del") { board[f.col].splice(f.idx, 1); save(); draw(); }
      else if (b.dataset.kb === "edit") {
        const text = prompt("Edit card", f.card.text);
        if (text !== null && text.trim()) { f.card.text = text.trim(); save(); draw(); }
      }
    });
    draw();
  });

  /* ================= 4. Base converter ================= */
  tool("base-converter", "🔢 Base & unit converter", () => {
    const body = M.modal("🔢 Base & unit converter", `
      <h4>Number bases (live sync, big integers OK)</h4>
      ${[["bin", "Binary (2)"], ["oct", "Octal (8)"], ["dec", "Decimal (10)"], ["hex", "Hexadecimal (16)"]].map(([id, label]) =>
        `<div class="mega-row"><label style="flex:0 0 150px">${label}</label><input id="bc-${id}" spellcheck="false" placeholder="0"><button class="btn ghost" data-bccopy="${id}">Copy</button></div>`).join("")}
      <p id="bcErr" class="small muted"></p>
      <h4>px ↔ rem</h4>
      <div class="mega-row"><label>Root <input id="bcRoot" type="number" value="16" min="1" style="flex:0 0 80px;min-width:80px"> px</label>
      <input id="bcPx" type="number" placeholder="px" value="24"><span class="muted">px =</span>
      <input id="bcRem" type="number" placeholder="rem" value="1.5"><span class="muted">rem</span></div>
      <h4>Bytes</h4>
      <div class="mega-row"><input id="bcBytes" type="number" value="1048576">
      <select id="bcByteUnit">${["B", "KB", "MB", "GB", "TB", "KiB", "MiB", "GiB", "TiB"].map((u) => `<option>${u}</option>`).join("")}</select></div>
      <div id="bcByteOut" class="mega-pre"></div>`);
    const BASES = { bin: 2, oct: 8, dec: 10, hex: 16 };
    function parseBig(str, base) {
      str = str.trim().replace(/[\s_]/g, "").replace(/^0[xXbBoO]/, "");
      if (!str) return null;
      let neg = false;
      if (str[0] === "-") { neg = true; str = str.slice(1); } else if (str[0] === "+") str = str.slice(1);
      if (!str) throw new Error("empty");
      let v = 0n; const B = BigInt(base);
      for (const ch of str) {
        const d = parseInt(ch, 36);
        if (Number.isNaN(d) || d >= base) throw new Error("'" + ch + "' is not a base-" + base + " digit");
        v = v * B + BigInt(d);
      }
      return neg ? -v : v;
    }
    Object.keys(BASES).forEach((id) => {
      q("#bc-" + id, body).addEventListener("input", (e) => {
        const err = q("#bcErr", body);
        try {
          const v = parseBig(e.target.value, BASES[id]);
          err.textContent = "";
          Object.entries(BASES).forEach(([other, base]) => {
            if (other !== id) q("#bc-" + other, body).value = v === null ? "" : v.toString(base).toUpperCase();
          });
        } catch (ex) { err.textContent = "⚠ " + ex.message; }
      });
    });
    q("#bc-dec", body).value = "255";
    q("#bc-dec", body).dispatchEvent(new Event("input"));
    body.addEventListener("click", (e) => {
      const b = e.target.closest("[data-bccopy]");
      if (b) copy(q("#bc-" + b.dataset.bccopy, body).value, b);
    });
    const root = () => Math.max(1, Number(q("#bcRoot", body).value) || 16);
    q("#bcPx", body).addEventListener("input", (e) => { q("#bcRem", body).value = e.target.value === "" ? "" : +(Number(e.target.value) / root()).toFixed(6); });
    q("#bcRem", body).addEventListener("input", (e) => { q("#bcPx", body).value = e.target.value === "" ? "" : +(Number(e.target.value) * root()).toFixed(4); });
    q("#bcRoot", body).addEventListener("input", () => q("#bcPx", body).dispatchEvent(new Event("input")));
    const UNITS = { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
    const byteRun = () => {
      const bytes = (Number(q("#bcBytes", body).value) || 0) * UNITS[q("#bcByteUnit", body).value];
      q("#bcByteOut", body).textContent = Object.entries(UNITS).map(([u, f]) =>
        u.padEnd(4) + " " + (bytes / f).toLocaleString(undefined, { maximumFractionDigits: 6 })).join("\n") +
        "\nbits " + (bytes * 8).toLocaleString();
    };
    q("#bcBytes", body).addEventListener("input", byteRun);
    q("#bcByteUnit", body).addEventListener("change", byteRun);
    byteRun();
  });

  /* ================= 5. Habit contribution grid ================= */
  tool("habit-grid", "🟩 Habit contribution grid", () => {
    let habits = M.store("nexus2-habitgrid", null);
    if (!Array.isArray(habits) || !habits.length) habits = [{ id: uid(), name: "Exercise", days: {} }];
    const body = M.modal("🟩 Habit contribution grid", `
      <div class="mega-row"><input id="hgName" placeholder="New habit e.g. Read 20 min"><button class="btn" id="hgAdd">Add habit</button></div>
      <p class="muted small">Last 26 weeks. Click any day to toggle it; “Check in today” marks today.</p>
      <div id="hgList"></div>`);
    const keyOf = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const save = () => M.setStore("nexus2-habitgrid", habits);
    function streak(days) {
      let n = 0; const d = new Date();
      if (!days[keyOf(d)]) d.setDate(d.getDate() - 1);
      while (days[keyOf(d)]) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
    function draw() {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const sunday = new Date(today); sunday.setDate(today.getDate() - today.getDay());
      const start = new Date(sunday); start.setDate(sunday.getDate() - 25 * 7);
      q("#hgList", body).innerHTML = habits.map((h) => {
        let cells = "";
        for (let row = 0; row < 7; row++) for (let col = 0; col < 26; col++) {
          const d = new Date(start); d.setDate(start.getDate() + col * 7 + row);
          const k = keyOf(d), future = d > today;
          cells += `<i data-hgcell="${h.id}|${k}" title="${k}${future ? "" : h.days[k] ? " ✓" : ""}" class="${h.days[k] ? "on" : ""}" style="${future ? "opacity:.25" : "cursor:pointer"}${k === keyOf(today) ? ";outline:2px solid var(--accent)" : ""}"></i>`;
        }
        const total = Object.keys(h.days).filter((k) => h.days[k]).length;
        return `<div style="margin:14px 0">
          <div class="mega-row" style="justify-content:space-between">
            <strong>${E(h.name)}</strong>
            <span class="muted small">🔥 ${streak(h.days)}-day streak · ${total} total check-ins</span>
            <span><button class="btn ghost" data-hgtoday="${h.id}">${h.days[keyOf(today)] ? "✓ Done today" : "Check in today"}</button>
            <button class="btn ghost" data-hgdel="${h.id}" title="Delete habit">✕</button></span>
          </div>
          <div class="mega-gridhabit">${cells}</div>
        </div>`;
      }).join("");
    }
    q("#hgAdd", body).onclick = () => {
      const name = q("#hgName", body).value.trim(); if (!name) return;
      habits.push({ id: uid(), name, days: {} }); q("#hgName", body).value = ""; save(); draw();
    };
    q("#hgName", body).addEventListener("keydown", (e) => { if (e.key === "Enter") q("#hgAdd", body).click(); });
    body.addEventListener("click", (e) => {
      const cell = e.target.closest("[data-hgcell]");
      if (cell) {
        const [id, k] = cell.dataset.hgcell.split("|");
        const h = habits.find((x) => x.id === id); if (!h) return;
        if (k > keyOf(new Date())) return;
        if (h.days[k]) delete h.days[k]; else h.days[k] = true;
        save(); draw(); return;
      }
      const t = e.target.closest("[data-hgtoday]");
      if (t) {
        const h = habits.find((x) => x.id === t.dataset.hgtoday); if (!h) return;
        const k = keyOf(new Date());
        if (h.days[k]) delete h.days[k]; else h.days[k] = true;
        save(); draw(); return;
      }
      const d = e.target.closest("[data-hgdel]");
      if (d && confirm("Delete this habit and its history?")) {
        habits = habits.filter((x) => x.id !== d.dataset.hgdel); save(); draw();
      }
    });
    draw();
  });

  /* ================= 6. Encrypted vault notes ================= */
  const b64enc = (buf) => {
    const u = new Uint8Array(buf); let s = "";
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  };
  const b64dec = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function deriveKey(password, salt) {
    const km = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" },
      km, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  tool("encrypted-vault", "🛡 Encrypted vault notes", () => {
    const body = M.modal("🛡 Encrypted vault notes", `
      <p class="muted small">Separate from the PIN vault / lock screen. Notes are encrypted in your browser with
      AES-GCM; the key is derived from your password (PBKDF2, 150k rounds) and <strong>never stored</strong>.
      Only ciphertext is saved. Forget the password and the notes are unrecoverable.</p>
      <div class="mega-row"><input id="evPw" type="password" placeholder="Vault password" autocomplete="off">
      <button class="btn ghost" id="evLock">Clear password</button></div>
      <input id="evTitle" placeholder="Note title" style="width:100%;margin:6px 0">
      <textarea id="evNote" placeholder="Secret note…"></textarea>
      <div class="mega-row"><button class="btn" id="evSave">🔐 Encrypt &amp; save note</button><span id="evMsg" class="small muted"></span></div>
      <h4>Saved notes (ciphertext only)</h4><div id="evList"></div>
      <div id="evOut" class="mega-pre" hidden></div>`);
    const msg = (t) => { q("#evMsg", body).textContent = t; };
    const notes = () => M.store("nexus2-enc-vault", []);
    function draw() {
      const list = notes();
      q("#evList", body).innerHTML = list.length ? list.map((n) => `
        <div class="mega-row"><span>🔒 ${E(new Date(n.at).toLocaleString())}</span>
        <span class="muted small">${Math.round(n.data.length * 3 / 4)} bytes cipher</span>
        <button class="btn ghost" data-evopen="${n.id}">Decrypt</button>
        <button class="btn ghost" data-evdel="${n.id}">✕</button></div>`).join("")
        : "<p class='muted'>No encrypted notes yet.</p>";
    }
    draw();
    q("#evLock", body).onclick = () => { q("#evPw", body).value = ""; q("#evOut", body).hidden = true; msg("Password cleared from the form."); };
    q("#evSave", body).onclick = async () => {
      const pw = q("#evPw", body).value;
      const title = q("#evTitle", body).value.trim(), note = q("#evNote", body).value;
      if (!window.crypto?.subtle) return msg("⚠ Web Crypto needs a secure context (https or localhost).");
      if (pw.length < 6) return msg("⚠ Use a password of 6+ characters.");
      if (!note.trim()) return msg("⚠ Write a note first.");
      try {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await deriveKey(pw, salt);
        const plain = new TextEncoder().encode(JSON.stringify({ title: title || "Untitled", body: note }));
        const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
        const list = notes();
        list.unshift({ id: uid(), at: new Date().toISOString(), salt: b64enc(salt), iv: b64enc(iv), data: b64enc(cipher) });
        M.setStore("nexus2-enc-vault", list);
        q("#evTitle", body).value = ""; q("#evNote", body).value = "";
        msg("✓ Encrypted & saved."); draw();
      } catch (err) { msg("⚠ " + err.message); }
    };
    body.addEventListener("click", async (e) => {
      const del = e.target.closest("[data-evdel]");
      if (del) { M.setStore("nexus2-enc-vault", notes().filter((n) => n.id !== del.dataset.evdel)); draw(); return; }
      const open = e.target.closest("[data-evopen]");
      if (!open) return;
      const pw = q("#evPw", body).value;
      if (!pw) return msg("⚠ Enter the vault password first.");
      const n = notes().find((x) => x.id === open.dataset.evopen); if (!n) return;
      try {
        const key = await deriveKey(pw, b64dec(n.salt));
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64dec(n.iv) }, key, b64dec(n.data));
        const obj = JSON.parse(new TextDecoder().decode(plain));
        const out = q("#evOut", body);
        out.hidden = false; out.textContent = obj.title + "\n\n" + obj.body;
        msg("✓ Decrypted.");
      } catch { msg("⚠ Wrong password (or corrupted note). Nothing was revealed."); }
    });
  });

  /* ================= 7. CSV table viewer ================= */
  function parseCSV(text) {
    const firstLine = (text.split(/\r?\n/)[0] || "");
    const delim = ["\t", ";", ","].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
    const rows = []; let row = [], cell = "", inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
        else cell += c;
      } else if (c === '"') inQ = true;
      else if (c === delim) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.length > 1 || row[0] !== "") rows.push(row);
    return rows;
  }
  tool("csv-viewer", "📊 CSV table viewer", () => {
    const body = M.modal("📊 CSV table viewer", `
      <div id="csvDrop" style="border:2px dashed var(--line);border-radius:14px;padding:14px;text-align:center" class="muted">
        Drop a .csv file here, or <label style="cursor:pointer;text-decoration:underline">choose a file<input id="csvFile" type="file" accept=".csv,.tsv,.txt" hidden></label>
      </div>
      <textarea id="csvText" placeholder="…or paste CSV here" spellcheck="false">name,team,score
"Ada, A.",Core,98
Grace,Core,95
Linus,Kernel,87</textarea>
      <div class="mega-row"><input id="csvFilter" placeholder="Filter rows…">
      <button class="btn ghost" id="csvDl">⬇ Download filtered CSV</button><span id="csvCount" class="muted small"></span></div>
      <div style="overflow:auto;max-height:380px"><table class="mega-table" id="csvTable"></table></div>`);
    let header = [], rows = [], sortCol = -1, sortDir = 1;
    const filtered = () => {
      const f = q("#csvFilter", body).value.trim().toLowerCase();
      let out = rows.filter((r) => !f || r.some((c) => String(c).toLowerCase().includes(f)));
      if (sortCol >= 0) out = [...out].sort((a, b) => {
        const x = a[sortCol] ?? "", y = b[sortCol] ?? "";
        const nx = Number(x), ny = Number(y);
        const cmp = (x !== "" && y !== "" && !Number.isNaN(nx) && !Number.isNaN(ny)) ? nx - ny : String(x).localeCompare(String(y));
        return cmp * sortDir;
      });
      return out;
    };
    function draw() {
      const out = filtered();
      q("#csvCount", body).textContent = out.length + " of " + rows.length + " rows" + (out.length > 500 ? " (showing first 500)" : "");
      q("#csvTable", body).innerHTML =
        "<tr>" + header.map((h, i) => `<th data-csvsort="${i}" style="cursor:pointer" title="Sort">${E(h)}${sortCol === i ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`).join("") + "</tr>" +
        out.slice(0, 500).map((r) => "<tr>" + header.map((_, i) => `<td>${E(r[i] ?? "")}</td>`).join("") + "</tr>").join("");
    }
    function load(text) {
      const parsed = parseCSV(text);
      header = parsed[0] || []; rows = parsed.slice(1); sortCol = -1;
      draw();
    }
    q("#csvText", body).addEventListener("input", (e) => load(e.target.value));
    q("#csvFilter", body).addEventListener("input", draw);
    q("#csvFile", body).addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      q("#csvText", body).value = await f.text(); load(q("#csvText", body).value);
    });
    const drop = q("#csvDrop", body);
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.style.borderColor = "var(--accent)"; });
    drop.addEventListener("dragleave", () => { drop.style.borderColor = ""; });
    drop.addEventListener("drop", async (e) => {
      e.preventDefault(); drop.style.borderColor = "";
      const f = e.dataTransfer.files[0]; if (!f) return;
      q("#csvText", body).value = await f.text(); load(q("#csvText", body).value);
    });
    q("#csvTable", body).addEventListener("click", (e) => {
      const th = e.target.closest("[data-csvsort]"); if (!th) return;
      const col = Number(th.dataset.csvsort);
      if (sortCol === col) sortDir = -sortDir; else { sortCol = col; sortDir = 1; }
      draw();
    });
    q("#csvDl", body).onclick = () => {
      const quote = (c) => /[",\n]/.test(c) ? '"' + String(c).replace(/"/g, '""') + '"' : String(c);
      M.download("filtered.csv", [header, ...filtered()].map((r) => r.map(quote).join(",")).join("\n"), "text/csv");
    };
    load(q("#csvText", body).value);
  });

  /* ================= 8. Mini console panel ================= */
  tool("mini-console", "🖥 Mini console", () => {
    const body = M.modal("🖥 Mini console", `
      <p class="muted small">Capturing console output, window errors, and fetch timing since page load (${consoleEntries.length} entries buffered).</p>
      <div class="mega-row">
        <select id="mcFilter"><option value="">All levels</option><option value="log">log</option><option value="warn">warn</option><option value="error">error</option><option value="fetch">fetch</option></select>
        <input id="mcSearch" placeholder="Search messages…">
        <button class="btn ghost" id="mcTest">Send test log</button>
        <button class="btn ghost" id="mcCopy">Copy all</button>
        <button class="btn ghost" id="mcClear">Clear</button>
      </div>
      <div id="mcOut" class="mega-pre" style="max-height:420px"></div>`);
    const COLORS = { log: "inherit", warn: "#ffb020", error: "#ff5c5c", fetch: "#4cc2ff" };
    const visible = () => {
      const f = q("#mcFilter", body).value, s = q("#mcSearch", body).value.trim().toLowerCase();
      return consoleEntries.filter((e) => (!f || e.level === f) && (!s || e.msg.toLowerCase().includes(s)));
    };
    const draw = () => {
      const out = q("#mcOut", body); if (!out) return;
      const list = visible();
      out.innerHTML = list.length ? list.map((e) =>
        `<div style="color:${COLORS[e.level] || "inherit"}"><span class="muted">${e.t.toLocaleTimeString()}</span> [${e.level}] ${E(e.msg)}</div>`).join("")
        : "<span class='muted'>No entries match.</span>";
      out.scrollTop = out.scrollHeight;
    };
    draw();
    const onEntry = () => { if (document.body.contains(body)) draw(); else consoleListeners.delete(onEntry); };
    consoleListeners.add(onEntry);
    q("#mcFilter", body).addEventListener("change", draw);
    q("#mcSearch", body).addEventListener("input", draw);
    q("#mcTest", body).onclick = () => { console.log("Mini console test", { at: new Date().toISOString() }); console.warn("Example warning"); };
    q("#mcCopy", body).onclick = (e) => copy(visible().map((x) => x.t.toISOString() + " [" + x.level + "] " + x.msg).join("\n"), e.target);
    q("#mcClear", body).onclick = () => { consoleEntries.length = 0; draw(); };
  });

  /* ================= 9. API request tester ================= */
  tool("api-tester", "🌐 API request tester", () => {
    const saved = M.store("nexus2-api-tester", {});
    const body = M.modal("🌐 API request tester", `
      <p class="muted small">Sent through the Nexus server proxy (<code>POST /api/proxy</code>), so no CORS limits. Private/internal addresses are blocked server-side.</p>
      <div class="mega-row">
        <select id="atMethod" style="flex:0 0 110px;min-width:110px">${["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].map((m) => `<option ${saved.method === m ? "selected" : ""}>${m}</option>`).join("")}</select>
        <input id="atUrl" placeholder="https://api.github.com/repos/MPoondla/NEXUS-2.0" spellcheck="false">
        <button class="btn" id="atSend">Send ▶</button>
      </div>
      <label class="small muted">Headers (JSON)</label>
      <textarea id="atHeaders" spellcheck="false" style="min-height:56px">${E(saved.headers || '{\n  "Accept": "application/json"\n}')}</textarea>
      <label class="small muted">Body (ignored for GET/HEAD)</label>
      <textarea id="atBody" spellcheck="false" style="min-height:70px" placeholder='{"hello":"world"}'>${E(saved.body || "")}</textarea>
      <p id="atStatus" class="small muted"></p>
      <div class="mega-row"><button class="btn ghost" id="atCopy" disabled>Copy response body</button>
      <button class="btn ghost" id="atDl" disabled>⬇ Download response</button></div>
      <h4>Response headers</h4><div id="atRespHeaders" class="mega-pre">—</div>
      <h4>Response body</h4><div id="atRespBody" class="mega-pre">—</div>`);
    q("#atUrl", body).value = saved.url || "https://api.github.com/repos/MPoondla/NEXUS-2.0";
    let lastBody = "";
    q("#atSend", body).onclick = async () => {
      const method = q("#atMethod", body).value, url = q("#atUrl", body).value.trim();
      const headersText = q("#atHeaders", body).value.trim(), reqBody = q("#atBody", body).value;
      const status = q("#atStatus", body);
      if (!/^https?:\/\//i.test(url)) { status.textContent = "⚠ Enter a full http(s) URL."; return; }
      let headers = {};
      if (headersText) {
        try { headers = JSON.parse(headersText); } catch { status.textContent = "⚠ Headers must be valid JSON."; return; }
      }
      M.setStore("nexus2-api-tester", { method, url, headers: headersText, body: reqBody });
      status.textContent = "Sending…";
      const t0 = performance.now();
      try {
        const payload = { url, method, headers };
        if (method !== "GET" && method !== "HEAD" && reqBody) payload.body = reqBody;
        const d = await apiCall("/api/proxy", payload);
        const clientMs = Math.round(performance.now() - t0);
        status.innerHTML = `<strong style="color:${d.status < 400 ? "#2ea043" : "#ff5c5c"}">${E(d.status)}</strong> · server ${E(d.elapsedMs ?? "?")} ms · round trip ${clientMs} ms · ${String(d.body || "").length.toLocaleString()} chars`;
        q("#atRespHeaders", body).textContent = d.headers
          ? (typeof d.headers === "string" ? d.headers : Object.entries(d.headers).map(([k, v]) => k + ": " + v).join("\n"))
          : "(none returned)";
        lastBody = typeof d.body === "string" ? d.body : JSON.stringify(d.body ?? "", null, 2);
        let pretty = lastBody;
        try { pretty = JSON.stringify(JSON.parse(lastBody), null, 2); } catch {}
        q("#atRespBody", body).textContent = pretty.slice(0, 60000) || "(empty body)";
        q("#atCopy", body).disabled = false; q("#atDl", body).disabled = false;
      } catch (err) {
        status.textContent = "⚠ " + err.message;
        q("#atRespBody", body).textContent = "Request failed. The proxy blocks private/internal addresses and non-http(s) URLs.";
      }
    };
    q("#atCopy", body).onclick = (e) => copy(lastBody, e.target);
    q("#atDl", body).onclick = () => M.download("response.txt", lastBody);
  });

  /* ================= 10. Cron explainer ================= */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  function parseCronField(str, min, max, names) {
    const vals = new Set();
    for (const part of str.split(",")) {
      const [range, stepStr] = part.split("/");
      const step = stepStr === undefined ? 1 : Number(stepStr);
      if (!Number.isInteger(step) || step < 1) throw new Error("bad step in '" + part + "'");
      const val = (s) => {
        if (names && names[s.toUpperCase()] !== undefined) return names[s.toUpperCase()];
        const n = Number(s);
        if (!Number.isInteger(n)) throw new Error("'" + s + "' is not a number");
        return n;
      };
      let lo, hi;
      if (range === "*") { lo = min; hi = max; }
      else if (range.includes("-")) { const [a, b] = range.split("-"); lo = val(a); hi = val(b); }
      else { lo = hi = val(range); if (stepStr !== undefined) hi = max; }
      if (lo < min || hi > max || lo > hi) throw new Error("'" + part + "' out of range " + min + "-" + max);
      for (let v = lo; v <= hi; v += step) vals.add(v);
    }
    return { vals: [...vals].sort((a, b) => a - b), restricted: str !== "*" };
  }
  function parseCron(expr) {
    const f = expr.trim().split(/\s+/);
    if (f.length !== 5) throw new Error("Cron needs exactly 5 fields: minute hour day-of-month month day-of-week");
    const monthNames = {}; MONTHS.forEach((m, i) => { monthNames[m.slice(0, 3).toUpperCase()] = i + 1; });
    const dayNames = {}; DAYS.forEach((d, i) => { dayNames[d.slice(0, 3).toUpperCase()] = i; });
    const minute = parseCronField(f[0], 0, 59);
    const hour = parseCronField(f[1], 0, 23);
    const dom = parseCronField(f[2], 1, 31);
    const month = parseCronField(f[3], 1, 12, monthNames);
    const dowRaw = parseCronField(f[4], 0, 7, dayNames);
    const dow = { vals: [...new Set(dowRaw.vals.map((v) => v % 7))].sort((a, b) => a - b), restricted: dowRaw.restricted };
    return { minute, hour, dom, month, dow, raw: f };
  }
  function cronNext(cron, count) {
    const out = [];
    const d = new Date(); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
    const limit = 5 * 366 * 24 * 60;
    for (let i = 0; i < limit && out.length < count; i++, d.setMinutes(d.getMinutes() + 1)) {
      if (!cron.month.vals.includes(d.getMonth() + 1)) continue;
      const domOk = cron.dom.vals.includes(d.getDate());
      const dowOk = cron.dow.vals.includes(d.getDay());
      const dayOk = (cron.dom.restricted && cron.dow.restricted) ? (domOk || dowOk) : (domOk && dowOk);
      if (!dayOk) continue;
      if (!cron.hour.vals.includes(d.getHours())) continue;
      if (!cron.minute.vals.includes(d.getMinutes())) continue;
      out.push(new Date(d));
    }
    return out;
  }
  function describeCron(cron) {
    const list = (vals, fmt) => vals.map(fmt || ((v) => v)).join(", ");
    const parts = [];
    if (!cron.minute.restricted && !cron.hour.restricted) parts.push("Every minute");
    else if (cron.minute.vals.length === 1 && cron.hour.vals.length === 1)
      parts.push("At " + String(cron.hour.vals[0]).padStart(2, "0") + ":" + String(cron.minute.vals[0]).padStart(2, "0"));
    else {
      if (cron.minute.restricted) parts.push("At minute " + list(cron.minute.vals));
      if (cron.hour.restricted) parts.push("past hour " + list(cron.hour.vals));
      if (!cron.minute.restricted) parts.unshift("Every minute");
    }
    if (cron.dom.restricted && cron.dow.restricted)
      parts.push("on day " + list(cron.dom.vals) + " of the month OR on " + list(cron.dow.vals, (v) => DAYS[v]));
    else if (cron.dom.restricted) parts.push("on day " + list(cron.dom.vals) + " of the month");
    else if (cron.dow.restricted) parts.push("on " + list(cron.dow.vals, (v) => DAYS[v]));
    if (cron.month.restricted) parts.push("in " + list(cron.month.vals, (v) => MONTHS[v - 1]));
    return parts.join(", ") + ".";
  }
  tool("cron-explainer", "⏰ Cron explainer", () => {
    const body = M.modal("⏰ Cron explainer", `
      <div class="mega-row"><input id="cronExpr" value="30 9 * * MON-FRI" spellcheck="false" style="font-family:monospace">
      <button class="btn" id="cronGo">Explain</button></div>
      <div class="mega-row">${[["Every minute", "* * * * *"], ["Hourly", "0 * * * *"], ["Daily midnight", "0 0 * * *"],
        ["Weekdays 9:30", "30 9 * * MON-FRI"], ["Every 15 min", "*/15 * * * *"], ["1st of month", "0 8 1 * *"],
        ["Leap day", "0 12 29 2 *"]].map(([label, expr]) => `<button class="btn ghost" data-cronpreset="${expr}">${label}</button>`).join("")}</div>
      <p class="muted small">Fields: minute hour day-of-month month day-of-week. Supports *, lists, ranges, steps, JAN/MON names.
      When both day fields are restricted, standard cron matches if <em>either</em> matches.</p>
      <div id="cronOut" class="mega-pre"></div>`);
    const run = () => {
      const out = q("#cronOut", body);
      try {
        const cron = parseCron(q("#cronExpr", body).value);
        const next = cronNext(cron, 3);
        out.textContent = describeCron(cron) + "\n\nNext 3 runs (your local time, " +
          Intl.DateTimeFormat().resolvedOptions().timeZone + "):\n" +
          (next.length ? next.map((d) => "• " + d.toLocaleString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })).join("\n")
            : "• none in the next 5 years");
      } catch (err) { out.textContent = "⚠ " + err.message; }
    };
    q("#cronGo", body).onclick = run;
    q("#cronExpr", body).addEventListener("input", run);
    body.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cronpreset]");
      if (b) { q("#cronExpr", body).value = b.dataset.cronpreset; run(); }
    });
    run();
  });

  /* ================= 11. Diff checker ================= */
  function diffLines(a, b) {
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) start++;
    let endA = a.length, endB = b.length;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
    const midA = a.slice(start, endA), midB = b.slice(start, endB);
    const out = a.slice(0, start).map((t) => [" ", t]);
    if (midA.length * midB.length > 1500000) {
      midA.forEach((t) => out.push(["-", t]));
      midB.forEach((t) => out.push(["+", t]));
    } else {
      const n = midA.length, m = midB.length;
      const dp = new Uint32Array((n + 1) * (m + 1));
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
        dp[i * (m + 1) + j] = midA[i] === midB[j] ? dp[(i + 1) * (m + 1) + j + 1] + 1
          : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (midA[i] === midB[j]) { out.push([" ", midA[i]]); i++; j++; }
        else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) { out.push(["-", midA[i]]); i++; }
        else { out.push(["+", midB[j]]); j++; }
      }
      while (i < n) out.push(["-", midA[i++]]);
      while (j < m) out.push(["+", midB[j++]]);
    }
    a.slice(endA).forEach((t) => out.push([" ", t]));
    return out;
  }
  tool("diff-checker", "🔀 Diff checker", () => {
    const body = M.modal("🔀 Diff checker", `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <div><label class="small muted">Original</label><textarea id="diffA" spellcheck="false" style="min-height:180px">the quick brown fox
jumps over
the lazy dog
line four</textarea></div>
        <div><label class="small muted">Changed</label><textarea id="diffB" spellcheck="false" style="min-height:180px">the quick red fox
jumps over
the lazy dog
line 4
new line</textarea></div>
      </div>
      <div class="mega-row"><button class="btn ghost" id="diffSwap">⇄ Swap</button>
      <button class="btn ghost" id="diffCopy">Copy unified diff</button><span id="diffStats" class="muted small"></span></div>
      <div id="diffOut" class="mega-pre" style="max-height:380px"></div>`);
    let lastDiff = [];
    const run = () => {
      const a = q("#diffA", body).value.split("\n"), b = q("#diffB", body).value.split("\n");
      lastDiff = diffLines(a, b);
      const added = lastDiff.filter(([t]) => t === "+").length;
      const removed = lastDiff.filter(([t]) => t === "-").length;
      const same = lastDiff.filter(([t]) => t === " ").length;
      const sim = (a.length + b.length) ? Math.round(200 * same / (a.length + b.length)) : 100;
      q("#diffStats", body).textContent = `+${added} added · −${removed} removed · ${same} unchanged · ${sim}% similar`;
      q("#diffOut", body).innerHTML = lastDiff.map(([t, text], i) => {
        const bg = t === "+" ? "background:rgba(46,160,67,.22)" : t === "-" ? "background:rgba(255,92,92,.20)" : "";
        const sign = t === " " ? "&nbsp;" : t;
        return `<div style="${bg}"><span class="muted">${String(i + 1).padStart(3)}</span> ${sign} ${E(text) || "&nbsp;"}</div>`;
      }).join("");
    };
    q("#diffA", body).addEventListener("input", run);
    q("#diffB", body).addEventListener("input", run);
    q("#diffSwap", body).onclick = () => {
      const a = q("#diffA", body), b = q("#diffB", body);
      [a.value, b.value] = [b.value, a.value]; run();
    };
    q("#diffCopy", body).onclick = (e) => copy(lastDiff.map(([t, text]) => (t === " " ? " " : t) + text).join("\n"), e.target);
    run();
  });

  /* ================= 12. JWT decoder ================= */
  function b64urlDecodeJson(seg) {
    let s = seg.replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  tool("jwt-decoder", "🎫 JWT decoder", () => {
    const body = M.modal("🎫 JWT decoder", `
      <p class="muted small">Decoded locally in your browser — nothing is sent anywhere.
      ⚠ The signature is <strong>not verified</strong>; anyone can forge the contents shown here.</p>
      <textarea id="jwtIn" placeholder="Paste a JWT (header.payload.signature)" spellcheck="false"></textarea>
      <div class="mega-row"><button class="btn ghost" id="jwtSample">Insert sample token</button>
      <button class="btn ghost" id="jwtCopy">Copy payload JSON</button><span id="jwtMsg" class="small muted"></span></div>
      <div id="jwtOut"></div>`);
    let payloadJson = "";
    const fmtTime = (sec) => typeof sec === "number"
      ? new Date(sec * 1000).toLocaleString() + " (" + sec + ")" : null;
    const run = () => {
      const token = q("#jwtIn", body).value.trim();
      const out = q("#jwtOut", body), msg = q("#jwtMsg", body);
      payloadJson = "";
      if (!token) { out.innerHTML = ""; msg.textContent = ""; return; }
      const parts = token.split(".");
      if (parts.length !== 3) { msg.textContent = "⚠ A JWT has 3 dot-separated parts; found " + parts.length + "."; out.innerHTML = ""; return; }
      try {
        const header = b64urlDecodeJson(parts[0]);
        const payload = b64urlDecodeJson(parts[1]);
        payloadJson = JSON.stringify(payload, null, 2);
        msg.textContent = "";
        const now = Math.floor(Date.now() / 1000);
        let expiry = "<p class='muted small'>No exp claim.</p>";
        if (typeof payload.exp === "number") {
          const diff = payload.exp - now;
          const human = Math.abs(diff) > 86400 ? Math.round(Math.abs(diff) / 86400) + " days"
            : Math.abs(diff) > 3600 ? Math.round(Math.abs(diff) / 3600) + " hours"
            : Math.round(Math.abs(diff) / 60) + " minutes";
          expiry = diff > 0
            ? `<p>✅ Expires ${E(fmtTime(payload.exp))} — in ~${human}.</p>`
            : `<p>⛔ <strong>Expired</strong> ${E(fmtTime(payload.exp))} — ~${human} ago.</p>`;
        }
        const claims = ["iat", "nbf", "exp"].filter((k) => fmtTime(payload[k]))
          .map((k) => `<div class="mega-row"><strong>${k}</strong><span>${E(fmtTime(payload[k]))}</span></div>`).join("");
        out.innerHTML = `
          <h4>Header</h4><div class="mega-pre">${E(JSON.stringify(header, null, 2))}</div>
          <h4>Payload</h4><div class="mega-pre">${E(payloadJson)}</div>
          ${expiry}${claims}
          <p class="muted small">Algorithm: ${E(header.alg || "?")} · Type: ${E(header.typ || "?")} ·
          Signature segment: ${parts[2].length} chars (not verified).</p>`;
      } catch (err) {
        msg.textContent = "⚠ Could not decode: " + err.message;
        out.innerHTML = "";
      }
    };
    q("#jwtIn", body).addEventListener("input", run);
    q("#jwtSample", body).onclick = () => {
      const enc = (obj) => btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const now = Math.floor(Date.now() / 1000);
      q("#jwtIn", body).value = enc({ alg: "HS256", typ: "JWT" }) + "." +
        enc({ sub: "1234567890", name: "Ada Example", admin: true, iat: now, exp: now + 3600 }) +
        ".sampleSignatureNotReal";
      run();
    };
    q("#jwtCopy", body).onclick = (e) => { if (payloadJson) copy(payloadJson, e.target); };
  });

  /* ================= 13. Lorem / dummy data ================= */
  const LOREM_WORDS = ("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur").split(" ");
  const FIRST = ["Ada", "Grace", "Linus", "Margaret", "Alan", "Katherine", "Dennis", "Barbara", "Ken", "Radia", "Tim", "Anita", "James", "Mary", "Robert", "Priya", "Chen", "Fatima", "Diego", "Yuki"];
  const LAST = ["Lovelace", "Hopper", "Torvalds", "Hamilton", "Turing", "Johnson", "Ritchie", "Liskov", "Thompson", "Perlman", "Berners-Lee", "Borg", "Gosling", "Jackson", "Martin", "Sharma", "Wei", "Khan", "Garcia", "Tanaka"];
  const CITIES = ["Austin", "Berlin", "Toronto", "Bangalore", "London", "Tokyo", "Sydney", "Nairobi", "Lisbon", "Denver", "Oslo", "Pune"];
  const COMPANIES = ["Nexus Labs", "Acme Corp", "Globex", "Initech", "Umbrella", "Stark Industries", "Wayne Enterprises", "Cyberdyne", "Aperture", "Hooli"];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function loremParagraph() {
    const sentences = [];
    const n = 3 + Math.floor(Math.random() * 4);
    for (let s = 0; s < n; s++) {
      const words = [];
      const w = 6 + Math.floor(Math.random() * 10);
      for (let i = 0; i < w; i++) words.push(pick(LOREM_WORDS));
      const sent = words.join(" ");
      sentences.push(sent[0].toUpperCase() + sent.slice(1) + ".");
    }
    return sentences.join(" ");
  }
  tool("dummy-data", "🧪 Lorem & dummy data", () => {
    const body = M.modal("🧪 Lorem & dummy data", `
      <div class="mega-row">
        <select id="ddMode"><option value="lorem">Lorem paragraphs</option><option value="users">Fake users (JSON)</option></select>
        <label>Count <input id="ddCount" type="number" value="3" min="1" max="500" style="flex:0 0 90px;min-width:90px"></label>
        <button class="btn" id="ddGen">Generate</button>
        <button class="btn ghost" id="ddCopy">Copy</button>
        <button class="btn ghost" id="ddDl">⬇ Download</button>
      </div>
      <div id="ddOut" class="mega-pre" style="max-height:420px"></div>`);
    let current = "", currentName = "lorem.txt";
    const gen = () => {
      const mode = q("#ddMode", body).value;
      const count = Math.min(500, Math.max(1, Number(q("#ddCount", body).value) || 1));
      if (mode === "lorem") {
        current = Array.from({ length: count }, loremParagraph).join("\n\n");
        currentName = "lorem.txt";
      } else {
        const users = Array.from({ length: count }, (_, i) => {
          const first = pick(FIRST), last = pick(LAST);
          const username = (first + "." + last).toLowerCase().replace(/[^a-z.]/g, "") + Math.floor(Math.random() * 90 + 10);
          return {
            id: i + 1, name: first + " " + last, username,
            email: username + "@example.com",
            age: 18 + Math.floor(Math.random() * 55),
            city: pick(CITIES), company: pick(COMPANIES),
            phone: "+1-555-" + String(100 + Math.floor(Math.random() * 900)) + "-" + String(1000 + Math.floor(Math.random() * 9000)),
            active: Math.random() > 0.25,
          };
        });
        current = JSON.stringify(users, null, 2);
        currentName = "users.json";
      }
      q("#ddOut", body).textContent = current;
    };
    q("#ddGen", body).onclick = gen;
    q("#ddMode", body).addEventListener("change", gen);
    q("#ddCopy", body).onclick = (e) => copy(current, e.target);
    q("#ddDl", body).onclick = () => M.download(currentName, current, currentName.endsWith(".json") ? "application/json" : "text/plain");
    gen();
  });

  /* ================= 14. Screen ruler / grid overlay ================= */
  let rulerState = null;
  function rulerOff() {
    if (!rulerState) return;
    rulerState.el.remove();
    document.removeEventListener("mousemove", rulerState.onMove);
    document.removeEventListener("keydown", rulerState.onKey);
    window.removeEventListener("resize", rulerState.onResize);
    rulerState = null;
  }
  function rulerOn(gridSize) {
    rulerOff();
    const el = document.createElement("div");
    el.id = "megaRuler";
    el.style.cssText = "position:fixed;inset:0;z-index:1100;pointer-events:none;" +
      "background-image:linear-gradient(to right,rgba(76,194,255,.18) 1px,transparent 1px)," +
      "linear-gradient(to bottom,rgba(76,194,255,.18) 1px,transparent 1px);" +
      "background-size:" + gridSize + "px " + gridSize + "px";
    el.innerHTML = `
      <canvas id="megaRulerCanvas" style="position:absolute;inset:0"></canvas>
      <div id="megaRulerV" style="position:absolute;top:0;bottom:0;width:1px;background:#ff5c5c;opacity:.8"></div>
      <div id="megaRulerH" style="position:absolute;left:0;right:0;height:1px;background:#ff5c5c;opacity:.8"></div>
      <div id="megaRulerReadout" style="position:absolute;top:34px;left:34px;background:rgba(5,10,20,.88);color:#fff;
        border:1px solid #4cc2ff;border-radius:8px;padding:5px 10px;font:13px monospace">x: 0 · y: 0</div>
      <button id="megaRulerClose" style="position:absolute;top:34px;right:14px;pointer-events:auto;cursor:pointer;
        background:rgba(5,10,20,.88);color:#fff;border:1px solid #4cc2ff;border-radius:8px;padding:6px 12px">✕ Ruler off (Esc)</button>`;
    document.body.appendChild(el);
    const canvas = q("#megaRulerCanvas", el);
    const drawRulers = () => {
      canvas.width = innerWidth; canvas.height = innerHeight;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "rgba(5,10,20,.85)";
      ctx.fillRect(0, 0, innerWidth, 26); ctx.fillRect(0, 0, 26, innerHeight);
      ctx.fillStyle = "#cfe8ff"; ctx.strokeStyle = "#4cc2ff"; ctx.font = "9px monospace";
      for (let x = 0; x < innerWidth; x += 10) {
        const tall = x % 100 === 0, mid = x % 50 === 0;
        ctx.beginPath(); ctx.moveTo(x + .5, 26); ctx.lineTo(x + .5, 26 - (tall ? 16 : mid ? 11 : 6)); ctx.stroke();
        if (tall && x > 0) ctx.fillText(String(x), x + 2, 10);
      }
      for (let y = 0; y < innerHeight; y += 10) {
        const tall = y % 100 === 0, mid = y % 50 === 0;
        ctx.beginPath(); ctx.moveTo(26, y + .5); ctx.lineTo(26 - (tall ? 16 : mid ? 11 : 6), y + .5); ctx.stroke();
        if (tall && y > 0) { ctx.save(); ctx.translate(10, y + 2); ctx.rotate(-Math.PI / 2); ctx.fillText(String(y), 0, 0); ctx.restore(); }
      }
    };
    drawRulers();
    const onMove = (e) => {
      q("#megaRulerV", el).style.left = e.clientX + "px";
      q("#megaRulerH", el).style.top = e.clientY + "px";
      q("#megaRulerReadout", el).textContent =
        "x: " + e.clientX + " · y: " + e.clientY + "  (page " + Math.round(e.pageX) + ", " + Math.round(e.pageY) + ") · viewport " + innerWidth + "×" + innerHeight;
    };
    const onKey = (e) => { if (e.key === "Escape") { rulerOff(); M.toast("Ruler off"); } };
    rulerState = { el, onMove, onKey, onResize: drawRulers };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", drawRulers);
    q("#megaRulerClose", el).onclick = () => { rulerOff(); M.toast("Ruler off"); };
  }
  tool("screen-ruler", "📏 Screen ruler & grid", () => {
    const body = M.modal("📏 Screen ruler & grid overlay", `
      <p class="muted small">Overlays pixel rulers (top/left), a grid, crosshairs, and a live mouse-coordinate readout.
      The overlay doesn't block clicks. Press <kbd>Esc</kbd> or the ✕ button to turn it off.</p>
      <div class="mega-row"><label>Grid size
        <select id="rulerGrid"><option value="25">25 px</option><option value="50" selected>50 px</option><option value="100">100 px</option></select></label>
      <button class="btn" id="rulerToggle">${rulerState ? "Turn ruler OFF" : "Turn ruler ON"}</button></div>
      <p class="muted small">Viewport now: ${innerWidth} × ${innerHeight} px · device pixel ratio ${window.devicePixelRatio || 1}</p>`);
    q("#rulerToggle", body).onclick = () => {
      if (rulerState) { rulerOff(); M.toast("Ruler off"); }
      else { rulerOn(Number(q("#rulerGrid", body).value)); M.closeModal(); M.toast("Ruler on — Esc to exit"); }
    };
  });

  /* ================= 15. Plugin / module loader ================= */
  const loadedPlugins = [];
  tool("plugin-loader", "🧩 Plugin loader", () => {
    const body = M.modal("🧩 Plugin / module loader", `
      <p class="muted small">Load a local .js plugin that registers Mega tools. Plugins run with the
      <code>Mega</code> API passed in (<code>registerTool</code>, <code>registerCommand</code>, <code>modal</code>, …).
      ⚠ This is <strong>not a real sandbox</strong> — plugin code runs in this page with full access, like any script.
      Only load code you trust. Plugins are <strong>never auto-run</strong> on page load; remembered plugins still ask first.</p>
      <div id="plDrop" style="border:2px dashed var(--line);border-radius:14px;padding:12px;text-align:center" class="muted">
        Drop a .js file here, or <label style="cursor:pointer;text-decoration:underline">choose a file<input id="plFile" type="file" accept=".js,.txt" hidden></label>
      </div>
      <div class="mega-row"><input id="plName" placeholder="Plugin name"></div>
      <textarea id="plCode" spellcheck="false" style="min-height:150px;font-family:monospace" placeholder="// Example:
registerTool('hello-plugin', '👋 Hello plugin', () => {
  Mega.modal('👋 Hello', '<p>It works!</p>');
});"></textarea>
      <div class="mega-row">
        <label class="mega-row" style="margin:0"><input type="checkbox" id="plRemember" style="width:auto"> Remember code in this browser (still confirms before each run)</label>
      </div>
      <div class="mega-row"><button class="btn" id="plRun">▶ Load plugin…</button><span id="plMsg" class="small muted"></span></div>
      <h4>Loaded this session</h4><div id="plLoaded"></div>
      <h4>Remembered plugins</h4><div id="plRemembered"></div>`);
    const msg = (t) => { q("#plMsg", body).textContent = t; };
    const remembered = () => M.store("nexus2-plugins", []);
    function draw() {
      q("#plLoaded", body).innerHTML = loadedPlugins.length ? loadedPlugins.map((p, i) => `
        <div class="mega-row"><span>🧩 <strong>${E(p.name)}</strong></span>
        <span class="muted small">tools: ${E(p.tools.join(", ") || "none")} · ${E(p.at)}</span>
        <button class="btn ghost" data-plremove="${i}">Remove</button></div>`).join("")
        : "<p class='muted'>None loaded.</p>";
      const rem = remembered();
      q("#plRemembered", body).innerHTML = rem.length ? rem.map((p, i) => `
        <div class="mega-row"><span>💾 <strong>${E(p.name)}</strong></span>
        <span class="muted small">${p.code.length.toLocaleString()} chars</span>
        <button class="btn ghost" data-plload="${i}">Load…</button>
        <button class="btn ghost" data-plforget="${i}">Forget</button></div>`).join("")
        : "<p class='muted'>None remembered.</p>";
    }
    function runPlugin(name, code) {
      const ok = confirm("⚠ Run plugin \"" + name + "\"?\n\nPlugin code runs inside Nexus with full page access " +
        "(it can read local storage, call APIs, and change the page). This is not a sandbox.\n\nOnly continue if you trust this code.");
      if (!ok) { msg("Cancelled — plugin not run."); return; }
      const before = new Set(M.tools ? M.tools.keys() : []);
      try {
        const fn = new Function("Mega", "registerTool", "registerCommand", "console", '"use strict";\n' + code);
        fn(M, M.registerTool, M.registerCommand, console);
        const newTools = M.tools ? [...M.tools.keys()].filter((k) => !before.has(k)) : [];
        loadedPlugins.push({ name, code, tools: newTools, at: new Date().toLocaleTimeString() });
        msg("✓ Loaded \"" + name + "\"" + (newTools.length ? " — registered: " + newTools.join(", ") : " (no tools registered)"));
        M.toast("Plugin loaded: " + name);
      } catch (err) {
        msg("⚠ Plugin error: " + err.message);
        console.error("Plugin \"" + name + "\" failed:", err);
      }
      draw();
    }
    q("#plRun", body).onclick = () => {
      const code = q("#plCode", body).value;
      const name = q("#plName", body).value.trim() || "Untitled plugin";
      if (!code.trim()) return msg("⚠ Paste or drop plugin code first.");
      if (q("#plRemember", body).checked) {
        const rem = remembered().filter((p) => p.name !== name);
        rem.push({ name, code });
        M.setStore("nexus2-plugins", rem);
      }
      runPlugin(name, code);
    };
    q("#plFile", body).addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      q("#plCode", body).value = await f.text();
      if (!q("#plName", body).value.trim()) q("#plName", body).value = f.name.replace(/\.js$/i, "");
      msg("File loaded into the editor — review it, then press Load plugin.");
    });
    const drop = q("#plDrop", body);
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.style.borderColor = "var(--accent)"; });
    drop.addEventListener("dragleave", () => { drop.style.borderColor = ""; });
    drop.addEventListener("drop", async (e) => {
      e.preventDefault(); drop.style.borderColor = "";
      const f = e.dataTransfer.files[0]; if (!f) return;
      q("#plCode", body).value = await f.text();
      if (!q("#plName", body).value.trim()) q("#plName", body).value = f.name.replace(/\.js$/i, "");
      msg("File loaded into the editor — review it, then press Load plugin.");
    });
    body.addEventListener("click", (e) => {
      const rm = e.target.closest("[data-plremove]");
      if (rm) {
        const p = loadedPlugins.splice(Number(rm.dataset.plremove), 1)[0];
        if (p && M.tools) p.tools.forEach((id) => M.tools.delete(id));
        msg("Removed \"" + (p ? p.name : "") + "\" and its tools. Reload the page to fully unload any other side effects (timers, listeners).");
        draw(); return;
      }
      const load = e.target.closest("[data-plload]");
      if (load) {
        const p = remembered()[Number(load.dataset.plload)];
        if (p) runPlugin(p.name, p.code);
        return;
      }
      const forget = e.target.closest("[data-plforget]");
      if (forget) {
        const rem = remembered();
        rem.splice(Number(forget.dataset.plforget), 1);
        M.setStore("nexus2-plugins", rem);
        draw();
      }
    });
    draw();
  });
})();

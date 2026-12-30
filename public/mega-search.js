"use strict";
/* Mega search: split-screen search, history timeline, site crawler toggles,
   follow-up threading, citation highlighter, quick-copy code, lucky roulette.
   Loaded after app.js + mega-core.js. Plain JS, no other files touched. */
(function () {
  const M = window.Mega || {};
  const q1 = (s, r) => (r || document).querySelector(s);
  const qa = (s, r) => [...(r || document).querySelectorAll(s)];
  const escH = typeof esc === "function" ? esc : (s) => String(s ?? "").replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mStore = (k, f) => { try { return M.store ? M.store(k, f) : (typeof store === "function" ? store(k, f) : f); } catch { return f; } };
  const mSet = (k, v) => { try { if (M.setStore) M.setStore(k, v); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const toast = (msg) => { try { if (M.toast) M.toast(msg); } catch {} };
  const safe = (name, fn) => { try { fn(); } catch (e) { try { console.warn("[mega-search]", name, e); } catch {} } };
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return String(h); };

  /* ================= 3 (helpers first): site crawler domains ================= */
  const CRAWLERS = {
    tech:   { label: "📰 Tech sites",   domains: ["theverge.com", "arstechnica.com", "techcrunch.com"] },
    gaming: { label: "🎮 Gaming sites", domains: ["ign.com", "polygon.com", "pcgamer.com"] },
    coding: { label: "💻 Coding sites", domains: ["stackoverflow.com", "github.com", "developer.mozilla.org"] },
  };
  const ALL_DOMAINS = Object.values(CRAWLERS).flatMap((c) => c.domains);
  /* Strip only an OR-group made solely of our crawler domains, at the end. */
  function stripSiteGroup(q) {
    return String(q || "").replace(/\s*\(\s*site:([a-z0-9.-]+)((?:\s+OR\s+site:[a-z0-9.-]+)+)\)\s*$/i, (m, first, rest) => {
      const doms = [first, ...[...rest.matchAll(/site:([a-z0-9.-]+)/gi)].map((x) => x[1])];
      return doms.every((d) => ALL_DOMAINS.includes(d.toLowerCase())) ? "" : m;
    }).trim();
  }

  /* ================= 2: search history timeline =================
     Existing format (app.js): localStorage "nexus2-search-history" is an
     array of plain query strings, newest first, capped at 12, and other
     app.js code calls .toLowerCase() on entries — so that format must NOT
     change. Timestamps live in a sidecar key instead. The sidecar name
     contains "search-history" so mega-core's incognito blocker covers it. */
  const TIMELINE_KEY = "nexus2-search-history-timeline";
  const LEGACY_KEY = "nexus2-search-history";

  function readTimeline() {
    const v = mStore(TIMELINE_KEY, []);
    return Array.isArray(v) ? v.filter((e) => e && typeof e.q === "string" && e.q.trim())
      .map((e) => ({ q: e.q, at: Number(e.at) || null })) : [];
  }
  function readLegacy() {
    let v = [];
    try { v = typeof searchHistory === "function" ? searchHistory() : JSON.parse(localStorage.getItem(LEGACY_KEY) || "[]"); } catch { v = []; }
    if (!Array.isArray(v)) return [];
    return v.map((x) => (typeof x === "string" ? x : (x && (x.q || x.text)) || "")).filter((x) => x && x.trim());
  }
  function recordTimeline(q) {
    if (M.incognito || !q) return;
    const list = readTimeline();
    if (list[0] && list[0].q.toLowerCase() === q.toLowerCase() && Date.now() - (list[0].at || 0) < 1500) return; // double-submit guard
    list.unshift({ q, at: Date.now() });
    mSet(TIMELINE_KEY, list.slice(0, 300));
  }
  /* Wrap saveSearchHistory so every existing caller (submit, lucky, bangs)
     records a timestamp. Also strips our site: OR-group so history stays
     clean, and honours incognito even if mega-core's blocker is absent. */
  safe("wrap-saveSearchHistory", () => {
    if (typeof saveSearchHistory !== "function" || saveSearchHistory.__megaWrapped) return;
    const orig = saveSearchHistory;
    const wrapped = function (q) {
      const clean = stripSiteGroup(String(q || "").trim());
      if (!clean || M.incognito) return;
      orig(clean);
      recordTimeline(clean);
    };
    wrapped.__megaWrapped = true;
    try { saveSearchHistory = wrapped; } catch { try { window.saveSearchHistory = wrapped; } catch {} }
  });

  function mergedHistory() {
    const timed = readTimeline();
    const seen = new Set(timed.map((e) => e.q.toLowerCase()));
    const legacy = readLegacy().filter((q) => !seen.has(q.toLowerCase()))
      .map((q) => ({ q, at: null, legacy: true }));
    return [...timed, ...legacy];
  }
  function deleteHistoryEntry(entry) {
    mSet(TIMELINE_KEY, readTimeline().filter((e) => !(e.q === entry.q && e.at === entry.at)));
    /* Also drop it from the legacy list, or it would resurface as "Earlier". */
    try { localStorage.setItem(LEGACY_KEY, JSON.stringify(readLegacy().filter((q) => q.toLowerCase() !== entry.q.toLowerCase()))); } catch {}
  }
  function dayLabel(at) {
    if (!at) return "Earlier (before timeline)";
    const d = new Date(at), now = new Date();
    const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    return d.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }

  function openTimeline() {
    if (!M.modal) return;
    const body = M.modal("🕘 Search history timeline", `
      <div class="mega-row">
        <input id="megaTlQ" type="search" placeholder="Search your history…" aria-label="Search your history">
        <button type="button" class="btn ghost" id="megaTlClear">Clear all</button>
      </div>
      ${M.incognito ? '<p class="muted small">🕶 Incognito is on — new searches are not being recorded.</p>' : ""}
      <div id="megaTlList"></div>`);
    const listEl = q1("#megaTlList", body);
    let entries = mergedHistory();

    function draw() {
      const needle = q1("#megaTlQ", body).value.trim().toLowerCase();
      const shown = entries.map((e, i) => ({ ...e, i })).filter((e) => !needle || e.q.toLowerCase().includes(needle));
      if (!shown.length) {
        listEl.innerHTML = `<p class="muted">${entries.length ? "No history matches that." : "No searches recorded yet — run a search and it will show up here."}</p>`;
        return;
      }
      let html = "", lastDay = null;
      for (const e of shown) {
        const day = dayLabel(e.at);
        if (day !== lastDay) { html += `<h4 style="margin:14px 0 6px">${escH(day)}</h4>`; lastDay = day; }
        const time = e.at ? new Date(e.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "no time recorded";
        html += `<div class="mega-row" style="margin:4px 0">
          <button type="button" class="btn ghost" data-tl-go="${e.i}" style="flex:1;text-align:left" title="Search again">🔍 ${escH(e.q)}</button>
          <span class="muted small">${escH(time)}</span>
          <button type="button" class="btn ghost" data-tl-del="${e.i}" title="Delete this entry" aria-label="Delete ${escH(e.q)}">✕</button>
        </div>`;
      }
      listEl.innerHTML = html;
    }
    draw();
    q1("#megaTlQ", body).addEventListener("input", draw);
    q1("#megaTlQ", body).focus();
    q1("#megaTlClear", body).onclick = () => {
      try { localStorage.removeItem(TIMELINE_KEY); localStorage.removeItem(LEGACY_KEY); } catch {}
      entries = []; draw(); toast("Search history cleared");
    };
    listEl.addEventListener("click", (ev) => {
      const go = ev.target.closest("[data-tl-go]"), del = ev.target.closest("[data-tl-del]");
      if (del) { deleteHistoryEntry(entries[Number(del.dataset.tlDel)]); entries = mergedHistory(); draw(); return; }
      if (go) {
        const entry = entries[Number(go.dataset.tlGo)];
        if (!entry) return;
        if (M.closeModal) M.closeModal();
        const input = q1("#q");
        if (input) input.value = entry.q;
        if (typeof scrollToId === "function") scrollToId("#search");
        q1("#searchForm")?.requestSubmit();
      }
    });
  }
  safe("timeline-tool", () => {
    if (M.registerTool) M.registerTool("timeline", "🕘 Search history timeline", openTimeline);
    if (M.registerCommand) M.registerCommand("🕘 Search history timeline", openTimeline);
  });

  /* ================= 1: split-screen search toggle ================= */
  safe("split-search", () => {
    const chips = q1(".search-chips");
    const results = q1("#results"), summary = q1("#aiSummaryCard");
    if (!results || !summary) return;
    const btn = document.createElement("button");
    btn.type = "button"; btn.id = "megaSplitSearchBtn";
    btn.className = "g-chip mega-chip"; btn.textContent = "◧ Split results";
    btn.title = "Show results and the AI summary side by side";
    if (chips) chips.appendChild(btn); else results.before(btn);

    let wrap = null, phResults = null, phSummary = null;
    let on = !!mStore("nexus2-mega-split-search", false);

    function syncColumns() {
      if (wrap) wrap.style.gridTemplateColumns = summary.hidden ? "1fr" : "";
    }
    function apply(next, persist) {
      on = !!next;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
      if (persist) mSet("nexus2-mega-split-search", on);
      if (on && !wrap) {
        phSummary = document.createComment("mega-split-summary");
        phResults = document.createComment("mega-split-results");
        summary.before(phSummary); results.before(phResults);
        wrap = document.createElement("div");
        wrap.id = "megaSplitWrap"; wrap.className = "mega-split-search";
        phResults.before(wrap);           // below #searchMsg, where results were
        wrap.append(results, summary);    // results left (1.4fr), summary right (1fr)
        syncColumns();
      } else if (!on && wrap) {
        phSummary.before(summary); phResults.before(results);
        wrap.remove(); phSummary.remove(); phResults.remove();
        wrap = phSummary = phResults = null;
      }
    }
    btn.onclick = () => apply(!on, true);
    /* Collapse to one column while the summary card is hidden/empty. */
    new MutationObserver(syncColumns).observe(summary, { attributes: true, attributeFilter: ["hidden"] });
    apply(on, false);
    if (M.registerCommand) M.registerCommand("◧ Split-screen search (results + AI summary)", () => apply(!on, true));
  });

  /* ================= 3: site-specific crawler toggles ================= */
  safe("crawler-toggles", () => {
    const host = q1(".search-modifiers") || q1(".search-chips");
    const active = new Set((mStore("nexus2-mega-crawlers", []) || []).filter((k) => CRAWLERS[k]));
    if (host) {
      for (const [key, c] of Object.entries(CRAWLERS)) {
        const chip = document.createElement("button");
        chip.type = "button"; chip.className = "g-chip mega-chip";
        chip.dataset.megaCrawler = key; chip.textContent = c.label;
        chip.title = "Only search: " + c.domains.join(", ");
        const sync = () => { chip.classList.toggle("active", active.has(key)); chip.setAttribute("aria-pressed", String(active.has(key))); };
        sync();
        chip.onclick = () => {
          active.has(key) ? active.delete(key) : active.add(key);
          mSet("nexus2-mega-crawlers", [...active]); sync();
          toast(active.has(key) ? `Searching only ${c.domains.join(", ")}` : `${c.label} off`);
        };
        host.appendChild(chip);
      }
    }
    /* Capture on document so this runs before app.js's form submit handlers
       (a capture listener on the form itself is target-phase, order unsure).
       The input is restored in the bubble phase of the same dispatch, after
       app.js has read it; history is cleaned by the saveSearchHistory wrap. */
    document.addEventListener("submit", (e) => {
      if (!e.target || e.target.id !== "searchForm" || !active.size) return;
      const input = q1("#q"); if (!input) return;
      const q = input.value.trim();
      if (!q || /^[!/]/.test(q) || /\bsite:/i.test(q)) return;
      const domains = [...new Set([...active].flatMap((k) => CRAWLERS[k].domains))];
      const rewritten = `${q} (${domains.map((d) => "site:" + d).join(" OR ")})`;
      input.value = rewritten;
      const restore = () => { if (input.value === rewritten) input.value = q; };
      document.addEventListener("submit", restore, { once: true }); // bubble: after form handlers
      setTimeout(restore, 60); // fallback if dispatch is interrupted
    }, true);
  });

  /* ================= 4: follow-up threading ("Ask AI about this") ================= */
  safe("ask-ai", () => {
    const results = q1("#results");
    if (!results) return;
    let threadContext = "";

    function threadChip() {
      let chip = q1("#megaThreadChip");
      if (chip) return chip;
      const form = q1("#aiForm"); if (!form) return null;
      chip = document.createElement("div");
      chip.id = "megaThreadChip"; chip.className = "mega-row"; chip.hidden = true;
      const label = document.createElement("span"); label.className = "mega-chip"; label.id = "megaThreadLabel";
      const clear = document.createElement("button");
      clear.type = "button"; clear.className = "btn ghost"; clear.textContent = "✕ Clear thread";
      clear.onclick = () => {
        chip.hidden = true;
        const input = q1("#aiInput");
        if (input && threadContext && input.value.startsWith(threadContext)) input.value = "";
        threadContext = "";
      };
      chip.append(label, clear);
      form.before(chip);
      return chip;
    }

    function decorate() {
      qa(".result", results).forEach((r) => {
        if (r.dataset.megaAsk) return;
        r.dataset.megaAsk = "1";
        const row = document.createElement("div"); row.className = "mega-row";
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn ghost mega-ask-ai"; b.textContent = "💬 Ask AI about this";
        row.appendChild(b); r.appendChild(row);
      });
    }
    decorate();
    new MutationObserver(decorate).observe(results, { childList: true });

    results.addEventListener("click", (e) => {
      const b = e.target.closest(".mega-ask-ai"); if (!b) return;
      const r = b.closest(".result"); if (!r) return;
      const a = q1("a[href]", r);
      const title = (a ? a.textContent : r.textContent).trim().replace(/\s+/g, " ").slice(0, 200);
      const url = a ? (a.dataset.pageUrl || a.href) : "";
      const snippet = (q1("p", r)?.textContent || "").trim().replace(/\s+/g, " ").slice(0, 500);
      threadContext = `About this search result:\nTitle: ${title}\nURL: ${url}\nSnippet: ${snippet}\n\nMy question: `;
      const chip = threadChip();
      if (chip) { q1("#megaThreadLabel", chip).textContent = "💬 Thread: " + (title || url); chip.hidden = false; }
      const input = q1("#aiInput");
      if (input) input.value = threadContext;
      if (typeof scrollToId === "function") scrollToId("#ai");
      setTimeout(() => { if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } }, 400);
    });
  });

  /* ================= 6: quick-copy code snippets =================
     Runs (debounced) on #chat + #aiSummaryCard. Code fences in AI bubbles /
     the summary are rebuilt with textContent only, so markup in the code is
     never interpreted. Existing <pre> blocks get wrapped too. */
  function copyCode(text, btn) {
    if (typeof copyText === "function") { copyText(text, btn); toast("Code copied"); return; }
    navigator.clipboard?.writeText(text).then(() => {
      const old = btn.textContent; btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = old; }, 900); toast("Code copied");
    }).catch(() => toast("Copy failed — select the code manually"));
  }
  function wrapPre(pre) {
    if (pre.closest(".mega-code")) return;
    const box = document.createElement("div"); box.className = "mega-code";
    pre.before(box); box.appendChild(pre);
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn ghost mega-copy"; b.textContent = "Copy";
    b.onclick = () => copyCode(pre.textContent, b);
    box.appendChild(b);
  }
  function renderFences(el, breaksForNewlines) {
    const text = el.textContent;
    if (!/```[\s\S]*?```/.test(text)) return false;      // no complete fence (yet, while streaming)
    if (el.dataset.megaCodeHash === hash(text)) return false;
    el.dataset.megaCodeHash = hash(text);
    const frag = document.createDocumentFragment();
    const re = /```[^\n`]*\n?([\s\S]*?)```/g;
    let last = 0, m;
    const addPlain = (s) => {
      if (!s) return;
      if (!breaksForNewlines) { frag.appendChild(document.createTextNode(s)); return; }
      s.split("\n").forEach((line, i) => { if (i) frag.appendChild(document.createElement("br")); frag.appendChild(document.createTextNode(line)); });
    };
    while ((m = re.exec(text))) {
      addPlain(text.slice(last, m.index));
      const box = document.createElement("div"); box.className = "mega-code";
      const pre = document.createElement("pre"); pre.className = "mega-pre";
      const code = document.createElement("code"); code.textContent = m[1].replace(/\n$/, "");
      pre.appendChild(code);
      const b = document.createElement("button");
      b.type = "button"; b.className = "btn ghost mega-copy"; b.textContent = "Copy";
      b.onclick = () => copyCode(code.textContent, b);
      box.append(pre, b); frag.appendChild(box);
      last = m.index + m[0].length;
    }
    addPlain(text.slice(last));
    el.replaceChildren(frag);
    return true;
  }
  function processCode(root) {
    if (!root) return;
    if (root.id === "chat") qa(".bubble.ai", root).forEach((el) => { if (el.textContent !== "Thinking…") renderFences(el, false); });
    if (root.id === "aiSummaryCard") { const body = q1(".instant-body", root); if (body) renderFences(body, true); }
    qa("pre", root).forEach(wrapPre);
  }
  safe("code-copy", () => {
    for (const id of ["#chat", "#aiSummaryCard"]) {
      const root = q1(id); if (!root) continue;
      processCode(root);
      let timer = null;
      /* Debounced: AI replies stream in chunk by chunk, and app.js rewrites
         the bubble's textContent each chunk, so wait for a pause. */
      new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => processCode(root), 250); })
        .observe(root, { childList: true, subtree: true, characterData: true });
    }
  });

  /* ================= 5: citation highlighter ================= */
  safe("citations", () => {
    const card = q1("#aiSummaryCard");
    if (!card) return;
    const STOP = new Set("the a an and or of to in is are was were be been for on with as at by from that this it its their they he she we you not but has have had will would can could should may might than then there these those into over under about after before more most other some such only also just".split(" "));
    const words = (s) => new Set(String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

    function bestResult(sentence) {
      const sw = words(sentence);
      let best = null, bestScore = 0;
      qa("#results .result").forEach((r) => {
        const titleW = words(q1("a", r)?.textContent || "");
        const bodyW = words(r.textContent);
        let score = 0;
        sw.forEach((w) => { if (titleW.has(w)) score += 2; else if (bodyW.has(w)) score += 1; });
        if (score > bestScore) { bestScore = score; best = r; }
      });
      return bestScore > 0 ? best : null;
    }
    function resultInfo(r) {
      const a = q1("a[href]", r);
      let domain = (q1(".muted", r)?.textContent || "").trim();
      if (!domain && a) { try { domain = new URL(a.href).hostname.replace(/^www\./, ""); } catch {} }
      return { a, domain, title: a ? a.textContent.trim() : domain, url: a ? (a.dataset.viewUrl || a.href) : "" };
    }
    function domainLabel() {
      let el = q1("#megaCiteDomain", card);
      if (!el) {
        el = document.createElement("div");
        el.id = "megaCiteDomain"; el.className = "muted small"; el.style.marginTop = "8px";
        card.appendChild(el);
      }
      return el;
    }
    function clearHl() {
      qa("#results .result.mega-hl").forEach((r) => r.classList.remove("mega-hl"));
      qa(".mega-cite.hl", card).forEach((s) => s.classList.remove("hl"));
      const el = q1("#megaCiteDomain", card); if (el) el.textContent = "";
    }

    let processing = false;
    function processSummary() {
      if (processing) return;
      const body = q1(".instant-body", card);
      if (!body || card.hidden) return;
      const text = body.textContent.trim();
      if (!text || text === "Thinking…" || /^(no summary|ai not configured)/i.test(text)) return;
      if (body.dataset.megaCiteHash === hash(text)) return;
      processing = true;
      try {
        const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) => (n.parentElement && n.parentElement.closest("pre, code, .mega-code, .mega-cite, a, button"))
            ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
        });
        const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
        for (const node of nodes) {
          const parts = node.textContent.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [];
          if (!parts.some((p) => p.trim().split(/\s+/).length >= 4)) continue;
          const frag = document.createDocumentFragment();
          for (const part of parts) {
            if (part.trim().split(/\s+/).length >= 4) {
              const span = document.createElement("span");
              span.className = "mega-cite"; span.tabIndex = 0; span.textContent = part;
              frag.appendChild(span);
            } else frag.appendChild(document.createTextNode(part));
          }
          node.replaceWith(frag);
        }
        body.dataset.megaCiteHash = hash(body.textContent.trim());
      } finally { processing = false; }
    }
    processSummary();
    new MutationObserver(() => processSummary()).observe(card, { childList: true, subtree: true });

    function highlight(span) {
      clearHl();
      span.classList.add("hl");
      const best = bestResult(span.textContent);
      if (!best) { span.title = "No matching result on this page"; domainLabel().textContent = "🔎 No matching result for that sentence."; return null; }
      const info = resultInfo(best);
      best.classList.add("mega-hl");
      span.title = `Source: ${info.domain} — click to open`;
      domainLabel().textContent = `🔎 Best match: ${info.domain} — click the sentence to open it.`;
      return { best, info };
    }
    card.addEventListener("mouseover", (e) => { const s = e.target.closest(".mega-cite"); if (s) highlight(s); });
    card.addEventListener("focusin", (e) => { const s = e.target.closest(".mega-cite"); if (s) highlight(s); });
    card.addEventListener("mouseleave", clearHl);
    card.addEventListener("click", (e) => {
      const s = e.target.closest(".mega-cite"); if (!s) return;
      const hit = highlight(s);
      if (hit && hit.info.url && typeof openViewer === "function") openViewer(hit.info.url, hit.info.title);
      else if (!hit) toast("No matching result to open");
    });
    card.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const s = e.target.closest(".mega-cite"); if (!s) return;
      const hit = highlight(s);
      if (hit && hit.info.url && typeof openViewer === "function") openViewer(hit.info.url, hit.info.title);
    });
  });

  /* ================= 7: I'm Feeling Lucky Roulette ================= */
  safe("roulette", () => {
    const lucky = q1("#luckyBtn");
    if (!lucky) return;
    let btn = q1("#megaRouletteBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button"; btn.id = "megaRouletteBtn"; btn.className = "g-btn";
      btn.textContent = "🎰 Roulette";
      btn.title = "Spin for a random Nexus tool, game, or section";
      lucky.after(btn);
    }

    function pool() {
      const items = [], seen = new Set();
      const add = (label, launch) => { if (label && !seen.has(label)) { seen.add(label); items.push({ label, launch }); } };
      /* Mega tools (includes tools registered by modules loaded after us,
         because the pool is built at click time). */
      try {
        if (M.tools && typeof M.tools.forEach === "function") {
          M.tools.forEach((t, id) => add(t.label, () => { if (M.openTool) M.openTool(id); else if (t.fn) t.fn(); }));
        }
      } catch {}
      add("🏎 Racing game", () => { location.href = "/game"; });
      add("🛠 Tools page", () => { location.href = "/tools"; });
      if (q1("#doodleNext")) add("🎲 Next doodle", () => {
        if (typeof nextDoodle === "function") nextDoodle(); else q1("#doodleNext").click();
        if (typeof scrollToId === "function") scrollToId("#search");
      });
      if (q1("#terminalModal")) add("⌨ Terminal", () => {
        if (typeof openTerminal === "function") openTerminal();
        else { q1("#terminalModal").hidden = false; setTimeout(() => q1("#terminalIn")?.focus(), 30); }
      });
      if (q1("#weekendGames")) add("🎮 Mini-games", () => q1("#weekendGames").click());
      try {
        if (typeof OS_TOOLS !== "undefined" && Array.isArray(OS_TOOLS) && typeof openOs === "function") {
          OS_TOOLS.forEach(([id, label]) => add(label, () => openOs(id)));
        }
      } catch {}
      [["#search", "🔍 Search"], ["#discover", "📰 Discover"], ["#media", "▶ Media"],
       ["#dashboard", "☀ Dashboard"], ["#ai", "✦ Nexus AI"]].forEach(([sel, label]) => {
        if (q1(sel)) add(label, () => { if (typeof scrollToId === "function") scrollToId(sel); });
      });
      return items;
    }

    let spinning = false;
    function spin() {
      if (spinning) return;
      const items = pool();
      if (!items.length) { toast("Roulette has nothing to pick yet"); return; }
      spinning = true; btn.disabled = true;
      const winner = items[Math.floor(Math.random() * items.length)];
      let step = 0;
      const total = 16;
      (function tick() {
        step++;
        if (step < total) {
          btn.textContent = "🎰 " + items[Math.floor(Math.random() * items.length)].label;
          setTimeout(tick, 55 + step * 14); // slows down as it lands
          return;
        }
        btn.textContent = "🎉 " + winner.label;
        toast("🎰 Roulette picked: " + winner.label);
        setTimeout(() => {
          btn.textContent = "🎰 Roulette"; btn.disabled = false; spinning = false;
          try { winner.launch(); } catch (e) { toast("That pick could not launch"); }
        }, 450);
      })();
    }
    btn.onclick = spin;
    if (M.registerCommand) M.registerCommand("🎰 I'm Feeling Lucky Roulette", spin);
  });
})();

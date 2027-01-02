"use strict";
/* Nexus 2.0 Mega AI: one Nexus AI with a Default/Gemini/OpenAI/Muse/Groq model
   dropdown (signed-in; guests stay on Default), persona switcher, memory
   vault, prompt library, file drop,
   auto-titled saved chats, MD export, stats, paced reveal + slow TTS.
   Loaded after app.js + mega-core.js. Reuses globals $, esc, bubble,
   history, copyText and window.Mega. */
(function () {
  const Mega = window.Mega;
  const chatEl = $("#chat"), formEl = $("#aiForm"), inputEl = $("#aiInput");
  /* Fail safe: if core pieces are missing, leave app.js's handler in charge. */
  if (!Mega || !chatEl || !formEl || !inputEl || typeof bubble !== "function" || typeof history === "undefined") return;
  const q = (s, r) => (r || document).querySelector(s);

  const PERSONAS = ["default", "coder", "summarizer", "tutor", "hacker"];
  /* Persona system prompts, only needed for Local AI mode (server applies its own). */
  const PERSONA_PROMPTS = {
    coder: "You are an expert programmer. Give correct, idiomatic code with brief explanations.",
    summarizer: "You summarize concisely: key points first, no fluff.",
    tutor: "You are a patient tutor. Explain step by step and check understanding.",
    hacker: "You are a security-minded hacker assistant. Think in exploits, defenses and terminal commands; stay legal and defensive.",
  };
  const FILE_EXTS = [".txt", ".json", ".csv", ".js"];
  const FILE_CAP = 60000;
  const BUILTIN_PROMPTS = [
    ["Fix my code", "Fix this code and explain what was wrong:\n\n[paste code]"],
    ["Summarize article", "Summarize this article in 5 bullet points, then one sentence on why it matters:\n\n[paste article]"],
    ["Explain simply", "Explain [topic] simply, like I'm 12, with one real-world analogy."],
    ["Write email", "Write a polite, concise email about [subject] to [person]. Tone: [friendly/professional]."],
    ["Debug", "Debug this. Here is the error:\n[error message]\n\nAnd the code:\n[paste code]\n\nFind the root cause and give the fix."],
    ["Brainstorm", "Brainstorm 10 creative ideas for [topic]. Mix safe ideas with wild ones, one line each."],
    ["Translate", "Translate this into [language], keeping the tone natural:\n\n[paste text]"],
    ["Study quiz", "Quiz me on [topic]: ask one question at a time, wait for my answer, then tell me if I was right and explain."],
  ];

  let busy = false;
  let activeStop = null; /* stops stream + reveal + speech for the live reply */
  let chatGen = 0; /* bumped on clear/load so a late reply can't resurrect */
  /* Shared with app.js's speak-replies observer: while busy it must not read
     a partial paced reveal aloud; suppress holds text the user stopped. */
  window.NexusAiSpeech = { busy: false, suppress: "" };
  let pendingFiles = []; /* {name, content, truncated} */
  let currentChatId = null;

  /* ---------- small helpers ---------- */
  const localAi = () => Mega.store("nexus2-localai", {}) || {};
  function memoryFacts() {
    const v = Mega.store("nexus2-ai-memory", []);
    return Array.isArray(v) ? v.filter((f) => typeof f === "string" && f.trim()) : [];
  }
  function addMemory(fact) {
    const clean = String(fact || "").trim().replace(/\s+/g, " ");
    if (!clean) return false;
    const facts = memoryFacts();
    if (facts.some((f) => f.toLowerCase() === clean.toLowerCase())) return false;
    facts.push(clean);
    Mega.setStore("nexus2-ai-memory", facts.slice(-100));
    return true;
  }
  function autoTitle(text) {
    let t = String(text || "").replace(/```[\s\S]*?```/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/\s+/g, " ").trim();
    const fillers = [
      /^(hey|hi|hello)( nexus( ai)?)?[,! ]+/i,
      /^please[, ]+/i,
      /^(can|could|would) you( please)? /i,
      /^i (want|need)( you)? to /i,
      /^help me( to)? /i,
      /^(tell|show|give) me( about)? /i,
      /^i('m| am) wondering( if)? /i,
      /^question[: ]+/i,
    ];
    let changed = true;
    while (changed) { changed = false; for (const f of fillers) { const n = t.replace(f, ""); if (n !== t) { t = n.trim(); changed = true; } } }
    t = t.replace(/[?.!]+$/, "").trim();
    const small = new Set(["a", "an", "the", "and", "or", "of", "to", "in", "for", "on", "with", "is", "are"]);
    const words = t.split(" ").filter(Boolean).slice(0, 8).map((w, i) => {
      if (w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w)) return w; /* keep NVDA, AI… */
      if (/[a-z][A-Z]/.test(w)) return w; /* keep camelCase */
      const lower = w.toLowerCase();
      return i > 0 && small.has(lower) ? lower : lower.charAt(0).toUpperCase() + lower.slice(1);
    });
    return words.join(" ") || "New Chat";
  }
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "chat";

  /* ---------- markdown-lite (escape first, then fences/bold/bullets) ---------- */
  function inlineMd(s) {
    return esc(s)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  function textMd(s) {
    return s.split("\n").map((line) => {
      const h = line.match(/^#{1,3}\s+(.*)$/);
      if (h) return "<strong>" + inlineMd(h[1]) + "</strong>";
      const b = line.match(/^\s*[-*•]\s+(.*)$/);
      if (b) return "• " + inlineMd(b[1]);
      return inlineMd(line);
    }).join("<br>");
  }
  function renderMd(text) {
    const s = String(text || "");
    const re = /```([\w+-]*)\n?([\s\S]*?)(?:```|$)/g;
    let out = "", last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) out += textMd(s.slice(last, m.index));
      const code = m[2].replace(/\n$/, "");
      out += `<div class="mega-code"><button type="button" class="btn ghost mega-copy" data-copy-code>Copy</button>` +
        `<pre style="overflow:auto;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:10px;white-space:pre-wrap">${esc(code)}</pre></div>`;
      last = m.index + m[0].length;
      if (!m[0].endsWith("```")) break; /* unclosed fence while streaming */
    }
    if (last < s.length) out += textMd(s.slice(last));
    return out;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy-code]");
    if (b && typeof copyText === "function") copyText(b.parentElement.querySelector("pre")?.textContent || "", b);
  });

  /* ---------- streaming (server /api/ai or Local AI) ---------- */
  async function readNdjson(res, extract, onToken) {
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "", acc = "";
    const handle = (line) => {
      if (!line.trim()) return;
      let o; try { o = JSON.parse(line); } catch { return; }
      if (o.error) throw new Error(typeof o.error === "string" ? o.error : o.error.message || "AI failed.");
      if (o.model) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), model: o.model, task: o.task };
      if (o.sources) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), sources: o.sources };
      if (o.intelligence) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), intelligence: o.intelligence, models: o.models };
      if (o.notice) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), notice: o.notice };
      if (o.fallbackFrom) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), fallbackFrom: o.fallbackFrom };
      if (o.fallbackCode) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), fallbackCode: o.fallbackCode };
      if (o.fallbackNotice) window.__nexusAiMeta = { ...(window.__nexusAiMeta || {}), fallbackNotice: o.fallbackNotice };
      const tok = extract(o);
      if (tok) { acc += tok; if (onToken) onToken(tok, acc); }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() || "";
      lines.forEach(handle);
    }
    handle(buf);
    return acc;
  }
  async function streamChat({ messages, persona, model, signal, onToken }) {
    const local = localAi();
    const agentMode = model === "nexus-agent";
    const selectedModel = /^(gemini|openai|muse|groq):.+/.test(String(model || "")) ? String(model) : "";
    if (local.enabled && !selectedModel) {
      const base = String(local.url || "http://localhost:11434").replace(/\/+$/, "");
      const localModel = String(local.model || "").trim();
      if (!localModel) throw new Error("Local AI is on but no local model name is set — add one in Mega \u2192 Security, or turn Local AI off.");
      let msgs = messages.map((m) => ({ ...m }));
      if (persona && persona !== "default" && PERSONA_PROMPTS[persona]) {
        if (msgs[0]?.role === "system") msgs[0].content = PERSONA_PROMPTS[persona] + "\n\n" + msgs[0].content;
        else msgs.unshift({ role: "system", content: PERSONA_PROMPTS[persona] });
      }
      let res;
      try {
        res = await fetch(base + "/api/chat", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal,
          body: JSON.stringify({ model: localModel, messages: msgs, stream: true }),
        });
      } catch (e) {
        if (e && e.name === "AbortError") throw e;
        throw new Error(`Could not reach your Local AI at ${base}. Is it running, and does it allow this site's origin? (Or turn off Local AI in Mega \u2192 Security.)`);
      }
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || `Local AI HTTP ${res.status} \u2014 is your local model downloaded?`); }
      return readNdjson(res, (o) => o.message?.content || "", onToken);
    }
    /* One Nexus AI: Default lets the server choose; a picked model is sent
       exactly as gemini:MODEL, openai:MODEL, muse:MODEL or groq:MODEL. Guests are
       stripped back to Default by the server. */
    window.__nexusAiMeta = {};
    const res = await fetch("/api/ai", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal,
      body: JSON.stringify({ messages, persona, ...(selectedModel ? { model: selectedModel } : {}),
        ...(agentMode ? { instructions: "Nexus Agent mode: act as an agent. Start with a short numbered plan, work through the steps in order, show file/code changes as clear diffs or snippets, ask approval before destructive changes, and end with a checklist (done / needs approval / left for user). Never claim you controlled the user's PC or accounts." } : {}),
        live_search: (() => { try { return localStorage.getItem("nexus2-live-search") === "1"; } catch { return false; } })(),
        memory: Mega.incognito ? [] : memoryFacts(),
        intelligence: agentMode ? "super" : (() => { try { return localStorage.getItem("nexus2-intelligence") || "auto"; } catch { return "auto"; } })() }),
    });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || `AI failed (HTTP ${res.status}).`); }
    return readNdjson(res, (o) => o.content || "", onToken);
  }
  function withMemory(messages) {
    /* Memory travels in the dedicated memory field; the server adds it.
       Client system messages are stripped server-side by design. */
    return messages.map((m) => ({ ...m })).filter((m) => m.role !== "system");
  }
  function statsLine(el, text, elapsedMs, label) {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const secs = Math.max(elapsedMs, 1) / 1000;
    const d = document.createElement("div");
    d.className = "muted small";
    d.style.cssText = "align-self:flex-start;margin:-4px 0 2px 6px";
    d.textContent = `⏱ ${Math.round(elapsedMs)}ms · ${words} words · ${(words / secs).toFixed(1)} words/sec · ~${Math.ceil(text.length / 4)} tokens` +
      (label ? ` · ${label}` : "");
    el.after(d);
    return d;
  }

  /* ---------- controls bar ---------- */
  const prefs = Mega.store("nexus2-ai-prefs", {}) || {};
  const bar = document.createElement("div");
  bar.id = "megaAiBar";
  bar.className = "mega-row";
  bar.style.cssText = "margin:0 0 10px";
  const selStyle = "background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:8px;max-width:100%";
  bar.innerHTML =
    `<select id="megaAiModel" title="Nexus AI model — Default lets Nexus choose. Sign in to pick any Gemini, OpenAI, Muse or Groq model your keys can access." aria-label="Nexus AI model" style="${selStyle};flex:1 1 100%;width:100%"><option value="">Default — Nexus AI auto (loading models…)</option></select>` +
    `<button type="button" class="btn ghost" id="megaAiModelsRefresh" title="Refresh Gemini, OpenAI, Muse and Groq model lists">↻ Models</button>` +
    `<span id="megaAiModelStatus" class="muted small" role="status"></span>` +
    `<select id="megaAiPersona" title="AI persona" aria-label="AI persona" style="${selStyle};width:auto;flex:0 1 190px">${PERSONAS.map((p) => `<option value="${p}">Persona: ${p.charAt(0).toUpperCase() + p.slice(1)}</option>`).join("")}</select>` +
    `<label class="muted small" title="How fast Nexus AI speaks replies aloud">Voice <input type="range" id="megaAiTtsRate" min="0.6" max="1.2" step="0.05" value="0.85" style="width:90px;vertical-align:middle"> <span id="megaAiTtsRateVal">0.85×</span></label>` +
    `<label class="muted small" title="How fast reply text appears">⌨ Text <select id="megaAiReveal" style="${selStyle}"><option value="slow">Slow</option><option value="normal" selected>Normal</option><option value="fast">Fast</option></select></label>` +
    `<button type="button" class="btn ghost" data-ai-act="stop" id="megaAiStop" hidden>⏹ Stop</button>` +
    `<label class="muted small" title="Fetch live web results and cite sources"><input type="checkbox" id="megaAiLive" style="width:auto"> Live search</label>` +
    `<label class="muted small" title="Nexus AI intelligence level: Auto picks by question difficulty. Mega = multi-model ensemble + judge. Super = plan, research, reflect, verify. Strongest free models combined."><select id="megaAiIntel" style="${selStyle}"><option value="auto">Auto intelligence</option><option value="normal">Normal</option><option value="mega">Mega Intelligence</option><option value="super">Super Intelligence</option></select></label>` +
    `<button type="button" class="btn ghost" data-ai-act="memory">Memory</button>` +
    `<button type="button" class="btn ghost" data-ai-act="prompts">Prompts</button>` +
    `<button type="button" class="btn ghost" data-ai-act="chats">Chats</button>` +
    `<button type="button" class="btn ghost" data-ai-act="file" title="Attach a .txt/.json/.csv/.js file (or drag one onto the chat)">File</button>` +
    `<button type="button" class="btn ghost" data-ai-act="export">⬇ Export MD</button>` +
    `<button type="button" class="btn ghost" data-ai-act="clear">Clear chat</button>` +
    `<span id="megaAiLocal" class="muted small"></span>` +
    `<input type="file" id="megaAiFile" accept=".txt,.json,.csv,.js,text/plain,application/json,text/csv,text/javascript" multiple hidden>`;
  chatEl.before(bar);
  const chipsEl = document.createElement("div");
  chipsEl.id = "megaAiChips";
  chipsEl.className = "mega-row";
  chipsEl.style.cssText = "margin:0 0 8px";
  chipsEl.hidden = true;
  chatEl.before(chipsEl);

  const modelSel = q("#megaAiModel", bar);
  const modelStatus = q("#megaAiModelStatus", bar);
  const personaSel = q("#megaAiPersona", bar);
  const ttsRateEl = q("#megaAiTtsRate", bar), revealSel = q("#megaAiReveal", bar);
  const REVEAL_CPS = { slow: 22, normal: 40, fast: 100 }; /* chars/sec, paced reveal */
  const clampRate = (v) => Math.min(1.2, Math.max(0.6, Number(v) || 0.85));
  if (PERSONAS.includes(prefs.persona)) personaSel.value = prefs.persona;
  ttsRateEl.value = String(clampRate(prefs.ttsRate));
  if (REVEAL_CPS[prefs.reveal]) revealSel.value = prefs.reveal;
  const paintRate = () => { q("#megaAiTtsRateVal", bar).textContent = clampRate(ttsRateEl.value).toFixed(2) + "×"; };
  paintRate();
  const AGENT_MODEL = "nexus-agent";
  const validModel = (v) => v === AGENT_MODEL || /^(gemini|openai|muse|groq):.+/.test(String(v || "")) ? String(v) : "";
  const PROVIDER_LABELS = { gemini: "Gemini", openai: "OpenAI", muse: "Muse", groq: "Groq" };
  const modelLabel = (v) => !v ? "Default" : v === AGENT_MODEL ? "Nexus Agent"
    : `${PROVIDER_LABELS[v.slice(0, v.indexOf(":"))] || v.slice(0, v.indexOf(":"))} · ${v.slice(v.indexOf(":") + 1)}`;
  let savedModel = validModel(prefs.model);
  /* Saving unrelated prefs must never wipe the saved model while the
     catalog is still loading or this is a guest session. Only an explicit
     picker change (which sets savedModel first) rewrites it. */
  const savePrefs = () => Mega.setStore("nexus2-ai-prefs",
    { persona: personaSel.value, model: validModel(modelSel.value) || savedModel, ttsRate: clampRate(ttsRateEl.value), reveal: revealSel.value });
  if (savedModel && ![...modelSel.options].some((o) => o.value === savedModel)) {
    const opt = document.createElement("option");
    opt.value = savedModel; opt.textContent = modelLabel(savedModel);
    modelSel.appendChild(opt);
  }
  if (savedModel) modelSel.value = savedModel;
  modelStatus.textContent = "AI: " + modelLabel(savedModel) + " · loading models from your API keys…";

  /* Dynamic model catalog: /api/ai/models returns Default only for guests;
     signed-in users get every accessible Gemini/OpenAI/Muse model (non-chat ones
     visible but disabled) plus configured Groq chat models, grouped. */
  let modelCatalogAt = 0;
  let modelCatalogLoading = null;
  function renderModelCatalog(data) {
    const groups = Array.isArray(data?.groups) ? data.groups : [];
    modelSel.innerHTML = "";
    const agentGroup = document.createElement("optgroup");
    agentGroup.label = "Nexus Agent — agent mode";
    const agentOpt = document.createElement("option");
    agentOpt.value = AGENT_MODEL;
    agentOpt.textContent = data?.canSelect
      ? "Nexus Agent — plan · steps · tools · files"
      : "Nexus Agent — guest limited (plan · steps)";
    agentGroup.appendChild(agentOpt);
    let agentInserted = false;
    for (const group of groups) {
      const models = Array.isArray(group.models) ? group.models : [];
      if (group.id === "default") {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Default — Nexus AI auto";
        modelSel.appendChild(opt);
        if (!agentInserted) { modelSel.appendChild(agentGroup); agentInserted = true; }
        continue;
      }
      const og = document.createElement("optgroup");
      const chatCount = models.filter((m) => m.chat).length;
      og.label = !group.configured
        ? `${group.label} — not configured (add API key in Render)`
        : models.length
          ? `${group.label} — ${chatCount} chat / ${models.length} total · key added ✓` +
            (data?.canSelect ? "" : " · sign in to pick") +
            (group.error ? " · list issue, tap ↻ Models" : "")
          : `${group.label} — key added, no models returned · tap ↻ Models`;
      if (!models.length) {
        const opt = document.createElement("option");
        opt.value = ""; opt.disabled = true;
        opt.textContent = group.error || `${group.label} models unavailable`;
        og.appendChild(opt);
      }
      for (const m of models) {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.label || m.id;
        opt.disabled = !m.chat || !data?.canSelect;
        opt.title = !m.chat ? (m.disabledReason || "From your key, but not a chat model in Nexus")
          : m.agent ? "Google managed agent — runs through the Interactions API"
          : !data?.canSelect ? "From the owner's Render API key — sign in to pick this model"
          : modelLabel(m.id);
        og.appendChild(opt);
      }
      modelSel.appendChild(og);
    }
    if (!agentInserted) modelSel.insertBefore(agentGroup, modelSel.firstChild ? modelSel.firstChild.nextSibling : null);
    if (!modelSel.options.length) {
      const opt = document.createElement("option");
      opt.value = ""; opt.textContent = "Default — Nexus AI auto";
      modelSel.appendChild(opt);
    }
    /* Restore saved choice if selectable; guest/unavailable falls back to
       Default for sending without wiping the saved preference. */
    const available = [...modelSel.options].some((o) => o.value === savedModel && !o.disabled);
    modelSel.value = available ? savedModel : "";
    modelSel.disabled = false; /* guests can open it: Default + Agent work, provider models show disabled */
    const counts = groups.filter((g) => g.id !== "default")
      .map((g) => g.configured
        ? `${g.label} ${(g.models || []).filter((m) => m.chat).length}/${(g.models || []).length}`
        : `${g.label} not configured`).join(" · ");
    modelStatus.textContent = "AI: " + modelLabel(modelSel.value) +
      (data?.canSelect ? "" : " · sign in to pick GPT / Gemini / Muse / Groq") +
      (counts ? " · " + counts : "");
  }
  async function loadModelCatalog(force = false) {
    if (modelCatalogLoading) return modelCatalogLoading;
    modelStatus.textContent = "Loading models…";
    modelCatalogLoading = (async () => {
      try {
        const res = await fetch("/api/ai/models" + (force ? "?refresh=1" : ""),
          { credentials: "same-origin", cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Model list failed (HTTP ${res.status})`);
        modelCatalogAt = Date.now();
        renderModelCatalog(data);
        if (force) Mega.toast(`Models refreshed from your API keys: ${data.counts?.chat ?? "?"} chat / ${data.counts?.total ?? "?"} total`);
        return data;
      } catch (e) {
        renderModelCatalog({ canSelect: false, groups: [{ id: "default", label: "Default",
          models: [{ id: "", label: "Default — Nexus AI auto", chat: true }] }] });
        modelStatus.textContent = "AI: " + modelLabel(modelSel.value) +
          " · model list unavailable — tap ↻ Models. " + (e.message || "");
        return null;
      } finally { modelCatalogLoading = null; }
    })();
    return modelCatalogLoading;
  }
  modelSel.onchange = () => {
    savedModel = validModel(modelSel.value);
    savePrefs();
    modelStatus.textContent = "AI: " + modelLabel(savedModel) + " — applies to your next message";
    Mega.toast(savedModel === AGENT_MODEL ? "Nexus Agent mode on — plan · steps · tools · files"
      : `AI changed: ${modelLabel(savedModel)} — applies to your next message`);
  };
  q("#megaAiModelsRefresh", bar).onclick = () => loadModelCatalog(true);
  modelSel.addEventListener("focus", () => {
    if (Date.now() - modelCatalogAt > 5 * 60000) loadModelCatalog(false);
  });
  loadModelCatalog(false);
  const liveToggle = q("#megaAiLive", bar);
  if (liveToggle) {
    try { liveToggle.checked = localStorage.getItem("nexus2-live-search") === "1"; } catch {}
    liveToggle.onchange = () => { try { localStorage.setItem("nexus2-live-search", liveToggle.checked ? "1" : "0"); } catch {} };
  }
  const intelSel = q("#megaAiIntel", bar);
  if (intelSel) {
    try { intelSel.value = localStorage.getItem("nexus2-intelligence") || "auto"; } catch {}
    intelSel.onchange = () => { try { localStorage.setItem("nexus2-intelligence", intelSel.value); } catch {} };
  }
  personaSel.onchange = savePrefs;
  revealSel.onchange = savePrefs;
  ttsRateEl.addEventListener("input", () => { paintRate(); savePrefs(); });
  /* app.js's speak-replies observer reads the live rate from here. */
  window.NexusAiTtsRate = () => clampRate(ttsRateEl.value);
  function refreshLocalBadge() {
    const local = localAi();
    q("#megaAiLocal", bar).textContent = local.enabled ? "Local AI" : "";
  }
  refreshLocalBadge();
  window.addEventListener("focus", refreshLocalBadge);
  setInterval(refreshLocalBadge, 5000);
  inputEl.removeAttribute("required"); /* allow sending with only a file attached */
  inputEl.placeholder = "Message Nexus AI… (/prompts for templates, drop a file to analyze)";

  /* ---------- file drop / picker ---------- */
  function renderChips() {
    chipsEl.hidden = !pendingFiles.length;
    chipsEl.innerHTML = pendingFiles.map((f, i) =>
      `<span class="mega-chip">${esc(f.name)} (${f.content.length.toLocaleString()} chars${f.truncated ? ", truncated" : ""}) ` +
      `<button type="button" data-chip-remove="${i}" aria-label="Remove ${esc(f.name)}" style="border:none;background:none;color:inherit;cursor:pointer"></button></span>`).join("");
  }
  chipsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-chip-remove]");
    if (b) { pendingFiles.splice(Number(b.dataset.chipRemove), 1); renderChips(); }
  });
  async function handleFiles(fileList) {
    const files = [...(fileList || [])];
    if (!files.length) return;
    const bad = [];
    for (const file of files) {
      if (!FILE_EXTS.some((ext) => file.name.toLowerCase().endsWith(ext))) { bad.push(file.name); continue; }
      try {
        const raw = await file.text();
        pendingFiles.push({ name: file.name, content: raw.slice(0, FILE_CAP), truncated: raw.length > FILE_CAP });
      } catch { bad.push(file.name); }
    }
    renderChips();
    if (pendingFiles.length) Mega.toast("Attached — it will be included in your next message");
    if (bad.length) Mega.toast("Only .txt/.json/.csv/.js files: skipped " + bad.join(", "));
    inputEl.focus();
  }
  q("#megaAiFile", bar).addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });
  const dropZone = $("#ai") || chatEl.parentElement;
  ["dragenter", "dragover"].forEach((ev) => dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    chatEl.style.outline = "2px dashed var(--accent)";
    chatEl.style.outlineOffset = "4px";
  }));
  dropZone.addEventListener("dragleave", (e) => {
    if (!dropZone.contains(e.relatedTarget)) chatEl.style.outline = "";
  });
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault(); e.stopPropagation();
    chatEl.style.outline = "";
    handleFiles(e.dataTransfer?.files);
  });

  /* ---------- saved chats (auto-titled, upserted per session) ---------- */
  function savedChats() {
    const v = Mega.store("nexus2-chats", []);
    return Array.isArray(v) ? v : [];
  }
  function saveChat() {
    if (Mega.incognito || !history.length) return;
    const chats = savedChats();
    const firstUser = history.find((m) => m.role === "user");
    if (!currentChatId) currentChatId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const entry = {
      id: currentChatId,
      title: autoTitle(firstUser?.content),
      at: new Date().toISOString(),
      messages: history.slice(-30),
    };
    const idx = chats.findIndex((c) => c.id === currentChatId);
    if (idx >= 0) chats.splice(idx, 1);
    chats.unshift(entry);
    Mega.setStore("nexus2-chats", chats.slice(0, 30));
  }
  function renderChat() {
    chatEl.innerHTML = "";
    if (!history.length) { bubble("Hi — ask me anything.", "ai"); return; }
    for (const m of history) {
      const b = bubble(m.content, m.role === "user" ? "user" : "ai");
      if (m.role !== "user") b.innerHTML = renderMd(m.content);
    }
    chatEl.scrollTop = 1e9;
  }
  function clearChat() {
    if (activeStop) activeStop();
    chatGen++;
    history.length = 0;
    currentChatId = null;
    pendingFiles = [];
    renderChips();
    try { speechSynthesis.cancel(); } catch {}
    renderChat();
    Mega.toast("Chat cleared (saved chats are kept in Chats)");
  }
  function exportChat(messages, titleHint) {
    const msgs = (messages || history).filter((m) => m && m.content);
    if (!msgs.length) { Mega.toast("Nothing to export yet"); return; }
    const firstUser = msgs.find((m) => m.role === "user");
    const title = titleHint || autoTitle(firstUser?.content);
    const md = `# ${title}\n\n_Exported ${new Date().toLocaleString()} · Nexus AI · model: ${modelSel.value || "Default"} · persona: ${personaSel.value}_\n\n` +
      msgs.map((m) => `## ${m.role === "user" ? "You" : "Nexus AI"}\n\n${m.content}`).join("\n\n") + "\n";
    Mega.download(`${slug(title)}-${new Date().toISOString().slice(0, 10)}.md`, md, "text/markdown");
  }

  /* ---------- main chat (intercepted submit) ----------
     Reply text is revealed at a paced typewriter rate (Slow 22 / Normal 40 /
     Fast 100 chars/sec) instead of appearing as fast as it streams in.
     The Stop button aborts the stream, jumps the reveal to the full text
     received so far, and silences speech. History, stats and the saved
     chat always use that full received text, never the partial reveal. */
  async function handleChat() {
    if (busy) { Mega.toast("Nexus AI is still replying… (⏹ Stop ends it)"); return; }
    const text = inputEl.value.trim();
    const promptsCmd = text.match(/^\/prompts\b\s*(.*)$/i);
    if (promptsCmd) { inputEl.value = ""; openPrompts(promptsCmd[1].trim()); return; }
    if (!text && !pendingFiles.length) return;
    const displayText = text || "Analyze the attached file(s).";
    inputEl.value = "";

    const remember = text.match(/^remember(?: that)?[: ]\s*(.+)$/i);
    if (remember) {
      if (Mega.incognito) Mega.toast("Incognito: not saved to memory");
      else Mega.toast(addMemory(remember[1]) ? "Saved to AI memory" : "Already in AI memory");
    }

    const files = pendingFiles;
    pendingFiles = [];
    renderChips();
    bubble(displayText + (files.length ? "\n" + files.map((f) => f.name).join(", ") : ""), "user");
    history.push({ role: "user", content: displayText });

    /* Sent copy: memory system message + file contents on the last user turn.
       history itself stays clean for saving/export. */
    const sent = withMemory(history);
    if (files.length) {
      const last = sent[sent.length - 1];
      last.content += "\n\nAttached file(s) for analysis:\n" + files.map((f) =>
        `--- ${f.name}${f.truncated ? " (truncated to 60k chars)" : ""} ---\n${f.content}`).join("\n\n");
    }

    refreshLocalBadge();
    const local = localAi();
    const label = local.enabled && !modelSel.value ? "Local AI" : "";
    const out = bubble("Thinking…", "ai");
    const gen = chatGen;
    busy = true;
    window.NexusAiSpeech.busy = true; /* app.js must not speak a partial reveal */
    window.NexusAiSpeech.suppress = "";
    const stopBtn = q("#megaAiStop", bar);
    if (stopBtn) stopBtn.hidden = false;
    const t0 = performance.now();
    let streamMs = 0;

    const ctrl = new AbortController();
    const reveal = { acc: "", shown: 0, streamDone: false, stopped: false, timer: null, resolve: null };
    const revealDone = new Promise((r) => { reveal.resolve = r; });
    const renderReveal = () => {
      out.innerHTML = renderMd(reveal.acc.slice(0, reveal.shown));
      chatEl.scrollTop = 1e9;
    };
    const finishReveal = () => {
      if (reveal.timer) { clearInterval(reveal.timer); reveal.timer = null; }
      reveal.shown = reveal.acc.length;
      if (reveal.acc) renderReveal();
      reveal.resolve();
    };
    const tick = () => {
      const cps = REVEAL_CPS[revealSel.value] || 40;
      if (reveal.shown < reveal.acc.length) {
        reveal.shown = Math.min(reveal.acc.length, reveal.shown + Math.max(1, Math.round(cps / 20)));
        renderReveal();
      }
      if (reveal.streamDone && reveal.shown >= reveal.acc.length) finishReveal();
    };
    reveal.timer = setInterval(tick, 50);
    activeStop = () => {
      if (reveal.stopped) return;
      reveal.stopped = true;
      try { ctrl.abort(); } catch {}
      try { speechSynthesis.cancel(); } catch {}
      finishReveal(); /* jump to full text received so far */
    };

    try {
      let acc = "";
      try {
        acc = await streamChat({
          messages: sent, persona: personaSel.value, model: modelSel.value, signal: ctrl.signal,
          onToken: (tok, full) => { reveal.acc = full; },
        });
      } catch (err) {
        if (!reveal.stopped) throw err;
        acc = reveal.acc; /* partial reply the user chose to stop */
      }
      streamMs = performance.now() - t0;
      reveal.acc = acc || reveal.acc;
      reveal.streamDone = true;
      if (!reveal.acc && !reveal.stopped) throw new Error("AI returned an empty reply.");
      await revealDone; /* paced reveal, or Stop jumping to the end */
      if (gen !== chatGen) return; /* chat was cleared/loaded meanwhile */
      if (reveal.acc) {
        out.innerHTML = renderMd(reveal.acc);
        history.push({ role: "assistant", content: reveal.acc });
        const meta = window.__nexusAiMeta || {};
        /* Repair a saved selection Google will not run for chat —
           except Antigravity, which stays in the picker and stays
           selected; its fallback is labelled, never silent. */
        if (meta.fallbackFrom && meta.fallbackCode === "model_unavailable" &&
            !/antigravity/i.test(meta.fallbackFrom) && savedModel === meta.fallbackFrom) {
          savedModel = ""; modelSel.value = ""; savePrefs();
          modelStatus.textContent = "AI: Default";
        }
        const metaLabel = [meta.notice || meta.fallbackNotice ||
            (meta.fallbackFrom ? "That model could not answer, so Nexus AI used Default." : ""),
          meta.intelligence && meta.intelligence !== "normal" ? (meta.intelligence === "super" ? "Super Intelligence" : "Mega Intelligence") + (meta.models?.length ? ` (${meta.models.length} models)` : "") : "",
          meta.model ? (/^(gemini|openai|muse|groq):/.test(meta.model) ? modelLabel(meta.model) : meta.model) : "",
          meta.sources?.length ? "" + meta.sources.map((x) => x.domain).filter(Boolean).slice(0, 4).join(", ") : ""]
          .filter(Boolean).join(" · ");
        statsLine(out, reveal.acc, streamMs || performance.now() - t0,
          (label ? label + " · " : "") + (metaLabel ? metaLabel + (reveal.stopped ? " · " : "") : "") + (reveal.stopped ? "⏹ stopped" : ""));
      } else {
        out.textContent = "⏹ Stopped.";
      }
      /* A stopped reply is not read aloud; a finished one is (at the slow
         voice rate) by app.js's observer once busy clears below. */
      window.NexusAiSpeech.suppress = reveal.stopped ? out.textContent : "";
      saveChat();
    } catch (err) {
      if (reveal.timer) { clearInterval(reveal.timer); reveal.timer = null; }
      if (gen === chatGen) out.textContent = err.message || "AI failed.";
      window.NexusAiSpeech.suppress = out.textContent;
    } finally {
      busy = false;
      activeStop = null;
      window.NexusAiSpeech.busy = false;
      if (stopBtn) stopBtn.hidden = true;
      chatEl.scrollTop = 1e9;
    }
  }
  /* Capture on document, not on #aiForm itself: at the target, listeners run
     in registration order regardless of capture, so app.js's earlier handler
     would win. Capturing at an ancestor stops the event before it arrives. */
  document.addEventListener("submit", (e) => {
    if (e.target !== formEl) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    handleChat();
  }, true);

  /* ---------- memory vault modal ---------- */
  function openMemory() {
    const body = Mega.modal("AI memory vault", `
      <p class="muted small">Facts Nexus AI remembers in every chat (this browser only${Mega.incognito ? " — incognito is ON, so memory is neither used nor saved right now" : ""}).
      Tip: type <code>remember that …</code> in chat to save one instantly.</p>
      <div class="mega-row"><input id="memNew" placeholder="Add a fact, e.g. My favorite stock is NVDA"><button class="btn" id="memAdd">Add</button></div>
      <div id="memList"></div>
      <div class="mega-row"><button class="btn ghost" id="memClear">Clear all memory</button></div>`);
    let editing = -1;
    const draw = () => {
      const facts = memoryFacts();
      q("#memList", body).innerHTML = facts.length ? facts.map((f, i) => i === editing
        ? `<div class="mega-row"><input data-mem-edit="${i}" value="${esc(f)}"><button class="btn" data-mem-save="${i}">Save</button><button class="btn ghost" data-mem-cancel>Cancel</button></div>`
        : `<div class="mega-row"><span style="flex:1">• ${esc(f)}</span><button class="btn ghost" data-mem-editbtn="${i}">Edit</button><button class="btn ghost" data-mem-del="${i}"></button></div>`
      ).join("") : "<p class='muted'>No memories yet.</p>";
      q("[data-mem-edit]", body)?.focus();
    };
    draw();
    const add = () => {
      const v = q("#memNew", body).value;
      if (addMemory(v)) { q("#memNew", body).value = ""; draw(); Mega.toast("Memory saved"); }
    };
    q("#memAdd", body).onclick = add;
    q("#memNew", body).addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });
    q("#memClear", body).onclick = () => {
      if (confirm("Delete all AI memories?")) { Mega.setStore("nexus2-ai-memory", []); editing = -1; draw(); }
    };
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-mem-del]"), edit = e.target.closest("[data-mem-editbtn]"),
        save = e.target.closest("[data-mem-save]"), cancel = e.target.closest("[data-mem-cancel]");
      const facts = memoryFacts();
      if (del) { facts.splice(Number(del.dataset.memDel), 1); Mega.setStore("nexus2-ai-memory", facts); draw(); }
      else if (edit) { editing = Number(edit.dataset.memEditbtn); draw(); }
      else if (save) {
        const v = q(`[data-mem-edit="${save.dataset.memSave}"]`, body).value.trim();
        if (v) facts[Number(save.dataset.memSave)] = v;
        Mega.setStore("nexus2-ai-memory", facts); editing = -1; draw(); Mega.toast("Memory updated");
      } else if (cancel) { editing = -1; draw(); }
    });
  }

  /* ---------- prompt templates modal ---------- */
  function customPrompts() {
    const v = Mega.store("nexus2-ai-prompts", []);
    return Array.isArray(v) ? v.filter((p) => p && p.name && p.text) : [];
  }
  function openPrompts(filter) {
    const body = Mega.modal("Prompt templates", `
      <input id="promptQ" placeholder="Filter templates…" style="width:100%;margin-bottom:10px" value="${esc(filter || "")}">
      <div id="promptList"></div>
      <h4>Add your own</h4>
      <div class="mega-row"><input id="promptName" placeholder="Template name"></div>
      <textarea id="promptText" placeholder="Template text — use [placeholders] to fill in"></textarea>
      <div class="mega-row"><button class="btn" id="promptAdd">Add template</button></div>`);
    const draw = () => {
      const needle = q("#promptQ", body).value.trim().toLowerCase();
      const all = [
        ...BUILTIN_PROMPTS.map(([name, text]) => ({ name, text, custom: -1 })),
        ...customPrompts().map((p, i) => ({ name: p.name, text: p.text, custom: i })),
      ].filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.text.toLowerCase().includes(needle));
      q("#promptList", body).innerHTML = all.length ? all.map((p, i) =>
        `<div class="mega-row"><button class="mega-tool" data-prompt="${i}" style="flex:1"><strong>${esc(p.name)}</strong><br><span class="muted small">${esc(p.text.slice(0, 90))}</span></button>` +
        (p.custom >= 0 ? `<button class="btn ghost" data-prompt-del="${p.custom}" aria-label="Delete template"></button>` : "") + "</div>"
      ).join("") : "<p class='muted'>No templates match.</p>";
      q("#promptList", body)._items = all;
    };
    draw();
    q("#promptQ", body).addEventListener("input", draw);
    q("#promptAdd", body).onclick = () => {
      const name = q("#promptName", body).value.trim(), text = q("#promptText", body).value.trim();
      if (!name || !text) { Mega.toast("Give the template a name and text"); return; }
      const list = customPrompts(); list.push({ name, text });
      Mega.setStore("nexus2-ai-prompts", list.slice(-50));
      q("#promptName", body).value = ""; q("#promptText", body).value = "";
      draw(); Mega.toast("Template saved");
    };
    body.addEventListener("click", (e) => {
      const del = e.target.closest("[data-prompt-del]");
      if (del) {
        const list = customPrompts(); list.splice(Number(del.dataset.promptDel), 1);
        Mega.setStore("nexus2-ai-prompts", list); draw(); return;
      }
      const b = e.target.closest("[data-prompt]");
      if (!b) return;
      const item = q("#promptList", body)._items[Number(b.dataset.prompt)];
      inputEl.value = item.text;
      Mega.closeModal();
      $("#ai")?.scrollIntoView({ behavior: "smooth" });
      inputEl.focus();
      const ph = item.text.match(/\[[^\]]+\]/);
      if (ph) inputEl.setSelectionRange(ph.index, ph.index + ph[0].length);
    });
  }

  /* ---------- saved chats modal ---------- */
  function openChats() {
    const body = Mega.modal("Saved chats", `<div id="chatList"></div>
      <div class="mega-row"><button class="btn ghost" id="chatsClear">Delete all saved chats</button></div>`);
    const draw = () => {
      const chats = savedChats();
      q("#chatList", body).innerHTML = chats.length ? chats.map((c, i) =>
        `<div class="mega-row"><span style="flex:1"><strong>${esc(c.title || autoTitle(c.messages?.find((m) => m.role === "user")?.content))}</strong><br>` +
        `<span class="muted small">${esc(c.at ? new Date(c.at).toLocaleString() : "")} · ${(c.messages || []).length} messages</span></span>` +
        `<button class="btn ghost" data-chat-load="${i}">Load</button>` +
        `<button class="btn ghost" data-chat-export="${i}">⬇ MD</button>` +
        `<button class="btn ghost" data-chat-del="${i}"></button></div>`
      ).join("") : "<p class='muted'>No saved chats yet — chat with Nexus AI and it saves here automatically.</p>";
    };
    draw();
    q("#chatsClear", body).onclick = () => {
      if (confirm("Delete all saved chats?")) { Mega.setStore("nexus2-chats", []); currentChatId = null; draw(); }
    };
    body.addEventListener("click", (e) => {
      const load = e.target.closest("[data-chat-load]"), del = e.target.closest("[data-chat-del]"),
        exp = e.target.closest("[data-chat-export]");
      const chats = savedChats();
      if (load) {
        if (activeStop) activeStop();
        chatGen++;
        const c = chats[Number(load.dataset.chatLoad)];
        history.length = 0;
        (c.messages || []).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .forEach((m) => history.push({ role: m.role, content: m.content }));
        currentChatId = c.id || null;
        renderChat();
        Mega.closeModal();
        $("#ai")?.scrollIntoView({ behavior: "smooth" });
        Mega.toast("Chat loaded");
      } else if (del) {
        const [gone] = chats.splice(Number(del.dataset.chatDel), 1);
        if (gone && gone.id === currentChatId) currentChatId = null;
        Mega.setStore("nexus2-chats", chats); draw();
      } else if (exp) {
        const c = chats[Number(exp.dataset.chatExport)];
        exportChat(c.messages, c.title);
      }
    });
  }

  /* ---------- wire controls + hub tools/commands ---------- */
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ai-act]");
    if (!b) return;
    const act = b.dataset.aiAct;
    if (act === "stop") { if (activeStop) activeStop(); }
    else if (act === "memory") openMemory();
    else if (act === "prompts") openPrompts("");
    else if (act === "chats") openChats();
    else if (act === "file") q("#megaAiFile", bar).click();
    else if (act === "export") exportChat();
    else if (act === "clear") clearChat();
  });
  Mega.registerTool("ai-memory", "AI memory vault", openMemory);
  Mega.registerTool("ai-prompts", "AI prompt templates", () => openPrompts(""));
  Mega.registerTool("ai-chats", "Saved AI chats", openChats);
  Mega.registerTool("ai-export", "⬇ Export AI chat (Markdown)", () => exportChat());
  Mega.registerCommand("AI memory vault", openMemory);
  Mega.registerCommand("AI prompt templates", () => openPrompts(""));
  Mega.registerCommand("Saved AI chats", openChats);
  Mega.registerCommand("⬇ Export AI chat (Markdown)", () => exportChat());

  window.MegaAi = { openMemory, openPrompts, openChats, exportChat, clearChat, autoTitle, renderMd,
    refreshModels: () => loadModelCatalog(true), selectedModel: () => modelSel.value,
    stopReply: () => { if (activeStop) activeStop(); } };
})();

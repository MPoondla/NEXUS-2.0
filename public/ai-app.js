"use strict";
/* Nexus AI full-screen app (/ai). Distinct Nexus layout; reuses the same
   server APIs and browser storage as the homepage AI section:
   /api/ai (streaming), /api/ai/models, nexus2-chats, nexus2-ai-memory,
   nexus2-ai-prefs, nexus2-ai-prompts. Notebooks + Scheduled are local. */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? f; } catch { return f; } };
  const setStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  const els = {
    side: $("#nxaiSide"), scrim: $("#nxaiScrim"), menuBtn: $("#nxaiMenuBtn"),
    sideClose: $("#nxaiSideClose"), chatSearch: $("#nxaiChatSearch"),
    notebooks: $("#nxaiNotebooks"), chats: $("#nxaiChats"),
    topTitle: $("#nxaiTopTitle"), modelStatus: $("#nxaiModelStatus"),
    userName: $("#nxaiUserName"), userSub: $("#nxaiUserSub"), avatar: $("#nxaiAvatar"),
    scroll: $("#nxaiScroll"), empty: $("#nxaiEmpty"), messages: $("#nxaiMessages"),
    suggestions: $("#nxaiSuggestions"), form: $("#nxaiForm"), input: $("#nxaiInput"),
    model: $("#nxaiModel"), currentModel: $("#nxaiCurrentModel"),
    modelsRefresh: $("#nxaiModelsRefresh"), mic: $("#nxaiMicBtn"), send: $("#nxaiSendBtn"), stop: $("#nxaiStopBtn"),
    plusBtn: $("#nxaiPlusBtn"), plusMenu: $("#nxaiPlusMenu"), atMenu: $("#nxaiAtMenu"),
    file: $("#nxaiFile"), chips: $("#nxaiFileChips"),
    modeChat: $("#nxaiModeChat"), modeTask: $("#nxaiModeTask"), modeHint: $("#nxaiModeHint"),
    due: $("#nxaiDue"), toast: $("#nxaiToast"),
  };

  let toastTimer = null;
  function toast(msg) {
    els.toast.textContent = msg; els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 3400);
  }

  /* ---------------- state ---------------- */
  const prefs = store("nexus2-ai-prefs", {}) || {};
  let history = [];           // [{role, content}]
  let currentChatId = null;
  let busy = false, abortCtrl = null, chatGen = 0;
  let mode = "chat";          // chat | task
  let pendingFiles = [];      // [{name, content, truncated}]
  let currentNotebookId = null;
  let me = { guest: true, name: "Guest" };

  const PERSONAS = ["default", "coder", "summarizer", "tutor", "hacker"];
  let persona = PERSONAS.includes(prefs.persona) ? prefs.persona : "default";
  const AGENT_MODEL = "nexus-agent";
  const validModel = (v) => v === AGENT_MODEL || /^(gemini|openai|muse|groq):.+/.test(String(v || "")) ? String(v) : "";
  const agentMode = () => els.model.value === AGENT_MODEL;
  let savedModel = validModel(prefs.model);
  const clampRate = (v) => Math.min(1.2, Math.max(0.6, Number(v) || 0.85));
  let ttsRate = clampRate(prefs.ttsRate);

  function savePrefs() {
    setStore("nexus2-ai-prefs", { persona, model: validModel(els.model.value), ttsRate,
      reveal: prefs.reveal || "normal" });
  }

  /* Model picker: the saved choice must apply from the first message and
     survive guest/unavailable states — loading the catalog never wipes it.
     Only an explicit user change rewrites the saved model. */
  const PROVIDER_LABELS = { gemini: "Gemini", openai: "OpenAI", muse: "Muse", groq: "Groq" };
  function modelLabel(v) {
    if (!v) return "Default";
    if (v === AGENT_MODEL) return "Nexus Agent";
    const i = v.indexOf(":");
    return i > 0 ? `${PROVIDER_LABELS[v.slice(0, i)] || v.slice(0, i)} · ${v.slice(i + 1)}` : v;
  }
  let catalogState = null; /* last /api/ai/models payload */
  function updateCurrentModel() {
    const v = validModel(els.model.value);
    const guest = catalogState && !catalogState.canSelect;
    let text = "AI: " + modelLabel(v);
    if (guest && !v) text += " · sign in to pick GPT / Gemini / Muse / Groq";
    else if (guest && v === AGENT_MODEL) text += " (guest limited)";
    else if (!v && savedModel && savedModel !== AGENT_MODEL)
      text += ` · saved ${modelLabel(savedModel)} unavailable — tap ↻ Models`;
    if (els.currentModel) els.currentModel.textContent = text;
    const counts = catalogState ? (catalogState.groups || []).filter((g) => g.id !== "default")
      .map((g) => g.configured
        ? `${g.label} ${(g.models || []).filter((m) => m.chat).length}/${(g.models || []).length}`
        : `${g.label} not configured`).join(" · ") : "";
    els.modelStatus.textContent = ("Using " + modelLabel(v) + (counts ? " · " + counts : "")).trim();
    els.model.title = guest
      ? "Guests: Default or guest-limited Nexus Agent. Models listed come from the owner's Render API keys — sign in to pick one."
      : "Change AI: Default, Nexus Agent, or any Gemini, OpenAI GPT, Muse or Groq model your Render API keys can access";
  }
  /* Apply the saved model before the catalog arrives (deep-link sends too). */
  if (savedModel && ![...els.model.options].some((o) => o.value === savedModel)) {
    const opt = document.createElement("option");
    opt.value = savedModel; opt.textContent = modelLabel(savedModel);
    els.model.appendChild(opt);
  }
  if (savedModel) els.model.value = savedModel;

  /* ---------------- memory ---------------- */
  function memoryFacts() {
    const v = store("nexus2-ai-memory", []);
    return Array.isArray(v) ? v.filter((f) => typeof f === "string" && f.trim()) : [];
  }
  function addMemory(fact) {
    const clean = String(fact || "").trim().replace(/\s+/g, " ");
    if (!clean) return false;
    const facts = memoryFacts();
    if (facts.some((f) => f.toLowerCase() === clean.toLowerCase())) return false;
    facts.push(clean);
    setStore("nexus2-ai-memory", facts.slice(-100));
    return true;
  }

  /* ---------------- saved chats ---------------- */
  function savedChats() { const v = store("nexus2-chats", []); return Array.isArray(v) ? v : []; }
  function autoTitle(text) {
    let t = String(text || "").replace(/```[\s\S]*?```/g, " ").replace(/https?:\/\/\S+/g, " ")
      .replace(/\s+/g, " ").trim()
      .replace(/^(hey|hi|hello)( nexus( ai)?)?[,! ]+/i, "")
      .replace(/^please[, ]+/i, "").replace(/^(can|could|would) you( please)? /i, "")
      .replace(/[?.!]+$/, "").trim();
    const words = t.split(" ").filter(Boolean).slice(0, 8);
    return words.map((w) => w.length > 1 && w === w.toUpperCase() ? w
      : w.charAt(0).toUpperCase() + w.slice(1)).join(" ") || "New Chat";
  }
  function saveChat() {
    if (!history.length) return;
    const chats = savedChats();
    if (!currentChatId) currentChatId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const firstUser = history.find((m) => m.role === "user");
    const entry = { id: currentChatId, title: autoTitle(firstUser?.content),
      at: new Date().toISOString(), messages: history.slice(-30) };
    const idx = chats.findIndex((c) => c.id === currentChatId);
    if (idx >= 0) chats.splice(idx, 1);
    chats.unshift(entry);
    setStore("nexus2-chats", chats.slice(0, 30));
    renderChatList(); renderLibrary();
  }
  function loadChat(chat) {
    if (abortCtrl) abortCtrl.abort();
    chatGen++;
    history = (chat.messages || [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content }));
    currentChatId = chat.id || null;
    renderMessages(); renderChatList(); showView("chat");
  }
  function newChat() {
    if (abortCtrl) abortCtrl.abort();
    chatGen++;
    history = []; currentChatId = null; pendingFiles = [];
    renderChips(); renderMessages(); renderChatList(); showView("chat");
    els.input.focus();
  }
  function exportChat(messages, titleHint) {
    const msgs = (messages || history).filter((m) => m && m.content);
    if (!msgs.length) { toast("Nothing to export yet"); return; }
    const title = titleHint || autoTitle(msgs.find((m) => m.role === "user")?.content);
    const md = `# ${title}\n\n_Exported ${new Date().toLocaleString()} · Nexus AI · model: ${els.model.value || "Default"}_\n\n` +
      msgs.map((m) => `## ${m.role === "user" ? "You" : "Nexus AI"}\n\n${m.content}`).join("\n\n") + "\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) + ".md";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ---------------- markdown-lite ---------------- */
  function inlineMd(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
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
      out += `<div><button type="button" class="nxai-copy" data-copy-code>Copy</button>` +
        `<pre>${esc(m[2].replace(/\n$/, ""))}</pre></div>`;
      last = m.index + m[0].length;
      if (!m[0].endsWith("```")) break;
    }
    if (last < s.length) out += textMd(s.slice(last));
    return out;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copy-code]");
    if (b && navigator.clipboard) {
      navigator.clipboard.writeText(b.parentElement.querySelector("pre")?.textContent || "")
        .then(() => toast("Copied"));
    }
  });

  /* ---------------- messages ---------------- */
  function addMessage(role, content) {
    const wrap = document.createElement("div");
    wrap.className = "nxai-msg " + (role === "user" ? "user" : "ai");
    const who = document.createElement("span");
    who.className = "who"; who.textContent = role === "user" ? (me.name || "Y")[0].toUpperCase() : "✦";
    const body = document.createElement("div");
    body.className = "body";
    if (role === "user") body.textContent = content;
    else body.innerHTML = renderMd(content);
    wrap.append(who, body);
    els.messages.appendChild(wrap);
    els.empty.hidden = true;
    els.suggestions.hidden = true;
    els.scroll.scrollTop = els.scroll.scrollHeight;
    return body;
  }
  function renderMessages() {
    els.messages.innerHTML = "";
    els.empty.hidden = history.length > 0;
    els.suggestions.hidden = history.length > 0;
    for (const m of history) addMessage(m.role, m.content);
    els.empty.hidden = history.length > 0;
    els.suggestions.hidden = history.length > 0;
  }

  /* ---------------- connectors & skills (@) ---------------- */
  const SKILLS = [
    ["web", "Live web search with sources", "web"],
    ["memory", "Use my AI memory", "memory"],
    ["files", "Attach a file to analyze", "files"],
    ["notebook", "Use a notebook as context", "notebook"],
    ["stocks", "Markets skill — NVDA, KLAC, tickers", "stocks"],
    ["maps", "Places & directions skill", "maps"],
    ["news", "Latest news skill", "news"],
    ["code", "Coding skill", "code"],
    ["study", "Study tutor skill", "study"],
    ["write", "Writing skill", "write"],
    ["task", "Task mode — plan, then do", "task"],
  ];
  const SKILL_PROMPTS = {
    stocks: "Use your markets skill: be precise with numbers, name what is priced in and what would break the setup. No trading advice.",
    maps: "Use your maps skill: give clear places, routes and directions.",
    news: "Use your news skill: summarize what happened, when, and why it matters, with sources.",
    code: "Use your coding skill: give correct, idiomatic code with brief explanations.",
    study: "Use your study skill: teach step by step and check understanding.",
    write: "Use your writing skill: polished, natural writing in the requested tone.",
  };

  /* ---------------- streaming chat ---------------- */
  async function streamChat(messages, signal, onToken, instructions) {
    const selectedModel = agentMode() ? "" : validModel(els.model.value);
    const live = $("#nxaiLive").checked || streamChat.forceLive;
    const res = await fetch("/api/ai", {
      method: "POST", headers: { "Content-Type": "application/json" }, signal,
      credentials: "same-origin",
      body: JSON.stringify({ messages, persona,
        ...(selectedModel ? { model: selectedModel } : {}),
        live_search: !!live,
        memory: memoryFacts(), instructions: instructions || "",
        intelligence: (mode === "task" || agentMode()) ? "super" : ($("#nxaiIntel").value || "auto") }),
    });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || `AI failed (HTTP ${res.status}).`); }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = "", acc = "", meta = {};
    const handle = (line) => {
      if (!line.trim()) return;
      let o; try { o = JSON.parse(line); } catch { return; }
      if (o.error) throw new Error(typeof o.error === "string" ? o.error : o.error.message || "AI failed.");
      if (o.model) meta.model = o.model;
      if (o.sources) meta.sources = o.sources;
      if (o.intelligence) { meta.intelligence = o.intelligence; meta.models = o.models; }
      if (o.notice) meta.notice = o.notice;
      if (o.fallbackFrom) meta.fallbackFrom = o.fallbackFrom;
      if (o.fallbackCode) meta.fallbackCode = o.fallbackCode;
      if (o.fallbackNotice) meta.fallbackNotice = o.fallbackNotice;
      if (o.content) { acc += o.content; onToken(acc); }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() || "";
      lines.forEach(handle);
    }
    handle(buf);
    return { text: acc, meta };
  }

  async function speak(text) {
    if (!$("#nxaiTts").checked) return;
    const clean = String(text).replace(/```[\s\S]*?```/g, " code block ").slice(0, 1200);
    if ("speechSynthesis" in window) {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.rate = ttsRate;
        speechSynthesis.speak(u);
        return;
      } catch {}
    }
    try {
      const res = await fetch("/api/ai/speech", { method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({ input: clean }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.dataUrl) throw new Error(d.error || "Voice failed");
      const audio = new Audio(d.dataUrl); audio.playbackRate = ttsRate; await audio.play();
    } catch { toast("Voice output unavailable in this browser right now"); }
  }

  async function send(rawText) {
    const text = String(rawText ?? els.input.value).trim();
    if (busy) { toast("Nexus AI is still replying — Stop ends it"); return; }
    if (!text && !pendingFiles.length) return;
    els.input.value = ""; autoGrow();
    hideMenus();

    const remember = text.match(/^remember(?: that)?[: ]\s*(.+)$/i);
    if (remember) toast(addMemory(remember[1]) ? "Saved to AI memory" : "Already in AI memory");

    /* @skills */
    const tags = [...text.matchAll(/@(\w+)/g)].map((m) => m[1].toLowerCase());
    streamChat.forceLive = tags.includes("web") || tags.includes("news");
    if (tags.includes("task")) setMode("task");
    const skillNotes = tags.map((t) => SKILL_PROMPTS[t]).filter(Boolean);
    let notebookContext = "";
    if (tags.includes("notebook")) {
      const nb = notebooks().find((n) => n.id === currentNotebookId) || notebooks()[0];
      if (nb) notebookContext = `\n\nNotebook "${nb.title}":\n${String(nb.notes || "").slice(0, 20000)}`;
      else toast("No notebook yet — create one in the sidebar");
    }

    const displayText = text || "Analyze the attached file(s).";
    const files = pendingFiles; pendingFiles = []; renderChips();
    addMessage("user", displayText + (files.length ? "\n" + files.map((f) => f.name).join(", ") : ""));
    history.push({ role: "user", content: displayText });

    const sent = history.map((m) => ({ ...m }));
    const instructions = [
      agentMode() ? "Nexus Agent mode: act as an agent. Start with a short numbered plan, work through the steps in order, use attached files/@skills context, show file/code changes as clear diffs or full snippets the user can apply in the Nexus Agent workspace, ask approval before destructive changes, and end with a checklist (done / needs approval / left for user). Never claim you controlled the user's PC or accounts." : "",
      mode === "task" ? "Task mode: first give a short numbered plan, then do the work step by step, and end with a checklist of what was done and anything left for the user." : "",
      ...skillNotes,
    ].filter(Boolean).join("\n");
    const last = sent[sent.length - 1];
    if (files.length) last.content += "\n\nAttached file(s) for analysis:\n" + files.map((f) =>
      `--- ${f.name}${f.truncated ? " (truncated)" : ""} ---\n${f.content}`).join("\n\n");
    if (notebookContext) last.content += notebookContext;

    const out = addMessage("assistant", "Thinking…");
    const gen = chatGen;
    busy = true; els.send.hidden = true; els.stop.hidden = false;
    abortCtrl = new AbortController();
    const t0 = performance.now();
    let acc = "";
    try {
      const r = await streamChat(sent, abortCtrl.signal, (full) => {
        acc = full; out.innerHTML = renderMd(full);
        els.scroll.scrollTop = els.scroll.scrollHeight;
      }, instructions);
      acc = r.text || acc;
      if (!acc) throw new Error("AI returned an empty reply.");
      if (gen !== chatGen) return;
      out.innerHTML = renderMd(acc);
      history.push({ role: "assistant", content: acc });
      /* Repair a saved selection Google will not run for chat so it
         does not fail every message — except Antigravity, which stays
         in the picker and stays selected (Murali: "i want that model
         to be there"); its fallback is labelled, never silent. */
      if (r.meta.fallbackFrom && r.meta.fallbackCode === "model_unavailable" &&
          !/antigravity/i.test(r.meta.fallbackFrom) && savedModel === r.meta.fallbackFrom) {
        savedModel = ""; els.model.value = ""; savePrefs(); updateCurrentModel();
      }
      const metaBits = [r.meta.notice || r.meta.fallbackNotice ||
          (r.meta.fallbackFrom ? "That model could not answer, so Nexus AI used Default." : ""),
        r.meta.model ? (/^(gemini|openai|muse|groq):/.test(r.meta.model) ? modelLabel(r.meta.model) : r.meta.model) : "",
        r.meta.intelligence && r.meta.intelligence !== "normal" ? r.meta.intelligence + " intelligence" : "",
        r.meta.sources?.length ? r.meta.sources.map((x) => x.domain).filter(Boolean).slice(0, 4).join(", ") : "",
        Math.max(1, Math.round((performance.now() - t0) / 100) / 10) + "s"].filter(Boolean);
      const meta = document.createElement("div");
      meta.className = "meta"; meta.textContent = metaBits.join(" · ");
      out.appendChild(meta);
      saveChat(); speak(acc);
    } catch (err) {
      if (gen === chatGen) {
        if (err && err.name === "AbortError") {
          out.innerHTML = renderMd(acc || "Stopped.");
          if (acc) { history.push({ role: "assistant", content: acc }); saveChat(); }
        } else {
          out.innerHTML = (acc ? renderMd(acc) : "") +
            '<div class="meta">⚠ ' + esc(err.message || "AI failed.") + ' <button type="button" class="nxai-retry">Retry</button></div>';
          const rb = out.querySelector(".nxai-retry");
          if (rb) rb.addEventListener("click", () => { history.pop(); out.remove(); send(displayText); });
          if (acc) { history.push({ role: "assistant", content: acc }); saveChat(); }
        }
      }
    } finally {
      busy = false; abortCtrl = null; streamChat.forceLive = false;
      els.send.hidden = false; els.stop.hidden = true;
      els.scroll.scrollTop = els.scroll.scrollHeight;
    }
  }

  /* ---------------- model catalog ----------------
     Every option comes from /api/ai/models discovery against the owner's
     Render API keys (Gemini/OpenAI/Muse/Groq). No fake models; keys are
     never sent to the browser. Guests see the same list disabled. */
  let modelsLoading = null;
  async function loadModels(force) {
    if (modelsLoading) return modelsLoading;
    if (els.modelsRefresh) els.modelsRefresh.disabled = true;
    modelsLoading = (async () => {
    try {
      const res = await fetch("/api/ai/models" + (force ? "?refresh=1" : ""),
        { credentials: "same-origin", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Model list failed");
      catalogState = data;
      const groups = Array.isArray(data.groups) ? data.groups : [];
      els.model.innerHTML = "";
      const agentGroup = document.createElement("optgroup");
      agentGroup.label = "Nexus Agent — agent mode";
      const agentOpt = document.createElement("option");
      agentOpt.value = AGENT_MODEL;
      agentOpt.textContent = data.canSelect
        ? "Nexus Agent — plan · steps · tools · files"
        : "Nexus Agent — guest limited (plan · steps)";
      agentOpt.title = "Agent mode on your configured backend models — not a separate model. Full projects/files/tasks live in the Nexus Agent widget.";
      agentGroup.appendChild(agentOpt);
      let agentInserted = false;
      for (const group of groups) {
        const models = Array.isArray(group.models) ? group.models : [];
        if (group.id === "default") {
          const opt = document.createElement("option");
          opt.value = ""; opt.textContent = "Default — Nexus AI auto";
          opt.title = models[0]?.label || "Default — Nexus AI auto";
          els.model.appendChild(opt);
          if (!agentInserted) { els.model.appendChild(agentGroup); agentInserted = true; }
          continue;
        }
        const og = document.createElement("optgroup");
        const chatCount = models.filter((m) => m.chat).length;
        og.label = !group.configured
          ? `${group.label} — not configured (add API key in Render)`
          : models.length
            ? `${group.label} — ${chatCount} chat / ${models.length} total · key added ✓` +
              (data.canSelect ? "" : " · sign in to pick") +
              (group.error ? " · list issue, tap ↻" : "")
            : `${group.label} — key added, no models returned · tap ↻`;
        if (!models.length) {
          const opt = document.createElement("option");
          opt.value = ""; opt.disabled = true;
          opt.textContent = group.error || `${group.label} models unavailable`;
          og.appendChild(opt);
        }
        for (const m of models) {
          const opt = document.createElement("option");
          opt.value = m.id; opt.textContent = m.label || m.id;
          opt.disabled = !m.chat || !data.canSelect;
          opt.title = !m.chat ? (m.disabledReason || "From your key, but not a chat model in Nexus")
            : m.agent ? "Google managed agent — runs through the Interactions API"
            : !data.canSelect ? "From the owner's Render API key — sign in to pick this model"
            : modelLabel(m.id);
          og.appendChild(opt);
        }
        els.model.appendChild(og);
      }
      if (!agentInserted) els.model.insertBefore(agentGroup, els.model.firstChild ? els.model.firstChild.nextSibling : null);
      if (!els.model.options.length) els.model.innerHTML = '<option value="">Default — Nexus AI auto</option>';
      /* Restore the saved choice if it is selectable now; if it is a
         provider model and this is a guest/unavailable state, fall back to
         Default for sending WITHOUT wiping the saved preference. */
      const available = [...els.model.options].some((o) => o.value === savedModel && !o.disabled);
      els.model.value = available ? savedModel : "";
      els.model.disabled = false;
      if (force) {
        const c = data.counts || {};
        toast(`Models refreshed from your API keys: ${c.chat ?? "?"} chat / ${c.total ?? "?"} total`);
      }
    } catch (e) {
      catalogState = null;
      els.model.innerHTML = '<option value="">Default — Nexus AI auto</option>' +
        '<optgroup label="Nexus Agent — agent mode"><option value="' + AGENT_MODEL + '">Nexus Agent — plan · steps · tools · files</option></optgroup>';
      if (savedModel === AGENT_MODEL) els.model.value = AGENT_MODEL;
      els.modelStatus.textContent = "Models unavailable — Default · Nexus Agent (tap ↻ Models)";
      if (force) toast("Model refresh failed: " + (e.message || "try again"));
    } finally {
      modelsLoading = null;
      if (els.modelsRefresh) els.modelsRefresh.disabled = false;
    }
    updateCurrentModel(); syncAgentBar();
    })();
    return modelsLoading;
  }
  function syncAgentBar() {
    let bar = document.getElementById("nxaiAgentBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "nxaiAgentBar"; bar.className = "nxai-agent-bar"; bar.hidden = true;
      bar.innerHTML = '<span><strong>Nexus Agent</strong> — plan, steps, tools and files on your configured models.</span>' +
        '<a href="/#app-nexusagent">Open Agent workspace</a>';
      els.form.parentNode.insertBefore(bar, els.form);
    }
    bar.hidden = !agentMode();
    document.body.classList.toggle("nxai-agent-mode", agentMode());
  }
  els.model.addEventListener("change", () => {
    savedModel = validModel(els.model.value); savePrefs(); syncAgentBar(); updateCurrentModel();
    toast(agentMode() ? "Nexus Agent mode on — plan · steps · tools · files"
      : savedModel ? `AI changed: ${modelLabel(savedModel)} — applies to your next message`
      : "AI changed: Default — applies to your next message");
  });
  if (els.modelsRefresh) els.modelsRefresh.addEventListener("click", () => loadModels(true));
  updateCurrentModel();

  /* ---------------- views ---------------- */
  const TITLES = { chat: "Nexus AI", library: "Library", images: "Images",
    scheduled: "Scheduled", notebook: "Notebook", settings: "Settings" };
  function showView(name) {
    for (const v of Object.keys(TITLES)) {
      const el = $("#view-" + v);
      if (el) el.hidden = v !== name;
    }
    els.topTitle.textContent = TITLES[name] || "Nexus AI";
    document.querySelectorAll(".nxai-nav-item[data-view]").forEach((b) =>
      b.classList.toggle("on", b.dataset.view === name));
    closeSide();
    if (name === "library") renderLibrary();
    if (name === "scheduled") renderScheduled();
    if (name === "chat") els.input.focus();
  }
  document.querySelectorAll(".nxai-nav-item[data-view]").forEach((b) =>
    b.addEventListener("click", () => showView(b.dataset.view)));
  $("#nxaiNewChat").addEventListener("click", newChat);
  $("#nxaiSettingsBtn").addEventListener("click", () => showView("settings"));

  function closeSide() { els.side.classList.remove("open"); els.scrim.hidden = true; }
  els.menuBtn.addEventListener("click", () => { els.side.classList.add("open"); els.scrim.hidden = false; });
  els.sideClose.addEventListener("click", closeSide);
  els.scrim.addEventListener("click", closeSide);

  /* ---------------- sidebar chats ---------------- */
  function renderChatList() {
    const q = els.chatSearch.value.trim().toLowerCase();
    const chats = savedChats().filter((c) => !q ||
      String(c.title || "").toLowerCase().includes(q) ||
      (c.messages || []).some((m) => String(m.content).toLowerCase().includes(q)));
    els.chats.innerHTML = chats.length ? "" : '<div class="nxai-side-empty">No chats yet</div>';
    for (const c of chats) {
      const row = document.createElement("div");
      row.className = "nxai-side-item" + (c.id === currentChatId ? " on" : "");
      row.innerHTML = `<span class="t">${esc(c.title || autoTitle(c.messages?.find((m) => m.role === "user")?.content))}</span>
        <button type="button" class="del" title="Delete chat" aria-label="Delete chat">×</button>`;
      row.addEventListener("click", (e) => {
        if (e.target.closest(".del")) {
          setStore("nexus2-chats", savedChats().filter((x) => x.id !== c.id));
          if (c.id === currentChatId) { currentChatId = null; }
          renderChatList(); renderLibrary(); return;
        }
        loadChat(c);
      });
      els.chats.appendChild(row);
    }
  }
  els.chatSearch.addEventListener("input", renderChatList);

  /* ---------------- notebooks ---------------- */
  function notebooks() { const v = store("nexus2-notebooks", []); return Array.isArray(v) ? v : []; }
  function renderNotebooks() {
    const list = notebooks();
    els.notebooks.innerHTML = list.length ? "" : '<div class="nxai-side-empty">No notebooks yet</div>';
    for (const nb of list) {
      const row = document.createElement("div");
      row.className = "nxai-side-item" + (nb.id === currentNotebookId ? " on" : "");
      row.innerHTML = `<span class="t">▤ ${esc(nb.title || "Untitled")}</span>`;
      row.addEventListener("click", () => openNotebook(nb.id));
      els.notebooks.appendChild(row);
    }
  }
  function openNotebook(id) {
    const nb = notebooks().find((n) => n.id === id);
    if (!nb) return;
    currentNotebookId = id;
    $("#nxaiNotebookTitle").value = nb.title || "";
    $("#nxaiNotebookNotes").value = nb.notes || "";
    renderNotebooks(); showView("notebook");
  }
  function saveNotebook() {
    if (!currentNotebookId) return;
    const list = notebooks();
    const nb = list.find((n) => n.id === currentNotebookId);
    if (!nb) return;
    nb.title = $("#nxaiNotebookTitle").value.trim() || "Untitled";
    nb.notes = $("#nxaiNotebookNotes").value;
    nb.at = new Date().toISOString();
    setStore("nexus2-notebooks", list);
    renderNotebooks();
  }
  $("#nxaiNewNotebook").addEventListener("click", () => {
    const list = notebooks();
    const nb = { id: Date.now().toString(36), title: "New notebook", notes: "", at: new Date().toISOString() };
    list.unshift(nb);
    setStore("nexus2-notebooks", list.slice(0, 50));
    openNotebook(nb.id);
    $("#nxaiNotebookTitle").select();
  });
  $("#nxaiNotebookTitle").addEventListener("input", saveNotebook);
  $("#nxaiNotebookNotes").addEventListener("input", saveNotebook);
  $("#nxaiNotebookDelete").addEventListener("click", () => {
    if (!currentNotebookId || !confirm("Delete this notebook?")) return;
    setStore("nexus2-notebooks", notebooks().filter((n) => n.id !== currentNotebookId));
    currentNotebookId = null; renderNotebooks(); showView("chat");
  });
  $("#nxaiNotebookAsk").addEventListener("click", () => {
    saveNotebook();
    showView("chat");
    els.input.value = "@notebook Summarize this notebook and quiz me on the key points.";
    els.input.focus();
  });

  /* ---------------- library ---------------- */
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
  function renderLibrary() {
    const chatsEl = $("#nxaiLibraryChats"), promptsEl = $("#nxaiLibraryPrompts"), memEl = $("#nxaiLibraryMemory");
    if (!chatsEl) return;
    const chats = savedChats();
    chatsEl.innerHTML = chats.length ? "" : '<div class="nxai-empty-note">No saved chats yet — chat with Nexus AI and it saves here automatically.</div>';
    for (const c of chats) {
      const card = document.createElement("div");
      card.className = "nxai-card";
      card.innerHTML = `<strong>${esc(c.title || "Chat")}</strong>
        <small>${esc(c.at ? new Date(c.at).toLocaleString() : "")} · ${(c.messages || []).length} messages</small>
        <div class="row"><button type="button" data-act="load">Open</button>
        <button type="button" data-act="export">Export MD</button>
        <button type="button" data-act="del">Delete</button></div>`;
      card.addEventListener("click", (e) => {
        const act = e.target.closest("[data-act]")?.dataset.act;
        if (act === "load") loadChat(c);
        else if (act === "export") exportChat(c.messages, c.title);
        else if (act === "del") {
          setStore("nexus2-chats", savedChats().filter((x) => x.id !== c.id));
          renderChatList(); renderLibrary();
        }
      });
      chatsEl.appendChild(card);
    }
    const custom = store("nexus2-ai-prompts", []);
    const all = [...BUILTIN_PROMPTS.map(([name, text]) => ({ name, text })),
      ...(Array.isArray(custom) ? custom.filter((p) => p && p.name && p.text) : [])];
    promptsEl.innerHTML = "";
    for (const p of all) {
      const card = document.createElement("div");
      card.className = "nxai-card";
      card.innerHTML = `<strong>${esc(p.name)}</strong><p>${esc(p.text.slice(0, 110))}</p>
        <div class="row"><button type="button">Use prompt</button></div>`;
      card.querySelector("button").addEventListener("click", () => {
        showView("chat"); els.input.value = p.text; autoGrow(); els.input.focus();
        const ph = p.text.match(/\[[^\]]+\]/);
        if (ph) els.input.setSelectionRange(ph.index, ph.index + ph[0].length);
      });
      promptsEl.appendChild(card);
    }
    const facts = memoryFacts();
    memEl.innerHTML = facts.length ? "" : '<div class="nxai-empty-note">No memories yet. Type “remember that …” in chat.</div>';
    facts.forEach((f, i) => {
      const card = document.createElement("div");
      card.className = "nxai-card"; card.style.marginBottom = "10px";
      card.innerHTML = `<p>• ${esc(f)}</p><div class="row"><button type="button">Forget</button></div>`;
      card.querySelector("button").addEventListener("click", () => {
        const list = memoryFacts(); list.splice(i, 1);
        setStore("nexus2-ai-memory", list); renderLibrary();
      });
      memEl.appendChild(card);
    });
  }

  /* ---------------- images ---------------- */
  function renderImages() {
    const grid = $("#nxaiImageGrid");
    const imgs = store("nexus2-ai-images", []);
    grid.innerHTML = "";
    for (const img of (Array.isArray(imgs) ? imgs : [])) {
      const fig = document.createElement("figure");
      fig.innerHTML = `<img alt="${esc(img.prompt)}" src="${img.src}">
        <figcaption><span>${esc(img.prompt)}</span><a href="${img.src}" download="nexus-image.jpg">Download</a></figcaption>`;
      grid.appendChild(fig);
    }
  }
  $("#nxaiImageForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const prompt = $("#nxaiImagePrompt").value.trim();
    if (!prompt) return;
    const btn = $("#nxaiImageBtn"), status = $("#nxaiImageStatus");
    btn.disabled = true; status.textContent = "Creating image… this can take up to a minute.";
    try {
      const res = await fetch("/api/image", { method: "POST",
        headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify({ prompt }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.image) throw new Error(d.error || `Image failed (HTTP ${res.status}).`);
      const imgs = store("nexus2-ai-images", []);
      imgs.unshift({ prompt, src: d.image, at: new Date().toISOString() });
      try { setStore("nexus2-ai-images", imgs.slice(0, 12)); } catch {}
      status.textContent = "Done" + (d.provider ? " · " + d.provider : "") + ".";
      renderImages();
    } catch (err) { status.textContent = err.message || "Image failed."; }
    finally { btn.disabled = false; }
  });

  /* ---------------- scheduled ---------------- */
  function scheduled() { const v = store("nexus2-scheduled", []); return Array.isArray(v) ? v : []; }
  function renderScheduled() {
    const list = scheduled();
    const el = $("#nxaiSchedList");
    el.innerHTML = list.length ? "" : '<div class="nxai-empty-note">Nothing scheduled yet.</div>';
    for (const s of list) {
      const card = document.createElement("div");
      card.className = "nxai-card";
      const due = new Date(s.when) <= new Date();
      card.innerHTML = `<strong>${esc(s.title)}</strong><p>${esc(s.prompt)}</p>
        <small>${esc(new Date(s.when).toLocaleString())} · ${esc(s.repeat)}${due ? " · due now" : ""}</small>
        <div class="row"><button type="button" data-act="run">Run now</button>
        <button type="button" data-act="del">Delete</button></div>`;
      card.addEventListener("click", (e) => {
        const act = e.target.closest("[data-act]")?.dataset.act;
        if (act === "run") runScheduled(s);
        else if (act === "del") {
          setStore("nexus2-scheduled", scheduled().filter((x) => x.id !== s.id));
          renderScheduled(); checkDue();
        }
      });
      el.appendChild(card);
    }
  }
  function runScheduled(s) {
    /* advance repeat / remove once */
    let list = scheduled();
    if (s.repeat === "daily" || s.repeat === "weekly") {
      const next = new Date(s.when);
      next.setDate(next.getDate() + (s.repeat === "daily" ? 1 : 7));
      list = list.map((x) => x.id === s.id ? { ...x, when: next.toISOString() } : x);
    } else list = list.filter((x) => x.id !== s.id);
    setStore("nexus2-scheduled", list);
    newChat();
    send(s.prompt);
    checkDue();
  }
  function checkDue() {
    const due = scheduled().filter((s) => new Date(s.when) <= new Date());
    if (!due.length) { els.due.hidden = true; return; }
    els.due.hidden = false;
    els.due.innerHTML = `⏰ <strong>${esc(due[0].title)}</strong> is due.` +
      `<button type="button" id="nxaiDueRun">Run now</button>` +
      `<button type="button" id="nxaiDueDismiss">Dismiss</button>`;
    $("#nxaiDueRun").addEventListener("click", () => runScheduled(due[0]));
    $("#nxaiDueDismiss").addEventListener("click", () => { els.due.hidden = true; });
  }
  $("#nxaiSchedForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = $("#nxaiSchedTitle").value.trim(), prompt = $("#nxaiSchedPrompt").value.trim(),
      when = $("#nxaiSchedWhen").value, repeat = $("#nxaiSchedRepeat").value;
    if (!title || !prompt || !when) return;
    const list = scheduled();
    list.push({ id: Date.now().toString(36), title, prompt,
      when: new Date(when).toISOString(), repeat });
    setStore("nexus2-scheduled", list.slice(-50));
    e.target.reset(); renderScheduled(); checkDue();
    toast("Scheduled");
  });

  /* ---------------- composer wiring ---------------- */
  function autoGrow() {
    /* Grow with wrapped text to a cap, then scroll inside the box.
       Never wider than the composer, never clipped. */
    const cap = Math.max(72, Math.min(180, Math.round(window.innerHeight * 0.38)));
    els.input.style.height = "auto";
    const needed = els.input.scrollHeight;
    els.input.style.height = Math.min(cap, needed) + "px";
    els.input.style.overflowY = needed > cap ? "auto" : "hidden";
    if (needed > cap && els.input.selectionStart >= els.input.value.length)
      els.input.scrollTop = els.input.scrollHeight;
  }
  window.addEventListener("resize", autoGrow);
  window.addEventListener("orientationchange", () => setTimeout(autoGrow, 60));
  els.input.addEventListener("input", () => { autoGrow(); syncAtMenu(); });
  els.input.addEventListener("keydown", (e) => {
    if (!els.atMenu.hidden && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const items = [...els.atMenu.querySelectorAll(".nxai-menu-item")];
      const cur = items.findIndex((i) => i.classList.contains("active"));
      const next = e.key === "ArrowDown" ? Math.min(items.length - 1, cur + 1) : Math.max(0, cur - 1);
      items.forEach((i, j) => i.classList.toggle("active", j === next));
      return;
    }
    if (!els.atMenu.hidden && (e.key === "Enter" || e.key === "Tab")) {
      const active = els.atMenu.querySelector(".nxai-menu-item.active") ||
        els.atMenu.querySelector(".nxai-menu-item");
      if (active) { e.preventDefault(); active.click(); return; }
    }
    if (e.key === "Escape") hideMenus();
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  });
  els.form.addEventListener("submit", (e) => { e.preventDefault(); send(); });
  /* explicit @ button (phone keyboards hide the hint): insert @, open menu */
  const atBtn = $("#nxaiAtBtn");
  if (atBtn) atBtn.addEventListener("click", () => {
    const pos = els.input.selectionStart ?? els.input.value.length;
    const before = els.input.value.slice(0, pos);
    const insert = before && !/\s$/.test(before) ? " @" : "@";
    els.input.value = before + insert + els.input.value.slice(pos);
    els.input.focus();
    els.input.setSelectionRange(before.length + insert.length, before.length + insert.length);
    autoGrow(); syncAtMenu();
  });
  /* iPhone keyboard: shrink app to visual viewport so composer stays visible */
  if (window.visualViewport) {
    const fitVv = () => document.documentElement.style.setProperty(
      "--nx-vvh", window.visualViewport.height + "px");
    window.visualViewport.addEventListener("resize", fitVv);
    window.visualViewport.addEventListener("scroll", fitVv);
    fitVv();
  }
  els.stop.addEventListener("click", () => { if (abortCtrl) abortCtrl.abort(); });

  function setMode(next) {
    mode = next;
    els.modeChat.classList.toggle("on", mode === "chat");
    els.modeTask.classList.toggle("on", mode === "task");
    els.modeChat.setAttribute("aria-pressed", String(mode === "chat"));
    els.modeTask.setAttribute("aria-pressed", String(mode === "task"));
    els.modeHint.textContent = mode === "task"
      ? "Task mode: Nexus AI plans steps, then does the work."
      : "Chat answers directly. Task plans steps, then does the work.";
  }
  els.modeChat.addEventListener("click", () => setMode("chat"));
  els.modeTask.addEventListener("click", () => setMode("task"));

  const SUGGESTIONS = [
    ["✦", "Plan my day around NVDA and KLAC earnings", "Plan my day around NVDA and KLAC earnings. What should I watch, step by step?"],
    ["▤", "Study notes from my notebook", "@notebook Turn my notebook into study notes with a quick quiz."],
    ["⌕", "What's the latest news that matters today?", "@news What's the latest news that matters today?"],
    ["✎", "Help me write something great", "@write Help me write something great. Ask me what it's for first."],
  ];
  els.suggestions.innerHTML = SUGGESTIONS.map(([icon, label], i) =>
    `<button type="button" data-sug="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.4L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.6z"/></svg>${esc(label)}</button>`).join("");
  els.suggestions.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sug]");
    if (b) send(SUGGESTIONS[Number(b.dataset.sug)][2]);
  });

  /* @ menu */
  function syncAtMenu() {
    const m = els.input.value.slice(0, els.input.selectionStart).match(/@(\w*)$/);
    if (!m) { els.atMenu.hidden = true; return; }
    const q = m[1].toLowerCase();
    const items = SKILLS.filter(([tag]) => tag.startsWith(q));
    if (!items.length) { els.atMenu.hidden = true; return; }
    els.atMenu.innerHTML = items.map(([tag, desc], i) =>
      `<button type="button" class="nxai-menu-item${i === 0 ? " active" : ""}" data-tag="${tag}" role="option">
        <span class="tag">@${tag}</span><span class="grow"><small>${esc(desc)}</small></span></button>`).join("");
    els.atMenu.hidden = false;
  }
  els.atMenu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tag]");
    if (!b) return;
    const tag = b.dataset.tag;
    if (tag === "files") { els.atMenu.hidden = true; els.file.click(); return; }
    const pos = els.input.selectionStart;
    const before = els.input.value.slice(0, pos).replace(/@\w*$/, "@" + tag + " ");
    els.input.value = before + els.input.value.slice(pos);
    els.atMenu.hidden = true;
    els.input.focus();
    els.input.setSelectionRange(before.length, before.length);
    autoGrow();
  });

  /* + menu */
  function hideMenus() { els.atMenu.hidden = true; els.plusMenu.hidden = true;
    els.plusBtn.setAttribute("aria-expanded", "false"); }
  els.plusBtn.addEventListener("click", () => {
    const open = els.plusMenu.hidden;
    hideMenus();
    if (!open) return;
    els.plusMenu.innerHTML = [
      ["file", "Attach a file", ".txt .md .json .csv .js — analyzed in chat"],
      ["image", "Create an image", "Open Images"],
      ["library", "Prompt templates & memory", "Open Library"],
      ["notebook", "New notebook", "Notes Nexus AI can use"],
      ["scheduled", "Schedule a prompt", "Run it later"],
      ["live", ($("#nxaiLive").checked ? "✓ " : "") + "Live search", "Web results with sources"],
      ["export", "Export this chat", "Markdown download"],
    ].map(([act, label, desc]) =>
      `<button type="button" class="nxai-menu-item" data-plus="${act}" role="menuitem">
        <span class="grow">${esc(label)}<small>${esc(desc)}</small></span></button>`).join("");
    els.plusMenu.hidden = false;
    els.plusBtn.setAttribute("aria-expanded", "true");
  });
  els.plusMenu.addEventListener("click", (e) => {
    const act = e.target.closest("[data-plus]")?.dataset.plus;
    hideMenus();
    if (act === "file") els.file.click();
    else if (act === "image") showView("images");
    else if (act === "library") showView("library");
    else if (act === "notebook") $("#nxaiNewNotebook").click();
    else if (act === "scheduled") showView("scheduled");
    else if (act === "live") { const t = $("#nxaiLive"); t.checked = !t.checked;
      try { localStorage.setItem("nexus2-live-search", t.checked ? "1" : "0"); } catch {}
      toast("Live search " + (t.checked ? "on" : "off")); }
    else if (act === "export") exportChat();
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".nxai-composer-wrap")) hideMenus();
  });

  /* files */
  const FILE_EXTS = [".txt", ".md", ".json", ".csv", ".js", ".log"];
  function renderChips() {
    els.chips.hidden = !pendingFiles.length;
    els.chips.innerHTML = pendingFiles.map((f, i) =>
      `<span class="nxai-chip">${esc(f.name)} (${f.content.length.toLocaleString()} chars${f.truncated ? ", truncated" : ""})
       <button type="button" data-chip="${i}" aria-label="Remove ${esc(f.name)}">×</button></span>`).join("");
  }
  els.chips.addEventListener("click", (e) => {
    const b = e.target.closest("[data-chip]");
    if (b) { pendingFiles.splice(Number(b.dataset.chip), 1); renderChips(); }
  });
  async function handleFiles(fileList) {
    const bad = [];
    for (const file of [...(fileList || [])]) {
      if (!FILE_EXTS.some((ext) => file.name.toLowerCase().endsWith(ext))) { bad.push(file.name); continue; }
      try {
        const raw = await file.text();
        const used = pendingFiles.reduce((n, f) => n + f.content.length, 0);
        const room = Math.max(0, 110000 - used);
        if (!room) { bad.push(file.name + " (total file limit)"); continue; }
        pendingFiles.push({ name: file.name, content: raw.slice(0, Math.min(60000, room)),
          truncated: raw.length > Math.min(60000, room) });
      } catch { bad.push(file.name); }
    }
    renderChips();
    if (pendingFiles.length) toast("Attached — included in your next message");
    if (bad.length) toast("Only .txt/.md/.json/.csv/.js files: skipped " + bad.join(", "));
    els.input.focus();
  }
  els.file.addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });
  ["dragenter", "dragover"].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
  document.addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer?.files?.length) { showView("chat"); handleFiles(e.dataTransfer.files); }
  });

  /* voice input: browser speech recognition first, recorded-audio
     transcription fallback for browsers without it (incl. some iOS). */
  let voiceRecorder = null, voiceChunks = [], voiceStream = null;
  async function recordedVoice() {
    if (voiceRecorder && voiceRecorder.state === "recording") { voiceRecorder.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast("Voice input isn't supported in this browser — type instead"); return;
    }
    try {
      voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceChunks = [];
      voiceRecorder = new MediaRecorder(voiceStream);
      voiceRecorder.ondataavailable = (e) => { if (e.data?.size) voiceChunks.push(e.data); };
      voiceRecorder.onstop = async () => {
        els.mic.classList.remove("listening");
        voiceStream?.getTracks().forEach((t) => t.stop()); voiceStream = null;
        const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || "audio/webm" });
        if (!blob.size) { toast("No speech heard — try again closer to the mic"); return; }
        toast("Transcribing voice…");
        const dataUrl = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
        try {
          const res = await fetch("/api/ai/transcribe", { method: "POST", headers: { "Content-Type": "application/json" },
            credentials: "same-origin", body: JSON.stringify({ audio: dataUrl, mime: blob.type }) });
          const d = await res.json().catch(() => ({}));
          if (!res.ok || !d.text) throw new Error(d.error || "Voice transcription failed");
          els.input.value = (els.input.value ? els.input.value + " " : "") + d.text.trim();
          autoGrow(); els.input.focus();
        } catch (err) { toast(err.message || "Voice transcription failed"); }
      };
      voiceRecorder.start();
      els.mic.classList.add("listening");
      toast("Recording… tap mic again to stop");
    } catch { toast("Microphone blocked — allow it in the browser address bar"); }
  }
  els.mic.addEventListener("click", () => {
    if (voiceRecorder && voiceRecorder.state === "recording") { voiceRecorder.stop(); return; }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { recordedVoice(); return; }
    const rec = new SR();
    rec.lang = "en-US"; rec.interimResults = true;
    els.mic.classList.add("listening");
    rec.onresult = (e) => {
      let text = "";
      for (const r of e.results) text += r[0].transcript;
      els.input.value = text; autoGrow();
    };
    rec.onend = () => els.mic.classList.remove("listening");
    rec.onerror = (e) => { els.mic.classList.remove("listening");
      if (e && (e.error === "network" || e.error === "service-not-allowed" || e.error === "language-not-supported")) recordedVoice();
      else toast(e && e.error === "not-allowed" ? "Microphone blocked — allow it in the browser address bar"
        : e && e.error === "no-speech" ? "No speech heard — try again closer to the mic"
        : "Voice input stopped — check microphone permission"); };
    try { rec.start(); } catch { els.mic.classList.remove("listening"); recordedVoice(); }
  });

  /* ---------------- settings ---------------- */
  const personaSel = $("#nxaiPersona"), intelSel = $("#nxaiIntel"),
    liveToggle = $("#nxaiLive"), ttsToggle = $("#nxaiTts"),
    rateEl = $("#nxaiTtsRate"), rateVal = $("#nxaiTtsRateVal");
  personaSel.value = persona;
  personaSel.addEventListener("change", () => { persona = personaSel.value; savePrefs(); });
  try { intelSel.value = localStorage.getItem("nexus2-intelligence") || "auto"; } catch {}
  intelSel.addEventListener("change", () => {
    try { localStorage.setItem("nexus2-intelligence", intelSel.value); } catch {}
  });
  try { liveToggle.checked = localStorage.getItem("nexus2-live-search") === "1"; } catch {}
  liveToggle.addEventListener("change", () => {
    try { localStorage.setItem("nexus2-live-search", liveToggle.checked ? "1" : "0"); } catch {}
  });
  try { ttsToggle.checked = localStorage.getItem("nexus2-ai-tts") === "1"; } catch {}
  ttsToggle.addEventListener("change", () => {
    try { localStorage.setItem("nexus2-ai-tts", ttsToggle.checked ? "1" : "0"); } catch {}
    if (!ttsToggle.checked && "speechSynthesis" in window) speechSynthesis.cancel();
  });
  rateEl.value = String(ttsRate);
  rateVal.textContent = ttsRate.toFixed(2) + "×";
  rateEl.addEventListener("input", () => {
    ttsRate = clampRate(rateEl.value);
    rateVal.textContent = ttsRate.toFixed(2) + "×"; savePrefs();
  });
  $("#nxaiExportBtn").addEventListener("click", () => exportChat());
  $("#nxaiClearChatsBtn").addEventListener("click", () => {
    if (!confirm("Delete all saved chats?")) return;
    setStore("nexus2-chats", []); currentChatId = null;
    renderChatList(); renderLibrary(); toast("Saved chats deleted");
  });
  $("#nxaiSignOutBtn").addEventListener("click", async () => {
    await fetch("/api/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    location.href = "/";
  });

  /* ---------------- boot ---------------- */
  fetch("/api/me", { credentials: "same-origin" }).then((r) => r.json()).then((d) => {
    me = d || me;
    els.userName.textContent = me.guest ? "Guest" : (me.name || "Nexus user");
    els.userSub.textContent = me.guest ? "Guest — sign in for models" : "Signed in";
    els.avatar.textContent = (me.guest ? "G" : (me.name || "N")[0]).toUpperCase();
    $("#nxaiSignInLink").hidden = !me.guest;
    $("#nxaiSignOutBtn").hidden = !!me.guest;
    renderMessages();
  }).catch(() => {});
  renderChatList(); renderNotebooks(); renderImages(); renderScheduled(); checkDue();
  setInterval(checkDue, 60000);
  loadModels(false);
  renderMessages(); autoGrow();

  /* deep links: /ai?q=... runs it, /ai?view=images|library|scheduled|settings */
  try {
    const params = new URLSearchParams(location.search);
    const view = params.get("view");
    if (view && TITLES[view]) showView(view);
    if (params.get("mode") === "task") setMode("task");
    const q = params.get("q");
    if (q) { els.input.value = q; autoGrow(); setTimeout(() => send(q), 450); }
    else els.input.focus();
  } catch { els.input.focus(); }
})();

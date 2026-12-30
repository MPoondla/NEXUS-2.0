(function () {
  "use strict";
  if (window.__nexusCloudLoaded) return;
  window.__nexusCloudLoaded = true;

  var STORAGE_KEY = "nexus-cloud-history";
  var MAX_STORED = 60;

  var style = document.createElement("style");
  style.textContent = [
    "#nexus-ai-root{position:fixed;right:22px;bottom:22px;z-index:2147483000;font-family:'Segoe UI',Arial,sans-serif;color:#edf3fa;text-align:left}",
    "#nexus-ai-root *{box-sizing:border-box}",
    "#nexusAiButton{display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:0 20px;border:1px solid rgba(126,180,255,.65);border-radius:999px;background:linear-gradient(135deg,#3c4043 0%,#303134 55%,#202124 100%);color:#eef5ff;font-size:13px;font-weight:600;letter-spacing:.04em;cursor:pointer;box-shadow:0 12px 34px rgba(0,0,0,.5),0 0 0 1px rgba(126,180,255,.12) inset;position:relative;overflow:hidden}",
    "#nexusAiButton:hover{background:linear-gradient(135deg,#3c4043 0%,#303134 55%,#202124 100%)}",
    "#nexusAiButton .nc-cloud-ico{font-size:16px;line-height:1;filter:drop-shadow(0 0 6px rgba(126,180,255,.8))}",
    "#nexus-ai-panel{position:fixed;right:22px;bottom:84px;width:min(392px,calc(100vw - 32px));height:min(600px,calc(100vh - 120px));display:flex;flex-direction:column;border:1px solid #5f6368;border-radius:28px;background:#202124;box-shadow:0 28px 80px rgba(0,0,0,.68),0 0 0 1px rgba(126,180,255,.08) inset;overflow:hidden;text-align:left}",
    "#nexus-ai-panel[hidden]{display:none}",
    ".nc-head{position:relative;overflow:hidden;padding:14px 14px 12px;border-bottom:1px solid rgba(126,180,255,.16);background:radial-gradient(ellipse at 20% -20%,rgba(84,148,255,.35),transparent 60%),linear-gradient(180deg,#303134 0%,#202124 100%)}",
    ".nc-sky{position:absolute;inset:0;pointer-events:none;overflow:hidden}",
    ".nc-cloud{position:absolute;border-radius:999px;background:radial-gradient(closest-side,rgba(160,205,255,.42),rgba(160,205,255,0) 72%);filter:blur(1px)}",
    ".nc-cloud.c1{width:120px;height:46px;top:4px;left:-30px;animation:nc-drift 16s linear infinite}",
    ".nc-cloud.c2{width:160px;height:54px;top:26px;right:-40px;opacity:.65;animation:nc-drift-rev 22s linear infinite}",
    ".nc-cloud.c3{width:84px;height:34px;bottom:-6px;left:38%;opacity:.5;animation:nc-drift 12s linear infinite}",
    ".nc-star{position:absolute;width:2px;height:2px;border-radius:50%;background:#cfe3ff;opacity:.75;animation:nc-twinkle 2.6s ease-in-out infinite}",
    "@keyframes nc-drift{0%{transform:translateX(0)}50%{transform:translateX(46px)}100%{transform:translateX(0)}}",
    "@keyframes nc-drift-rev{0%{transform:translateX(0)}50%{transform:translateX(-52px)}100%{transform:translateX(0)}}",
    "@keyframes nc-twinkle{0%,100%{opacity:.25}50%{opacity:.9}}",
    ".nc-head-row{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px}",
    ".nc-id{display:flex;align-items:center;gap:10px}",
    ".nc-badge{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;border:1px solid rgba(126,180,255,.5);background:rgba(30,74,135,.55);font-size:17px;line-height:1;box-shadow:0 0 18px rgba(96,160,255,.35)}",
    ".nc-title{margin:0;font-size:14px;font-weight:700;letter-spacing:.05em;color:#eef5ff;line-height:1.15}",
    ".nc-sub{display:flex;align-items:center;gap:6px;margin-top:3px;font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:#8fb2d8}",
    ".nc-sub .nc-dot{width:6px;height:6px;border-radius:50%;background:#55e0a8;box-shadow:0 0 8px #55e0a8;animation:nc-pulse 1.8s ease-in-out infinite}",
    "@keyframes nc-pulse{0%,100%{opacity:.5}50%{opacity:1}}",
    ".nc-actions{position:relative;display:flex;gap:6px}",
    ".nc-actions button{min-height:28px;padding:0 9px;border:1px solid rgba(126,180,255,.25);border-radius:8px;background:rgba(10,22,38,.6);color:#a9c2dd;font-size:11px;cursor:pointer}",
    ".nc-actions button:hover{color:#fff;border-color:rgba(126,180,255,.55);background:rgba(30,74,135,.5)}",
    ".nc-metrics{position:relative;display:flex;gap:6px;margin-top:10px}",
    ".nc-chip{flex:1;padding:5px 8px;border:1px solid rgba(126,180,255,.14);border-radius:8px;background:rgba(8,18,32,.55);text-align:center}",
    ".nc-chip b{display:block;font-size:12px;font-weight:700;color:#cfe4ff;letter-spacing:.02em}",
    ".nc-chip span{display:block;margin-top:1px;font-size:8.5px;letter-spacing:.1em;text-transform:uppercase;color:#7e9bbd}",
    ".nc-messages{flex:1;overflow-y:auto;padding:14px 14px 6px;display:flex;flex-direction:column;gap:10px;background:radial-gradient(ellipse at 50% 0%,rgba(40,90,160,.14),transparent 65%),#202124;scrollbar-width:thin;scrollbar-color:#223a57 transparent}",
    ".nc-row{display:flex;flex-direction:column;max-width:90%;gap:3px}",
    ".nc-row.user{align-self:flex-end;align-items:flex-end}",
    ".nc-row.assistant{align-self:flex-start;align-items:flex-start}",
    ".nc-bubble{padding:9px 12px;border-radius:13px;font-size:13px;line-height:1.52;white-space:pre-wrap;overflow-wrap:anywhere;font-family:'Segoe UI',Arial,sans-serif}",
    ".nc-bubble a{color:#8fc2ff;text-decoration:underline;text-underline-offset:2px;word-break:break-all;cursor:pointer}",
    ".nc-bubble a:hover{color:#c4ddff}",
    ".nc-row.user .nc-bubble{background:#8ab4f8;color:#202124;border-bottom-right-radius:4px}",
    ".nc-row.assistant .nc-bubble{background:linear-gradient(180deg,#303134,#303134);border:1px solid #5f6368;color:#dbe6f4;border-bottom-left-radius:4px}",
    ".nc-row.error .nc-bubble{background:rgba(255,107,87,.08);border:1px solid rgba(255,107,87,.35);color:#ffb4a9}",
    ".nc-meta{font-size:9.5px;letter-spacing:.06em;color:#5f7c9c;padding:0 4px}",
    ".nc-thinking{display:inline-flex;align-items:center;gap:8px}",
    ".nc-dots{display:inline-flex;gap:3px}",
    ".nc-dots i{width:5px;height:5px;border-radius:50%;background:#7fb3ff;display:inline-block;animation:nc-bounce 1.1s ease-in-out infinite}",
    ".nc-dots i:nth-child(2){animation-delay:.16s}",
    ".nc-dots i:nth-child(3){animation-delay:.32s}",
    "@keyframes nc-bounce{0%,60%,100%{transform:translateY(0);opacity:.35}30%{transform:translateY(-4px);opacity:1}}",
    ".nc-timer{font-variant-numeric:tabular-nums;font-size:11px;color:#8ab4e8}",
    ".nc-form{display:flex;gap:8px;padding:10px;border-top:1px solid rgba(126,180,255,.14);background:#171717;margin:0}",
    ".nc-form textarea{flex:1;min-height:44px;max-height:120px;resize:none;padding:11px 12px;border:1px solid #5f6368;border-radius:11px;background:#202124;color:#edf3fa;font:inherit;font-size:13px;outline:none;margin:0}",
    ".nc-form textarea:focus{border-color:#3f7ad4;box-shadow:0 0 0 2px rgba(63,122,212,.18)}",
    ".nc-form button{min-width:74px;border:1px solid rgba(126,180,255,.6);border-radius:11px;background:#8ab4f8;color:#202124;font-size:12px;font-weight:600;cursor:pointer;padding:0 14px}",
    ".nc-form button:hover:not(:disabled){background:#aecbfa}",
    ".nc-form button:disabled{opacity:.45;cursor:default}",
    ".nc-model-row{position:relative;display:flex;gap:6px;align-items:center;margin-top:10px}.nc-model-row select{flex:1;min-width:0;min-height:34px;border:1px solid rgba(126,180,255,.35);border-radius:9px;background:rgba(8,18,32,.75);color:#eef5ff;padding:0 8px;font-size:12px}.nc-model-row button{min-height:34px;padding:0 9px;border:1px solid rgba(126,180,255,.25);border-radius:9px;background:rgba(10,22,38,.6);color:#a9c2dd;font-size:11px;cursor:pointer}.nc-model-status{position:relative;margin-top:5px;font-size:10px;color:#8fb2d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".nc-note{margin:0;padding:0 12px 9px;font-size:9.5px;line-height:1.45;color:#5d7693;background:#171717}",
    "@media (max-width:600px){#nexus-ai-root{right:12px;bottom:12px}#nexus-ai-panel{right:12px;bottom:72px;width:calc(100vw - 24px);height:min(72vh,540px)}}"
  ].join("\n");
  style.textContent += [
    "#nexusAiButton .nc-fox-ico{font-size:22px;line-height:1}",
    ".nc-avatar-row{position:relative;display:flex;gap:6px;align-items:center;margin-top:10px;flex-wrap:wrap}",
    ".nc-avatar-row span{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#8fb2d8}",
    ".nc-avatar-btn{width:32px;height:32px;border-radius:50%;border:1px solid rgba(126,180,255,.3);background:rgba(10,22,38,.6);font-size:17px;cursor:pointer;padding:0}",
    ".nc-avatar-btn.active{border-color:#8ab4f8;background:rgba(30,74,135,.7);box-shadow:0 0 0 2px rgba(138,180,248,.35)}",
    ".nc-chips{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px 0;background:#202124}",
    ".nc-chip-btn{border:1px solid #5f6368;border-radius:999px;background:#303134;color:#e8eaed;font-size:12px;padding:6px 12px;cursor:pointer}",
    ".nc-chip-btn:hover{border-color:#8ab4f8}"
  ].join("\n");
  document.head.appendChild(style);

  var root = document.createElement("div");
  root.id = "nexus-ai-root";
  root.innerHTML = [
    '<button id="nexusAiButton" type="button" aria-expanded="false" aria-controls="nexus-ai-panel" aria-label="Fox assistant — tap to text Nexus AI"><span class="nc-fox-ico" id="ncFoxIco" aria-hidden="true">\u{1F98A}</span><span>Fox \u00b7 tap to text</span></button>',
    '<section id="nexus-ai-panel" aria-label="Fox assistant — Nexus AI" hidden>',
    '  <header class="nc-head">',
    '    <div class="nc-sky" aria-hidden="true">',
    '      <span class="nc-cloud c1"></span><span class="nc-cloud c2"></span><span class="nc-cloud c3"></span>',
    '      <span class="nc-star" style="top:12px;left:58%"></span>',
    '      <span class="nc-star" style="top:30px;left:70%;animation-delay:.9s"></span>',
    '      <span class="nc-star" style="top:8px;left:84%;animation-delay:1.5s"></span>',
    '      <span class="nc-star" style="top:40px;left:44%;animation-delay:.4s"></span>',
    '    </div>',
    '    <div class="nc-head-row">',
    '      <div class="nc-id">',
    '        <span class="nc-badge" id="ncFoxBadge" aria-hidden="true">\u{1F98A}</span>',
    '        <div><h2 class="nc-title">Fox \u00b7 Nexus AI</h2><div class="nc-sub"><span class="nc-dot"></span><span>Tap a chip or type below</span></div></div>',
    '      </div>',
    '      <div class="nc-actions">',
    '        <button id="nexusAiClear" type="button">Clear</button>',
    '        <button id="nexusAiClose" type="button" aria-label="Close Nexus AI">\u00d7</button>',
    '      </div>',
    '    </div>',
    '    <div class="nc-metrics" aria-hidden="true">',
    '      <div class="nc-chip"><b id="ncMetricLast">\u2014</b><span>last think</span></div>',
    '      <div class="nc-chip"><b id="ncMetricAvg">\u2014</b><span>avg think</span></div>',
    '      <div class="nc-chip"><b id="ncMetricCount">0</b><span>replies</span></div>',
    '    </div>',
    '    <div class="nc-model-row"><select id="nexusAiModel" aria-label="Nexus AI model"><option value="">Default \u2014 Nexus AI auto (loading models\u2026)</option></select><button id="nexusAiModelsRefresh" type="button" title="Refresh Gemini, OpenAI, Muse and Groq model lists">\u21bb Models</button></div>',
    '    <div class="nc-model-status" id="nexusAiModelStatus">Loading models\u2026</div>',
    '    <div class="nc-avatar-row" role="group" aria-label="Change Fox avatar"><span>Change avatar</span></div>',
    '  </header>',
    '  <div class="nc-chips" aria-label="Tap to text quick prompts">',
    '    <button type="button" class="nc-chip-btn" data-nc-prompt="Tell me a fun fact">\u{1F389} Fun fact</button>',
    '    <button type="button" class="nc-chip-btn" data-nc-prompt="What is in the news today?">\u{1F4F0} News today</button>',
    '    <button type="button" class="nc-chip-btn" data-nc-prompt="Give me a secret code hint">\u{1F575}\uFE0F Secret hint</button>',
    '    <button type="button" class="nc-chip-btn" data-nc-prompt="Tell me a joke">\u{1F602} Joke</button>',
    '  </div>',
    '  <div id="nexusAiMessages" class="nc-messages" role="log" aria-live="polite"></div>',
    '  <form id="nexusAiForm" class="nc-form">',
    '    <textarea id="nexusAiInput" rows="1" placeholder="Text Fox anything..." aria-label="Message Fox, the Nexus AI assistant"></textarea>',
    '    <button id="nexusAiSend" type="submit">Send</button>',
    '  </form>',
    '  <p class="nc-note">Fox is Nexus AI. It can make mistakes — check important answers. Your avatar choice is saved in this browser.</p>',
    '</section>'
  ].join("\n");
  document.body.appendChild(root);

  var button = document.getElementById("nexusAiButton");
  var panel = document.getElementById("nexus-ai-panel");
  var list = document.getElementById("nexusAiMessages");
  var form = document.getElementById("nexusAiForm");
  var input = document.getElementById("nexusAiInput");
  var sendButton = document.getElementById("nexusAiSend");
  var metricLast = document.getElementById("ncMetricLast");
  var metricAvg = document.getElementById("ncMetricAvg");
  var metricCount = document.getElementById("ncMetricCount");
  var modelSel = document.getElementById("nexusAiModel");
  var modelStatus = document.getElementById("nexusAiModelStatus");
  var validModel = function (v) { return /^(gemini|openai|muse|groq):.+/.test(String(v || "")) ? String(v) : ""; };
  var savedModel = "";
  try { savedModel = validModel(localStorage.getItem("nexus1-ai-model")); } catch (e) {}
  var modelCatalogLoading = null;
  function renderModelCatalog(data) {
    modelSel.innerHTML = "";
    (data.groups || []).forEach(function (group) {
      var models = Array.isArray(group.models) ? group.models : [];
      if (group.id === "default") {
        var opt = document.createElement("option");
        opt.value = ""; opt.textContent = (models[0] && models[0].label) || "Default \u2014 Nexus AI auto";
        modelSel.appendChild(opt); return;
      }
      var og = document.createElement("optgroup");
      var chatCount = models.filter(function (m) { return m.chat; }).length;
      og.label = models.length ? group.label + " \u2014 " + chatCount + " chat / " + models.length + " total" : group.label;
      if (!models.length) {
        var empty = document.createElement("option");
        empty.value = ""; empty.disabled = true;
        empty.textContent = group.error || (group.label + " models unavailable");
        og.appendChild(empty);
      }
      models.forEach(function (m) {
        var opt = document.createElement("option");
        opt.value = m.id; opt.textContent = m.label || m.id; opt.disabled = !m.chat;
        if (!m.chat) opt.title = "Visible from your key, but not a chat model in Nexus";
        og.appendChild(opt);
      });
      modelSel.appendChild(og);
    });
    if (!modelSel.options.length) {
      var fallback = document.createElement("option");
      fallback.value = ""; fallback.textContent = "Default \u2014 Nexus AI auto";
      modelSel.appendChild(fallback);
    }
    var available = Array.prototype.some.call(modelSel.options, function (o) { return o.value === savedModel && !o.disabled; });
    modelSel.value = available ? savedModel : "";
    savedModel = modelSel.value;
    var counts = {};
    (data.groups || []).forEach(function (g) { counts[g.id] = g.label + " " + (g.models || []).filter(function (m) { return m.chat; }).length + "/" + (g.models || []).length; });
    modelStatus.textContent = [counts.gemini, counts.openai, counts.muse, counts.groq].filter(Boolean).join(" \u00b7 ") + (modelSel.value ? " \u00b7 Using " + modelSel.value : " \u00b7 Using Default");
  }
  function loadModelCatalog(force) {
    if (modelCatalogLoading) return modelCatalogLoading;
    modelStatus.textContent = "Loading models\u2026";
    modelCatalogLoading = fetch("/api/ai/models" + (force ? "?refresh=1" : ""), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || ("HTTP " + r.status)); return d; }); })
      .then(renderModelCatalog)
      .catch(function (e) {
        renderModelCatalog({ groups: [{ id: "default", label: "Default", models: [{ id: "", label: "Default \u2014 Nexus AI auto", chat: true }] }] });
        modelStatus.textContent = "Models unavailable \u2014 using Default. " + (e.message || "");
      })
      .finally(function () { modelCatalogLoading = null; });
    return modelCatalogLoading;
  }
  modelSel.addEventListener("change", function () {
    savedModel = validModel(modelSel.value);
    try { localStorage.setItem("nexus1-ai-model", savedModel); } catch (e) {}
    modelStatus.textContent = savedModel ? "Using " + savedModel : "Using Default \u2014 Nexus AI auto";
  });
  document.getElementById("nexusAiModelsRefresh").addEventListener("click", function () { loadModelCatalog(true); });
  loadModelCatalog(false);

  var messages = [];
  var busy = false;
  var greeted = false;
  var thinkTimes = [];

  try {
    var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) messages = saved.filter(function (m) { return m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant"); });
  } catch (e) { messages = []; }

  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED))); } catch (e) {}
  }
  function scrollToEnd() { list.scrollTop = list.scrollHeight; }
  function fmtSeconds(ms) { return (ms / 1000).toFixed(ms < 10000 ? 2 : 1) + "s"; }

  function trimUrlTail(url) {
    var trailing = "";
    while (/[.,;:!?)\]]$/.test(url)) { trailing = url.slice(-1) + trailing; url = url.slice(0, -1); }
    return { url: url, trailing: trailing };
  }

  // Turns bare URLs and markdown links in assistant replies into real clickable links.
  function appendLinkedText(parent, text) {
    var pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"']+)/g;
    var lastIndex = 0;
    var match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      var href = "";
      var label = "";
      var trailing = "";
      if (typeof match[1] === "string") {
        label = match[1];
        href = match[2];
      } else {
        var parts = trimUrlTail(match[3]);
        href = parts.url;
        label = parts.url;
        trailing = parts.trailing;
      }
      if (/^https?:\/\//i.test(href)) {
        var link = document.createElement("a");
        link.href = href;
        link.textContent = label;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        parent.appendChild(link);
      } else {
        parent.appendChild(document.createTextNode(match[0]));
      }
      if (trailing) parent.appendChild(document.createTextNode(trailing));
      lastIndex = pattern.lastIndex;
    }
    if (lastIndex < text.length) parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }

  function addRow(role, text, metaText, extraClass) {
    var row = document.createElement("div");
    row.className = "nc-row " + role + (extraClass ? " " + extraClass : "");
    var bubble = document.createElement("div");
    bubble.className = "nc-bubble";
    if (role === "assistant") appendLinkedText(bubble, text);
    else bubble.textContent = text;
    row.appendChild(bubble);
    if (metaText) {
      var meta = document.createElement("div");
      meta.className = "nc-meta";
      meta.textContent = metaText;
      row.appendChild(meta);
    }
    list.appendChild(row);
    scrollToEnd();
    return { row: row, bubble: bubble };
  }

  function renderHistory() {
    list.replaceChildren();
    messages.forEach(function (m) { addRow(m.role, m.content); });
    if (messages.length) greeted = true;
  }

  function updateMetrics() {
    if (!thinkTimes.length) { metricLast.textContent = "\u2014"; metricAvg.textContent = "\u2014"; metricCount.textContent = "0"; return; }
    var last = thinkTimes[thinkTimes.length - 1];
    var sum = thinkTimes.reduce(function (a, b) { return a + b; }, 0);
    metricLast.textContent = fmtSeconds(last);
    metricAvg.textContent = fmtSeconds(sum / thinkTimes.length);
    metricCount.textContent = String(thinkTimes.length);
  }

  // Expected think time, scaled to how heavy the request looks.
  function estimateMs(text, historyCount) {
    var len = text.length;
    var base = len < 40 ? 900 : len < 160 ? 1600 : len < 400 ? 2600 : 4000;
    if (historyCount > 4) base += 400;
    return base;
  }

  /* Fox avatar: tap-to-change, saved in this browser */
  var FOX_AVATARS = ["\u{1F98A}", "\u{1F43C}", "\u{1F916}", "\u{1F989}", "\u{1F419}", "\u{1F680}", "\u{1F431}", "\u{1F984}"];
  var foxAvatar = "\u{1F98A}";
  try { var savedAvatar = localStorage.getItem("nexus1-fox-avatar"); if (FOX_AVATARS.indexOf(savedAvatar) >= 0) foxAvatar = savedAvatar; } catch (e) {}
  function applyFoxAvatar() {
    var ico = document.getElementById("ncFoxIco"); if (ico) ico.textContent = foxAvatar;
    var badge = document.getElementById("ncFoxBadge"); if (badge) badge.textContent = foxAvatar;
    document.querySelectorAll(".nc-avatar-btn").forEach(function (b) {
      b.classList.toggle("active", b.dataset.avatar === foxAvatar);
      b.setAttribute("aria-pressed", b.dataset.avatar === foxAvatar ? "true" : "false");
    });
  }
  (function buildAvatarPicker() {
    var row = document.querySelector(".nc-avatar-row"); if (!row) return;
    FOX_AVATARS.forEach(function (a) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "nc-avatar-btn"; b.dataset.avatar = a; b.textContent = a;
      b.setAttribute("aria-label", "Use " + a + " as Fox avatar");
      b.addEventListener("click", function () {
        foxAvatar = a;
        try { localStorage.setItem("nexus1-fox-avatar", a); } catch (e) {}
        applyFoxAvatar(); input.focus();
      });
      row.appendChild(b);
    });
    applyFoxAvatar();
  })();
  document.querySelectorAll("[data-nc-prompt]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      input.value = chip.dataset.ncPrompt;
      input.focus();
      if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event("submit", { cancelable: true }));
    });
  });

  function greet() {
    if (greeted) return;
    greeted = true;
    var hi = "Hey, I'm Fox \u{1F98A} \u2014 your Nexus AI assistant. Tap a chip above or text me anything. You can change my avatar up top!";
    addRow("assistant", hi);
    messages.push({ role: "assistant", content: hi });
    persist();
  }

  function openPanel() {
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    button.querySelector("span:last-child").textContent = "Fox \u00b7 tap to text";
    greet();
    input.focus();
    scrollToEnd();
  }
  function closePanel() {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    button.querySelector("span:last-child").textContent = "Fox \u00b7 tap to text";
  }
  function setBusy(state) {
    busy = state;
    sendButton.disabled = state;
    sendButton.textContent = state ? "Thinking\u2026" : "Send";
  }

  function fail(userRow, text, errorText, retryAfter) {
    if (messages.length && messages[messages.length - 1].role === "user") messages.pop();
    if (userRow && userRow.parentNode) userRow.remove();
    if (!input.value.trim()) input.value = text;
    var shown = errorText;
    if (retryAfter && retryAfter > 0) shown += " (auto-retry available in " + retryAfter + "s)";
    addRow("error", shown);
    persist();
  }

  function startThinking(estimate) {
    var row = document.createElement("div");
    row.className = "nc-row assistant";
    var bubble = document.createElement("div");
    bubble.className = "nc-bubble";
    bubble.innerHTML = '<span class="nc-thinking"><span class="nc-dots"><i></i><i></i><i></i></span><span class="nc-timer">thinking 0.0s</span></span>';
    row.appendChild(bubble);
    list.appendChild(row);
    scrollToEnd();
    var timerEl = bubble.querySelector(".nc-timer");
    var dotsEl = bubble.querySelector(".nc-dots");
    var t0 = Date.now();
    var timer = setInterval(function () {
      var s = fmtSeconds(Date.now() - t0);
      timerEl.textContent = "thinking " + s + " \u00b7 est ~" + (estimate / 1000).toFixed(1) + "s";
      if (Date.now() - t0 > estimate) dotsEl.style.opacity = "0.85";
    }, 100);
    return { row: row, timer: timer };
  }

  async function ask() {
    if (busy) return;
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    if (!panel.hidden) greet();
    input.value = "";
    messages.push({ role: "user", content: text });
    var userRow = addRow("user", text).row;
    var estimate = estimateMs(text, messages.length);
    var thinking = startThinking(estimate);
    var assistantRow = null;
    var assistantBubble = null;
    setBusy(true);
    try {
      var t0 = Date.now();
      var response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(validModel(modelSel.value) ? { model: validModel(modelSel.value) } : {}), messages: (function () {
          var out = messages.slice(-12).map(function (m) { return { role: m.role, content: m.content }; });
          try {
            if (JSON.parse(localStorage.getItem("nexus1-pirate") || "false")) {
              for (var i = out.length - 1; i >= 0; i--) {
                if (out[i].role === "user") { out[i] = { role: "user", content: "(Answer like a friendly pirate, arr.) " + out[i].content }; break; }
              }
            }
          } catch (e) {}
          return out;
        })() })
      });
      if (!response.ok) {
        var data = null;
        try { data = await response.json(); } catch (e) { data = null; }
        clearInterval(thinking.timer);
        thinking.row.remove();
        var errorText = data && data.error ? data.error : "Nexus AI could not answer right now. Please try again.";
        if (response.status === 401) errorText = "Please sign in to the site first (open the site link directly and sign in), then ask Nexus AI again.";
        fail(userRow, text, errorText, data && data.retryAfter ? data.retryAfter : 0);
        return;
      }
      if (!response.body || !response.body.getReader) {
        throw new Error("Streaming responses are not supported by this browser.");
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var pending = "";
      var reply = "";
      var model = "llama3.2:3b";
      var ms = 0;
      function processChunk(line) {
        if (!line.trim()) return;
        var chunk = JSON.parse(line);
        if (chunk.error) throw new Error(chunk.error);
        if (chunk.model) model = chunk.model;
        if (chunk.message && typeof chunk.message.content === "string" && chunk.message.content) {
          reply += chunk.message.content;
          if (!assistantBubble) {
            clearInterval(thinking.timer);
            thinking.row.remove();
            var row = addRow("assistant", "");
            assistantRow = row.row;
            assistantBubble = row.bubble;
          }
          assistantBubble.textContent = reply;
          scrollToEnd();
        }
        if (typeof chunk.elapsedMs === "number") ms = chunk.elapsedMs;
      }
      while (true) {
        var result = await reader.read();
        pending += decoder.decode(result.value || new Uint8Array(), { stream: !result.done });
        var lines = pending.split(/\r?\n/);
        pending = lines.pop();
        lines.forEach(processChunk);
        if (result.done) break;
      }
      if (pending.trim()) processChunk(pending);
      clearInterval(thinking.timer);
      thinking.row.remove();
      reply = reply.trim();
      if (!reply) { fail(userRow, text, "Nexus AI returned an empty reply. Please try again."); return; }
      if (!ms) ms = Date.now() - t0;
      messages.push({ role: "assistant", content: reply });
      persist();
      thinkTimes.push(ms);
      updateMetrics();
      assistantBubble.replaceChildren();
      appendLinkedText(assistantBubble, reply);
      var oldMeta = assistantRow.querySelector(".nc-meta");
      if (oldMeta) oldMeta.remove();
      var meta = document.createElement("div");
      meta.className = "nc-meta";
      meta.textContent = "\u26a1 response in " + fmtSeconds(ms) + " \u00b7 " + model;
      assistantRow.appendChild(meta);
    } catch (error) {
      clearInterval(thinking.timer);
      thinking.row.remove();
      if (assistantRow && assistantRow.parentNode) assistantRow.remove();
      fail(userRow, text, error.message || "Could not reach Nexus AI. Check your connection and try again.");
    } finally {
      setBusy(false);
      input.focus();
      scrollToEnd();
    }
  }

  button.addEventListener("click", function () { if (panel.hidden) openPanel(); else closePanel(); });
  document.getElementById("nexusAiClose").addEventListener("click", function () { closePanel(); button.focus(); });
  document.getElementById("nexusAiClear").addEventListener("click", function () {
    if (busy) return;
    messages = [];
    thinkTimes = [];
    updateMetrics();
    persist();
    list.replaceChildren();
    greeted = false;
    greet();
    input.focus();
  });
  form.addEventListener("submit", function (event) { event.preventDefault(); ask(); });
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
  });
  document.addEventListener("keydown", function (event) { if (event.key === "Escape" && !panel.hidden) closePanel(); });

  renderHistory();
  updateMetrics();
})();

"use strict";
/* Fox assistant: clean avatar button opening a Nexus AI talk panel.
   Avatar style/color saved per browser, and per signed-in account when known. */
(function () {
  var STYLES = [
    { id: "fox", label: "Fox", main: "#e8710a", dark: "#202124", light: "#f4f6f8" },
    { id: "fox-slate", label: "Fox, slate", main: "#5f6368", dark: "#202124", light: "#e8eaed" },
    { id: "fox-teal", label: "Fox, teal", main: "#0f766e", dark: "#10201d", light: "#e6f4f1" },
    { id: "fox-blue", label: "Fox, blue", main: "#2f7df6", dark: "#10233f", light: "#e8f0fe" },
    { id: "mark", label: "Nexus mark", main: "#2f7df6", dark: "#202124", light: "#e8f0fe" },
    { id: "circle", label: "Circle", main: "#3c4043", dark: "#202124", light: "#e8eaed" }
  ];
  var COLORS = ["#e8710a", "#2f7df6", "#0f766e", "#7c5cff", "#5f6368", "#b3261e"];
  var storageKey = "nexus2-fox-avatar";
  var state = { style: "fox", color: "" };
  try { var saved = JSON.parse(localStorage.getItem(storageKey) || "null"); if (saved) state = saved; } catch (e) {}

  function styleOf(id) { return STYLES.find(function (s) { return s.id === id; }) || STYLES[0]; }
  function avatarSvg(size) {
    var s = styleOf(state.style), main = state.color || s.main;
    if (s.id === "mark") {
      return '<svg viewBox="0 0 32 32" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' +
        '<rect x="2" y="2" width="28" height="28" rx="8" fill="' + main + '"/>' +
        '<path fill="#fff" d="M9 23V9h3.2l7.6 9.4V9H23v14h-3.2L12.2 13.6V23H9z"/></svg>';
    }
    if (s.id === "circle") {
      return '<svg viewBox="0 0 32 32" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' +
        '<circle cx="16" cy="16" r="14" fill="' + main + '"/><circle cx="16" cy="16" r="6" fill="' + s.light + '"/></svg>';
    }
    /* Original geometric fox mark */
    return '<svg viewBox="0 0 32 32" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false">' +
      '<path fill="' + main + '" d="M4 3l8 5h8l8-5-2.2 12.4L16 29 6.2 15.4z"/>' +
      '<path fill="' + s.light + '" d="M8.6 15.8L16 29l7.4-13.2-4.6 2.4h-5.6z"/>' +
      '<path fill="' + s.dark + '" d="M14.2 23.4h3.6L16 26.4z"/>' +
      '<circle cx="11" cy="14" r="1.15" fill="' + s.dark + '"/><circle cx="21" cy="14" r="1.15" fill="' + s.dark + '"/></svg>';
  }
  function save() { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (e) {} }

  var btn = document.createElement("button");
  btn.type = "button"; btn.id = "foxAssistantBtn"; btn.className = "fox-assistant-btn";
  btn.setAttribute("aria-label", "Talk to Nexus AI");
  btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
  btn.title = "Talk to Nexus AI";

  var panel = document.createElement("section");
  panel.id = "foxAssistantPanel"; panel.className = "fox-panel"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Nexus AI assistant");
  panel.innerHTML =
    '<div class="fox-head"><span class="fox-head-avatar" aria-hidden="true"></span>' +
    '<div class="fox-head-text"><strong>🦊 Nexus AI</strong><span>Tap, type, ask anything ✨</span></div>' +
    '<button type="button" class="fox-head-btn" id="foxAvatarBtn" aria-expanded="false" aria-controls="foxPicker">🎨 Avatar</button>' +
    '<button type="button" class="fox-head-btn" id="foxCloseBtn" aria-label="Close assistant">×</button></div>' +
    '<div class="fox-picker" id="foxPicker" hidden>' +
      '<p class="fox-picker-label" id="foxStyleLabel">Avatar style</p>' +
      '<div class="fox-picker-row" role="group" aria-labelledby="foxStyleLabel">' +
      STYLES.map(function (s) {
        return '<button type="button" class="fox-style" data-fox-style="' + s.id + '" aria-pressed="false" title="' + s.label + '" aria-label="' + s.label + '"></button>';
      }).join("") + "</div>" +
      '<p class="fox-picker-label" id="foxColorLabel">Colour</p>' +
      '<div class="fox-picker-row" role="group" aria-labelledby="foxColorLabel">' +
      COLORS.map(function (c) {
        return '<button type="button" class="fox-color" data-fox-color="' + c + '" style="background:' + c + '" aria-pressed="false" aria-label="Colour ' + c + '"></button>';
      }).join("") +
      '<button type="button" class="fox-color fox-color-default" data-fox-color="" aria-pressed="false">Default</button></div>' +
      '<p class="fox-picker-note">Saved in this browser for your account.</p></div>' +
    '<div class="fox-messages" id="foxMessages" aria-live="polite">' +
      '<div class="fox-msg ai">🦊 Hi! Your Fox here — type below and ask me anything ✨</div></div>' +
    '<p class="fox-status" id="foxStatus" role="status"></p>' +
    '<form class="fox-form" id="foxForm">' +
      '<label class="sr-only" for="foxInput">Message Nexus AI</label>' +
      '<input id="foxInput" type="text" autocomplete="off" placeholder="Message Nexus AI" required>' +
      '<button type="button" class="fox-form-btn" id="foxVoiceBtn" aria-label="Voice input">🎤 Voice</button>' +
      '<button type="submit" class="fox-send">Send ➤</button></form>' +
    '<label class="fox-speak"><input type="checkbox" id="foxSpeak"> Speak replies</label>';

  function renderAvatar() {
    btn.innerHTML = avatarSvg(34);
    var head = panel.querySelector(".fox-head-avatar");
    if (head) head.innerHTML = avatarSvg(30);
    panel.querySelectorAll("[data-fox-style]").forEach(function (b) {
      var s = styleOf(b.dataset.foxStyle), keep = state.style;
      state.style = s.id; b.innerHTML = avatarSvg(30); state.style = keep;
      b.setAttribute("aria-pressed", String(b.dataset.foxStyle === state.style));
      b.classList.toggle("active", b.dataset.foxStyle === state.style);
    });
    panel.querySelectorAll("[data-fox-color]").forEach(function (b) {
      b.setAttribute("aria-pressed", String((b.dataset.foxColor || "") === (state.color || "")));
      b.classList.toggle("active", (b.dataset.foxColor || "") === (state.color || ""));
    });
  }
  document.body.appendChild(btn);
  document.body.appendChild(panel);
  renderAvatar();

  /* Per-account key once identity is known; guests keep the browser key. */
  var isGuest = null; /* null = unknown yet */
  var mePromise = fetch("/api/me").then(function (r) { return r.json(); }).then(function (me) {
    isGuest = !me || !!me.guest || !me.name;
    if (me && !me.guest && me.name) {
      storageKey = "nexus2-fox-avatar:" + String(me.name).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
      try {
        var saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (saved) { state = saved; renderAvatar(); }
      } catch (e) {}
    }
  }).catch(function () { isGuest = true; });

  var history = [];
  function setOpen(open) {
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) { var input = panel.querySelector("#foxInput"); if (input) input.focus(); }
    else if (window.speechSynthesis) speechSynthesis.cancel();
  }
  btn.addEventListener("click", function () { setOpen(panel.hidden); });
  panel.querySelector("#foxCloseBtn").addEventListener("click", function () { setOpen(false); btn.focus(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { setOpen(false); btn.focus(); }
  });
  panel.querySelector("#foxAvatarBtn").addEventListener("click", function () {
    var picker = panel.querySelector("#foxPicker");
    picker.hidden = !picker.hidden;
    this.setAttribute("aria-expanded", String(!picker.hidden));
  });
  panel.addEventListener("click", function (e) {
    var styleBtn = e.target.closest("[data-fox-style]");
    var colorBtn = e.target.closest("[data-fox-color]");
    if (styleBtn) { state.style = styleBtn.dataset.foxStyle; save(); renderAvatar(); }
    if (colorBtn) { state.color = colorBtn.dataset.foxColor || ""; save(); renderAvatar(); }
  });

  function addMsg(text, cls) {
    var box = panel.querySelector("#foxMessages");
    var d = document.createElement("div");
    d.className = "fox-msg " + cls; d.textContent = text;
    box.appendChild(d); box.scrollTop = box.scrollHeight;
    return d;
  }
  function speak(text) {
    if (!panel.querySelector("#foxSpeak").checked || !window.speechSynthesis || !text) return;
    speechSynthesis.cancel();
    var utter = new SpeechSynthesisUtterance(text.slice(0, 600));
    utter.rate = 0.92;
    speechSynthesis.speak(utter);
  }
  panel.querySelector("#foxForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var input = panel.querySelector("#foxInput");
    var text = input.value.trim(); if (!text) return;
    input.value = "";
    addMsg(text, "user");
    history.push({ role: "user", content: text });
    var out = addMsg("Thinking\u2026", "ai");
    try { await mePromise; } catch (err) {}
    var prefs = {};
    try { prefs = JSON.parse(localStorage.getItem("nexus2-ai-prefs") || "{}") || {}; } catch (err) {}
    /* Guests stay on Default and never overwrite a signed-in saved model. */
    var selectedModel = !isGuest && /^(gemini|openai|muse|groq):.+/.test(String(prefs.model || "")) ? String(prefs.model) : "";
    async function attempt(model) {
      var acc = "", streamError = "";
      var r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-20), ...(model ? { model: model } : {}) }) });
      if (!r.ok) { var d = await r.json().catch(function () { return {}; }); throw new Error(d.error || "Nexus AI could not answer."); }
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = "";
      for (;;) {
        var part = await reader.read(); if (part.done) break;
        buf += dec.decode(part.value, { stream: true });
        var lines = buf.split("\n"); buf = lines.pop() || "";
        lines.forEach(function (line) {
          try { var o = JSON.parse(line); if (o.content) { acc += o.content; out.textContent = acc; } if (o.error) streamError = o.error; } catch (err) {}
        });
        panel.querySelector("#foxMessages").scrollTop = 1e9;
      }
      if (streamError && !acc) throw new Error(streamError);
      return acc;
    }
    try {
      var acc;
      try {
        acc = await attempt(selectedModel);
      } catch (modelErr) {
        if (!selectedModel) throw modelErr;
        /* Stale/unavailable saved model: clear it from prefs (keeping the rest)
           and retry exactly once on Default. */
        try {
          var fresh = JSON.parse(localStorage.getItem("nexus2-ai-prefs") || "{}") || {};
          delete fresh.model;
          localStorage.setItem("nexus2-ai-prefs", JSON.stringify(fresh));
        } catch (err) {}
        out.textContent = "That saved model is unavailable \u2014 retrying on Default\u2026";
        acc = await attempt("");
      }
      if (acc) { history.push({ role: "assistant", content: acc }); speak(acc); }
      else {
        out.textContent = "No answer returned. Try again.";
        if (history.length && history[history.length - 1].role === "user") history.pop();
      }
    } catch (err) {
      out.textContent = err.message;
      /* No dangling user turn: a failed exchange must not poison the next one. */
      if (history.length && history[history.length - 1].role === "user") history.pop();
    }
  });

  panel.querySelector("#foxVoiceBtn").addEventListener("click", function () {
    var status = panel.querySelector("#foxStatus");
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { status.textContent = "Voice input is not supported in this browser."; return; }
    try {
      var rec = new SR(); rec.lang = "en-US"; rec.interimResults = false;
      status.textContent = "Listening…";
      rec.onresult = function (e) {
        status.textContent = "";
        panel.querySelector("#foxInput").value = e.results[0][0].transcript;
        panel.querySelector("#foxForm").requestSubmit();
      };
      rec.onerror = function () { status.textContent = "Voice input was not available. Check microphone permission, or type instead."; };
      rec.onend = function () { if (status.textContent === "Listening…") status.textContent = ""; };
      rec.start();
    } catch (err) { status.textContent = "Voice input could not start. Type instead."; }
  });
})();

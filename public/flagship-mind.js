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
        ? FS.get("/api/memory").then(function (d) { return d.items || []; }).catch(function () { return []; })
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
     2 · INSTANT MICRO-APPS (#fs-microapps)
     Describe an app → Nexus AI® returns one self-contained HTML doc →
     sanitized → runs in <iframe sandbox="allow-scripts"> (opaque origin,
     no allow-same-origin) with a CSP that blocks every network request.
     Built-in templates cover AI failure / mock / unparseable output.
     ===================================================================== */
  var APP_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
    + "img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; "
    + "form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'";

  function appDoc(title, bodyHtml, css, js) {
    return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"
      + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + title + "</title>"
      + "<style>*{box-sizing:border-box}body{margin:0;background:#17181a;color:#e8eaed;"
      + "font-family:Arial,Helvetica,sans-serif;display:flex;flex-direction:column;align-items:center;"
      + "padding:28px 18px;gap:16px}h1{font-size:24px;margin:0}button{background:#78b2ff;color:#10233f;"
      + "border:0;border-radius:999px;padding:11px 22px;font-size:15px;font-weight:700;cursor:pointer}"
      + "button.ghost{background:transparent;color:#78b2ff;border:1px solid #3c4043}"
      + "input,select{background:#303134;border:1px solid #3c4043;border-radius:12px;color:#e8eaed;"
      + "padding:11px 14px;font-size:16px}.muted{color:#9aa0a6;font-size:13px}" + css + "</style></head>"
      + "<body>" + bodyHtml + "<script>" + js + "<\/script></body></html>";
  }

  var TEMPLATES = [
    {
      key: "pomodoro", name: "Pomodoro Timer", match: /pomodoro|timer|focus|countdown/,
      code: appDoc("Pomodoro Timer",
        "<h1>🍅 Pomodoro Timer</h1><div id=\"mode\" class=\"muted\">Focus · 25 minutes</div>"
        + "<div id=\"clock\">25:00</div><div id=\"barWrap\"><div id=\"bar\"></div></div>"
        + "<div class=\"row\"><button id=\"toggle\">Start</button><button id=\"reset\" class=\"ghost\">Reset</button>"
        + "<button id=\"skip\" class=\"ghost\">Skip</button></div>"
        + "<div class=\"muted\" id=\"sessions\">Sessions completed: 0</div>",
        "#clock{font-size:76px;font-weight:700;font-variant-numeric:tabular-nums}"
        + "#barWrap{width:min(420px,90vw);height:12px;background:#303134;border-radius:999px;overflow:hidden}"
        + "#bar{height:100%;width:100%;background:#78b2ff;transition:width .5s linear}"
        + ".row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}",
        "var FOCUS=25*60,BREAK=5*60,left=FOCUS,total=FOCUS,running=false,focus=true,done=0,timer=null;"
        + "var clock=document.getElementById('clock'),bar=document.getElementById('bar'),mode=document.getElementById('mode'),"
        + "toggle=document.getElementById('toggle'),sessions=document.getElementById('sessions');"
        + "function fmt(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}"
        + "function draw(){clock.textContent=fmt(left);bar.style.width=(100*left/total)+'%';"
        + "bar.style.background=focus?'#78b2ff':'#34d399';"
        + "mode.textContent=focus?'Focus · 25 minutes':'Break · 5 minutes';toggle.textContent=running?'Pause':'Start';"
        + "sessions.textContent='Sessions completed: '+done}"
        + "function beep(){try{var ctx=new (window.AudioContext||window.webkitAudioContext)();"
        + "var o=ctx.createOscillator(),g=ctx.createGain();o.connect(g);g.connect(ctx.destination);"
        + "o.frequency.value=880;g.gain.value=0.15;o.start();o.stop(ctx.currentTime+0.6)}catch(e){}}"
        + "function switchMode(){focus=!focus;total=left=focus?FOCUS:BREAK;draw()}"
        + "function tick(){left--;if(left<0){beep();if(focus)done++;switchMode();return}draw()}"
        + "toggle.onclick=function(){running=!running;if(running)timer=setInterval(tick,1000);else clearInterval(timer);draw()};"
        + "document.getElementById('reset').onclick=function(){running=false;clearInterval(timer);focus=true;total=left=FOCUS;draw()};"
        + "document.getElementById('skip').onclick=function(){if(focus)done++;switchMode()};draw();")
    },
    {
      key: "tip", name: "Tip Calculator", match: /tip|bill|split|restaurant/,
      code: appDoc("Tip Calculator",
        "<h1>🧾 Tip Calculator</h1>"
        + "<label>Bill amount $<br><input id=\"bill\" type=\"number\" min=\"0\" step=\"0.01\" value=\"50\"></label>"
        + "<div class=\"row\" id=\"tips\"></div>"
        + "<label>Split between <input id=\"people\" type=\"number\" min=\"1\" step=\"1\" value=\"2\" style=\"width:80px\"> people</label>"
        + "<div id=\"out\"></div>",
        "label{font-size:14px;color:#9aa0a6;display:flex;flex-direction:column;gap:8px;align-items:center}"
        + ".row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}"
        + ".row button{background:#26272b;color:#e8eaed;border:1px solid #3c4043}"
        + ".row button.on{background:#78b2ff;color:#10233f;border-color:#78b2ff}"
        + "#out{font-size:18px;line-height:1.7;text-align:center}#out b{color:#78b2ff;font-size:24px}",
        "var pct=18,tips=document.getElementById('tips');"
        + "[10,15,18,20,25].forEach(function(p){var b=document.createElement('button');b.textContent=p+'%';"
        + "if(p===pct)b.className='on';b.onclick=function(){pct=p;"
        + "tips.querySelectorAll('button').forEach(function(x){x.className=''});b.className='on';calc()};tips.appendChild(b)});"
        + "function money(n){return '$'+n.toFixed(2)}"
        + "function calc(){var bill=Math.max(0,parseFloat(document.getElementById('bill').value)||0);"
        + "var people=Math.max(1,parseInt(document.getElementById('people').value,10)||1);"
        + "var tip=bill*pct/100,total=bill+tip;"
        + "document.getElementById('out').innerHTML='Tip ('+pct+'%): '+money(tip)+'<br>Total: '+money(total)"
        + "+'<br><b>'+money(total/people)+'</b> per person'}"
        + "document.getElementById('bill').oninput=calc;document.getElementById('people').oninput=calc;calc();")
    },
    {
      key: "dice", name: "Dice Roller", match: /dice|die|roll|random/,
      code: appDoc("Dice Roller",
        "<h1>🎲 Dice Roller</h1>"
        + "<label>Number of dice <select id=\"count\"><option>1</option><option selected>2</option>"
        + "<option>3</option><option>4</option><option>5</option><option>6</option></select></label>"
        + "<div id=\"dice\"></div><button id=\"roll\">Roll!</button>"
        + "<div id=\"total\"></div><div class=\"muted\" id=\"history\"></div>",
        "label{font-size:14px;color:#9aa0a6;display:flex;gap:10px;align-items:center}"
        + "#dice{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;min-height:96px}"
        + ".die{width:92px;height:92px;background:#e8eaed;border-radius:18px;display:grid;"
        + "grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:14px;"
        + "box-shadow:0 6px 18px rgba(0,0,0,.45)}"
        + ".pip{width:16px;height:16px;border-radius:50%;background:#17181a;place-self:center}"
        + ".pip.off{background:transparent}#total{font-size:20px;font-weight:700}",
        "var PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};"
        + "var history=[];"
        + "function dieHtml(v){var s='<div class=\"die\">';for(var i=0;i<9;i++)"
        + "s+='<div class=\"pip'+(PIPS[v].indexOf(i)>=0?'':' off')+'\"></div>';return s+'</div>'}"
        + "function roll(){var n=parseInt(document.getElementById('count').value,10),vals=[],sum=0;"
        + "for(var i=0;i<n;i++){var v=1+Math.floor(Math.random()*6);vals.push(v);sum+=v}"
        + "document.getElementById('dice').innerHTML=vals.map(dieHtml).join('');"
        + "document.getElementById('total').textContent='Total: '+sum+'  ('+vals.join(' + ')+')';"
        + "history.unshift(sum);history=history.slice(0,10);"
        + "document.getElementById('history').textContent='Recent totals: '+history.join(', ')}"
        + "document.getElementById('roll').onclick=roll;document.getElementById('count').onchange=roll;roll();")
    }
  ];

  /* Extract a usable HTML doc from an AI reply; null if mock/unparseable. */
  function extractAppCode(text, model) {
    if (/mock/i.test(String(model || ""))) return null;
    var t = String(text || "").trim();
    var fence = t.match(/```(?:html)?\s*([\s\S]*?)```/i);
    if (fence) t = fence[1].trim();
    var start = t.search(/<!doctype html|<html[\s>]/i);
    if (start > 0) t = t.slice(start);
    var end = t.search(/<\/html\s*>/i);
    if (end >= 0) t = t.slice(0, end + 7);
    if (t.length < 120 || t.indexOf("<") < 0) return null;
    if (!/<(body|div|main|section|canvas|button|input)[\s>]/i.test(t)) return null;
    if (!/<!doctype html|<html[\s>]/i.test(t)) { // bare fragment: wrap it
      t = "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"
        + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Micro-App</title>"
        + "<style>body{margin:0;background:#17181a;color:#e8eaed;font-family:Arial,Helvetica,sans-serif;padding:20px}</style></head>"
        + "<body>" + t + "</body></html>";
    }
    return t;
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

  function loadSavedApps() {
    var v = FS.store.get("nexus2-microapps", []);
    return Array.isArray(v) ? v.filter(function (a) { return a && a.code; }) : [];
  }
  function persistApps(apps) { // returns false on quota failure (FS.store swallows it)
    try { localStorage.setItem("nexus2-microapps", JSON.stringify(apps)); return true; }
    catch (e) { return false; }
  }

  FS.mount("fs-microapps", function (section) {
    var mount = $(section, ".fs-mount") || section;
    var examples = [
      ["🍅 Pomodoro timer", "A pomodoro focus timer with 25 minute work sessions, 5 minute breaks, start/pause/reset and a session counter"],
      ["🧾 Tip calculator", "A tip calculator: enter the bill, pick a tip percentage, split between people"],
      ["🐍 Snake game", "A playable snake game on a canvas with arrow keys and on-screen buttons, score display"],
      ["✅ Habit tracker", "A daily habit tracker: add habits, check them off for today, see a streak count"],
      ["🔁 Unit converter", "A unit converter for length, weight and temperature with instant results"],
      ["🎨 Drawing pad", "A drawing pad with color picker, brush size slider and clear button"]
    ];
    mount.innerHTML =
      '<textarea class="fs-textarea fm-desc" rows="3" maxlength="600" '
      + 'placeholder="Describe your app… e.g. “a snake game with score” or “a habit tracker with streaks”"></textarea>'
      + '<div class="fm-chips">' + examples.map(function (e, i) {
          return '<button type="button" class="fs-chip" data-ex="' + i + '">' + esc(e[0]) + "</button>";
        }).join("") + "</div>"
      + '<div class="fs-row fm-gen-row"><button type="button" class="fs-btn fm-generate">⚡ Build my app</button>'
      + '<span class="fm-status fm-gen-status">Runs in a safe sandbox — no network, no access to your Nexus data.</span></div>'
      + '<div class="fs-row" style="margin-top:12px"><span class="fm-status">Built-in starters (work offline):</span>'
      + TEMPLATES.map(function (t) {
          return '<button type="button" class="fs-btn ghost small fm-template" data-key="' + esc(t.key) + '">' + esc(t.name) + "</button>";
        }).join("") + "</div>"
      + '<div class="fm-frame-wrap fm-hidden"><div class="fm-frame-bar"><span class="fm-frame-name"></span>'
      + '<span class="fm-spacer"></span>'
      + '<button type="button" class="fs-btn ghost small fm-copy">Copy code</button>'
      + '<button type="button" class="fs-btn ghost small fm-download">Download .html</button>'
      + '<button type="button" class="fs-btn ghost small fm-close">Close</button></div>'
      + '<iframe class="fm-frame" sandbox="allow-scripts" title="Nexus micro-app sandbox"></iframe></div>'
      + '<div class="fm-saved"><h3>💾 Your saved apps</h3><div class="fm-saved-list"></div></div>';

    var descEl = $(mount, ".fm-desc"), genBtn = $(mount, ".fm-generate"), statusEl = $(mount, ".fm-gen-status");
    var wrapEl = $(mount, ".fm-frame-wrap"), frameEl = $(mount, ".fm-frame"), nameEl = $(mount, ".fm-frame-name");
    var listEl = $(mount, ".fm-saved-list");
    var current = null; // {name, code}

    mount.querySelectorAll("[data-ex]").forEach(function (chip) {
      chip.addEventListener("click", function () { descEl.value = examples[+chip.dataset.ex][1]; descEl.focus(); });
    });
    mount.querySelectorAll(".fm-template").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var t = TEMPLATES.filter(function (x) { return x.key === btn.dataset.key; })[0];
        if (t) showApp(t.name, t.code, "Built-in starter — works fully offline.", true);
      });
    });

    function renderSaved() {
      var apps = loadSavedApps();
      if (!apps.length) {
        listEl.innerHTML = '<div class="fm-status">No saved apps yet — build one above and it will live here on this device.</div>';
        return;
      }
      listEl.innerHTML = apps.map(function (a, i) {
        var when = a.at ? new Date(a.at).toLocaleDateString([], { month: "short", day: "numeric" }) : "";
        return '<div class="fm-saved-row"><span class="fm-saved-name">' + esc(a.name || "Micro-App") + "</span>"
          + '<span class="fm-saved-date">' + esc(when) + '</span><span class="fm-spacer"></span>'
          + '<button type="button" class="fs-btn small fm-open" data-i="' + i + '">Open</button>'
          + '<button type="button" class="fs-btn ghost small fm-saved-copy" data-i="' + i + '">Copy</button>'
          + '<button type="button" class="fs-btn ghost small fm-saved-download" data-i="' + i + '">Download</button>'
          + '<button type="button" class="fs-btn ghost small fm-delete" data-i="' + i + '">Delete</button></div>';
      }).join("");
      listEl.querySelectorAll(".fm-open").forEach(function (b) {
        b.addEventListener("click", function () { var a = loadSavedApps()[+b.dataset.i]; if (a) showApp(a.name, a.code, "Reopened from your saved apps.", false); });
      });
      listEl.querySelectorAll(".fm-saved-copy").forEach(function (b) {
        b.addEventListener("click", function () { var a = loadSavedApps()[+b.dataset.i]; if (a) copyCode(a.code, b); });
      });
      listEl.querySelectorAll(".fm-saved-download").forEach(function (b) {
        b.addEventListener("click", function () { var a = loadSavedApps()[+b.dataset.i]; if (a) downloadApp(a.name, a.code); });
      });
      listEl.querySelectorAll(".fm-delete").forEach(function (b) {
        b.addEventListener("click", function () {
          var apps2 = loadSavedApps(); apps2.splice(+b.dataset.i, 1); persistApps(apps2); renderSaved();
        });
      });
    }

    function saveApp(name, code) {
      var apps = loadSavedApps().filter(function (a) { return a.code !== code; });
      apps.unshift({ name: name, code: code, at: Date.now() });
      apps = apps.slice(0, 20);
      while (apps.length > 1 && !persistApps(apps)) apps.pop(); // shed oldest on quota
      if (!persistApps(apps)) statusEl.innerHTML = '<span class="fs-error">App built, but this device\'s storage is full — copy or download the code to keep it.</span>';
      renderSaved();
    }

    function showApp(name, code, note, save) {
      var clean = sanitizeApp(code);
      current = { name: name, code: clean };
      nameEl.textContent = name;
      frameEl.srcdoc = withCsp(clean); // property assignment: no attribute escaping issues
      wrapEl.classList.remove("fm-hidden");
      if (note) statusEl.textContent = note;
      if (save) saveApp(name, clean);
      FS.feed("microapp", name);
      wrapEl.scrollIntoView({ behavior: FS.reduced ? "auto" : "smooth", block: "nearest" });
    }

    function copyCode(code, btn) {
      function done(ok) {
        var old = btn.textContent;
        btn.textContent = ok ? "Copied ✓" : "Copy failed";
        setTimeout(function () { btn.textContent = old; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () { done(true); }, function () { done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = code; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
        ta.remove(); done(ok);
      }
    }
    function downloadApp(name, code) {
      var slug = norm(name).replace(/ /g, "-") || "nexus-micro-app";
      var url = URL.createObjectURL(new Blob([code], { type: "text/html" }));
      var a = document.createElement("a");
      a.href = url; a.download = slug + ".html";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }
    $(mount, ".fm-copy").addEventListener("click", function () { if (current) copyCode(current.code, this); });
    $(mount, ".fm-download").addEventListener("click", function () { if (current) downloadApp(current.name, current.code); });
    $(mount, ".fm-close").addEventListener("click", function () {
      wrapEl.classList.add("fm-hidden"); frameEl.srcdoc = ""; current = null;
    });

    function fallbackFor(desc, reason) {
      var t = TEMPLATES.filter(function (x) { return x.match.test(desc.toLowerCase()); })[0];
      if (t) {
        showApp(t.name, t.code, reason + " Here's a built-in " + t.name + " instead — it works fully offline.", true);
      } else {
        statusEl.innerHTML = '<span class="fs-error">' + esc(reason)
          + " Try describing it again, or open a built-in starter above (Pomodoro, Tip Calculator, Dice Roller).</span>";
      }
    }

    genBtn.addEventListener("click", function () {
      var desc = descEl.value.trim();
      if (!desc) { statusEl.innerHTML = '<span class="fs-error">Describe your app first — or tap an example above.</span>'; descEl.focus(); return; }
      genBtn.disabled = true;
      statusEl.innerHTML = '<span class="fm-dots' + (FS.reduced ? " fm-static" : "") + '">Nexus AI® is building your app</span>';
      FS.aiJson({
        task: "smart", maxTokens: 2500,
        system: "You build tiny self-contained web apps. Return ONLY one complete HTML document — no markdown fences, no explanation before or after. "
          + "Rules: all CSS in one inline <style>, all JS in one inline <script>; dark theme (background #17181a, text #e8eaed, accent #78b2ff); "
          + "NO external resources of any kind (no CDN, fonts, images, links); NO fetch, XMLHttpRequest, WebSocket or form submission; "
          + "NO localStorage/sessionStorage/cookies and no access to window.parent or window.top; keep it under 40 KB; "
          + "make it fully working and touch-friendly, with a short <title>.",
        user: "Build this app: " + FS.clip(desc, 600)
      }).then(function (d) {
        var code = extractAppCode(d && d.text, d && d.model);
        if (!code) { fallbackFor(desc, "Nexus AI® didn't return a usable app this time."); return; }
        var name = appNameFrom(code, desc);
        showApp(name, code, "Built by Nexus AI® and saved below. It runs sandboxed: no network, no access to your Nexus data.", true);
      }).catch(function (e) {
        fallbackFor(desc, "Could not reach Nexus AI® (" + (e.message || "error") + ").");
      }).then(function () { genBtn.disabled = false; });
    });

    renderSaved();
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
      FS.get("/api/memory").then(function (d) { return d.items || []; }).catch(function () { return []; })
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

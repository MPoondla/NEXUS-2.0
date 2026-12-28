/* 🕵️ Nexus Secret Features — hidden codes, magic words, unlockables.
   Nothing here is shown in normal UI. Found secrets are remembered in
   localStorage (nexus2-secrets-found). Type OPENSESAME anywhere on the
   homepage to reveal the secret section in Quantum + Ctrl+K. */
(function () {
  "use strict";
  var FOUND_KEY = "nexus2-secrets-found", BADGE_KEY = "nexus2-secret-badges", UNLOCK_KEY = "nexus2-secrets-unlocked";
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- effects engine ---------- */
  var toastTimer = null;
  function toast(msg, ms) {
    var t = document.getElementById("secretToast");
    if (!t) { t = document.createElement("div"); t.id = "secretToast"; t.className = "secret-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, ms || 4200);
  }
  function reducedMotion() { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }
  function rain(emoji, n) {
    if (reducedMotion()) { toast(emoji + " (animation skipped — reduced motion is on)"); return; }
    for (var i = 0; i < (n || 42); i++) {
      var s = document.createElement("span"); s.className = "secret-rain"; s.textContent = emoji;
      s.style.left = (Math.random() * 100) + "vw";
      s.style.fontSize = (16 + Math.random() * 30) + "px";
      s.style.animationDuration = (2.2 + Math.random() * 2.6) + "s";
      s.style.animationDelay = (Math.random() * 0.9) + "s";
      document.body.appendChild(s);
      (function (el) { setTimeout(function () { el.remove(); }, 6200); })(s);
    }
  }
  function confetti() {
    if (reducedMotion()) { toast("🎉 Confetti! (animation skipped — reduced motion is on)"); return; }
    var colors = ["#8ab4f8", "#f28b82", "#fdd663", "#81c995", "#c58af9", "#78d9ec"];
    for (var i = 0; i < 130; i++) {
      var s = document.createElement("span"); s.className = "secret-confetti";
      s.style.left = (Math.random() * 100) + "vw";
      s.style.background = colors[i % colors.length];
      s.style.animationDuration = (2 + Math.random() * 2.4) + "s";
      s.style.animationDelay = (Math.random() * 0.7) + "s";
      s.style.transform = "rotate(" + (Math.random() * 360) + "deg)";
      document.body.appendChild(s);
      (function (el) { setTimeout(function () { el.remove(); }, 5600); })(s);
    }
  }
  function matrix() {
    if (reducedMotion()) { toast("🟢 Matrix rain (animation skipped — reduced motion is on)"); return; }
    var c = document.createElement("canvas"); c.className = "secret-matrix";
    c.width = window.innerWidth; c.height = window.innerHeight; document.body.appendChild(c);
    var ctx = c.getContext("2d"), chars = "アイウエオカキクケコサシスセソ0123456789NEXUS", cols = Math.floor(c.width / 18), drops = [];
    for (var i = 0; i < cols; i++) drops[i] = Math.random() * -40;
    var started = Date.now();
    (function frame() {
      ctx.fillStyle = "rgba(0,0,0,0.08)"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#00ff66"; ctx.font = "16px monospace";
      for (var j = 0; j < cols; j++) {
        ctx.fillText(chars[Math.floor(Math.random() * chars.length)], j * 18, drops[j] * 18);
        if (drops[j] * 18 > c.height && Math.random() > 0.976) drops[j] = 0;
        drops[j]++;
      }
      if (Date.now() - started < 7000) requestAnimationFrame(frame); else c.remove();
    })();
    c.addEventListener("click", function () { c.remove(); });
  }
  function fireworks() {
    if (reducedMotion()) { toast("🎆 Fireworks! (animation skipped — reduced motion is on)"); return; }
    for (var b = 0; b < 7; b++) (function (burst) {
      setTimeout(function () {
        var cx = 12 + Math.random() * 76, cy = 12 + Math.random() * 40;
        var colors = ["#fdd663", "#f28b82", "#8ab4f8", "#81c995", "#c58af9"];
        for (var i = 0; i < 34; i++) {
          var s = document.createElement("span"); s.className = "secret-spark";
          var ang = (i / 34) * Math.PI * 2, dist = 60 + Math.random() * 110;
          s.style.left = cx + "vw"; s.style.top = cy + "vh";
          s.style.background = colors[burst % colors.length];
          s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
          s.style.setProperty("--dy", Math.sin(ang) * dist + "px");
          document.body.appendChild(s);
          (function (el) { setTimeout(function () { el.remove(); }, 1500); })(s);
        }
      }, burst * 420);
    })(b);
  }
  function bodyFx(cls, msg, ms) {
    document.body.classList.remove(cls); void document.body.offsetWidth; document.body.classList.add(cls);
    if (msg) toast(msg);
    if (ms) setTimeout(function () { document.body.classList.remove(cls); }, ms);
  }
  function sound(notes) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { toast("🔇 Sound not supported in this browser."); return; }
      var ac = new AC();
      notes.forEach(function (f, i) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.16, ac.currentTime + i * 0.14 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.14 + 0.34);
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + i * 0.14); o.stop(ac.currentTime + i * 0.14 + 0.4);
      });
    } catch (e) { toast("🔇 Sound blocked by the browser."); }
  }
  var cursorTrail = null;
  function setCursor(emoji) {
    if (cursorTrail) { document.removeEventListener("mousemove", cursorTrail); cursorTrail = null; }
    if (!emoji) { toast("🖱️ Cursor trail off."); return; }
    var last = 0;
    cursorTrail = function (e) {
      var now = Date.now(); if (now - last < 70) return; last = now;
      var s = document.createElement("span"); s.className = "secret-trail"; s.textContent = emoji;
      s.style.left = e.clientX + "px"; s.style.top = e.clientY + "px";
      document.body.appendChild(s);
      setTimeout(function () { s.remove(); }, 900);
    };
    document.addEventListener("mousemove", cursorTrail);
    toast(emoji + " Cursor trail on — move your mouse! Type the code again in the Vault to switch it off.");
  }
  function setTheme(name, label) {
    var cur = document.body.className.split(/\s+/).filter(function (c) { return c.indexOf("secret-theme-") !== 0; });
    var cls = "secret-theme-" + name;
    var turningOff = document.body.classList.contains(cls);
    document.body.className = cur.join(" ");
    if (!turningOff) document.body.classList.add(cls);
    try { localStorage.setItem("nexus2-secret-theme", turningOff ? "" : name); } catch (e) {}
    toast(turningOff ? "🎨 Secret theme off — back to Nexus dark." : "🎨 Secret theme unlocked: <strong>" + esc(label) + "</strong> (type the code again to turn it off)");
  }
  function awardBadge(name) {
    var badges = load(BADGE_KEY, []);
    if (badges.indexOf(name) < 0) { badges.push(name); save(BADGE_KEY, badges); toast("🏅 Secret badge earned: <strong>" + esc(name) + "</strong>"); }
    else toast("🏅 Badge already yours: <strong>" + esc(name) + "</strong>");
  }
  function persona(label, instruction) {
    var input = document.getElementById("aiInput");
    try { localStorage.setItem("nexus2-secret-persona", label); } catch (e) {}
    if (input) {
      input.value = instruction + " ";
      input.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () { input.focus(); }, 450);
      toast("🎭 Secret Nexus AI® personality unlocked: <strong>" + esc(label) + "</strong> — finish the message and send it.");
    } else toast("🎭 Secret personality <strong>" + esc(label) + "</strong> saved — open Nexus AI® chat on the homepage to use it.");
  }
  function facilityFx(msg, emoji) {
    var el = document.getElementById("nexusFacility");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (emoji) rain(emoji, 30);
    toast(msg, 6000);
  }

  var FX = {
    rain: function (a) { rain(a); },
    confetti: function () { confetti(); },
    matrix: function () { matrix(); toast("🟢 Welcome to the Nexus Matrix. Click to exit."); },
    fireworks: function () { fireworks(); },
    barrel: function () { bodyFx("secret-barrel", "🛩️ Do a barrel roll!", 2600); },
    gravity: function () { bodyFx("secret-gravity", "🌍 Gravity mode — everything falls! (click anywhere to restore)", 0); },
    flip: function () { bodyFx("secret-flip", "🙃 Upside-down Nexus. Type the code again in the Vault to flip back.", 0); },
    mirror: function () { bodyFx("secret-mirror", "🪞 Mirror Nexus.", 0); },
    hue: function () { bodyFx("secret-hue", "🌈 Rainbow Nexus.", 9000); },
    invert: function () { bodyFx("secret-invert", "🌗 Inverted Nexus.", 0); },
    sepia: function () { bodyFx("secret-sepia", "📜 Old-photo Nexus.", 9000); },
    shake: function () { bodyFx("secret-shake", "🌋 Earthquake!", 1400); },
    disco: function () { bodyFx("secret-disco", "🪩 Disco Nexus — 10 seconds of party.", 10000); },
    zoom: function () { bodyFx("secret-zoom", "🔍 Giant Nexus.", 5000); },
    tiny: function () { bodyFx("secret-tiny", "🐜 Tiny Nexus.", 5000); },
    spinlogo: function () { var l = document.getElementById("nexusLogo"); if (l) { l.classList.remove("secret-spin"); void l.offsetWidth; l.classList.add("secret-spin"); } toast("🌀 Logo tornado!"); },
    biglogo: function () { var l = document.getElementById("nexusLogo"); if (l) l.classList.toggle("secret-biglogo"); toast("🦖 Mega logo!"); },
    theme: function (a) { var p = a.split("|"); setTheme(p[0], p[1]); },
    badge: function (a) { awardBadge(a); },
    goto: function (a) { toast("🚪 Opening the secret door…"); setTimeout(function () { location.href = a; }, 500); },
    persona: function (a) { var p = a.split("|"); persona(p[0], p[1]); },
    facility: function (a) { var p = a.split("|"); facilityFx(p[0], p[1]); },
    sound: function (a) { sound(a.split(",").map(Number)); toast("🎵 Secret jingle!"); },
    speak: function (a) {
      try { var u = new SpeechSynthesisUtterance(a); u.rate = 0.92; speechSynthesis.speak(u); toast("🔊 Nexus whispers…"); }
      catch (e) { toast("🔊 " + esc(a)); }
    },
    title: function (a) { document.title = a; toast("🏷️ Tab title changed: " + esc(a)); },
    favicon: function (a) {
      var link = document.querySelector("link[rel~='icon']") || document.createElement("link");
      link.rel = "icon";
      link.href = "data:image/svg+xml," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>" + a + "</text></svg>");
      document.head.appendChild(link); toast(a + " Secret tab icon set!");
    },
    cursor: function (a) { setCursor(a); },
    unlockall: function () {
      save(UNLOCK_KEY, true);
      toast("🕵️ <strong>Secret section revealed!</strong> Reload, then open Quantum or Ctrl+K — the 🕵️ Secret tools are now visible. Vault: <a href=\"/vault-7f3k\" style=\"color:#fdd663\">/vault-7f3k</a>", 9000);
    },
    president: function () {
      confetti(); fireworks();
      document.title = "🇺🇸 NEXUS® — President Worthy";
      toast("🇺🇸 <strong>PRESIDENT MODE.</strong> Nexus is ready for the White House, Murali.", 8000);
    },
    toast: function (a) { toast(a, 6500); }
  };
  function runFx(fx, arg) { try { (FX[fx] || FX.toast)(arg); } catch (e) { toast("🕵️ Secret fizzled: " + esc(e.message)); } }

  /* ---------- secret catalog ---------- */
  /* [kind, code, icon, name, trigger, hint, fx, arg]  kind: word|search|keys|click|facility|page|ai|theme|badge|time */
  var CATALOG = [
    /* typed word codes (anywhere on homepage, not in a text box) */
    ["word", "opensesame", "🗝️", "Secret: Open Sesame", "Type OPENSESAME anywhere on the homepage", "Ali Baba said it to a cave.", "unlockall", ""],
    ["word", "murali", "🇺🇸", "Secret: President Mode", "Type MURALI anywhere on the homepage", "Your own name is a code.", "president", ""],
    ["word", "nexus", "⚛️", "Secret: Nexus Pulse", "Type NEXUS anywhere on the homepage", "Say the name of the site.", "confetti", ""],
    ["word", "iddqd", "🛡️", "Secret: God Mode", "Type IDDQD anywhere on the homepage", "The classic Doom cheat.", "toast", "🛡️ <strong>GOD MODE ON.</strong> Nexus is invincible now. (Not really — but you found the cheat.)"],
    ["word", "idkfa", "🔑", "Secret: All Keys", "Type IDKFA anywhere on the homepage", "Doom's other famous cheat.", "toast", "🔑 All keys acquired. Every door in Nexus is open to you — try the Vault at <a href=\"/vault-7f3k\" style=\"color:#fdd663\">/vault-7f3k</a>"],
    ["word", "abracadabra", "🪄", "Secret: Abracadabra", "Type ABRACADABRA anywhere on the homepage", "A magician's favourite word.", "rain", "✨"],
    ["word", "hocuspocus", "🎩", "Secret: Hocus Pocus", "Type HOCUSPOCUS anywhere on the homepage", "Another magic word.", "rain", "🎩"],
    ["word", "alakazam", "🔮", "Secret: Alakazam", "Type ALAKAZAM anywhere on the homepage", "Say it like a stage magician.", "rain", "🔮"],
    ["word", "banana", "🍌", "Secret: Banana Rain", "Type BANANA anywhere on the homepage", "A yellow fruit.", "rain", "🍌"],
    ["word", "pizza", "🍕", "Secret: Pizza Rain", "Type PIZZA anywhere on the homepage", "Italy's greatest export.", "rain", "🍕"],
    ["word", "rocket", "🚀", "Secret: Rocket Launch", "Type ROCKET anywhere on the homepage", "3… 2… 1…", "rain", "🚀"],
    ["word", "dragon", "🐉", "Secret: Dragon Flight", "Type DRAGON anywhere on the homepage", "Here be…", "rain", "🐉"],
    ["word", "unicorn", "🦄", "Secret: Unicorn Rain", "Type UNICORN anywhere on the homepage", "A horse with a horn.", "rain", "🦄"],
    ["word", "snowman", "⛄", "Secret: Snowman Parade", "Type SNOWMAN anywhere on the homepage", "Do you want to build a…", "rain", "⛄"],
    ["word", "fireworks", "🎆", "Secret: Fireworks Show", "Type FIREWORKS anywhere on the homepage", "Fourth of July in a word.", "fireworks", ""],
    ["word", "disco", "🪩", "Secret: Disco Nexus", "Type DISCO anywhere on the homepage", "Saturday night fever.", "disco", ""],
    ["word", "matrix", "🟢", "Secret: Matrix Rain", "Type MATRIX anywhere on the homepage", "Red pill or blue pill?", "matrix", ""],
    ["word", "gravity", "🌍", "Secret: Gravity Mode", "Type GRAVITY anywhere on the homepage", "What goes up must come down.", "gravity", ""],
    ["word", "barrelroll", "🛩️", "Secret: Barrel Roll", "Type BARRELROLL anywhere on the homepage", "Peppy Hare's advice.", "barrel", ""],
    ["word", "earthquake", "🌋", "Secret: Earthquake", "Type EARTHQUAKE anywhere on the homepage", "The ground moves.", "shake", ""],
    ["word", "rainbow", "🌈", "Secret: Rainbow Nexus", "Type RAINBOW anywhere on the homepage", "Somewhere over the…", "hue", ""],
    ["word", "vintage", "📜", "Secret: Vintage Photo", "Type VINTAGE anywhere on the homepage", "Like an old photograph.", "sepia", ""],
    ["word", "giant", "🔍", "Secret: Giant Nexus", "Type GIANT anywhere on the homepage", "Fee-fi-fo-fum.", "zoom", ""],
    ["word", "tiny", "🐜", "Secret: Tiny Nexus", "Type TINY anywhere on the homepage", "Honey, I shrunk the website.", "tiny", ""],
    ["word", "tornado", "🌪️", "Secret: Logo Tornado", "Type TORNADO anywhere on the homepage", "A spinning storm.", "spinlogo", ""],
    ["word", "megalogo", "🦖", "Secret: Mega Logo", "Type MEGALOGO anywhere on the homepage", "Make the logo HUGE.", "biglogo", ""],
    ["word", "jingle", "🎵", "Secret: Nexus Jingle", "Type JINGLE anywhere on the homepage", "A little tune.", "sound", "523,659,784,1047"],
    ["word", "fanfare", "🎺", "Secret: Fanfare", "Type FANFARE anywhere on the homepage", "Trumpets, please.", "sound", "392,523,659,784,1047,784,1047"],
    ["word", "whisper", "🤫", "Secret: Nexus Whispers", "Type WHISPER anywhere on the homepage", "Shhh… listen.", "speak", "You found a secret. Nexus is proud of you, Murali."],
    ["word", "startrail", "⭐", "Secret: Star Cursor Trail", "Type STARTRAIL anywhere on the homepage", "Stars follow your mouse.", "cursor", "⭐"],
    ["word", "hearttrail", "💖", "Secret: Heart Cursor Trail", "Type HEARTTRAIL anywhere on the homepage", "Hearts follow your mouse.", "cursor", "💖"],
    ["word", "notrail", "🖱️", "Secret: Cursor Trail Off", "Type NOTRAIL anywhere on the homepage", "Turn the trail off.", "cursor", ""],
    /* search magic words (type in search bar + Enter) */
    ["search", "do a barrel roll", "🛩️", "Secret Search: Barrel Roll", "Search: do a barrel roll", "Google's most famous trick.", "barrel", ""],
    ["search", "askew", "📐", "Secret Search: Askew", "Search: askew", "Slightly crooked.", "toast", "📐 Nexus is now slightly askew. (Search it on Google too — same trick.)"],
    ["search", "tilt", "📐", "Secret Search: Tilt", "Search: tilt", "Lean the page.", "shake", ""],
    ["search", "confetti", "🎉", "Secret Search: Confetti", "Search: confetti", "Party paper.", "confetti", ""],
    ["search", "make it rain", "💸", "Secret Search: Make It Rain", "Search: make it rain", "Money from the sky.", "rain", "💸"],
    ["search", "let it snow", "❄️", "Secret Search: Let It Snow", "Search: let it snow", "A winter song.", "rain", "❄️"],
    ["search", "happy birthday", "🎂", "Secret Search: Happy Birthday", "Search: happy birthday", "Make a wish.", "rain", "🎂"],
    ["search", "i love nexus", "💙", "Secret Search: I Love Nexus", "Search: i love nexus", "Tell Nexus how you feel.", "rain", "💙"],
    ["search", "nexus is the best", "🏆", "Secret Search: Nexus Is The Best", "Search: nexus is the best", "Say it loud.", "president", ""],
    ["search", "show me the secrets", "🕵️", "Secret Search: Show Me The Secrets", "Search: show me the secrets", "Just ask nicely.", "unlockall", ""],
    ["search", "secret vault", "🔐", "Secret Search: Secret Vault", "Search: secret vault", "Where secrets live.", "goto", "/vault-7f3k"],
    ["search", "moonbase", "🌕", "Secret Search: Moonbase", "Search: moonbase", "A base on the Moon.", "goto", "/moonbase-42"],
    ["search", "golden door", "🚪", "Secret Search: Golden Door", "Search: golden door", "Knock knock.", "goto", "/golden-door-9"],
    ["search", "underground arcade", "🕹️", "Secret Search: Underground Arcade", "Search: underground arcade", "Games below the surface.", "goto", "/underground-arcade"],
    ["search", "captains bridge", "🖖", "Secret Search: Captain's Bridge", "Search: captains bridge", "Engage.", "goto", "/captains-bridge"],
    ["search", "treasure room", "💎", "Secret Search: Treasure Room", "Search: treasure room", "X marks the spot.", "goto", "/treasure-room-13"],
    ["search", "upside down", "🙃", "Secret Search: Upside Down", "Search: upside down", "Flip the world.", "flip", ""],
    ["search", "mirror world", "🪞", "Secret Search: Mirror World", "Search: mirror world", "Through the looking glass.", "mirror", ""],
    ["search", "invert colors", "🌗", "Secret Search: Invert Colors", "Search: invert colors", "Negative photo.", "invert", ""],
    ["search", "party time", "🥳", "Secret Search: Party Time", "Search: party time", "Excellent!", "disco", ""],
    ["search", "boom", "💥", "Secret Search: Boom", "Search: boom", "One word. Loud.", "fireworks", ""],
    ["search", "cats", "🐱", "Secret Search: Cat Rain", "Search: cats", "The internet's favourite animal.", "rain", "🐱"],
    ["search", "dogs", "🐶", "Secret Search: Dog Rain", "Search: dogs", "Man's best friend.", "rain", "🐶"],
    ["search", "money", "🤑", "Secret Search: Money Rain", "Search: money", "Show me the…", "rain", "💰"],
    ["search", "stars", "🌟", "Secret Search: Star Rain", "Search: stars", "Twinkle twinkle.", "rain", "🌟"],
    ["search", "bubbles", "🫧", "Secret Search: Bubbles", "Search: bubbles", "Pop pop pop.", "rain", "🫧"],
    ["search", "music", "🎶", "Secret Search: Music Rain", "Search: music", "Notes in the air.", "rain", "🎶"],
    ["search", "hello nexus", "👋", "Secret Search: Hello Nexus", "Search: hello nexus", "Say hello.", "speak", "Hello Murali. Welcome to Nexus. You found a secret greeting."],
    /* key sequences */
    ["keys", "ArrowDown,ArrowDown,ArrowUp,ArrowUp,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a", "🎮", "Secret: Reverse Konami", "Press ↓ ↓ ↑ ↑ ← → ← → B A", "Konami, backwards.", "rain", "🎮"],
    ["keys", "ArrowUp,ArrowDown,ArrowUp,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight", "🕹️", "Secret: Arcade Wiggle", "Press ↑ ↓ ↑ ↓ ← → ← →", "Wiggle the joystick.", "confetti", ""],
    ["keys", "ArrowLeft,ArrowLeft,ArrowRight,ArrowRight,ArrowUp,ArrowDown", "🧭", "Secret: Compass Code", "Press ← ← → → ↑ ↓", "West, west, east, east, north, south.", "rain", "🧭"],
    ["keys", "ArrowUp,ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowDown", "🚀", "Secret: Launch Sequence", "Press ↑ ↑ ↑ ↓ ↓ ↓", "Up up up, down down down.", "fireworks", ""],
    ["keys", "n,e,x,u,s,2", "2️⃣", "Secret: Nexus 2 Code", "Press N E X U S 2", "The name plus the version.", "president", ""],
    ["keys", "v,a,u,l,t", "🔐", "Secret: Vault Keys", "Press V A U L T", "Spell where secrets live.", "goto", "/vault-7f3k"],
    ["keys", "g,o,l,d", "🥇", "Secret: Gold Keys", "Press G O L D", "Spell the shiny metal.", "rain", "🥇"],
    ["keys", "s,t,a,r", "🌟", "Secret: Star Keys", "Press S T A R", "Spell what's in the sky.", "rain", "🌟"],
    ["keys", "b,o,o,m", "💥", "Secret: Boom Keys", "Press B O O M", "Spell the explosion.", "fireworks", ""],
    ["keys", "w,i,n", "🏆", "Secret: Win Keys", "Press W I N", "Spell victory.", "confetti", ""],
    /* click secrets */
    ["click", "#nexusLogo|7", "🍀", "Secret: Lucky Logo (7 clicks)", "Click the NEXUS® logo 7 times", "Lucky number.", "confetti", ""],
    ["click", "#nexusLogo|13", "🔮", "Secret: Logo Oracle (13 clicks)", "Click the NEXUS® logo 13 times", "Unlucky for some.", "rain", "🔮"],
    ["click", "#nexusLogo|21", "🃏", "Secret: Blackjack Logo (21 clicks)", "Click the NEXUS® logo 21 times", "Hit me.", "rain", "🃏"],
    ["click", "#accountBtn|5", "👤", "Secret: Avatar Knock (5 clicks)", "Click your avatar (top right) 5 times", "Knock knock knock knock knock.", "toast", "👤 Who's there? <strong>Murali, the owner of Nexus.</strong> Secret found!"],
    ["click", "#doodleBtn|9", "🎨", "Secret: Doodle Party (9 clicks)", "Click today's doodle 9 times", "Nine lives.", "rain", "🎨"],
    ["click", "#presidentThemeBtn|5", "🌙", "Secret: Moon Tap (5 clicks)", "Click the moon button 5 times", "Tap the moon.", "rain", "🌙"],
    ["click", "#quantumTitle|7", "⚛️", "Secret: Quantum Tap (7 clicks)", "Click the ⚛️ Quantum heading 7 times", "Tap the atom.", "rain", "⚛️"],
    ["click", "#tickerStrip|3", "📈", "Secret: Ticker Tap (3 clicks)", "Click the market ticker 3 times", "Tap the stocks.", "rain", "📈"],
    ["click", ".president-facility-head h2|5", "🏭", "Secret: Facility Door (5 clicks)", "Click 'The NEXUS® Facility' heading 5 times", "Knock on the facility door.", "facility", "🏭 <strong>A hidden door opens in the Facility…</strong> The Vault is at <a href=\"/vault-7f3k\" style=\"color:#fdd663\">/vault-7f3k</a>|🚪"],
    ["click", "#luckyBtn|3", "🍀", "Secret: Triple Lucky (3 clicks)", "Click I'm Feeling Lucky 3 times (with an empty search box)", "Luck × 3.", "rain", "🍀"],
    ["click", "#appsBtn|7", "🧇", "Secret: App Grid Secret (7 clicks)", "Click the app grid button 7 times", "Tap the waffle.", "rain", "🧇"],
    ["click", "#nexusSearchBtn|5", "🔎", "Secret: Search Button Secret (5 clicks)", "Click Nexus Search 5 times (empty box)", "Tap tap tap tap tap.", "rain", "🔎"],
    /* facility secrets */
    ["facility", "dblclick", "🎆", "Secret: Facility Fireworks", "Double-click the NEXUS® Facility", "Double-tap the campus.", "facility", "🎆 <strong>Fireworks over the NEXUS® Facility!</strong>|🎆"],
    ["facility", "shiftclick", "❄️", "Secret: Facility Snow Day", "Shift+click the NEXUS® Facility", "Hold Shift and click the campus.", "facility", "❄️ <strong>Snow day at the Facility!</strong> Everyone gets hot chocolate.|❄️"],
    ["facility", "altclick", "🌌", "Secret: Facility Galaxy Night", "Alt+click (Option+click on Mac) the NEXUS® Facility", "Hold Alt and click the campus.", "facility", "🌌 <strong>Galaxy night over the Facility.</strong> The stars came out.|🌌"],
    ["facility", "tripleclick", "🎉", "Secret: Facility Party", "Triple-click the NEXUS® Facility", "Click click click the campus.", "facility", "🎉 <strong>Facility party!</strong> All 24,829 tools are invited.|🎉"],
    ["facility", "rightclick-logo", "🖱️", "Secret: Logo Right-Click Menu", "Right-click the NEXUS® logo", "The other mouse button.", "toast", "🖱️ <strong>Secret menu:</strong> <a href=\"/vault-7f3k\" style=\"color:#fdd663\">Vault</a> · <a href=\"/moonbase-42\" style=\"color:#fdd663\">Moonbase</a> · <a href=\"/golden-door-9\" style=\"color:#fdd663\">Golden Door</a> · <a href=\"/underground-arcade\" style=\"color:#fdd663\">Arcade</a>"],
    ["facility", "hold-logo", "⏳", "Secret: Hold The Logo", "Press and hold the NEXUS® logo for 2 seconds", "Hold it… hold it…", "rain", "⏳"],
    /* hidden pages */
    ["page", "/vault-7f3k", "🔐", "Secret Page: The Vault", "Visit /vault-7f3k", "Where every secret is catalogued.", "goto", "/vault-7f3k"],
    ["page", "/moonbase-42", "🌕", "Secret Page: Moonbase 42", "Visit /moonbase-42", "The answer is 42.", "goto", "/moonbase-42"],
    ["page", "/golden-door-9", "🚪", "Secret Page: The Golden Door", "Visit /golden-door-9", "Behind the golden door…", "goto", "/golden-door-9"],
    ["page", "/underground-arcade", "🕹️", "Secret Page: Underground Arcade", "Visit /underground-arcade", "Insert coin.", "goto", "/underground-arcade"],
    ["page", "/captains-bridge", "🖖", "Secret Page: Captain's Bridge", "Visit /captains-bridge", "Make it so.", "goto", "/captains-bridge"],
    ["page", "/treasure-room-13", "💎", "Secret Page: Treasure Room 13", "Visit /treasure-room-13", "Room 13 holds the treasure.", "goto", "/treasure-room-13"],
    /* secret AI personalities (type code word in Nexus AI® chat + send) */
    ["ai", "pirate mode", "🏴‍☠️", "Secret AI: Pirate Nexus", "Type 'pirate mode' in Nexus AI® chat and send", "Arr, matey.", "persona", "Pirate Nexus|Answer like a friendly pirate captain, with nautical slang, and call me Captain Murali. My question:"],
    ["ai", "robot mode", "🤖", "Secret AI: Robot Nexus", "Type 'robot mode' in Nexus AI® chat and send", "Beep boop.", "persona", "Robot Nexus|Answer like a precise robot: short numbered facts, occasional BEEP, no fluff. My question:"],
    ["ai", "wizard mode", "🧙", "Secret AI: Wizard Nexus", "Type 'wizard mode' in Nexus AI® chat and send", "You shall not pass… without asking.", "persona", "Wizard Nexus|Answer like a wise old wizard who explains things with magical metaphors. My question:"],
    ["ai", "chef mode", "👨‍🍳", "Secret AI: Chef Nexus", "Type 'chef mode' in Nexus AI® chat and send", "Yes, chef!", "persona", "Chef Nexus|Answer like an enthusiastic chef, comparing everything to cooking. My question:"],
    ["ai", "detective mode", "🕵️", "Secret AI: Detective Nexus", "Type 'detective mode' in Nexus AI® chat and send", "Elementary.", "persona", "Detective Nexus|Answer like a noir detective solving a case, step by step with clues. My question:"],
    ["ai", "astronaut mode", "👨‍🚀", "Secret AI: Astronaut Nexus", "Type 'astronaut mode' in Nexus AI® chat and send", "Houston, we have a question.", "persona", "Astronaut Nexus|Answer like an astronaut reporting from the International Space Station. My question:"],
    ["ai", "poet mode", "📜", "Secret AI: Poet Nexus", "Type 'poet mode' in Nexus AI® chat and send", "Roses are red…", "persona", "Poet Nexus|Answer in rhyming verse, then one plain sentence summary. My question:"],
    ["ai", "coach mode", "🏋️", "Secret AI: Coach Nexus", "Type 'coach mode' in Nexus AI® chat and send", "No pain, no gain.", "persona", "Coach Nexus|Answer like a motivational sports coach: direct, energetic, with a game plan. My question:"],
    ["ai", "grandma mode", "👵", "Secret AI: Grandma Nexus", "Type 'grandma mode' in Nexus AI® chat and send", "Have you eaten, dear?", "persona", "Grandma Nexus|Answer like a warm grandma who explains simply and offers snacks. My question:"],
    ["ai", "president mode", "🇺🇸", "Secret AI: President Nexus", "Type 'president mode' in Nexus AI® chat and send", "My fellow Americans…", "persona", "President Nexus|Answer like a confident president giving a clear, inspiring briefing. My question:"],
    /* unlockable secret themes (type the code word) */
    ["theme", "midnightgold", "🌌", "Secret Theme: Midnight Gold", "Type MIDNIGHTGOLD anywhere on the homepage", "Black and gold.", "theme", "midnight-gold|Midnight Gold"],
    ["theme", "oceanabyss", "🌊", "Secret Theme: Ocean Abyss", "Type OCEANABYSS anywhere on the homepage", "Deep blue sea.", "theme", "ocean-abyss|Ocean Abyss"],
    ["theme", "volcano", "🌋", "Secret Theme: Volcano Ember", "Type VOLCANO anywhere on the homepage", "Hot lava.", "theme", "volcano|Volcano Ember"],
    ["theme", "forest", "🌲", "Secret Theme: Forest Night", "Type FOREST anywhere on the homepage", "Deep green woods.", "theme", "forest|Forest Night"],
    ["theme", "galaxytheme", "🌠", "Secret Theme: Galaxy Violet", "Type GALAXYTHEME anywhere on the homepage", "Purple space.", "theme", "galaxy|Galaxy Violet"],
    ["theme", "sunset", "🌇", "Secret Theme: Sunset Blvd", "Type SUNSET anywhere on the homepage", "Orange evening.", "theme", "sunset|Sunset Blvd"],
    ["theme", "bubblegum", "🍬", "Secret Theme: Bubblegum Pop", "Type BUBBLEGUM anywhere on the homepage", "Pink and sweet.", "theme", "bubblegum|Bubblegum Pop"],
    ["theme", "mintchoc", "🍫", "Secret Theme: Mint Chocolate", "Type MINTCHOC anywhere on the homepage", "Mint + chocolate.", "theme", "mint-choc|Mint Chocolate"],
    ["theme", "royal", "👑", "Secret Theme: Royal Purple", "Type ROYAL anywhere on the homepage", "Fit for a king.", "theme", "royal|Royal Purple"],
    ["theme", "cyberpunk", "🤖", "Secret Theme: Cyberpunk Neon", "Type CYBERPUNK anywhere on the homepage", "Neon future.", "theme", "cyberpunk|Cyberpunk Neon"],
    ["theme", "arctic", "🧊", "Secret Theme: Arctic Ice", "Type ARCTIC anywhere on the homepage", "Frozen blue.", "theme", "arctic|Arctic Ice"],
    ["theme", "desert", "🏜️", "Secret Theme: Desert Dune", "Type DESERT anywhere on the homepage", "Warm sand.", "theme", "desert|Desert Dune"],
    /* badges */
    ["badge", "found:1", "🥉", "Secret Badge: First Secret", "Find your first secret feature", "Every legend starts somewhere.", "badge", "🥉 First Secret"],
    ["badge", "found:5", "🥈", "Secret Badge: Secret Hunter", "Find 5 secret features", "Getting warmer.", "badge", "🥈 Secret Hunter"],
    ["badge", "found:10", "🥇", "Secret Badge: Secret Master", "Find 10 secret features", "Double digits.", "badge", "🥇 Secret Master"],
    ["badge", "found:25", "💎", "Secret Badge: Vault Raider", "Find 25 secret features", "Quarter of the way to legend.", "badge", "💎 Vault Raider"],
    ["badge", "found:50", "👑", "Secret Badge: Secret Royalty", "Find 50 secret features", "Half a hundred secrets.", "badge", "👑 Secret Royalty"],
    ["badge", "found:100", "🌌", "Secret Badge: Nexus Legend", "Find 100 secret features", "One hundred secrets.", "badge", "🌌 Nexus Legend"],
    ["badge", "word:opensesame", "🗝️", "Secret Badge: Cave Opener", "Use the OPENSESAME code", "Ali Baba would be proud.", "badge", "🗝️ Cave Opener"],
    ["badge", "page:/vault-7f3k", "🔐", "Secret Badge: Vault Visitor", "Visit the secret Vault page", "You found the door.", "badge", "🔐 Vault Visitor"],
    ["badge", "theme:any", "🎨", "Secret Badge: Theme Collector", "Unlock any secret theme", "Collect them all.", "badge", "🎨 Theme Collector"],
    ["badge", "ai:any", "🎭", "Secret Badge: Persona Player", "Unlock any secret AI personality", "Many faces of Nexus.", "badge", "🎭 Persona Player"],
    /* time secrets */
    ["time", "0:0", "🌙", "Secret: Midnight Nexus", "Visit Nexus at exactly midnight (00:00)", "The witching hour.", "rain", "🌙"],
    ["time", "3:33", "👻", "Secret: 3:33 AM Ghost Hour", "Visit Nexus at 3:33 AM", "The ghost hour.", "rain", "👻"],
    ["time", "11:11", "🌠", "Secret: 11:11 Wish", "Visit Nexus at 11:11", "Make a wish.", "rain", "🌠"],
    ["time", "12:34", "🔢", "Secret: 12:34 Sequence", "Visit Nexus at 12:34", "1-2-3-4.", "confetti", ""],
    ["time", "friday13", "🐈‍⬛", "Secret: Friday the 13th", "Visit Nexus on Friday the 13th", "Unlucky day, lucky secret.", "rain", "🐈‍⬛"],
    ["time", "newyear", "🎇", "Secret: New Year Nexus", "Visit Nexus on January 1", "Happy New Year!", "fireworks", ""]
  ];

  var secrets = CATALOG.map(function (r, i) {
    return { id: "secret-" + (i + 1), kind: r[0], code: r[1], icon: r[2], name: r[3], trigger: r[4], hint: r[5], fx: r[6], arg: r[7] };
  });

  function foundList() { return load(FOUND_KEY, []); }
  function isFound(id) { return foundList().indexOf(id) >= 0; }
  function checkBadges() {
    var n = foundList().length;
    secrets.forEach(function (s) {
      if (s.kind !== "badge") return;
      var m = /^found:(\d+)$/.exec(s.code);
      if (m && n >= Number(m[1]) && !isFound(s.id)) markFound(s, true);
    });
  }
  function markFound(s, silent) {
    var list = foundList();
    if (list.indexOf(s.id) < 0) {
      list.push(s.id); save(FOUND_KEY, list);
      if (!silent) toast("🕵️ <strong>Secret found!</strong> " + esc(s.name.replace(/^Secret: |^Secret Search: |^Secret Page: |^Secret AI: |^Secret Theme: |^Secret Badge: /, "")) + " — " + list.length + " of " + secrets.length + " secrets found. Vault: <a href=\"/vault-7f3k\" style=\"color:#fdd663\">/vault-7f3k</a>", 6000);
      if (s.kind === "theme") { var b = secrets.filter(function (x) { return x.code === "theme:any"; })[0]; if (b) markFound(b, true); }
      if (s.kind === "ai") { var b2 = secrets.filter(function (x) { return x.code === "ai:any"; })[0]; if (b2) markFound(b2, true); }
      if (s.code === "opensesame") { var b3 = secrets.filter(function (x) { return x.code === "word:opensesame"; })[0]; if (b3) markFound(b3, true); }
      if (s.code === "/vault-7f3k" && s.kind === "page") { var b4 = secrets.filter(function (x) { return x.code === "page:/vault-7f3k"; })[0]; if (b4) markFound(b4, true); }
      checkBadges();
      return true;
    }
    return false;
  }
  function activate(s, fromVault) {
    var first = markFound(s, false);
    runFx(s.fx, s.arg);
    return first;
  }

  /* register as hidden Quantum entries (count toward 24,829; revealed by OPENSESAME) */
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  secrets.forEach(function (s) {
    F.push({
      id: s.id, icon: s.icon, name: s.name, cat: "🕵️ Secret", v2: 1, secret: 1,
      desc: "Hidden feature. Trigger: " + s.trigger,
      mount: function (el) {
        el.innerHTML = '<div class="q-out">🕵️ <strong>' + esc(s.name) + '</strong><br>Trigger: ' + esc(s.trigger) +
          '<br>Status: ' + (isFound(s.id) ? "✅ Found" : "🔒 Not found yet") + '</div>' +
          '<button type="button" class="q-btn" data-secret-run>▶ Activate now</button>';
        el.querySelector("[data-secret-run]").onclick = function () { activate(s, true); };
      }
    });
  });

  /* restore secret theme */
  try {
    var savedTheme = localStorage.getItem("nexus2-secret-theme");
    if (savedTheme) document.body.classList.add("secret-theme-" + savedTheme);
  } catch (e) {}

  /* ---------- trigger listeners (homepage only; harmless elsewhere) ---------- */
  function typingInField(e) {
    var t = e.target;
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  }
  var wordBuf = "", keyBuf = [];
  var wordSecrets = secrets.filter(function (s) { return s.kind === "word" || s.kind === "theme"; });
  var keySecrets = secrets.filter(function (s) { return s.kind === "keys"; });
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    /* key sequences work even while typing? No — skip fields, except arrows */
    if (!typingInField(e)) {
      var key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      keyBuf.push(key); if (keyBuf.length > 12) keyBuf.shift();
      keySecrets.forEach(function (s) {
        var seq = s.code.split(",");
        if (keyBuf.slice(-seq.length).join(",") === s.code) { keyBuf = []; activate(s); }
      });
      if (/^[a-z]$/.test(key)) {
        wordBuf = (wordBuf + key).slice(-24);
        var hit = null;
        wordSecrets.forEach(function (s) { if (wordBuf.slice(-s.code.length) === s.code && (!hit || s.code.length > hit.code.length)) hit = s; });
        if (hit) { wordBuf = ""; activate(hit); }
      }
    }
  });
  /* search magic words + AI code words (capture phase beats app.js handlers) */
  document.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "searchForm") {
      var q = (document.getElementById("q") || {}).value || "";
      var norm = q.trim().toLowerCase().replace(/\s+/g, " ");
      var hit = secrets.filter(function (s) { return s.kind === "search" && s.code === norm; })[0];
      if (hit) { e.preventDefault(); e.stopPropagation(); activate(hit); }
    }
    if (e.target && e.target.id === "aiForm") {
      var t = (document.getElementById("aiInput") || {}).value || "";
      var norm2 = t.trim().toLowerCase().replace(/\s+/g, " ");
      var hit2 = secrets.filter(function (s) { return s.kind === "ai" && s.code === norm2; })[0];
      if (hit2) { e.preventDefault(); e.stopPropagation(); activate(hit2); }
    }
  }, true);
  /* click counters */
  var clickCounts = {};
  secrets.filter(function (s) { return s.kind === "click"; }).forEach(function (s) {
    var parts = s.code.split("|"), sel = parts[0], need = Number(parts[1]);
    var el = document.querySelector(sel);
    if (!el) return;
    el.addEventListener("click", function () {
      clickCounts[s.id] = (clickCounts[s.id] || 0) + 1;
      if (clickCounts[s.id] === need) activate(s);
      if (clickCounts[s.id] > need + 30) clickCounts[s.id] = 0;
    });
  });
  /* facility + logo specials */
  var facility = document.getElementById("nexusFacility");
  function facilitySecret(code) {
    var s = secrets.filter(function (x) { return x.kind === "facility" && x.code === code; })[0];
    if (s) activate(s);
  }
  if (facility) {
    var clicks = [], clickTimer = null;
    facility.addEventListener("click", function (e) {
      if (e.shiftKey) { facilitySecret("shiftclick"); return; }
      if (e.altKey) { facilitySecret("altclick"); return; }
      var now = Date.now(); clicks = clicks.filter(function (t) { return now - t < 700; }); clicks.push(now);
      clearTimeout(clickTimer);
      if (clicks.length >= 3) { clicks = []; facilitySecret("tripleclick"); }
    });
    facility.addEventListener("dblclick", function () { facilitySecret("dblclick"); });
  }
  var logo = document.getElementById("nexusLogo");
  if (logo) {
    logo.addEventListener("contextmenu", function (e) { e.preventDefault(); facilitySecret("rightclick-logo"); });
    var holdTimer = null;
    logo.addEventListener("pointerdown", function () { holdTimer = setTimeout(function () { facilitySecret("hold-logo"); }, 2000); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
      logo.addEventListener(ev, function () { clearTimeout(holdTimer); });
    });
  }
  /* gravity restore on click */
  document.addEventListener("click", function () {
    if (document.body.classList.contains("secret-gravity")) document.body.classList.remove("secret-gravity");
  });
  /* hidden page visit + time secrets */
  (function () {
    var path = location.pathname;
    secrets.forEach(function (s) { if (s.kind === "page" && s.code === path) markFound(s, true); });
    var now = new Date();
    secrets.forEach(function (s) {
      if (s.kind !== "time") return;
      var hit = false;
      if (s.code === "friday13") hit = now.getDay() === 5 && now.getDate() === 13;
      else if (s.code === "newyear") hit = now.getMonth() === 0 && now.getDate() === 1;
      else { var p = s.code.split(":"); hit = now.getHours() === Number(p[0]) && now.getMinutes() === Number(p[1]); }
      if (hit && !isFound(s.id)) activate(s);
    });
  })();

  window.NexusSecrets = {
    catalog: secrets,
    count: secrets.length,
    found: foundList,
    isFound: isFound,
    badges: function () { return load(BADGE_KEY, []); },
    unlocked: function () { return !!load(UNLOCK_KEY, false); },
    activateById: function (id) { var s = secrets.filter(function (x) { return x.id === id; })[0]; if (s) activate(s, true); }
  };
})();

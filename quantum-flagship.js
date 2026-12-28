/* 🚀 Flagship + Playground registry entries (v3) — 40 real entries:
   12 flagship features + 10 interactive actions + 18 named sub-tools/modes.
   Each opens its live feature (deep link). Counted honestly in Quantum total. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function entry(id, icon, name, desc, href) {
    F.push({
      id: "flagship-" + id, icon: icon, name: name, desc: desc, cat: "🚀 Flagship", v3: true,
      mount: function (el) {
        el.innerHTML = '<p style="line-height:1.6">' + esc(desc) + '</p><p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="' + esc(href) + '">Open ' + esc(name) + ' →</a></p>';
      }
    });
  }
  /* 12 flagship */
  entry("resonance", "🧠", "Neural Resonance", "Zero-input subconscious search from saved memory, watchlist and time of day.", "/flagship?f=resonance");
  entry("microapps", "⚡", "Instant Micro-Apps", "Describe an app; Nexus AI builds it live in a sandbox.", "/flagship?f=microapps");
  entry("chrono", "⏳", "Chrono-Search", "Time-travel web: Wayback past, live today, simulated 2035/2050.", "/flagship?f=chrono");
  entry("debate", "⚔️", "Debate Colliders", "Two AI avatars clash in rounds; you judge and crown the truth.", "/flagship?f=debate");
  entry("synesthesia", "🎵", "Synesthesia Mode", "Search data as generative music, color and ripples.", "/flagship?f=synesthesia");
  entry("hive", "🐝", "Collective Hive-Mind Canvas", "Nexus seekers on your topic as glowing sparks, anonymous.", "/flagship?f=hive");
  entry("mutate", "🦎", "Self-Mutating Interface", "Chameleon v2: layout and typography mutate per query mood.", "/flagship?f=mutate");
  entry("fork", "🌌", "Parallel Universe Forking", "Choice A/B/C alternate timelines with scrubbers (simulation).", "/flagship?f=fork");
  entry("ghost", "👣", "Ghost-Echo Trails", "Anonymous footprints and margin notes from past seekers.", "/flagship?f=ghost");
  entry("stitcher", "🧩", "Reality-Stitcher", "Search + Wikipedia + weather + stocks + map fused live.", "/flagship?f=stitcher");
  entry("reverse", "🔮", "Reverse-Search", "The internet searches you: clues, puzzles, rabbit holes.", "/flagship?f=reverse");
  entry("organism", "🌱", "Living Bio-Organism Engine", "Nexus lifeform that breathes, grows, sleeps and evolves.", "/flagship?f=organism");
  /* 10 interactive actions */
  entry("gravity", "🪐", "Gravity Well", "Fling result cards; smash two to AI-merge them.", "/playground#pg-gravity");
  entry("xray", "🔦", "X-Ray Truth Lens", "Draggable lens strips hype: facts and bias highlighted.", "/playground#pg-xray");
  entry("tear", "💧", "Liquid Page Tear", "Tear the page into two independent search panes.", "/playground#pg-tear");
  entry("clay", "🫧", "Thought-Sculpting Clay", "Push in for ELI5, pull out for deep technical.", "/playground#pg-clay");
  entry("echo", "🎚️", "Echo-Chamber Breaker", "Pull the lever: opposite perspective and blind spots.", "/playground#pg-echo");
  entry("sonic", "🎹", "Sonic Search Synthesizer", "Result cards as musical keys and drum pads.", "/playground#pg-sonic");
  entry("ink", "🖍️", "Ink-Bleed Redaction Eraser", "Erase an angle; AI rewrites around what remains.", "/playground#pg-ink");
  entry("portal", "🌀", "Portal Wormholes", "Drag a fragment into the portal: new search dimension.", "/playground#pg-portal");
  entry("wheel", "🎡", "Time-Scrubber Wheel", "Scrub ancient → today → simulated future eras.", "/playground#pg-wheel");
  entry("swarm", "🐜", "Living Swarm Cursors", "~20 AI worker cursors research and assemble answers.", "/playground#pg-swarm");
  /* 18 sub-tools / modes */
  entry("microapp-pomodoro", "🍅", "Micro-App: Pomodoro Builder", "Instant micro-app preset — focus timer.", "/flagship?f=microapps&q=pomodoro%20timer");
  entry("microapp-snake", "🐍", "Micro-App: Snake Game Builder", "Instant micro-app preset — playable snake.", "/flagship?f=microapps&q=snake%20game");
  entry("microapp-habit", "✅", "Micro-App: Habit Tracker Builder", "Instant micro-app preset — habit tracker.", "/flagship?f=microapps&q=habit%20tracker");
  entry("chrono-1998", "📼", "Chrono-Search: 1998 Web", "Wayback snapshots of the early web.", "/flagship?f=chrono&q=internet");
  entry("chrono-2050", "🔮", "Chrono-Search: 2050 Simulation", "AI-simulated future web, labeled.", "/flagship?f=chrono&q=artificial%20intelligence");
  entry("debate-judge", "👑", "Debate Judge Mode", "Vote each round, crown the winner.", "/flagship?f=debate");
  entry("synesthesia-calm", "🌊", "Synesthesia: Calm Chords", "Science topics as harmonic ambient music.", "/flagship?f=synesthesia&q=ocean%20waves");
  entry("synesthesia-intense", "⚡", "Synesthesia: Volatile Rhythm", "Breaking topics as intense electronic pulse.", "/flagship?f=synesthesia&q=stock%20market%20crash");
  entry("mutate-hacker", "💻", "Mutate: Hacker Terminal", "Code queries rebuild Nexus as a terminal.", "/flagship?f=mutate");
  entry("mutate-parchment", "📜", "Mutate: Ancient Parchment", "History queries rebuild Nexus as parchment.", "/flagship?f=mutate");
  entry("fork-scrubber", "🎚️", "Universe Timeline Scrubber", "Scrub each alternate universe year by year.", "/flagship?f=fork");
  entry("reverse-daily", "🗓️", "Reverse-Search: Daily Mystery", "One seeded mystery per day, streaks.", "/flagship?f=reverse");
  entry("organism-talk", "💬", "Talk to the Organism", "The Nexus lifeform answers in its own voice.", "/flagship?f=organism");
  entry("gravity-merge", "💥", "Gravity Merge Summary", "Smash two cards into one AI summary.", "/playground#pg-gravity");
  entry("xray-bias", "🎭", "X-Ray Bias Highlighter", "Loaded words and tone inside the lens.", "/playground#pg-xray");
  entry("echo-blindspots", "🙈", "Blind-Spot Finder", "What your side of the argument misses.", "/playground#pg-echo");
  entry("swarm-crosscheck", "🔍", "Swarm Cross-Checker", "Worker cursors verify sources against each other.", "/playground#pg-swarm");
  entry("wheel-eras", "🏺", "Era Morph Player", "Auto-play a topic through its eras.", "/playground#pg-wheel");
})();

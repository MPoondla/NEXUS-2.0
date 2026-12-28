/* 🌌 Reality pack registry — 20 real entries on top of 24,869 = 24,889.
   Facility first-person, Butterfly, 3D Memory Worlds, Debate Arena,
   Drift Racer, Nexus Store, Unlimited API, Nexus Anti-Abuse. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function entry(id, icon, name, desc, href) {
    F.push({
      id: "reality-" + id, icon: icon, name: name, desc: desc, cat: "🌌 Reality", v3: true,
      mount: function (el) {
        el.innerHTML = '<p style="line-height:1.6">' + esc(desc) + '</p><p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="' + esc(href) + '">Open ' + esc(name) + ' →</a></p>';
      }
    });
  }
  entry("facility-fp", "👁️", "Facility First-Person Possession", "Click a person, choose Go first-person, walk the facility through their eyes.", "/#nexusFacility");
  entry("talk-or-possess", "💬", "Talk or Possess Choice", "Every facility person: 💬 Talk or 👁️ Go first-person.", "/#nexusFacility");
  entry("facility-greetings", "👋", "Facility People Greet You", "People wave and greet you by your character's name as you walk past.", "/#nexusFacility");
  entry("butterfly", "🦋", "What-If Butterfly Effect Engine", "Pull sliders, watch the timeline and domino effects rewrite in real time.", "/reality?mode=butterfly");
  entry("butterfly-dominoes", "🁢", "Butterfly Domino Timeline", "Cause→effect dominoes tip as your choices cross thresholds.", "/reality?mode=butterfly");
  entry("memory-worlds", "🏙️", "Living 3D Memory Worlds", "Walk a 3D city built from real search results; buildings are websites.", "/reality?mode=world");
  entry("world-portals", "🌀", "Memory World Portals", "Related topics are glowing portals to the next room; share your spot.", "/reality?mode=world");
  entry("whatif-building", "🏢", "What-If Inside a Building", "Open a building in the 3D world and run its Butterfly simulator inside.", "/reality?mode=world");
  entry("debate-arena", "✋", "Living Debate Arena Interrupt", "Hold on, what about…? Interrupt and force both debaters to pivot.", "/flagship?f=debate");
  entry("debate-evidence", "🧾", "Debate Live Evidence Cards", "Real sources pulled live onto the arena floor. Nothing invented.", "/flagship?f=debate");
  entry("debate-momentum", "⚖️", "Debate Momentum Bar", "FOR vs AGAINST tug-of-war moves with votes and fact-checks.", "/flagship?f=debate");
  entry("drift-racer", "🏎️", "Drift Kings Racer", "Detailed coupe, drift physics, smoke, curbs, screenshot-style HUD.", "/game");
  entry("drift-scoring", "💨", "Big Angle Drift Scoring", "Angle × speed scoring with combo multiplier up to ×5.", "/game");
  entry("engine-sound", "🔊", "Racer Engine Sound", "RPM-tracking engine + tyre screech, synthesized live. M to mute.", "/game");
  entry("store", "🛍️", "Nexus Store", "Google-Store-style shop for every Nexus product. Everything free.", "/store");
  entry("store-cart", "🛒", "Store Free Cart", "Cart total always $0.00 — get everything free, no checkout.", "/store");
  entry("store-wishlist", "🤍", "Store Wishlist", "Save products and merch concepts for later.", "/store");
  entry("api-unlimited-keys", "♾️", "Unlimited API Keys", "Real working keys, no cap, restock 5 anytime. Free forever.", "/developers");
  entry("api-unlimited-usage", "🔑", "Unlimited API Usage", "No daily quota, no tiers, no paywall. Burst guard only.", "/developers");
  entry("anti-abuse", "🛡️", "Nexus Anti-Abuse Shield", "Crash attempts eliminated, hammering auto-blocked, Nexus stays up.", "/developers");
})();

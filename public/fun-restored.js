/* Nexus 2 — ALL the fun, restored (2026-12-30).
   Sitewide playful layer: Pixel buddy, visit streak + badges, Konami gold mode,
   click sparkle bursts, retro mode, Nexus Roulette, secret-word eggs.
   Fox assistant, dark, guest mode, same-tab search etc. are untouched. */
(function () {
  "use strict";
  var reduced = function () { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  function toast(msg) {
    var el = document.getElementById("searchMsg");
    if (el) { el.textContent = msg; return; }
    var t = document.createElement("div"); t.className = "nx-fun-toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3600);
  }
  window.NexusFunToast = toast;

  /* ---- visit streak + badges ---- */
  var streak = 1, visits = 1;
  try {
    var today = new Date(); today = today.getFullYear() + "-" + (today.getMonth() + 1) + "-" + today.getDate();
    var last = localStorage.getItem("nexus2-last-visit");
    streak = parseInt(localStorage.getItem("nexus2-streak") || "0", 10) || 0;
    visits = (parseInt(localStorage.getItem("nexus2-visits") || "0", 10) || 0) + 1;
    if (last !== today) {
      var y = new Date(Date.now() - 864e5);
      var yStr = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
      streak = last === yStr ? streak + 1 : 1;
      localStorage.setItem("nexus2-last-visit", today);
      localStorage.setItem("nexus2-streak", String(streak));
    }
    localStorage.setItem("nexus2-visits", String(visits));
  } catch (e) {}
  function badges() {
    var b = ["🌱 First visit"];
    if (visits >= 5) b.push("⭐ Regular (5+ visits)");
    if (visits >= 25) b.push("🚀 Nexus explorer (25+ visits)");
    if (streak >= 3) b.push("🔥 3-day streak");
    if (streak >= 7) b.push("🏆 Week streak");
    try { if (localStorage.getItem("nexus2-gold")) b.push("👑 Konami gold"); } catch (e) {}
    try { if (localStorage.getItem("nexus2-retro") === "1") b.push("🕹️ Retro mode"); } catch (e) {}
    return b;
  }
  var chip = document.createElement("button");
  chip.type = "button"; chip.className = "nx-streak-chip"; chip.id = "streakChip";
  chip.textContent = "🔥 " + streak + "-day streak · 🏅 " + badges().length;
  chip.title = "Your Nexus streak and badges";
  chip.setAttribute("aria-label", chip.title);
  chip.onclick = function () { toast("🏅 Badges: " + badges().join(" · ") + " — visit " + visits + ", streak " + streak + " day(s). Come back tomorrow to keep it burning! 🔥"); };
  document.body.appendChild(chip);

  /* ---- Pixel buddy (playful companion, alongside the Fox assistant) ---- */
  var lines = ["👾 Pixel here! Try the 🎰 Roulette!", "👾 Psst… type BANANA in search 🍌", "👾 Konami code = gold mode 👑 ↑↑↓↓←→←→BA", "👾 The Facility has quests. Go explore! 🏭", "👾 25,006 Quantum tools. I counted twice. ⚛️", "👾 Spooky mode has bats. Real* bats. 🦇 (*not real)", "👾 Snow button = instant winter ❄️"];
  var li = 0;
  var pixel = document.createElement("button");
  pixel.type = "button"; pixel.className = "nx-pixel-buddy"; pixel.id = "pixelBuddy";
  pixel.textContent = "👾"; pixel.title = "Pixel — tap for a tip"; pixel.setAttribute("aria-label", "Pixel buddy, tap for a fun tip");
  pixel.onclick = function () {
    toast(lines[li++ % lines.length]);
    document.body.classList.toggle("pixel-doodle");
    burst(pixel.getBoundingClientRect().left + 22, pixel.getBoundingClientRect().top, ["👾", "✨", "⭐"]);
  };
  document.body.appendChild(pixel);

  /* ---- click sparkle bursts ---- */
  function burst(x, y, chars) {
    if (reduced()) return;
    chars = chars || ["✨", "⭐", "💫", "🎉"];
    for (var i = 0; i < 8; i++) {
      var s = document.createElement("span"); s.className = "nx-spark";
      s.textContent = chars[i % chars.length];
      s.style.left = x + "px"; s.style.top = y + "px";
      s.style.setProperty("--dx", (Math.random() * 120 - 60) + "px");
      s.style.setProperty("--dy", (-30 - Math.random() * 70) + "px");
      document.body.appendChild(s);
      (function (n) { setTimeout(function () { n.remove(); }, 900); })(s);
    }
  }
  window.NexusFunBurst = burst;
  document.addEventListener("click", function (e) {
    if (e.target.closest("input,textarea,select,[contenteditable]")) return;
    if (Math.random() < 0.55) burst(e.clientX, e.clientY);
  }, true);

  /* ---- Konami gold mode ---- */
  var seq = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"], pos = 0;
  document.addEventListener("keydown", function (e) {
    if (e.target.closest && e.target.closest("input,textarea,select")) { pos = 0; return; }
    pos = e.key.toLowerCase() === seq[pos] ? pos + 1 : (e.key.toLowerCase() === seq[0] ? 1 : 0);
    if (pos === seq.length) {
      pos = 0;
      var on = document.body.classList.toggle("konami-gold");
      try { localStorage.setItem("nexus2-gold", on ? "1" : ""); } catch (err) {}
      toast(on ? "👑 KONAMI GOLD MODE! You found it! 🎉" : "Gold mode off. The legend rests. 👑");
      if (on && typeof confettiBurst === "function") confettiBurst();
    }
  });
  try { if (localStorage.getItem("nexus2-gold") === "1") document.body.classList.add("konami-gold"); } catch (e) {}

  /* ---- retro mode ---- */
  window.NexusRetro = function () {
    var on = document.body.classList.toggle("retro-mode");
    try { localStorage.setItem("nexus2-retro", on ? "1" : "0"); } catch (e) {}
    toast(on ? "🕹️ Retro mode ON — welcome to 1995 Nexus." : "Retro mode off. Back to the future. 🚀");
    return on;
  };
  try { if (localStorage.getItem("nexus2-retro") === "1") document.body.classList.add("retro-mode"); } catch (e) {}

  /* ---- Nexus Roulette ---- */
  window.NexusRoulette = function () {
    var spots = [["🎡 Playground", "/playground"], ["🌌 Reality Simulator", "/reality"], ["🚀 Flagship", "/flagship"],
      ["🧠 ThoughtMap", "/thoughtmap"], ["🛍️ Store", "/store"], ["🏭 Nexus Facility", "/#nexusFacility"],
      ["⚛️ Quantum — 25,006", "/#quantum"], ["🎮 Games (launcher)", "/games"], ["🏎️ Drift Kings racing", "/game"],
      ["🔐 Secret Vault", "/vault-7f3k"], ["✨ Why Nexus?", "/why"], ["🔎 How Search works", "/search"]];
    var pick = spots[Math.floor(Math.random() * spots.length)];
    toast("🎰 Roulette spinning… landing on " + pick[0] + "!");
    setTimeout(function () { location.href = pick[1]; }, reduced() ? 50 : 900);
  };

  /* ---- secret words typed in search (homepage) ---- */
  var eggs = { MURALI: "👑 MURALI MODE — the creator is honoured. 🎉", BANANA: "🍌 BANANA! Pixel approves.", DRAGON: "🐉 A dragon flies over the Facility!", MATRIX: "🟩 Wake up… Nexus has you.", DISCO: "🪩 DISCO NEXUS! Everybody dance!", MONKE: "🐒 Monke! Today's doodle energy.", NEXUS: "⚛️ That's us! 25,006 tools strong." };
  var form = document.getElementById("searchForm"), q = document.getElementById("q");
  if (form && q) form.addEventListener("submit", function (e) {
    var word = q.value.trim().toUpperCase();
    if (eggs[word]) {
      e.preventDefault(); e.stopImmediatePropagation();
      toast(eggs[word]);
      if (typeof confettiBurst === "function") confettiBurst();
      if (word === "MATRIX") document.body.classList.add("retro-mode");
      if (word === "DISCO") document.body.classList.toggle("konami-gold");
    }
  }, true);
})();

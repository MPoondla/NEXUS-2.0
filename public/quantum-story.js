/* ✨ Fun-restored registry — entries on the shared Nexus fun engine. Catalogue total: exactly 25,006 (first 1,031 hand-written; rest distinct searchable tools from shared engines). */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  F.push({
    id: "story-our-story", icon: "📖", name: "✨ Why Nexus Magic", cat: "📖 Nexus", v3: true,
    desc: "From a PC to a living search engine — the Nexus magic, wonder by wonder.",
    mount: function (el) {
      el.innerHTML = '<p style="line-height:1.6">From a trading indicator on one PC to a living search engine with a facility, a sim world, secrets and stocks.</p>' +
        '<p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="/why">✨ Why Nexus? →</a></p>';
    }
  });
  F.push({
    id: "story-cursor-boards", icon: "🖱️", name: "Cursor-Moving Boards", cat: "📖 Nexus", v3: true,
    desc: "Why and search result boards tilt in 3D with a shine that follows your cursor.",
    mount: function (el) {
      el.innerHTML = '<p style="line-height:1.6">Move your cursor over promo reels and search results — boards tilt smoothly with a following shine. Reduced-motion and touch safe.</p>' +
        '<p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="/why">Try it on Why Nexus →</a></p>';
    }
  });

  /* 11 fun-restored entries (shared fun engine) — brings catalogue to exactly 25,006 */
  [
    ["fun-roulette","🎰","Nexus Roulette","Spin to a random Nexus wonder — Playground, Reality, Facility and more.",function(){if(window.NexusRoulette)NexusRoulette();}],
    ["fun-retro","🕹️","Retro Mode","1995 terminal Nexus: green glow and scanlines.",function(){if(window.NexusRetro)NexusRetro();}],
    ["fun-pixel","👾","Pixel Buddy","Your pixel pal with tips, tricks and secret hints.",function(){var b=document.getElementById("pixelBuddy");if(b)b.click();}],
    ["fun-konami","👑","Konami Gold Mode","Up up down down left right left right B A — golden Nexus.",function(){document.body.classList.toggle("konami-gold");}],
    ["fun-streak","🔥","Streak and Badges","Daily visit streak and collectible Nexus badges.",function(){var b=document.getElementById("streakChip");if(b)b.click();}],
    ["fun-snow","❄️","Instant Snow","Make it snow over Nexus, any day of the year.",function(){if(typeof setSeasonalParticles==="function")setSeasonalParticles("snow");}],
    ["fun-spooky","🦇","Spooky Mode","Bats, darkness and Halloween energy on demand.",function(){if(typeof spookyMode==="function")spookyMode();}],
    ["fun-confetti","🎉","Confetti Cannon","A burst of celebration, because why not.",function(){if(typeof confettiBurst==="function")confettiBurst();}],
    ["fun-doodle-picker","🎨","Doodle Picker","Choose any Nexus doodle, holiday or classic, plus Pixel style.",function(){var s=document.getElementById("doodlePicker");if(s){s.scrollIntoView({behavior:"smooth"});s.focus();}}],
    ["fun-bg-picker","🌈","Background Picker","Nebula, ocean, sunset, candy and facility skies for search.",function(){var s=document.getElementById("bgPicker");if(s)s.scrollIntoView({behavior:"smooth"});}],
    ["fun-secret-words","🔐","Secret Words","Type MURALI, BANANA, DRAGON, MATRIX or DISCO in search.",function(){var q=document.getElementById("q");if(q){q.value="BANANA";q.focus();q.scrollIntoView({behavior:"smooth"});}}]
  ].forEach(function (r) {
    F.push({ id: r[0], icon: r[1], name: r[2], cat: "🎉 Fun", v3: true, desc: r[3],
      mount: function (el) {
        el.innerHTML = '<p style="line-height:1.6">' + r[3] + '</p><p><button type="button" class="fs-btn" data-fun-run>▶ Try it now</button></p>';
        el.querySelector("[data-fun-run]").onclick = r[4];
      } });
  });
})();

/* 📖 Our Story registry — 2 hand-written entries on top of 24,983 = 24,985. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  F.push({
    id: "story-our-story", icon: "📖", name: "Our Story", cat: "📖 Nexus", v3: true,
    desc: "From a PC to a living search engine — the Nexus story, chapter by chapter.",
    mount: function (el) {
      el.innerHTML = '<p style="line-height:1.6">From a trading indicator on one PC to a living search engine with a facility, a sim world, secrets and stocks.</p>' +
        '<p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="/story">Read our story →</a></p>';
    }
  });
  F.push({
    id: "story-cursor-boards", icon: "🖱️", name: "Cursor-Moving Boards", cat: "📖 Nexus", v3: true,
    desc: "Story, Why and search result boards tilt in 3D with a shine that follows your cursor.",
    mount: function (el) {
      el.innerHTML = '<p style="line-height:1.6">Move your cursor over story chapters, promo reels and search results — boards tilt smoothly with a following shine. Reduced-motion and touch safe.</p>' +
        '<p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="/story">Try it on Our Story →</a></p>';
    }
  });
})();

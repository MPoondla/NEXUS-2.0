/* 🔎 Search viewer registry — 8 hand-written entries on top of 24,975 = 24,983.
   Google-style results (AI Overview, blue links, favicons, tabs) that open
   INSIDE Nexus (/view) with a reader fallback for frame-blocking sites. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function entry(id, icon, name, desc, href, label) {
    F.push({
      id: "search-" + id, icon: icon, name: name, desc: desc, cat: "🔎 Search", v3: true,
      mount: function (el) {
        el.innerHTML = '<p style="line-height:1.6">' + esc(desc) + '</p><p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="' + esc(href) + '">' + esc(label) + "</a></p>" +
          '<p style="opacity:.8">Results open inside Nexus — never a new window. Sites that block embedding show the Nexus Reader view.</p>';
      }
    });
  }
  entry("ai-overview", "✦", "AI Overview", "Nexus AI® summary at the top of search results, generated from the sources below with source chips.", "/?q=what+is+nexus+search", "Try a search →");
  entry("blue-results", "🔵", "Google-Style Blue Results", "Favicon circle, site name, URL breadcrumb, blue title link, gray snippet and date — dark themed.", "/?q=latest+technology+news", "See results →");
  entry("tabs", "🗂️", "Search Category Tabs", "All, Videos, News, Images, Shopping, Short videos, More (Maps/Books/Flights/Finance) and Tools.", "/?q=nvda+stock", "Open tabs →");
  entry("viewer", "🪟", "In-Nexus Viewer", "Clicking a result opens the page inside Nexus in the same tab, with back button and address bar.", "/view?url=" + encodeURIComponent("https://en.wikipedia.org/wiki/Search_engine") + "&title=Search%20engine", "Open viewer →");
  entry("reader", "📖", "Nexus Reader Fallback", "When a site blocks embedding (X-Frame-Options), Nexus extracts clean text and images into a reader view.", "/view?url=" + encodeURIComponent("https://www.google.com") + "&title=Google", "See reader →");
  entry("ssrf-guard", "🛡️", "Reader SSRF Guard", "Reader fetching is http/https only, blocks private/local addresses on every redirect hop, and is size/time capped.", "/#search", "Search safely →");
  entry("lucky-inside", "🍀", "Feeling Lucky Inside Nexus", "I'm Feeling Lucky opens the first result inside Nexus instead of a new window.", "/#search", "Try Lucky →");
  entry("bangs-inside", "❗", "Bangs Open Inside Nexus", "!yt, !wiki, !gh and custom bangs open in the Nexus viewer, same tab.", "/?q=!wiki+search+engine", "Try a bang →");
})();

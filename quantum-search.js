/* 🔎 Search registry — 18 hand-written entries on top of 24,977 = 25,006.
   Google/Bing-style results (AI Overview, blue links, favicons, tabs) that
   navigate the same tab directly to websites, with optional /view preview
   and a small stored Nexus crawler index merged into ranking. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function entry(id, icon, name, desc, href, label) {
    F.push({
      id: "search-" + id, icon: icon, name: name, desc: desc, cat: "🔎 Search", v3: true,
      mount: function (el) {
        el.innerHTML = '<p style="line-height:1.6">' + esc(desc) + '</p><p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="' + esc(href) + '">' + esc(label) + "</a></p>" +
          '<p style="opacity:.8">Blue links open websites in this same tab, like Google or Bing. Preview in Nexus is optional.</p>';
      }
    });
  }
  entry("ai-overview", "✦", "AI Overview", "Nexus AI® summary at the top of search results, generated from the sources below with source chips.", "/?q=what+is+nexus+search", "Try a search →");
  entry("blue-results", "🔵", "Google-Style Blue Results", "Favicon circle, site name, URL breadcrumb, blue title link, gray snippet and date — dark themed.", "/?q=latest+technology+news", "See results →");
  entry("tabs", "🗂️", "Search Category Tabs", "All, Videos, News, Images, Shopping, Short videos, More (Maps/Books/Flights/Finance) and Tools.", "/?q=nvda+stock", "Open tabs →");
  entry("viewer", "🪟", "Preview in Nexus", "Optional preview button on every result: page inside Nexus with back button and address bar, while blue links go straight to the website.", "/view?url=" + encodeURIComponent("https://en.wikipedia.org/wiki/Search_engine") + "&title=Search%20engine", "Open viewer →");
  entry("reader", "📖", "Nexus Reader Preview", "Preview shows an official embed when available, otherwise clean text, a hero image and useful links — never a blank frame.", "/view?url=" + encodeURIComponent("https://www.google.com") + "&title=Google", "See reader →");
  entry("ssrf-guard", "🛡️", "Reader SSRF Guard", "Reader fetching is http/https only, blocks private/local addresses on every redirect hop, and is size/time capped.", "/#search", "Search safely →");
  entry("lucky-inside", "🍀", "Feeling Lucky Same Tab", "I'm Feeling Lucky opens the first result directly in this same tab, like Google.", "/#search", "Try Lucky →");
  entry("bangs-inside", "❗", "Bangs Same Tab", "!yt, !wiki, !gh and custom bangs navigate this same tab directly to the website.", "/?q=!wiki+search+engine", "Try a bang →");
  entry("youtube-embed", "▶️", "YouTube Plays in Nexus", "Watch, Shorts, Live and youtu.be links play inside Nexus with the official privacy-enhanced player. No autoplay.", "/view?url=" + encodeURIComponent("https://www.youtube.com/watch?v=dQw4w9WgXcQ") + "&title=YouTube", "Play in Nexus →");
  entry("video-embeds", "🎬", "Vimeo + Dailymotion in Nexus", "Vimeo and Dailymotion videos use their official players inside the Nexus viewer.", "/view?url=" + encodeURIComponent("https://vimeo.com/76979871") + "&title=Vimeo", "Play in Nexus →");
  entry("music-embeds", "🎵", "Spotify + SoundCloud in Nexus", "Spotify tracks, albums and playlists plus SoundCloud songs play inside Nexus.", "/#search", "Search music →");
  entry("code-maps-embeds", "🗺️", "CodePen + Google Maps in Nexus", "CodePen pens run live and Google Maps places/directions embed inside Nexus.", "/view?url=" + encodeURIComponent("https://www.google.com/maps/place/Eiffel+Tower") + "&title=Eiffel%20Tower", "Open map →");
  entry("clean-reader", "🧹", "Clean Reader, No Link Spam", "Hero image, clean text and useful links only — Terms, Privacy and footer junk are hidden.", "/view?url=" + encodeURIComponent("https://en.wikipedia.org/wiki/Search_engine") + "&title=Search%20engine", "See reader →");
  entry("same-tab-results", "🔗", "Same-Tab Blue Links", "Click a blue result and the website opens in this tab with no embedding block. Back restores query, tab, results and scroll.", "/?q=search+engine", "Try results →");
  entry("preview-button", "👁️", "Preview in Nexus Button", "Every result also has a small optional Preview in Nexus button; YouTube and other official embeds play there.", "/view?url=" + encodeURIComponent("https://www.youtube.com/watch?v=dQw4w9WgXcQ") + "&title=YouTube", "Preview →");
  entry("nexus-crawler", "🕷️", "Nexus Crawler", "A small robots-aware crawler follows seed and sitemap pages, capped and SSRF-safe, to refresh the Nexus index.", "/#search", "Search the index →");
  entry("nexus-index", "🗂️", "Stored Nexus Index", "Crawled pages are stored and ranked with title, description, text and phrase signals, then merged with multi-source web results. Honest small scale.", "/?q=Nexus+sim+world", "See indexed results →");
  entry("play-in-nexus", "⏯️", "Play in Nexus Button", "Video pages in reader view get a thumbnail with a big Play in Nexus button.", "/view?url=" + encodeURIComponent("https://youtu.be/dQw4w9WgXcQ") + "&title=YouTube", "Try it →");
})();

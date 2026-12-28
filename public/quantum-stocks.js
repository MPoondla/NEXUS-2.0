/* 📈 Stocks + Made by Jeeva registry — 8 hand-written entries on top of
   24,959 = 24,967. TradingView market summary + screener, NVDA/KLAC cards,
   widget fallback, disclaimer, and the Made by Jeeva credit. */
(function () {
  "use strict";
  var F = window.NexusQuantumFeatures = window.NexusQuantumFeatures || [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>\"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;", "'": "&#39;" }[c]; }); }
  function entry(id, icon, name, desc, href, label) {
    F.push({
      id: "stocks-" + id, icon: icon, name: name, desc: desc, cat: "📈 Stocks", v3: true,
      mount: function (el) {
        el.innerHTML = '<p style="line-height:1.6">' + esc(desc) + '</p><p><a class="fs-btn" style="display:inline-block;text-decoration:none" href="' + esc(href) + '">' + esc(label) + '</a></p>' +
          '<p style="opacity:.8">Market data by TradingView widgets. Information only — not financial advice.</p>';
      }
    });
  }
  entry("tab", "📈", "Nexus Stocks Tab", "Dedicated /stocks page with market summary and stock screener, guest-safe and dark.", "/stocks", "Open Stocks →");
  entry("market-summary", "🌐", "TradingView Market Summary", "Horizontal market-summary widget: indexes, currencies, crypto and futures at a glance.", "/stocks", "See market summary →");
  entry("screener", "🔎", "Most-Capitalized Stock Screener", "TradingView stock screener overview sorted by market capitalization.", "/stocks", "Open screener →");
  entry("nvda-card", "🟢", "NVDA Quick Card", "One tap from Stocks into a Nexus search for NVDA price, news and context.", "/?q=NVDA%20stock%20today", "Search NVDA →");
  entry("klac-card", "🔵", "KLAC Quick Card", "One tap from Stocks into a Nexus search for KLAC price, news and context.", "/?q=KLAC%20stock%20today", "Search KLAC →");
  entry("widget-fallback", "🛟", "Stocks Widget Fallback", "If TradingView widgets are blocked or slow, Stocks shows an honest fallback with direct links instead of a blank panel.", "/stocks", "Open Stocks →");
  entry("disclaimer", "⚖️", "Not Financial Advice Disclaimer", "Stocks page clearly states data may be delayed and Nexus Stocks is information only, not financial advice.", "/stocks", "Read disclaimer →");
  entry("made-by-jeeva", "✨", "Made by Jeeva Credit", "Made by Jeeva credit on the homepage footer, About dialog, Why Nexus story, Store, Developers and Stocks.", "/why", "Why Nexus? →");
})();

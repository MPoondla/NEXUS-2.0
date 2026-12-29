/* 📈 Stocks registry — 8 + 8 hand-written entries on top of 24,959 = 24,975.
   TradingView summary/screener/advanced chart/overview/news/technical/
   market-movers/sectors, symbol switcher, promo-reels playable fix.
   Made by Jeeva credit now lives only in the promo video/reels. */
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
  entry("promo-credit", "🎬", "Made by Jeeva Promo Credit", "Made by Jeeva credit inside the Nexus promo video and animated reels on the Why page.", "/why#reels", "Watch promo reels →");
  entry("advanced-chart", "📊", "TradingView Advanced Chart", "Full advanced chart on Stocks with symbol change enabled.", "/stocks#advancedChartTitle", "Open advanced chart →");
  entry("symbol-overview", "🔭", "Symbol Overview Chart", "Header, chart and performance overview for AAPL, switchable to NVDA, KLAC and TSLA.", "/stocks#overviewTitle", "Open symbol overview →");
  entry("news-feed", "📰", "TradingView News Feed", "Live market news feed inside Nexus Stocks.", "/stocks#newsTitle", "Read market news →");
  entry("technical-analysis", "🧭", "Technical Analysis Gauge", "TradingView technical-analysis widget, switchable by symbol.", "/stocks#technicalTitle", "See technicals →");
  entry("market-movers", "🚀", "Market Movers Overview", "Market-overview widget in market-movers mode.", "/stocks#moversTitle", "See movers →");
  entry("sectors-overview", "🌍", "Indices Stocks Crypto Overview", "Market overview grouped into Indices, Stocks (AAPL ADBE NVDA TSLA) and Crypto (BTC ETH XRP).", "/stocks#sectorsTitle", "Open overview →");
  entry("symbol-switcher", "🔀", "Stocks Symbol Switcher", "Switch NVDA, KLAC, AAPL or TSLA and the overview plus technical widgets update together.", "/stocks", "Switch symbol →");
  entry("promo-playable", "▶️", "Promo Reels Playable", "Why Nexus promo reels play and pause reliably by button, canvas click or keyboard, with a composed first frame and no blank player.", "/why#reels", "Play reels →");
})();

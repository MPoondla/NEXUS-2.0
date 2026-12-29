# Stocks widgets + promo playable — 24,975 total (+8 hand-written)

- /stocks adds TradingView widgets (garbled paste cleaned to valid HTML,
  each module script loaded once): advanced chart (allow-symbol-change),
  symbol overview (NASDAQ:AAPL, header/chart/performance, hide titles),
  news feed, technical analysis (NASDAQ:AAPL), market overview
  market-movers, and market overview Indices/Stocks/Crypto sectors.
  Existing market summary + most-capitalized screener kept. Dark responsive
  grid, per-widget loading fallback, NVDA/KLAC/AAPL/TSLA switcher updates
  overview + technical widgets together (hash #symbol= supported).
- "Made by Jeeva" removed from homepage footer/bottom, Quantum blurb,
  About dialog, Why story + footer + og description, Store, Developers,
  Stocks, and homepage launch strip. It remains only in the promo:
  badge on the promo video frame and watermark drawn into every animated
  promo reel, plus its Quantum registry entry pointing at /why#reels.
- Promo playable: reels draw a composed first frame immediately (never
  blank), roundRect fallback for older browsers, draw errors caught with
  a labelled frame, play/pause via button, canvas click, Enter/Space,
  aria-pressed/labels, null-safe controls. Video slot only swaps in when
  /promo.mp4 HEAD returns a video content type; playback errors restore
  the animated fallback — no broken player.
- Registry +8 hand-written entries (public/quantum-stocks.js), credit entry
  repurposed to promo-only: 24,967 -> 24,975 everywhere counts display.
  Live was verified at 24,959 before the Stocks/Jeeva zip; this zip is
  cumulative, so uploading it brings live to 24,975 in one go.
- Google verification file, favicons, robots.txt, sitemap.xml kept.

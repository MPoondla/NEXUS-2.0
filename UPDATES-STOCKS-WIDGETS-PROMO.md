# Stocks widgets + promo playable — 24,975 total (+8 hand-written)

- /stocks adds TradingView widgets (garbled paste cleaned to valid HTML,
  each module script loaded once): advanced chart (allow-symbol-change),
  symbol overview (NASDAQ:AAPL, header/chart/performance, hide titles),
  news feed, technical analysis (NASDAQ:AAPL), market overview
  market-movers, and market overview Indices/Stocks/Crypto sectors.
  Existing market summary + most-capitalized screener kept. Dark responsive
  grid, per-widget loading fallback, NVDA/KLAC/AAPL/TSLA switcher updates
  overview + technical widgets together (hash #symbol= supported).
- Promo credit removed from homepage, About, Why, Store, Developers,
  Stocks, launch strip, promo badge, animated reels and promo movie.
- Promo playable: reels draw a composed first frame immediately (never
  blank), roundRect fallback for older browsers, draw errors caught with
  a labelled frame, play/pause via button, canvas click, Enter/Space,
  aria-pressed/labels, null-safe controls. Video slot only swaps in when
  /promo.mp4 HEAD returns a video content type; playback errors restore
  the animated fallback — no broken player.
- Registry +8 hand-written entries (public/quantum-stocks.js), promo entry
  repurposed to the promo movie: 24,967 -> 24,975 everywhere counts display.
  Live was verified at 24,959 before the Stocks zip; this zip is
  cumulative, so uploading it brings live to 24,975 in one go.
- Google verification file, favicons, robots.txt, sitemap.xml kept.

# Nexus 2.0 — no-glitch pass (2026-12-30)

Stocks: launch.css restored (styled banner/FAB, hidden honeypot), all 18
TradingView widgets lazy-loaded with per-widget loading/fallback (noscript too),
symbol switcher updates 7 widgets, sizing/overflow fixes, CSP allows
TradingView websockets/blob workers.

Facility/Sim World/Galaxy: track keys J/Space/C fixed, ground pads/house
visible in first-person, computer terminal inside stage, HUD throttled,
persisted timers fixed, world reset on respawn/fast-travel, lap counting,
turn-button steering, mobile HUD/fullscreen, loading placeholder, deep links
?facility=car|rocket|house|track, Galaxy/City button fixes.

Core: guest flagship resonance no longer leaks owner memory, SSRF DNS-cache
fix, sign-in returnTo same-site only, service worker never caches
private/query pages (version bumped), sw/manifest no-cache, trailing-slash
redirects, deep-subpath 404s, duplicate /api/status merged, double-search and
search-race fixes, Fox stale-model retry, viewer bad-URL controls, games
mobile overflow/input fixes, developers guest state.

Preserved: fun layer, favicon, Gemini/OpenAI/Muse models, robots/sitemaps,
25,006 catalogue (first 1,031 hand-written; rest distinct searchable tools
from shared engines), 15 games, guest mode, no Stripe.

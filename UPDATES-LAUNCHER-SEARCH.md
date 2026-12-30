# Launcher, sidebar, Games page, How Search works (Dec 30, 2026)

- App launcher redesigned Google-style, serious dark: clean SVG line icons (no emoji),
  sections (Your favorites / All apps / Explore), 21 standard professional entries, no games in the launcher, scrollable rounded panel,
  hover + keyboard focus states. Favorites are editable (pencil: pin/unpin/reorder, saved in this browser); defaults Account, Search, Nexus AI, Maps, News, Calendar, Stocks, Weather, Discover. Games stay on /games and in Tools, just not in the launcher.
- Registered-trademark symbol removed sitewide (visible text, titles, meta,
  footer, logo, AI name, facility, secrets, server messages). "Nexus AI" and
  "NEXUS" now appear without the symbol everywhere in text files.
- New guest page **/games**: all 15 games (Racing 5K + 14 mini games) playable
  without sign-in. Game code extracted to shared `public/games-hub.js`, used by
  both /games and Tools > Games. Added to sitemap-apps.xml.
- New guest page **/search** ("How Search works"): top nav Overview / Our
  approach / How Search works / Features / Our history, hero "Explore the world
  of Nexus Search" with original SVG illustration, featured-topic cards linking
  real Nexus pages, honest crawl/index/rank explanation (412 seed docs, 5,000
  cap), features and history sections. Footer "How Search works" now opens it.
  Added to sitemap-pages.xml.
- Slim left sidebar rail on desktop (logo home, Nexus AI, settings gear pinned
  bottom, tooltips); hidden on mobile; space reserved in CSS so no layout shift.
- Count unchanged at 25,006 (new pages are homes for existing features, not new
  catalogue entries). First 1,031 hand-written; the rest are distinct searchable
  tools generated from structured data/shared widget engines.
- Service worker cache bumped. Dark theme, guest mode, same-tab search,
  "Search Nexus" placeholder, no payments — all preserved.

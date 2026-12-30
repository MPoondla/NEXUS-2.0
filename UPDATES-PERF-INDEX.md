# PageSpeed 100s + 0 errors + bigger index (Dec 29, 2026)

Count unchanged: 24,995 (these are upgrades, not new counted tools).
Hand-written vs generated split for the existing count is unchanged:
first 1,031 hand-written, the rest distinct searchable tools generated
from structured data on shared widget engines.

## Scores / errors
- CLS root causes fixed: server-rendered guest banner, static crumbs bar,
  reserved heights (greeting/doodle/quote/system/ticker/flagship/facility/
  quantum/discover/status), static Roulette + Chameleon buttons, theme
  classes pre-paint, guest owner-link CSS pre-paint, pet moves by transform.
- Accessibility: ARIA roles/labels fixed, select labels, active-chip
  contrast, 28px dismiss targets, logo heading role fixed.
- Console 0 errors: removed CSP-blocked Google Fonts @import (it never
  loaded), guests no longer fetch owner /api/memory (401), removed
  allowfullscreen warning.
- Performance: all homepage scripts defer; heavy packs (mega-ai/apps/fun,
  ultra, galaxy, city, facility, chameleon, secrets, flagship-mind/life)
  lazy-load on idle/intersection/first interaction in order; non-critical
  CSS async; brotli+gzip with compressed cache; CDN cache headers.

## Bigger index / ranking / spam
- Bundled seed: 412 docs (14 Nexus pages + 363 Wikipedia API extracts +
  40 curated official sites, deduped; title/url/snippet only).
- Stored index cap: 500 -> 5,000 docs, in-memory cached, canonical dedupe.
- Crawler: sitemap + sitemap-index recursion, internal links, robots-aware,
  SSRF-safe fetch, 250ms per-host politeness, up to 120 pages/run,
  lastmod freshness. Honest limit: thousands of docs, not Google trillions.
- Ranking: TF-IDF-style term weighting, title/domain/url boosts, trusted
  domain + freshness boosts, spam demotion (keyword stuffing, parked/thin,
  suspicious TLD/host, shouty titles) — demotes, never hides.

## Google/Bing-style search (Nexus identity kept)
- Favicon + site name + breadcrumb, blue same-tab titles, snippet/date,
  sitelinks (same-domain grouping + known sitelinks), AI Overview with
  sources, People also ask, Related searches (real suggestions).
- Tabs: All/Images/Videos/News/Shopping/Maps/Short videos/More/Tools.
  News = Google News RSS headlines; Images = Bing images with Openverse
  fallback; Maps = OpenStreetMap embed + Nominatim geocode + links.
- Instant cards: calculator, converter/currency, dictionary, translate,
  timer/stopwatch, color, weather, time-in-city, visual search by image
  URL (opens Bing Visual Search / Google Lens — no fake matches).

## Worldwide speed / optional CDN
- HTML: no-cache + ETag. Assets: public, max-age=300, s-maxage=3600,
  stale-while-revalidate=86400, CDN-Cache-Control + Surrogate-Control,
  brotli/gzip, Vary: Accept-Encoding.
- Optional free Cloudflare in front (no signup forced): add the domain to
  Cloudflare, point DNS at Render, enable "Cache Everything" page rule for
  / *.js / *.css / images only (never HTML/API), Brotli on, HTTP/3 on.
  Nexus itself stays on Render Free; no card needed for Nexus.

## Placeholder + per-account logo
- Search box placeholder is exactly "Search Nexus" (no rotating prompts).
- Logo changer in dashboard next to API/status cards: custom text, emoji,
  color, image URL or upload (200 KB max), preview, reset to NEXUS®.
  Per-account only: stored in localStorage keyed to the signed-in account,
  applied pre-paint within that session, reserved logo box (no CLS).
  Guests and everyone else always see default Nexus branding.

## Sitemaps (submit these in Search Console)
- https://nexus-2-0-xwhb.onrender.com/sitemap.xml (index)
- https://nexus-2-0-xwhb.onrender.com/sitemap-index.xml (same index)
- https://nexus-2-0-xwhb.onrender.com/sitemap-pages.xml (11 pages)
- https://nexus-2-0-xwhb.onrender.com/sitemap-images.xml (logo/icon/poster)
- https://nexus-2-0-xwhb.onrender.com/sitemap-videos.xml (promo.mp4, 40s)
- No news sitemap: Nexus has no dated news-article pages that qualify
  for Google News sitemap rules; a fake one would be rejected.
- robots.txt references the sitemap index.
- Added sitemap-tools.xml (7 tool/app pages), sitemap-stocks.xml (/stocks),
  feed.xml RSS (5 dated update entries, Dec 27-29 2026). Pages sitemap
  trimmed to /, /why, /story so no URL duplicates across sitemaps.
  Submit: sitemap.xml (index covers all) + optionally feed.xml.

## Main pages + mobile pass
- Landmarks (role=main) on /why /story /flagship /playground /reality.
- Reserved mount heights on Flagship/Playground/Reality/Store grids and
  promo video frame (CLS), content-visibility on homepage below-fold.
- Contrast fixes (Why footer, Reality muted/bad, Store chip counts),
  table header scopes on /why, heading order + label mismatches on
  /store and /stocks.
- Camera search: Lens button now opens real camera (getUserMedia,
  environment facing), Capture & search, Upload-instead fallback,
  permission-denied message, stream stopped on close. No console errors.
- Tools: guest gets clean sign-in redirect; admin unlock verified;
  pre-unlock companion-status 403 console error removed.
- Games hub: exactly 15 real playable games — Racing (5K), Snake,
  Memory match, Reaction test + 11 new hand-written mini-games
  (Breakout, Pong vs AI, Tic-Tac-Toe vs AI, Minesweeper, Whack-a-Mole,
  Simon Says, Typing Sprint, Number Guess, Rock Paper Scissors,
  Dice Duel, Color Match). Count 24,995 -> 25,006 (+11 hand-written;
  first 1,031 hand-written, rest distinct searchable tools generated
  from structured data/shared engines, not separately hand-built).
- Exact Search Console filenames guaranteed: sitemap.xml, sitemap-index.xml,
  sitemap-pages.xml, sitemap-tools.xml, sitemap-apps.xml, sitemap-stocks.xml,
  sitemap-images.xml, sitemap-videos.xml, sitemap-video.xml (singular alias
  copy, same content), feed.xml. No 404s.

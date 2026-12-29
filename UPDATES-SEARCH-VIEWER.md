# Search redesign + in-Nexus opening — 24,983 total (+8 hand-written)

Preference reversal (Dec 29, latest wins): search results NO longer open in a
new window. Clicking a link only opens inside Nexus itself, same tab.
This replaces the earlier "results open in a new window" preference
everywhere: homepage search, Wikipedia Read more, facility computer search,
bangs, Feeling Lucky, Discover, shortcuts, reading list, vault, speed dial,
routines, flagship wiki/results, Reality world links. Stocks cards were
already internal.

## Results UI (Google-style, dark)
- ✦ AI Overview card on top: Nexus AI® summary generated from the top
  sources (extractive instantly, AI-enhanced async), source chips, honest
  "generated from the sources below" label.
- Each result: favicon circle, site name, URL breadcrumb, BLUE title link
  (#8ab4f8 dark / #1a0dab light), gray snippet, date when available.
- Tabs: All / Videos / News / Images / Shopping / Short videos / More
  (Maps, Books, Flights, Finance→Stocks) / Tools. Category searches are
  query-augmented + preference-sorted on the server (honest: no separate
  video/news/shopping index).

## In-Nexus viewer (/view, guest-safe)
- Back button, Nexus logo, address bar (URL or search), page title,
  Live/Reader toggle, ↗ open-external as secondary only.
- Live mode iframes the real site (sandboxed: no top-navigation/popups, so
  links stay inside Nexus).
- Honest limit: many sites block framing (X-Frame-Options / CSP
  frame-ancestors). The server checks framing headers and, when blocked,
  shows the Nexus Reader view instead: sanitized extracted text, headings,
  images and in-Nexus links, clearly labeled. Logins/interactive parts
  need the live page or ↗.
- Reader endpoint /api/reader is SSRF-safe: http/https only, private/local
  addresses blocked on every redirect hop, 10s timeout, 1.5MB cap,
  rate-limited, guest-allowed.

## Count
24,975 -> 24,983 (+8 hand-written registry entries in
public/quantum-search.js). Service worker bumped to
nexus-v24983-searchviewer-1. Google verification file
(google76e884337cf53be9.html), favicons, sitemap kept; robots now also
disallows /view. No weather-fix folder.

## Also in this package
- 🎬 "Nexus, the movie" is a REAL public/promo.mp4: 40s, 1280x720 H.264 +
  AAC, faststart, 2.2MB, poster public/promo-poster.jpg. Animated scenes:
  logo, search/blue results, AI Overview, sim world (car/drone/rocket),
  stocks, 132 secrets, 24,983 counter, end card. Captions + generated
  music bed (no TTS voice available in build env; Made by Jeeva watermark
  + end credit). Autoplays muted with controls; placeholder text removed.
- 🎞️ All 8 Why reels: autoplay (muted canvas) when in view, Pause/Play +
  canvas click + keyboard toggle; "Made by Jeeva" watermark REMOVED from
  every reel (credit only on the main movie).
- ⚖️ Why heading renamed "Honest comparison" -> "Comparison".

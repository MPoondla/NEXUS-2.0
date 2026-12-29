# QA audit fixes (Dec 29, 2026)

Count unchanged: 24,985 (QA fixes only, no new registry entries).

Fixed:
- Weather: city search (`?q=Tokyo`) was ignored because missing lat/lon became 0,0 — now geocodes the city; lat/lon range-validated.
- In-Nexus links everywhere: a link guard injected into every HTML page routes external links and `window.open` into the Nexus viewer (`/view`), same tab, never a new window. Exceptions: share intents (X/WhatsApp), the viewer's explicit ↗ external button, blob/data app-builder previews.
- Reader/proxy SSRF hardening: private-address checks now catch IPv4-mapped IPv6 (incl. URL-normalized hex form), CGNAT and link-local ranges; proxy re-validates every redirect hop; reader + proxy bodies are stream-capped while downloading (no unbounded memory).
- Unknown URLs return a real dark HTML 404 page (was: sign-in redirect for guests, JSON for members).
- Performance: gzip for text assets (app.js 234KB → 66KB), ETag + 304 revalidation, Content-Length, HEAD support on static files.
- Clickjacking: `frame-ancestors 'self'` everywhere except the homepage (embeddable); sign-in/tools/admin pages can no longer be framed by other sites.
- Service worker: no longer caches promo.mp4/range requests or locked pages (tools/agent/memory/signin); cache version bumped.
- Accessibility: aria-labels on today/holiday/market pills.

Verified (local, guest + member + admin, mock AI, test passwords):
- All guest pages 200; tools/agent/memory/vaults 302 to sign-in for guests; /api/keys + /api/memory 401 for guests; login/admin unlock/CSRF origin block work.
- Search, AI mock streaming, reader (example.com framable; localhost + mapped-IPv6 blocked), weather Tokyo, stocks API, promo.mp4 range 206.
- node --check: server, companion, all public JS, all inline HTML scripts; JSON-LD parses; SEO meta consistent (Nexus), favicons, robots, sitemap, google76e884337cf53be9.html; no promo credit anywhere; "Comparison" heading; stocks widget heights 700/620/520/480.

Known limits (not bugs):
- Sites that block embedding (X-Frame-Options/frame-ancestors) show the Nexus Reader instead of the live page.
- Free Render host sleeps/wakes (~30s) and storage is ephemeral (server memory/keys can reset on restart).
- No headless browser in the build environment: visual/mobile check still worth an eyeball after upload.
- Live site lags this zip until uploaded (story/viewer/movie not live yet at audit time).

# Nexus — Google result fix (2026-12-31)

Google was showing "Sign in — Nexus 2.0" under the site name "Render".
Root cause: robots.txt had `Disallow: /signin`, so Google could keep the
/signin URL indexed from links but could never crawl it to see any noindex.

Fixes:
- Homepage: `<title>Nexus</title>` first in head, application-name Nexus,
  canonical https://nexus-2-0-xwhb.onrender.com/ (single), og:site_name /
  og:title Nexus, OG/Twitter image with size+alt, cache-busted favicon/logo.
- JSON-LD @graph: Organization (name Nexus, logo favicon-512 512x512),
  WebSite (name Nexus, alternateName Nexus Search / Nexus 2.0, SearchAction),
  WebPage (name Nexus, primaryImageOfPage logo).
- /signin: meta robots + googlebot `noindex, nofollow, noarchive`,
  server sends `X-Robots-Tag: noindex, nofollow, noarchive`,
  canonical points to homepage, title "Sign in — Nexus".
- robots.txt: `Allow: /signin` in every group (crawlable only so Google can
  read the noindex and drop it); homepage Allow: / unchanged; all 10
  sitemap/feed URLs still listed.
- Sitemaps: homepage priority 1.0 + lastmod 2026-12-31 in sitemap-pages,
  lastmod on sitemap-index/sitemap.xml entries, no /signin in any sitemap,
  image sitemap logo cache-busted. Feed gets a fresh Nexus homepage item.
- Service worker version bumped so the installed app updates.

After deploy: Search Console > URL Inspection > homepage > Test Live URL
(should stay "URL is available to Google"), then inspect /signin once so
Google recrawls it and sees noindex. Site name/logo in results update on
Google's schedule, not instantly — no ranking promise.

## No site password (same patch)
- Guests enter Nexus directly, always (guest/open entry cannot be turned off).
- /signin is optional, display name only — no site-password field or gate.
  It adds your name and unlocks the Nexus AI model picker (canSelect).
- Admin + companion keep their own passwords/tokens. Owner memory and
  API-key list/restock/revoke are admin-only, so an optional account
  cannot read owner data. Nexus Messages keeps its own username+password.
- Sign out returns to the homepage, not a password gate.

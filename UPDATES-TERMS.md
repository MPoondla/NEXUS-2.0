# Nexus Terms and Conditions + audit fixes

## Terms
- New public page **`/terms`** (`public/terms.html`) with Murali's exact
  text under the heading "Terms", in the distinct Nexus identity
  (navy/violet/teal/gold orbit, N-with-orbit-rings mark, capitalized
  Nexus), phone-safe (safe areas, 44px links, no overflow).
- Server: `/terms` is a guest page (no sign-in), canonical
  `/terms/` → `/terms` redirect, real 404 handling unchanged.
- Links added: homepage footer (was a popup button — now a real link;
  the popup text was also replaced with the exact text + link to the
  page), Why Nexus (top + footer), How Search works (nav + footer),
  Download, Sign in, and Nexus Messages sign-in.
- SEO: `/terms` added to `sitemap-pages.xml` (lastmod 2027-01-02),
  sitemap index lastmod bumped; robots already allows `/` so no
  robots change needed. Service worker shell includes `/terms`,
  version bumped to `nexus-20270102-terms`.

## Audit fixes ("fix anything bad")
- Stale widget count 53 → **55** on Why Nexus and How Search works
  (registry is 55 since Nexus Agent + Nexus Throttle).
- Why Nexus promo comment 40s → 36s (actual promo.mp4 length).
- Privacy popup said "Sign-in protects this site" — wrong since open
  entry; now says guests enter directly, optional sign-in only adds
  name + AI model picker, admin tools stay separately locked.
- Link audit: every local href/src in all HTML pages resolves
  (114 refs; only `/api/companion-download` returns 401, which is
  intended — it is admin-gated inside Tools). All JS syntax clean.

## Tests
Local boot: `/terms`, `/terms/` (301), `/`, `/ai`, `/messages`,
`/download`, `/why`, `/search`, `/signin`, `/stocks`, robots,
sitemaps, `/health`, `/sw.js` all 200; exact Terms text present on
`/terms` and homepage; sitemap XML parses. No real browser/iPhone
in the VM — after deploy, check `/terms` on the phone.

## Upload
Extract the patch: root files (`server.js`, `UPDATES-TERMS.md`) →
https://github.com/MPoondla/NEXUS-2.0/upload/main — commit.
Open extracted `public`, select its **contents (not the folder)** →
https://github.com/MPoondla/NEXUS-2.0/upload/main/public — commit.
Wait for Render, Ctrl+Shift+R / reopen installed app.
No older patch/`server.js` after this.

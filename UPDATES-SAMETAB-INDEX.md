# Google/Bing-style same-tab navigation + Nexus index — 24,995 total (+4 hand-written)

- Blue search-result links and external links navigate the **same tab directly**
  to the website, like Google/Bing. No iframe embedding block; Back returns to
  Nexus with query, tab, results and scroll restored.
- Every result keeps a small optional **Preview in Nexus** button (`/view`);
  YouTube/Vimeo/etc official embeds still play in that preview.
- Link guard: `target=_blank` is stripped and `window.open` navigates same-tab.
  Facility, wiki, flagship, reality, shortcuts, Discover, bangs and Lucky all
  use same-tab direct navigation.
- Small Nexus crawler/index: robots-aware seed + sitemap crawling, SSRF-safe,
  capped, stored in `data/search-index.json`, bundled `search-index-seed.json`,
  ranked (title/description/text/phrase) and merged with multi-source results.
  Honest small scale — not a Google-scale index. Admin refresh:
  `POST /api/search-index/crawl`; status: `GET /api/search-index/status`.
  Optional seeds via `NEXUS_INDEX_SEEDS`; disable background crawl with
  `NEXUS_INDEX_CRAWL=off`.
- URL cleanup: `www.youtube.`, `www.youtube` and `youtube` become
  `https://www.youtube.com/`; common domains and missing TLDs are fixed,
  domains are validated before fetch, and errors are plain language
  (no ENOTFOUND/getaddrinfo jargon).
- Count: 24,991 → **24,995** (+4 hand-written registry entries:
  same-tab blue links, preview button, Nexus crawler, stored Nexus index).

# Domain migration — count unchanged 24,995

- Current live Nexus URL: https://nexus-2-0-xwhb.onrender.com
- Replaced the dead previous Render domain everywhere shipped: canonical,
  Open Graph, Twitter cards, WebSite JSON-LD/SearchAction, sitemap, robots,
  server search User-Agent, status-pinger default, companion default, and docs.
- Share links already use the current page origin, so they now share the new
  domain automatically. Manifest start URL/scope remain relative.
- Existing saved status-pinger entries and companion config pointing at the
  previous service suffix are migrated to the new suffix when loaded.
- Service worker cache bumped: nexus-v24995-domain-xwhb-1.
- Count unchanged: 24,995. No new registry entries.

## After upload

1. Update UptimeRobot to https://nexus-2-0-xwhb.onrender.com/health.
2. Google Search Console: add a new URL-prefix property for
   https://nexus-2-0-xwhb.onrender.com/.
3. Verify with the existing google76e884337cf53be9.html file in public/.
4. Submit https://nexus-2-0-xwhb.onrender.com/sitemap.xml.
5. URL Inspection -> homepage -> Request Indexing.

The previous indexed URL is dead and cannot redirect, so Google has to index
the new property from scratch. Name/favicon/blue-link timing is Google's call.

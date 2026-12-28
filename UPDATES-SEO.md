# Nexus — Google Search site name + favicon (official setup)

- Homepage title, og:site_name and WebSite JSON-LD name are all exactly "Nexus".
- JSON-LD: WebSite, alternateName "Nexus Search", url https://nexus-2-0-0xe6.onrender.com/, SearchAction ?q={search_term_string}.
- Favicon: /favicon.png 96x96 PNG (multicolor N on dark rounded square), plus 144/192/512 PNG, apple-touch 180, favicon.ico.
- /robots.txt allows /, disallows /api/, /tools, /agent, /memory, /signin and secret pages; points to sitemap.
- /sitemap.xml lists /, /why, /flagship, /playground, /reality, /store, /developers, /game, /thoughtmap.
- All SEO files + homepage (guest mode ON) are crawlable without login.
- Keep guest mode ON or Googlebot hits the sign-in wall and cannot read the site name/favicon markup.
- After upload: Google Search Console -> add property https://nexus-2-0-0xe6.onrender.com -> verify (HTML tag/file method needs a code from Google) -> URL Inspection -> paste homepage -> Request Indexing. Name/icon usually appear after days to a couple of weeks; Google decides, not guaranteed.

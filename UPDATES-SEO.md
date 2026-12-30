# Nexus — Google Search site name + favicon (official setup)

- Homepage title, og:site_name and WebSite JSON-LD name are all exactly "Nexus".
- JSON-LD: WebSite, alternateName "Nexus Search", url https://nexus-2-0-xwhb.onrender.com/, SearchAction ?q={search_term_string}.
- Favicon: /favicon.png?v=20261230-favicon1 96x96 PNG (multicolor N on dark rounded square), plus 144/192/512 PNG, apple-touch 180, favicon.ico.
- /robots.txt allows /, disallows /api/, /tools, /agent, /memory, /signin and secret pages; points to sitemap.
- /sitemap.xml lists /, /why, /story, /flagship, /playground, /reality, /store, /developers, /stocks, /game, /thoughtmap on https://nexus-2-0-xwhb.onrender.com.
- All SEO files + homepage (guest mode ON) are crawlable without login.
- Keep guest mode ON or Googlebot hits the sign-in wall and cannot read the site name/favicon markup.
- After upload: Google Search Console -> add a new URL-prefix property for https://nexus-2-0-xwhb.onrender.com/ -> verify with the existing google76e884337cf53be9.html file -> submit https://nexus-2-0-xwhb.onrender.com/sitemap.xml -> URL Inspection -> paste homepage -> Request Indexing. The previous indexed Render URL is dead and cannot redirect. Name/icon usually appear after days to a couple of weeks; Google decides, not guaranteed.

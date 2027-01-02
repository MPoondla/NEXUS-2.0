# Nexus 2.0 — every widget works + Nexus Agent + Nexus Throttle (Jan 2, 2027)

Registry is now 55 deduplicated widget apps (was 53): added **Nexus Agent** and **Nexus Throttle**. Code/App Builder kept (not duplicates). Homepage stays clean; Throttle tile lives in the launcher / Play Store area only.

## What changed
- **Productivity apps rebuilt** (`public/nexus-pro-productivity.js`): Mail, Contacts, Docs, Sheets (real formulas), Slides, Vids, Forms, Keep, Sites, Tasks, Notebook, Storage, Code, App Builder, Photos, Passwords (same encrypted vault format), Blogger — search/sort/create/edit/delete/duplicate, persistence, export/import/download, honest empty/error states.
- **Media apps rebuilt** (`public/nexus-pro-media.js`): Translate, Browser, Play Store, Music (Audius full songs + labelled 30s Apple previews), TV, Shopping, Books (Open Library), Arts & Culture, Podcasts, Travel, Ad Center, Extensions/Themes (settings actually apply).
- **Business apps rebuilt** (`public/nexus-pro-business.js`): Account (real /api/me), Meet, Wallet (last-4 only), Classroom, Business Profile, Ads (preview only), Analytics (local-only, labelled), Merchant, Search Console (live robots/sitemap checks), Cloud Search.
- **Nexus Agent widget** (`public/nexus-agent-app.js`): projects, parallel agent tasks with plan/steps, @ connectors/skills composer, model picker, browser-local file/code workspace with editor/diff/preview/run, approvals before destructive actions, history/settings/persistence. No Antigravity link or branding.
- **Nexus Agent in the AI model picker** (`public/ai-app.js`, `ai.html`, `ai-app.css`): added as an extra option — Default, **Nexus Agent**, then Gemini/OpenAI/Muse/Groq exactly as before (counts unchanged). Selecting it turns on agent mode (plan/steps/tools/files) on your configured models; guests get a guest-limited version. No fake model count.
- **Nexus Throttle game** (`public/nexus-throttle.js`): original 3D-style highway/city traffic weaving, bike/car, WASD/arrows + touch, near-miss combo/cash, wheelie (Ctrl+W/F/touch), tuck Shift, camera V incl. first-person, look back C, police chase O with wanted stars, garage H/shop/upgrades/customization saved, phone E quests/GPS, crash/recovery, optional engine sound, pause/restart. No Roblox copy, no multiplayer, no Robux — cash is in-game only.
- **News/Weather/Calendar/Search widgets upgraded** (`public/app-windows.js` + server weather normalization): news categories + saved stories; weather °F/°C, saved cities, hourly + 7-day (root-cause fix: server now sends normalized fields); calendar clickable days/events; search recents + live suggestions.
- `public/index.html` loads the five new layers; `server.js` allowlists them; `public/sw.js` cache bumped and precaches widget files.

## Honest limits
- Productivity/business data is browser-local (~5MB), no cloud sync, no hosted email sending/publishing/ad buying/checkout — exports and handoffs instead, labelled in-app.
- Music full songs are Audius; label tracks are 30-second previews, labelled. Podcast episodes depend on publisher CORS. Browser framing can be blocked by some sites (direct-open button provided).
- Nexus Agent cannot control your PC or Google account without the companion/sign-in; files/projects live in this browser.
- Throttle is stylized pseudo-3D canvas (offline-friendly), not true 3D geometry; Ctrl+W may be reserved by the browser (F/touch always work).
- Not live until you upload and Render redeploys. Check on your PC + iPhone: 9-dot launcher, a few widgets, Agent task, AI picker Nexus Agent option, Throttle drive + touch buttons.

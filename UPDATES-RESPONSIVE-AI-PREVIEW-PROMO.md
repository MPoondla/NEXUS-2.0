# Nexus 2.0 — Responsive, AI buttons, Preview, story, promo (Jan 2, 2027)

- **All devices:** new `responsive.css` on homepage, Why, AI, Messages,
  sign-in, download, search, stocks, viewer, flagship/playground/reality.
  iPhone safe areas, no horizontal overflow, 44px touch targets, 16px
  inputs (no iOS zoom), AI/Messages composers ride the visual viewport.
- **Nexus AI buttons:** every visible button wired (18/18 enumerated):
  + attach menu, new explicit **@** connectors/skills button, model picker
  (guests Default-only with reason, signed-in full picker), mic/voice,
  Chat/Task, send/stop, New chat, Library, Images, Scheduled, Notebooks,
  All chats, install, settings, suggestions, export, image generation.
- **Preview in Nexus:** pill is now a visible 44px tappable button on
  results. Preview depicts the site: favicon + site name + host identity,
  accurate title/description/byline, hero thumbnail, official embed when
  allowed (YouTube etc.), live site frame when framing is allowed,
  otherwise clean Reader preserving headings, inline links, images in
  document order with captions, code blocks — otherwise an identity card
  with **Open same tab**. Never blank, no blocked banner. Loading progress,
  Back/Preview/Reader/Open controls, phone-safe header. Blue results still
  open same tab; Back restores results.
- **Features Try it:** Result map, 3D search view, App Builder, Two-sided
  analysis and Scenario analysis deep-link with a prefilled sample
  (`?demo=…` + `tryit.js` scroll/focus/highlight). Facility card replaced
  with **Nexus Earth & Maps** → `/#earth`. Pause buttons pause each reel.
- **Story/copy/stats:** fresh Nexus magic story; honest catalogue split
  (25,006 total, first 1,031 hand-written, rest distinct searchable tools
  generated from structured data/shared engines); 53 widget apps stat
  replaces stale games stat; free API keys with generous anti-abuse limits;
  Quantum/Facility wording removed from Why/search copy. No fake reviews,
  no Made by Jeeva, no ®. Story page remains removed.
- **Promo:** new `public/promo.mp4` — 36s, 1280×720 H.264 + AAC, faststart,
  captions + music, no voiceover/watermark: clean search, Nexus AI,
  Messages camera-on calls, Earth/Maps, 53 widgets/9 dots, Try Nexus free.
  New poster. Why-page video controls work.
- **Identity:** distinct Nexus (colorful N orbit logo, holiday doodle/theme/
  cursor, "Search the web" pill), familiar search-engine behavior without
  copying Google.
- Service worker bumped; responsive/tryit/Why precached.

Upload: root files (`server.js`, this file) to
https://github.com/MPoondla/NEXUS-2.0/upload/main ; contents of `public/`
(not the folder) to https://github.com/MPoondla/NEXUS-2.0/upload/main/public .
Commit each, wait for Render, Ctrl+Shift+R / reopen installed app.
Do not upload older patches or an older `server.js` after this one.

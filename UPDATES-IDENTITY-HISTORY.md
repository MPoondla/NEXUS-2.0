# Nexus identity + history update (Jan 2, 2027)

Whole-website design identity pass: Nexus looks familiar like a search engine,
but copied from none of them — especially not Google.

## Identity
- New `public/nexus-identity.css`, loaded last on every page (23 HTML pages;
  Google verification files untouched): navy / violet / teal / gold orbit
  identity, asymmetric card/button corners, orbit-accent search pill, gradient
  tab underline with gold satellite dot, navy-gradient footer.
- Multicolor per-letter NEXUS wordmark removed everywhere (search, games,
  stocks, store, flagship, playground, reality, agent, api, memory, tools,
  sign-in). Everywhere now: capitalized **Nexus** beside the colorful
  N-with-orbit-rings mark, word in a single navy→violet→teal gradient.
- Google palette and "Google Sans"/"Product Sans" removed from all CSS/HTML;
  replaced with the Nexus palette and an original system font stack.
- "AI Mode" copy renamed to Ask Nexus AI. AI Overview with sources, blue/violet
  same-tab results, Preview in Nexus, tabs, suggestions, 9-dot widgets kept.
- Pages covered: homepage, search results, /search, Why/Comparison/Features/
  story, AI, Messages, Watch, Maps/Earth windows, Stocks, launcher/widgets,
  app windows, sign-in, download, viewer, offline, store, flagship,
  playground, reality, thoughtmap, tools, vault, games.
- Holiday doodle/theme/cursor, responsive/phone layout, AI buttons, Try it,
  Pause and Preview behavior preserved. Promo poster already shows the orbit
  identity, so promo video/poster unchanged.
- Service worker cache bumped; identity CSS added to the offline shell.

## History
- `/search#history` rewritten fresh: one person's search project → Nexus 1
  Public Archive → Nexus 2.0 launch/guest mode → honest catalogue split
  (25,006; first 1,031 hand-written, rest generated from structured data on
  shared engines) → AI/models → Messages/calls → Earth/Maps/Watch/widgets →
  Google indexing work → January 2027 every-device identity. No fake dates or
  reviews, no Made by Jeeva, no ®.
- History links in /search nav + footer and Why top bar; anchor works on
  phone and desktop.

## Upload
Extract patch → root files (`server.js`, this file) to
https://github.com/MPoondla/NEXUS-2.0/upload/main → contents of `public/`
(not the folder) to https://github.com/MPoondla/NEXUS-2.0/upload/main/public
→ commit each → wait for Render → Ctrl+Shift+R / reopen installed app.
Do not upload older patches or an older `server.js` after this one.

## Cursor trail removed; holiday doodle kept
- Cursor sparkle trail and click bursts removed site-wide (latest instruction
  wins over keep-cursor): `cursor-fx.js` deleted and unreferenced, click
  bursts removed from fun-restored, secret cursor trail disabled, Extensions
  "Cursor effects" replaced with "Holiday doodle". No hidden trail.
- Silent holiday theme/doodle auto-detects by date with no picker/prompt
  (new `public/holiday-theme.js`, theme only): New Year gold 26→27 flip,
  Halloween pumpkin, Christmas tree, Valentine heart, July 4 fireworks, other
  holidays/seasons appropriate doodles. Flips at midnight and on tab return;
  preview `?doodle=2027-10-31`; clicking the doodle opens AI topic results;
  reduced motion respected. Promo poster shows no cursor trail, unchanged.

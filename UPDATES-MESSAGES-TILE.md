# Nexus Messages tile in launcher (2026-12-31)

Messages was missing from the launcher screenshot because the live homepage
was an older version (Earth/World-GPS era) with no Messages tile, and the
browser's saved favorites predated Messages.

- All apps: Messages is now the 2nd tile (Search, Messages, Account, …)
  with its custom logo (green→blue chat bubble, dots, orbit ring) and
  "Text & call" subtitle.
- Favorites: new browsers get Search, Messages, Nexus AI, Watch, Maps,
  Earth, News, Stocks. Browsers with older saved favorites get Messages
  pinned 2nd once (`nexus2-messages-pinned-v1` flag), so a later unpin
  is respected.
- Self-healing: `app.js` and `widget-apps.js` add the tile if an older
  cached homepage lacks it, and move it up if it is buried. Messages is
  in no hidden/filter list (games/Tools/Quantum/Facility sweeps unchanged).
- App window + dock use the same custom Messages logo (SVG, not emoji).
- Cache bust: `?v=20261231-messages-tile` on app/widget-apps/app-windows
  scripts and widget-apps.css; service worker
  `nexus-20261231-messages-tile`.

Upload: root file to `upload/main`, contents of `public/` to
`upload/main/public`, commit each, wait for Render, Ctrl+Shift+R.
Upload ALL public files in this patch — especially `index.html`.

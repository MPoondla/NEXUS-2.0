# Nexus auto-opens full page

- Installed Nexus auto-opens as a full page: manifest `start_url` is `/?source=pwa`, `display: fullscreen` with `display_override` fullscreen → window-controls-overlay → standalone → minimal-ui (each device uses the fullest mode it allows; iOS home-screen apps open standalone full-screen).
- `launch_handler.client_mode: ["focus-existing", "auto"]` — tapping the icon or a shortcut focuses the already-open Nexus window instead of opening a duplicate; `launchQueue` in `pwa.js` then navigates that window to the shortcut target (AI / Search / Watch / Maps / Stocks).
- App shortcuts: Nexus AI (`/ai`), Nexus Search, Nexus Watch (`/#media`), Nexus Maps (`/#maps`), Stocks (`/stocks`) — long-press/right-click the app icon where the OS supports shortcuts.
- `handle_links: preferred` so Nexus links can open in the installed app where the platform supports it.
- Full-page layout: `nx-fullpage` class + `100dvh` shell, `viewport-fit=cover`, translucent iOS status bar.
- Honest limit: a browser tab cannot force-launch the installed app — "Open app" still points to the app icon. Existing installs pick up the new manifest/display after the browser refreshes it (may need closing/reopening the app once).

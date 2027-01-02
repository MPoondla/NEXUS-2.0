# Nexus installed-app detection + offline use

- Auto-detects installed app: standalone/fullscreen/minimal-ui/window-controls-overlay display modes, iOS `navigator.standalone`, `getInstalledRelatedApps()` (manifest `related_applications`), `beforeinstallprompt`, and `appinstalled` (remembered on device).
- Buttons show **Get app** (not installed), **Open app** (installed, currently in a browser tab — browsers cannot launch the installed PWA from a tab, so it says to use the app icon), or **Installed ✓** (running as the app).
- Offline: service worker precaches shell/search/AI/download/offline/stocks UI + assets; network-first online so updates still arrive automatically. Safe public data (weather, stocks, geocode, suggestions, model list) keeps last good copy.
- Fetch layer caches recent search/Watch/news results, weather, stocks, geocode and map routes on-device; serves them offline.
- Offline queue: new Nexus AI, search and maps-route requests queue on-device and sync automatically when connection returns; replies/results saved in offline results (`NexusOffline.results()`).
- Offline banner shows status + queued count; offline page shows queued/saved counts.
- Honest limits: fresh AI answers, live search/prices, new routes and video playback need internet; cached data can be stale; queue/results live in this browser only.

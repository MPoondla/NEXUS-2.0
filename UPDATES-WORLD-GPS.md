# Nexus Maps / Earth — worldwide search + live GPS (2026-12-31)

- Searching **Canada** (or any country/city/landmark anywhere in the
  world) now flies there and frames the whole place using its real
  bounding box, in both Nexus Maps and Nexus Earth.
- Maps has a **🔎 Go there** button; a country/state destination flies
  there instead of failing as a driving route. If no driving route
  exists (overseas), Maps still flies to the place and says so.
- Place search is worldwide with fallbacks: Nominatim → Photon →
  Open-Meteo → built-in country table. Failed lookups are no longer
  cached as "not found" for a day.
- GPS connects and moves live: a high-accuracy watch starts when
  Maps/Earth opens, auto-reconnects with backoff on weak signal, and
  the marker glides smoothly. GPS never steals the view from a place
  you searched for; Earth auto-rotate stops after a search so the
  place stays put.
- Tap the GPS pill or your own marker to cycle the marker:
  navigation arrow → blue car → red car → GPS dot. The choice is
  remembered and shared between Maps and Earth.

Upload: root files to `upload/main`, contents of `public/` to
`upload/main/public`, commit each, wait for Render, Ctrl+Shift+R.
This `server.js` is the newest; do not upload older patches after it.

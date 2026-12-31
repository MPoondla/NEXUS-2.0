# Nexus Earth — 3D globe (2026-12-31)

- New **Earth** widget app in the 9-dot launcher (also a default favorite;
  deep link `/#earth`, PWA shortcut "Nexus Earth"). Opens **full-screen**.
- **Real 3D globe** (WebGL sphere, no CDN library): drag to rotate with
  inertia, scroll/pinch/buttons to zoom, double-click to zoom in,
  arrow keys rotate, slow auto-rotate (toggle, pauses while you explore).
- **Satellite texture/tiles**: globe texture is built live from Esri World
  Imagery tiles; layers switch between **Satellite / Street (OpenStreetMap)
  / Hybrid (satellite + labels) / Night lights (NASA GIBS VIIRS)**.
- **Day/night + city lights**: live terminator from the real Sun position;
  the dark side shows NASA city lights with a warm sunrise/sunset band.
  Toggle with 🌗. Night lights layer shows the whole Earth at night.
- **Search places** (Nexus geocode) and fly there; preset chips (New York,
  London, Paris, Tokyo, Sydney, Cairo, Grand Canyon, Everest, Great
  Barrier Reef, Iceland); **your location** auto-asked on open + ◎ button.
- **Markers**: click/tap anywhere on the globe or map to drop a marker
  (place name looked up), info card with coordinates, local solar time,
  day/night there, **Zoom to street level**, Directions in Maps, Ask Nexus AI.
- **Zoom to street**: Map mode is a real tile map (pan, zoom 2–19,
  satellite/street/hybrid; night lights to zoom 8, darkened satellite
  deeper). Street level = zoom 17.
- Custom relevant **original Nexus SVG logo** for Earth and refreshed
  custom logos for every widget app (shared orbit-ring signature).
- No games / Facility / Quantum / Tools displayed anywhere (unchanged).
- Honest limits: globe texture is zoom-3 tile detail (street detail lives
  in Map mode); imagery needs internet; location needs permission + HTTPS;
  solar time is approximate (longitude-based, ignores time-zone borders).

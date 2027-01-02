# Wet cockpit + big logo — one patch (Jan 2, 2027)

This one small patch contains BOTH changes:

## Nexus Throttle — first-person wet cockpit
- Motorcycles now start in the first-person cockpit (until the rider
  picks another camera with V; V still cycles chase, hood,
  first-person, side, top and cinematic).
- Cockpit foreground matched to the preview composition: large
  mirrors left/right with reflected road, sky, houses, fence and a
  following rider; curved windscreen with rain droplets; instrument
  cluster with analogue tachometer, digital speed/gear and warning
  lights; brake-fluid reservoir; clip-on bars, switchgear and red
  kill switch; triple clamp with gold fork caps; gloves/forearms in
  both bottom corners; glossy red-and-white tank filling the bottom centre.
- HUD corners matched to the preview: NEXUS THROTTLE top-left, cash
  top-right, combo (x5) bottom-left, speed km/h + GEAR bottom-right.
- Wet coastal road: overcast sky, reflective wet asphalt, puddles,
  wheel tracks, edge/lane paint reflections, pavement and kerbs,
  houses/garages set back on the left, continuous railing and sea
  on the right, dense wet trees lining both sides of the long
  straight, rain streaks, mist and heavy tire spray.
- Two rival riders ahead at the start (plus a third farther on) with
  brake-light bloom and wet-road reflections; traffic brakes and
  throws spray.
- Lean roll, speed FOV, vibration and motion blur sell the speed.
- Desert Dune, Highway to Desert, City, combo/cash, police, garage,
  phone/quests, touch controls and Auto/High/Medium/Low quality
  scaling all still work. The road and traffic move and play — this
  is a live canvas renderer, not a static preview image.
- Honest limit: it is a detailed procedural canvas approximation of
  the photoreal preview, not a photo/3D-engine render; exact
  photoreal reflections and geometry will differ, especially on
  small phone screens.

## Big Nexus logo in the search pill
- Nexus N-orbit logo big inside the right end of the
  "Search the web" pill: 56px desktop, 50px tablet/phone, 46px
  small phone, filling the pill height (see UPDATES-BIG-LOGO.md,
  also included in this patch).

Upload: root files to NEXUS-2.0 `main`; contents of `public/`
(not the folder) to `public`. Commit each, wait for Render, then
Ctrl+Shift+R / reopen the installed app. Never upload an older
patch/server.js after this.

Branding is Nexus Throttle only — no console or display-format logos/marks anywhere.

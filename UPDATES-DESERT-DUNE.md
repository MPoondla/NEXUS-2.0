# Nexus Throttle — Desert Dune combined update (2027-01-02)

Upload `nexus-throttle-desert-dune-fix.zip` instead of older patches.
Never upload an older `server.js` after this. Built locally, not live
until uploaded: root files to NEXUS-2.0 `main`, contents of `public/`
(not the folder) to `main/public`, commit each, wait for Render,
Ctrl+Shift+R / reopen the installed app.

## What changed (only Nexus Throttle + cache/version bumps)

- **Routes**: Highway, City, **Desert Dune**, and **Highway → Desert**
  combined route (sand crossfades in after ~1.1 km, announced in-game).
  Route button cycles; menu and Graphics panel pick directly. Existing
  gameplay untouched: traffic weaving, near-miss combo/cash, garage,
  upgrades, paint, police pursuit, quests/GPS, wheelie/tuck/nitro.
- **Graphics** (procedural/original, no external assets, canvas renderer):
  - More polygons: detailed moto/car (spokes, exhaust, fairing, panel
    lines, chrome), cacti, rocks, mesas, dune strip geometry.
  - Shadows only from the sun: layered soft penumbra grounding vehicles.
  - Procedural noise (value-noise FBM) sand grain so flat orange becomes
    sand; displacement-style dune heightfield geometry that rises at the
    sides and crests across the track; wind-ripple normal-style shading.
  - Roughness-map style materials: paint semi-gloss with one controlled
    sun specular, chrome sharp, rubber matte — no toy-plastic shine.
  - HDRI-style late-afternoon California sky/sun glow; subsurface-style
    sunlight glowing through car glass and rider visor.
  - Flying-sand particle system (tire spray + ambient blowing sand),
    volumetric-fog style layered dust filling the valley, motion blur
    at speed (edge smear + vignette), ACES filmic tone mapping grade.
- **Sand simulation feel**: soft-sand depth + dune slope dig tires in —
  speed bleed, uphill stall, downhill run, steering slip, sink visual,
  carved tire ruts and spray. Keep momentum over crests.
- **Cameras (V / Camera button)**: chase, hood, first-person, side, top,
  cinematic. Look-back (C) still works.
- **Settings (✨ Graphics button or G)**: Quality Auto/High/Medium/Low
  (Auto = FPS safeguard scaling particles/fog/segments/DPR for phones),
  toggles for sun shadows, sand particles, dust fog, motion blur and
  reduced motion (also respects the OS reduced-motion setting first run).
  All settings persist.

## Honest limits

- This is a stylized canvas renderer approximating these techniques in
  the browser (procedural shading/particles/fog/ACES), not a GPU
  path-traced engine with real HDRI files or shadow maps.
- Verified locally: syntax, 37-assertion harness (routes, cameras,
  quality/fx toggles, dune/sand/ACES math, sand drag > highway drag,
  ruts/particles, combined transition, garage/police/combo intact,
  desert render frames), extracted cumulative boot routes/assets.
- Real phone GPU feel, touch driving and frame rate still need a device
  check after deploy; Auto quality should step down if FPS drops.

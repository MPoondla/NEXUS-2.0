# 🦎 Chameleon UI + 🧠 4D Thought-Map Search

## 🦎 Chameleon UI
The whole Nexus palette adapts automatically — **always dark, never light**.
- **Auto mode (default)** decides colors by, in order: search-topic mood
  (search "ocean" → aqua, "volcano" → ember, "galaxy" → violet…) >
  holiday (Christmas, New Year, Halloween, Valentine's, July 4th, St Patrick's) >
  your city's weather (rain = slate, snow = icy cyan, storm = violet, sunny = amber) >
  time of day (dawn gold → morning blue → afternoon teal → sunset → evening indigo → night violet).
- Colors morph smoothly (~1.5s crossfade). Logo keeps its multicolor letters with an adaptive glow.
- **🦎 button** in the header: Auto, or manual Ocean / Ember / Forest / Galaxy / Sunset / Mono, or Off (classic dark). Choice is remembered.
- Small chip bottom-left shows the current palette, e.g. "🦎 Chameleon: Sunset · time of day".
- Works on homepage, Thought-Map, Agent, Twin Memory and API pages. Respects reduced-motion.

## 🧠 4D Thought-Map Search (`/thoughtmap`)
Type any topic → Nexus AI (smart model + live web grounding) builds a concept graph.
- **3D map**: nodes float in space with depth — drag to rotate, scroll/pinch to zoom, gentle idle spin.
- **4th dimension = TIME**: scrub the Past ⟷ Future slider and nodes glow in their era
  (origins → today → far future), with an era label (and approximate year when known).
  **▶ Play time** animates through the eras.
- **Click a node**: description, era, 🌿 Expand (AI grows new branches), 🌐 Search the web, ✦ Ask Nexus AI.
  Double-click a node to expand it.
- Example chips: Black holes, Nvidia, Ancient Egypt, AI robots, Ocean exploration.
- If AI is unavailable, a starter map is built from live web results instead — the page says so honestly.
- Entry points: homepage pill + top link + app grid. Mobile: touch rotate, tap nodes, panel stacks below.

## Notes
- No new settings/env vars needed. Free only.
- Thought-Map generation is rate-limited (12/min) to protect the free AI quota.

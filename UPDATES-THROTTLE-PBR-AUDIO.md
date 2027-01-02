# Nexus Throttle — PBR-style post + engine sound

Original implementation styled after the Desert Dodge visual/technical
direction Murali pasted; no pasted code copied.

- Hybrid renderer: perspective canvas scene + original WebGL post layer
  (volumetric fog noise, bloom glow, ACES grade tint, vignette, speed
  streaks), canvas post fallback when WebGL is unavailable.
- Clearcoat/roughness paint specular, procedural normal-style asphalt
  grain/cracks and sand ripples, environment sky reflections, sun-only
  soft shadows, wet planar-reflection streaks, instanced-style scenery.
- Suspension springs (roll/pitch/heave), crash debris with bounce,
  sparks/smoke/dust particles, dashboard speedometer/tach/GPS,
  Cockpit/Hood/Chase/Side/Top/Cinematic cameras, slow-mo (L / button),
  pause (P), touch + keyboard, Auto/High/Medium/Low quality scaling.
- Synthesized WebAudio engine: RPM/gear/throttle/brake, wind, skid,
  crash, near-miss whoosh, cash/quest chimes, gear-shift blip.
  Starts/resumes after a user gesture; mute (M / Sound button) persists.
- Kept: moto first-person wet cockpit, Desert Dune + combined route,
  combo/cash/police/garage/quests, big Nexus logo in search pill.

Upload: root file to NEXUS-2.0 main; contents of public/ to public.
- Penguin buddy: original cute pillion/passenger in cockpit + chase views,
  leans with steering, flippers up on near-miss/wheelie, dizzy stars on
  crash; toggle in Graphics + Garage, persisted.

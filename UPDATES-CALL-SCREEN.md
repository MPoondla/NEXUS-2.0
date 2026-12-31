# Nexus Messages — call screen fix (2026-12-31)

Screenshot bug: call card stuck at the bottom with controls below the fold,
and "Connecting…" could hang forever.

- Call card is now centered on screen (grid place-items:center), capped to
  viewport height with its own scroll, so Accept/Mute/Camera/End/Retry are
  always visible. Once connected (or in a group call) the card shrinks to a
  compact bottom bar so video stays visible.
- Connecting watchdog: after an answer is sent/received, one automatic ICE
  restart at 12s (callee asks the caller to re-offer), honest failure at 30s
  with a Retry call button instead of hanging on "Connecting…" forever.
  No-answer also shows Retry instead of silently closing.
- Offer/answer SDP now waits briefly for ICE gathering (max 3s, ~0.7s after
  a public srflx candidate) so candidates ride inside the SDP even if a
  trickle signal is lost; end-of-candidates is signaled too.
- Status text shows the stage: Ringing / Connecting… finding a route /
  retrying the route / Connected with timer.
- Honest limit unchanged: free STUN only, no TURN relay — some strict
  NAT/firewall pairs still cannot connect; the failure card says so and
  offers Retry. Optional TURN via NEXUS_TURN_* in Render, no code change.

Upload: root file to main, contents of public/ to public, commit each,
wait for Render, Ctrl+Shift+R. No server.js change in this patch.

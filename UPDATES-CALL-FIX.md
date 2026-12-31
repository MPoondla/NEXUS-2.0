# Nexus Messages call fix — 2026-12-31

## The error
Every voice/video call errored. Root cause was in `public/messages.js`:
the caller sends two signaling messages for one call — `ring`, then
`offer`. The callee stored the ring as an incoming call, then treated
the offer arriving right after it as a *second* call and automatically
replied `busy`. The caller saw "They are in another call" / the call
never connected. Tapping Accept on the ring (before the offer landed)
also failed, because there was no SDP to answer yet.

Reproduced with a fake-DOM harness driving the real `messages.js`:
old code failed 3 of 10 call-flow checks (busy reply, accept, accept-
before-offer); fixed code passes 10/10. Server relay verified locally
with two accounts over the real WebSocket: ring/offer/ICE delivered in
order with acks, answer relayed back, `/api/messages/rtc-config`
serving the free STUN list. Live `/health` checked 2026-12-31:
`messagesSignaling:"websocket"`, `messagesStunConfigured:true`,
`messagesTurnConfigured:false`; Permissions-Policy already allows
camera/microphone for self.

## Fixes
- Ring + offer for the same `callId` merge into one incoming call;
  only a genuinely different call gets `busy`.
- Accept tapped before the offer arrives waits for the call details
  (up to ~10s) instead of erroring.
- ICE candidates arriving before ring/offer (poll reordering) are
  buffered and applied; stale-call signals ignored.
- Camera missing/busy on a video call falls back to voice-only with a
  clear message instead of killing the call.
- Clear media errors: blocked permission (where to allow it), no
  microphone/camera, device busy in another app, non-HTTPS, unsupported
  browser.
- One automatic ICE restart (caller re-offers, callee answers the
  re-offer) before giving up; "disconnected" shows reconnecting, not
  failed. Honest no-TURN message only on real failure.
- No-answer (60s) and missed-call (60s) timeouts actually end the
  call UI; mute/camera labels and call state reset on end.
- Guards: calling yourself / a blocked person / no conversation open
  now explain instead of silently doing nothing.
- Remote/local video `play()` guarded for iOS/Safari autoplay.
- Cache-busted: `messages.js?v=20261231-call-fix`, service worker
  `nexus-20261231-call-fix`.

## Honest limit
No camera/mic/headless browser in the build VM, so real media needs a
two-device check after deploy (phone + PC, two usernames, voice then
video). STUN only — some strict NAT/firewall pairs still need a TURN
relay (`NEXUS_TURN_URLS` etc. in Render Environment, no code change).

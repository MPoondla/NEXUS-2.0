# Nexus Messages WebSocket signaling + free STUN (2026-12-31)

## Signaling server (the middleman)
- Nexus now runs its own **WebSocket signaling server** on the same
  Render service: `wss://nexus-2-0-xwhb.onrender.com/api/messages/ws`.
- No Socket.io and no npm dependencies: the RFC 6455 upgrade, frame
  parsing (masked/fragmented/large SDP frames), ping/pong heartbeat,
  and close handling are implemented directly in `server.js`.
- The two browsers exchange connection details through it —
  ring / offer / answer / ICE candidates / accept / reject / busy / end —
  then audio/video flows **peer-to-peer** via WebRTC. The server never
  sees or relays the call media itself.
- Auth is the Nexus Messages account cookie; anonymous and cross-site
  upgrade attempts are rejected. Blocked users cannot signal calls.
  Signaling is rate-limited; oversized or malformed frames are closed.
- **Fallbacks kept:** if a network blocks WebSockets, the client falls
  back to SSE (`/api/messages/events`) plus polling
  (`/api/messages/call/signals`), and signals can still be sent over
  HTTP POST (`/api/messages/call/signal`). All transports share the
  same relay/validation/block checks. The client reconnects the
  WebSocket with backoff and prefers it again when it returns.
- Typing indicators and message/read events also ride the WebSocket.

## Free STUN servers
- Browsers need STUN to discover their public address and get past
  standard home routers. Nexus configures free public STUN servers:
  `stun:stun.l.google.com:19302`, `stun1`/`stun2.l.google.com:19302`,
  `stun:stun.cloudflare.com:3478`, `stun:global.stun.twilio.com:3478`.
- Signed-in Messages accounts fetch them from
  `/api/messages/rtc-config`; the client also has the same list built
  in as a fallback.
- Honest limit: STUN is not a relay. Some strict NAT/firewall pairs
  still cannot connect without TURN. Optional TURN can be configured
  later in Render Environment with `NEXUS_TURN_URLS` (comma-separated
  `turn:`/`turns:` URLs), `NEXUS_TURN_USERNAME`, and
  `NEXUS_TURN_CREDENTIAL` — no code change needed. Health reports
  `messagesSignaling: "websocket"`, `messagesStunConfigured: true`,
  and `messagesTurnConfigured` true/false.

## Tests
- Raw WebSocket handshake (101 + accept key), auth/origin rejection,
  ring/offer/answer/ICE relay with acks, fragmented and large SDP
  frames, typing, block enforcement, unmasked-frame protocol close,
  HTTP + SSE + polling fallbacks, presence — all passing locally.
- Real camera/mic call media still needs a two-device check after
  deploy (phone + PC, two Nexus usernames, voice then video).

Upload: root files to `upload/main`, contents of `public/` to
`upload/main/public`, commit each, wait for Render, Ctrl+Shift+R.
This `server.js` is the newest; do not upload older patches after it.

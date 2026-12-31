# Nexus Messages — long-range fast/efficient calls (2026-12-31)

Murali asked: make it call long range, fast and efficient.

## Faster call setup
- Offer/answer are sent immediately with trickle ICE (the old code waited
  up to 3s for ICE gathering before sending the SDP).
- Ring and offer go out back-to-back; the ring ack no longer blocks the
  offer.
- ICE config (STUN, plus TURN if configured) is fetched in parallel with
  mic/camera and warmed up ahead of time (WebSocket connect, call-button
  hover/focus) — no mic/camera or peer connection during warmup.
- `iceCandidatePoolSize: 4` pre-gathers candidates; `max-bundle` +
  required RTCP mux reduce ports/flows.
- STUN list trimmed from 5 to 3 diverse anycast services (Google,
  Cloudflare, Twilio global) — duplicate Google hostnames only added
  gathering work. Server (`server.js`) and client lists match.

## Efficient media
- Lean capture: mono voice with echo/noise/auto-gain; video 640x360
  ideal, 960x540 max (320x180 on save-data/2g/3g).
- Codec preferences where supported: Opus audio; VP9, then AV1, H.264,
  VP8 video. All codecs stay listed so negotiation never breaks.
- Opus SDP tuning: in-band FEC (packet-loss resilience), DTX (silence
  sends almost nothing), mono, 32 kbps cap.
- Audio sender gets high priority; video starts lean (~700 kbps) and a
  getStats monitor adapts every 2s (RTT, loss, available bitrate):
  Excellent 1.2 Mbps/30fps, Good 700k/24, Fair 300k/15 at half res,
  Low bandwidth 120k/12 at third res and 16 kbps voice. Steps down
  instantly, up slowly. Status shows e.g. "Connected · 1:23 · Good · 180 ms".
- Group mesh divides the video budget across peers.

## Reliability
- ICE restart budget raised from 1 to 3 tries (callee asks caller,
  throttled); watchdog nudges at 8s/20s, honest failure + Retry at 35s;
  disconnected restart after 4s; attempts reset on connect.

## Honest limits
- Still STUN-only unless a TURN relay is configured in Render
  Environment: `NEXUS_TURN_URLS` (comma-separated turn:/turns: URLs) +
  `NEXUS_TURN_USERNAME` + `NEXUS_TURN_CREDENTIAL`. No TURN credentials are
  hardcoded; credentials are only served to signed-in Messages accounts
  via `/api/messages/rtc-config`. Without TURN, some strict
  NAT/firewall pairs still cannot connect directly — no setting in the
  browser can guarantee a long-range connection in that case.
- Real call quality/media needs a two-device check (phone + PC, ideally
  on different networks): voice, video, watch the quality label, toggle
  Wi-Fi off mid-call to see reconnect.

## Files
Patch `nexus-longrange-calls-fix.zip` (5 files): `server.js`,
`UPDATES-LONGRANGE-CALLS.md`, `public/messages.js`,
`public/messages.html`, `public/sw.js`. Cumulative `nexus-2-final.zip`
updated; patch files byte-identical to cumulative.
Upload: root files to GitHub `main`, contents of `public/` to
`main/public`, commit each, wait for Render, Ctrl+Shift+R.

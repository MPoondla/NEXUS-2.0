# Long calls + instant Preview (2027-01-02)

## Preview in Nexus — instant, never blank
- Search results now carry site/title/description/hero into the Preview
  URL, and the viewer paints that identity card immediately — before any
  external script or fetch — so a slow/blocked site (e.g. Bandsintown)
  never shows a blank "Loading preview…" screen. Open same tab is always
  visible from the first paint.
- Hover/focus/touch on a Preview button prefetches the reader into the
  session cache, so the click usually opens instantly.
- Shorter waits: reader fetch 5s client / 3.5s + 320KB server (meta and
  hero live early in a page; no waiting on the full heavy page), live
  frame falls back to Reader/Open after 4s. Official embeds still play
  immediately while the reader loads in parallel.
- Thin/blocked pages still show identity + hero + description + Open.

## Nexus Messages long calls — faster route, clear progress
- No more stuck "Connecting… finding a route": status now shows elapsed
  seconds and the real stage (checking fastest route / route found /
  direct route blocked, retrying / asking other side to retry / other
  side found), with Retry visible after 10s.
- Faster setup: ICE config wait capped at 1.2s (built-in STUN applies),
  signaling ack 1.5s, ICE candidates fire-and-forget (no ack queue),
  SSE fallback after 1.5s, fallback polling every 2s.
- Five diverse STUN servers as separate entries gather in parallel
  (client + server rtc-config; env TURN still appended when configured).
- ICE restarts earlier and more often (5s/12s/18s, budget 4, glare-safe),
  honest failure with Retry at 25s instead of hanging to 35s.
- Group calls: per-peer connecting status + 8s watchdog restart.
  Camera-on mid-call unchanged (replaceTrack).

## Honest limits
- Without a TURN relay (`NEXUS_TURN_URLS`/`NEXUS_TURN_USERNAME`/
  `NEXUS_TURN_CREDENTIAL` in Render), strict symmetric-NAT/firewall pairs
  can still fail peer-to-peer; the call now says so quickly with Retry
  instead of hanging. No free TURN is hardcoded (public relays are
  unreliable/abuse-prone); add TURN env vars for guaranteed relay.
- Some sites block framing and give thin reader extracts; Preview shows
  identity/hero/description and Open same tab always works.
- Real two-device long-distance call + phone Preview check after deploy.

## Upload
Extract patch: root files (`server.js`, this note) →
https://github.com/MPoondla/NEXUS-2.0/upload/main (commit), then open
extracted `public`, select its contents (not the folder) →
https://github.com/MPoondla/NEXUS-2.0/upload/main/public (commit).
Wait for Render, Ctrl+Shift+R / reopen installed app.
No older patch or `server.js` after this.

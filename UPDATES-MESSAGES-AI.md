# Nexus Messages + calls, and Nexus AI audit (2026-12-31)

## Nexus Messages (new app, launcher + /messages)
- Text other Nexus users by username inside Nexus. **Not SMS** — no
  phone numbers, nobody outside Nexus.
- Each person creates their own Nexus username + password (scrypt-hashed).
  Search people, conversations, unread badges, typing indicator,
  Sent/Read receipts, online dot, block/unblock, findable-by-search toggle.
- Realtime via server-sent events, with polling fallback.
- Only the two participants can read a conversation.
- **Voice + video calls** between Nexus users: WebRTC peer-to-peer,
  signaling relayed by the Nexus server, mute / camera off / end,
  incoming-call accept/decline, busy handling.
  Honest limit: STUN only, **no TURN relay** — some strict NAT/firewall
  pairs cannot connect, and the call screen says so.
- Accounts/messages live in the server data dir. On Render Free that
  storage can reset on restart/redeploy — stated in the app.

## Nexus AI audit fixes
- Live check 2026-12-31: guest Default chat streams a real reply,
  `/api/ai/models` guest = Default only, health shows Gemini/OpenAI/
  Muse/Groq all configured, guest image creation works (no admin).
- Client-supplied `system` messages are now stripped server-side: only
  the server sets the system prompt. Skills/task instructions and
  browser memory travel in dedicated fields. Guests use their own
  browser memory; stored owner memory stays signed-in only.
- Bad explicit model now returns a clean HTTP error before streaming.
- AI app: partial replies are kept on error with a Retry button;
  attached-file total is capped so uploads cannot fail with a generic
  too-large error; voice errors say exactly what to fix.
- Homepage Mega AI no longer duplicates memory as a system message.

Upload: root files to `upload/main`, contents of `public/` to
`upload/main/public`, commit each, wait for Render, Ctrl+Shift+R.
This `server.js` is the newest; do not upload older patches after it.

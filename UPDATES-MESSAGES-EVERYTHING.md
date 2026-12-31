# Nexus 2.0 — Sign-in fix + Messages Everything (2026-12-31)

One patch supersedes the call fix and every earlier Dec 31 patch. Upload this one only.

## Sign-in actually works now
- Root cause found live: session cookies were `SameSite=None; Partitioned`, so some
  browsers dropped them and sign-in never stuck. First-party cookies are now
  `SameSite=Lax` (cross-site embeds still get partitioned cookies).
- The live sign-in page was an old version with a password box; the shipped page is
  name-only (no site password), prefills your name, verifies the session stuck before
  redirecting, and explains clearly if cookies are blocked.
- Form-encoded logins no longer fail with "Invalid JSON".
- Sessions last 90 days and survive restarts/redeploys when any existing Nexus secret
  variable is set (optionally pin `NEXUS_ACCOUNT_SECRET` in Render — type it only there).
- Messages sign-in: clear errors ("Wrong password for @name", "No account named @name —
  create one"), only failed tries count toward the limit, successful login clears it,
  session verified after login, last username remembered.
- Homepage Sign in button no longer logs you out / reloads as guest.

## Group chats (GCs)
- Create groups (up to 50), add members by username, rename (owner), leave
  (ownership transfers), group typing + read-by, unread badges, system messages.
- Group voice/video call: mesh WebRTC up to 6 people with a video grid.
  Honest limit: free STUN only unless TURN variables are set, so strict networks can fail.

## Rooms, invites, zero-signup guests
- Every group has an invite link + 8-character code + QR code. Regenerate or revoke anytime.
- Anyone can join a room with just a display name — no account, no password.
  Guests see only rooms they joined; DMs/search stay account-only.

## Media, reactions, notifications
- Send images, videos, files (4 MB), voice notes with speech-to-text transcript where
  the browser supports it (Chrome/Edge; the voice note always sends either way).
- Reactions ❤️👍😂😮😢🙏🔥🎉 on DMs and group messages, quote reply.
- Sound ding toggle, local notifications, and real Web Push (VAPID) with a settings toggle.
  Honest limits: permission required; iPhone/iPad push only from the installed Nexus app
  (iOS 16.4+); on Render Free, push subscriptions can reset when storage resets unless
  `NEXUS_VAPID_PUBLIC_KEY` / `NEXUS_VAPID_PRIVATE_KEY` are pinned in Render.

## Modern features
- Burn messages (10s / 1m / 5m / 1h / 1d), link previews, YouTube + Spotify embeds.
- `/ai <prompt>` and `/search <query>` slash commands answer inside the chat.
- Watch party: sync YouTube play/pause/seek with the whole chat.
- Location pin (map preview), chat themes incl. Glitch, live typing preview toggle
  (off by default — people see your draft only if you turn it on).
- 🌫️ Fogged Glass: send a photo or secret note under fog; wipe to reveal,
  fog creeps back after a few seconds. It is a reveal effect, not encryption —
  the content is delivered to the recipient's device under the fog.
- 🫧 Liquid Glass design across Messages, with Clean/Dark/Sunset/Ocean/Glitch themes.
- Liquid-glass slider bottom nav: Calls (call history, tap to call back) ·
  Contacts · Keypad (Nexus username = WebRTC call, phone number = dialer) ·
  Search (search all your messages).
- Mobile: composer rides above the iPhone keyboard (visualViewport), safe areas respected.

## Duplicates removed
- Account tile (duplicated Dashboard + account panel) and Explore tile
  (duplicated Discover) removed from launcher/favorites/search; old saved
  favorites migrate automatically. Messages tile appears exactly once.

Catalogue unchanged: 25,006 (first 1,031 hand-written; the rest are distinct
searchable tools generated from structured data/shared widget engines,
not separately hand-built).

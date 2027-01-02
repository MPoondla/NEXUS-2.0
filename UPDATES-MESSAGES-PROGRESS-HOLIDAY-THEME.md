# Nexus Messages progress + silent holiday theme (2026-12-31)

## Messages: sign-in goes straight to Messages, progress autosaves
- Messages sign-in/register/guest entry lands directly in the Messages
  inbox/app view. Safe `/messages...` return targets (chat, group, invite
  join) are preserved; outside URLs are ignored (no open redirect).
- Progress autosaves automatically and restores across reloads, browser
  restarts, app-window close/reopen, PWA relaunch, offline/reconnect and
  sign-in/out: signed-in session (sliding 90-day cookie), selected
  conversation/group/room, thread-open state, bottom-nav view, drafts per
  conversation (including burn timer + quote-reply target), unsent text/
  fog/media/voice/file queue with automatic retry + manual Retry button,
  scroll position, per-chat themes, sound/typing-preview/discoverable
  settings, search/keypad/group inputs, call history, read/unread badges,
  and pinned chats (new Pin button; pinned sort first, draft/unsent dots
  show in the list).
- Queue-first sending: a message is saved on the device before sending,
  shows Sending/Unsent saved, retries on reconnect/reopen/every 15s with
  backoff, and the server dedupes retries by clientId so it never doubles.
  Media/voice/files queue in IndexedDB the same way.
- Account isolation: cached progress/drafts/queue are scoped per account.
  Signing in as someone else on the same browser never shows the previous
  account's drafts/messages; logout saves first, then locks that account's
  progress on the device for its next sign-in. Offline, the last signed-in
  account's cached inbox restores; if the server later says the session
  ended, private UI clears and sign-in returns (drafts stay locked).
- Server sync: signed-in progress also syncs to the account
  (`/api/messages/progress`, merged per-conversation by timestamp), so it
  follows the account while server storage lasts. Server JSON stores now
  write atomically (temp file + fsync + rename) with a last-good `.bak`
  fallback if the main file is ever corrupt.
- Backup: Messages settings gain Export backup / Import backup (JSON,
  contains no password — keep the file private). `NEXUS_DATA_DIR` can
  point server data at a persistent disk mount if one is ever added.

### Honest limits
- Render Free storage is ephemeral: server accounts/messages/synced
  progress can reset if the host storage resets. Same-browser progress
  (drafts, queue, settings, cached inbox) survives redeploys; Export
  backup is the extra safety net. Nothing can promise absolute permanence
  on a free host without an external database/disk.
- Clearing browser site data or private browsing can erase local progress.
- An in-progress call itself cannot be restored after a reload (call
  history is saved; the live call is not).

## Silent holiday auto-detection + overall theme
- Holidays/seasons/dates are detected automatically and silently — no
  picker, no prompt (the old doodle picker is hidden on the clean home).
- One date resolver drives everything together: homepage doodle, cursor
  sparkle trail/click burst, and the overall theme (homepage background
  tint, search-pill gradient, accents, avatar, pills, footer, browser
  theme-color, plus a subtle accent bar/selection on AI/Messages).
  Examples: gold 26→27 + fireworks at New Year, snow/green-red at
  Christmas, pumpkins/orange-purple at Halloween, hearts/pink at
  Valentine's, fireworks/red-blue on July 4; other days use season +
  daily-topic colors.
- Updates every minute and when the tab returns, so it flips at midnight
  into the next holiday/season/day without a reload. Reduced-motion users
  still get the theme/doodle colors but no cursor trail/doodle animation;
  touch/coarse pointers get no trail. Clean homepage stays clean — no fun
  sections, games, Facility, Quantum, Tools or Developers come back.
- Preview any date silently with `/?doodle=YYYY-MM-DD`
  (e.g. `/?doodle=2027-10-31` for Halloween).

## Tests run locally
- Client fake-DOM harness: evil returnTo ignored, sign-in lands in inbox,
  draft/theme/pin/scroll persist, unsent queue persists + flushes once on
  reconnect, reload restores selected chat/draft/theme/queue, second
  account sees none of the first account's drafts, safe return preserved.
- Server harness (temp data dir): register/login/me redirect + cookie
  renewal, progress save/get/merge + account isolation, text clientId
  dedupe, export contains no password/hash, guest progress rejected,
  corrupt store falls back to `.bak`, key routes 200.
- Holiday harness: New Year/Halloween/Christmas/Valentine/July 4/season
  doodle = cursor theme = overall theme accent/meta; reduced-motion still
  themed; picker hidden.
- Syntax checks + extracted-cumulative boot + key routes.

## Device checks after deploy (Murali)
1. Sign in to Messages → lands in inbox; type a draft, reload → draft,
   selected chat, theme and scroll are back.
2. Turn Wi-Fi off, send a message → Unsent saved; turn Wi-Fi on → sends
   once. Sign out/in as another account → no drafts leak.
3. Homepage today: gold 26→27 doodle, gold theme tint, firework cursor.
   Preview `/?doodle=2027-10-31` → pumpkin doodle, orange/purple theme,
   pumpkin/bat cursor. No picker/prompt anywhere.
4. Calls, group chats, guest rooms, Nexus AI and installed app still work.

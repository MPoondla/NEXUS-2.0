# Nexus — Users on Nexus now (presence) + Antigravity model fix

## Users = people on the website right now
- The Messages **Users** list now shows only signed-in Nexus Messages
  accounts who are **currently on the Nexus website** — e.g. if
  @monkey is on the site, Users shows monkey; when monkey leaves,
  they disappear within ~90 seconds. Offline findable accounts are
  no longer listed.
- Presence counts being anywhere on Nexus, not only in Messages: a
  tiny heartbeat script (`public/nexus-presence.js`, injected by the
  server into every page) pings every ~25s while a page is open.
  Hidden tabs beat at half rate; presence expires after 90s without
  a heartbeat (server restart also clears it — people reappear on
  their next heartbeat).
- Privacy: only last-active time is kept, in server memory. No page,
  title, location or browsing data is sent, stored or shown. The
  list still excludes yourself, anyone blocked in either direction,
  and accounts with "Findable by username search" off. Guests get
  no list (401). Your own visibility follows Findable + blocks, not
  your View-web-users viewing preference.
- **View web users** toggle unchanged: on shows "Users — on Nexus
  now (count)" with an online dot, empty state "No one else is on
  Nexus right now", tap a name to text, refreshes every 20s. Off
  hides web users completely (no list, no 1:1 people in chat list,
  username search empty, server-enforced); group chats stay;
  nothing is deleted; the choice stays persisted as before.

## Antigravity model stays — request path fixed
- `gemini:antigravity-preview-05-2026` **stays in the picker,
  selectable**, exactly as discovered from the key. It is a Google
  managed agent, not a plain chat model: sending it to
  `:generateContent` is what Google rejected. Nexus now calls the
  Interactions API for antigravity*/deep-research* agents:
  `POST /v1beta/interactions` with `agent=<id>`, `input=<task>`,
  `environment="remote"`, and no temperature/max-token fields
  (the agent API rejects those). The reply is read from the
  trailing `model_output` steps and labelled with the real model.
- Default never auto-picks a managed agent (slow/costly sandbox);
  only an explicit picker choice runs it.
- If Google still will not run that preview model for this key
  (retired preview / no access), Nexus falls back to Default with
  a short honest notice — "Google would not run that preview model
  (…) for this key, so Nexus AI used Default. It stays in the
  picker." — and the saved selection is **not** erased. No more
  "check GEMINI_API_KEY" blame when other Gemini models work; that
  wording is now reserved for actual invalid-key errors.
- Other saved models Google refuses for chat are repaired to
  Default so they do not fail every message. Homepage AI and /ai
  behave the same. Refresh Models shows corrected chat/total
  counts (managed agents count as chat, labelled "(managed
  agent)"; non-chat models stay visible but disabled with a reason).

## Tests
Local server + mock Gemini upstream + simulated accounts
(31/31 pass): monkey heartbeat shows in jeeva's Users; offline
findable and findable-off absent; stale monkey disappears after
TTL; toggle off returns no users/empty search, on restores monkey;
blocked excluded; guest denied presence + list; presence script
injected on homepage/Messages and served. Mock catalog with
antigravity-preview-05-2026 + gemini-flash-lite-latest: antigravity
selectable chat (2 chat / 3 total), chat succeeds via Interactions
shape (agent + environment + input, no temperature/max tokens, not
generateContent), access-denied simulation falls back to Default
with the honest preview notice, no key blame, fallback labelled,
and antigravity remains listed selectable afterwards. Syntax
clean; extracted cumulative boots, key routes 200.

Honest limits: built locally, not live until uploaded. Real
Antigravity success depends on Google still granting this key
access to that preview agent (public sources say the 05-2026 agent
was superseded by antigravity-preview-09-2026); if Google denies
it, the labelled Default fallback above is what happens — the
model is not removed. Agent runs can take a while (sandbox);
simple questions are not instant like Flash-Lite. Presence needs
the other person signed in to Nexus Messages in that browser;
check on a real phone/second browser after deploy.

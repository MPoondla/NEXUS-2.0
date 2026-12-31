# Nexus — unlimited account creation (2026-12-31)

Murali: "no limit to acc creations."

## Removed

- **Nexus Messages registration rate limit** — was 5 account creations per
  IP per hour (`msg-register`), returning "Too many account creations."
  Gone: create as many Nexus Messages accounts as you want, from the same
  connection, with no waiting.
- **Total account cap** — `saveAccounts` silently kept only the newest
  5,000 accounts (`users.slice(-5000)`), dropping older accounts. Gone:
  accounts are never dropped by a cap.
- **Optional Nexus account rate limit** — the name-only optional sign-in
  (`/api/login`, no site password) was capped at 30 per 5 minutes per IP.
  Gone.
- **Anti-abuse temp-block exemption** — `/api/messages/register` is now
  exempt from the temporary abuse block (like `/api/login` already was),
  so a block earned by other traffic cannot stop account creation.

## Kept (basic validation / security)

- Username must be 3–24 characters (letters, numbers, `_ . -`).
- Reserved usernames stay blocked (`nexus`, `admin`, `system`, `support`,
  `guest`, `ai`), and a taken username still returns 409.
- Messages password must be at least 8 characters; it is stored only as a
  scrypt hash (N=16384, r=8, p=1) with a random 16-byte salt, never plain.
- Cross-site (CSRF origin) check on POSTs stays.
- Sign-in *guessing* protection stays — that is not a creation limit:
  Messages login 10 tries / 5 min, admin login lockout unchanged.
- `/health` now reports `accountCreation: "unlimited"` and
  `messagesAccountCreation: "unlimited"` so it can be verified live.

## Honest limits

- No cap means storage grows with accounts. Accounts/messages live in the
  server data dir; Render Free storage is ephemeral and can reset on
  restart/redeploy, so accounts can still be lost that way — that is a
  host limit, not a Nexus creation limit.
- Unlimited creation also means anyone can create many accounts; blocking
  in Messages still works per account.

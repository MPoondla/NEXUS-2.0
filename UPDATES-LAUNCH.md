# 🚀 Launch essentials — guest mode, share, analytics, feedback, Why Nexus

Goal: get the first 100 users. Guest mode is **ON by default**.

## Turn guest mode OFF (or back on)
- **Tools → unlock admin → Launch tab → "Turn guest mode OFF"** button.
  (Sign in with the site password first, then unlock with the admin password.)
- Hard override: set host env **`NEXUS_GUEST_MODE=off`** and redeploy.
  Env wins over the Tools toggle (`on` forces it on). Remove the env var to
  give the toggle control back. The toggle choice persists in
  `data/settings.json` (free-host storage can reset on restart — env is the
  permanent switch).

## Guests CAN use (no password)
Pages: `/` (search + Nexus AI® + Quantum + facility), `/flagship`,
`/playground`, `/reality`, `/store`, `/why`, `/game`, `/thoughtmap`.
APIs (allowlist, everything else 401): `/api/me` (guest), `/api/search`,
`/api/suggest`, `/api/suggest-opensearch`, `/api/suggestions` (generic),
`/api/ai`, `/api/flagship/*`, `/api/thoughtmap`, `/api/weather`,
`/api/stocks`, `/api/status` (minimal), `/api/admin/status` (admin:false),
`/api/feedback`, `/api/launch/beacon`.

## Guests CANNOT use (locked)
Pages: `/tools`, `/agent`, `/memory`, `/developers`, vault pages → sign-in.
APIs: admin, keys, companion, computer, code, files, memory, life, planning,
backup, proxy, audit, research, write, image, vision, transcribe, agent,
rooms, watch, public API keys — all 401 for guests.
Guests never receive the owner's saved memory in AI context, get normal
(non-ensemble) AI, and stricter per-IP rate limits (search 20/min, AI 10/min,
flagship AI 10/min, thoughtmap 6/min vs owner 60/40/30/12). Anti-abuse applies.

## Share / invite
Floating **↗ Share Nexus** on public pages: copy invite link
(`/?ref=invite`, counted in analytics), native share, X, WhatsApp.
OpenGraph/Twitter meta on home/flagship/playground/reality/store/why.

## Analytics + feedback (admin only)
Tools → Launch tab: visits, unique visitors (hashed IP per day — no tracking
cookies, no raw IPs, no search/AI text), invite visits, guest searches,
AI calls, top features, feedback list. Stored aggregate in
`data/analytics.json`, feedback in `data/feedback.json` (capped, spam-filtered,
rate-limited 5/10 min). Endpoints: `GET /api/admin/analytics`,
`GET /api/admin/feedback`, `GET|POST /api/admin/guest-mode`.

## Why Nexus promo
`/why` (guest-visible) + homepage promo strip: animated in-browser reels
(secret codes, Gravity Well, 3D worlds, App Builder, Debate, Facility,
Drift racer, Butterfly) with play/pause + Try-it deep links, honest
Nexus-vs-Google/Bing/DuckDuckGo table, counters (24,889+ updates, 132 secrets,
unlimited free API keys), "Built by Murali" — no fake testimonials.
**Promo video slot:** drop the custom video at `public/promo.mp4` and it
appears on `/why` automatically (range streaming supported). Until then the
animated fallback shows — never a broken player.

## Also
- `/api/flagship/ai-json`: maxTokens cap 3000 → **6000**, returns
  `finishReason` + `maxTokens` (App Builder).
- Service worker: `nexus-v24889-launch-appbuilder-1`.

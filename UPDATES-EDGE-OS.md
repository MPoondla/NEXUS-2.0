# Nexus Edge OS update — Autonomous Agent + Digital Twin + Public API

100% free, forever. No payment anywhere.

## What's new

- **🤖 Autonomous Agent Mode** (`/agent`) — give Nexus a goal; it shows a step
  plan, executes steps live (web search, weather, stocks, calculator, AI
  thinking, max 6 steps), streams the final answer with sources, Stop button.
  Safe tools only — PC control/code execution stay admin-gated in Tools.
- **🧠 Proactive Companion Memory / Digital Twin** (`/memory`) — save facts,
  preferences, interests, watchlist, topics. View/edit/delete anytime. Nexus AI
  chat and the Agent use it; homepage shows dismissible "For you" suggestion
  cards based on your saved memory + time of day (can be turned off).
- **🧭 Multi-Model Router** — fast model for quick chat, standard for everyday,
  smart large model for code/reasoning/writing, automatic fallback if a model
  errors or rate-limits. Chat shows which model answered.
- **🌐 Live Web Search in AI** — toggle in the AI bar (or auto-detected for
  "latest/today/news" questions): live results injected with cited sources.
- **⚡ Streaming everywhere** — chat, agent steps and the public API stream tokens.
- **🔑 Public API that works anywhere** (`/developers`) — generate free keys
  (shown once, stored hashed), CORS open for any website/app:
  - `POST /api/v1/chat` — `{message}` or `{messages}`, `model: auto|fast|standard|smart`,
    `live_search: true`, `stream: true` (SSE)
  - `GET /api/v1/models`, `GET /api/v1/usage`
  - Auth: `Authorization: Bearer nxk_...`
  - Free limit tiers: **Standard** 10/min + 60/day, **Power** 60/min + 2,000/day
    (admin assigns for free on the API page). Over limit → 429 with retry time.
  - Usage dashboard: today/total requests, approx tokens, last used.
  - Docs with curl / JavaScript / Python / streaming examples + live "Try it".

## Honest limits

- Server storage (memory, API keys, usage) can reset when the free host
  restarts. Browser mirror re-syncs memory; API keys can be regenerated in
  seconds if one stops working.
- AI quality/quota depends on the free Groq key already configured.
- Optional env overrides (not required): `GROQ_MODEL_FAST`, `GROQ_MODEL_SMART`
  (standard tier keeps using existing `GROQ_MODEL`).

## Upload

Extract the zip, drag everything inside into
https://github.com/MPoondla/NEXUS-2.0/upload/main, Commit changes, wait ~1
minute, refresh Nexus (Ctrl+Shift+R if it looks cached).

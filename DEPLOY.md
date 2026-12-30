# Deploy Nexus Public Archive (permanent public link, PC off)

This package runs on a cloud host, so Nexus stays reachable with Murali's
computer off, at one permanent HTTPS link that does not change. It embeds
live in Google Sites (no frame-blocking headers; cross-site session cookie
`SameSite=None; Secure; Partitioned` on HTTPS).

## Plan note (important)

- **Free Render plan sleeps** when idle — first visit after a while is slow
  and can look unreachable. That is the "can't reach" problem in cloud form.
- **Paid Starter plan (set in `render.yaml`) stays always-on.** That is the
  no-down option. It costs money on Murali's own Render account; nobody has
  signed up or paid for anything yet.
- **Backup servers:** `render.yaml` configures autoscaling 1–3 instances
  with health checks on `/health`. It does **not** configure 50 literal
  backup servers — that would be very expensive and is not needed.
  Autoscaling on Render requires a Professional workspace or higher; on a
  lower workspace, delete the `scaling:` block in `render.yaml` and add
  `numInstances: 1` instead. Sessions are stateless signed cookies, so
  multiple instances work correctly.

## Exact Render steps

1. Put this folder in a GitHub repository (do not commit any password).
2. Go to render.com, sign in / create an account (Murali's own account).
3. **New → Blueprint**, connect the GitHub repo. Render reads `render.yaml`.
4. When prompted for `NEXUS_PASSWORD`, type a **new** password (12+
   characters) that has never been posted in chat or screenshots. It is
   stored only in Render's environment settings — never in code or the repo.
5. Click **Apply / Create**. Wait for the deploy to finish (health check
   `/health` must pass).
6. Copy the permanent link, like `https://nexus-public-archive.onrender.com`.
   Test it: sign in, open **Racing** from the top nav, check `/health`.
7. Google Sites: **Insert → Embed → By URL**, paste
   `https://nexus-public-archive.onrender.com/embed` (or `/signin`), publish.
   Give visitors the password separately — never put it in the embed URL.
8. To update Nexus later: push new code to GitHub; Render redeploys to the
   **same link** automatically.

## Environment variables

| Variable | Required | Notes |
|---|---|---|
| `NEXUS_PASSWORD` | Yes | New 12+ char password, set in Render only |
| `PORT` | Auto | Render sets it; server reads it |
| `OLLAMA_URL` | No | Only if a reachable Ollama endpoint exists. Without it, Nexus AI shows a friendly "not configured" message; search, sign-in and racing still work |
| `SESSION_SECRET` | No | Optional; defaults to a value derived from the password |

## What's inside

- `server.js` — Nexus server (password sign-in, Bing search, optional AI,
  `/health` + `/healthz`, `/game` racing)
- `public/` — pages, styles, `game.html` + `game.js` (Nexus Racing:
  full-screen canvas, native resolution up to 5K 5120×2880,
  devicePixelRatio-aware with a pixel cap; keyboard WASD/arrows + touch)
- `render.yaml` — Render Blueprint (Starter always-on, health check,
  autoscaling 1–3)

## Nexus Tools environment variables

| Variable | Required | Notes |
|---|---|---|
| `NEXUS_ADMIN_PASSWORD` | For Tools | Separate 12+ char admin password; set only in host environment. If unset, tools/code/computer endpoints are disabled. |
| `NEXUS_COMPANION_TOKEN` | For computer control | 16+ char shared token; same value on host and Windows PC companion. Never commit or share it. |
| `GEMINI_API_KEY` | For Gemini AI/models | Type only in the Nexus 1 Render service Environment page. Never GitHub/chat/browser. Models are discovered dynamically for this key. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Fallback Gemini name | Accepted if `GEMINI_API_KEY` is unset. Use one name only. |
| `OPENAI_API_KEY` | For OpenAI AI/models | Type only in the Nexus 1 Render service Environment page. Never GitHub/chat/browser. Models are discovered dynamically for this key. |
| `MODEL_API_KEY` | For Meta Muse AI/models | Type only in the Nexus 1 Render service Environment page. `MUSE_API_KEY` alias also works. Never GitHub/chat/browser. Models are discovered dynamically for this key. |
| `GROQ_API_KEY` | Fallback AI/transcription/vision | Existing Groq key, host environment only. Nexus AI routing is Gemini → OpenAI → Muse → Groq → Ollama. |
| `GROQ_MODEL` | No | Chat/research model override. |
| `GROQ_VISION_MODEL` | No | Groq vision-capable model for camera/image AI analysis. Without it, basic client analysis only. |
| `GROQ_WHISPER_MODEL` | No | Defaults to `whisper-large-v3-turbo`. |
| `NEXUS_DATA_DIR` | No | Defaults to `./data`; on free hosts this storage is ephemeral. |

Setup: add the variables in the host service Environment page, save/rebuild/
deploy, sign in to Nexus, open **Tools**, unlock with the admin password.
For computer control, download the companion from Tools → Computer and run it
on the Windows PC with `-Server "https://YOUR-NEXUS-DOMAIN"` and
`NEXUS_COMPANION_TOKEN` set in that PowerShell session. The PC must stay on
and awake for computer control. Planning/code/audit data may be lost when a
free host restarts or redeploys. Free image generation uses a no-key provider
and can be slow/unavailable; video creation is browser-side WebM.


## Gemini + OpenAI setup (Nexus 1)

1. Open the **Nexus 1** Render service (not Nexus 2) → **Environment**.
2. Add `GEMINI_API_KEY` and/or `OPENAI_API_KEY`. Type each key only there;
   never put a key in GitHub, chat, screenshots, or Nexus pages.
   `GOOGLE_GENERATIVE_AI_API_KEY` is accepted as a fallback Gemini name.
3. Save and wait for Render to redeploy. Check `/health`: it shows only
   `geminiConfigured` / `openaiConfigured` booleans, never key values.
4. Sign in to Nexus 1 → **Developers** → list session models. Admin model
   lists (`/api/admin/gemini/models`, `/api/admin/openai/models`) also need
   Tools admin unlock.
5. Optional model overrides: `GEMINI_MODEL`, `GEMINI_MODEL_FAST`,
   `GEMINI_MODEL_SMART`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_IMAGE_MODEL`,
   `GEMINI_TTS_MODEL`, `GEMINI_VIDEO_MODEL`, and matching `OPENAI_*` names.
   Real access depends on each key's account, quota, region, and model access.

## Muse setup (Nexus 1)

Add `MODEL_API_KEY` (Meta Model API key from dev.meta.ai; `MUSE_API_KEY`
alias accepted) only in the Nexus 1 Render Environment. Nexus discovers
models from `GET https://api.meta.ai/v1/models`, shows a grouped **Muse**
section in the Fox/Nexus AI Default dropdown, and routes chat/streaming,
vision, and tool calling through Chat Completions. Select with
`muse:MODEL_ID`. Optional overrides: `MUSE_MODEL`, `MUSE_MODEL_FAST`,
`MUSE_MODEL_SMART`. `/health` shows `museConfigured` boolean only. Muse API
use is pay-as-you-go on the Meta Model API account.

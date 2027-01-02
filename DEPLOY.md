# Deploy Nexus 2.0 (free)

Current live service: https://nexus-2-0-xwhb.onrender.com
Health/pinger URL: https://nexus-2-0-xwhb.onrender.com/health

## 1. GitHub
1. Create a **private** repo (e.g. `nexus-2-0`).
2. Extract `nexus-2.0.zip`, open the folder, select everything **inside** it (including the `public` folder).
3. Repo → **Add file → Upload files** → drag everything in → **Commit changes**.

## 2. Render (manual free web service — not Blueprint)
1. Render → **+ New → Web Service** → connect the repo.
2. Language **Node**, branch `main`, build command `yarn install` (or leave default), start command `yarn start`.
3. Instance type: **Free ($0/month)**. If it asks to pay, stop — you picked the wrong option.
4. Before deploying, add environment variables (Environment section):
   - `NEXUS_PASSWORD` — 12+ characters, new, never posted in chat
   - `NEXUS_ADMIN_PASSWORD` — different, 12+ characters
   - `NEXUS_COMPANION_TOKEN` — 16+ characters, random
   - `GEMINI_API_KEY` — your Gemini key from Google AI Studio (type it only in Render Environment; never in GitHub/chat)
   - `OPENAI_API_KEY` — optional OpenAI key (type it only in Render Environment; never in GitHub/chat)
   - `MODEL_API_KEY` — optional Meta Muse key from dev.meta.ai (type it only in Render Environment; `MUSE_API_KEY` alias also works)
   - `GROQ_API_KEY` — optional Groq fallback key (console.groq.com/keys)
5. **Deploy web service.** The current live link is
   `https://nexus-2-0-xwhb.onrender.com`.
6. Check `https://nexus-2-0-xwhb.onrender.com/health` shows `"status":"ok"`.
7. Optional pinger: ping `https://nexus-2-0-xwhb.onrender.com/health`
   every 5–10 minutes to stop free sleep. Update any existing UptimeRobot
   monitor to this URL. Pinging uses your free monthly hours — check they
   cover it.

Railway works the same way: New Project → GitHub repo → add the same variables → deploy.
Don't ping a metered/credit host; it spends credit staying awake.

## 3. Google Sites embed
Insert → Embed → By URL, paste:
`https://nexus-2-0-xwhb.onrender.com/signin?v=1`
Publish, then test sign-in inside the published page (not just the editor preview).
If Google refuses, change the number (`?v=2`) and retry. Never put a password in the URL.

## Google Search Console after a domain move

The previous Render URL is dead, so its indexed property cannot carry over.
Add a new URL-prefix property for `https://nexus-2-0-xwhb.onrender.com/`,
verify it with the existing `google76e884337cf53be9.html` file already served
from `public/`, submit `https://nexus-2-0-xwhb.onrender.com/sitemap.xml`,
then URL Inspection → homepage → Request Indexing.

## 4. Computer control (optional)
See `COMPANION-SETUP.md`: Tools → Computer control → download
`nexus-companion.js` + `nexus-companion-setup.bat` to one folder on your PC,
double-click the setup, paste the `NEXUS_COMPANION_TOKEN` value only into that
window. AI steps require your approval in Tools. Emergency stop: close the
companion window or press Ctrl+C. Never disable antivirus.

## Limits, plainly
- Free host sleeps when idle (first visit can take ~1 minute) unless pinged; free hours/credit can run out
- Planning, code files and audit log are ephemeral on free hosts — they can reset on redeploy
- Computer control only works while your PC is on, logged in, and the companion is running
- Groq/image free tiers have daily limits

## Gemini models
With `GEMINI_API_KEY` set in Render, Nexus AI automatically discovers the
Gemini models available to that key and routes chat/streaming, embeddings,
image generation/editing, text-to-speech, vision, and video generation (when
the key has a supported video model) to the matching Gemini endpoint.
`GOOGLE_GENERATIVE_AI_API_KEY` is accepted as a fallback variable name.
Optional overrides: `GEMINI_MODEL`, `GEMINI_MODEL_FAST`, `GEMINI_MODEL_SMART`,
`GEMINI_EMBEDDING_MODEL`, `GEMINI_IMAGE_MODEL`, `GEMINI_TTS_MODEL`,
`GEMINI_VIDEO_MODEL`. Check `/health` for `"geminiConfigured":true` (boolean
only; the key is never shown). Developers/Admin can list discovered models.

## OpenAI models
With `OPENAI_API_KEY` set in Render, Nexus discovers OpenAI models for that
key and routes chat/streaming, embeddings, image generation/editing,
text-to-speech, transcription, vision, and video (only if a supported video
model is available to the key) to the matching OpenAI endpoint. Routing order
is Gemini, then OpenAI, then Groq/Ollama, unless a Developers API call names
`gemini:MODEL_ID` or `openai:MODEL_ID`. Optional overrides: `OPENAI_MODEL`,
`OPENAI_MODEL_FAST`, `OPENAI_MODEL_SMART`, `OPENAI_EMBEDDING_MODEL`,
`OPENAI_IMAGE_MODEL`, `OPENAI_TTS_MODEL`, `OPENAI_TRANSCRIBE_MODEL`,
`OPENAI_VIDEO_MODEL`. Check `/health` for `"openaiConfigured":true`
(boolean only; the key is never shown).

## Muse models
With `MODEL_API_KEY` set in Render, Nexus uses the official Meta Model API
(`https://api.meta.ai/v1`), discovers models from `GET /v1/models`, and routes
chat/streaming, vision, and tool calling through Chat Completions. Signed-in
users see a grouped **Muse** section in the Default dropdown and can select
`muse:MODEL_ID`; non-chat Muse models stay visible but disabled there.
Default routing is Gemini → OpenAI → Muse → Groq/Ollama, except tool-calling
requests prefer Muse when configured. Optional overrides: `MUSE_MODEL`,
`MUSE_MODEL_FAST`, `MUSE_MODEL_SMART`. Check `/health` for
`"museConfigured":true` (boolean only; the key is never shown). Muse API use
is pay-as-you-go on the Meta Model API account.

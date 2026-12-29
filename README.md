# Nexus 2.0

Live: https://nexus-2-0-xwhb.onrender.com

Fresh build. Search + AI + admin Tools + racing, in one Node app with **no npm dependencies**.

## Run locally
```powershell
$env:NEXUS_PASSWORD="a-long-password-here"
$env:NEXUS_ADMIN_PASSWORD="a-different-long-password"
$env:NEXUS_COMPANION_TOKEN="a-long-random-token-value"
$env:GROQ_API_KEY="your-groq-key"
npm.cmd start
```
Open http://localhost:3000

## Environment variables
| Name | Required | What |
|---|---|---|
| `NEXUS_PASSWORD` | yes | Site sign-in password, 12+ characters |
| `NEXUS_ADMIN_PASSWORD` | for Tools | Separate admin password, 12+ characters. Tools stay disabled until set |
| `NEXUS_COMPANION_TOKEN` | for computer control | 16+ characters. Same value typed into the Windows companion |
| `GROQ_API_KEY` | for AI | Free Groq key from console.groq.com/keys |
| `GROQ_MODEL` | no | Default `openai/gpt-oss-20b` |
| `GROQ_VISION_MODEL` | no | Groq vision model name, enables camera AI descriptions |
| `GROQ_WHISPER_MODEL` | no | Default `whisper-large-v3-turbo` |
| `OLLAMA_URL` / `OLLAMA_MODEL` | no | Local Ollama fallback if no Groq key |
| `PORT` | host sets it | Listen port |
| `NEXUS_DATA_DIR` | no | Where planning/code/audit data is stored |

Never put real passwords or keys in code, GitHub, or chat. Type them only in the host's environment settings.

## What's inside
- Dashboard, Google-style web/image/video/news/shopping search (Bing) with AI Overview — blue results open websites in the same tab like Google/Bing (optional Preview in Nexus viewer + reader fallback), small robots-aware Nexus crawler/index merged with multi-source results, streaming AI chat (Groq), 5K-capable racing game
- Admin Tools: writing/editing/summarizing, research with sources, code workspace + JS runner,
  image generation/editing, WebM video maker, text-to-speech + mic transcription,
  camera/upload vision, tasks/reminders/notes, txt/md/csv/json file analysis,
  Windows computer control via companion, audit log + monitoring
- Google Sites embeddable: no frame-blocking headers, cross-site session cookie on HTTPS

## Honest limits
- Free hosts sleep when idle and wake on visit; storage is ephemeral (planning/code/audit can reset on redeploy)
- Computer control needs your PC on, logged in, companion running
- AI/image/transcription use free tiers with daily limits; the free image service can be slow or down
- Code runner is timed/output-capped and admin-only, but not a perfect sandbox

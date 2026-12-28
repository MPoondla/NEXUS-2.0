# Deploy Nexus 2.0 (free)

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
   - `GROQ_API_KEY` — your Groq key (console.groq.com/keys)
5. **Deploy web service.** Your link looks like `https://nexus-2-0-xxxx.onrender.com`.
6. Check `https://YOUR-LINK/health` shows `"status":"ok"`.
7. Optional pinger: ping `https://YOUR-LINK/health` every 5–10 minutes to stop free sleep.
   Pinging uses your free monthly hours — check they cover it.

Railway works the same way: New Project → GitHub repo → add the same variables → deploy.
Don't ping a metered/credit host; it spends credit staying awake.

## 3. Google Sites embed
Insert → Embed → By URL, paste:
`https://YOUR-LINK/signin?v=1`
Publish, then test sign-in inside the published page (not just the editor preview).
If Google refuses, change the number (`?v=2`) and retry. Never put a password in the URL.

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

# Nexus 2.0 — what's new

Built from scratch. One app, no extra installs needed on the server.

## Included
- **New look** — dark dashboard with sidebar: Dashboard, Search, Nexus AI, Tools, Racing
- **Search** — web and images
- **Nexus AI** — streaming chat (Groq, free key), **voice input** (mic) + **speak replies** toggle
- **Dashboard widgets** — weather (any city), stocks (NVDA/KLAC + lookup, chart), show/hide widgets
- **Customize** — light/dark theme, accent colors, wallpaper gradients (saved in your browser)
- **Racing** — full-screen game, sharp up to 5K, keyboard + touch
- **Tools** (needs the separate admin password):
  - Writing, editing, summarizing
  - Research with source links
  - Coding workspace + run JavaScript
  - Image creation + image editing, video maker (WebM)
  - Voice: text-to-speech + record and transcribe
  - Camera help + image upload
  - Planning: tasks, reminders, notes
  - **Life:** calendar with events, habits tracker, expenses tracker, bookmarks, stock alerts
  - **Study:** flashcards with flip/quiz shuffle, translator, PDF summarizer, quiz maker
  - **Games hub:** racing + snake + memory match + reaction test
  - **Utilities:** calculator, unit converter, password generator, QR maker, pomodoro timer
  - Files/data: txt, md, csv, json analysis
  - **Automation:** scheduled reminders list, website-change checker
  - **Data:** profile name + role display, saved chats, backup export/import JSON
  - Computer control of your Windows PC (companion program)
  - Security: audit log, host/status monitoring (Render/Railway/Groq, uptime)

## What you must do to deploy
1. Extract the zip. Upload everything **inside** it to a new private GitHub repo.
2. Render → New Web Service → pick the repo → **Free** plan.
3. Add these variables in Render (type values only there, never in chat):
   `NEXUS_PASSWORD`, `NEXUS_ADMIN_PASSWORD`, `NEXUS_COMPANION_TOKEN`, `GROQ_API_KEY`
4. Deploy. Open your new link, sign in, open Tools, unlock with the admin password.
5. Google Sites embed: `https://YOUR-LINK/signin?v=1`, publish, test sign-in inside it.

## More updates you can add next
- News headlines panel, more racing tracks/levels + leaderboard
- AI memory (remembers your preferences), full voice conversation
- PDF merge/split, spreadsheet editor, email helper (needs account connection)
- Custom domain (costs money), persistent database (data survives redeploys)
- Installable phone app (PWA), full multi-user accounts (needs database)
- Daily automation summaries sent to you

## Honest limits
- Free hosting sleeps when idle; a pinger on `/health` keeps it awake within free hours
- Tasks/calendar/code/audit data can reset when the free host redeploys — use backup export
- Computer control needs your PC on with the companion running
- AI, image, stock and weather data use free services with limits; stocks are delayed daily data
- Scheduled reminders and website checks only run while the server is awake
- One shared site password + admin password; no separate user accounts yet

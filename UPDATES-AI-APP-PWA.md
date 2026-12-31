# Nexus AI full-screen app + downloadable PWA (2026-12-31)

- Nexus AI opens full-screen at `/ai`: navy Nexus sidebar (New chat, Library,
  Images, Scheduled, Notebooks, All chats, Settings), "Where should we
  start?", composer with + menu, @ connectors/skills, model picker
  (Default/Gemini/OpenAI/Muse/Groq, signed-in), mic, Chat/Task toggle,
  suggestions. Streaming, memory, files, voice in/out, saved chats,
  notebooks and scheduled prompts (local browser storage).
- Downloadable/installable Nexus: manifest (standalone, shortcuts to
  Nexus AI/Search/Stocks), icons incl. maskable, service worker precaches
  the app shell (/, /ai, /download, /offline) with offline fallback,
  install buttons (Get app) + `/download` page with per-device steps and
  downloadable desktop shortcuts. AI answers/search/maps/stocks still
  need internet; the shell and saved chats/notebooks work offline.
- Homepage is search only: Discover/Explore/Watch/Dashboard/Stocks open as
  full-screen apps, Nexus AI opens /ai; no bottom homepage sections.
- No Quantum, no Facility, no games or fun/irrelevant apps displayed in
  launcher/homepage/AI sidebar/search suggestions; homepage entry points
  disabled. Logo changer removed from display.
- Cursor sparkle trail kept (cursor-fx.js), reduced-motion respected.

Upload: root files -> NEXUS-2.0/upload/main, contents of public/ ->
NEXUS-2.0/upload/main/public. Commit each, wait for Render, Ctrl+Shift+R.
- Developers removed from homepage nav/footer display.
- Clicking the Nexus 26 → 27 doodle opens an AI results/about panel
  (live Nexus AI overview of New Year 2027 + Nexus) with related
  searches/topics and Ask Nexus AI.
- Cursor sparkle trail kept on purpose (not removed).

# Nexus AI works + PWA install detection

- Live check 2026-12-31: guest Default streamed via Gemini; signed-in catalog showed Gemini/OpenAI/Muse/Groq. Explicit OpenAI hit quota and Muse/Groq errored, so a selected model that fails before answering now falls back to Default with a visible notice instead of a dead error.
- Streaming delta arrays handled; Groq errors are clear/safe.
- Images: Gemini image first, Pollinations free service second (waits out its 402/429 pacing once), OpenAI last. Provider shown in UI.
- Voice: browser speech recognition, recorded-audio transcription fallback (`/api/ai/transcribe`: Gemini, Groq Whisper, OpenAI), spoken replies via browser TTS or `/api/ai/speech` fallback.
- PWA: stale installed flag cleared when `getInstalledRelatedApps()` returns empty or `beforeinstallprompt` fires (uninstall proof). Button reads Install again; re-detects on focus/pageshow/visibility/every minute. Installed still reads Open app / Installed ✓.

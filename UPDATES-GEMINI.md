# Gemini + OpenAI models in Nexus 2

Add `GEMINI_API_KEY` in Render Environment only. Never put the key in GitHub,
chat, or Nexus pages. `GOOGLE_GENERATIVE_AI_API_KEY` also works.

- Nexus AI discovers Gemini models for the configured key dynamically.
- Chat and streaming route to Gemini first, then Groq/Ollama fallback.
- Developers API: `GET /api/v1/models`, `POST /api/v1/chat` with
  `model: "gemini:MODEL_ID"`, `POST /api/v1/embeddings`,
  `POST /api/v1/images`, `POST /api/v1/audio/speech`,
  `POST /api/v1/videos` + status/download polling.
- Admin: `GET /api/admin/gemini/models` after admin unlock.
- Health shows only `geminiConfigured: true/false`.
- Public Nexus AI remains one assistant, no public model picker.
- Unsupported/unavailable models return honest errors; no fake output.

## OpenAI
Add `OPENAI_API_KEY` in Render Environment only. Nexus discovers OpenAI
models dynamically and routes chat/streaming, embeddings, images,
text-to-speech, transcription, vision, and video where the key has a
supported model. Developers can name `openai:MODEL_ID`; admin can list models
at `GET /api/admin/openai/models`. Health shows only
`openaiConfigured: true/false`.

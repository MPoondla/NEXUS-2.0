# Nexus AI model dropdown

The full-width **Default** dropdown at the top of Nexus AI is now the model
picker. It is still one Nexus AI assistant; Default lets Nexus choose.

- Signed-in users load `GET /api/ai/models` and see grouped models:
  **Default**, **Gemini**, **OpenAI**, and **Groq**.
- Gemini and OpenAI lists are discovered dynamically from the configured
  `GEMINI_API_KEY` / `OPENAI_API_KEY`, so models newly available to those keys
  appear without a code change. Use **↻ Models** to force a refresh.
- Every accessible Gemini/OpenAI model is shown. Chat models are selectable;
  image, audio, embedding, video and other non-chat models stay visible but
  disabled in this chat dropdown.
- Groq shows the configured fast/standard/smart chat models from
  `GROQ_MODEL_FAST`, `GROQ_MODEL`, and `GROQ_MODEL_SMART`.
- Picking a model sends exactly `gemini:MODEL`, `openai:MODEL`, or
  `groq:MODEL` to `/api/ai` and bypasses Mega/Super ensemble routing for that
  reply. Fox uses the same saved selection.
- Guests see **Default only**. The server strips any model a guest tries to
  force, so guests cannot burn a chosen expensive model.
- Keys stay only in Render Environment. Never put them in GitHub, chat, or
  Nexus pages.

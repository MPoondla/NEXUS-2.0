# Nexus 1 Muse API update

- Official Meta Model API support via `MODEL_API_KEY` in Nexus 1 Render Environment (`MUSE_API_KEY` alias).
- Dynamic model discovery from `GET https://api.meta.ai/v1/models`.
- Grouped **Muse** models in the Fox/Nexus AI Default dropdown; select with `muse:MODEL_ID`.
- Chat, streaming, vision, and tool calling through Chat Completions.
- Health/admin/developer status expose `museConfigured` boolean only. No keys in code.
- Default fallback: Gemini → OpenAI → Muse → Groq/Ollama; tool requests prefer Muse when configured.

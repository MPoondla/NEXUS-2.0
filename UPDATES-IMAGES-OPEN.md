# Image creation open — no admin password (2026-12-31)

- Nexus AI → Images now works for guests and signed-in users with no
  admin unlock. The admin password box was removed from the Images page.
- `/api/image` moved out of the admin-gated paths and onto the guest
  allowlist. Admin tools (code, computer control, companion, keys,
  backup, etc.) stay admin-gated exactly as before.
- Abuse guard: guests 6 images/min and 30/hour per address; signed-in
  20/min and 120/hour; one in-flight image per address, three total;
  spam prompts rejected; 6 MB size cap; 429 + Retry-After when limited.
- Keys stay server-side: this route uses the free image service, so
  guests cannot spend the owner's paid Gemini/OpenAI quota. No key is
  ever sent to the browser. If the free service fails, Nexus says so
  honestly and asks to retry in a minute.

Upload: root files -> NEXUS-2.0/upload/main, contents of public/ ->
NEXUS-2.0/upload/main/public. Commit each, wait for Render, Ctrl+Shift+R.
This server.js is the newest — do not upload older patches after it.

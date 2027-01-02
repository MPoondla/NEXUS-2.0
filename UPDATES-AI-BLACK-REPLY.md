# Nexus AI replies black text — Jan 2, 2027

Murali's correction, exact rule:

- **AI replies: BLACK text** on a light (white) bubble, so they are
  readable — dark-blue links, black inline code, light code blocks
  with black code, dark meta, light Copy/Retry buttons.
- **Your sent bubble:** light background, **black** text (unchanged).
- **Typing in the box: WHITE text** on the dark navy composer, white
  caret, light placeholder — you can see what you have typed. Same
  for the homepage/split AI inputs (`#aiInput`, `#splitAiIn`), now
  dark navy with white text to match.

Applied to both AI surfaces: full-screen `/ai` (`.nxai-msg.ai`) and
homepage/split AI chat (`.bubble.ai`), as the final word in
`public/ai-app.css` and `public/nexus-identity.css`.

## Upload
Extract the patch. Root file (this note) → repo `main`.
Contents of `public` (not the folder) → `public`. Commit, wait for
Render, Ctrl+Shift+R / reopen the installed app. Upload this on top
of the white-AI/models + contrast patches; never an older patch
after it. (Or upload the all-updates zip instead — it has everything.)

## Honest limit
No real browser/iPhone in the build VM: contrast was audited in code
(colour pairs + load order) and the app booted locally. After deploy,
check an AI reply (black text) and typed text (white) on your phone.

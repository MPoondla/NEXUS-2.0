# App Builder fix — never blank, builds anything (2026-12-28)

Files changed: `public/flagship-mind.js`, `public/flagship-mind.css` only.
(Companion server change, separate agent: `/api/flagship/ai-json` maxTokens cap
raised to 6000 + returns `finishReason`; client now requests `maxTokens: 5000`
and treats `finishReason === "length"` as truncated.)

## Root cause of the blank "car game"
- AI request capped at 2500 tokens; a reasoning model could spend it all
  thinking, returning empty/truncated HTML.
- `extractAppCode` handled one closed fence only; JSON-wrapped, multi-fence,
  unclosed-fence and prose-wrapped replies failed or passed through broken.
- No JS syntax validation and no in-app error catcher: one syntax/runtime
  error (or `localStorage`, blocked in the sandbox) = silent blank iframe.
- Fallback templates existed only for pomodoro/tip/dice; anything else
  (e.g. "car game") was error-only with no app.
- Saved apps stored whatever code resulted, with no description, and reopen
  rendered it unchecked — corrupt code reopened blank forever.

## Fix
- Robust extract: JSON `{code/html/…}`, multiple/unclosed fences (largest),
  prose around code, fragment wrapping, truncated repair (closes
  style/script/head/body/html, drops partial tags/unclosed comments).
- Validation: inline JS parse-checked with `new Function` (parse only),
  empty-body detection, blocked-API detection (localStorage/fetch/parent).
  On empty/truncated/syntax-bad: ONE AI repair retry (code + errors sent),
  then a keyword-matched template. Mock/offline skips straight to template.
- Safety net injected into every rendered doc: dark base styles, friendly
  `window.onerror`/`unhandledrejection` banner inside the app, placeholder
  heading if body is empty. Idempotent.
- 28 working templates: car game (canvas racer, arrows+touch+drag, drift,
  score/speed/best, crash/restart), snake, platformer, space shooter,
  memory, clicker, flashcards, quiz, photo filter (file→canvas), piano,
  drawing pad, weather (labeled demo data), dashboard, chart maker,
  landing page, gravity simulation, rule-based chatbot, calendar, form,
  habit tracker, todo, notes, converter, tip, calculator, pomodoro, dice,
  + generic interactive shell for anything else. Honest AI vs Template badge.
- Saved apps store `desc` + `source`; reopen validates and rebuilds
  blank/corrupt saves from the matched template, says "rebuilt", and
  persists the rebuilt doc. Quota shedding keeps the newest app; stored
  code is always the sanitized full doc with safety net.
- UI: 18-chip one-click remix gallery (AI first, template-backed), starter
  picker for all 28 templates, loading progress steps, Preview/Code tabs,
  Run again, 🔧 Fix it (AI repair), ✏️ Edit with AI (modify existing app;
  failure keeps current app), fullscreen, share link (app encoded in URL
  hash ≤6 KB payload, else copies code; `#app=` links open validated),
  save/copy/download. Sandbox `allow-scripts` + CSP unchanged.
- Honest limits line in UI: browser mini-apps only — no native phone apps,
  no real backend/database, no payments.
- Strong system prompt covering games/tools/dashboards/landing/simulations/
  chatbots/charts/forms/calendars/flashcards: single file, no network,
  mobile+desktop, dark, close all tags, under 30 KB.

## Known limit
`flagship-core.js` `FS.aiJson` clips the user prompt to 8000 chars, so
Fix/Edit send at most ~6.5 KB of existing code; larger apps may fail repair
and fall back (template for Fix, unchanged app for Edit) rather than blank.

## Tests
`node --check public/flagship-mind.js` OK. `/tmp/test-microapps.js` harness
(stubs FS/browser, loads the real file): 290 assertions pass — 28 templates
build non-blank docs whose JS parses and validates (incl. safety-injected),
30 keyword-matching cases across categories, 16 simulated AI outputs
(plain/fenced/multi-fence/unclosed/JSON/prose/fragment/truncated/empty/
syntax-error/empty-body/localStorage/mock) each yielding a non-blank valid
doc, corrupt saved apps rebuilding (blank car game → canvas car template),
sanitizer stripping external resources. Not browser-tested; no zip, no deploy.

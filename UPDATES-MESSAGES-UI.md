# Nexus Messages UI fix (2026-12-31)
- Root cause of unstyled page: live /messages.css returned 404 (file missing
  from uploaded public/ contents) while messages.html/messages.js loaded.
- Fix: full stylesheet is now inlined into messages.html AND shipped as
  public/messages.css, so Messages can never render unstyled again.
- New look (phone style): clean white, Nexus header, grey incoming bubbles,
  blue gradient outgoing bubbles, bottom Message bar with + / emoji / send.
- Service worker cache bumped to nexus-20261231-messages-ui.

# Nexus27 tidy pass (Dec 31, 2026)

- Wordmark capitalized: **Nexus** with the gold 26 -> 27 doodle (Nexus27),
  top-left brand and Nexus Watch too.
- Top-right rearranged into one neat row: Why Nexus, Developers, the
  9-dot launcher and the account avatar, all aligned at the same height.
- Moving cursor thing removed: normal cursor only — no trail, spark,
  glow or card-tilt effects on the clean homepage.
- Nexus Maps auto-requests location when it opens (and when reopened).
  Fixed the server Permissions-Policy header, which previously blocked
  geolocation entirely (`geolocation=()` -> `geolocation=(self)`), so the
  browser location prompt can actually appear.
- Clean relevant homepage, app windows, no games and no Facility display
  are preserved.

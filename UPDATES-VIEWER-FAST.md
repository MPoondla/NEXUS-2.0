# Viewer speed fix (Dec 30, 2026)
- Official embeds (YouTube etc.) return instantly, no watch-page fetch.
- Reader fetch: 6s total deadline incl. body download (was 10s per hop, body untimed), 800KB cap, non-HTML early exit, gzip/br, DNS cache, in-flight dedupe, 30-min cache, 60s negative cache.
- Viewer: loading progress + elapsed + Open same tab immediately, 9s client abort, session cache, embed never reloads.
- Story removed, blue N logo, no registered symbol (cumulative).

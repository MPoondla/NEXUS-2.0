# Nexus Watch actually works (2026-12-31)

- Video search now returns real playable YouTube watch videos first
  (title, channel, duration, views, thumbnail) instead of channel/article
  pages that cannot embed. Categories use the same playable search.
- Clicking a video plays it in the preview player and queues the next
  playable videos into Up next. Playlist dedupes instead of growing
  duplicates; Clear clears everything including local files.
- Paste link accepts YouTube/Vimeo/MP4/MP3, bare youtube.com/... links,
  and Nexus-relative links (the Nexus film card now plays). Local
  video/audio/image files play; unsupported files get a clear message.
- Errors never blank: bad YouTube/Vimeo id, unplayable file, broken
  image, empty/failed search all show a message plus the Nexus film.
- Fullscreen targets the playing video/frame first, stage as fallback.
- Basics rechecked: homepage, /ai, Maps geocode, /stocks, robots,
  sitemap, manifest/service worker all return 200.

Upload: root files -> NEXUS-2.0/upload/main, contents of public/ ->
NEXUS-2.0/upload/main/public. Commit each, wait for Render, Ctrl+Shift+R.

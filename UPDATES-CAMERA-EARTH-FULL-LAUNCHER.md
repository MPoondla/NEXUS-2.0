# Nexus 2.0 — Camera on, accurate Earth, full app launcher (Dec 31, 2026)

## Camera on during a call (FaceTime-style)
- Pressing **Camera on** in a voice call now requests camera permission,
  shows your local preview, and sends video to the other side / group.
- Voice calls pre-negotiate a video channel, so turning the camera on is a
  track swap with no renegotiation; older peers fall back to add-track +
  renegotiation offer/answer with glare handling.
- Camera off stops and removes the track (not just a black frame); pressing
  Camera on again re-acquires it. Repeat toggling works.
- Clear errors for blocked permission, no camera, and camera busy.
- Long-range adaptive quality, STUN/TURN, ICE restart budget unchanged.

## Earth accuracy
- Fixed fragment-shader latitude distortion: the interpolated sphere vector
  is normalized before latitude/longitude/grid/sun maths, so texture,
  markers, labels and the day/night terminator line up.
- Denser sphere mesh (96x144). Marker pin tip / GPS centre now sits exactly
  on the coordinate; the label no longer shifts the pin when it appears.
- Coordinate tests pass for known cities, antipodes, equator/prime
  meridian, both poles and the date line (round-trip error ~1e-15).

## Full launcher (9-dot widget apps)
- 53 unique Nexus apps in Your favorites + All apps, organized by category
  with search. Each app appears once; favorites are references, saved
  favorites migrate (Chat→Messages, YouTube→Watch, Drive→Files,
  Finance→Stocks, Play→Store, Explore→Discover, API→Code) and dedupe.
- Pencil customize: pin/unpin, arrows, mouse drag and iPhone touch drag,
  persisted in the browser.
- Existing Nexus apps open as before (Messages, Watch, Nexus AI, Maps,
  Earth, News, Search, Weather, Calendar, Dashboard, Discover, Stocks,
  Files). New honest local mini-apps: Account, Mail drafts, Translate,
  Photos, Browser, Contacts, Docs, Sheets, Slides, Vids, Forms, Keep,
  Meet hub, Sites, Tasks, Notebook, Storage, Code, App Builder, Play
  Store, Music, TV, Shopping, Books, Arts & Culture, Podcasts, Travel,
  Wallet, Passwords (WebCrypto AES-GCM vault — plaintext never stored;
  master-password loss means the vault cannot be opened), Ad Center,
  Extensions/Themes, Classroom, Business Profile, Ads planner, Analytics
  (local app-open counts), Merchant, Search Console (live SEO-file checks),
  Blogger, Cloud Search. Admin opens the admin-gated tools.
- Mini-app data is browser-local unless a card says otherwise. No Stripe,
  no fake external services.
- iPhone: 48px 9-dot button always visible inside safe areas, launcher
  opens as a full-screen sheet, 4-column grid, no horizontal overflow.

## Upload
1. Extract the patch zip.
2. Upload root files (`server.js`, this file) to
   https://github.com/MPoondla/NEXUS-2.0/upload/main
3. Open the extracted `public` folder, select its **contents** (not the
   folder), upload to https://github.com/MPoondla/NEXUS-2.0/upload/main/public
4. Commit, wait for Render, then Ctrl+Shift+R / reopen the installed app.
Do not upload older patches or an older `server.js` after this one.

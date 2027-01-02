# Nexus search bars fix — Jan 2, 2027

## What was wrong (Watch screenshot)
The identity layer (`nexus-identity.css`) painted the Nexus Watch search
pill white, but the typed text, placeholder and search button stayed
white — invisible text, an invisible button segment past the clear ×,
and a pill running edge to edge with the brand clipped.

## Fix
- New `public/search-bars.css`, loaded after `nexus-identity.css` on all
  23 pages that use the identity layer. Watch/AI/Messages bars removed
  from the identity white-pill rule and themed properly instead.
- **Watch:** white pill, navy 16px text, visible gradient search button
  (54px) at the right end, clear × inside before the button, pill capped
  at 680px and centered; on ≤700px the search wraps to its own full row
  under brand + Add, so nothing clips. Paste-a-link row shrinks/wraps.
- **AI:** chat search back to dark glass with white text (was white-on-
  white too); composer textarea and model picker shrink, 16px.
- **Messages:** no more double pill (wrapper + input); search inputs
  full-width, 16px, 48px tall.
- **Earth/Maps:** search shrinks (`min-width:0`, cap 640px), wraps to a
  full row ≤700px; route fields 16px.
- **Homepage/results:** pill capped at min(760px, 100vw−24px), input and
  select shrink, 44px touch buttons on coarse pointers, big logo kept.
- **Launcher/widgets:** launcher search 48px/16px; mini/pro/media/
  business/agent search inputs lose rigid min-widths (180/160/140px),
  shrink and wrap, 16px (no iOS zoom).
- **Store/viewer/tools/thought map/sign-in/stocks:** searchbox shrinks
  and wraps full-row ≤820px with a 44px clear button; viewer address,
  tools and thought-map inputs shrink at 16px; sign-in card/input fit
  small phones; Stocks switcher buttons wrap at 44px.
- Native search clear × styled (20px, margin, visible on light/dark).
- Service worker cache bumped; `search-bars.css` added to app shell.

## Upload
Extract the patch. Root file → repo `main`. Contents of `public`
(not the folder) → `public`. Commit, wait for Render, Ctrl+Shift+R /
reopen the installed app. Never upload an older patch/`server.js` after.

## Honest limit
No real browser/iPhone in the build VM: checked by CSS audit + local
server boot. Confirm on phone after deploy: Watch pill text/button,
search on its own row, AI chat search, Messages search.

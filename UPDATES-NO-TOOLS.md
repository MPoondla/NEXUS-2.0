# No Tools displayed

- Tools removed from Nexus display: top-nav link, 9-dot launcher tile (including saved favorites), featured strip, Explore card, About dialog, search-tabs button, Ctrl+K palette entry, mega dock action, and the dashboard "Tools admin / Admin password set" status card (removed entirely).
- Runtime sweeps in `widget-apps.js`, `app-windows.js`, and `clean-home.js` also remove any injected `a[href="/tools"]`, `#gToolsBtn`, or Tools tile/favorite, so old cached markup cannot bring it back.
- Links that used to point at `/tools` now go to the open feature instead: Make/Create an image → `/ai?view=images`, Files → `/ai?view=library`, Calendar → `/ai?view=scheduled`. "Workspace tools" is renamed "Workspace".
- The direct `/tools` route is unchanged and stays secure: guests are redirected to sign-in, and the page itself still requires the separate admin unlock (`NEXUS_ADMIN_PASSWORD` in Render Environment) before code/computer-control tools work. Nothing was deleted on Render; keep the admin password variable.
- Service worker bumped to `nexus-20261231-no-tools`; homepage scripts cache-busted so the installed app updates after deploy.

# Big Nexus logo in search pill (Jan 2, 2027)

- Nexus N-orbit logo is now big inside the right end of the
  "Search the web" pill on the homepage/search results:
  56px desktop, 50px tablet/phone, 46px small phone,
  filling the pill height. Transparent round submit button,
  hover/active/focus states, reduced-motion respected.
- Header Nexus brand logo slightly larger (34px) to match.
- Distinct Nexus logo only — not a Bing/Google copy.
- Cache bump: `nexus-identity.css?v=20270102-big-logo`,
  service worker `nexus-20270102-big-logo`.

Upload: root file to NEXUS-2.0 `main`; contents of `public/`
to `public`. Never upload an older patch/server.js after this.

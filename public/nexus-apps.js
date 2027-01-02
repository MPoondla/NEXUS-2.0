/* Nexus app registry — one definition per launcher/widget app.
   Favorites reference these IDs; they never create duplicate definitions.
   Original Nexus names/icons. Mini-apps are honest local tools unless a
   card explicitly opens an existing Nexus service or web search. */
(function () {
  "use strict";
  var GLYPH = {
    user:'<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.4-3.6 4-5.2 7-5.2s5.6 1.6 7 5.2"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5.3 5.3"/>',
    map:'<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/><circle cx="12" cy="11" r="2"/>',
    play:'<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="#fff" stroke="none"/>',
    spark:'<path d="M11 3l1.7 5.3L18 10l-5.3 1.7L11 17l-1.7-5.3L4 10l5.3-1.7z" fill="#fff" stroke="none"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#bfe9ff" stroke="none"/>',
    news:'<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2M7 9h7M7 13h7M7 17h4"/>',
    mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.6"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8" cy="14" r="1" fill="#fff" stroke="none"/><circle cx="12" cy="14" r="1" fill="#fff" stroke="none"/><circle cx="16" cy="17" r="1" fill="#ffe9a8" stroke="none"/>',
    globe:'<circle cx="12" cy="12" r="8.6"/><ellipse cx="12" cy="12" rx="4" ry="8.6"/><path d="M3.6 9.2h16.8M3.6 14.8h16.8"/>',
    photo:'<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m5 18 5-5 3 3 2.5-2.5L20 18"/>',
    compass:'<circle cx="12" cy="12" r="8.8"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z" fill="#fff" stroke="none"/>',
    contacts:'<rect x="5" y="3.5" width="14" height="17" rx="3"/><circle cx="12" cy="10" r="2.6"/><path d="M8.5 17c.8-1.8 2-2.6 3.5-2.6s2.7.8 3.5 2.6"/>',
    folder:'<path d="M3 7.2A2.2 2.2 0 0 1 5.2 5h3.6l2.2 2.2h7.8A2.2 2.2 0 0 1 21 9.4v8.4a2.2 2.2 0 0 1-2.2 2.2H5.2A2.2 2.2 0 0 1 3 17.8z"/><path d="M3 10.4h18"/>',
    doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    sheet:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M4 14h16M9.3 4v16M14.7 4v16"/>',
    slides:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v3M8.5 21h7M7 12l3-3 2.5 2L16 7.5"/>',
    film:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    form:'<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="m8.5 9 1.2 1.2L12 7.8M14 9h2M8.5 14l1.2 1.2L12 12.8M14 14h2M8.5 18h7"/>',
    note:'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h4"/>',
    video:'<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10.5 5-3v9l-5-3z"/>',
    chat:'<path d="M20.5 11.8a8.3 8.3 0 0 1-12.2 7.3L3.6 20.4l1.5-4.4a8.3 8.3 0 1 1 15.4-4.2z"/><path d="M8.3 11.8h.01M12 11.8h.01M15.7 11.8h.01" stroke-width="2.6"/>',
    site:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 8h18M6 6h.01M9 6h.01"/>',
    task:'<circle cx="12" cy="12" r="8.6"/><path d="m8.5 12.2 2.4 2.4 4.8-5.2"/>',
    book:'<path d="M5 4h13a1 1 0 0 1 1 1v15H6a2 2 0 0 1-2-2z"/><path d="M4 18a2 2 0 0 1 2-2h13M8 8h7"/>',
    cloud:'<path d="M7 18h10.5a4 4 0 0 0 .7-7.9A6 6 0 0 0 6.6 12 3.4 3.4 0 0 0 7 18z"/>',
    code:'<path d="m8 8-4.5 4L8 16M16 8l4.5 4L16 16"/><path d="M13.4 5.2l-2.8 13.6"/>',
    blocks:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><path d="M16.5 13v7M13 16.5h7"/>',
    store:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M8.5 8a3.5 3.5 0 0 1 7 0"/>',
    music:'<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
    tv:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="m8 3 4 3 4-3M10 10l5 2.5-5 2.5z" fill="#fff" stroke="none"/>',
    bag:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M8.5 11a3.5 3.5 0 0 1 7 0"/>',
    art:'<circle cx="12" cy="12" r="8.6"/><circle cx="8.5" cy="10" r="1.2" fill="#fff" stroke="none"/><circle cx="12" cy="7.8" r="1.2" fill="#ffe9a8" stroke="none"/><circle cx="15.5" cy="10.5" r="1.2" fill="#bfe9ff" stroke="none"/><path d="M12 20.6c-1.8-2 .6-3.4 2.4-3.6"/>',
    mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    plane:'<path d="M3 11.5 21 4l-5.5 17-3.7-7.2z"/><path d="m11.8 13.8 3-4.3"/>',
    chart:'<path d="M4 19.5V4.5M4 19.5h16.5"/><path d="m6.4 15.2 3.4-3.9 2.9 2.4L17.8 7"/><path d="M14.2 7h3.6v3.6"/>',
    wallet:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16.5 15h.01" stroke-width="2.6"/>',
    lock:'<rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/><circle cx="12" cy="15" r="1.4" fill="#fff" stroke="none"/>',
    earth:'<circle cx="12" cy="11.4" r="7.8"/><ellipse cx="12" cy="11.4" rx="3.6" ry="7.8"/><path d="M4.5 8.6h15M4.5 14.2h15"/><path d="M2.4 19.6c3.6 2.3 15.6 2.3 19.2-2.4" stroke="#5eead4"/>',
    target:'<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.3" fill="#fff" stroke="none"/>',
    puzzle:'<path d="M9 4h6v3a2.5 2.5 0 1 0 3 2.4V13h3v6h-6v-3a2.5 2.5 0 1 0-2.4 3H9v-6H6V7h3z"/>',
    school:'<path d="m3 9 9-4 9 4-9 4z"/><path d="M7 11v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5M21 9v6"/>',
    brief:'<rect x="3.5" y="7" width="17" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3.5 12h17"/>',
    mega:'<path d="m4 11 13-5v12L4 13z"/><path d="M7 13v5a2 2 0 0 0 4 0v-3.6M20 9.5a3.5 3.5 0 0 1 0 5"/>',
    bars:'<path d="M5 20V10M10 20V4M15 20v-8M20 20V7"/>',
    shop:'<path d="M4 10 5.5 4h13L20 10a3.2 3.2 0 0 1-6.4 0 3.2 3.2 0 0 1-6.4 0A3.2 3.2 0 0 1 4 10z"/><path d="M6 13v7h12v-7M9.5 20v-4h5v4"/>',
    seo:'<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5.3 5.3M7.5 13v-3M10.5 13V8M13.5 13V9.5"/>',
    pen:'<path d="M17 3a2.8 2.8 0 1 1 4 4L8 20l-5 1 1-5z"/><path d="m14.5 5.5 4 4"/>',
    shield:'<path d="M12 3 5 5.5v5c0 4.7 3 8.4 7 10.5 4-2.1 7-5.8 7-10.5v-5z"/><path d="m9 12 2 2 4-4.5"/>',
    grid:'<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.2"/><rect x="13" y="3.5" width="7.5" height="4.5" rx="2.2"/><rect x="13" y="10" width="7.5" height="10.5" rx="2.2"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2.2"/>',
    sun:'<circle cx="9" cy="9" r="3.2" fill="#ffe9a8" stroke="none"/><path d="M9 2.5v1.6M2.8 9h1.6M4.6 4.6l1.1 1.1M13.4 4.6l-1.1 1.1"/><path d="M9.8 20.2h8.7a3.6 3.6 0 0 0 .6-7.1A5.1 5.1 0 0 0 9.4 14a3.3 3.3 0 0 0 .4 6.2z" fill="#fff" stroke="none"/>'
  };
  /* id, title, subtitle, category, colors, glyph, kind, aliases */
  var RAW = [
    ["account","Account","Your Nexus","Essentials","#6d4bd8","#2f7df6","user","mini","profile sign in settings"],
    ["search","Search","Search the web","Essentials","#2f7df6","#38c6d8","search","search","web find"],
    ["messages","Messages","Chat · text & call","Essentials","#12a150","#2f7df6","chat","frame:/messages","chat text call facetime"],
    ["ai","Nexus AI","Ask anything","Essentials","#6d4bd8","#38c6d8","spark","ai","gemini assistant"],
    ["nexusagent","Nexus Agent","Agent projects & tasks","Essentials","#141a3c","#6d4bd8","blocks","mini","agent tasks code workspace"],
    ["maps","Maps","Places & routes","Essentials","#12a150","#37c978","map","maps","directions gps"],
    ["earth","Earth","3D globe","Essentials","#2563eb","#0e9f8a","earth","earth","globe satellite"],
    ["media","Watch","Video & music","Essentials","#ff4d6d","#6d4bd8","play","section:media","youtube video"],
    ["news","News","Top stories","Essentials","#e8542f","#f59e0b","news","news","headlines"],
    ["mail","Mail","Drafts & inbox tools","Essentials","#2563eb","#06b6d4","mail","mini","gmail email"],
    ["calendar","Calendar","Plan ahead","Essentials","#e8542f","#ff4d6d","cal","calendar","schedule events"],
    ["translate","Translate","Languages","Essentials","#2563eb","#7c3aed","globe","mini","language"],
    ["photos","Photos","Your pictures","Essentials","#f59e0b","#ff4d6d","photo","mini","images gallery"],
    ["browser","Browser","Web in Nexus","Essentials","#0ea5e9","#2563eb","compass","mini","chrome web"],
    ["contacts","Contacts","People","Essentials","#0e9f8a","#2563eb","contacts","mini","people address book"],
    ["weather","Weather","Forecast","Essentials","#2b9fd8","#f5b921","sun","weather","forecast"],
    ["discover","Discover","For you","Essentials","#f59e0b","#ff4d6d","compass","section:discover","explore for you"],
    ["dashboard","Dashboard","Your widgets","Essentials","#2f7df6","#6d4bd8","grid","section:dashboard","widgets home"],
    ["files","Drive","Files & library","Create & work","#f5b921","#f59e0b","folder","frame:/ai?view=library","drive files storage"],
    ["docs","Docs","Write documents","Create & work","#2563eb","#38c6d8","doc","mini","document word"],
    ["sheets","Sheets","Spreadsheets","Create & work","#0b7a5c","#12c48b","sheet","mini","spreadsheet excel"],
    ["slides","Slides","Presentations","Create & work","#f59e0b","#e8542f","slides","mini","presentation powerpoint"],
    ["vids","Vids","Video creator","Create & work","#7c3aed","#ff4d6d","film","mini","video editor creator"],
    ["forms","Forms","Surveys & quizzes","Create & work","#6d4bd8","#2563eb","form","mini","survey quiz"],
    ["keep","Keep","Notes & lists","Create & work","#f5b921","#f59e0b","note","mini","notes memo"],
    ["meet","Meet","Video calls","Create & work","#0e9f8a","#2563eb","video","mini","facetime video call meeting"],
    ["sites","Sites","Website builder","Create & work","#2563eb","#6d4bd8","site","mini","website builder"],
    ["tasks","Tasks","To-do lists","Create & work","#2563eb","#0e9f8a","task","mini","todo checklist"],
    ["notebook","Notebook","AI research notes","Create & work","#334155","#6d4bd8","book","mini","notebooklm research"],
    ["storage","Storage","Space & backups","Create & work","#0ea5e9","#6d4bd8","cloud","mini","one cloud backup"],
    ["code","Code","Scripts & API","Create & work","#334155","#6d4bd8","code","mini","apps script developers api"],
    ["appbuilder","App Builder","Build mini apps","Create & work","#7c3aed","#2563eb","blocks","mini","appsheet no code"],
    ["store","Play Store","Free Nexus apps","Media & life","#0e9f8a","#38c6d8","store","mini","play apps store"],
    ["throttle","Nexus Throttle","Highway traffic game","Media & life","#141a3c","#ff4d6d","play","mini","game racing motorcycle police chase"],
    ["music","Music","Songs & playlists","Media & life","#ff4d6d","#7c3aed","music","mini","youtube music"],
    ["tv","TV","Shows & live","Media & life","#141a3c","#2563eb","tv","mini","youtube tv shows"],
    ["shopping","Shopping","Compare & find","Media & life","#2563eb","#0e9f8a","bag","mini","shop products"],
    ["books","Books","Read & discover","Media & life","#2563eb","#7c3aed","book","mini","ebooks reading"],
    ["arts","Arts & Culture","Museums & art","Media & life","#e8542f","#7c3aed","art","mini","museum culture"],
    ["podcasts","Podcasts","Shows to hear","Media & life","#7c3aed","#2563eb","mic","mini","podcast audio"],
    ["travel","Travel","Flights & stays","Media & life","#0ea5e9","#0e9f8a","plane","mini","flights hotels trips"],
    ["stocks","Finance","Markets & stocks","Media & life","#0b7a5c","#12c48b","chart","frame:/stocks","stocks finance markets"],
    ["wallet","Wallet","Passes & cards","Media & life","#334155","#2563eb","wallet","mini","passes cards pay"],
    ["passwords","Passwords","Encrypted vault","Media & life","#141a3c","#6d4bd8","lock","mini","password manager vault"],
    ["adcenter","Ad Center","Ad preferences","Media & life","#f59e0b","#e8542f","target","mini","ads preferences privacy"],
    ["extensions","Extensions","Themes & add-ons","Media & life","#6d4bd8","#38c6d8","puzzle","mini","chrome web store themes"],
    ["classroom","Classroom","Classes & work","Business & school","#0b7a5c","#f5b921","school","mini","school assignments"],
    ["business","Business Profile","Your business","Business & school","#2563eb","#0e9f8a","brief","mini","business listing"],
    ["ads","Ads","Campaign planner","Business & school","#f59e0b","#2563eb","mega","mini","advertising campaigns"],
    ["analytics","Analytics","Nexus usage","Business & school","#e8542f","#f59e0b","bars","mini","stats traffic"],
    ["merchant","Merchant","Products & shop","Business & school","#0b7a5c","#2563eb","shop","mini","merchant center products"],
    ["searchconsole","Search Console","SEO & indexing","Business & school","#2563eb","#0e9f8a","seo","mini","seo sitemap indexing google"],
    ["blogger","Blogger","Posts & blogs","Business & school","#e8542f","#f59e0b","pen","mini","blog posts"],
    ["cloudsearch","Cloud Search","Search everything","Business & school","#0ea5e9","#6d4bd8","cloud","mini","workspace search files"],
    ["admin","Admin","Admin-gated tools","Business & school","#141a3c","#e8542f","shield","frame:/tools","admin tools console"]
  ];
  var seen = {}, APPS = [];
  RAW.forEach(function (r) {
    if (seen[r[0]]) return;
    seen[r[0]] = 1;
    APPS.push({ id:r[0], title:r[1], sub:r[2], category:r[3], g:[r[4],r[5]],
      glyph:r[6], kind:r[7], aliases:r[8] || "", icon:r[1].charAt(0),
      iconSvg:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (GLYPH[r[6]] || GLYPH.grid) + "</svg>" });
  });
  var BY_ID = {};
  APPS.forEach(function (a) { BY_ID[a.id] = a; });
  window.NEXUS_APP_REGISTRY = APPS;
  window.NEXUS_APPS_BY_ID = BY_ID;
  window.NEXUS_APP_ALIASES = { account:"account", explore:"discover", api:"code", chat:"messages",
    youtube:"media", drive:"files", finance:"stocks", play:"store", gemini:"ai", gmail:"mail",
    chrome:"browser", meet:"meet", notebooklm:"notebook", appsscript:"code", appsheet:"appbuilder" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function tileHtml(app) {
    return '<a data-app="' + app.id + '" class="g-app" href="#app-' + app.id + '" ' +
      'data-search="' + esc((app.title + " " + app.sub + " " + app.category + " " + app.aliases).toLowerCase()) + '" ' +
      'aria-label="' + esc(app.title + " — " + app.sub) + '">' +
      '<span class="g-app-icon" style="--c:' + app.g[0] + ";--g1:" + app.g[0] + ";--g2:" + app.g[1] + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (GLYPH[app.glyph] || GLYPH.grid) + "</svg></span>" +
      '<span class="g-app-label">' + esc(app.title) + '<span class="g-app-sub">' + esc(app.sub) + "</span></span></a>";
  }
  function renderLauncher() {
    var pane = document.getElementById("launcherAppsPane");
    if (!pane || pane.dataset.registryRendered) return;
    pane.dataset.registryRendered = "1";
    var cats = [], byCat = {};
    APPS.forEach(function (a) {
      if (!byCat[a.category]) { byCat[a.category] = []; cats.push(a.category); }
      byCat[a.category].push(a);
    });
    pane.innerHTML =
      '<div class="nx-launcher-search"><input id="nxLauncherSearch" type="search" ' +
      'placeholder="Search apps…" aria-label="Search Nexus apps" autocomplete="off"></div>' +
      '<p class="g-panel-title nx-all-apps-title">All apps</p>' +
      cats.map(function (cat) {
        return '<h3 class="nx-app-cat" data-cat="' + esc(cat) + '">' + esc(cat) + "</h3>" +
          byCat[cat].map(tileHtml).join("");
      }).join("") +
      '<p class="nx-launcher-empty" id="nxLauncherEmpty" hidden>No app matches. Try another name.</p>';
    var input = pane.querySelector("#nxLauncherSearch");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase(), any = false;
      pane.querySelectorAll("[data-app]").forEach(function (tile) {
        var show = !q || tile.dataset.search.indexOf(q) !== -1;
        tile.hidden = !show;
        if (show) any = true;
      });
      pane.querySelectorAll(".nx-app-cat").forEach(function (h) {
        var el = h.nextElementSibling, visible = false;
        while (el && !el.classList.contains("nx-app-cat")) {
          if (el.dataset && el.dataset.app && !el.hidden) visible = true;
          el = el.nextElementSibling;
        }
        h.hidden = !visible;
      });
      pane.querySelector("#nxLauncherEmpty").hidden = any;
    });
    input.addEventListener("click", function (e) { e.stopPropagation(); });
    input.addEventListener("keydown", function (e) { e.stopPropagation(); });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", renderLauncher);
  else renderLauncher();
  window.NexusRenderLauncher = renderLauncher;
  window.NexusRecordAppOpen = function (id) {
    try {
      var key = "nexus-app-opens", data = JSON.parse(localStorage.getItem(key) || "{}");
      data[id] = (data[id] || 0) + 1;
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {}
  };

  /* ---------------- honest local mini-apps ---------------- */
  function load(id, fallback) {
    try { var v = JSON.parse(localStorage.getItem("nexus-app-" + id) || "null");
      return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save(id, value) {
    try { localStorage.setItem("nexus-app-" + id, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function shell(app, note, inner) {
    return '<div class="nx-mini" style="--g1:' + app.g[0] + ";--g2:" + app.g[1] + '">' +
      '<div class="nx-app-hero"><h2>' + esc(app.title) + "</h2><p>" + esc(note) + "</p></div>" +
      inner + "</div>";
  }
  function openBtn(id, label) {
    return '<button type="button" class="nx-mini-btn" data-open-app="' + id + '">' + esc(label) + "</button>";
  }
  function bindOpen(body) {
    body.querySelectorAll("[data-open-app]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (window.NexusOpenApp) window.NexusOpenApp(b.dataset.openApp);
      });
    });
  }
  function download(name, text, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
    a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  async function webSearch(q, type) {
    var r = await fetch("/api/search", { method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ q:q, type:type || "all" }) });
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(d.error || ("Search failed (" + r.status + ")"));
    return d.results || [];
  }
  function resultCards(rows) {
    if (!rows.length) return '<p class="nx-mini-note">No results came back. Try another search.</p>';
    return '<div class="nx-mini-results">' + rows.slice(0, 18).map(function (r) {
      return '<a class="nx-mini-card" href="' + esc(r.url) + '"><strong>' + esc(r.title || "Result") +
        "</strong><span>" + esc([r.siteName || r.domain, r.snippet].filter(Boolean).join(" · ")) +
        "</span></a>";
    }).join("") + "</div>";
  }
  function searchApp(body, app, note, placeholder, suffix, type) {
    body.innerHTML = shell(app, note,
      '<form class="nx-mini-form"><input type="search" placeholder="' + esc(placeholder) +
      '" aria-label="' + esc(placeholder) + '"><button class="nx-mini-btn">Search</button></form>' +
      '<div class="nx-mini-out"><p class="nx-mini-note">Results come from Nexus web search and open the real site.</p></div>');
    var form = body.querySelector("form"), input = body.querySelector("input"),
        out = body.querySelector(".nx-mini-out");
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var q = input.value.trim(); if (!q) return;
      out.innerHTML = '<p class="nx-mini-note">Searching…</p>';
      try { out.innerHTML = resultCards(await webSearch(q + (suffix || ""), type)); }
      catch (err) { out.innerHTML = '<p class="nx-mini-note">' + esc(err.message) + "</p>"; }
    });
    setTimeout(function () { input.focus(); }, 120);
  }
  function listApp(body, app, note, fields, empty) {
    var items = load(app.id, []);
    if (!Array.isArray(items)) items = [];
    body.innerHTML = shell(app, note,
      '<form class="nx-mini-form nx-mini-stack">' +
      fields.map(function (f) {
        return f.area
          ? '<textarea name="' + f.name + '" placeholder="' + esc(f.label) + '" rows="3"></textarea>'
          : '<input name="' + f.name + '" placeholder="' + esc(f.label) + '">';
      }).join("") +
      '<button class="nx-mini-btn">Add</button></form><div class="nx-mini-list"></div>' +
      '<p class="nx-mini-note">Saved in this browser only.</p>');
    var list = body.querySelector(".nx-mini-list");
    function render() {
      list.innerHTML = items.length ? items.map(function (it, i) {
        return '<div class="nx-mini-row"><div><strong>' + esc(it[fields[0].name] || "Untitled") +
          "</strong>" + fields.slice(1).map(function (f) {
            return it[f.name] ? "<span>" + esc(it[f.name]) + "</span>" : "";
          }).join("") + '</div><button type="button" data-del="' + i + '" aria-label="Delete">×</button></div>';
      }).join("") : '<p class="nx-mini-note">' + esc(empty) + "</p>";
      list.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          items.splice(Number(b.dataset.del), 1); save(app.id, items); render();
        });
      });
    }
    body.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var it = {};
      fields.forEach(function (f) { it[f.name] = e.target.elements[f.name].value.trim(); });
      if (!it[fields[0].name]) return;
      items.unshift(it); save(app.id, items); e.target.reset(); render();
    });
    render();
  }
  function editorApp(body, app, note, placeholder) {
    var data = load(app.id, { title:"", text:"" });
    body.innerHTML = shell(app, note,
      '<div class="nx-mini-stack"><input class="nx-mini-title" placeholder="Title" value="' +
      esc(data.title || "") + '"><textarea class="nx-mini-editor" rows="16" placeholder="' +
      esc(placeholder) + '">' + esc(data.text || "") + "</textarea>" +
      '<div class="nx-mini-actions"><button type="button" class="nx-mini-btn" data-dl>Download</button>' +
      '<span class="nx-mini-note" data-saved>Autosaves in this browser.</span></div></div>');
    var title = body.querySelector(".nx-mini-title"),
        text = body.querySelector(".nx-mini-editor"),
        saved = body.querySelector("[data-saved]");
    function persist() {
      save(app.id, { title:title.value, text:text.value });
      saved.textContent = "Saved " + new Date().toLocaleTimeString([], { hour:"numeric", minute:"2-digit" });
    }
    title.addEventListener("input", persist);
    text.addEventListener("input", persist);
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download((title.value || app.title).replace(/[^\w -]+/g, "") + ".txt",
        (title.value ? title.value + "\n\n" : "") + text.value);
    });
  }
  function hubApp(body, app, note, cards) {
    body.innerHTML = shell(app, note, '<div class="nx-mini-grid">' + cards.map(function (c) {
      return '<button type="button" class="nx-mini-tile" data-open-app="' + c[0] + '"><strong>' +
        esc(c[1]) + "</strong><span>" + esc(c[2]) + "</span></button>";
    }).join("") + "</div>");
    bindOpen(body);
  }

  function buildTranslate(body, app) {
    var langs = ["Spanish","French","German","Italian","Portuguese","Hindi","Telugu","Tamil","Japanese","Korean","Chinese","Arabic","Russian","English"];
    body.innerHTML = shell(app, "Translate with Nexus AI. Check important translations before relying on them.",
      '<div class="nx-mini-stack"><textarea class="nx-tr-in" rows="6" placeholder="Type text to translate…"></textarea>' +
      '<div class="nx-mini-form"><select class="nx-tr-lang">' +
      langs.map(function (l) { return "<option>" + l + "</option>"; }).join("") +
      '</select><button type="button" class="nx-mini-btn">Translate</button></div>' +
      '<div class="nx-mini-out nx-mini-card"><span>Translation appears here.</span></div></div>');
    var input = body.querySelector(".nx-tr-in"), lang = body.querySelector(".nx-tr-lang"),
        out = body.querySelector(".nx-mini-out");
    body.querySelector("button").addEventListener("click", async function () {
      var text = input.value.trim(); if (!text) return;
      out.innerHTML = "<span>Translating…</span>";
      try {
        var r = await fetch("/api/ai", { method:"POST",
          headers:{ "Content-Type":"application/json" }, credentials:"same-origin",
          body: JSON.stringify({ messages:[{ role:"user",
            content:"Translate this text to " + lang.value +
              ". Reply with only the translation:\n\n" + text }] }) });
        if (!r.ok) throw new Error("Translation failed (" + r.status + ")");
        var raw = await r.text(), answer = "";
        raw.split(/\n/).forEach(function (line) {
          try { var o = JSON.parse(line); if (o.content) answer += o.content; } catch (e) {}
        });
        out.innerHTML = "<strong>" + esc(answer.trim() || "No translation came back.") + "</strong>";
      } catch (err) { out.innerHTML = "<span>" + esc(err.message) + "</span>"; }
    });
  }
  function buildPhotos(body, app) {
    var photos = load("photos", []);
    body.innerHTML = shell(app, "Your photo library in this browser. Large photos may not fit local storage.",
      '<label class="nx-mini-btn nx-mini-file">Add photos<input type="file" accept="image/*" multiple hidden></label>' +
      '<div class="nx-photo-grid"></div>');
    var grid = body.querySelector(".nx-photo-grid");
    function render() {
      grid.innerHTML = photos.length ? photos.map(function (p, i) {
        return '<figure><img src="' + p.src + '" alt="' + esc(p.name) + '"><figcaption>' +
          esc(p.name) + ' <button type="button" data-del="' + i + '">Delete</button></figcaption></figure>';
      }).join("") : '<p class="nx-mini-note">No photos yet. Add some from this device.</p>';
      grid.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          photos.splice(Number(b.dataset.del), 1); save("photos", photos); render();
        });
      });
    }
    body.querySelector("input[type=file]").addEventListener("change", function (e) {
      Array.from(e.target.files || []).slice(0, 12).forEach(function (file) {
        if (file.size > 1800000) return;
        var reader = new FileReader();
        reader.onload = function () {
          photos.unshift({ name:file.name, src:String(reader.result) });
          if (!save("photos", photos)) photos.shift();
          render();
        };
        reader.readAsDataURL(file);
      });
    });
    render();
  }
  function buildBrowser(body, app) {
    body.innerHTML = shell(app, "Open a website in the Nexus viewer, or search the web.",
      '<form class="nx-mini-form"><input placeholder="Website or search…" aria-label="Website or search">' +
      '<button class="nx-mini-btn">Go</button></form>' +
      '<iframe class="nx-mini-frame" title="Nexus Browser" src="/view?url=' +
      encodeURIComponent("https://en.wikipedia.org/wiki/Search_engine") + '"></iframe>');
    var input = body.querySelector("input"), frame = body.querySelector("iframe");
    body.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var q = input.value.trim(); if (!q) return;
      var url = /^https?:\/\//i.test(q) ? q
        : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q) ? "https://" + q
        : "https://duckduckgo.com/?q=" + encodeURIComponent(q);
      frame.src = "/view?url=" + encodeURIComponent(url);
    });
  }
  function buildSheets(body, app) {
    var rows = load("sheets", null);
    if (!Array.isArray(rows) || !rows.length)
      rows = [["Item","Amount"],["Example","10"],["Example 2","20"],["Total","=SUM(B2:B3)"]];
    body.innerHTML = shell(app, "A local spreadsheet. Formulas: =SUM(B2:B3), =A1+B1. Autosaves here.",
      '<div class="nx-sheet-wrap"><table class="nx-sheet"></table></div>' +
      '<div class="nx-mini-actions"><button type="button" class="nx-mini-btn" data-add>Add row</button>' +
      '<button type="button" class="nx-mini-btn ghost" data-csv>Download CSV</button></div>');
    var table = body.querySelector("table");
    function cellVal(ref, seen) {
      var m = /^([A-Z])(\d+)$/.exec(ref); if (!m) return 0;
      var r = Number(m[2]) - 1, c = m[1].charCodeAt(0) - 65;
      return valueAt(r, c, seen);
    }
    function valueAt(r, c, seen) {
      var raw = String((rows[r] || [])[c] || "");
      if (raw.charAt(0) !== "=") return isNaN(Number(raw)) ? raw : Number(raw);
      var key = r + ":" + c;
      if (seen && seen[key]) return "#CYCLE";
      seen = seen || {}; seen[key] = 1;
      var expr = raw.slice(1).toUpperCase();
      var sum = /^SUM\(([A-Z]\d+):([A-Z]\d+)\)$/.exec(expr);
      if (sum) {
        var a = /^([A-Z])(\d+)$/.exec(sum[1]), b = /^([A-Z])(\d+)$/.exec(sum[2]), total = 0;
        for (var rr = Number(a[2]) - 1; rr <= Number(b[2]) - 1; rr++)
          for (var cc = a[1].charCodeAt(0) - 65; cc <= b[1].charCodeAt(0) - 65; cc++)
            total += Number(valueAt(rr, cc, seen)) || 0;
        return total;
      }
      if (!/^[A-Z0-9+\-*/(). ]+$/.test(expr)) return "#FORMULA";
      expr = expr.replace(/[A-Z]\d+/g, function (ref) {
        return "(" + (Number(cellVal(ref, seen)) || 0) + ")";
      });
      try { return Function('"use strict";return(' + expr + ")")(); }
      catch (e) { return "#ERROR"; }
    }
    function render() {
      var cols = Math.max.apply(null, rows.map(function (r) { return r.length; }).concat([4]));
      table.innerHTML = "<tr><th></th>" + Array.from({ length:cols }, function (_, c) {
        return "<th>" + String.fromCharCode(65 + c) + "</th>";
      }).join("") + "</tr>" + rows.map(function (row, r) {
        return "<tr><th>" + (r + 1) + "</th>" + Array.from({ length:cols }, function (_, c) {
          var raw = row[c] || "";
          return '<td><input data-r="' + r + '" data-c="' + c + '" value="' + esc(raw) +
            '" title="' + esc(raw.charAt(0) === "=" ? "Result: " + valueAt(r, c) : "") + '">' +
            (raw.charAt(0) === "=" ? '<small>= ' + esc(valueAt(r, c)) + "</small>" : "") + "</td>";
        }).join("") + "</tr>";
      }).join("");
      table.querySelectorAll("input").forEach(function (input) {
        input.addEventListener("change", function () {
          rows[Number(input.dataset.r)][Number(input.dataset.c)] = input.value;
          save("sheets", rows); render();
        });
      });
    }
    body.querySelector("[data-add]").addEventListener("click", function () {
      rows.push(["",""]); save("sheets", rows); render();
    });
    body.querySelector("[data-csv]").addEventListener("click", function () {
      download("nexus-sheet.csv", rows.map(function (r) {
        return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(",");
      }).join("\n"), "text/csv");
    });
    render();
  }
  function buildSlides(body, app) {
    var slides = load("slides", [{ title:"My presentation", body:"First slide" }]);
    var idx = 0;
    body.innerHTML = shell(app, "Make a simple deck. Autosaves in this browser.",
      '<div class="nx-slide-stage"></div><div class="nx-mini-stack">' +
      '<input class="nx-slide-title" placeholder="Slide title"><textarea class="nx-slide-body" rows="5" placeholder="Slide text"></textarea>' +
      '<div class="nx-mini-actions"><button type="button" class="nx-mini-btn ghost" data-prev>‹ Prev</button>' +
      '<button type="button" class="nx-mini-btn ghost" data-next>Next ›</button>' +
      '<button type="button" class="nx-mini-btn" data-add>Add slide</button>' +
      '<button type="button" class="nx-mini-btn ghost" data-dl>Download</button></div></div>');
    var stage = body.querySelector(".nx-slide-stage"),
        title = body.querySelector(".nx-slide-title"),
        text = body.querySelector(".nx-slide-body");
    function render() {
      idx = Math.max(0, Math.min(idx, slides.length - 1));
      title.value = slides[idx].title || ""; text.value = slides[idx].body || "";
      stage.innerHTML = "<h3>" + esc(title.value || "Untitled") + "</h3><p>" +
        esc(text.value) + "</p><small>" + (idx + 1) + " / " + slides.length + "</small>";
    }
    function persist() { slides[idx] = { title:title.value, body:text.value }; save("slides", slides); render(); }
    title.addEventListener("input", persist); text.addEventListener("input", persist);
    body.querySelector("[data-prev]").addEventListener("click", function () { idx--; render(); });
    body.querySelector("[data-next]").addEventListener("click", function () { idx++; render(); });
    body.querySelector("[data-add]").addEventListener("click", function () {
      slides.push({ title:"New slide", body:"" }); idx = slides.length - 1; save("slides", slides); render();
    });
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download("nexus-slides.txt", slides.map(function (s, i) {
        return "Slide " + (i + 1) + ": " + s.title + "\n" + s.body;
      }).join("\n\n"));
    });
    render();
  }
  function buildCode(body, app) {
    var code = load("code", "document.body.innerHTML = '<h1>Hello from Nexus Code</h1>';");
    body.innerHTML = shell(app, "Write HTML/JavaScript and run it in a sandboxed preview. Server code stays admin-gated.",
      '<textarea class="nx-code" rows="12" spellcheck="false">' + esc(code) + "</textarea>" +
      '<div class="nx-mini-actions"><button type="button" class="nx-mini-btn" data-run>Run</button>' +
      '<button type="button" class="nx-mini-btn ghost" data-dl>Download</button></div>' +
      '<iframe class="nx-mini-frame" title="Code preview" sandbox="allow-scripts"></iframe>');
    var input = body.querySelector(".nx-code"), frame = body.querySelector("iframe");
    function run() {
      save("code", input.value);
      frame.srcdoc = "<!doctype html><body><script>" +
        input.value.replace(/<\/script>/gi, "<\\/script>") + "<\/script></body>";
    }
    body.querySelector("[data-run]").addEventListener("click", run);
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download("nexus-code.js", input.value, "text/javascript");
    });
    input.addEventListener("input", function () { save("code", input.value); });
    run();
  }
  function buildPasswords(body, app) {
    body.innerHTML = shell(app, "Encrypted on this device with your master password (AES-GCM). Nexus never sees it. If you forget the master password, the vault cannot be opened.",
      '<div class="nx-mini-stack"><input type="password" class="nx-vault-pass" placeholder="Master password" autocomplete="current-password">' +
      '<button type="button" class="nx-mini-btn" data-unlock>Unlock / create vault</button>' +
      '<div class="nx-vault-main" hidden><form class="nx-mini-form nx-mini-stack">' +
      '<input name="site" placeholder="Site / app"><input name="user" placeholder="Username">' +
      '<input name="secret" type="password" placeholder="Password"><button class="nx-mini-btn">Save encrypted</button></form>' +
      '<div class="nx-mini-list"></div></div><p class="nx-mini-note" data-status></p></div>');
    var pass = body.querySelector(".nx-vault-pass"), main = body.querySelector(".nx-vault-main"),
        list = body.querySelector(".nx-mini-list"), status = body.querySelector("[data-status]"),
        key = null, entries = [];
    function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
    function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
    async function derive(salt) {
      var material = await crypto.subtle.importKey("raw",
        new TextEncoder().encode(pass.value), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey(
        { name:"PBKDF2", salt:salt, iterations:210000, hash:"SHA-256" },
        material, { name:"AES-GCM", length:256 }, false, ["encrypt","decrypt"]);
    }
    async function persist() {
      var stored = load("passwords", null);
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var cipher = await crypto.subtle.encrypt({ name:"AES-GCM", iv:iv }, key,
        new TextEncoder().encode(JSON.stringify(entries)));
      save("passwords", { salt:stored.salt, iv:b64(iv), data:b64(cipher) });
    }
    function render() {
      list.innerHTML = entries.length ? entries.map(function (e, i) {
        return '<div class="nx-mini-row"><div><strong>' + esc(e.site) + "</strong><span>" +
          esc(e.user) + ' · ••••••••</span></div><button type="button" data-copy="' + i +
          '">Copy</button><button type="button" data-del="' + i + '">×</button></div>';
      }).join("") : '<p class="nx-mini-note">No saved passwords yet.</p>';
      list.querySelectorAll("[data-copy]").forEach(function (b) {
        b.addEventListener("click", function () {
          navigator.clipboard && navigator.clipboard.writeText(entries[Number(b.dataset.copy)].secret);
          status.textContent = "Copied. Clear your clipboard after pasting.";
        });
      });
      list.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", async function () {
          entries.splice(Number(b.dataset.del), 1); await persist(); render();
        });
      });
    }
    body.querySelector("[data-unlock]").addEventListener("click", async function () {
      if (!window.crypto || !crypto.subtle) { status.textContent = "Web Crypto is unavailable here."; return; }
      if (pass.value.length < 8) { status.textContent = "Use a master password of 8+ characters."; return; }
      var stored = load("passwords", null);
      try {
        if (!stored) {
          var salt = crypto.getRandomValues(new Uint8Array(16));
          save("passwords", { salt:b64(salt), iv:"", data:"" });
          stored = load("passwords", null);
          key = await derive(salt); entries = []; await persist();
        } else {
          key = await derive(unb64(stored.salt));
          var plain = await crypto.subtle.decrypt(
            { name:"AES-GCM", iv:unb64(stored.iv) }, key, unb64(stored.data));
          entries = JSON.parse(new TextDecoder().decode(plain));
        }
        main.hidden = false; status.textContent = "Vault unlocked on this device."; render();
      } catch (e) { status.textContent = "Wrong master password, or the vault is damaged."; }
    });
    body.querySelector("form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var f = e.target.elements;
      if (!f.site.value.trim() || !f.secret.value) return;
      entries.unshift({ site:f.site.value.trim(), user:f.user.value.trim(), secret:f.secret.value });
      await persist(); e.target.reset(); render();
    });
  }

  function buildStorage(body, app) {
    body.innerHTML = shell(app, "This browser's Nexus storage. Server storage can reset on free hosting, so export important work.",
      '<div class="nx-mini-out"><p class="nx-mini-note">Checking storage…</p></div>' +
      '<div class="nx-mini-actions">' + openBtn("files", "Open Drive") +
      openBtn("photos", "Open Photos") + "</div>");
    bindOpen(body);
    var out = body.querySelector(".nx-mini-out");
    var localBytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        localBytes += (k.length + (localStorage.getItem(k) || "").length) * 2;
      }
    } catch (e) {}
    function fmt(n) {
      if (!n) return "0 B";
      var units = ["B","KB","MB","GB"], i = Math.min(3, Math.floor(Math.log(n) / Math.log(1024)));
      return (n / Math.pow(1024, i)).toFixed(i ? 1 : 0) + " " + units[i];
    }
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (est) {
        out.innerHTML = '<div class="nx-mini-card"><strong>' + fmt(est.usage) + " used</strong><span>Quota about " +
          fmt(est.quota) + " · Nexus local data about " + fmt(localBytes) + "</span></div>";
      }).catch(function () {
        out.innerHTML = '<div class="nx-mini-card"><strong>' + fmt(localBytes) + "</strong><span>Nexus local data</span></div>";
      });
    } else {
      out.innerHTML = '<div class="nx-mini-card"><strong>' + fmt(localBytes) + "</strong><span>Nexus local data</span></div>";
    }
  }
  function buildAnalytics(body, app) {
    var opens = {};
    try { opens = JSON.parse(localStorage.getItem("nexus-app-opens") || "{}"); } catch (e) {}
    var rows = Object.keys(opens).map(function (id) {
      return { id:id, n:opens[id], title:(BY_ID[id] || {}).title || id };
    }).sort(function (a, b) { return b.n - a.n; });
    var max = rows.length ? rows[0].n : 1;
    body.innerHTML = shell(app, "Your Nexus app opens in this browser. No tracking leaves the device.",
      rows.length ? '<div class="nx-mini-list">' + rows.map(function (r) {
        return '<div class="nx-mini-row"><div><strong>' + esc(r.title) + "</strong>" +
          '<span class="nx-bar"><i style="width:' + Math.round(r.n / max * 100) + '%"></i></span></div><b>' +
          r.n + "</b></div>";
      }).join("") + "</div>"
      : '<p class="nx-mini-note">Open a few Nexus apps and your usage chart appears here.</p>');
  }
  function buildSearchConsole(body, app) {
    var files = ["robots.txt","sitemap.xml","sitemap-index.xml","sitemap-pages.xml",
      "sitemap-tools.xml","sitemap-apps.xml","sitemap-stocks.xml","sitemap-images.xml",
      "sitemap-videos.xml","sitemap-video.xml","feed.xml"];
    body.innerHTML = shell(app, "Check Nexus SEO files live, then submit sitemaps in Google Search Console. Google decides indexing and ranking.",
      '<div class="nx-mini-list"><p class="nx-mini-note">Checking…</p></div>' +
      '<div class="nx-mini-actions"><a class="nx-mini-btn" href="https://search.google.com/search-console" target="_blank" rel="noopener">Open Search Console</a></div>' +
      '<p class="nx-mini-note">Submit each sitemap name in Search Console → Sitemaps.</p>');
    var list = body.querySelector(".nx-mini-list");
    Promise.all(files.map(function (f) {
      return fetch("/" + f, { cache:"no-store" }).then(function (r) {
        return { f:f, ok:r.ok, status:r.status };
      }).catch(function () { return { f:f, ok:false, status:"offline" }; });
    })).then(function (rows) {
      list.innerHTML = rows.map(function (r) {
        return '<div class="nx-mini-row"><div><strong>' + esc(r.f) + "</strong><span>" +
          (r.ok ? "Live" : "Not live") + " · " + esc(r.status) + "</span></div><b>" +
          (r.ok ? "✓" : "×") + "</b></div>";
      }).join("");
    });
  }
  function buildAppBuilder(body, app) {
    var data = load("appbuilder", { name:"My Nexus App", text:"Hello!", color:"#6d4bd8" });
    body.innerHTML = shell(app, "Design a tiny web app, preview it, and download the HTML.",
      '<div class="nx-mini-stack"><input class="nx-ab-name" value="' + esc(data.name) + '">' +
      '<textarea class="nx-ab-text" rows="4">' + esc(data.text) + "</textarea>" +
      '<label class="nx-mini-note">Color <input type="color" class="nx-ab-color" value="' + esc(data.color) + '"></label>' +
      '<iframe class="nx-mini-frame" title="App preview" sandbox="allow-scripts"></iframe>' +
      '<button type="button" class="nx-mini-btn" data-dl>Download app HTML</button></div>');
    var name = body.querySelector(".nx-ab-name"), text = body.querySelector(".nx-ab-text"),
        color = body.querySelector(".nx-ab-color"), frame = body.querySelector("iframe");
    function html() {
      return "<!doctype html><meta charset=utf-8><title>" + esc(name.value) +
        "</title><body style=\"font-family:system-ui;margin:0;display:grid;place-items:center;min-height:100vh;background:" +
        color.value + ";color:#fff;text-align:center\"><main><h1>" + esc(name.value) +
        "</h1><p>" + esc(text.value) + "</p><button onclick=\"alert('It works!')\">Tap me</button></main>";
    }
    function render() {
      save("appbuilder", { name:name.value, text:text.value, color:color.value });
      frame.srcdoc = html();
    }
    [name, text, color].forEach(function (el) { el.addEventListener("input", render); });
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download("nexus-app.html", html(), "text/html");
    });
    render();
  }
  function buildSites(body, app) {
    var data = load("sites", { name:"My Site", headline:"Welcome", text:"Built with Nexus Sites." });
    body.innerHTML = shell(app, "Build a one-page site locally, preview it, and download the HTML to publish anywhere.",
      '<div class="nx-mini-stack"><input class="nx-site-name" value="' + esc(data.name) + '">' +
      '<input class="nx-site-head" value="' + esc(data.headline) + '">' +
      '<textarea class="nx-site-text" rows="5">' + esc(data.text) + "</textarea>" +
      '<iframe class="nx-mini-frame" title="Site preview"></iframe>' +
      '<button type="button" class="nx-mini-btn" data-dl>Download site HTML</button></div>');
    var name = body.querySelector(".nx-site-name"), head = body.querySelector(".nx-site-head"),
        text = body.querySelector(".nx-site-text"), frame = body.querySelector("iframe");
    function html() {
      return "<!doctype html><meta charset=utf-8><title>" + esc(name.value) +
        "</title><body style=\"font-family:system-ui;margin:0;color:#141a3c\"><header style=\"padding:20px 6vw;font-weight:800\">" +
        esc(name.value) + "</header><main style=\"padding:8vh 6vw\"><h1 style=\"font-size:52px\">" +
        esc(head.value) + "</h1><p style=\"font-size:20px;line-height:1.6\">" + esc(text.value) +
        "</p></main>";
    }
    function render() {
      save("sites", { name:name.value, headline:head.value, text:text.value });
      frame.srcdoc = html();
    }
    [name, head, text].forEach(function (el) { el.addEventListener("input", render); });
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download("index.html", html(), "text/html");
    });
    render();
  }
  function buildForms(body, app) {
    var data = load("forms", { title:"My form", question:"Your answer?", responses:[] });
    body.innerHTML = shell(app, "Build a form and collect responses in this browser. Share the downloaded form file to collect elsewhere.",
      '<div class="nx-mini-stack"><input class="nx-form-title" value="' + esc(data.title) + '">' +
      '<input class="nx-form-q" value="' + esc(data.question) + '">' +
      '<form class="nx-mini-form"><input class="nx-form-a" placeholder="Response"><button class="nx-mini-btn">Submit</button></form>' +
      '<div class="nx-mini-list"></div>' +
      '<button type="button" class="nx-mini-btn ghost" data-dl>Download form HTML</button></div>');
    var title = body.querySelector(".nx-form-title"), q = body.querySelector(".nx-form-q"),
        list = body.querySelector(".nx-mini-list");
    function render() {
      save("forms", data);
      list.innerHTML = data.responses.length ? data.responses.map(function (r, i) {
        return '<div class="nx-mini-row"><div><strong>' + esc(r) + "</strong></div>" +
          '<button type="button" data-del="' + i + '">×</button></div>';
      }).join("") : '<p class="nx-mini-note">No responses yet.</p>';
      list.querySelectorAll("[data-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          data.responses.splice(Number(b.dataset.del), 1); render();
        });
      });
    }
    title.addEventListener("input", function () { data.title = title.value; render(); });
    q.addEventListener("input", function () { data.question = q.value; render(); });
    body.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var a = body.querySelector(".nx-form-a").value.trim();
      if (!a) return;
      data.responses.unshift(a); e.target.reset(); render();
    });
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download("nexus-form.html", "<!doctype html><meta charset=utf-8><title>" + esc(data.title) +
        "</title><body style=\"font-family:system-ui;padding:40px\"><h1>" + esc(data.title) +
        "</h1><label>" + esc(data.question) + "<br><input></label><button>Submit</button>", "text/html");
    });
    render();
  }
  function buildVids(body, app) {
    body.innerHTML = shell(app, "Plan a video, preview a local clip, and open Watch for publishing-style playback.",
      '<div class="nx-mini-stack"><input class="nx-vid-title" placeholder="Video title">' +
      '<textarea class="nx-vid-script" rows="6" placeholder="Script / storyboard…"></textarea>' +
      '<label class="nx-mini-btn nx-mini-file">Preview local video<input type="file" accept="video/*" hidden></label>' +
      '<video class="nx-mini-video" controls playsinline hidden></video>' +
      '<div class="nx-mini-actions">' + openBtn("media", "Open Watch") +
      '<button type="button" class="nx-mini-btn ghost" data-dl>Download script</button></div></div>');
    bindOpen(body);
    var data = load("vids", { title:"", script:"" });
    var title = body.querySelector(".nx-vid-title"), script = body.querySelector(".nx-vid-script"),
        video = body.querySelector("video");
    title.value = data.title || ""; script.value = data.script || "";
    function persist() { save("vids", { title:title.value, script:script.value }); }
    title.addEventListener("input", persist); script.addEventListener("input", persist);
    body.querySelector("input[type=file]").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      video.src = URL.createObjectURL(f); video.hidden = false;
    });
    body.querySelector("[data-dl]").addEventListener("click", function () {
      download("nexus-video-script.txt", title.value + "\n\n" + script.value);
    });
  }
  function buildCloudSearch(body, app) {
    body.innerHTML = shell(app, "Search your Nexus apps and local notes first, then the web.",
      '<form class="nx-mini-form"><input type="search" placeholder="Search Nexus + web…"><button class="nx-mini-btn">Search</button></form>' +
      '<div class="nx-mini-out"></div>');
    var input = body.querySelector("input"), out = body.querySelector(".nx-mini-out");
    body.querySelector("form").addEventListener("submit", async function (e) {
      e.preventDefault();
      var q = input.value.trim().toLowerCase(); if (!q) return;
      var local = APPS.filter(function (a) {
        return (a.title + " " + a.sub + " " + a.aliases).toLowerCase().indexOf(q) !== -1;
      });
      out.innerHTML = (local.length
        ? '<div class="nx-mini-grid">' + local.map(function (a) {
            return '<button type="button" class="nx-mini-tile" data-open-app="' + a.id +
              '"><strong>' + esc(a.title) + "</strong><span>" + esc(a.sub) + "</span></button>";
          }).join("") + "</div>"
        : "") + '<p class="nx-mini-note">Searching the web…</p>';
      bindOpen(out);
      try {
        var rows = await webSearch(q, "all");
        out.insertAdjacentHTML("beforeend", resultCards(rows));
        var note = out.querySelector(".nx-mini-note"); if (note) note.remove();
      } catch (err) {
        out.insertAdjacentHTML("beforeend", '<p class="nx-mini-note">' + esc(err.message) + "</p>");
      }
    });
  }
  function buildStore(body, app) {
    body.innerHTML = shell(app, "Free Nexus apps. Pin favorites with the pencil in the launcher — no payments, no checkout.",
      '<div class="nx-mini-grid">' + APPS.map(function (a) {
        return '<button type="button" class="nx-mini-tile" data-open-app="' + a.id +
          '"><strong>' + esc(a.title) + "</strong><span>" + esc(a.sub) + " · Free</span></button>";
      }).join("") + "</div>");
    bindOpen(body);
  }
  function buildExtensions(body, app) {
    var prefs = load("extensions", { holiday:true, doodle:true, compact:false });
    body.innerHTML = shell(app, "Nexus themes and add-on preferences for this browser.",
      '<div class="nx-mini-list">' +
      [["holiday","Holiday theme","Auto holiday colors and doodle"],
       ["doodle","Holiday doodle","Auto holiday doodle by date"],
       ["compact","Compact launcher","Smaller app tiles"]].map(function (r) {
        return '<label class="nx-mini-row"><div><strong>' + r[1] + "</strong><span>" + r[2] +
          '</span></div><input type="checkbox" data-pref="' + r[0] + '"' +
          (prefs[r[0]] ? " checked" : "") + "></label>";
      }).join("") + "</div>" +
      '<p class="nx-mini-note">Compact launcher applies now; holiday/doodle preferences are saved for Nexus theme code.</p>');
    body.querySelectorAll("[data-pref]").forEach(function (box) {
      box.addEventListener("change", function () {
        prefs[box.dataset.pref] = box.checked;
        save("extensions", prefs);
        document.body.classList.toggle("nx-compact-launcher", !!prefs.compact);
      });
    });
    document.body.classList.toggle("nx-compact-launcher", !!prefs.compact);
  }

  var SEARCH_APPS = {
    music:["Find songs, albums and playlists on the web, then play video results in Watch.","Search music…"," music","videos"],
    tv:["Find shows, channels and live streams on the web.","Search TV shows…"," tv show","videos"],
    shopping:["Compare products across the web. Nexus does not take payment.","Search products…"," buy price","shopping"],
    books:["Discover books and authors across the web.","Search books…"," book","all"],
    arts:["Explore museums, artists and cultural collections.","Search art or museums…"," museum art","all"],
    podcasts:["Find podcast shows and episodes.","Search podcasts…"," podcast","all"],
    travel:["Research flights, stays and places. Booking happens on the provider site.","Where do you want to go?"," flights hotels travel","all"]
  };
  var LIST_APPS = {
    mail:["Draft mail locally, then open your mail app to send. Nexus does not host an inbox.",
      [{name:"to",label:"To"},{name:"subject",label:"Subject"},{name:"body",label:"Message",area:true}],"No drafts yet."],
    contacts:["People you save here stay in this browser. Use Messages to text Nexus users.",
      [{name:"name",label:"Name"},{name:"detail",label:"Username / email / phone"}], "No contacts yet."],
    tasks:["A simple to-do list saved in this browser.",
      [{name:"title",label:"Task"},{name:"when",label:"When (optional)"}], "Nothing to do. Add a task."],
    wallet:["Passes and card notes only — never enter a full card number. Nexus does not process payments.",
      [{name:"name",label:"Pass / card name"},{name:"detail",label:"Last 4 / note (never full number)"}], "No passes yet."],
    classroom:["Classes and assignments saved in this browser.",
      [{name:"title",label:"Assignment"},{name:"detail",label:"Class / due date"}], "No assignments yet."],
    business:["Your business profile draft, saved locally until you publish it somewhere.",
      [{name:"name",label:"Business name"},{name:"detail",label:"Hours / location / description",area:true}], "No profile yet."],
    ads:["Plan campaigns locally. Nexus does not buy or run ads for you.",
      [{name:"name",label:"Campaign"},{name:"detail",label:"Audience / budget / goal",area:true}], "No campaigns yet."],
    merchant:["Product list saved locally. Nexus does not take checkout payments.",
      [{name:"name",label:"Product"},{name:"detail",label:"Price / description"}], "No products yet."]
  };
  var EDITOR_APPS = {
    docs:["Write a document. Autosaves in this browser; download to keep or share it.","Start writing…"],
    keep:["Quick notes and lists, autosaved in this browser.","Note…"],
    notebook:["Research notes. Pair with Nexus AI for summaries and questions.","Research notes…"],
    blogger:["Draft blog posts locally, then download or copy them to your blog.","Write your post…"]
  };
  function buildMini(body, app) {
    if (SEARCH_APPS[app.id]) {
      var s = SEARCH_APPS[app.id];
      return searchApp(body, app, s[0], s[1], s[2], s[3]);
    }
    if (LIST_APPS[app.id]) {
      var l = LIST_APPS[app.id];
      return listApp(body, app, l[0], l[1], l[2]);
    }
    if (EDITOR_APPS[app.id]) {
      var e = EDITOR_APPS[app.id];
      return editorApp(body, app, e[0], e[1]);
    }
    switch (app.id) {
      case "account":
        return hubApp(body, app, "Your Nexus identity, apps and preferences in this browser.",
          [["dashboard","Dashboard","Widgets and settings"],["messages","Messages","Your Nexus username"],
           ["storage","Storage","Space and backups"],["passwords","Passwords","Encrypted vault"],
           ["extensions","Extensions","Themes and add-ons"],["adcenter","Ad Center","Ad preferences"]]);
      case "meet":
        return hubApp(body, app, "FaceTime-style Nexus video calls. Press Camera on during a voice call to turn video on.",
          [["messages","Start a call","Text, voice and video"],["contacts","Contacts","People you saved"],
           ["calendar","Calendar","Plan the meeting"]]);
      case "adcenter":
        return hubApp(body, app, "Control ad-related preferences. Nexus itself has no Stripe or paid checkout.",
          [["extensions","Themes & add-ons","Appearance preferences"],["account","Account","Your Nexus"],
           ["analytics","Analytics","Local usage only"]]);
      case "translate": return buildTranslate(body, app);
      case "photos": return buildPhotos(body, app);
      case "browser": return buildBrowser(body, app);
      case "sheets": return buildSheets(body, app);
      case "slides": return buildSlides(body, app);
      case "code": return buildCode(body, app);
      case "passwords": return buildPasswords(body, app);
      case "storage": return buildStorage(body, app);
      case "analytics": return buildAnalytics(body, app);
      case "searchconsole": return buildSearchConsole(body, app);
      case "appbuilder": return buildAppBuilder(body, app);
      case "sites": return buildSites(body, app);
      case "forms": return buildForms(body, app);
      case "vids": return buildVids(body, app);
      case "cloudsearch": return buildCloudSearch(body, app);
      case "store": return buildStore(body, app);
      case "extensions": return buildExtensions(body, app);
      default:
        return hubApp(body, app, app.sub + " — a Nexus widget app.",
          [["search","Search","Search the web"],["ai","Nexus AI","Ask anything"],
           ["dashboard","Dashboard","Your widgets"]]);
    }
  }
  window.NexusMiniApps = { build: buildMini, registry: APPS };
})();

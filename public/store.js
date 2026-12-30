/* 🛍️ Nexus Store — everything free forever. Cart/wishlist in localStorage only. No payment anywhere. */
(function () {
  "use strict";
  var CATS = [
    { id: "all", label: "All" },
    { id: "api", label: "🔑 API & Developer" },
    { id: "packs", label: "📦 Feature Packs" },
    { id: "ai", label: "🤖 AI" },
    { id: "themes", label: "🎨 Themes & Secrets" },
    { id: "games", label: "🎮 Games" },
    { id: "merch", label: "👕 Merch Concepts" }
  ];
  function catLabel(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].label.replace(/^\S+\s/, ""); return id; }

  /* id, name, cat, icon, g1, g2, tagline, rating, pop, badge, href, cta, desc, feats[] */
  function P(id, name, cat, icon, g1, g2, tag, rating, pop, badge, href, cta, desc, feats) {
    return { id: id, name: name, cat: cat, icon: icon, g1: g1, g2: g2, tag: tag, rating: rating, pop: pop, badge: badge, href: href, cta: cta, desc: desc, feats: feats, concept: cat === "merch" };
  }
  var PRODUCTS = [
    P("api-keys", "Nexus API Keys — Unlimited", "api", "🔑", "#1d2b4d", "#0f5132", "Free keys that work on any website or app, CORS open.", 5.0, 100, "Popular", "/developers", "Get free key", "Generate a key and call Nexus AI® from anywhere — streaming, multi-model routing and live web search built in. 100% free, forever.", ["Restock: mint 5 fresh keys in one click", "Standard + Power free tiers, no card ever", "curl, JavaScript and Python examples included"]),
    P("nexus-2-0", "Nexus 2.0", "packs", "🌐", "#1d2b4d", "#123524", "The whole thing: search, AI, Facility, Galaxy, doodles.", 5.0, 99, "Flagship", "/", "Open free", "Nexus 2.0 itself — Google-style dark homepage with clickable holiday doodles, working search, one Nexus AI®, the animated Facility and Galaxy, and every pack in this store inside it.", ["Dark Google-style homepage, doodles included", "Search opens real sites in the same tab, like Google or Bing", "Free public API, no payment ever"]),
    P("quantum-24k", "Quantum 25,006 Pack", "packs", "⚛️", "#2a1d4d", "#4d1d3a", "The full Quantum tool universe, searchable in one place.", 4.9, 98, "Popular", "/#quantum", "Open free", "25,006 searchable tools and features generated and hand-built across the Quantum packs — calculators, converters, games, generators and more, all inside Nexus.", ["Search any tool by name from the homepage", "Every tool runs instantly, nothing to install", "New packs keep landing — still free"]),
    P("flagship-12", "Flagship 12", "packs", "🚀", "#123524", "#1d2b4d", "Neural Resonance, Micro-Apps, Chrono-Search and 9 more.", 4.9, 96, "New", "/flagship", "Open free", "The twelve flagship features: zero-input search, live micro-apps, time-travel search, debate colliders, synesthesia, hive-mind, self-mutating UI, parallel universes, ghost trails, reality-stitcher, reverse-search and the living organism.", ["12 full interactive experiences on one page", "Powered by one Nexus AI®", "Dark everywhere, free forever"]),
    P("playground-10", "Playground 10", "packs", "🪐", "#3a2a10", "#2a1d4d", "Ten playful AI experiments to poke, bend and break.", 4.8, 90, "", "/playground", "Open free", "A sandbox of ten interactive AI toys and experiments — the fun wing of Nexus, built for curiosity.", ["10 hands-on experiments", "No sign-up, no install", "Pairs perfectly with Flagship 12"]),
    P("reality-sim", "Reality Simulator", "packs", "🦋", "#0d3b4c", "#123524", "Butterfly effect + explorable 3D worlds. Change one thing…", 4.9, 94, "New", "/reality", "Open free", "Nudge a single choice and watch the ripples spread through simulated timelines, then step inside explorable 3D worlds. Clearly labeled simulation — endlessly fun.", ["Butterfly-effect timeline simulator", "Explorable 3D worlds in the browser", "Every outcome is a simulation, honestly labeled"]),
    P("secret-132", "Secret Features ×132", "themes", "🕵️", "#26272b", "#4d1d3a", "132 hidden features. Type OPENSESAME on the homepage.", 4.8, 92, "Secret", "/flagship", "Hunt them free", "One hundred and thirty-two secret features hide across Nexus — type OPENSESAME on the homepage to start the hunt. The Flagship page lists where the trail begins.", ["132 secrets to discover", "Unlocked by exploring, never by paying", "New secrets arrive with every pack"]),
    P("micro-apps", "Instant Micro-Apps", "ai", "⚡", "#4d3a10", "#123524", "Describe an app in words — Nexus builds it live.", 4.9, 93, "Popular", "/flagship#fs-microapps", "Build free", "Say what you want and Nexus AI® builds a working mini-app in a safe sandbox, live in front of you. Save it, copy its code, share it.", ["Live generation in a safe sandbox", "Copy the code, keep it forever", "From calculators to tiny games"]),
    P("autonomous-agent", "Autonomous Agent", "ai", "🤖", "#1d2b4d", "#26272b", "Give it a goal — it plans, researches and reports back.", 4.8, 89, "", "/agent", "Open free", "The Nexus autonomous agent breaks goals into steps, does the research legwork and streams its thinking as it goes.", ["Goal → plan → action, streamed live", "Live web search built in", "Admin-gated power tools stay locked down"]),
    P("digital-twin", "Digital Twin Memory", "ai", "🧠", "#2a1d4d", "#0d3b4c", "Nexus remembers what matters to you — with your say-so.", 4.7, 85, "", "/memory", "Open free", "A digital-twin memory that keeps your topics, watchlists and preferences so Nexus answers feel personal. You can see and clear what it holds.", ["Transparent: view everything it remembers", "Powers Neural Resonance suggestions", "Clear it any time"]),
    P("thought-map", "4D Thought-Map", "ai", "🗺️", "#123524", "#3a2a10", "Your ideas as a living, zoomable map in 4D.", 4.7, 82, "", "/thoughtmap", "Open free", "Watch topics connect into a glowing thought-map you can zoom, pan and grow — search history as a constellation.", ["Interactive node map of your ideas", "Grows as you search and ask", "Beautiful on a big screen"]),
    P("chameleon-ui", "Chameleon UI", "themes", "🦎", "#0f5132", "#2a1d4d", "Nexus rebuilds its look for every query. Dark always.", 4.8, 88, "Popular", "/", "Try it free", "Hacker terminal for code, parchment for history, ocean, space, neon, minimal — the interface mutates to match your query while staying dark. Toggle any time.", ["Per-query themes, auto-detected", "Holiday and season aware", "Dark in every skin, guaranteed"]),
    P("facility", "NEXUS® Facility — First Person", "packs", "🏭", "#26272b", "#1d2b4d", "Walk the animated, holiday-aware Nexus facility.", 4.8, 87, "", "/", "Visit free", "An animated first-person NEXUS® facility and Galaxy on the homepage — doodles you can click, seasons that change themselves.", ["Clickable doodles above the search bar", "Holiday-aware, changes on its own", "Galaxy view included"]),
    P("drift-racer", "Drift Racer", "games", "🏎️", "#4d1d1d", "#26272b", "Full-screen drifting, sharp and fast, right in the tab.", 4.8, 91, "Popular", "/game", "Play free", "A full-screen arcade drift racer that runs in your browser — no download, no account, just drive.", ["Full-screen, high-resolution racing", "Keyboard and touch friendly", "Free forever, obviously"]),
    P("debate-arena", "Debate Arena", "ai", "⚔️", "#3a1025", "#1d2b4d", "Two AI avatars clash. You crown the truth.", 4.7, 84, "", "/flagship#fs-debate", "Judge free", "Pick a topic and watch two AI debaters argue it in live rounds with fact-check notes. You are the judge.", ["Live rounds with fact-checks", "Any topic you dare to type", "Crown the winner yourself"]),
    P("companion", "Nexus Companion for Windows", "api", "💻", "#10233f", "#26272b", "The safe Node companion that links Nexus to your PC.", 4.6, 78, "", "/tools", "Get it free", "A small Node.js companion that connects your Windows PC to Nexus for admin-gated computer control. Token-protected, off until you turn it on.", ["Safe Node version (no antivirus drama)", "Admin password + companion token required", "Your PC, your rules — disconnect any time"]),
    P("theme-midnight-gold", "Theme: Midnight Gold", "themes", "🌙", "#17181a", "#4d3a10", "Black glass with gold trim. The president-worthy one.", 4.9, 86, "Popular", "/", "Wear it free", "The signature Nexus look: deep midnight surfaces, gold accents, Google-dark at its most formal.", ["Applies across the homepage", "Pairs with holiday doodles", "Free, like every theme"]),
    P("theme-neon", "Theme: Neon District", "themes", "🌆", "#2a0d3b", "#0d3b4c", "Cyberpunk glow for late-night searching.", 4.6, 74, "", "/", "Wear it free", "Electric purples and cyans on near-black — Chameleon UI's loudest outfit.", ["Auto-applied for tech queries", "Or pick it manually", "Still dark, still free"]),
    P("theme-ocean", "Theme: Deep Ocean", "themes", "🌊", "#06283d", "#0f5132", "Calm abyss blues with bioluminescent accents.", 4.6, 72, "", "/", "Wear it free", "Sink into deep-sea blues; search results surface like light from below.", ["Calm, low-glare palette", "Great for long research sessions", "Free forever"]),
    P("theme-space", "Theme: Galaxy Drift", "themes", "🌌", "#0b1030", "#2a1d4d", "Starfield dark with nebula gradients.", 4.7, 76, "", "/", "Wear it free", "The Galaxy view as a full theme — stars, nebulae and slow cosmic drift behind your searches.", ["Animated starfield backdrop", "Matches the Facility Galaxy", "Free, no telescope required"]),
    P("pwa-install", "Nexus PWA Install", "api", "📱", "#123524", "#26272b", "Install Nexus like an app on phone or desktop.", 4.7, 80, "", "/", "Install free", "Add Nexus to your home screen or dock as a progressive web app — full-screen, fast, one tap away.", ["Works on iPhone, Android and desktop", "No app store, no fees", "Updates itself automatically"]),
    P("opensearch", "OpenSearch — Nexus as Default", "api", "🔍", "#1d2b4d", "#3a2a10", "Make Nexus your browser's built-in search engine.", 4.6, 75, "", "/", "Set it free", "Add Nexus to your browser's search engines so every address-bar search lands in Nexus, doodles and all.", ["One-click browser integration", "Works in Chrome, Edge and Firefox", "Remove any time"]),
    P("nexus-ai", "Nexus AI®", "ai", "✨", "#2a1d4d", "#4d3a10", "One AI, normal speed, live web search, streaming.", 5.0, 97, "Popular", "/#ai", "Chat free", "The one and only Nexus AI® — multi-model routing behind the scenes, live web search with sources, answers that stream as they think.", ["Live search with cited sources", "Streaming answers", "No model picker to fuss over"]),
    P("chrono-search", "Chrono-Search", "ai", "⏳", "#3a2a10", "#26272b", "Slide through time: archive, today, simulated future.", 4.7, 81, "", "/flagship#fs-chrono", "Travel free", "See the web as it was via real Wayback snapshots, live today, or an AI simulation of 2035 and 2050 — clearly labeled simulated.", ["Real archive snapshots", "Labeled future simulations", "One slider, three eras"]),
    P("parallel-universes", "Parallel Universe Forking", "ai", "🔀", "#0d3b4c", "#2a1d4d", "One decision, three universes. Scrub each timeline.", 4.8, 83, "", "/flagship#fs-fork", "Fork free", "Feed in a decision and watch AI-simulated ripple effects unfold across Choice A, B and C, year by year.", ["Three simulated timelines", "Scrub years like a video", "Simulation, honestly labeled"]),
    P("neural-resonance", "Neural Resonance", "ai", "🧲", "#4d1d3a", "#1d2b4d", "What you likely want, surfaced before you type.", 4.7, 79, "", "/flagship#fs-resonance", "Open free", "Zero-input search that infers from context you saved — memory, watchlist, recent topics, time of day. Inference, not mind-reading.", ["Zero typing required", "Built only on what you saved", "Gets sharper the more you use Nexus"]),
    P("reality-stitcher", "Reality-Stitcher", "ai", "🧩", "#123524", "#0d3b4c", "Search, weather, stocks, maps — fused into one dashboard.", 4.6, 77, "", "/flagship#fs-stitcher", "Stitch free", "Live parts chosen by your query and stitched into a single hybrid dashboard: results, Wikipedia, weather, stocks, map and images.", ["Query-aware widget fusion", "Live data, one screen", "No setup, ever"]),
    P("living-organism", "Living Bio-Organism Engine", "ai", "🌱", "#0f5132", "#3a2a10", "Nexus breathes, grows, sleeps and evolves.", 4.7, 78, "", "/flagship#fs-organism", "Feed it free", "Nexus as a living organism — it breathes, remembers your energy and evolves a personality over time. Feed it searches and questions.", ["Evolving personality (simulated)", "Reacts to your activity", "Weird in the best way"]),
    P("hive-mind", "Collective Hive-Mind Canvas", "ai", "🐝", "#4d3a10", "#26272b", "Everyone on your topic, as sparks in a cosmic swarm.", 4.5, 71, "", "/flagship#fs-hive", "Join free", "See fellow Nexus seekers on your topic as glowing sparks in a shared canvas. Anonymous and opt-in, Nexus visitors only.", ["Anonymous, opt-in only", "Live cosmic swarm visual", "No names, no tracking profiles"]),
    P("synesthesia", "Synesthesia Mode", "ai", "🎵", "#2a0d3b", "#4d1d3a", "Hear the internet: data becomes music and color.", 4.6, 73, "", "/flagship#fs-synesthesia", "Listen free", "Search data turns into generative music, color and ripples — calm chords for science, intense rhythms for breaking news.", ["Generative music from live data", "Color and ripple visuals", "Headphones recommended"]),
    P("underground-arcade", "Underground Arcade", "games", "🕹️", "#26272b", "#2a0d3b", "The hidden arcade wing of Nexus. Bring curiosity.", 4.7, 80, "Secret", "/underground-arcade", "Play free", "A tucked-away arcade of mini-games inside Nexus — find it here, or stumble onto it the secret way.", ["Retro mini-games in the browser", "No coins required — free forever", "New cabinets appear over time"]),
    P("merch-tee", "Nexus Tee", "merch", "👕", "#202124", "#1d2b4d", "Concept showcase — not for sale.", 4.8, 69, "Concept", "", "Concept only", "A design concept: the four-color NEXUS® wordmark on midnight black. Concept showcase — not for sale, nothing to buy here.", ["Concept design only", "Not for sale — wishlist it for fun", "Maybe one day, who knows"]),
    P("merch-hoodie", "Nexus Hoodie", "merch", "🧥", "#26272b", "#2a1d4d", "Concept showcase — not for sale.", 4.8, 68, "Concept", "", "Concept only", "A design concept: Galaxy Drift nebula across the back, small wordmark on the chest. Concept showcase — not for sale.", ["Concept design only", "Not for sale — wishlist it for fun", "Cozy in theory"]),
    P("merch-cap", "Nexus Cap", "merch", "🧢", "#1d2b4d", "#26272b", "Concept showcase — not for sale.", 4.5, 62, "Concept", "", "Concept only", "A design concept: embroidered N on midnight twill. Concept showcase — not for sale.", ["Concept design only", "Not for sale", "One size, imaginary"]),
    P("merch-stickers", "Nexus Sticker Pack", "merch", "🏷️", "#3a2a10", "#4d1d3a", "Concept showcase — not for sale.", 4.7, 66, "Concept", "", "Concept only", "A design concept: Facility, Galaxy, Chameleon and Quantum icons as die-cut stickers. Concept showcase — not for sale.", ["Concept design only", "Not for sale", "For laptops in your imagination"]),
    P("merch-poster", "Nexus Poster — Facility at Night", "merch", "🖼️", "#0b1030", "#123524", "Concept showcase — not for sale.", 4.9, 67, "Concept", "", "Concept only", "A design concept: the animated NEXUS® Facility rendered as a night poster. Concept showcase — not for sale.", ["Concept design only", "Not for sale", "President-worthy walls, hypothetically"]),
    P("merch-mug", "Nexus Mug", "merch", "☕", "#26272b", "#4d3a10", "Concept showcase — not for sale.", 4.6, 64, "Concept", "", "Concept only", "A design concept: Midnight Gold mug that reveals the Galaxy when hot. Concept showcase — not for sale.", ["Concept design only", "Not for sale", "Coffee not included, or available"])
  ];
  var byId = {};
  PRODUCTS.forEach(function (p) { byId[p.id] = p; });

  /* ---------- state ---------- */
  var CART_KEY = "nexus-store-cart-v1", WISH_KEY = "nexus-store-wishlist-v1";
  function load(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  var cart = load(CART_KEY, {});           // {id: qty}
  var wishlist = load(WISH_KEY, []);       // [id]
  Object.keys(cart).forEach(function (id) { if (!byId[id] || byId[id].concept) delete cart[id]; });
  wishlist = wishlist.filter(function (id) { return !!byId[id]; });

  var state = { q: "", cat: "all", sort: "popular", drawerTab: "cart", detailId: null, getAll: false };
  var lastFocus = null, toastTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    search: $("storeSearch"), clearSearch: $("clearSearch"), sort: $("sortSelect"),
    catNav: $("catNav"), grid: $("productGrid"), empty: $("emptyState"),
    resultCount: $("resultCount"), heroCards: $("heroCards"),
    cartBtn: $("cartBtn"), wishBtn: $("wishBtn"), cartCount: $("cartCount"), wishCount: $("wishCount"),
    overlay: $("overlay"), modal: $("detailModal"), drawer: $("drawer"), toast: $("toast"),
    drawerTitle: $("drawerTitle"), drawerBody: $("drawerBody"), drawerFoot: $("drawerFoot"),
    tabCart: $("tabCart"), tabWish: $("tabWish"), tabCartCount: $("tabCartCount"), tabWishCount: $("tabWishCount")
  };

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function stars(r) {
    var full = Math.round(r), out = "";
    for (var i = 1; i <= 5; i++) out += i <= full ? "★" : "☆";
    return '<span aria-hidden="true">' + out + '</span><span class="stars-num">' + r.toFixed(1) + "</span>";
  }
  function cartQty() { return Object.keys(cart).reduce(function (n, id) { return n + cart[id]; }, 0); }
  function inWish(id) { return wishlist.indexOf(id) !== -1; }

  function toast(msg) {
    els.toast.textContent = msg; els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 2600);
  }

  /* ---------- badges ---------- */
  function renderBadges() {
    var cq = cartQty();
    els.cartCount.textContent = cq; els.cartCount.hidden = cq === 0;
    els.wishCount.textContent = wishlist.length; els.wishCount.hidden = wishlist.length === 0;
    els.tabCartCount.textContent = cq ? "(" + cq + ")" : "";
    els.tabWishCount.textContent = wishlist.length ? "(" + wishlist.length + ")" : "";
  }

  /* ---------- catalog ---------- */
  function visible() {
    var q = state.q.trim().toLowerCase();
    var list = PRODUCTS.filter(function (p) {
      if (state.cat !== "all" && p.cat !== state.cat) return false;
      if (!q) return true;
      return (p.name + " " + p.tag + " " + catLabel(p.cat)).toLowerCase().indexOf(q) !== -1;
    });
    if (state.sort === "name") list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (state.sort === "rating") list.sort(function (a, b) { return b.rating - a.rating || b.pop - a.pop; });
    else list.sort(function (a, b) { return b.pop - a.pop; });
    return list;
  }

  function renderCats() {
    els.catNav.innerHTML = CATS.map(function (c) {
      var n = c.id === "all" ? PRODUCTS.length : PRODUCTS.filter(function (p) { return p.cat === c.id; }).length;
      return '<button type="button" class="chip" data-cat="' + c.id + '" aria-pressed="' + (state.cat === c.id) + '">' +
        esc(c.label) + '<span class="chip-count">' + n + "</span></button>";
    }).join("");
  }

  function cardHtml(p) {
    var badge = p.badge ? '<span aria-hidden="true" class="card-badge' + (p.concept ? " concept" : "") + '">' + esc(p.badge) + "</span>" : "";
    var price = p.concept ? '<span class="price concept-price">Concept — not for sale</span>' : '<span class="price">Free</span>';
    var action = p.concept
      ? '<button type="button" class="btn ghost small" data-detail="' + p.id + '">View concept</button>'
      : '<button type="button" class="btn primary small" data-add="' + p.id + '">Add to cart</button>';
    return '<article class="card">' +
      '<button type="button" class="card-visual" data-detail="' + p.id + '" aria-label="' + (p.badge ? esc(p.badge) + " " : "") + "View " + esc(p.name) + '" style="--g1:' + p.g1 + ";--g2:" + p.g2 + '">' +
        badge + '<span aria-hidden="true">' + p.icon + "</span></button>" +
      '<button type="button" class="card-wish" data-wish="' + p.id + '" aria-pressed="' + inWish(p.id) + '" aria-label="' + (inWish(p.id) ? "Remove " : "Add ") + esc(p.name) + (inWish(p.id) ? " from" : " to") + ' wishlist">' + (inWish(p.id) ? "❤️" : "🤍") + "</button>" +
      '<div class="card-body"><p class="card-cat">' + esc(catLabel(p.cat)) + "</p>" +
      '<h2 class="card-name"><button type="button" data-detail="' + p.id + '">' + esc(p.name) + "</button></h2>" +
      '<p class="stars" role="img" aria-label="Rated ' + p.rating.toFixed(1) + ' out of 5 (showcase score)">' + stars(p.rating) + "</p>" +
      '<p class="card-tag">' + esc(p.tag) + "</p>" +
      '<div class="card-foot">' + price + action + "</div></div></article>";
  }

  function renderGrid() {
    var list = visible();
    els.grid.innerHTML = list.map(cardHtml).join("");
    els.empty.hidden = list.length !== 0;
    els.grid.hidden = list.length === 0;
    els.resultCount.textContent = list.length + (list.length === 1 ? " product" : " products") +
      (state.cat !== "all" ? " in " + catLabel(state.cat) : "") + (state.q ? ' matching “' + state.q + '”' : "") + " — all free";
    renderCats();
  }

  function renderHero() {
    var featured = ["nexus-2-0", "quantum-24k", "reality-sim"].map(function (id) { return byId[id]; });
    els.heroCards.innerHTML = featured.map(function (p) {
      return '<button type="button" class="hero-card" data-detail="' + p.id + '">' +
        '<span class="hc-icon" style="--g1:' + p.g1 + ";--g2:" + p.g2 + '" aria-hidden="true">' + p.icon + "</span>" +
        "<span><h2 class=\"sub-h\">" + esc(p.name) + "</h2><p>" + esc(p.tag) + "</p></span>" +
        '<span class="hc-price">Free</span></button>';
    }).join("");
  }

  /* ---------- cart / wishlist actions ---------- */
  function addToCart(id, silent) {
    var p = byId[id]; if (!p) return;
    if (p.concept) { toast("👕 Concept showcase — not for sale. Wishlist it instead!"); return; }
    cart[id] = Math.min((cart[id] || 0) + 1, 10);
    save(CART_KEY, cart); renderBadges();
    if (!silent) toast("🛒 Added " + p.name + " — $0.00, free forever");
    if (!els.drawer.hidden) renderDrawer();
  }
  function toggleWish(id) {
    var p = byId[id]; if (!p) return;
    if (inWish(id)) { wishlist = wishlist.filter(function (x) { return x !== id; }); toast("🤍 Removed " + p.name + " from wishlist"); }
    else { wishlist.push(id); toast("❤️ Saved " + p.name + " to wishlist"); }
    save(WISH_KEY, wishlist); renderBadges(); renderGrid();
    if (state.detailId === id && !els.modal.hidden) syncDetailWish();
    if (!els.drawer.hidden) renderDrawer();
  }

  /* ---------- detail modal ---------- */
  function openDetail(id) {
    var p = byId[id]; if (!p) return;
    state.detailId = id; lastFocus = document.activeElement;
    $("detailVisual").style.setProperty("--g1", p.g1);
    $("detailVisual").style.setProperty("--g2", p.g2);
    $("detailIcon").textContent = p.icon;
    $("detailCat").textContent = catLabel(p.cat) + (p.badge ? " · " + p.badge : "");
    $("detailName").textContent = p.name;
    $("detailStars").innerHTML = stars(p.rating);
    $("detailStars").setAttribute("aria-label", "Rated " + p.rating.toFixed(1) + " out of 5 (showcase score)");
    $("detailTag").textContent = p.tag;
    $("detailDesc").textContent = p.desc;
    $("detailFeats").innerHTML = p.feats.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("");
    $("detailPrice").textContent = p.concept ? "Concept showcase — not for sale" : "Free · $0.00 forever";
    var open = $("detailOpen"), add = $("detailAdd");
    if (p.concept) { open.hidden = true; add.hidden = true; }
    else {
      open.hidden = false; add.hidden = false;
      open.href = p.href; open.textContent = p.cta + " →";
      add.textContent = cart[p.id] ? "🛒 In cart (" + cart[p.id] + ") — add another" : "🛒 Add to cart";
    }
    syncDetailWish();
    els.overlay.hidden = false; els.modal.hidden = false;
    $("detailClose").focus();
  }
  function syncDetailWish() {
    var w = $("detailWish"), on = inWish(state.detailId);
    w.textContent = on ? "❤️ Wishlisted" : "🤍 Wishlist";
    w.setAttribute("aria-pressed", String(on));
  }
  function closeDetail() {
    els.modal.hidden = true; state.detailId = null;
    if (els.drawer.hidden) els.overlay.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- drawer ---------- */
  function lineHtml(p, mode) {
    var controls = "";
    if (mode === "cart") {
      controls = '<div class="qty" aria-label="Quantity for ' + esc(p.name) + '">' +
        '<button type="button" data-dec="' + p.id + '" aria-label="Decrease quantity">−</button>' +
        "<span>" + cart[p.id] + "</span>" +
        '<button type="button" data-inc="' + p.id + '" aria-label="Increase quantity">+</button>' +
        '<span class="muted small">× $0.00</span></div>';
    } else if (!p.concept) {
      controls = '<button type="button" class="btn primary small" data-add="' + p.id + '">Add to cart</button>';
    }
    var link = p.concept
      ? '<p>Concept showcase — not for sale</p>'
      : '<p>Free forever · <a href="' + p.href + '">' + esc(p.cta) + " →</a></p>";
    return '<div class="line"><span class="line-icon" style="--g1:' + p.g1 + ";--g2:" + p.g2 + '" aria-hidden="true">' + p.icon + "</span>" +
      '<div class="line-main"><h2 class="sub-h">' + esc(p.name) + "</h2>" + link + controls + "</div>" +
      '<button type="button" class="line-remove" data-remove="' + p.id + '" aria-label="Remove ' + esc(p.name) + '">✕</button></div>';
  }

  function renderDrawer() {
    var tab = state.drawerTab;
    els.tabCart.setAttribute("aria-selected", String(tab === "cart"));
    els.tabWish.setAttribute("aria-selected", String(tab === "wish"));
    els.drawerTitle.textContent = state.getAll ? "🎁 Everything, free" : (tab === "cart" ? "Your cart" : "Your wishlist");
    els.drawerFoot.hidden = tab !== "cart" || state.getAll;
    renderBadges();

    if (state.getAll) {
      var ids = Object.keys(cart);
      els.drawerBody.innerHTML =
        '<div class="getall-note"><h2 class="sub-h">🎉 It\'s all yours — $0.00</h2>' +
        "<p>No payment step, because everything in Nexus is free forever. Open each item below whenever you're ready; they stay free whether they're in your cart or not.</p></div>" +
        ids.map(function (id) { return lineHtml(byId[id], "getall"); }).join("") +
        '<button type="button" class="btn ghost wide" id="backToCart">← Back to cart</button>';
      $("backToCart").addEventListener("click", function () { state.getAll = false; renderDrawer(); });
      return;
    }
    if (tab === "cart") {
      var cids = Object.keys(cart);
      els.drawerBody.innerHTML = cids.length
        ? cids.map(function (id) { return lineHtml(byId[id], "cart"); }).join("")
        : '<div class="drawer-empty"><p aria-hidden="true">🛒</p><h2 class="sub-h">Your cart is empty</h2><p>Everything here is free — go fill it up.</p></div>';
      $("drawerTotal").textContent = "$0.00 · Free";
      $("getAllBtn").disabled = cids.length === 0;
      $("clearCartBtn").disabled = cids.length === 0;
    } else {
      els.drawerBody.innerHTML = wishlist.length
        ? wishlist.map(function (id) { return lineHtml(byId[id], "wish"); }).join("")
        : '<div class="drawer-empty"><p aria-hidden="true">🤍</p><h2 class="sub-h">No wishlist yet</h2><p>Tap the heart on any product to save it here — merch concepts welcome.</p></div>';
    }
  }

  function openDrawer(tab) {
    state.drawerTab = tab; state.getAll = false;
    lastFocus = document.activeElement;
    els.overlay.hidden = false; els.drawer.hidden = false;
    renderDrawer();
    $("drawerClose").focus();
  }
  function closeDrawer() {
    els.drawer.hidden = true; state.getAll = false;
    if (els.modal.hidden) els.overlay.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- events ---------- */
  els.search.addEventListener("input", function () {
    state.q = els.search.value;
    els.clearSearch.hidden = !state.q;
    renderGrid();
  });
  els.clearSearch.addEventListener("click", function () {
    els.search.value = ""; state.q = ""; els.clearSearch.hidden = true;
    renderGrid(); els.search.focus();
  });
  els.sort.addEventListener("change", function () { state.sort = els.sort.value; renderGrid(); });
  els.catNav.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cat]"); if (!b) return;
    state.cat = b.getAttribute("data-cat"); renderGrid();
  });
  $("resetFilters").addEventListener("click", function () {
    state.q = ""; state.cat = "all"; els.search.value = ""; els.clearSearch.hidden = true; renderGrid();
  });
  $("heroBrowse").addEventListener("click", function () {
    document.getElementById("catalog").scrollIntoView({ behavior: "smooth" });
  });

  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add]");
    if (add) { addToCart(add.getAttribute("data-add")); return; }
    var wish = e.target.closest("[data-wish]");
    if (wish) { toggleWish(wish.getAttribute("data-wish")); return; }
    var det = e.target.closest("[data-detail]");
    if (det) { openDetail(det.getAttribute("data-detail")); return; }
    var inc = e.target.closest("[data-inc]");
    if (inc) { addToCart(inc.getAttribute("data-inc"), true); return; }
    var dec = e.target.closest("[data-dec]");
    if (dec) {
      var id = dec.getAttribute("data-dec");
      cart[id] = (cart[id] || 1) - 1;
      if (cart[id] <= 0) delete cart[id];
      save(CART_KEY, cart); renderDrawer(); return;
    }
    var rem = e.target.closest("[data-remove]");
    if (rem) {
      var rid = rem.getAttribute("data-remove");
      if (state.drawerTab === "wish" && !state.getAll) toggleWish(rid);
      else { delete cart[rid]; save(CART_KEY, cart); renderDrawer(); toast("Removed " + byId[rid].name + " from cart"); }
    }
  });

  $("detailClose").addEventListener("click", closeDetail);
  $("detailAdd").addEventListener("click", function () {
    if (!state.detailId) return;
    addToCart(state.detailId);
    $("detailAdd").textContent = "🛒 In cart (" + cart[state.detailId] + ") — add another";
  });
  $("detailWish").addEventListener("click", function () { if (state.detailId) toggleWish(state.detailId); });

  els.cartBtn.addEventListener("click", function () { openDrawer("cart"); });
  els.wishBtn.addEventListener("click", function () { openDrawer("wish"); });
  $("drawerClose").addEventListener("click", closeDrawer);
  els.tabCart.addEventListener("click", function () { state.drawerTab = "cart"; state.getAll = false; renderDrawer(); });
  els.tabWish.addEventListener("click", function () { state.drawerTab = "wish"; state.getAll = false; renderDrawer(); });
  $("getAllBtn").addEventListener("click", function () {
    if (!Object.keys(cart).length) return;
    state.getAll = true; renderDrawer();
    toast("🎁 Everything free — open your items below");
  });
  $("clearCartBtn").addEventListener("click", function () {
    cart = {}; save(CART_KEY, cart); renderDrawer(); toast("Cart cleared — everything's still free");
  });
  els.overlay.addEventListener("click", function () {
    if (!els.modal.hidden) closeDetail();
    if (!els.drawer.hidden) closeDrawer();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!els.modal.hidden) closeDetail();
    else if (!els.drawer.hidden) closeDrawer();
  });

  /* ---------- init ---------- */
  renderHero();
  renderGrid();
  renderBadges();
})();

"use strict";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function api(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}
/* ---- Google/Bing-style navigation ----
   Blue result links navigate the SAME TAB directly to the website, so no
   embedding block can stop any site from working. Back returns to Nexus
   with the query, tab, results and scroll restored. /view is only the
   optional small "Preview in Nexus" button (YouTube embeds play there). */
function previewUrl(url, title, q) {
  const clean = window.NexusEmbed?.normalize ? NexusEmbed.normalize(url) : url;
  return "/view?url=" + encodeURIComponent(clean || url) +
    (title ? "&title=" + encodeURIComponent(title) : "") +
    (q ? "&q=" + encodeURIComponent(q) : "");
}
const viewerUrl = previewUrl; // old name kept for optional-preview callers
function directUrl(url) {
  return (window.NexusEmbed?.normalize ? NexusEmbed.normalize(url) : "") || url;
}
function openExternal(url) { saveSearchState(); location.href = directUrl(url); }
function openPreview(url, title) { saveSearchState(); location.href = previewUrl(url, title || "", $("#q")?.value.trim() || ""); }
function previewButton(url, title, q) {
  return `<a class="g-preview-btn" href="${esc(previewUrl(url, title, q))}" title="Optional preview inside Nexus">Preview in Nexus</a>`;
}
function siteNameOf(r) {
  if (r.siteName) return r.siteName;
  const d = String(r.domain || "").toLowerCase();
  const base = d.replace(/^(www|m|en)\./, "").split(".")[0];
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "Web";
}
function breadcrumbOf(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean).slice(0, 3).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
    return u.origin + (parts.length ? " › " + parts.join(" › ") : "");
  } catch { return url; }
}
const KNOWN_SITELINKS = {
  "en.wikipedia.org": [["Main Page", "https://en.wikipedia.org/wiki/Main_Page"], ["Contents", "https://en.wikipedia.org/wiki/Wikipedia:Contents"], ["Random article", "https://en.wikipedia.org/wiki/Special:Random"]],
  "youtube.com": [["Trending", "https://www.youtube.com/feed/trending"], ["Shorts", "https://www.youtube.com/shorts"], ["Subscriptions", "https://www.youtube.com/feed/subscriptions"]],
  "github.com": [["Explore", "https://github.com/explore"], ["Trending", "https://github.com/trending"], ["Topics", "https://github.com/topics"]],
};
function sitelinksHtml(r, all) {
  const host = (() => { try { return new URL(r.url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const same = (all || []).filter((x) => x !== r && (() => { try { return new URL(x.url).hostname.replace(/^www\./, "") === host; } catch { return false; } })())
    .slice(0, 4).map((x) => [x.title, x.url]);
  const links = same.length ? same : (KNOWN_SITELINKS[host] || []);
  if (!links.length) return "";
  return `<div class="g-sitelinks">${links.map(([t, u]) =>
    `<a href="${esc(directUrl(u))}" data-page-url="${esc(u)}">${esc(String(t).slice(0, 60))}</a>`).join("")}</div>`;
}
function peopleAlsoAskHtml(q) {
  const clean = q.replace(/\?+$/, "").trim();
  if (clean.split(/\s+/).length < 2) return "";
  const questions = [
    `What is ${clean}?`, `How does ${clean} work?`, `Why is ${clean} important?`, `When did ${clean} start?`,
  ];
  return `<div class="g-paa"><h3>People also ask</h3>${questions.map((qq) =>
    `<details><summary>${esc(qq)}</summary><p class="muted">Search Nexus for this question to see sources and an AI Overview.</p><p><button type="button" class="g-btn" data-related-q="${esc(qq)}">Search: ${esc(qq)}</button></p></details>`).join("")}</div>`;
}
function relatedHtml(q) {
  return `<div class="g-related" id="relatedSearches"><h3>Related searches</h3><div class="g-related-grid" id="relatedGrid"><span class="muted small">Loading…</span></div></div>`;
}
async function loadRelated(q) {
  const grid = $("#relatedGrid"); if (!grid) return;
  let items = [];
  try {
    const r = await fetch("/api/suggest?q=" + encodeURIComponent(q));
    const d = await r.json();
    items = (d.suggestions || []).filter((x) => x && x.toLowerCase() !== q.toLowerCase()).slice(0, 8);
  } catch {}
  if (!items.length) items = [q + " news", q + " wikipedia", q + " images", q + " near me", "best " + q, q + " explained"];
  if (!grid.isConnected) return;
  grid.innerHTML = items.map((x) => `<button type="button" class="g-related-chip" data-related-q="${esc(x)}">🔍 ${esc(x)}</button>`).join("");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-related-q]");
  if (!b) return;
  $("#q").value = b.dataset.relatedQ;
  setSearchTab("all");
  $("#searchForm").requestSubmit();
});
function resultHtml(r, q, all) {
  const host = (() => { try { return new URL(r.url).hostname; } catch { return r.domain || ""; } })();
  return `<div class="result g-result">
    <div class="g-result-head">
      <span class="g-favicon"><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span>
      <span class="g-result-site"><span class="g-site-name">${esc(siteNameOf(r))}</span>
      <span class="g-breadcrumb">${esc(breadcrumbOf(r.url))}</span></span>
    </div>
    <h3><a href="${esc(directUrl(r.url))}" data-page-url="${esc(r.url)}">${esc(r.title)}</a></h3>
    <p>${r.date ? `<span class="g-date">${esc(r.date)} — </span>` : ""}${esc(r.snippet || "")}</p>
    ${sitelinksHtml(r, all)}
    <div class="g-result-actions">${r.indexed ? `<span class="g-indexed-badge" title="Ranked from the stored Nexus index (412-doc seed + crawler, cap 5000)">Nexus index</span>` : ""}${previewButton(r.url, r.title, q)}</div>
  </div>`;
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("#results a[data-page-url], #discoverFeed a[data-page-url], #tabSearchOut a[data-page-url], #results .g-preview-btn, #results .wiki-panel a");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
  saveSearchState(); // normal same-tab anchor navigation; Back restores this
});
$("#logout").onclick = async () => { try { sessionStorage.removeItem("nexus2-logo-session"); } catch {} await api("/api/logout"); location.href = "/signin"; };
fetch("/api/me").then((r) => r.json()).then((d) => {
  $("#who").textContent = d.name ? `Signed in as ${d.name}` : "";
  const f = d.features || {};
  const cards = [
    ["AI", f.groqConfigured ? "Nexus AI® connected" : f.localAiConfigured ? "Local AI connected" : "Not configured — add GROQ_API_KEY"],
    ["Tools admin", f.adminConfigured ? "Admin password set" : "Set NEXUS_ADMIN_PASSWORD"],
    ["Computer control", f.companionOnline ? "Companion online" : f.companionConfigured ? "Companion offline" : "Set NEXUS_COMPANION_TOKEN"],
    ["Vision", f.visionConfigured ? "Configured" : "Optional: GROQ_VISION_MODEL"],
  ];
  $("#statusGrid").innerHTML = cards.map(([t, v]) => `<div class="card"><div class="muted small">${esc(t)}</div><strong>${esc(v)}</strong></div>`).join("");
}).catch(() => {});


/* ---- Wikipedia panel on search results (never blank) ---- */
let wikiPanelSeq = 0;
async function loadWikiPanel(q) {
  const seq = ++wikiPanelSeq;
  const slot = document.createElement("div");
  slot.className = "result wiki-panel";
  slot.innerHTML = `<div class="muted small">📚 Wikipedia</div><p class="muted">Loading Wikipedia…</p>`;
  const resultsEl = $("#results");
  resultsEl.prepend(slot);
  const searchUrl = "https://en.wikipedia.org/w/index.php?search=" + encodeURIComponent(q);
  try {
    const r = await fetch("/api/flagship/wiki?q=" + encodeURIComponent(q), { credentials: "same-origin" });
    const d = await r.json().catch(() => ({}));
    if (seq !== wikiPanelSeq || !slot.isConnected) return;
    if (!r.ok || !d.extract) {
      slot.innerHTML = `<div class="muted small">📚 Wikipedia</div><p class="muted">No Wikipedia article found for “${esc(q)}”.</p><p><a href="${esc(directUrl(d.searchUrl || searchUrl))}">Search Wikipedia</a> ${previewButton(d.searchUrl || searchUrl, "Search Wikipedia", q)}</p>`;
      return;
    }
    const thumb = d.thumbnail && /^https:\/\//.test(d.thumbnail) ? d.thumbnail : "";
    const url = /^https:\/\//.test(d.url || "") ? d.url : searchUrl;
    slot.innerHTML = `<div class="muted small">📚 Wikipedia${d.description ? " · " + esc(d.description) : ""}</div>` +
      (thumb ? `<img class="wiki-thumb" src="${esc(thumb)}" alt="${esc(d.title || q)}" loading="lazy" referrerpolicy="no-referrer">` : "") +
      `<h3>${esc(d.title || q)}</h3><p>${esc(String(d.extract).slice(0, 700))}</p>` +
      `<p><a href="${esc(directUrl(url))}">Read more on Wikipedia</a> ${previewButton(url, d.title || "Wikipedia", q)}</p>`;
    const img = slot.querySelector("img");
    if (img) img.addEventListener("error", () => img.remove());
  } catch {
    if (seq !== wikiPanelSeq || !slot.isConnected) return;
    slot.innerHTML = `<div class="muted small">📚 Wikipedia</div><p class="muted">Wikipedia is unavailable right now.</p><p><a href="${esc(directUrl(searchUrl))}">Search Wikipedia</a> ${previewButton(searchUrl, "Search Wikipedia", q)}</p>`;
  }
}

let searchTab = "all";
const TAB_TYPES = { all: "web", videos: "videos", news: "news", images: "images", shopping: "shopping", maps: "maps", shortvideos: "shortvideos" };
function setSearchTab(tab) {
  searchTab = TAB_TYPES[tab] ? tab : "all";
  document.querySelectorAll("[data-gtab]").forEach((b) => {
    const on = b.dataset.gtab === searchTab;
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  const sel = $("#type"); if (sel) sel.value = searchTab === "images" ? "images" : "web";
}
const SEARCH_STATE_KEY = "nexus2-search-state";
function saveSearchState() {
  try {
    const q = $("#q")?.value.trim() || "";
    const results = $("#results");
    if (!q || !results?.innerHTML.trim()) return;
    sessionStorage.setItem(SEARCH_STATE_KEY, JSON.stringify({
      q, tab: searchTab, type: $("#type")?.value || "web",
      msg: $("#searchMsg")?.textContent || "", html: results.innerHTML.slice(0, 450000),
      scrollY: window.scrollY, at: Date.now(),
    }));
  } catch {}
}
function syncSearchUrl(q) {
  try {
    const u = new URL(location.href);
    if (q) u.searchParams.set("q", q); else u.searchParams.delete("q");
    if (searchTab !== "all") u.searchParams.set("tab", searchTab); else u.searchParams.delete("tab");
    history.replaceState({ nexusSearch: q, tab: searchTab }, "", u);
  } catch {}
}
function restoreSearchFromUrl() {
  const params = new URLSearchParams(location.search);
  const q = (params.get("q") || "").trim();
  const tab = params.get("tab") || "all";
  if (!q) return false;
  $("#q").value = q;
  setSearchTab(TAB_TYPES[tab] ? tab : "all");
  try {
    const state = JSON.parse(sessionStorage.getItem(SEARCH_STATE_KEY) || "null");
    if (state && state.q === q && state.tab === searchTab && state.html && Date.now() - state.at < 60 * 60 * 1000) {
      $("#results").innerHTML = state.html;
      $("#searchMsg").textContent = state.msg || "";
      const tabsEl = $("#gTabs"); if (tabsEl) tabsEl.hidden = false;
      requestAnimationFrame(() => window.scrollTo(0, Number(state.scrollY) || 0));
      return true;
    }
  } catch {}
  setTimeout(() => $("#searchForm").requestSubmit(), 0);
  return true;
}
window.addEventListener("pagehide", saveSearchState);
window.addEventListener("pageshow", (e) => { if (e.persisted) restoreSearchFromUrl(); });
function overviewHtml(q, results) {
  const top = results.slice(0, 5);
  const sentences = top.map((r) => String(r.snippet || "").trim()).filter(Boolean).slice(0, 3);
  const sources = top.map((r, i) =>
    `<a class="g-source-chip" href="${esc(directUrl(r.url))}" data-page-url="${esc(r.url)}">[${i + 1}] ${esc(siteNameOf(r))}</a>`).join(" ");
  return `<div class="g-overview" id="aiOverview">
    <div class="g-overview-head">✦ AI Overview</div>
    <div class="g-overview-body" id="aiOverviewBody">${esc(sentences.join(" ") || "No summary yet — the sources below are the best matches.")}</div>
    <div class="g-overview-sources">${sources}</div>
    <div class="g-overview-note">Generated by Nexus AI® from the sources below — check the sources for anything important.</div>
  </div>`;
}
async function enhanceOverview(q, results) {
  const body = $("#aiOverviewBody"); if (!body || !results.length) return;
  try {
    const src = results.slice(0, 5).map((r, i) => `[${i + 1}] ${r.title} (${r.domain}): ${String(r.snippet || "").slice(0, 280)}`).join("\n");
    const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: `Write a short AI overview answering "${q}" in 3-5 sentences or bullets, using ONLY these search sources and citing them like [1]. Say if they disagree or are unsure.\n\n${src}` }] }) });
    if (!r.ok) return;
    const raw = await r.text();
    const text = raw.split("\n").map((line) => { try { return JSON.parse(line).content || ""; } catch { return ""; } }).join("").trim();
    if (text && body.isConnected) body.innerHTML = esc(text).replace(/\n/g, "<br>");
  } catch {}
}
async function loadMapCard(q) {
  const slot = $("#nexusMapSlot"), msg = $("#nexusMapMsg");
  if (!slot) return;
  try {
    const r = await fetch("/api/geocode?q=" + encodeURIComponent(q));
    const d = await r.json();
    if (!slot.isConnected) return;
    if (d.found && isFinite(d.lat) && isFinite(d.lon)) {
      const dx = 0.04, dy = 0.025;
      const bbox = [d.lon - dx, d.lat - dy, d.lon + dx, d.lat + dy].join("%2C");
      slot.innerHTML = `<iframe class="g-map-frame" title="Map of ${esc(q)}" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${d.lat}%2C${d.lon}"></iframe>`;
      if (msg) msg.textContent = d.name || q;
    } else if (msg) msg.textContent = "No exact place found — try a city, address or landmark, or open OpenStreetMap below.";
  } catch { if (msg) msg.textContent = "Map lookup unavailable right now — open OpenStreetMap below."; }
}
$("#searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const rawQ = $("#q").value.trim();
  const type = TAB_TYPES[searchTab] || $("#type").value;
  if (typeof handleBang === "function" && handleBang(rawQ)) return;
  const asUrl = !/\s/.test(rawQ) && /^(https?:\/\/|www\.|[a-z0-9-]+\.[a-z]{2,}(\/\S*)?$|[a-z0-9-]+\.$)/i.test(rawQ)
    ? directUrl(rawQ) : "";
  if (asUrl && !/^(nexus|search)$/i.test(rawQ)) { location.href = asUrl; return; }
  syncSearchUrl(rawQ);
  const q = typeof applySearchModifiers === "function" ? applySearchModifiers(rawQ) : rawQ;
  $("#searchMsg").textContent = "Searching…"; $("#results").innerHTML = "";
  const calc = typeof tryCalculator === "function" ? tryCalculator(rawQ) : null;
  const calcHtml = calc ? `<div class="result"><h3>🧮 ${esc(calc.title)}</h3><p>${calc.body}</p></div>` : "";
  const enc = encodeURIComponent(rawQ);
  const externalHtml = `<p class="muted">Try this search on:</p><p>
    <a class="g-btn" href="https://www.google.com/search?q=${enc}">Google</a>
    <a class="g-btn" href="https://www.bing.com/search?q=${enc}">Bing</a>
    <a class="g-btn" href="https://duckduckgo.com/?q=${enc}">DuckDuckGo</a></p>`;
  try {
    const d = await api("/api/search", { q, type });
    $("#searchMsg").textContent = `${d.results.length} results${d.index?.matched ? ` · ${d.index.matched} from Nexus index` : ""} — click a blue link to open the website`;
    const tabsEl = $("#gTabs"); if (tabsEl) tabsEl.hidden = false;
    const mapsHtml = searchTab === "maps" ? `<div class="g-map-card" id="nexusMapCard"><div class="muted small">🗺️ Maps · OpenStreetMap</div><p class="muted" id="nexusMapMsg">Finding “${esc(rawQ)}”…</p><div id="nexusMapSlot"></div><p><a href="https://www.openstreetmap.org/search?query=${enc}">Open in OpenStreetMap</a> · <a href="https://www.google.com/maps/search/${enc}">Google Maps</a></p></div>` : "";
    $("#results").innerHTML = calcHtml + mapsHtml + (type === "images"
      ? `<div class="imgs">${d.results.map((r) => `<figure class="g-image-result"><a href="${esc(directUrl(r.url))}" data-page-url="${esc(r.url)}"><img src="${esc(r.image)}" alt="${esc(r.title)}" loading="lazy"></a><figcaption><a href="${esc(directUrl(r.url))}" data-page-url="${esc(r.url)}">${esc(r.title)}</a>${previewButton(r.url, r.title, rawQ)}</figcaption></figure>`).join("")}</div>`
      : (searchTab === "all" && d.results.length ? overviewHtml(rawQ, d.results) : "") +
        d.results.map((r) => resultHtml(r, rawQ, d.results)).join("") +
        (searchTab === "all" && d.results.length ? peopleAlsoAskHtml(rawQ) + relatedHtml(rawQ) : ""));
    if (!d.results.length && !calc) $("#results").innerHTML = "<p class='muted'>No results came back from the search service.</p>" + externalHtml;
    saveSearchState();
    if (searchTab === "all" && d.results.length) { enhanceOverview(rawQ, d.results); loadRelated(rawQ); }
    if (searchTab === "maps" && rawQ) loadMapCard(rawQ);
    if (type !== "images" && searchTab !== "maps" && rawQ) loadWikiPanel(rawQ);
    $("#results").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (err) {
    $("#searchMsg").textContent = "Search failed: " + err.message;
    $("#results").innerHTML = calcHtml + externalHtml;
  }
});

/* Google-style results tabs: All / Videos / News / Images / Shopping / Short videos / More / Tools */
document.querySelectorAll("[data-gtab]").forEach((b) => b.onclick = () => {
  setSearchTab(b.dataset.gtab);
  if ($("#q").value.trim()) $("#searchForm").requestSubmit(); else $("#q").focus();
});
$("#gMoreBtn")?.addEventListener("click", () => { const m = $("#gMoreMenu"); if (m) m.hidden = !m.hidden; });
document.querySelectorAll("[data-gmore]").forEach((b) => b.onclick = () => {
  const m = $("#gMoreMenu"); if (m) m.hidden = true;
  const kind = b.dataset.gmore, q = $("#q").value.trim();
  if (kind === "finance") { location.href = "/stocks"; return; }
  if (!q) { $("#q").focus(); return; }
  if (kind === "maps") { setSearchTab("maps"); $("#searchForm").requestSubmit(); return; }
  const suffix = { books: " book", flights: " flights tickets" }[kind] || "";
  setSearchTab("all");
  $("#q").value = q + suffix;
  $("#searchForm").requestSubmit();
});
$("#gToolsBtn")?.addEventListener("click", () => {
  const d = document.querySelector(".president-more");
  if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
});
restoreSearchFromUrl();
const history = [];
function bubble(text, cls) { const d = document.createElement("div"); d.className = "bubble " + cls; d.textContent = text; $("#chat").appendChild(d); $("#chat").scrollTop = 1e9; return d; }
$("#aiForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("#aiInput").value.trim(); if (!text) return;
  $("#aiInput").value = ""; bubble(text, "user"); history.push({ role: "user", content: text });
  const out = bubble("Thinking…", "ai"); let acc = "";
  try {
    const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || "AI failed."); }
    const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() || "";
      for (const line of lines) { try { const o = JSON.parse(line); if (o.content) { acc += o.content; out.textContent = acc; } if (o.error) out.textContent = o.error; } catch {} }
      $("#chat").scrollTop = 1e9;
    }
    if (acc) { history.push({ role: "assistant", content: acc });
      try { const chats = JSON.parse(localStorage.getItem("nexus2-chats") || "[]");
        chats.unshift({ title: history[0].content.slice(0, 60), at: new Date().toISOString(), messages: history.slice(-30) });
        localStorage.setItem("nexus2-chats", JSON.stringify(chats.slice(0, 30))); } catch {}
    }
  } catch (err) { out.textContent = err.message; }
});

/* customization + widgets + voice */
function applyLook() {
  const light = localStorage.getItem("nexus2-theme") === "light";
  const r = document.documentElement.style;
  r.setProperty("--bg", light ? "#eef3fa" : "#060b14");
  r.setProperty("--panel", light ? "#ffffff" : "#0b1524");
  r.setProperty("--panel2", light ? "#f4f8fd" : "#0e1c30");
  r.setProperty("--text", light ? "#12233a" : "#e8f0fa");
  r.setProperty("--muted", light ? "#4c637e" : "#93a9c4");
  r.setProperty("--line", light ? "#c4d4e8" : "#1d3350");
  r.setProperty("--accent", localStorage.getItem("nexus2-accent") || "#3f8cff");
  try { applySearchBg(); } catch { document.body.style.background = localStorage.getItem("nexus2-wall") || ""; }
  const hidden = JSON.parse(localStorage.getItem("nexus2-hidden-widgets") || "[]");
  document.querySelectorAll("[data-widget]").forEach((w) => { w.style.display = hidden.includes(w.dataset.widget) ? "none" : ""; });
  $("#widgetToggles").innerHTML = [...document.querySelectorAll("[data-widget]")].map((w) =>
    `<label class="small"><input type="checkbox" data-wtoggle="${w.dataset.widget}" ${hidden.includes(w.dataset.widget) ? "" : "checked"} style="width:auto"> ${w.dataset.widget}</label>`).join("");
}
$("#dashTheme").onclick = () => { try { const st=JSON.parse(localStorage.getItem("nexus2-settings")||"{}"); st.autoTheme=false; localStorage.setItem("nexus2-settings",JSON.stringify(st)); } catch {} localStorage.setItem("nexus2-theme", localStorage.getItem("nexus2-theme") === "light" ? "dark" : "light"); document.body.classList.remove("ambient-morning","ambient-midday","ambient-dusk","ambient-night"); applyLook(); };
$("#accentSel").value = localStorage.getItem("nexus2-accent") || "#3f8cff";
$("#accentSel").onchange = () => { localStorage.setItem("nexus2-accent", $("#accentSel").value); applyLook(); };
$("#wallSel").value = localStorage.getItem("nexus2-wall") || "";
$("#wallSel").onchange = () => { localStorage.setItem("nexus2-wall", $("#wallSel").value); applyLook(); };
$("#widgetToggles").addEventListener("change", (e) => {
  const t = e.target.closest("[data-wtoggle]"); if (!t) return;
  let hidden = JSON.parse(localStorage.getItem("nexus2-hidden-widgets") || "[]");
  hidden = t.checked ? hidden.filter((x) => x !== t.dataset.wtoggle) : [...hidden, t.dataset.wtoggle];
  localStorage.setItem("nexus2-hidden-widgets", JSON.stringify(hidden)); applyLook();
});
applyLook();

const WCODE = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Fog", 51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 61: "Rain", 63: "Rain", 65: "Heavy rain", 71: "Snow", 73: "Snow", 75: "Heavy snow", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorm" };
async function loadWeather(city) {
  $("#weatherOut").textContent = "Loading…";
  try {
    const r = await fetch("/api/weather?q=" + encodeURIComponent(city));
    const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed");
    const c = d.current || {}, daily = d.daily || {};
    $("#weatherOut").innerHTML = `<strong>${esc(d.place)}</strong><br>${c.temperature_2m}°C · ${esc(WCODE[c.weather_code] || "")} · humidity ${c.relative_humidity_2m}% · wind ${c.wind_speed_10m} km/h` +
      (daily.time ? "<br>" + daily.time.map((t, i) => `${t.slice(5)}: ${daily.temperature_2m_min[i]}–${daily.temperature_2m_max[i]}°C, rain ${daily.precipitation_probability_max[i] ?? "-"}%`).join("<br>") : "");
    localStorage.setItem("nexus2-city", city);
  } catch (e) { $("#weatherOut").textContent = e.message; }
}
$("#weatherForm").addEventListener("submit", (e) => { e.preventDefault(); loadWeather($("#weatherCity").value.trim()); });
if (localStorage.getItem("nexus2-city")) { $("#weatherCity").value = localStorage.getItem("nexus2-city"); loadWeather($("#weatherCity").value); }

function drawSpark(values) {
  const c = $("#spark"), ctx = c.getContext("2d"); ctx.clearRect(0, 0, c.width, c.height);
  if (!values || values.length < 2) return;
  const min = Math.min(...values), max = Math.max(...values), range = max - min || 1;
  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent") || "#3f8cff";
  ctx.lineWidth = 3; ctx.beginPath();
  values.forEach((v, i) => { const x = i / (values.length - 1) * (c.width - 16) + 8, y = c.height - 12 - (v - min) / range * (c.height - 24); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke();
}
async function loadStocks(symbols) {
  try {
    const r = await fetch("/api/stocks?symbols=" + encodeURIComponent(symbols));
    const d = await r.json(); if (!r.ok) throw new Error(d.error || "Failed");
    $("#stockOut").innerHTML = d.stocks.map((s) => s.error
      ? `<div>${esc(s.symbol)}: ${esc(s.error)}</div>`
      : `<div><strong>${esc(s.symbol)}</strong> $${s.price} <span class="${s.change >= 0 ? "ok" : "err"}">${s.change >= 0 ? "+" : ""}${s.change} (${s.changePct}%)</span> <span class="small">${esc(s.date)}</span></div>`).join("") +
      `<div class="small">${esc(d.source)}</div>`;
    const first = d.stocks.find((s) => s.spark); if (first) drawSpark(first.spark);
  } catch (e) { $("#stockOut").textContent = e.message; }
}
$("#stockForm").addEventListener("submit", (e) => { e.preventDefault(); const s = $("#stockSym").value.trim().toUpperCase(); if (s) loadStocks(s.includes(".") ? s : s + ".US"); });
loadStocks("NVDA.US,KLAC.US");

/* voice mode */
$("#voiceBtn").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $("#voiceMsg").textContent = "Voice input not supported in this browser (try Chrome/Edge)."; return; }
  const rec = new SR(); rec.lang = "en-US"; rec.interimResults = false;
  $("#voiceMsg").textContent = "Listening…";
  rec.onresult = (e) => { $("#aiInput").value = e.results[0][0].transcript; $("#voiceMsg").textContent = ""; $("#aiForm").requestSubmit(); };
  rec.onerror = () => { $("#voiceMsg").textContent = "Voice input failed."; };
  rec.start();
};
/* speak replies: observer on chat. Nexus AI talks slower by default
   (0.85x; slider in the AI bar, persisted in nexus2-ai-prefs). While a
   reply is streaming/revealing (window.NexusAiSpeech.busy, set by
   mega-ai.js) nothing is spoken, so a partial reveal is never read aloud;
   a reply the user stopped is suppressed the same way. */
let lastSpoken = "";
function nexusAiTtsRate() {
  if (typeof window.NexusAiTtsRate === "function") return window.NexusAiTtsRate();
  try {
    const v = Number(JSON.parse(localStorage.getItem("nexus2-ai-prefs") || "{}").ttsRate);
    if (v) return Math.min(1.2, Math.max(0.6, v));
  } catch {}
  return 0.85;
}
setInterval(() => {
  if (!$("#ttsToggle")?.checked) return;
  if (window.NexusAiSpeech?.busy) return;
  const bubbles = document.querySelectorAll("#chat .bubble.ai");
  const last = bubbles[bubbles.length - 1];
  if (last && last.textContent && last.textContent !== "Thinking…" && last.textContent !== lastSpoken &&
      last.textContent !== window.NexusAiSpeech?.suppress && !speechSynthesis.speaking) {
    lastSpoken = last.textContent;
    const utter = new SpeechSynthesisUtterance(lastSpoken.slice(0, 600));
    utter.rate = nexusAiTtsRate();
    speechSynthesis.speak(utter);
  }
}, 1500);

/* suggestion chips (old Nexus hero) */
document.querySelectorAll(".suggestions [data-query]").forEach((b) => {
  b.onclick = () => { $("#q").value = b.dataset.query; $("#searchForm").requestSubmit(); };
});

/* ---- media player ---- */
const mediaState = { items: [], index: -1, loop: false, shuffle: false };
try {
  const saved = JSON.parse(localStorage.getItem("nexus2-media") || "[]");
  if (Array.isArray(saved)) mediaState.items = saved.filter((i) => i && i.url).map((i) => ({ ...i, saved: true }));
} catch {}

function mediaKind(url, mime) {
  const u = String(url || "");
  if (mime) {
    if (mime.startsWith("video/")) return "video";
    if (mime.startsWith("audio/")) return "audio";
    if (mime.startsWith("image/")) return "image";
  }
  if (/(?:youtube\.com\/(?:watch|shorts|live|embed)|youtu\.be\/)/i.test(u)) return "youtube";
  if (/vimeo\.com\/\d+/i.test(u)) return "vimeo";
  const path = u.split(/[?#]/)[0].toLowerCase();
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(path)) return "video";
  if (/\.(mp3|wav|ogg|oga|m4a|flac|aac)$/.test(path)) return "audio";
  if (/\.(jpe?g|png|gif|webp|avif|svg|bmp)$/.test(path)) return "image";
  return "video";
}
function mediaTitle(url) {
  try {
    const u = new URL(url);
    if (/youtube|youtu\.be/i.test(u.hostname)) return "YouTube video";
    if (/vimeo/i.test(u.hostname)) return "Vimeo video";
    const name = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || "");
    return name || u.hostname;
  } catch { return String(url).slice(0, 80); }
}
function youtubeId(url) {
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
  return m ? m[1] : "";
}
function saveMedia() {
  try {
    localStorage.setItem("nexus2-media", JSON.stringify(
      mediaState.items.filter((i) => i.saved).map(({ url, title, kind }) => ({ url, title, kind }))));
  } catch {}
}
function renderPlaylist() {
  const list = $("#mediaList");
  if (!mediaState.items.length) {
    list.innerHTML = '<li class="media-empty-list">Playlist is empty — add a link or files above.</li>';
    return;
  }
  list.innerHTML = mediaState.items.map((item, i) =>
    `<li class="media-item${i === mediaState.index ? " active" : ""}">
      <span class="media-kind">${esc(item.kind)}</span>
      <button type="button" class="media-title" data-media-play="${i}" title="${esc(item.title)}">${i === mediaState.index ? "▶ " : ""}${esc(item.title)}</button>
      <button type="button" class="media-remove" data-media-remove="${i}" title="Remove" aria-label="Remove">×</button>
    </li>`).join("");
}
function stopMedia() {
  const v = $("#mediaVideo");
  v.pause(); v.removeAttribute("src"); v.load(); v.hidden = true;
  const f = $("#mediaFrame");
  f.removeAttribute("src"); f.hidden = true;
  $("#mediaImage").hidden = true;
}
function playMedia(i) {
  const item = mediaState.items[i];
  if (!item) return;
  mediaState.index = i;
  stopMedia();
  $("#mediaEmpty").hidden = true;
  $("#mediaMsg").textContent = "";
  $("#mediaNow").textContent = "Now playing: " + item.title;
  const speed = Number($("#mediaSpeed").value) || 1;
  if (item.kind === "youtube" || item.kind === "vimeo") {
    const f = $("#mediaFrame");
    if (item.kind === "youtube") {
      const id = youtubeId(item.url);
      f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0${mediaState.loop ? `&loop=1&playlist=${encodeURIComponent(id)}` : ""}`;
    } else {
      const id = (item.url.match(/vimeo\.com\/(\d+)/i) || [])[1] || "";
      f.src = `https://player.vimeo.com/video/${encodeURIComponent(id)}?autoplay=1${mediaState.loop ? "&loop=1" : ""}`;
    }
    f.hidden = false;
  } else if (item.kind === "image") {
    const img = $("#mediaImage");
    img.src = item.url; img.alt = item.title; img.hidden = false;
  } else {
    const v = $("#mediaVideo");
    v.src = item.url;
    v.loop = mediaState.loop;
    v.playbackRate = speed;
    v.hidden = false;
    v.play().catch(() => { $("#mediaMsg").textContent = "Press play on the player to start."; });
  }
  renderPlaylist();
}
function stepMedia(dir) {
  const n = mediaState.items.length;
  if (!n) return;
  let next;
  if (mediaState.shuffle && n > 1) {
    do { next = Math.floor(Math.random() * n); } while (next === mediaState.index);
  } else {
    next = mediaState.index < 0 ? 0 : (mediaState.index + dir + n) % n;
  }
  playMedia(next);
}
function addMedia(item, play) {
  mediaState.items.push(item);
  saveMedia(); renderPlaylist();
  if (play) playMedia(mediaState.items.length - 1);
}

$("#mediaUrlForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const url = $("#mediaUrl").value.trim();
  if (!url) return;
  let parsed;
  try { parsed = new URL(url); } catch { $("#mediaMsg").textContent = "That link does not look like a valid URL."; return; }
  if (!/^https?:$/.test(parsed.protocol)) { $("#mediaMsg").textContent = "Only http/https links can be played."; return; }
  $("#mediaUrl").value = "";
  addMedia({ url, title: mediaTitle(url), kind: mediaKind(url), saved: true }, true);
});
$("#mediaFiles").addEventListener("change", (e) => {
  const files = [...e.target.files];
  if (!files.length) return;
  const firstNew = mediaState.items.length;
  files.forEach((file) => {
    mediaState.items.push({ url: URL.createObjectURL(file), title: file.name, kind: mediaKind(file.name, file.type), saved: false });
  });
  renderPlaylist();
  playMedia(firstNew);
  e.target.value = "";
});
$("#mediaList").addEventListener("click", (e) => {
  const play = e.target.closest("[data-media-play]");
  const remove = e.target.closest("[data-media-remove]");
  if (play) { playMedia(Number(play.dataset.mediaPlay)); return; }
  if (!remove) return;
  const i = Number(remove.dataset.mediaRemove);
  const [gone] = mediaState.items.splice(i, 1);
  if (gone && !gone.saved && gone.url.startsWith("blob:")) URL.revokeObjectURL(gone.url);
  if (i === mediaState.index) {
    mediaState.index = -1; stopMedia();
    $("#mediaEmpty").hidden = false;
    $("#mediaNow").textContent = "Nothing playing yet.";
  } else if (i < mediaState.index) mediaState.index -= 1;
  saveMedia(); renderPlaylist();
});
$("#mediaClear").onclick = () => {
  mediaState.items = mediaState.items.filter((i) => !i.saved);
  mediaState.index = -1; stopMedia();
  $("#mediaEmpty").hidden = false;
  $("#mediaNow").textContent = "Nothing playing yet.";
  saveMedia(); renderPlaylist();
};
$("#mediaPrev").onclick = () => stepMedia(-1);
$("#mediaNext").onclick = () => stepMedia(1);
$("#mediaLoop").onclick = () => {
  mediaState.loop = !mediaState.loop;
  $("#mediaLoop").setAttribute("aria-pressed", String(mediaState.loop));
  $("#mediaVideo").loop = mediaState.loop;
  const cur = mediaState.items[mediaState.index];
  if (cur && (cur.kind === "youtube" || cur.kind === "vimeo")) playMedia(mediaState.index);
};
$("#mediaShuffle").onclick = () => {
  mediaState.shuffle = !mediaState.shuffle;
  $("#mediaShuffle").setAttribute("aria-pressed", String(mediaState.shuffle));
};
$("#mediaSpeed").onchange = () => { $("#mediaVideo").playbackRate = Number($("#mediaSpeed").value) || 1; };
$("#mediaVideo").addEventListener("ended", () => {
  if (mediaState.loop) return;
  if (mediaState.items.length > 1) stepMedia(1);
});
$("#mediaVideo").addEventListener("error", () => {
  if (mediaState.index >= 0) $("#mediaMsg").textContent = "This file/link could not be played in the browser. Try another link or format (MP4/WebM/MP3 work best).";
});
$("#mediaFs").onclick = () => {
  const stage = $("#mediaStage");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => { $("#mediaMsg").textContent = "Fullscreen is not available here."; });
};
renderPlaylist();

/* ---- Google-like homepage: apps, account, autocomplete, shortcuts, discover, lens, voice search ---- */
let nexusFeatures = {};
fetch("/api/me").then((r) => r.json()).then((d) => {
  nexusFeatures = d.features || {};
  const name = d.name || "Nexus user";
  const initial = name.trim().charAt(0).toUpperCase() || "N";
  $("#accountBtn").textContent = initial;
  $("#accountAvatar").textContent = initial;
  $("#accountName").textContent = name;
}).catch(() => {});

function togglePanel(btn, panel) {
  const open = panel.hidden;
  ["#appsPanel", "#accountPanel"].forEach((s) => { $(s).hidden = true; });
  ["#appsBtn", "#accountBtn"].forEach((s) => $(s).setAttribute("aria-expanded", "false"));
  panel.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
}
$("#appsBtn").onclick = (e) => { e.stopPropagation(); togglePanel($("#appsBtn"), $("#appsPanel")); };
$("#accountBtn").onclick = (e) => { e.stopPropagation(); togglePanel($("#accountBtn"), $("#accountPanel")); };
document.addEventListener("click", (e) => {
  if (!e.target.closest(".g-menu-wrap")) {
    $("#appsPanel").hidden = true; $("#accountPanel").hidden = true;
    $("#appsBtn").setAttribute("aria-expanded", "false");
    $("#accountBtn").setAttribute("aria-expanded", "false");
  }
  if (!e.target.closest("#searchForm")) hideAutocomplete();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { $("#appsPanel").hidden = true; $("#accountPanel").hidden = true; hideAutocomplete(); }
});
document.querySelectorAll("#appsPanel a").forEach((a) => a.addEventListener("click", () => { $("#appsPanel").hidden = true; }));

/* search history + autocomplete */
function searchHistory() { try { return JSON.parse(localStorage.getItem("nexus2-search-history") || "[]"); } catch { return []; } }
function saveSearchHistory(q) {
  try {
    const h = [q, ...searchHistory().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 12);
    localStorage.setItem("nexus2-search-history", JSON.stringify(h));
  } catch {}
}
const STATIC_SUGGESTIONS = ["latest technology news", "NVDA stock today", "KLAC stock today", "weather tomorrow", "best movies to watch", "popular science discoveries", "nexus ai", "stock market today", "sports news today"];
let acItems = [], acIndex = -1, acTimer = null, acSeq = 0;
function hideAutocomplete() { $("#autocomplete").hidden = true; $("#q").setAttribute("aria-expanded", "false"); acIndex = -1; }
function renderAutocomplete(items) {
  acItems = items; acIndex = -1;
  const box = $("#autocomplete");
  if (!items.length) { hideAutocomplete(); return; }
  box.innerHTML = items.map((it, i) =>
    `<button type="button" role="option" class="g-ac-item" data-ac="${i}"><span class="g-ac-icon">${it.history ? "↺" : "🔍"}</span><span>${esc(it.text)}</span></button>`).join("");
  box.hidden = false;
  $("#q").setAttribute("aria-expanded", "true");
}
function localSuggestions(q) {
  const needle = q.toLowerCase();
  const fromHistory = searchHistory().filter((x) => x.toLowerCase().includes(needle)).map((text) => ({ text, history: true }));
  const fromStatic = STATIC_SUGGESTIONS.filter((x) => x.includes(needle)).map((text) => ({ text }));
  const seen = new Set(); const out = [];
  [...fromHistory, ...fromStatic].forEach((it) => { const k = it.text.toLowerCase(); if (!seen.has(k) && k !== needle) { seen.add(k); out.push(it); } });
  return out.slice(0, 8);
}
$("#q").addEventListener("input", () => {
  const q = $("#q").value.trim();
  clearTimeout(acTimer);
  if (!q) { renderAutocomplete(searchHistory().slice(0, 6).map((text) => ({ text, history: true }))); return; }
  renderAutocomplete(localSuggestions(q));
  if (q.length >= 2 && !/^[!/]/.test(q)) {
    const seq = ++acSeq;
    acTimer = setTimeout(async () => {
      try {
        const r = await fetch("/api/suggest?q=" + encodeURIComponent(q));
        const d = await r.json().catch(() => ({}));
        if (seq !== acSeq || $("#q").value.trim() !== q) return;
        const merged = [...localSuggestions(q)];
        (d.suggestions || []).forEach((text) => {
          if (text && !merged.some((m) => m.text.toLowerCase() === text.toLowerCase())) merged.push({ text });
        });
        renderAutocomplete(merged.slice(0, 8));
      } catch {}
    }, 250);
  }
});
$("#q").addEventListener("focus", () => {
  const q = $("#q").value.trim();
  if (!q && searchHistory().length) renderAutocomplete(searchHistory().slice(0, 6).map((text) => ({ text, history: true })));
});
$("#q").addEventListener("keydown", (e) => {
  if ($("#autocomplete").hidden || !acItems.length) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    acIndex = e.key === "ArrowDown" ? Math.min(acIndex + 1, acItems.length - 1) : Math.max(acIndex - 1, -1);
    document.querySelectorAll(".g-ac-item").forEach((el, i) => el.classList.toggle("active", i === acIndex));
    if (acIndex >= 0) $("#q").value = acItems[acIndex].text;
  }
});
$("#autocomplete").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ac]"); if (!b) return;
  $("#q").value = acItems[Number(b.dataset.ac)].text;
  hideAutocomplete();
  $("#searchForm").requestSubmit();
});
$("#searchForm").addEventListener("submit", () => {
  const q = $("#q").value.trim();
  if (q && !(typeof isBangCommand === "function" && isBangCommand(q))) saveSearchHistory(q);
  hideAutocomplete();
});
$("#nexusSearchBtn").onclick = () => { if ($("#q").value.trim()) $("#searchForm").requestSubmit(); else $("#q").focus(); };
$("#luckyBtn").onclick = async () => {
  const q = $("#q").value.trim() || "latest technology news";
  $("#searchMsg").textContent = "Feeling lucky…";
  try {
    const d = await api("/api/search", { q, type: "web" });
    const first = (d.results || [])[0];
    if (first && first.url) {
      saveSearchHistory(q);
      $("#searchMsg").textContent = "Opening: " + first.title;
      location.href = directUrl(first.url);
    } else {
      $("#searchMsg").textContent = "No lucky result found. Try Nexus Search.";
    }
  } catch (err) { $("#searchMsg").textContent = err.message; }
};

/* voice search */
$("#searchMicBtn").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $("#lensMsg").textContent = "Voice search is not supported in this browser (try Chrome/Edge)."; return; }
  const rec = new SR(); rec.lang = "en-US"; rec.interimResults = false;
  $("#lensMsg").textContent = "Listening… speak now.";
  rec.onresult = (e) => { $("#q").value = e.results[0][0].transcript; $("#lensMsg").textContent = ""; $("#searchForm").requestSubmit(); };
  rec.onerror = () => { $("#lensMsg").textContent = "Voice search failed. Check microphone permission."; };
  rec.start();
};

/* Lens: camera capture or image upload -> AI vision if configured, else image search */
async function lensAnalyze(dataUrl, name) {
    const reader = { result: dataUrl };
    const file = { name: name || "camera photo" };
    if (nexusFeatures.visionConfigured) {
      $("#lensMsg").textContent = "Lens: analyzing image with Nexus AI…";
      try {
        const d = await api("/api/vision", { image: reader.result, prompt: "Describe this image and say what someone might search for about it." });
        $("#lensMsg").textContent = "Lens: " + (d.result || "No description returned.");
        return;
      } catch (err) { $("#lensMsg").textContent = "Lens AI unavailable (" + err.message + "). Showing image search instead."; }
    }
    const guess = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "image search";
    $("#q").value = guess;
    $("#type").value = "images";
    $("#lensMsg").textContent = "Lens: AI vision is not configured, so here is an image search for “" + guess + "”.";
    $("#searchForm").requestSubmit();
}
$("#lensFile").addEventListener("change", () => {
  const file = $("#lensFile").files[0];
  $("#lensFile").value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => lensAnalyze(reader.result, file.name);
  reader.onerror = () => { $("#lensMsg").textContent = "Lens: could not read that image. Try another file."; };
  reader.readAsDataURL(file);
});
$("#lensBtn").onclick = async () => {
  /* Camera first (getUserMedia); upload fallback on denial/no camera. No console errors. */
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    $("#lensMsg").textContent = "Camera is not available in this browser — upload an image instead.";
    $("#lensFile").click(); return;
  }
  let stream = null;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }); }
  catch (err) {
    $("#lensMsg").textContent = err && err.name === "NotAllowedError"
      ? "Camera permission was denied. Allow camera in your browser settings, or upload an image instead."
      : "No camera found — upload an image instead.";
    $("#lensFile").click(); return;
  }
  const ov = document.createElement("div");
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Search by camera");
  ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px";
  ov.innerHTML = '<video autoplay playsinline muted style="max-width:min(92vw,560px);max-height:62vh;border-radius:16px;background:#000"></video>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">' +
    '<button type="button" class="btn" id="lensSnap">📸 Capture &amp; search</button>' +
    '<button type="button" class="btn ghost" id="lensUploadInstead">Upload image instead</button>' +
    '<button type="button" class="btn ghost" id="lensClose">Close</button></div>' +
    '<p class="muted small">Camera stays on your device until you capture.</p>';
  document.body.appendChild(ov);
  const video = ov.querySelector("video"); video.srcObject = stream;
  const close = () => { stream.getTracks().forEach((t) => t.stop()); ov.remove(); };
  ov.querySelector("#lensClose").onclick = close;
  ov.querySelector("#lensUploadInstead").onclick = () => { close(); $("#lensFile").click(); };
  ov.querySelector("#lensSnap").onclick = () => {
    try {
      const cv = document.createElement("canvas");
      cv.width = video.videoWidth || 640; cv.height = video.videoHeight || 480;
      cv.getContext("2d").drawImage(video, 0, 0, cv.width, cv.height);
      const dataUrl = cv.toDataURL("image/jpeg", 0.85);
      close(); lensAnalyze(dataUrl, "camera photo");
    } catch { close(); $("#lensMsg").textContent = "Lens: capture failed — upload an image instead."; $("#lensFile").click(); }
  };
};

/* shortcut tiles */
const DEFAULT_SHORTCUTS = [
  { name: "YouTube", url: "https://www.youtube.com" },
  { name: "GitHub", url: "https://github.com" },
  { name: "Wikipedia", url: "https://www.wikipedia.org" },
  { name: "Reddit", url: "https://www.reddit.com" },
  { name: "Render", url: "https://dashboard.render.com" },
];
function getShortcuts() {
  try {
    const s = JSON.parse(localStorage.getItem("nexus2-shortcuts") || "null");
    if (Array.isArray(s)) return s;
  } catch {}
  return DEFAULT_SHORTCUTS.slice();
}
function renderShortcuts() {
  const items = getShortcuts();
  $("#shortcuts").innerHTML = items.map((s, i) => {
    let host = ""; try { host = new URL(s.url).hostname; } catch {}
    return `<span class="g-shortcut">
      <a href="${esc(directUrl(s.url))}" title="${esc(s.url)}">
        <span class="g-shortcut-icon"><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy"></span>
        <span class="g-shortcut-name">${esc(s.name)}</span>
      </a>
      <button type="button" class="g-shortcut-remove" data-shortcut-remove="${i}" title="Remove shortcut" aria-label="Remove ${esc(s.name)}">×</button>
    </span>`;
  }).join("") + `<span class="g-shortcut"><button type="button" class="g-shortcut-add" id="shortcutAdd" title="Add shortcut">
      <span class="g-shortcut-icon">＋</span><span class="g-shortcut-name">Add shortcut</span></button></span>`;
  $("#shortcutAdd").onclick = () => {
    const url = prompt("Shortcut URL (https://…)");
    if (!url) return;
    let parsed; try { parsed = new URL(/^https?:\/\//i.test(url) ? url : "https://" + url); } catch { alert("That URL does not look valid."); return; }
    const name = prompt("Shortcut name", parsed.hostname.replace(/^www\./, "")) || parsed.hostname;
    const next = [...getShortcuts(), { name, url: parsed.href }].slice(0, 12);
    localStorage.setItem("nexus2-shortcuts", JSON.stringify(next));
    renderShortcuts();
  };
}
$("#shortcuts").addEventListener("click", (e) => {
  const b = e.target.closest("[data-shortcut-remove]"); if (!b) return;
  const next = getShortcuts(); next.splice(Number(b.dataset.shortcutRemove), 1);
  localStorage.setItem("nexus2-shortcuts", JSON.stringify(next));
  renderShortcuts();
});
renderShortcuts();

/* Discover feed */
async function loadDiscover(query) {
  $("#discoverMsg").textContent = "Loading Discover…";
  try {
    const d = await api("/api/search", { q: query, type: "web" });
    const results = (d.results || []).slice(0, 9);
    $("#discoverMsg").textContent = results.length ? "" : "No stories found right now.";
    $("#discoverFeed").innerHTML = results.map((r) =>
      `<a class="g-discover-card" href="${esc(directUrl(r.url))}" data-page-url="${esc(r.url)}">
        <span class="g-discover-source">${esc(r.domain || "Web")}</span>
        <strong>${esc(r.title)}</strong>
        <span class="g-discover-snippet">${esc(r.snippet || "")}</span>
      </a>`).join("");
  } catch (err) { $("#discoverMsg").textContent = err.message; }
}
$("#discoverChips").addEventListener("click", (e) => {
  const chip = e.target.closest("[data-discover]"); if (!chip) return;
  document.querySelectorAll("#discoverChips .g-chip").forEach((c) => c.classList.toggle("active", c === chip));
  loadDiscover(chip.dataset.discover);
});
loadDiscover("top news today");


/* ---- Nexus Doodles (built-in SVG artwork, no external images) ---- */
const DOODLES = [
  {
    name: "Monke",
    caption: "Today's doodle: Monke — click to search monkeys",
    action: { type: "search", q: "funny monkey facts" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Monke doodle">
      <circle cx="72" cy="58" r="26" fill="#8d5a2b"/><circle cx="248" cy="58" r="26" fill="#8d5a2b"/>
      <circle cx="72" cy="58" r="13" fill="#e8b98a"/><circle cx="248" cy="58" r="13" fill="#e8b98a"/>
      <ellipse cx="160" cy="60" rx="82" ry="52" fill="#a9713a"/>
      <ellipse cx="160" cy="72" rx="52" ry="34" fill="#f2cf9f"/>
      <circle cx="132" cy="50" r="8" fill="#26201a"/><circle cx="188" cy="50" r="8" fill="#26201a"/>
      <circle cx="135" cy="47" r="2.6" fill="#fff"/><circle cx="191" cy="47" r="2.6" fill="#fff"/>
      <ellipse cx="160" cy="70" rx="12" ry="8" fill="#d9a05f"/>
      <path d="M138 86q22 16 44 0" fill="none" stroke="#26201a" stroke-width="5" stroke-linecap="round"/>
      <path d="M96 22q10-16 30-14M224 22q-10-16-30-14" fill="none" stroke="#34a853" stroke-width="7" stroke-linecap="round"/>
      <text x="160" y="116" text-anchor="middle" font-size="13" font-weight="700" fill="#fbbc05" letter-spacing="4">MONKE</text>
    </svg>`
  },
  {
    name: "Nexus Racing",
    caption: "Today's doodle: Nexus Racing — click to play",
    action: { type: "link", url: "/game" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Racing car doodle">
      <path d="M10 96h300" stroke="#5f6368" stroke-width="6" stroke-linecap="round"/>
      <path d="M20 96h34M84 96h34M148 96h34M212 96h34M276 96h30" stroke="#fbbc05" stroke-width="4" stroke-linecap="round"/>
      <path d="M52 82l18-26q4-7 14-7h28l22-18q6-5 15-5h34q10 0 17 7l20 19h34q14 0 20 12l6 18z" fill="#ea4335"/>
      <path d="M126 49l18-15h36l16 15z" fill="#bfe3ff"/>
      <path d="M52 82h228" stroke="#b3261e" stroke-width="5"/>
      <circle cx="104" cy="88" r="17" fill="#202124"/><circle cx="104" cy="88" r="8" fill="#dadce0"/>
      <circle cx="228" cy="88" r="17" fill="#202124"/><circle cx="228" cy="88" r="8" fill="#dadce0"/>
      <path d="M18 52h34M8 66h40" stroke="#4285f4" stroke-width="6" stroke-linecap="round"/>
      <text x="262" y="34" font-size="15" font-weight="700" fill="#34a853">5K</text>
    </svg>`
  },
  {
    name: "Rocket to Space",
    caption: "Today's doodle: Rocket — click to search space news",
    action: { type: "search", q: "latest space rocket launch news" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Rocket doodle">
      <circle cx="42" cy="26" r="3" fill="#fbbc05"/><circle cx="92" cy="14" r="2.4" fill="#fff"/>
      <circle cx="252" cy="20" r="3" fill="#8fc2ff"/><circle cx="292" cy="48" r="2.4" fill="#fff"/>
      <circle cx="272" cy="88" r="20" fill="#4285f4"/><path d="M254 80q18-10 36 2M256 96q16 8 32-2" fill="none" stroke="#34a853" stroke-width="5"/>
      <g transform="rotate(38 150 58)">
        <path d="M150 6q26 30 24 68l-48 0q-2-38 24-68z" fill="#e8eaed"/>
        <path d="M150 6q14 16 20 34h-40q6-18 20-34z" fill="#ea4335"/>
        <circle cx="150" cy="52" r="11" fill="#4285f4"/><circle cx="150" cy="52" r="6" fill="#bfe3ff"/>
        <path d="M126 66l-20 26 22-4zM174 66l20 26-22-4z" fill="#fbbc05"/>
        <path d="M138 76q12 30 12 34q0-4 12-34z" fill="#fb8c00"/>
        <path d="M144 78q6 16 6 20q0-4 6-20z" fill="#fbbc05"/>
      </g>
    </svg>`
  },
  {
    name: "Stock Chart",
    caption: "Today's doodle: Markets — click to search NVDA and KLAC",
    action: { type: "search", q: "NVDA KLAC stock today" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Stock chart doodle">
      <path d="M36 12v88h252" fill="none" stroke="#5f6368" stroke-width="4" stroke-linecap="round"/>
      <path d="M36 76h252M36 52h252M36 28h252" stroke="rgba(255,255,255,.14)" stroke-width="2"/>
      <path d="M44 86l36-18 30 12 38-34 34 10 42-38 34 8" fill="none" stroke="#34a853" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M238 16l24 4-10 22z" fill="#34a853"/>
      <circle cx="80" cy="68" r="6" fill="#fbbc05"/><circle cx="148" cy="46" r="6" fill="#4285f4"/><circle cx="224" cy="18" r="6" fill="#ea4335"/>
      <rect x="56" y="88" width="12" height="12" fill="#4285f4"/><rect x="112" y="80" width="12" height="20" fill="#ea4335"/>
      <rect x="168" y="84" width="12" height="16" fill="#fbbc05"/><rect x="224" y="76" width="12" height="24" fill="#34a853"/>
      <text x="292" y="112" font-size="13" font-weight="700" fill="#34a853">▲</text>
    </svg>`
  },
  {
    name: "Ocean Waves",
    caption: "Today's doodle: Ocean — click to search the ocean",
    action: { type: "search", q: "ocean waves sea life" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Ocean waves doodle">
      <circle cx="268" cy="28" r="17" fill="#fbbc05"/>
      <path d="M0 62q26-22 53 0t53 0 53 0 53 0 53 0 55 0v58H0z" fill="#4285f4" opacity=".85"/>
      <path d="M0 82q26-20 53 0t53 0 53 0 53 0 53 0 55 0v38H0z" fill="#1e88e5"/>
      <path d="M0 62q26-22 53 0t53 0 53 0 53 0 53 0 55 0" fill="none" stroke="#bfe3ff" stroke-width="5" stroke-linecap="round"/>
      <path d="M86 44q14-18 34-14l-6 12 14 2q-16 12-42 0z" fill="#ea4335"/>
      <circle cx="96" cy="38" r="3" fill="#202124"/>
      <path d="M196 34q8-8 16 0M222 26q8-8 16 0" fill="none" stroke="#e8eaed" stroke-width="4" stroke-linecap="round"/>
    </svg>`
  },
  {
    name: "Nexus AI Robot",
    caption: "Today's doodle: Nexus AI — click to chat",
    action: { type: "link", url: "#ai" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Robot doodle">
      <path d="M160 26V10" stroke="#9aa0a6" stroke-width="6" stroke-linecap="round"/>
      <circle cx="160" cy="9" r="7" fill="#ea4335"/>
      <rect x="104" y="26" width="112" height="72" rx="20" fill="#4285f4"/>
      <rect x="118" y="40" width="84" height="44" rx="14" fill="#0b1524"/>
      <circle cx="142" cy="58" r="8" fill="#34a853"/><circle cx="178" cy="58" r="8" fill="#34a853"/>
      <path d="M146 74q14 9 28 0" fill="none" stroke="#fbbc05" stroke-width="5" stroke-linecap="round"/>
      <rect x="90" y="50" width="14" height="28" rx="7" fill="#fbbc05"/>
      <rect x="216" y="50" width="14" height="28" rx="7" fill="#fbbc05"/>
      <path d="M104 104q-26 4-34-16M216 104q26 4 34-16" fill="none" stroke="#4285f4" stroke-width="10" stroke-linecap="round"/>
      <circle cx="68" cy="84" r="9" fill="#e8eaed"/><circle cx="252" cy="84" r="9" fill="#e8eaed"/>
      <text x="160" y="116" text-anchor="middle" font-size="12" font-weight="700" fill="#8fc2ff" letter-spacing="3">NEXUS AI</text>
    </svg>`
  },
  {
    name: "Music",
    caption: "Today's doodle: Music — click to open the media player",
    action: { type: "link", url: "#media" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Music doodle">
      <circle cx="160" cy="60" r="46" fill="#202124"/>
      <circle cx="160" cy="60" r="36" fill="none" stroke="#3c4043" stroke-width="3"/>
      <circle cx="160" cy="60" r="26" fill="none" stroke="#3c4043" stroke-width="3"/>
      <circle cx="160" cy="60" r="15" fill="#ea4335"/><circle cx="160" cy="60" r="4" fill="#e8eaed"/>
      <path d="M84 88V34l34-8v50" fill="none" stroke="#4285f4" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="74" cy="90" rx="13" ry="9" fill="#4285f4"/><ellipse cx="108" cy="78" rx="13" ry="9" fill="#4285f4"/>
      <path d="M238 92V46l28-6v46" fill="none" stroke="#34a853" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="229" cy="94" rx="12" ry="8" fill="#34a853"/><ellipse cx="257" cy="88" rx="12" ry="8" fill="#34a853"/>
      <path d="M44 30q6-10 14-4M262 24q8-8 16 0" fill="none" stroke="#fbbc05" stroke-width="5" stroke-linecap="round"/>
    </svg>`
  }
];
let doodleMode = "auto";
let doodleIndex = (() => {
  const now = new Date();
  const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  return dayOfYear % DOODLES.length;
})();
function renderDoodle() {
  const d = DOODLES[doodleIndex];
  $("#doodleBtn").innerHTML = d.svg;
  $("#doodleBtn").title = d.caption;
  $("#doodleBtn").setAttribute("aria-label", d.caption);
  $("#doodleCaption").textContent = d.caption + " · " + (doodleMode === "manual" ? "Manual" : "Auto");
}
$("#doodleBtn").onclick = () => {
  const d = DOODLES[doodleIndex];
  if (d.action.type === "link") {
    if (d.action.url.startsWith("#")) document.querySelector(d.action.url)?.scrollIntoView({ behavior: "smooth" });
    else location.href = d.action.url;
  } else {
    $("#q").value = d.action.q;
    $("#type").value = "web";
    $("#searchForm").requestSubmit();
    $("#search").scrollIntoView({ behavior: "smooth" });
  }
};
$("#doodleNext").onclick = () => nextDoodle();
renderDoodle();

/* ---- Bangs, slash commands, vault, help, keyboard shortcuts ---- */
function openModal(id) { $(id).hidden = false; }
function closeModals() { $("#helpModal").hidden = true; $("#vaultModal").hidden = true; }
document.querySelectorAll("[data-close-modal]").forEach((b) => b.onclick = closeModals);
document.querySelectorAll(".nx-modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) closeModals(); }));
document.querySelectorAll(".bang-chip").forEach((b) => b.onclick = () => {
  $("#q").value = b.dataset.bang;
  if (b.dataset.bang.endsWith(" ")) $("#q").focus(); else $("#searchForm").requestSubmit();
});
function scrollToId(id) { document.querySelector(id)?.scrollIntoView({ behavior: "smooth" }); }
/* bangs navigate same-tab directly, like Google/Bing result clicks */
const BANGS = ["yt","youtube","g","w","wiki","gh","r","maps","news","img","ai","stock","weather","play","tools","game","racing","media"];
function customBangs() { try { return JSON.parse(localStorage.getItem("nexus2-custom-bangs") || "{}"); } catch { return {}; } }
function customEngines() { try { return JSON.parse(localStorage.getItem("nexus2-engines") || "[]"); } catch { return []; } }
function isBangCommand(raw) {
  const q = String(raw || "").trim();
  if (/^\/(vault|help|dark|light|doodle|clear)\b/i.test(q)) return true;
  const m = q.match(/^!(\w+)/);
  return !!(m && (BANGS.includes(m[1].toLowerCase()) || customBangs()[m[1].toLowerCase()] ||
    customEngines().some((e) => e.bang === m[1].toLowerCase())));
}
function handleBang(raw) {
  const q = String(raw || "").trim();
  const slash = q.match(/^\/(vault|help|dark|light|doodle|clear)\b/i);
  if (slash) {
    const cmd = slash[1].toLowerCase();
    hideAutocomplete();
    if (cmd === "vault") openVault();
    else if (cmd === "help") openModal("#helpModal");
    else if (cmd === "dark" || cmd === "light") { setNxSetting("autoTheme", false); document.body.classList.remove("ambient-morning","ambient-midday","ambient-dusk","ambient-night"); localStorage.setItem("nexus2-theme", cmd); applyLook(); $("#searchMsg").textContent = cmd === "dark" ? "Dark mode on." : "Light mode on."; }
    else if (cmd === "doodle") nextDoodle();
    else if (cmd === "clear") { localStorage.removeItem("nexus2-search-history"); $("#searchMsg").textContent = "Search history cleared."; }
    return true;
  }
  const egg = q.toLowerCase();
  if (["spooky","confetti","snow","fireworks","hearts","leaves","blossoms","rain"].includes(egg)) {
    hideAutocomplete();
    if (typeof runHolidayEgg === "function") runHolidayEgg(egg);
    return true;
  }
  const m = q.match(/^!(\w+)\s*([\s\S]*)$/);
  if (!m) return false;
  const bang = m[1].toLowerCase(), rest = m[2].trim(), enc = encodeURIComponent(rest);
  const custom = customBangs()[bang];
  const engine = customEngines().find((e) => e.bang === bang);
  if (custom || engine) {
    hideAutocomplete();
    const template = custom || engine.url;
    openExternal(template.includes("%s") ? template.replace("%s", enc) : template + enc);
    return true;
  }
  if (!BANGS.includes(bang)) return false;
  hideAutocomplete();
  if (rest) saveSearchHistory(q);
  switch (bang) {
    case "yt": case "youtube": openExternal("https://www.youtube.com/results?search_query=" + enc); break;
    case "g": openExternal("https://www.google.com/search?q=" + enc); break;
    case "w": case "wiki": openExternal("https://en.wikipedia.org/w/index.php?search=" + enc); break;
    case "gh": openExternal("https://github.com/search?q=" + enc); break;
    case "r": openExternal("https://www.reddit.com/search/?q=" + enc); break;
    case "maps": openExternal("https://www.google.com/maps/search/" + enc); break;
    case "news": openExternal("https://news.google.com/search?q=" + enc); break;
    case "img":
      $("#q").value = rest; $("#type").value = "images";
      setTimeout(() => $("#searchForm").requestSubmit(), 0);
      break;
    case "ai":
      scrollToId("#ai"); $("#aiInput").value = rest;
      if (rest) setTimeout(() => $("#aiForm").requestSubmit(), 350);
      break;
    case "stock": {
      scrollToId("#dashboard");
      const sym = (rest || "NVDA").toUpperCase().split(/\s+/)[0];
      $("#stockSym").value = sym;
      loadStocks(sym.includes(".") ? sym : sym + ".US");
      break;
    }
    case "weather":
      scrollToId("#dashboard");
      if (rest) { $("#weatherCity").value = rest; loadWeather(rest); }
      break;
    case "play":
      scrollToId("#media");
      if (/^https?:\/\//i.test(rest)) addMedia({ url: rest, title: mediaTitle(rest), kind: mediaKind(rest), saved: true }, true);
      else if (rest) openExternal("https://www.youtube.com/results?search_query=" + enc);
      break;
    case "tools": location.href = "/tools"; break;
    case "game": case "racing": location.href = "/game"; break;
    case "media": scrollToId("#media"); break;
  }
  return true;
}
/* bang autocomplete */
$("#q").addEventListener("input", () => {
  const q = $("#q").value.trim();
  if (/^![a-z]*$/i.test(q)) {
    const prefix = q.slice(1).toLowerCase();
    renderAutocomplete(BANGS.filter((b) => b.startsWith(prefix)).slice(0, 8).map((b) => ({ text: "!" + b + " " })));
  } else if (/^\/[a-z]*$/i.test(q)) {
    const prefix = q.slice(1).toLowerCase();
    renderAutocomplete(["vault","help","dark","light","doodle","clear"].filter((c) => c.startsWith(prefix)).map((c) => ({ text: "/" + c })));
  }
});
/* focus: recent searches + favorite shortcuts immediately */
$("#q").addEventListener("focus", () => {
  if ($("#q").value.trim()) return;
  const items = searchHistory().slice(0, 5).map((text) => ({ text, history: true }));
  getShortcuts().slice(0, 3).forEach((s) => { if (!items.some((i) => i.text === s.name)) items.push({ text: s.name }); });
  if (items.length) renderAutocomplete(items.slice(0, 8));
});

/* ---- Vault (local PIN, localStorage only) ---- */
let vaultUnlocked = false;
async function pinHash(pin) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nexus2-vault:" + pin));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    let h = 0; const s = "nexus2-vault:" + pin;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return "fallback-" + h;
  }
}
function vaultData() { try { return JSON.parse(localStorage.getItem("nexus2-vault-data") || '{"notes":"","links":[]}'); } catch { return { notes: "", links: [] }; } }
function saveVaultData(d) { localStorage.setItem("nexus2-vault-data", JSON.stringify(d)); }
function renderVault() {
  const d = vaultData();
  $("#vaultNotes").value = d.notes || "";
  $("#vaultLinks").innerHTML = (d.links || []).map((l, i) =>
    `<li><a href="${esc(directUrl(l.url))}">${esc(l.name || l.url)}</a>
     <button type="button" class="media-remove" data-vault-remove="${i}" aria-label="Remove link">×</button></li>`).join("")
    || '<li class="muted small">No saved links yet.</li>';
}
function openVault() {
  openModal("#vaultModal");
  const hasPin = !!localStorage.getItem("nexus2-vault-pin");
  $("#vaultPinBtn").textContent = hasPin ? "Unlock" : "Set PIN & open";
  $("#vaultMsg").textContent = vaultUnlocked ? "Vault is unlocked." : hasPin ? "Enter your vault PIN." : "First time: choose a PIN (4+ characters). It stays in this browser.";
  $("#vaultBody").hidden = !vaultUnlocked;
  $("#vaultPinForm").hidden = vaultUnlocked;
  if (vaultUnlocked) renderVault(); else setTimeout(() => $("#vaultPin").focus(), 50);
}
$("#vaultBtn").onclick = openVault;
$("#vaultPinForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pin = $("#vaultPin").value;
  if (pin.length < 4) { $("#vaultMsg").textContent = "PIN must be at least 4 characters."; return; }
  const hash = await pinHash(pin);
  const stored = localStorage.getItem("nexus2-vault-pin");
  if (!stored) localStorage.setItem("nexus2-vault-pin", hash);
  else if (stored !== hash) { $("#vaultMsg").textContent = "Wrong PIN."; return; }
  $("#vaultPin").value = "";
  vaultUnlocked = true;
  openVault();
});
$("#vaultSave").onclick = () => { const d = vaultData(); d.notes = $("#vaultNotes").value; saveVaultData(d); $("#vaultMsg").textContent = "Notes saved in this browser."; };
$("#vaultLinkForm").addEventListener("submit", (e) => {
  e.preventDefault();
  let url = $("#vaultLinkUrl").value.trim(); if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try { new URL(url); } catch { $("#vaultMsg").textContent = "That link does not look valid."; return; }
  const d = vaultData();
  d.links = [...(d.links || []), { name: $("#vaultLinkName").value.trim() || url, url }];
  saveVaultData(d);
  $("#vaultLinkName").value = ""; $("#vaultLinkUrl").value = "";
  renderVault();
});
$("#vaultLinks").addEventListener("click", (e) => {
  const b = e.target.closest("[data-vault-remove]"); if (!b) return;
  const d = vaultData(); d.links.splice(Number(b.dataset.vaultRemove), 1); saveVaultData(d); renderVault();
});
$("#vaultLock").onclick = () => { vaultUnlocked = false; $("#vaultBody").hidden = true; closeModals(); };

/* ---- keyboard shortcuts ---- */
let gPendingUntil = 0;
document.addEventListener("keydown", (e) => {
  const t = e.target;
  const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (typeof openPalette === "function") openPalette(); else { scrollToId("#search"); $("#q").focus(); } return; }
  if (e.key === "Escape") { closeModals(); hideAutocomplete(); if (typing) t.blur(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "/") { e.preventDefault(); scrollToId("#search"); $("#q").focus(); return; }
  if (e.key === "?") { e.preventDefault(); openModal("#helpModal"); return; }
  const now = Date.now();
  if (e.key.toLowerCase() === "g") { gPendingUntil = now + 900; return; }
  if (now < gPendingUntil) {
    gPendingUntil = 0;
    const k = e.key.toLowerCase();
    if (k === "m") scrollToId("#media");
    else if (k === "a") scrollToId("#ai");
    else if (k === "t") location.href = "/tools";
    else if (k === "r") location.href = "/game";
    else if (k === "s") { scrollToId("#search"); $("#q").focus(); }
  }
});

/* ---- animated logo + holiday doodles + doodle/background pickers + pixel mode ---- */
/* Regular doodles get stable ids (for the picker + persisted manual choice). */
const REGULAR_DOODLE_COUNT = DOODLES.length;
DOODLES.forEach((d) => { if (!d.id) d.id = d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); d.kind = "regular"; });

/* Fixed-date holiday doodles (MM-DD). Windows/movable feasts are resolved in
   holidayDoodleFor() below: Christmas Dec 1-26, Halloween Oct 25-31,
   Easter (computus), Thanksgiving (4th Thursday of November). */
const SPECIAL_DOODLES = {
  "01-01": { id: "new-year-party", name: "New Year Party", caption: "Special doodle: Happy New Year! 🎉 Click to search New Year celebrations", action: { type: "search", q: "new year celebrations fireworks" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="New Year party doodle"><circle cx="70" cy="40" r="26" fill="none" stroke="#fbbc05" stroke-width="5" stroke-dasharray="4 8"/><circle cx="250" cy="36" r="20" fill="none" stroke="#ea4335" stroke-width="5" stroke-dasharray="4 7"/><circle cx="160" cy="52" r="30" fill="none" stroke="#4285f4" stroke-width="5" stroke-dasharray="4 8"/><circle cx="70" cy="40" r="5" fill="#fbbc05"/><circle cx="250" cy="36" r="5" fill="#ea4335"/><circle cx="160" cy="52" r="5" fill="#34a853"/><rect x="104" y="16" width="9" height="9" fill="#ea4335" transform="rotate(24 108 20)"/><rect x="208" y="78" width="9" height="9" fill="#fbbc05" transform="rotate(-18 212 82)"/><path d="M36 84q8-8 16 0M268 84q8-8 16 0" fill="none" stroke="#34a853" stroke-width="5" stroke-linecap="round"/><text x="160" y="110" text-anchor="middle" font-size="21" font-weight="800" fill="#34a853">HAPPY NEW YEAR!</text></svg>` },
  "02-14": { id: "valentine-heart", name: "Valentine Heart", caption: "Special doodle: Valentine's Day 💘 Click to search Valentine ideas", action: { type: "search", q: "valentine day ideas" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Valentine heart doodle"><path d="M160 102C90 62 70 38 92 20c16-13 42-6 68 22 26-28 52-35 68-22 22 18 2 42-68 82z" fill="#ea4335"/><path d="M118 34q-14 4-16 20" fill="none" stroke="#ffb3ab" stroke-width="7" stroke-linecap="round"/><path d="M70 96l180-72" stroke="#fbbc05" stroke-width="6" stroke-linecap="round"/><path d="M250 24l-24 2 12 20z" fill="#fbbc05"/><path d="M52 44c-10-14-30-6-26 8 3 11 16 16 26 24 10-8 23-13 26-24 4-14-16-22-26-8z" fill="#ff4d8d"/><path d="M272 78c-8-11-24-5-21 7 2 9 13 13 21 19 8-6 19-10 21-19 3-12-13-18-21-7z" fill="#ff8fab"/></svg>` },
  "03-14": { id: "pi-day", name: "Pi Day π", caption: "Special doodle: Pi Day π (3.14) — click to search pi facts", action: { type: "search", q: "pi day 3.14159 facts" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Pi Day doodle"><circle cx="160" cy="58" r="46" fill="none" stroke="#4285f4" stroke-width="6"/><circle cx="160" cy="58" r="46" fill="rgba(66,133,244,.12)"/><path d="M160 58L196 30" stroke="#fbbc05" stroke-width="5" stroke-linecap="round"/><text x="160" y="82" text-anchor="middle" font-size="58" font-weight="800" fill="#ea4335">π</text><text x="58" y="46" font-size="17" font-weight="700" fill="#34a853">3.14</text><text x="232" y="92" font-size="15" font-weight="700" fill="#fbbc05">15926…</text><path d="M40 96l30-16 8 20z" fill="#fb8c00"/><path d="M40 96l38 4" stroke="#8d5a2b" stroke-width="5" stroke-linecap="round"/><circle cx="262" cy="34" r="5" fill="#34a853"/><circle cx="46" cy="66" r="4" fill="#4285f4"/></svg>` },
  "03-17": { id: "st-patrick-clover", name: "St. Patrick's Clover", caption: "Special doodle: St. Patrick's Day ☘️ Click to search St. Patrick's Day", action: { type: "search", q: "st patricks day parade" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="St Patrick clover doodle"><path d="M36 104a70 70 0 0 1 140 0" fill="none" stroke="#ea4335" stroke-width="7"/><path d="M48 104a58 58 0 0 1 116 0" fill="none" stroke="#fbbc05" stroke-width="7"/><path d="M60 104a46 46 0 0 1 92 0" fill="none" stroke="#34a853" stroke-width="7"/><g fill="#2e9e4f"><circle cx="196" cy="34" r="20"/><circle cx="228" cy="52" r="20"/><circle cx="196" cy="70" r="20"/><circle cx="164" cy="52" r="20"/></g><circle cx="196" cy="52" r="9" fill="#34a853"/><path d="M196 66q4 26-14 38" fill="none" stroke="#2e7d32" stroke-width="7" stroke-linecap="round"/><path d="M252 92h44l-6 20h-32z" fill="#3c4043"/><circle cx="262" cy="90" r="8" fill="#fbbc05"/><circle cx="278" cy="86" r="9" fill="#f9ab00"/><circle cx="292" cy="90" r="8" fill="#fbbc05"/><path d="M20 110h280" stroke="#34a853" stroke-width="5" stroke-linecap="round"/></svg>` },
  "05-04": { id: "may-the-4th-rocket", name: "May the 4th Rocket", caption: "Special doodle: May the 4th 🚀 Click to search May the 4th", action: { type: "search", q: "may the 4th star wars day" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="May the fourth rocket doodle"><circle cx="40" cy="24" r="3" fill="#fbbc05"/><circle cx="92" cy="14" r="2.4" fill="#fff"/><circle cx="282" cy="20" r="3" fill="#8fc2ff"/><circle cx="300" cy="58" r="2.4" fill="#fff"/><circle cx="30" cy="72" r="2.4" fill="#fff"/><circle cx="272" cy="92" r="17" fill="#7c5cff"/><path d="M248 86q24-8 48 4" fill="none" stroke="#fbbc05" stroke-width="5" stroke-linecap="round"/><g transform="rotate(34 140 56)"><path d="M140 4q24 28 22 64l-44 0q-2-36 22-64z" fill="#e8eaed"/><path d="M140 4q13 15 18 32h-36q5-17 18-32z" fill="#4285f4"/><circle cx="140" cy="50" r="10" fill="#0b1524"/><circle cx="140" cy="50" r="5.5" fill="#8fc2ff"/><path d="M118 62l-18 24 20-4zM162 62l18 24-20-4z" fill="#ea4335"/><path d="M129 70q11 28 11 32q0-4 11-32z" fill="#fb8c00"/></g><path d="M196 92l62-40" stroke="#34e0a1" stroke-width="7" stroke-linecap="round"/><path d="M196 92l62-40" stroke="#e6fff5" stroke-width="2.6" stroke-linecap="round"/><rect x="182" y="90" width="18" height="8" rx="3" fill="#9aa0a6" transform="rotate(-33 191 94)"/><text x="86" y="112" text-anchor="middle" font-size="14" font-weight="800" fill="#fbbc05" letter-spacing="2">MAY THE 4TH</text></svg>` },
  "07-04": { id: "july-4-fireworks", name: "July 4th Fireworks", caption: "Special doodle: July 4th 🎆 Click to search fireworks shows", action: { type: "search", q: "july 4 fireworks shows near me" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="July fourth fireworks doodle"><g stroke-width="5" stroke-linecap="round"><path d="M80 16v30M50 30l22 18M110 30L88 48M42 62h30M118 62H88M58 86l14-16M102 86L88 70" stroke="#4285f4"/><path d="M240 10v32M208 26l24 18M272 26l-24 18M200 62h32M280 62h-32M218 88l14-18M262 88l-14-18" stroke="#ea4335"/><path d="M160 30v22M138 40l16 12M182 40l-16 12" stroke="#fbbc05"/></g><circle cx="80" cy="62" r="7" fill="#fbbc05"/><circle cx="240" cy="62" r="7" fill="#fbbc05"/><circle cx="160" cy="58" r="6" fill="#fff"/><path d="M118 104h84" stroke="#ea4335" stroke-width="6" stroke-linecap="round"/><path d="M128 112h64" stroke="#e8eaed" stroke-width="6" stroke-linecap="round"/><rect x="146" y="86" width="28" height="14" fill="#4285f4"/><circle cx="153" cy="93" r="2.4" fill="#fff"/><circle cx="160" cy="93" r="2.4" fill="#fff"/><circle cx="167" cy="93" r="2.4" fill="#fff"/><path d="M20 112h70M230 112h70" stroke="#34a853" stroke-width="6" stroke-linecap="round"/></svg>` },
  "10-31": { id: "halloween-pumpkin", name: "Halloween Pumpkin", caption: "Special doodle: Halloween 🎃 Click to search Halloween costumes", action: { type: "search", q: "halloween costume ideas" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Halloween pumpkin doodle"><circle cx="272" cy="30" r="18" fill="#fbbc05"/><circle cx="264" cy="25" r="15" fill="#0b1524" opacity=".28"/><path d="M44 30q8-10 16 0 8-10 16 0M212 18q7-9 14 0 7-9 14 0" fill="none" stroke="#9aa0a6" stroke-width="4" stroke-linecap="round"/><ellipse cx="160" cy="72" rx="64" ry="44" fill="#fb8c00"/><path d="M128 34q-14 38 0 76M192 34q14 38 0 76" fill="none" stroke="#e65100" stroke-width="4" opacity=".55"/><path d="M160 30q4-16 20-18" fill="none" stroke="#34a853" stroke-width="8" stroke-linecap="round"/><path d="M124 60l17-13 5 21zM196 60l-17-13-5 21z" fill="#202124"/><path d="M160 72l9 12h-18z" fill="#202124"/><path d="M118 92q42 24 84 0l-13 15-15-11-14 13-14-13-15 11z" fill="#202124"/><ellipse cx="72" cy="96" rx="26" ry="19" fill="#f9ab00"/><path d="M60 92l8-6 3 10zM84 92l-8-6-3 10z" fill="#202124"/><path d="M58 104q14 8 28 0" fill="none" stroke="#202124" stroke-width="4" stroke-linecap="round"/><path d="M16 114h288" stroke="#5f6368" stroke-width="5" stroke-linecap="round"/></svg>` },
  "12-25": { id: "christmas-tree-snowman", name: "Christmas Tree & Snowman", caption: "Special doodle: Christmas 🎄 Click to search Christmas music", action: { type: "search", q: "christmas music" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Christmas tree and snowman doodle"><circle cx="36" cy="20" r="3" fill="#fff"/><circle cx="92" cy="12" r="2.4" fill="#fff"/><circle cx="238" cy="16" r="3" fill="#fff"/><circle cx="296" cy="36" r="2.4" fill="#fff"/><path d="M118 6l32 40H86z" fill="#34a853"/><path d="M118 30l42 48H76z" fill="#2e7d32"/><path d="M118 52l50 52H68z" fill="#1b5e20"/><rect x="108" y="102" width="20" height="12" fill="#8d5a2b"/><text x="118" y="18" text-anchor="middle" font-size="20" fill="#fbbc05">★</text><circle cx="104" cy="48" r="6" fill="#ea4335"/><circle cx="134" cy="62" r="6" fill="#fbbc05"/><circle cx="112" cy="80" r="6" fill="#4285f4"/><circle cx="140" cy="92" r="6" fill="#ff4d8d"/><circle cx="92" cy="94" r="5" fill="#fbbc05"/><path d="M84 66q34 16 68 0" fill="none" stroke="#fbbc05" stroke-width="3.4" stroke-dasharray="1 7" stroke-linecap="round"/><circle cx="228" cy="88" r="26" fill="#f4f9ff"/><circle cx="228" cy="52" r="18" fill="#f4f9ff"/><circle cx="221" cy="48" r="2.8" fill="#202124"/><circle cx="235" cy="48" r="2.8" fill="#202124"/><path d="M228 54l18 4-18 5z" fill="#fb8c00"/><path d="M218 64q10 7 20 0" fill="none" stroke="#202124" stroke-width="3.4" stroke-linecap="round"/><rect x="210" y="30" width="36" height="7" rx="3" fill="#202124"/><rect x="217" y="12" width="22" height="20" rx="3" fill="#202124"/><rect x="217" y="26" width="22" height="6" fill="#ea4335"/><path d="M206 82l-30-16M250 82l28-20" stroke="#8d5a2b" stroke-width="6" stroke-linecap="round"/><circle cx="228" cy="80" r="3.4" fill="#202124"/><circle cx="228" cy="94" r="3.4" fill="#202124"/><rect x="42" y="96" width="26" height="18" fill="#ea4335"/><path d="M55 96v18M42 105h26" stroke="#fbbc05" stroke-width="4"/><path d="M14 114h292" stroke="#e8f2fa" stroke-width="6" stroke-linecap="round"/></svg>` },
  "12-31": { id: "new-years-eve-party", name: "New Year's Eve Party", caption: "Special doodle: New Year's Eve 🥳 Click for the countdown", action: { type: "search", q: "new year countdown" },
    svg: `<svg viewBox="0 0 320 120" role="img" aria-label="New Years Eve party doodle"><circle cx="160" cy="56" r="42" fill="#0b1524"/><circle cx="160" cy="56" r="42" fill="none" stroke="#fbbc05" stroke-width="7"/><path d="M160 56V30M160 56l20 12" stroke="#4285f4" stroke-width="7" stroke-linecap="round"/><circle cx="160" cy="56" r="5" fill="#ea4335"/><path d="M160 20v8M196 56h-8M160 92v-8M124 56h8" stroke="#e8eaed" stroke-width="5" stroke-linecap="round"/><circle cx="58" cy="28" r="5" fill="#ea4335"/><circle cx="264" cy="24" r="5" fill="#34a853"/><rect x="48" y="76" width="10" height="10" fill="#4285f4" transform="rotate(24 53 81)"/><rect x="260" y="78" width="10" height="10" fill="#ea4335" transform="rotate(-18 265 83)"/><path d="M84 96q10-16 24-18M236 96q-10-16-24-18" fill="none" stroke="#ff4d8d" stroke-width="5" stroke-linecap="round"/><text x="160" y="114" text-anchor="middle" font-size="15" font-weight="800" fill="#fbbc05" letter-spacing="2">COUNTDOWN!</text></svg>` }
};
const EASTER_DOODLE = { id: "easter-egg", name: "Easter Egg", caption: "Special doodle: Easter 🐣 Click to search Easter ideas", action: { type: "search", q: "easter egg hunt ideas" },
  svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Easter egg doodle"><ellipse cx="138" cy="26" rx="11" ry="24" fill="#f4f9ff" transform="rotate(-14 138 26)"/><ellipse cx="182" cy="26" rx="11" ry="24" fill="#f4f9ff" transform="rotate(14 182 26)"/><ellipse cx="138" cy="28" rx="5" ry="15" fill="#ff8fab" transform="rotate(-14 138 28)"/><ellipse cx="182" cy="28" rx="5" ry="15" fill="#ff8fab" transform="rotate(14 182 28)"/><path d="M160 34q38 34 38 58a38 24 0 1 1-76 0q0-24 38-58z" fill="#7c5cff"/><path d="M126 66q12-10 24 0t24 0 24 0" fill="none" stroke="#fbbc05" stroke-width="6"/><path d="M124 86q12-10 24 0t24 0 24 0" fill="none" stroke="#34e0a1" stroke-width="6"/><circle cx="146" cy="52" r="5" fill="#ff4d8d"/><circle cx="174" cy="52" r="5" fill="#fbbc05"/><path d="M66 62q20 18 20 32a20 14 0 1 1-40 0q0-14 20-32z" fill="#4285f4"/><path d="M48 84q9-8 18 0t18 0" fill="none" stroke="#fff" stroke-width="5"/><path d="M254 62q20 18 20 32a20 14 0 1 1-40 0q0-14 20-32z" fill="#ea4335"/><circle cx="246" cy="86" r="4" fill="#fbbc05"/><circle cx="262" cy="96" r="4" fill="#fff"/><path d="M14 112q14-14 26 0t26 0 26 0 26 0 26 0 26 0 26 0 26 0 26 0 26 0 26 0" fill="none" stroke="#34a853" stroke-width="6" stroke-linecap="round"/><circle cx="104" cy="102" r="5" fill="#ff4d8d"/><circle cx="216" cy="102" r="5" fill="#fbbc05"/></svg>` };
const THANKSGIVING_DOODLE = { id: "thanksgiving-turkey", name: "Thanksgiving Turkey", caption: "Special doodle: Thanksgiving 🦃 Click to search Thanksgiving recipes", action: { type: "search", q: "thanksgiving recipes" },
  svg: `<svg viewBox="0 0 320 120" role="img" aria-label="Thanksgiving turkey doodle"><g><ellipse cx="160" cy="30" rx="15" ry="28" fill="#ea4335"/><ellipse cx="112" cy="42" rx="15" ry="28" fill="#fb8c00" transform="rotate(-42 112 42)"/><ellipse cx="208" cy="42" rx="15" ry="28" fill="#fb8c00" transform="rotate(42 208 42)"/><ellipse cx="84" cy="70" rx="14" ry="26" fill="#fbbc05" transform="rotate(-72 84 70)"/><ellipse cx="236" cy="70" rx="14" ry="26" fill="#fbbc05" transform="rotate(72 236 70)"/><ellipse cx="134" cy="32" rx="13" ry="25" fill="#8d5a2b" transform="rotate(-20 134 32)"/><ellipse cx="186" cy="32" rx="13" ry="25" fill="#8d5a2b" transform="rotate(20 186 32)"/></g><ellipse cx="160" cy="84" rx="46" ry="30" fill="#a9713a"/><ellipse cx="160" cy="90" rx="30" ry="19" fill="#c98a4b"/><circle cx="160" cy="56" r="19" fill="#a9713a"/><circle cx="153" cy="52" r="3.2" fill="#202124"/><circle cx="167" cy="52" r="3.2" fill="#202124"/><path d="M160 58l10 6-10 6-10-6z" fill="#fb8c00"/><path d="M166 68q6 10-2 14q-8-4-4-14z" fill="#ea4335"/><rect x="140" y="30" width="40" height="7" rx="3" fill="#3c4043"/><rect x="148" y="10" width="24" height="22" rx="3" fill="#3c4043"/><rect x="148" y="25" width="24" height="7" fill="#fbbc05"/><ellipse cx="64" cy="100" rx="24" ry="15" fill="#fb8c00"/><path d="M64 86q2-8 10-9" fill="none" stroke="#34a853" stroke-width="5" stroke-linecap="round"/><ellipse cx="258" cy="100" rx="20" ry="13" fill="#e65100"/><path d="M16 114h288" stroke="#8d5a2b" stroke-width="5" stroke-linecap="round"/></svg>` };
/* Chronological holiday list for the picker; appended to DOODLES so the
   existing render/click/Next cycling covers regular + holiday doodles. */
const HOLIDAY_DOODLES = [SPECIAL_DOODLES["01-01"], SPECIAL_DOODLES["02-14"], SPECIAL_DOODLES["03-14"],
  SPECIAL_DOODLES["03-17"], EASTER_DOODLE, SPECIAL_DOODLES["05-04"], SPECIAL_DOODLES["07-04"],
  SPECIAL_DOODLES["10-31"], THANKSGIVING_DOODLE, SPECIAL_DOODLES["12-25"], SPECIAL_DOODLES["12-31"]];
HOLIDAY_DOODLES.forEach((d) => { d.kind = "holiday"; });
DOODLES.push(...HOLIDAY_DOODLES);

function easterSundayDate(year) { /* Anonymous Gregorian computus */
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}
function thanksgivingDate(year) { /* 4th Thursday of November */
  const first = new Date(year, 10, 1);
  return new Date(year, 10, 1 + ((4 - first.getDay() + 7) % 7) + 21);
}
function holidayDoodleFor(date) {
  const d = date || new Date(), month = d.getMonth() + 1, day = d.getDate();
  if (month === 12 && day >= 1 && day <= 26) return SPECIAL_DOODLES["12-25"];
  if (month === 10 && day >= 25 && day <= 31) return SPECIAL_DOODLES["10-31"];
  const easter = easterSundayDate(d.getFullYear());
  if (month === easter.getMonth() + 1 && day === easter.getDate()) return EASTER_DOODLE;
  const thanks = thanksgivingDate(d.getFullYear());
  if (month === 11 && day === thanks.getDate()) return THANKSGIVING_DOODLE;
  const key = String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  return SPECIAL_DOODLES[key] || null;
}
function doodleChoice() { try { return localStorage.getItem("nexus2-doodle-choice") || "auto"; } catch { return "auto"; } }
function applyDoodleChoice() {
  const choice = doodleChoice();
  const manual = choice !== "auto" ? DOODLES.find((d) => d.id === choice) : null;
  if (manual) { doodleMode = "manual"; doodleIndex = DOODLES.indexOf(manual); }
  else {
    doodleMode = "auto";
    const holiday = holidayDoodleFor();
    if (holiday) doodleIndex = DOODLES.indexOf(holiday);
    else { const now = new Date(); doodleIndex = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000) % REGULAR_DOODLE_COUNT; }
  }
  renderDoodle();
  refreshDoodlePicker();
}
function nextDoodle() {
  doodleIndex = (doodleIndex + 1) % DOODLES.length;
  doodleMode = "manual";
  try { localStorage.setItem("nexus2-doodle-choice", DOODLES[doodleIndex].id); } catch {}
  renderDoodle();
  refreshDoodlePicker();
}

/* ---- Nexus search background (separate from Customize wallpaper + facility) ---- */
const SEARCH_BG_PRESETS = [
  { id: "default", name: "Default", swatch: "linear-gradient(135deg,#0b1421,#1d3350)" },
  { id: "nebula", name: "Nebula", swatch: "linear-gradient(135deg,#1b0533,#5b21b6,#0ea5e9)",
    css: "radial-gradient(ellipse at 22% 18%,rgba(167,139,250,.5),transparent 42rem),radial-gradient(ellipse at 82% 8%,rgba(56,189,248,.4),transparent 36rem),radial-gradient(ellipse at 65% 85%,rgba(236,72,153,.32),transparent 40rem),linear-gradient(150deg,#12042b 0%,#2b0a54 48%,#071a3a 100%)" },
  { id: "ocean", name: "Ocean", swatch: "linear-gradient(135deg,#042f3e,#0e7490,#22d3ee)",
    css: "radial-gradient(ellipse at 50% -10%,rgba(103,232,249,.45),transparent 40rem),linear-gradient(180deg,#073b57 0%,#065a7a 42%,#04283f 78%,#031a2c 100%)" },
  { id: "sunset", name: "Sunset", swatch: "linear-gradient(180deg,#3b0764,#db2777,#f59e0b)",
    css: "radial-gradient(circle at 50% 78%,rgba(251,191,36,.75),rgba(249,115,22,.35) 22rem,transparent 34rem),linear-gradient(180deg,#2a0a4a 0%,#7e1e63 45%,#c2410c 78%,#431407 100%)" },
  { id: "forest", name: "Forest", swatch: "linear-gradient(180deg,#052e16,#166534,#052e16)",
    css: "radial-gradient(ellipse at 50% -8%,rgba(134,239,172,.35),transparent 38rem),linear-gradient(180deg,#041f10 0%,#0a3d22 48%,#03170b 100%)" },
  { id: "candy", name: "Candy", swatch: "linear-gradient(135deg,#ff9ecb,#c084fc,#7dd3fc)",
    css: "linear-gradient(rgba(46,8,64,.34),rgba(46,8,64,.42)),radial-gradient(circle at 18% 22%,rgba(255,158,203,.85),transparent 30rem),radial-gradient(circle at 84% 16%,rgba(125,211,252,.8),transparent 30rem),linear-gradient(140deg,#f472b6 0%,#a855f7 52%,#38bdf8 100%)" },
  { id: "midnight", name: "Midnight", swatch: "linear-gradient(180deg,#000,#0a1128)",
    css: "radial-gradient(ellipse at 50% 0%,rgba(59,90,246,.22),transparent 36rem),linear-gradient(180deg,#02040c 0%,#050914 55%,#000000 100%)" },
  { id: "animated", name: "Animated gradient", animated: true, size: "300% 300%",
    swatch: "linear-gradient(120deg,#2563eb,#7c3aed,#db2777,#f59e0b)",
    css: "linear-gradient(rgba(4,10,20,.28),rgba(4,10,20,.36)),linear-gradient(120deg,#0b2a5b,#7c3aed,#db2777,#f59e0b,#0ea5e9,#0b2a5b)" },
  { id: "facility-day", name: "Facility Day", swatch: "linear-gradient(180deg,#7ec8f7,#dff3ff 70%,#33506b 70%)",
    css: "linear-gradient(rgba(8,30,55,.26),rgba(8,30,55,.38)),radial-gradient(circle at 84% 12%,rgba(255,236,170,.95),rgba(255,214,90,.35) 12rem,transparent 22rem),radial-gradient(ellipse at 22% 16%,rgba(255,255,255,.75),transparent 18rem),linear-gradient(180deg,#5db2f0 0%,#a8dcff 46%,#e6f5ff 72%,#33506b 72.2%,#22384e 100%)" },
  { id: "facility-night", name: "Facility Night", size: "46px 62px,46px 62px,cover,cover", repeat: "repeat,repeat,no-repeat,no-repeat", position: "0 100%,23px 100%,center,center",
    swatch: "linear-gradient(180deg,#050a1e,#101d3d 70%,#0a1428 70%)",
    css: "radial-gradient(rgba(251,191,36,.9) 2.2px,transparent 3px),radial-gradient(rgba(147,197,253,.75) 2px,transparent 2.8px),radial-gradient(circle at 86% 10%,rgba(226,240,255,.95),rgba(180,205,240,.3) 7rem,transparent 15rem),linear-gradient(180deg,#03061a 0%,#0a1736 52%,#0d1e3d 74%,#060f22 74.2%,#040a18 100%)" },
  { id: "snow", name: "Snow", size: "130px 130px,210px 210px,cover,cover", repeat: "repeat,repeat,no-repeat,no-repeat", position: "0 0,64px 92px,center,center",
    swatch: "linear-gradient(180deg,#b8d4ea,#eef6fd)",
    css: "radial-gradient(rgba(255,255,255,.95) 2.6px,transparent 3.6px),radial-gradient(rgba(255,255,255,.7) 1.8px,transparent 2.8px),linear-gradient(rgba(16,42,72,.3),rgba(16,42,72,.42)),linear-gradient(180deg,#8fb8d9 0%,#c4ddef 48%,#eef6fd 100%)" }
];
function searchBgChoice() { try { return localStorage.getItem("nexus2-search-bg") || "default"; } catch { return "default"; } }
function isLightColor(hex) {
  const m = String(hex || "").match(/^#([0-9a-f]{6})$/i); if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 165;
}
function applySearchBg() {
  const id = searchBgChoice(), body = document.body;
  let css = "", size = "cover", position = "center", repeat = "no-repeat", light = false, animated = false;
  if (id === "custom") {
    const color = (() => { try { return localStorage.getItem("nexus2-search-bg-color") || "#123a6d"; } catch { return "#123a6d"; } })();
    css = color; light = isLightColor(color);
  } else if (id === "image") {
    const url = (() => { try { return localStorage.getItem("nexus2-search-bg-image") || ""; } catch { return ""; } })();
    if (url) css = `linear-gradient(rgba(4,10,20,.45),rgba(4,10,20,.58)),url("${url.replace(/["\\]/g, "")}")`;
  } else {
    const preset = SEARCH_BG_PRESETS.find((p) => p.id === id);
    if (preset && preset.css) { css = preset.css; size = preset.size || size; position = preset.position || position; repeat = preset.repeat || repeat; light = !!preset.light; animated = !!preset.animated; }
  }
  body.classList.remove("nx-bg-animated", "nx-bg-light");
  if (!css) { /* Default: clear search bg, Customize wallpaper (nexus2-wall) shows again */
    body.classList.remove("nx-search-bg");
    body.style.background = (() => { try { return localStorage.getItem("nexus2-wall") || ""; } catch { return ""; } })();
    body.style.backgroundSize = ""; body.style.backgroundPosition = ""; body.style.backgroundRepeat = ""; body.style.backgroundAttachment = "";
    document.documentElement.style.removeProperty("--nx-search-bg");
  } else { /* chosen search bg takes precedence over the Customize wallpaper */
    body.classList.add("nx-search-bg");
    body.classList.toggle("nx-bg-animated", animated);
    body.classList.toggle("nx-bg-light", light);
    body.style.background = css;
    body.style.backgroundSize = size;
    body.style.backgroundPosition = position;
    body.style.backgroundRepeat = repeat;
    body.style.backgroundAttachment = "fixed";
    document.documentElement.style.setProperty("--nx-search-bg", css);
    if (!light) { /* keep text readable over a dark search bg even in ambient midday/light theme */
      document.documentElement.style.setProperty("--text", "#e8f0fa");
      document.documentElement.style.setProperty("--muted", "#a9bed6");
    }
  }
  refreshBgPicker();
}
function setSearchBg(id) {
  try { localStorage.setItem("nexus2-search-bg", id); } catch {}
  try { applyLook(); } catch { applySearchBg(); } /* applyLook resets theme vars, then re-applies search bg */
}

/* ---- picker UI injected by the doodle caption (least invasive spot) ---- */
const doodleCaptionEl = document.querySelector(".g-doodle-caption");
const bgPickBtn = document.createElement("button");
bgPickBtn.type = "button"; bgPickBtn.id = "bgPickBtn"; bgPickBtn.className = "g-doodle-next";
bgPickBtn.textContent = "🎨 Background"; bgPickBtn.title = "Change the Nexus search background";
bgPickBtn.setAttribute("aria-haspopup", "true"); bgPickBtn.setAttribute("aria-expanded", "false");
const doodlePickBtn = document.createElement("button");
doodlePickBtn.type = "button"; doodlePickBtn.id = "doodlePickBtn"; doodlePickBtn.className = "g-doodle-next";
doodlePickBtn.textContent = "🖼 Doodles"; doodlePickBtn.title = "Pick a doodle";
doodlePickBtn.setAttribute("aria-haspopup", "true"); doodlePickBtn.setAttribute("aria-expanded", "false");
doodleCaptionEl.append(bgPickBtn, doodlePickBtn);

const bgPanel = document.createElement("div");
bgPanel.id = "bgPickerPanel"; bgPanel.className = "nx-picker-panel"; bgPanel.hidden = true;
bgPanel.setAttribute("role", "dialog"); bgPanel.setAttribute("aria-label", "Search background picker");
bgPanel.innerHTML = `<div class="nx-picker-head"><strong>🎨 Search background</strong>
    <button type="button" class="nx-picker-close" data-close-picker aria-label="Close background picker">×</button></div>
  <div class="nx-picker-grid">${SEARCH_BG_PRESETS.map((p) =>
    `<button type="button" class="nx-picker-item" data-bg="${p.id}" aria-pressed="false">
       <span class="nx-picker-swatch" style="background:${p.swatch}"></span><span>${esc(p.name)}</span></button>`).join("")}
  </div>
  <div class="nx-picker-row">
    <label>Custom color <input type="color" id="nxBgColor" value="${esc((() => { try { return localStorage.getItem("nexus2-search-bg-color") || "#123a6d"; } catch { return "#123a6d"; } })())}" aria-label="Custom background color"></label>
    <input type="url" id="nxBgImage" placeholder="Image URL — https://…" aria-label="Background image URL"
      value="${esc((() => { try { return localStorage.getItem("nexus2-search-bg-image") || ""; } catch { return ""; } })())}">
    <button type="button" class="g-doodle-next" id="nxBgImageApply">Use image</button>
  </div>
  <p class="small muted" id="nxBgMsg">Applies to the homepage / search area and overrides the Customize wallpaper. Choose Default to go back to it.</p>`;
const doodlePanel = document.createElement("div");
doodlePanel.id = "doodlePickerPanel"; doodlePanel.className = "nx-picker-panel"; doodlePanel.hidden = true;
doodlePanel.setAttribute("role", "dialog"); doodlePanel.setAttribute("aria-label", "Doodle picker");
doodlePanel.innerHTML = `<div class="nx-picker-head"><strong>🖼 Doodles</strong>
    <button type="button" class="nx-picker-close" data-close-picker aria-label="Close doodle picker">×</button></div>
  <div class="nx-picker-grid">
    <button type="button" class="nx-picker-item nx-doodle-item" data-doodle="auto" aria-pressed="false">
      <span class="nx-doodle-thumb nx-doodle-auto">✨</span><span>Auto</span><span class="small muted">holiday / daily</span></button>
  </div>
  <p class="nx-picker-sub">Everyday</p>
  <div class="nx-picker-grid">${DOODLES.filter((d) => d.kind === "regular").map((d) =>
    `<button type="button" class="nx-picker-item nx-doodle-item" data-doodle="${d.id}" aria-pressed="false">
       <span class="nx-doodle-thumb">${d.svg}</span><span>${esc(d.name)}</span></button>`).join("")}
  </div>
  <p class="nx-picker-sub">Holidays (auto on their dates)</p>
  <div class="nx-picker-grid">${HOLIDAY_DOODLES.map((d) =>
    `<button type="button" class="nx-picker-item nx-doodle-item" data-doodle="${d.id}" aria-pressed="false">
       <span class="nx-doodle-thumb">${d.svg}</span><span>${esc(d.name)}</span></button>`).join("")}
  </div>`;
document.querySelector(".g-doodle-wrap").after(bgPanel, doodlePanel);

function refreshBgPicker() {
  try {
    if (!bgPanel) return;
    const id = searchBgChoice();
    bgPanel.querySelectorAll("[data-bg]").forEach((b) => {
      const on = b.dataset.bg === id;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
    });
    bgPanel.querySelector("#nxBgColor").classList.toggle("active", id === "custom");
    bgPanel.querySelector("#nxBgImageApply").classList.toggle("active", id === "image");
  } catch {}
}
function refreshDoodlePicker() {
  try {
    if (!doodlePanel) return;
    const choice = doodleChoice();
    doodlePanel.querySelectorAll("[data-doodle]").forEach((b) => {
      const on = b.dataset.doodle === choice;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
    });
  } catch {}
}
function togglePicker(panel, btn, show) {
  const open = show !== undefined ? show : panel.hidden;
  [ [bgPanel, bgPickBtn], [doodlePanel, doodlePickBtn] ].forEach(([p, b]) => {
    const on = open && p === panel;
    p.hidden = !on; b.setAttribute("aria-expanded", String(on));
  });
}
bgPickBtn.onclick = () => { refreshBgPicker(); togglePicker(bgPanel, bgPickBtn); };
doodlePickBtn.onclick = () => { refreshDoodlePicker(); togglePicker(doodlePanel, doodlePickBtn); };
[bgPanel, doodlePanel].forEach((panel) => panel.addEventListener("click", (e) => {
  if (e.target.closest("[data-close-picker]")) togglePicker(panel, null, false);
}));
document.addEventListener("click", (e) => {
  if (!bgPanel.hidden && !bgPanel.contains(e.target) && e.target !== bgPickBtn) togglePicker(bgPanel, bgPickBtn, false);
  if (!doodlePanel.hidden && !doodlePanel.contains(e.target) && e.target !== doodlePickBtn) togglePicker(doodlePanel, doodlePickBtn, false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { togglePicker(bgPanel, bgPickBtn, false); togglePicker(doodlePanel, doodlePickBtn, false); }
});
bgPanel.addEventListener("click", (e) => {
  const b = e.target.closest("[data-bg]");
  if (b) setSearchBg(b.dataset.bg);
});
bgPanel.querySelector("#nxBgColor").addEventListener("input", (e) => {
  try { localStorage.setItem("nexus2-search-bg-color", e.target.value); } catch {}
  setSearchBg("custom");
});
function applyBgImage() {
  const input = bgPanel.querySelector("#nxBgImage"), msg = bgPanel.querySelector("#nxBgMsg");
  const url = input.value.trim();
  if (!/^(https?:\/\/|data:image\/)/i.test(url)) { msg.textContent = "Enter an image URL starting with https:// (or a data:image link)."; input.focus(); return; }
  try { localStorage.setItem("nexus2-search-bg-image", url); } catch {}
  msg.textContent = "Image background on. Choose Default above to go back to the Customize wallpaper.";
  setSearchBg("image");
}
bgPanel.querySelector("#nxBgImageApply").onclick = applyBgImage;
bgPanel.querySelector("#nxBgImage").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyBgImage(); } });
doodlePanel.addEventListener("click", (e) => {
  const b = e.target.closest("[data-doodle]");
  if (!b) return;
  try { localStorage.setItem("nexus2-doodle-choice", b.dataset.doodle); } catch {}
  applyDoodleChoice();
});
applySearchBg();
applyDoodleChoice();

const logoEl = $("#nexusLogo");
logoEl.addEventListener("click", () => { logoEl.classList.remove("logo-party"); void logoEl.offsetWidth; logoEl.classList.add("logo-party"); nextDoodle(); });
logoEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); logoEl.click(); } });
logoEl.addEventListener("mousemove", (e) => {
  document.querySelectorAll(".gl-letter").forEach((letter) => {
    const r = letter.getBoundingClientRect();
    const dist = Math.abs(e.clientX - (r.left + r.width / 2));
    letter.style.setProperty("--lift", Math.max(0, 14 - dist / 9) + "px");
  });
});
logoEl.addEventListener("mouseleave", () => document.querySelectorAll(".gl-letter").forEach((l) => l.style.setProperty("--lift", "0px")));
function applyPixel(on) {
  document.querySelector(".g-doodle-wrap").classList.toggle("pixel-doodle", on);
  logoEl.classList.toggle("pixel-logo", on);
  $("#doodlePixel").setAttribute("aria-pressed", String(on));
  localStorage.setItem("nexus2-pixel", on ? "1" : "");
}
$("#doodlePixel").onclick = () => applyPixel(!document.querySelector(".g-doodle-wrap").classList.contains("pixel-doodle"));
if (localStorage.getItem("nexus2-pixel")) applyPixel(true);

/* ---- Instant tools under the search bar (live as you type) ---- */
function calcEval(src) {
  const s = String(src).toLowerCase().replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/\^/g, "**");
  let i = 0;
  const peek = () => s[i];
  function parseExpr() {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") { const op = s[i++]; const r = parseTerm(); v = op === "+" ? v + r : v - r; }
    return v;
  }
  function parseTerm() {
    let v = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      if (s.startsWith("**", i)) break;
      const op = s[i++]; const r = parseFactor();
      v = op === "*" ? v * r : op === "/" ? v / r : v % r;
    }
    return v;
  }
  function parseFactor() {
    let v = parseUnary();
    if (s.startsWith("**", i)) { i += 2; v = Math.pow(v, parseFactor()); }
    return v;
  }
  function parseUnary() {
    if (peek() === "-") { i++; return -parseUnary(); }
    if (peek() === "+") { i++; return parseUnary(); }
    return parsePostfix();
  }
  function parsePostfix() {
    let v = parseAtom();
    if (peek() === "%" && !/[\d(]/.test(s[i + 1] || "")) { i++; v = v / 100; }
    return v;
  }
  function parseAtom() {
    while (s[i] === " ") i++;
    if (peek() === "(") { i++; const v = parseExpr(); while (s[i] === " ") i++; if (s[i++] !== ")") throw new Error("paren"); return v; }
    const fn = s.slice(i).match(/^(sqrt|sin|cos|tan|log|ln|abs)\s*\(/);
    if (fn) {
      i += fn[0].length;
      const v = parseExpr();
      while (s[i] === " ") i++;
      if (s[i++] !== ")") throw new Error("paren");
      return { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, abs: Math.abs }[fn[1]](v);
    }
    if (s.startsWith("pi", i)) { i += 2; return Math.PI; }
    if (peek() === "e" && !/[a-z]/.test(s[i + 1] || "")) { i++; return Math.E; }
    const num = s.slice(i).match(/^\d*\.?\d+/);
    if (!num) throw new Error("number");
    i += num[0].length;
    return Number(num[0]);
  }
  const v = parseExpr();
  while (s[i] === " ") i++;
  if (i < s.length || !Number.isFinite(v)) throw new Error("bad expression");
  return v;
}
function fmtNum(v) { return Math.abs(v) >= 1e12 || (Math.abs(v) < 1e-9 && v !== 0) ? v.toExponential(6) : String(Math.round(v * 1e10) / 1e10); }
function tryCalculator(q) {
  const pctOf = q.match(/^([\d.]+)\s*%\s*of\s+([\d,.]+)$/i);
  if (pctOf) return { title: "Calculator", body: `<strong>${esc(q)} = ${fmtNum(Number(pctOf[1]) / 100 * Number(pctOf[2].replace(/,/g, "")))}</strong>` };
  if (!/^[\d\s.+\-*/%^()a-z]+$/i.test(q)) return null;
  if (!/\d/.test(q) || !/[+\-*/%^]|sqrt|sin|cos|tan|log|ln/.test(q)) return null;
  if (/[a-z]/i.test(q.replace(/sqrt|sin|cos|tan|log|ln|abs|pi|e/gi, ""))) return null;
  try { return { title: "Calculator", body: `<strong>${esc(q)} = ${fmtNum(calcEval(q))}</strong>` }; } catch { return null; }
}
const UNIT_FACTORS = {
  length: { km: 1000, m: 1, cm: 0.01, mm: 0.001, mi: 1609.344, mile: 1609.344, miles: 1609.344, ft: 0.3048, feet: 0.3048, in: 0.0254, inch: 0.0254, inches: 0.0254, yd: 0.9144 },
  mass: { kg: 1, g: 0.001, lb: 0.453592, lbs: 0.453592, oz: 0.0283495, ton: 1000 },
  volume: { l: 1, liter: 1, liters: 1, ml: 0.001, gal: 3.78541, gallon: 3.78541, gallons: 3.78541 },
  speed: { kmh: 1, mph: 1.60934 }
};
const FALLBACK_RATES = { USD: 1, EUR: 0.92, GBP: 0.79, INR: 88, JPY: 155, AUD: 1.52, CAD: 1.36, CHF: 0.88, CNY: 7.2 };
let rateCache = null;
async function tryConverter(q) {
  const m = q.match(/^([\d,.]+)\s*([a-z°]+)\s+(?:to|in)\s+([a-z°]+)$/i);
  if (!m) return null;
  const amount = Number(m[1].replace(/,/g, ""));
  const from = m[2].toLowerCase().replace("°", ""), to = m[3].toLowerCase().replace("°", "");
  const temp = { c: "c", celsius: "c", f: "f", fahrenheit: "f", k: "k", kelvin: "k" };
  if (temp[from] && temp[to]) {
    const c = temp[from] === "c" ? amount : temp[from] === "f" ? (amount - 32) * 5 / 9 : amount - 273.15;
    const out = temp[to] === "c" ? c : temp[to] === "f" ? c * 9 / 5 + 32 : c + 273.15;
    return { title: "Converter", body: `<strong>${amount}°${temp[from].toUpperCase()} = ${fmtNum(out)}°${temp[to].toUpperCase()}</strong>` };
  }
  for (const group of Object.values(UNIT_FACTORS)) {
    if (group[from] && group[to]) {
      return { title: "Converter", body: `<strong>${amount} ${esc(from)} = ${fmtNum(amount * group[from] / group[to])} ${esc(to)}</strong>` };
    }
  }
  const cur = (u) => FALLBACK_RATES[u.toUpperCase()] ? u.toUpperCase() : null;
  if (cur(from) && cur(to)) {
    let rates = rateCache, live = true;
    if (!rates) {
      try {
        const r = await fetch("https://api.frankfurter.app/latest?from=USD");
        const d = await r.json();
        rates = { USD: 1, ...d.rates }; rateCache = rates;
      } catch { rates = FALLBACK_RATES; live = false; }
    }
    if (!rates[cur(from)] || !rates[cur(to)]) { rates = FALLBACK_RATES; live = false; }
    const out = amount / rates[cur(from)] * rates[cur(to)];
    return { title: "Currency converter", body: `<strong>${amount} ${cur(from)} = ${fmtNum(out)} ${cur(to)}</strong> <span class="muted small">${live ? "live rate (frankfurter.app)" : "approx. offline rate"}</span>` };
  }
  return null;
}
const LANG_CODES = { spanish: "es", french: "fr", german: "de", hindi: "hi", telugu: "te", tamil: "ta", italian: "it", portuguese: "pt", japanese: "ja", korean: "ko", chinese: "zh", arabic: "ar", russian: "ru", english: "en" };
let instantSeq = 0;
function showInstant(title, bodyHtml) {
  const card = $("#instantCard");
  card.innerHTML = `<div class="instant-head"><strong>${esc(title)}</strong><button type="button" class="media-remove" id="instantClose" aria-label="Close instant tool">×</button></div><div class="instant-body">${bodyHtml}</div>`;
  card.hidden = false;
  $("#instantClose").onclick = () => { card.hidden = true; };
}
let timerState = null;
function renderTimerTool(minutes) {
  const total = Math.round(minutes * 60);
  timerState = { left: total, total, running: false, iv: null, stopwatch: minutes === 0 };
  showInstant(minutes === 0 ? "Stopwatch" : "Timer", `
    <div class="instant-timer" id="instantTimerTime">${minutes === 0 ? "00:00" : String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0")}</div>
    <div class="row" style="justify-content:center">
      <button class="btn ghost" type="button" id="instantTimerToggle">Start</button>
      <button class="btn ghost" type="button" id="instantTimerReset">Reset</button>
    </div>`);
  const draw = () => {
    const el = $("#instantTimerTime"); if (!el) return;
    const s = Math.abs(timerState.left);
    el.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  };
  $("#instantTimerToggle").onclick = (e) => {
    timerState.running = !timerState.running;
    e.target.textContent = timerState.running ? "Pause" : "Start";
    clearInterval(timerState.iv);
    if (timerState.running) timerState.iv = setInterval(() => {
      timerState.left += timerState.stopwatch ? 1 : -1;
      draw();
      if (!timerState.stopwatch && timerState.left <= 0) {
        clearInterval(timerState.iv); timerState.running = false;
        $("#instantTimerToggle").textContent = "Start";
        beep(880, 0.4); setTimeout(() => beep(880, 0.4), 500);
      }
    }, 1000);
  };
  $("#instantTimerReset").onclick = () => { clearInterval(timerState.iv); timerState.running = false; timerState.left = timerState.stopwatch ? 0 : timerState.total; $("#instantTimerToggle").textContent = "Start"; draw(); };
}
function beep(freq, secs) {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + secs);
  } catch {}
}
function renderColorTool(hex) {
  const value = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#3f8cff";
  showInstant("Color picker", `
    <div class="row" style="justify-content:center;align-items:center">
      <input type="color" id="instantColor" value="${value}" style="width:72px;height:48px;padding:2px">
      <span id="instantColorOut"></span>
    </div>
    <div class="row" style="justify-content:center;margin-top:8px">
      <button class="btn ghost" type="button" data-copy-color="hex">Copy HEX</button>
      <button class="btn ghost" type="button" data-copy-color="rgb">Copy RGB</button>
      <button class="btn ghost" type="button" data-copy-color="hsl">Copy HSL</button>
    </div>`);
  const update = () => {
    const h = $("#instantColor").value;
    const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
    const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, d = mx - mn;
    let hue = 0;
    if (d) {
      const R = r / 255, G = g / 255, B = b / 255;
      hue = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
      hue = Math.round(hue * 60); if (hue < 0) hue += 360;
    }
    const light = (mx + mn) / 2, sat = d ? d / (1 - Math.abs(2 * light - 1)) : 0;
    const vals = { hex: h.toUpperCase(), rgb: `rgb(${r}, ${g}, ${b})`, hsl: `hsl(${hue}, ${Math.round(sat * 100)}%, ${Math.round(light * 100)}%)` };
    $("#instantColorOut").innerHTML = `<strong>${vals.hex}</strong><br><span class="muted small">${vals.rgb} · ${vals.hsl}</span>`;
    document.querySelectorAll("[data-copy-color]").forEach((btn) => btn.onclick = () => {
      navigator.clipboard?.writeText(vals[btn.dataset.copyColor]);
      btn.textContent = "Copied!";
      setTimeout(update, 900);
    });
  };
  $("#instantColor").addEventListener("input", update);
  update();
}
let instantTimer = null;
$("#q").addEventListener("input", () => {
  clearTimeout(instantTimer);
  const q = $("#q").value.trim();
  if (!q || /^[!/]/.test(q)) { if (!timerState?.running) $("#instantCard").hidden = true; return; }
  instantTimer = setTimeout(async () => {
    const seq = ++instantSeq;
    const lower = q.toLowerCase();
    const timerM = lower.match(/^timer\s+([\d.]+)\s*(m|min|mins|minutes|s|sec|seconds|h|hours)?$/);
    if (timerM) {
      const n = Number(timerM[1]), unit = timerM[2] || "m";
      renderTimerTool(unit.startsWith("s") ? n / 60 : unit.startsWith("h") ? n * 60 : n);
      return;
    }
    if (lower === "stopwatch") { renderTimerTool(0); return; }
    if (lower === "color picker" || lower === "color" || /^#[0-9a-f]{6}$/i.test(q)) { renderColorTool(q); return; }
    const calc = tryCalculator(q);
    if (calc) { showInstant(calc.title, calc.body); return; }
    const conv = await tryConverter(q).catch(() => null);
    if (seq !== instantSeq) return;
    if (conv) { showInstant(conv.title, conv.body); return; }
    const defM = lower.match(/^define\s+([a-z'-]+)$/) || lower.match(/^([a-z'-]+)\s+meaning$/);
    if (defM) {
      showInstant("Definition", "Looking up <strong>" + esc(defM[1]) + "</strong>…");
      try {
        const r = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(defM[1]));
        const d = await r.json();
        if (seq !== instantSeq) return;
        const entry = Array.isArray(d) ? d[0] : null;
        if (!entry) { showInstant("Definition", "No definition found for <strong>" + esc(defM[1]) + "</strong>."); return; }
        const meanings = (entry.meanings || []).slice(0, 3).map((mn) =>
          `<p><em>${esc(mn.partOfSpeech)}</em> — ${esc(mn.definitions?.[0]?.definition || "")}</p>`).join("");
        showInstant("Define: " + entry.word, `<p class="muted small">${esc(entry.phonetic || "")}</p>${meanings}`);
      } catch { if (seq === instantSeq) showInstant("Definition", "Dictionary lookup failed. Try again."); }
      return;
    }
    const trM = q.match(/^translate\s+(.+?)\s+to\s+([a-z]+)$/i) || q.match(/^(.+?)\s+in\s+(spanish|french|german|hindi|telugu|tamil|italian|portuguese|japanese|korean|chinese|arabic|russian|english)$/i);
    if (trM && LANG_CODES[trM[2].toLowerCase()]) {
      const text = trM[1], lang = trM[2].toLowerCase(), code = LANG_CODES[lang];
      showInstant("Translate", "Translating to " + esc(lang) + "…");
      try {
        let out = "";
        try {
          const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: `Translate to ${lang}, reply with only the translation: ${text}` }] }) });
          if (r.ok) {
            const raw = await r.text();
            out = raw.split("\n").map((line) => { try { return JSON.parse(line).content || ""; } catch { return ""; } }).join("").trim();
          }
        } catch {}
        if (!out) {
          const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${code}`);
          const d = await r.json();
          out = d.responseData?.translatedText || "";
        }
        if (seq !== instantSeq) return;
        showInstant("Translate to " + lang, out ? `<strong>${esc(out)}</strong><br><span class="muted small">${esc(text)}</span>` : "Translation failed. Try again.");
      } catch { if (seq === instantSeq) showInstant("Translate", "Translation failed. Try again."); }
      return;
    }
    const weatherM = lower.match(/^weather(?: in| at)?\s+(.+)$/) || lower.match(/^(.+?)\s+weather$/);
    if (weatherM) {
      const city = weatherM[1].trim();
      showInstant("Weather", "Loading weather for <strong>" + esc(city) + "</strong>…");
      try {
        const r = await fetch("/api/weather?q=" + encodeURIComponent(city));
        const d = await r.json();
        if (seq !== instantSeq) return;
        if (!r.ok || !d.current) { showInstant("Weather", "Weather unavailable for <strong>" + esc(city) + "</strong>."); return; }
        const days = (d.daily?.time || []).slice(0, 5).map((day, i) =>
          `<span class="g-weather-day">${esc(String(day).slice(5))}<br><strong>${Math.round(d.daily.temperature_2m_max[i])}°</strong> / ${Math.round(d.daily.temperature_2m_min[i])}°</span>`).join("");
        showInstant("Weather · " + (d.place || city),
          `<div class="g-weather-now">${Math.round(d.current.temperature_2m)}°C</div>
           <p class="muted">Humidity ${Math.round(d.current.relative_humidity_2m)}% · Wind ${Math.round(d.current.wind_speed_10m)} km/h</p>
           <div class="g-weather-days">${days}</div>`);
      } catch { if (seq === instantSeq) showInstant("Weather", "Weather lookup failed. Try again."); }
      return;
    }
    const timeM = lower.match(/^(?:what time is it in|time in|current time in)\s+(.+)$/);
    if (timeM) {
      const zones = { "new york": "America/New_York", "los angeles": "America/Los_Angeles", chicago: "America/Chicago", london: "Europe/London", paris: "Europe/Paris", berlin: "Europe/Berlin", tokyo: "Asia/Tokyo", delhi: "Asia/Kolkata", mumbai: "Asia/Kolkata", india: "Asia/Kolkata", sydney: "Australia/Sydney", toronto: "America/Toronto", dubai: "Asia/Dubai", singapore: "Asia/Singapore", beijing: "Asia/Shanghai", seoul: "Asia/Seoul", cairo: "Africa/Cairo", nairobi: "Africa/Nairobi", "sao paulo": "America/Sao_Paulo", "são paulo": "America/Sao_Paulo" };
      const tz = zones[timeM[1].trim()];
      if (tz) {
        const now = new Date();
        showInstant("Time in " + timeM[1].trim(),
          `<div class="g-weather-now">${esc(now.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }))}</div>
           <p class="muted">${esc(now.toLocaleDateString("en-US", { timeZone: tz, weekday: "long", month: "long", day: "numeric", year: "numeric" }))} · ${esc(tz)}</p>`);
        return;
      }
    }
    if (/^https?:\/\/\S+\.(png|jpe?g|gif|webp|avif)(\?\S*)?$/i.test(q)) {
      showInstant("Visual search",
        `<img src="${esc(q)}" alt="Image to search" style="max-width:220px;max-height:160px;border-radius:10px" referrerpolicy="no-referrer">
         <p><a class="g-btn" href="https://www.bing.com/images/searchbyimage/upload?imgurl=${encodeURIComponent(q)}">Search this image on Bing Visual Search</a>
         <a class="g-btn" href="https://lens.google.com/uploadbyurl?url=${encodeURIComponent(q)}">Google Lens</a></p>
         <p class="muted small">Nexus opens the real visual-search service — no fake matches.</p>`);
      return;
    }
    if (!timerState?.running) $("#instantCard").hidden = true;
  }, 300);
});

/* ---- Split-screen dual view ---- */
function renderSplitApp() {
  const app = $("#splitApp").value, body = $("#splitBody");
  if (app === "notepad") {
    body.innerHTML = `<textarea id="splitNote" rows="18" placeholder="Notes… (saved in this browser)">${esc(localStorage.getItem("nexus2-split-note") || "")}</textarea>`;
    $("#splitNote").addEventListener("input", (e) => localStorage.setItem("nexus2-split-note", e.target.value));
  } else if (app === "calculator") {
    body.innerHTML = `<div class="row"><input id="splitCalcIn" placeholder="e.g. 25*48 or sqrt(144)"><button class="btn ghost" id="splitCalcBtn" type="button">=</button></div><p id="splitCalcOut" class="instant-timer"></p>`;
    const run = () => { const r = tryCalculator($("#splitCalcIn").value.trim()); $("#splitCalcOut").innerHTML = r ? r.body : "Type a math expression."; };
    $("#splitCalcBtn").onclick = run;
    $("#splitCalcIn").addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  } else if (app === "stocks") {
    body.innerHTML = `<div class="row"><input id="splitStockIn" placeholder="Symbol e.g. NVDA"><button class="btn ghost" id="splitStockBtn" type="button">Look up</button></div><div id="splitStockOut" class="muted">Loading NVDA / KLAC…</div>`;
    const load = async (syms) => {
      try {
        const r = await fetch("/api/stocks?symbols=" + encodeURIComponent(syms));
        const d = await r.json();
        $("#splitStockOut").innerHTML = (d.stocks || []).map((s) => s.error ? `<div>${esc(s.symbol)}: ${esc(s.error)}</div>`
          : `<div><strong>${esc(s.symbol)}</strong> $${s.price} <span class="${s.change >= 0 ? "ok" : "err"}">${s.change >= 0 ? "+" : ""}${s.change} (${s.changePct}%)</span></div>`).join("");
      } catch (e) { $("#splitStockOut").textContent = e.message; }
    };
    $("#splitStockBtn").onclick = () => { const s = $("#splitStockIn").value.trim().toUpperCase(); if (s) load(s.includes(".") ? s : s + ".US"); };
    load("NVDA.US,KLAC.US");
  } else if (app === "media") {
    body.innerHTML = `<div class="row"><input id="splitMediaIn" placeholder="YouTube / MP4 / MP3 link"><button class="btn ghost" id="splitMediaBtn" type="button">Play</button></div><div id="splitMediaStage" class="media-stage" style="margin-top:10px"></div>`;
    $("#splitMediaBtn").onclick = () => {
      const url = $("#splitMediaIn").value.trim(); if (!url) return;
      const kind = mediaKind(url), stage = $("#splitMediaStage");
      if (kind === "youtube") stage.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId(url))}?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Split media"></iframe>`;
      else if (kind === "vimeo") stage.innerHTML = `<iframe src="https://player.vimeo.com/video/${encodeURIComponent((url.match(/vimeo\.com\/(\d+)/i) || [])[1] || "")}?autoplay=1" allow="autoplay; fullscreen" allowfullscreen title="Split media"></iframe>`;
      else if (kind === "image") stage.innerHTML = `<img src="${esc(url)}" alt="Split media image">`;
      else stage.innerHTML = `<video src="${esc(url)}" controls autoplay playsinline></video>`;
    };
  } else if (app === "ai") {
    body.innerHTML = `<div class="chat" id="splitChat" style="max-height:46vh"><div class="bubble ai">Ask Nexus AI here while you browse.</div></div>
      <form id="splitAiForm" class="row" style="margin-top:10px"><input id="splitAiIn" placeholder="Message Nexus AI…" required><button class="btn">Send</button></form>`;
    $("#splitAiForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = $("#splitAiIn").value.trim(); if (!text) return;
      $("#splitAiIn").value = "";
      const add = (t, cls) => { const d = document.createElement("div"); d.className = "bubble " + cls; d.textContent = t; $("#splitChat").appendChild(d); $("#splitChat").scrollTop = 1e9; return d; };
      add(text, "user");
      const out = add("Thinking…", "ai");
      try {
        const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: text }] }) });
        if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || "AI failed."); }
        const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "", acc = "";
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n"); buf = lines.pop() || "";
          for (const line of lines) { try { const o = JSON.parse(line); if (o.content) { acc += o.content; out.textContent = acc; } if (o.error) out.textContent = o.error; } catch {} }
        }
        if (!acc && out.textContent === "Thinking…") out.textContent = "No reply.";
      } catch (err) { out.textContent = err.message; }
    });
  } else {
    body.innerHTML = `<div class="row"><input id="splitUrlIn" placeholder="https://example.com"><button class="btn ghost" id="splitUrlBtn" type="button">Open</button></div>
      <iframe id="splitFrame" title="Split web page" style="width:100%;height:62vh;border:1px solid var(--line);border-radius:14px;margin-top:10px;background:#fff"></iframe>
      <p class="small muted">Some sites block being framed.</p>`;
    $("#splitUrlBtn").onclick = () => {
      let url = $("#splitUrlIn").value.trim(); if (!url) return;
      if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      $("#splitFrame").src = url;
    };
  }
}
function setSplit(on) {
  $("#splitPane").hidden = !on;
  document.body.classList.toggle("split-on", on);
  $("#splitBtn").setAttribute("aria-pressed", String(on));
  if (on) renderSplitApp();
}
$("#splitBtn").onclick = () => setSplit($("#splitPane").hidden);
$("#splitClose").onclick = () => setSplit(false);
$("#splitApp").onchange = renderSplitApp;

/* ---- Reading list drawer ---- */
function readingItems() { try { return JSON.parse(localStorage.getItem("nexus2-reading") || "[]"); } catch { return []; } }
function saveReading(items) { localStorage.setItem("nexus2-reading", JSON.stringify(items.slice(0, 100))); }
function renderReading() {
  const items = readingItems();
  $("#readingList").innerHTML = items.map((it, i) =>
    `<li><a href="${esc(directUrl(it.url))}">${esc(it.title || it.url)}</a>
     <button type="button" class="media-remove" data-reading-remove="${i}" aria-label="Remove">×</button></li>`).join("")
    || '<li class="muted small">Nothing saved yet.</li>';
}
function addReading(url, title) {
  const items = readingItems();
  if (items.some((i) => i.url === url)) return;
  saveReading([{ url, title: title || url, at: Date.now() }, ...items]);
  renderReading();
}
$("#readingBtn").onclick = () => { $("#readingDrawer").hidden = !$("#readingDrawer").hidden; renderReading(); };
$("#readingClose").onclick = () => { $("#readingDrawer").hidden = true; };
$("#readingForm").addEventListener("submit", (e) => {
  e.preventDefault();
  let url = $("#readingUrl").value.trim(); if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try { new URL(url); } catch { return; }
  addReading(url, url);
  $("#readingUrl").value = "";
});
$("#readingList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-reading-remove]"); if (!b) return;
  const items = readingItems(); items.splice(Number(b.dataset.readingRemove), 1); saveReading(items); renderReading();
});
new MutationObserver(() => {
  document.querySelectorAll("#results .result").forEach((res) => {
    if (res.querySelector("[data-save-reading]")) return;
    const a = res.querySelector("h3 a"); if (!a) return;
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "g-doodle-next"; btn.textContent = "🔖 Save";
    btn.dataset.saveReading = a.dataset.pageUrl || a.href; btn.dataset.saveTitle = a.textContent;
    btn.onclick = () => { addReading(a.dataset.pageUrl || a.href, a.textContent); btn.textContent = "Saved ✓"; };
    res.appendChild(btn);
  });
}).observe($("#results"), { childList: true });
renderReading();

/* ---- Pomodoro + ambient sounds (WebAudio, no external files) ---- */
const pomo = { mode: "Focus", left: 25 * 60, running: false, iv: null };
function pomoDraw() {
  $("#pomoTime").textContent = String(Math.floor(pomo.left / 60)).padStart(2, "0") + ":" + String(pomo.left % 60).padStart(2, "0");
  $("#pomoMode").textContent = pomo.mode;
  $("#pomoSkip").textContent = pomo.mode === "Focus" ? "Break" : "Focus";
}
function pomoSet(mode) { pomo.mode = mode; pomo.left = (mode === "Focus" ? 25 : 5) * 60; pomoDraw(); }
$("#pomoBtn").onclick = () => { $("#pomoWidget").hidden = !$("#pomoWidget").hidden; pomoDraw(); };
$("#pomoClose").onclick = () => { $("#pomoWidget").hidden = true; };
$("#pomoToggle").onclick = (e) => {
  pomo.running = !pomo.running;
  e.target.textContent = pomo.running ? "Pause" : "Start";
  clearInterval(pomo.iv);
  if (pomo.running) pomo.iv = setInterval(() => {
    pomo.left -= 1;
    if (pomo.left <= 0) { beep(660, 0.5); pomoSet(pomo.mode === "Focus" ? "Break" : "Focus"); }
    pomoDraw();
  }, 1000);
};
$("#pomoReset").onclick = () => { clearInterval(pomo.iv); pomo.running = false; $("#pomoToggle").textContent = "Start"; pomoSet(pomo.mode); };
$("#pomoSkip").onclick = () => pomoSet(pomo.mode === "Focus" ? "Break" : "Focus");
pomoDraw();
const ambient = { ctx: null, nodes: [], gain: null, chordTimer: null };
function stopAmbient() {
  ambient.nodes.forEach((n) => { try { n.stop ? n.stop() : n.disconnect(); } catch {} });
  ambient.nodes = [];
  clearInterval(ambient.chordTimer);
}
function startAmbient(kind) {
  stopAmbient();
  if (!kind) return;
  const ctx = ambient.ctx || (ambient.ctx = new (window.AudioContext || window.webkitAudioContext)());
  ctx.resume();
  ambient.gain = ctx.createGain();
  ambient.gain.gain.value = Number($("#ambientVol").value) / 100 * 0.5;
  ambient.gain.connect(ctx.destination);
  ambient.nodes.push(ambient.gain);
  if (kind === "rain" || kind === "coffee") {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === "coffee") { last = (last + 0.02 * white) / 1.02; data[i] = last * 3.2; }
      else data[i] = white * 0.55;
    }
    const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = kind === "rain" ? "bandpass" : "lowpass";
    filter.frequency.value = kind === "rain" ? 1400 : 420;
    src.connect(filter).connect(ambient.gain);
    src.start();
    ambient.nodes.push(src, filter);
  } else if (kind === "lofi") {
    const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    let step = 0;
    const playChord = () => {
      chords[step++ % chords.length].forEach((freq) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = "triangle"; o.frequency.value = freq;
        f.type = "lowpass"; f.frequency.value = 900;
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.4);
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + 3.8);
        o.connect(f).connect(g).connect(ambient.gain);
        o.start(); o.stop(ctx.currentTime + 4);
      });
    };
    playChord();
    ambient.chordTimer = setInterval(playChord, 4000);
  }
}
$("#ambientSel").onchange = () => startAmbient($("#ambientSel").value);
$("#ambientVol").addEventListener("input", () => {
  if (ambient.gain) ambient.gain.gain.value = Number($("#ambientVol").value) / 100 * 0.5;
});

/* ---- 1998 Retro Mode + greeting / daily quote ---- */
function applyRetro(on) {
  document.body.classList.toggle("retro-1998", on);
  $("#retroBtn").setAttribute("aria-pressed", String(on));
  $("#retroBtn").textContent = on ? "🖥 Exit 1998" : "🖥 1998 Retro";
  localStorage.setItem("nexus2-retro", on ? "1" : "");
}
$("#retroBtn").onclick = () => applyRetro(!document.body.classList.contains("retro-1998"));
if (localStorage.getItem("nexus2-retro")) applyRetro(true);
const DAILY_TIPS = [
  "“The best way to predict the future is to invent it.” — Alan Kay",
  "Tech tip: press / anywhere to jump into search.",
  "“Simplicity is the soul of efficiency.” — Austin Freeman",
  "Tech tip: try !yt, !wiki or /vault in the search bar.",
  "“Stay hungry, stay foolish.” — Stewart Brand",
  "Tech tip: type 100 usd to inr for a live conversion.",
  "“Programs must be written for people to read.” — Harold Abelson",
  "Tech tip: type timer 5m for an instant countdown.",
  "“The only way to do great work is to love what you do.” — Steve Jobs",
  "Tech tip: g then m opens Media, g then a opens Nexus AI.",
  "“Knowledge speaks, but wisdom listens.” — Jimi Hendrix",
  "Tech tip: type define serendipity for an instant definition.",
  "“Make it simple, but significant.” — Don Draper",
  "Tech tip: Split screen keeps a mini app beside your search."
];
let greetingName = "";
function updateGreeting() {
  const now = new Date(), h = now.getHours();
  const ctx = typeof greetingContext === "function" ? greetingContext(h) : { greeting: "Hello", placeholder: "Search Nexus or type a URL" };
  const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
  $("#dailyQuote").textContent = DAILY_TIPS[dayOfYear % DAILY_TIPS.length];
  $("#greeting").textContent = ctx.greeting + (greetingName ? ", " + greetingName : "") + " 👋";
  $("#q").placeholder = "Search Nexus";
}
(function greeting() {
  updateGreeting();
  fetch("/api/me").then((r) => r.json()).then((d) => {
    if (d.name) greetingName = d.name;
    updateGreeting();
  }).catch(() => {});
})();

/* ============================================================
   Nexus OS mega-pack: palette, ticker, mini-apps, customization
   (browser-limited features intentionally omitted)
   ============================================================ */
function nxSettings() { try { return JSON.parse(localStorage.getItem("nexus2-settings") || "{}"); } catch { return {}; } }
function setNxSetting(k, v) { const s = nxSettings(); s[k] = v; localStorage.setItem("nexus2-settings", JSON.stringify(s)); }
function store(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key) || "null"); return v ?? fallback; } catch { return fallback; } }
function saveStore(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }
function copyText(t, btn) {
  navigator.clipboard?.writeText(t).then(() => { if (btn) { const old = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => btn.textContent = old, 900); } }).catch(() => {});
}
function uiSound(freq = 660) { if (nxSettings().sounds) beep(freq, 0.07); }

/* ---- market ticker + system bar + streak/achievements ---- */
async function loadTicker() {
  try {
    const r = await fetch("/api/stocks?symbols=NVDA.US,KLAC.US,AMD.US,AAPL.US,TSLA.US,MSFT.US");
    const d = await r.json();
    const parts = (d.stocks || []).filter((s) => !s.error).map((s) =>
      `<span class="ticker-item">${esc(s.symbol.replace(".US", ""))} <strong>$${s.price}</strong> <span class="${s.change >= 0 ? "ok" : "err"}">${s.change >= 0 ? "▲" : "▼"} ${Math.abs(s.changePct)}%</span></span>`);
    const sports = ["⚽ Sports scores", "🏀 NBA", "🏈 NFL", "🎾 Tennis"].map((t) =>
      `<button type="button" class="ticker-sport" data-ticker-search="${esc(t.replace(/^\S+\s/, ""))} scores today">${t}</button>`);
    const html = [...parts, ...sports].join('<span class="ticker-sep">•</span>');
    $("#tickerTrack").innerHTML = html + '<span class="ticker-sep">•</span>' + html;
  } catch { $("#tickerTrack").textContent = "Markets unavailable right now."; }
}
$("#tickerTrack").addEventListener("click", (e) => {
  const b = e.target.closest("[data-ticker-search]"); if (!b) return;
  $("#q").value = b.dataset.tickerSearch; $("#type").value = "web"; $("#searchForm").requestSubmit(); scrollToId("#search");
});
loadTicker(); setInterval(loadTicker, 5 * 60000);
function tickSystemBar() {
  const now = new Date();
  $("#sysClock").textContent = now.toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  $("#sysOnline").textContent = navigator.onLine ? "🟢 Online" : "🔴 Offline";
}
tickSystemBar(); setInterval(tickSystemBar, 30000);
addEventListener("online", tickSystemBar); addEventListener("offline", tickSystemBar);
(function streak() {
  const today = new Date().toDateString();
  const s = store("nexus2-streak", { last: "", days: 0, visits: 0, badges: [] });
  if (s.last !== today) {
    const yesterday = new Date(Date.now() - 864e5).toDateString();
    s.days = s.last === yesterday ? s.days + 1 : 1;
    s.last = today;
  }
  s.visits += 1;
  const hour = new Date().getHours();
  const award = (name) => { if (!s.badges.includes(name)) s.badges.push(name); };
  if (hour >= 0 && hour < 5) award("🦉 Night Owl");
  if (s.visits >= 25) award("⚡ Power User");
  if (s.days >= 3) award("🔥 3-Day Streak");
  if (s.days >= 7) award("👑 Week Warrior");
  saveStore("nexus2-streak", s);
  $("#sysStreak").textContent = `🔥 ${s.days}-day streak${s.badges.length ? " · " + s.badges[s.badges.length - 1] : ""}`;
})();

/* ---- search chips, modifiers, trending, AI summary ---- */
let searchChip = "all";
document.querySelectorAll("[data-search-chip]").forEach((chip) => chip.onclick = () => {
  searchChip = chip.dataset.searchChip;
  document.querySelectorAll("[data-search-chip]").forEach((c) => c.classList.toggle("active", c === chip));
  const q = $("#q").value.trim();
  if (!q) { $("#q").focus(); return; }
  if (searchChip === "code") { setSearchTab("all"); $("#q").value = q + " github code"; $("#searchForm").requestSubmit(); }
  else { setSearchTab(searchChip === "all" ? "all" : searchChip); $("#searchForm").requestSubmit(); }
});
function applySearchModifiers(q) {
  let out = q;
  if ($("#modPdf")?.checked) out += " filetype:pdf";
  if ($("#modReddit")?.checked) out += " site:reddit.com";
  if ($("#modDay")?.checked) out += " " + new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return out;
}
const TRENDING = ["NVDA stock", "AI news", "best movies", "weather tomorrow", "space launch", "new games", "AMD stock", "tech deals"];
$("#trendingPills").innerHTML = TRENDING.map((t) => `<button type="button" class="bang-chip" data-trending="${esc(t)}">${esc(t)}</button>`).join(" ");
$("#trendingPills").addEventListener("click", (e) => {
  const b = e.target.closest("[data-trending]"); if (!b) return;
  $("#q").value = b.dataset.trending; $("#searchForm").requestSubmit();
});
$("#aiSummaryToggle").checked = !!nxSettings().aiSummary;
$("#aiSummaryToggle").onchange = () => setNxSetting("aiSummary", $("#aiSummaryToggle").checked);
$("#searchForm").addEventListener("submit", async () => {
  const q = $("#q").value.trim();
  const card = $("#aiSummaryCard");
  card.hidden = true; return; /* AI Overview is now at the top of the results themselves */
  if (!$("#aiSummaryToggle").checked || !q || /^[!/]/.test(q)) { card.hidden = true; return; }
  card.hidden = false;
  card.innerHTML = `<div class="instant-head"><strong>✨ AI Overview</strong></div><div class="instant-body">Thinking…</div>`;
  try {
    const r = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: `Give a short AI overview of "${q}" as 3-5 bullet points starting with "• ". Be accurate; say if unsure.` }] }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || "AI not configured."); }
    const raw = await r.text();
    const text = raw.split("\n").map((line) => { try { return JSON.parse(line).content || ""; } catch { return ""; } }).join("").trim();
    card.innerHTML = `<div class="instant-head"><strong>✨ AI Overview</strong><button type="button" class="media-remove" onclick="document.querySelector('#aiSummaryCard').hidden=true" aria-label="Close AI overview">×</button></div>
      <div class="instant-body">${esc(text || "No summary returned.").replace(/\n/g, "<br>")}</div>`;
  } catch (err) {
    card.innerHTML = `<div class="instant-head"><strong>✨ AI Overview</strong></div><div class="instant-body muted">${esc(err.message)} Search results below still work.</div>`;
  }
});

/* ---- smart triggers (password/uuid/json/base64/crypto/ping/snippets) ---- */
function snippets() { return store("nexus2-snippets", { email: "", address: "", sig: "Sent from Nexus" }); }
let smartTimer = null;
$("#q").addEventListener("input", () => {
  clearTimeout(smartTimer);
  const q = $("#q").value.trim(), lower = q.toLowerCase();
  smartTimer = setTimeout(async () => {
    if (lower === "password" || lower === "generate password") {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*";
      const bytes = crypto.getRandomValues(new Uint8Array(20));
      const pw = [...bytes].map((b) => chars[b % chars.length]).join("");
      showInstant("Password generator", `<strong style="word-break:break-all">${esc(pw)}</strong><br><button class="btn ghost" type="button" id="smartCopy">Copy password</button> <span class="muted small">Generated locally, never sent anywhere.</span>`);
      $("#smartCopy").onclick = (e) => copyText(pw, e.target);
      return;
    }
    if (lower === "uuid") {
      const id = crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16); });
      showInstant("UUID generator", `<strong style="word-break:break-all">${id}</strong><br><button class="btn ghost" type="button" id="smartCopy">Copy UUID</button>`);
      $("#smartCopy").onclick = (e) => copyText(id, e.target);
      return;
    }
    const snip = q.match(/^;(\w+)$/);
    if (snip && snippets()[snip[1].toLowerCase()] !== undefined) {
      const text = snippets()[snip[1].toLowerCase()] || "(empty — set it in Nexus OS → Snippets)";
      showInstant("Snippet ;" + snip[1], `<strong>${esc(text)}</strong><br><button class="btn ghost" type="button" id="smartCopy">Copy snippet</button>`);
      $("#smartCopy").onclick = (e) => copyText(text, e.target);
      return;
    }
    if (/^json\s+/i.test(q) || /^\{[\s\S]*\}$/.test(q) || /^\[[\s\S]*\]$/.test(q)) {
      try {
        const parsed = JSON.parse(q.replace(/^json\s+/i, ""));
        const pretty = JSON.stringify(parsed, null, 2);
        showInstant("JSON formatter", `<pre class="smart-pre">${esc(pretty)}</pre><button class="btn ghost" type="button" id="smartCopy">Copy formatted</button>`);
        $("#smartCopy").onclick = (e) => copyText(pretty, e.target);
      } catch { showInstant("JSON formatter", "That JSON does not parse yet — keep typing."); }
      return;
    }
    const b64 = q.match(/^base64\s+(encode|decode)\s+([\s\S]+)$/i);
    if (b64) {
      try {
        const out = b64[1].toLowerCase() === "encode"
          ? btoa(String.fromCharCode(...new TextEncoder().encode(b64[2])))
          : new TextDecoder().decode(Uint8Array.from(atob(b64[2].trim()), (c) => c.charCodeAt(0)));
        showInstant("Base64 " + b64[1].toLowerCase(), `<strong style="word-break:break-all">${esc(out)}</strong><br><button class="btn ghost" type="button" id="smartCopy">Copy</button>`);
        $("#smartCopy").onclick = (e) => copyText(out, e.target);
      } catch { showInstant("Base64", "Could not " + b64[1].toLowerCase() + " that."); }
      return;
    }
    const cryptoM = lower.match(/^(btc|bitcoin|eth|ethereum|sol|doge)\s*(price)?$/);
    if (cryptoM) {
      const ids = { btc: "bitcoin", bitcoin: "bitcoin", eth: "ethereum", ethereum: "ethereum", sol: "solana", doge: "dogecoin" };
      const id = ids[cryptoM[1]];
      showInstant("Crypto", "Checking " + esc(id) + "…");
      try {
        const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd&include_24hr_change=true`);
        const d = await r.json();
        const row = d[id];
        if (!row) throw new Error("no data");
        showInstant("Crypto: " + id, `<strong>$${Number(row.usd).toLocaleString()}</strong> <span class="${row.usd_24h_change >= 0 ? "ok" : "err"}">${row.usd_24h_change >= 0 ? "▲" : "▼"} ${Math.abs(row.usd_24h_change).toFixed(2)}% (24h)</span> <span class="muted small">CoinGecko</span>`);
      } catch { showInstant("Crypto: " + id, `Price service unavailable. <a href="https://www.coingecko.com/en/coins/${esc(id)}">Open CoinGecko</a>`); }
      return;
    }
    const pingM = q.match(/^ping\s+(\S+)$/i);
    if (pingM) {
      let url = pingM[1]; if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      showInstant("Ping", "Pinging " + esc(url) + "…");
      const started = performance.now();
      try {
        await fetch(url, { mode: "no-cors", cache: "no-store" });
        showInstant("Ping: " + pingM[1], `<strong>🟢 Reachable</strong> in ${Math.round(performance.now() - started)} ms <span class="muted small">(approx. browser check)</span>`);
      } catch {
        showInstant("Ping: " + pingM[1], `<strong>🔴 No response</strong> after ${Math.round(performance.now() - started)} ms <span class="muted small">(site may block browser checks)</span>`);
      }
    }
  }, 350);
});

/* ---- Ctrl+K command palette ---- */
const COMMANDS = [
  ["🔍 Go to Search", () => { scrollToId("#search"); $("#q").focus(); }],
  ["▶ Go to Media", () => scrollToId("#media")],
  ["✦ Go to Nexus AI", () => scrollToId("#ai")],
  ["🛠 Open Tools", () => location.href = "/tools"],
  ["🏎 Play Racing", () => location.href = "/game"],
  ["☀ Dashboard / Weather / Stocks", () => scrollToId("#dashboard")],
  ["📰 Discover feed", () => scrollToId("#discover")],
  ["🔐 Open Vault", () => openVault()],
  ["🧰 Nexus OS tools", () => openOs()],
  ["◧ Toggle split screen", () => setSplit($("#splitPane").hidden)],
  ["🔖 Reading list", () => { $("#readingDrawer").hidden = false; renderReading(); }],
  ["🍅 Pomodoro", () => { $("#pomoWidget").hidden = false; pomoDraw(); }],
  ["📝 Scratchpad", () => toggleScratch()],
  ["🕐 Clock widget", () => { $("#clockWidget").hidden = !$("#clockWidget").hidden; }],
  ["🎨 Whiteboard", () => openWhiteboard()],
  ["🗂 Tab bar browser", () => openTabBar()],
  ["⌨ Terminal", () => openTerminal()],
  ["🎯 Focus mode", () => setFocus(!document.body.classList.contains("focus-mode"))],
  ["🌙 Dark mode", () => { setNxSetting("autoTheme", false); localStorage.setItem("nexus2-theme", "dark"); applyLook(); }],
  ["☀ Light mode", () => { setNxSetting("autoTheme", false); localStorage.setItem("nexus2-theme", "light"); applyLook(); }],
  ["🖥 1998 Retro mode", () => applyRetro(!document.body.classList.contains("retro-1998"))],
  ["🎲 Next doodle", () => nextDoodle()],
  ["❓ Help / shortcuts", () => openModal("#helpModal")],
  ["🍂 Particles: Auto by date", () => setSeasonalParticles("auto")],
  ["🚫 Particles: Off", () => setSeasonalParticles("off")],
  ["❄ Particles: Snow", () => setSeasonalParticles("snow")],
  ["🍂 Particles: Autumn leaves", () => setSeasonalParticles("leaves")],
  ["🌸 Particles: Cherry blossoms", () => setSeasonalParticles("blossoms")],
  ["🎆 Particles: Fireworks", () => setSeasonalParticles("fireworks")],
  ["💗 Particles: Hearts", () => setSeasonalParticles("hearts")],
  ["🌧 Particles: Rain", () => setSeasonalParticles("rain")],
  ["🎉 Confetti burst", () => runHolidayEgg("confetti")],
  ["🎃 Spooky mode", () => runHolidayEgg("spooky")],
  ["🌓 Toggle auto ambient theme", () => { setNxSetting("autoTheme", nxSettings().autoTheme === false); applyAutoTheme(); }],
  ["🌴 Toggle weekend mode", () => toggleWeekendMode()],
  ["📈 Market status", () => showMarketStatus()],
  ["🎉 Holiday countdown", () => showHolidayInfo()],
  ["📅 Today / special day", () => showTodayInfo()],
  ["🥧 Pi Day math game", () => piDayGame()],
  ["🚀 May the 4th sci-fi font", () => document.body.classList.toggle("sci-fi-font")],
  ["🚪 Sign out", () => $("#logout").click()]
];
let paletteIndex = 0, paletteItems = [];
function renderPalette(filter = "") {
  const needle = filter.toLowerCase();
  const secretsUnlocked = (() => { try { return !!JSON.parse(localStorage.getItem("nexus2-secrets-unlocked") || "false"); } catch { return false; } })();
  const quantumCommands = (window.NexusQuantumFeatures || []).filter((f) => secretsUnlocked || !f.secret).map((f) => [
    `${f.icon} Quantum: ${f.name}`,
    () => { scrollToId("#quantum"); if (window.NexusQuantum) NexusQuantum.open(f.id); },
  ]);
  const allCommands = [
    ["⚛️ Quantum — 25006 tools", () => { scrollToId("#quantum"); if (window.loadQuantum) loadQuantum(); }],
    ...COMMANDS,
    ...quantumCommands,
  ];
  paletteItems = allCommands.filter(([name]) => {
    if (!needle) return true;
    let i = 0;
    for (const ch of name.toLowerCase()) if (ch === needle[i]) i++;
    return i >= needle.length;
  });
  paletteIndex = Math.min(paletteIndex, Math.max(0, paletteItems.length - 1));
  $("#paletteList").innerHTML = paletteItems.map(([name], i) =>
    `<button type="button" role="option" class="palette-item${i === paletteIndex ? " active" : ""}" data-palette="${i}">${esc(name)}</button>`).join("")
    || '<p class="muted small">No matching command.</p>';
}
function openPalette() {
  $("#paletteModal").hidden = false;
  $("#paletteInput").value = "";
  paletteIndex = 0;
  renderPalette();
  if (window.loadQuantum && !window.NexusQuantum) loadQuantum().then(() => renderPalette($("#paletteInput").value));
  setTimeout(() => $("#paletteInput").focus(), 30);
}
function closePalette() { $("#paletteModal").hidden = true; }
$("#paletteBtn").onclick = openPalette;
$("#paletteModal").addEventListener("click", (e) => { if (e.target === $("#paletteModal")) closePalette(); });
$("#paletteInput").addEventListener("input", () => { paletteIndex = 0; renderPalette($("#paletteInput").value.trim()); });
$("#paletteInput").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    paletteIndex = e.key === "ArrowDown" ? Math.min(paletteIndex + 1, paletteItems.length - 1) : Math.max(paletteIndex - 1, 0);
    renderPalette($("#paletteInput").value.trim());
  } else if (e.key === "Enter" && paletteItems[paletteIndex]) {
    closePalette(); paletteItems[paletteIndex][1]();
  } else if (e.key === "Escape") closePalette();
});
$("#paletteList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-palette]"); if (!b) return;
  closePalette(); paletteItems[Number(b.dataset.palette)][1]();
});

/* ---- Local QR generator (byte mode, EC level M, versions 1-8; no external API) ---- */
const QR_TABLE = [null,
  { total: 26, ec: 10, blocks: 1, align: [] },
  { total: 44, ec: 16, blocks: 1, align: [6, 18] },
  { total: 70, ec: 26, blocks: 1, align: [6, 22] },
  { total: 100, ec: 18, blocks: 2, align: [6, 26] },
  { total: 134, ec: 24, blocks: 2, align: [6, 30] },
  { total: 172, ec: 16, blocks: 4, align: [6, 34] },
  { total: 196, ec: 18, blocks: 4, align: [6, 22, 38] },
  { total: 242, ec: 22, blocks: 4, align: [6, 24, 42] }];
function qrGfTables() {
  const exp = new Array(512), log = new Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  return { exp, log };
}
function qrRsDivisor(degree, gf) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gf.exp[gf.log[result[j]] + gf.log[root]] || 0;
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gf.exp[gf.log[root] + gf.log[2]];
  }
  return result;
}
function qrRsRemainder(data, divisor, gf) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= factor && coef ? gf.exp[gf.log[factor] + gf.log[coef]] : 0;
    });
  }
  return result;
}
function qrEncode(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let version = 0, dataCw = 0;
  for (let v = 1; v <= 8; v++) {
    const t = QR_TABLE[v];
    dataCw = t.total - t.ec * t.blocks;
    if (bytes.length + 2 <= dataCw) { version = v; break; }
  }
  if (!version) throw new Error("Text too long for local QR (max about 150 characters).");
  const table = QR_TABLE[version];
  const bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(0b0100, 4); push(bytes.length, 8);
  bytes.forEach((b) => push(b, 8));
  const capacity = dataCw * 8;
  push(0, Math.min(4, capacity - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  for (let pad = 0xec; data.length < dataCw; pad ^= 0xec ^ 0x11) data.push(pad);
  const gf = qrGfTables();
  const divisor = qrRsDivisor(table.ec, gf);
  const shortLen = Math.floor(dataCw / table.blocks);
  const longCount = dataCw % table.blocks;
  const blocks = [];
  let offset = 0;
  for (let i = 0; i < table.blocks; i++) {
    const len = shortLen + (i >= table.blocks - longCount ? 1 : 0);
    const block = data.slice(offset, offset + len);
    offset += len;
    blocks.push({ data: block, ec: qrRsRemainder(block, divisor, gf) });
  }
  const finalBytes = [];
  const maxLen = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxLen; i++) blocks.forEach((b) => { if (i < b.data.length) finalBytes.push(b.data[i]); });
  for (let i = 0; i < table.ec; i++) blocks.forEach((b) => finalBytes.push(b.ec[i]));
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (x, y, v) => { if (x >= 0 && x < size && y >= 0 && y < size) modules[y][x] = v; };
  for (let i = 0; i < size; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  table.align.forEach((cy) => table.align.forEach((cx) => {
    const corner = (cx === table.align[0] && cy === table.align[0]) ||
      (cx === table.align[0] && cy === table.align[table.align.length - 1]) ||
      (cx === table.align[table.align.length - 1] && cy === table.align[0]);
    if (corner && table.align.length > 1) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  for (let i = 0; i < 9; i++) { if (modules[8][i] === null) set(i, 8, false); if (modules[i][8] === null) set(8, i, false); }
  for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
  set(8, size - 8, true);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const vbits = version << 12 | (rem & 0xfff);
    for (let i = 0; i < 18; i++) {
      const bit = ((vbits >>> i) & 1) === 1;
      set(size - 11 + i % 3, Math.floor(i / 3), bit);
      set(Math.floor(i / 3), size - 11 + i % 3, bit);
    }
  }
  const dataBits = [];
  finalBytes.forEach((b) => { for (let i = 7; i >= 0; i--) dataBits.push((b >>> i) & 1); });
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (modules[y][x] === null) {
          let bit = bitIndex < dataBits.length ? dataBits[bitIndex++] : 0;
          if ((x + y) % 2 === 0) bit ^= 1;
          modules[y][x] = bit === 1;
        }
      }
    }
  }
  const formatData = (0b00 << 3) | 0;
  let rem = formatData;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const formatBits = ((formatData << 10) | (rem & 0x3ff)) ^ 0x5412;
  const getBit = (i) => ((formatBits >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, getBit(i));
  set(8, 7, getBit(6)); set(8, 8, getBit(7)); set(7, 8, getBit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, getBit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, getBit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, getBit(i));
  set(8, size - 8, true);
  return modules.map((row) => row.map((v) => !!v));
}
function drawQr(canvas, text) {
  const modules = qrEncode(text);
  const size = modules.length, quiet = 4, scale = Math.max(4, Math.floor(320 / (size + quiet * 2)));
  canvas.width = (size + quiet * 2) * scale;
  canvas.height = canvas.width;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  modules.forEach((row, y) => row.forEach((v, x) => { if (v) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale); }));
}

/* ---- Nexus OS drawer: mini-apps, settings, customization ---- */
const OS_TOOLS = [
  ["qr", "🔳 QR code"], ["arcade", "🕹 Arcade"], ["knowledge", "🧠 Knowledge"],
  ["zen", "🎨 Pixel / Zen pad"], ["wallpaper", "🌌 Live wallpaper"], ["layouts", "🧩 Layouts"],
  ["routines", "🌅 Routines"], ["speeddial", "🚀 Speed dial"], ["sandbox", "💻 Code sandbox"],
  ["tasks", "✅ Tasks & habits"], ["history", "🕘 History pins"], ["image", "🖼 Image palette"],
  ["clipboard", "📋 Clipboard notes"], ["worldclock", "🌍 World clock"], ["synth", "🎹 Synth pad"],
  ["bangs", "⚡ Custom bangs"], ["snippets", "✂ Snippets"], ["engines", "🔎 Search engines"],
  ["backup", "💾 Backup profile"], ["settings", "⚙ Settings"], ["badges", "🏆 Achievements"],
  ["puzzle", "🧩 Daily puzzle"], ["destroyer", "👾 Page destroyer"]
];
function openOs(tool) {
  $("#osDrawer").hidden = false;
  $("#osGrid").innerHTML = OS_TOOLS.map(([id, name]) => `<button type="button" class="os-tool" data-os="${id}">${name}</button>`).join("");
  renderOsPanel(tool || "qr");
}
$("#osBtn").onclick = () => openOs();
$("#osClose").onclick = () => { $("#osDrawer").hidden = true; };
$("#osGrid").addEventListener("click", (e) => {
  const b = e.target.closest("[data-os]"); if (b) { uiSound(); renderOsPanel(b.dataset.os); }
});
function osPanel(html) { $("#osPanel").innerHTML = html; }
function renderOsPanel(tool) {
  document.querySelectorAll(".os-tool").forEach((b) => b.classList.toggle("active", b.dataset.os === tool));
  if (tool === "qr") {
    osPanel(`<h3>QR generator (local)</h3>
      <div class="row"><input id="osQrText" placeholder="Text or URL"><button class="btn ghost" id="osQrBtn" type="button">Make QR</button></div>
      <canvas id="osQrCanvas" style="margin-top:12px;max-width:100%"></canvas>
      <p id="osQrMsg" class="small muted">Generated in your browser — nothing is sent to a QR service.</p>
      <button class="btn ghost" id="osQrDownload" type="button">Download PNG</button>`);
    const make = () => {
      try { drawQr($("#osQrCanvas"), $("#osQrText").value.trim() || "Nexus"); $("#osQrMsg").textContent = "Scan it with a phone camera."; }
      catch (err) { $("#osQrMsg").textContent = err.message; }
    };
    $("#osQrBtn").onclick = make;
    $("#osQrText").value = location.origin;
    make();
    $("#osQrDownload").onclick = () => downloadCanvas($("#osQrCanvas"), "nexus-qr.png");
  } else if (tool === "arcade") {
    osPanel(`<h3>Retro arcade & soundboard</h3>
      <div class="row" id="soundboard">
        ${[["coin", 988], ["jump", 520], ["laser", 1400], ["boom", 90], ["power", 784], ["blip", 660]].map(([n, f]) => `<button class="btn ghost" type="button" data-sound="${f}">${n}</button>`).join("")}
      </div>
      <h4>ASCII art</h4>
      <div class="row"><input id="asciiIn" placeholder="Type a word"><button class="btn ghost" id="asciiBtn" type="button">Make ASCII</button></div>
      <pre id="asciiOut" class="smart-pre"></pre>
      <h4>Reaction game (60s)</h4>
      <p class="small muted">Click Start, wait for green, click as fast as you can.</p>
      <button class="btn" id="reactionBtn" type="button" style="width:100%;min-height:90px">Start</button>
      <p id="reactionMsg" class="small muted"></p>`);
    $("#soundboard").addEventListener("click", (e) => { const b = e.target.closest("[data-sound]"); if (b) { beep(Number(b.dataset.sound), 0.18); setTimeout(() => beep(Number(b.dataset.sound) * 1.5, 0.15), 120); } });
    $("#asciiBtn").onclick = () => {
      const word = ($("#asciiIn").value.trim() || "NEXUS").toUpperCase().slice(0, 12);
      $("#asciiOut").textContent = word.split("").map((ch) => `  ${ch}  `).join("") + "\n" + word.split("").map(() => " ███ ").join("") + "\n" + word.split("").map(() => "█   █").join("") + "\n" + word.split("").map(() => "█████").join("");
    };
    let reactionState = "idle", reactionAt = 0, reactionTimer = null;
    $("#reactionBtn").onclick = (e) => {
      const btn = e.target;
      if (reactionState === "idle") {
        reactionState = "waiting"; btn.textContent = "Wait for green…"; btn.style.background = "#b3261e";
        reactionTimer = setTimeout(() => { reactionState = "go"; reactionAt = performance.now(); btn.textContent = "CLICK!"; btn.style.background = "#34a853"; }, 800 + Math.random() * 2500);
      } else if (reactionState === "waiting") {
        clearTimeout(reactionTimer); reactionState = "idle"; btn.textContent = "Too soon! Start again"; btn.style.background = "";
      } else {
        const ms = Math.round(performance.now() - reactionAt);
        reactionState = "idle"; btn.textContent = "Start"; btn.style.background = "";
        $("#reactionMsg").textContent = `Reaction time: ${ms} ms ${ms < 250 ? "⚡ Lightning!" : ms < 400 ? "👍 Fast!" : "🐢 Keep practicing!"}`;
      }
    };
  } else if (tool === "knowledge") {
    osPanel(`<h3>Random knowledge</h3><div id="knowledgeOut" class="muted">Loading…</div>
      <button class="btn ghost" id="knowledgeBtn" type="button" style="margin-top:10px">Another one</button>`);
    const load = async () => {
      $("#knowledgeOut").textContent = "Loading…";
      try {
        const r = await fetch("https://en.wikipedia.org/api/rest_v1/page/random/summary");
        const d = await r.json();
        $("#knowledgeOut").innerHTML = `<strong>${esc(d.title)}</strong><p>${esc(d.extract || "")}</p>
          <a href="${esc(directUrl(d.content_urls?.desktop?.page || "https://en.wikipedia.org"))}">Read on Wikipedia</a>`;
      } catch {
        const words = [["serendipity", "finding something good by accident"], ["petrichor", "the smell after rain"], ["sonder", "realizing every passerby has a vivid life"]];
        const w = words[Math.floor(Math.random() * words.length)];
        $("#knowledgeOut").innerHTML = `<strong>Word of the day: ${w[0]}</strong><p>${w[1]}</p>`;
      }
    };
    $("#knowledgeBtn").onclick = load; load();
  } else if (tool === "zen") {
    osPanel(`<h3>Pixel canvas / Zen doodle pad</h3>
      <canvas id="zenCanvas" width="420" height="300" class="zen-canvas"></canvas>
      <div class="row" style="margin-top:10px">
        <input type="color" id="zenColor" value="#34a853" style="width:52px;height:38px;padding:2px">
        <button class="btn ghost" id="zenClear" type="button">Clear</button>
        <button class="btn ghost" id="zenDownload" type="button">Download PNG</button>
      </div>`);
    makeDrawable($("#zenCanvas"), () => $("#zenColor").value, 10, true);
    $("#zenClear").onclick = () => { const c = $("#zenCanvas"); c.getContext("2d").clearRect(0, 0, c.width, c.height); };
    $("#zenDownload").onclick = () => downloadCanvas($("#zenCanvas"), "nexus-doodle.png");
  } else if (tool === "wallpaper") {
    const cur = nxSettings().wallpaper || "";
    osPanel(`<h3>Live wallpaper</h3>
      <div class="row">${[["", "Off"], ["rain", "🌧 Rain"], ["synthwave", "🌆 Synthwave"], ["fireplace", "🔥 Fireplace"]].map(([v, n]) =>
        `<button class="btn ghost" type="button" data-wallpaper="${v}" aria-pressed="${cur === v}">${n}</button>`).join("")}</div>
      <p class="small muted">Animated with CSS/canvas in your browser.</p>`);
    $("#osPanel").querySelectorAll("[data-wallpaper]").forEach((b) => b.onclick = () => { setNxSetting("wallpaper", b.dataset.wallpaper); applyWallpaper(); renderOsPanel("wallpaper"); });
  } else if (tool === "layouts") {
    osPanel(`<h3>Layout presets</h3>
      <div class="row">${[["minimalist", "Minimalist"], ["dashboard", "Dashboard"], ["command", "Command Center"]].map(([v, n]) =>
        `<button class="btn ghost" type="button" data-layout="${v}">${n}</button>`).join("")}</div>
      <p class="small muted">Minimalist = logo + search. Dashboard = widgets first. Command Center = everything + split screen.</p>`);
    $("#osPanel").querySelectorAll("[data-layout]").forEach((b) => b.onclick = () => applyLayout(b.dataset.layout));
  } else if (tool === "routines") {
    const routines = store("nexus2-routines", {
      Morning: ["https://news.google.com", "https://www.youtube.com"],
      Study: ["https://en.wikipedia.org", "https://github.com"]
    });
    osPanel(`<h3>Routine launchers</h3>
      ${Object.entries(routines).map(([name, urls]) => `<div class="row" style="margin-bottom:8px">
        <button class="btn" type="button" data-routine="${esc(name)}">▶ ${esc(name)}</button>
        <span class="small muted">${urls.length} sites · opens first inside Nexus</span></div>`).join("")}
      <div class="row"><input id="routineName" placeholder="Routine name"><input id="routineUrls" placeholder="URLs, comma separated">
      <button class="btn ghost" id="routineSave" type="button">Save routine</button></div>
      <p class="small muted">Routines open the first site in this tab.</p>`);
    $("#osPanel").querySelectorAll("[data-routine]").forEach((b) => b.onclick = () => {
      const urls = routines[b.dataset.routine] || []; if (urls[0]) openExternal(urls[0]);
    });
    $("#routineSave").onclick = () => {
      const name = $("#routineName").value.trim(); if (!name) return;
      routines[name] = $("#routineUrls").value.split(",").map((u) => u.trim()).filter(Boolean)
        .map((u) => /^https?:\/\//i.test(u) ? u : "https://" + u);
      saveStore("nexus2-routines", routines); renderOsPanel("routines");
    };
  } else if (tool === "speeddial") {
    const groups = store("nexus2-speeddial", { Favorites: getShortcuts(), Work: [{ name: "GitHub", url: "https://github.com" }, { name: "Render", url: "https://dashboard.render.com" }] });
    osPanel(`<h3>Speed dial</h3>` + Object.entries(groups).map(([group, items]) => `
      <h4>${esc(group)}</h4><div class="speeddial-grid">
      ${items.map((s) => { let host = ""; try { host = new URL(s.url).hostname; } catch {}
        return `<a class="speeddial-card" href="${esc(directUrl(s.url))}">
          <img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" alt="" loading="lazy"><span>${esc(s.name)}</span></a>`; }).join("")}
      </div>`).join("") + `
      <div class="row" style="margin-top:12px"><input id="dialGroup" placeholder="Folder"><input id="dialName" placeholder="Name">
      <input id="dialUrl" placeholder="https://…"><button class="btn ghost" id="dialAdd" type="button">Add</button></div>`);
    $("#dialAdd").onclick = () => {
      const group = $("#dialGroup").value.trim() || "Favorites";
      let url = $("#dialUrl").value.trim(); if (!url) return;
      if (!/^https?:\/\//i.test(url)) url = "https://" + url;
      groups[group] = [...(groups[group] || []), { name: $("#dialName").value.trim() || url, url }];
      saveStore("nexus2-speeddial", groups); renderOsPanel("speeddial");
    };
  } else if (tool === "sandbox") {
    osPanel(`<h3>HTML/JS live sandbox</h3>
      <textarea id="sandboxCode" rows="9" style="width:100%;box-sizing:border-box;font-family:monospace">${esc(store("nexus2-sandbox", "<h1>Hello Nexus</h1>\n<button onclick=\"this.textContent='Clicked!'\">Click me</button>"))}</textarea>
      <button class="btn" id="sandboxRun" type="button" style="margin:10px 0">▶ Run</button>
      <iframe id="sandboxFrame" title="Sandbox preview" sandbox="allow-scripts" style="width:100%;height:260px;border:1px solid var(--line);border-radius:14px;background:#fff"></iframe>`);
    const run = () => { saveStore("nexus2-sandbox", $("#sandboxCode").value); $("#sandboxFrame").srcdoc = $("#sandboxCode").value; };
    $("#sandboxRun").onclick = run; run();
  } else if (tool === "tasks") {
    const today = new Date().toDateString();
    let data = store("nexus2-tasks", { date: today, tasks: [], habits: {} });
    if (data.date !== today) { data = { date: today, tasks: data.tasks.filter((t) => !t.done), habits: {} }; saveStore("nexus2-tasks", data); }
    osPanel(`<h3>Tasks & habits <span class="small muted">(daily reset)</span></h3>
      <div class="row"><input id="taskIn" placeholder="New task"><button class="btn ghost" id="taskAdd" type="button">Add</button></div>
      <ul class="nx-vault-links">${data.tasks.map((t, i) => `<li><label><input type="checkbox" data-task="${i}" ${t.done ? "checked" : ""} style="width:auto"> ${esc(t.text)}</label>
        <button type="button" class="media-remove" data-task-remove="${i}">×</button></li>`).join("") || '<li class="muted small">No tasks today.</li>'}</ul>
      <h4>Habits</h4>
      ${["💧 Water", "🏃 Exercise", "📚 Read", "🧘 Meditate"].map((h) => `<label style="display:block;margin:6px 0">
        <input type="checkbox" data-habit="${esc(h)}" ${data.habits[h] ? "checked" : ""} style="width:auto"> ${h}</label>`).join("")}`);
    $("#taskAdd").onclick = () => { const text = $("#taskIn").value.trim(); if (!text) return; data.tasks.push({ text, done: false }); saveStore("nexus2-tasks", data); renderOsPanel("tasks"); };
    $("#osPanel").querySelectorAll("[data-task]").forEach((c) => c.onchange = () => { data.tasks[Number(c.dataset.task)].done = c.checked; saveStore("nexus2-tasks", data); });
    $("#osPanel").querySelectorAll("[data-task-remove]").forEach((b) => b.onclick = () => { data.tasks.splice(Number(b.dataset.taskRemove), 1); saveStore("nexus2-tasks", data); renderOsPanel("tasks"); });
    $("#osPanel").querySelectorAll("[data-habit]").forEach((c) => c.onchange = () => { data.habits[c.dataset.habit] = c.checked; saveStore("nexus2-tasks", data); });
  } else if (tool === "history") {
    const pinned = store("nexus2-pinned-searches", []);
    osPanel(`<h3>Search history</h3>
      <h4>📌 Pinned</h4><div class="row">${pinned.map((q, i) => `<span><button class="bang-chip" type="button" data-hist="${esc(q)}">${esc(q)}</button>
        <button type="button" class="media-remove" data-unpin="${i}">×</button></span>`).join("") || '<span class="muted small">None pinned.</span>'}</div>
      <h4>Recent</h4><ul class="nx-vault-links">${searchHistory().slice(0, 5).map((q) => `<li><button class="bang-chip" type="button" data-hist="${esc(q)}">${esc(q)}</button>
        <button type="button" class="g-doodle-next" data-pin="${esc(q)}">📌 Pin</button></li>`).join("") || '<li class="muted small">No searches yet.</li>'}</ul>`);
    $("#osPanel").querySelectorAll("[data-hist]").forEach((b) => b.onclick = () => { $("#q").value = b.dataset.hist; $("#searchForm").requestSubmit(); scrollToId("#search"); });
    $("#osPanel").querySelectorAll("[data-pin]").forEach((b) => b.onclick = () => { if (!pinned.includes(b.dataset.pin)) pinned.unshift(b.dataset.pin); saveStore("nexus2-pinned-searches", pinned.slice(0, 12)); renderOsPanel("history"); });
    $("#osPanel").querySelectorAll("[data-unpin]").forEach((b) => b.onclick = () => { pinned.splice(Number(b.dataset.unpin), 1); saveStore("nexus2-pinned-searches", pinned); renderOsPanel("history"); });
  } else if (tool === "image") {
    osPanel(`<h3>Image palette & converter</h3>
      <label class="btn ghost media-file-btn">Choose / drop image<input id="osImageFile" type="file" accept="image/*" hidden></label>
      <div id="osPalette" class="palette-row" style="margin-top:12px"></div>
      <canvas id="osImageCanvas" style="max-width:100%;margin-top:10px"></canvas>
      <div class="row" style="margin-top:10px">
        <select id="osImageFormat"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select>
        <button class="btn ghost" id="osImageDownload" type="button">Convert & download</button>
      </div>`);
    const handle = (file) => {
      if (!file) return;
      const img = new Image();
      img.onload = () => {
        const canvas = $("#osImageCanvas");
        const scale = Math.min(1, 520 / img.width);
        canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const counts = {};
        for (let i = 0; i < data.length; i += 16) {
          const key = [data[i], data[i + 1], data[i + 2]].map((v) => Math.round(v / 32) * 32).join(",");
          counts[key] = (counts[key] || 0) + 1;
        }
        $("#osPalette").innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([rgb]) => {
          const hex = "#" + rgb.split(",").map((v) => Math.min(255, Number(v)).toString(16).padStart(2, "0")).join("");
          return `<button type="button" class="palette-swatch" data-swatch="${hex}" title="${hex}" style="background:${hex}"></button>`;
        }).join("");
        $("#osPalette").querySelectorAll("[data-swatch]").forEach((b) => b.onclick = () => copyText(b.dataset.swatch, b));
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(file);
    };
    $("#osImageFile").addEventListener("change", (e) => handle(e.target.files[0]));
    $("#osPanel").addEventListener("dragover", (e) => e.preventDefault());
    $("#osPanel").addEventListener("drop", (e) => { e.preventDefault(); handle(e.dataTransfer.files[0]); });
    $("#osImageDownload").onclick = () => {
      const format = $("#osImageFormat").value;
      const a = document.createElement("a");
      a.href = $("#osImageCanvas").toDataURL(format, 0.92);
      a.download = "nexus-image." + format.split("/")[1].replace("jpeg", "jpg");
      a.click();
    };
  } else if (tool === "clipboard") {
    const items = store("nexus2-clipboard-notes", []);
    osPanel(`<h3>Clipboard notes</h3>
      <p class="small muted">Manual only — Nexus never captures your clipboard automatically. Paste or type below to save.</p>
      <div class="row"><input id="clipIn" placeholder="Paste text to save"><button class="btn ghost" id="clipAdd" type="button">Save</button></div>
      <ul class="nx-vault-links">${items.map((t, i) => `<li><span style="word-break:break-all">${esc(t)}</span>
        <span><button type="button" class="g-doodle-next" data-clip-copy="${i}">Copy</button>
        <button type="button" class="media-remove" data-clip-remove="${i}">×</button></span></li>`).join("") || '<li class="muted small">Nothing saved.</li>'}</ul>`);
    $("#clipAdd").onclick = () => { const t = $("#clipIn").value.trim(); if (!t) return; items.unshift(t); saveStore("nexus2-clipboard-notes", items.slice(0, 30)); renderOsPanel("clipboard"); };
    $("#osPanel").querySelectorAll("[data-clip-copy]").forEach((b) => b.onclick = () => copyText(items[Number(b.dataset.clipCopy)], b));
    $("#osPanel").querySelectorAll("[data-clip-remove]").forEach((b) => b.onclick = () => { items.splice(Number(b.dataset.clipRemove), 1); saveStore("nexus2-clipboard-notes", items); renderOsPanel("clipboard"); });
  } else if (tool === "worldclock") {
    const zones = [["New York", "America/New_York"], ["London", "Europe/London"], ["Mumbai", "Asia/Kolkata"], ["Tokyo", "Asia/Tokyo"], ["Sydney", "Australia/Sydney"], ["Los Angeles", "America/Los_Angeles"]];
    osPanel(`<h3>World clock</h3><div id="worldClockOut"></div>
      <h4>Convert a time</h4>
      <div class="row"><input id="tzTime" type="time" value="12:00">
      <select id="tzFrom">${zones.map(([n, z]) => `<option value="${z}">${n}</option>`).join("")}</select>
      <span>→</span>
      <select id="tzTo">${zones.map(([n, z]) => `<option value="${z}">${n}</option>`).join("")}</select>
      <button class="btn ghost" id="tzBtn" type="button">Convert</button></div>
      <p id="tzOut" class="muted"></p>`);
    const draw = () => {
      const el = $("#worldClockOut"); if (!el) return;
      el.innerHTML = zones.map(([name, zone]) => `<div class="world-row"><span>${name}</span><strong>${new Date().toLocaleTimeString([], { timeZone: zone, hour: "numeric", minute: "2-digit" })}</strong></div>`).join("");
    };
    draw();
    const iv = setInterval(() => { if (!$("#worldClockOut")) { clearInterval(iv); return; } draw(); }, 30000);
    $("#tzBtn").onclick = () => {
      const [h, m] = $("#tzTime").value.split(":").map(Number);
      const now = new Date();
      const guess = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), h, m));
      const fromParts = new Intl.DateTimeFormat("en-US", { timeZone: $("#tzFrom").value, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
      const get = (t) => Number(fromParts.find((p) => p.type === t).value);
      const offsetMs = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute")) - guess.getTime();
      const utc = new Date(guess.getTime() - offsetMs);
      $("#tzOut").textContent = `${$("#tzTime").value} in ${$("#tzFrom").selectedOptions[0].text} = ${utc.toLocaleTimeString([], { timeZone: $("#tzTo").value, hour: "numeric", minute: "2-digit" })} in ${$("#tzTo").selectedOptions[0].text}`;
    };
  } else if (tool === "synth") {
    const notes = [["C", 261.6], ["D", 293.7], ["E", 329.6], ["F", 349.2], ["G", 392], ["A", 440], ["B", 493.9], ["C′", 523.3]];
    osPanel(`<h3>Synth pad</h3><div class="synth-row">${notes.map(([n, f]) =>
      `<button type="button" class="synth-key" data-freq="${f}">${n}</button>`).join("")}</div>
      <p class="small muted">Keys A–K on your keyboard work too while this is open.</p>`);
    const play = (freq, el) => {
      try {
        const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = "triangle"; o.frequency.value = freq; f.type = "lowpass"; f.frequency.value = 1600;
        g.gain.setValueAtTime(0.22, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.1);
        o.connect(f).connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 1.15);
      } catch {}
      if (el) { el.classList.add("active"); setTimeout(() => el.classList.remove("active"), 220); }
    };
    $("#osPanel").querySelectorAll("[data-freq]").forEach((b) => b.onclick = () => play(Number(b.dataset.freq), b));
    $("#osPanel").dataset.synth = "1";
    renderOsPanel.synthPlay = play;
  } else if (tool === "bangs") {
    const custom = customBangs();
    osPanel(`<h3>Custom bangs</h3>
      <p class="small muted">Map a bang to a URL template with %s for the query. Example: <code>!tv</code> → <code>https://www.youtube.com/results?search_query=%s</code></p>
      <div class="row"><input id="bangName" placeholder="tv" style="flex:0 0 90px"><input id="bangUrl" placeholder="https://…%s">
      <button class="btn ghost" id="bangAdd" type="button">Add</button></div>
      <ul class="nx-vault-links">${Object.entries(custom).map(([name, url]) => `<li><span><code>!${esc(name)}</code> ${esc(url)}</span>
        <button type="button" class="media-remove" data-bang-remove="${esc(name)}">×</button></li>`).join("") || '<li class="muted small">No custom bangs yet.</li>'}</ul>`);
    $("#bangAdd").onclick = () => {
      const name = $("#bangName").value.trim().toLowerCase().replace(/^!/, "").replace(/\W/g, "");
      const url = $("#bangUrl").value.trim();
      if (!name || !url) return;
      custom[name] = /^https?:\/\//i.test(url) ? url : "https://" + url;
      saveStore("nexus2-custom-bangs", custom); renderOsPanel("bangs");
    };
    $("#osPanel").querySelectorAll("[data-bang-remove]").forEach((b) => b.onclick = () => { delete custom[b.dataset.bangRemove]; saveStore("nexus2-custom-bangs", custom); renderOsPanel("bangs"); });
  } else if (tool === "snippets") {
    const snips = snippets();
    osPanel(`<h3>Text expander snippets</h3>
      <p class="small muted">Type <code>;email</code> in search to get your saved snippet with a copy button.</p>
      ${Object.entries(snips).map(([name, text]) => `<div class="row" style="margin-bottom:8px">
        <code style="flex:0 0 90px">;${esc(name)}</code><input data-snippet="${esc(name)}" value="${esc(text)}" placeholder="Snippet text"></div>`).join("")}
      <div class="row"><input id="snippetName" placeholder="new trigger" style="flex:0 0 120px"><input id="snippetText" placeholder="Snippet text">
      <button class="btn ghost" id="snippetAdd" type="button">Add</button></div>
      <button class="btn" id="snippetSave" type="button" style="margin-top:10px">Save snippets</button>`);
    $("#snippetSave").onclick = () => {
      $("#osPanel").querySelectorAll("[data-snippet]").forEach((input) => { snips[input.dataset.snippet] = input.value; });
      saveStore("nexus2-snippets", snips); renderOsPanel("snippets");
    };
    $("#snippetAdd").onclick = () => {
      const name = $("#snippetName").value.trim().toLowerCase().replace(/^;/, "").replace(/\W/g, "");
      if (!name) return;
      snips[name] = $("#snippetText").value;
      saveStore("nexus2-snippets", snips); renderOsPanel("snippets");
    };
  } else if (tool === "engines") {
    const engines = customEngines();
    osPanel(`<h3>Custom search engines</h3>
      <p class="small muted">Add a site search as a bang. Use %s for the query.</p>
      <div class="row"><input id="engineName" placeholder="Name"><input id="engineBang" placeholder="bang" style="flex:0 0 90px">
      <input id="engineUrl" placeholder="https://site.com/search?q=%s"><button class="btn ghost" id="engineAdd" type="button">Add</button></div>
      <ul class="nx-vault-links">${engines.map((e, i) => `<li><span><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent((() => { try { return new URL(e.url).hostname; } catch { return ""; } })())}&sz=32" alt="" width="16"> ${esc(e.name)} <code>!${esc(e.bang)}</code></span>
        <button type="button" class="media-remove" data-engine-remove="${i}">×</button></li>`).join("") || '<li class="muted small">No custom engines yet.</li>'}</ul>`);
    $("#engineAdd").onclick = () => {
      const bang = $("#engineBang").value.trim().toLowerCase().replace(/^!/, "").replace(/\W/g, "");
      const url = $("#engineUrl").value.trim();
      if (!bang || !url) return;
      engines.push({ name: $("#engineName").value.trim() || bang, bang, url: /^https?:\/\//i.test(url) ? url : "https://" + url });
      saveStore("nexus2-engines", engines); renderOsPanel("engines");
    };
    $("#osPanel").querySelectorAll("[data-engine-remove]").forEach((b) => b.onclick = () => { engines.splice(Number(b.dataset.engineRemove), 1); saveStore("nexus2-engines", engines); renderOsPanel("engines"); });
  } else if (tool === "backup") {
    osPanel(`<h3>Profile backup</h3>
      <p class="small muted">Exports shortcuts, notes, theme, bangs, snippets, engines, reading list and settings as JSON. Vault contents are excluded.</p>
      <div class="row"><button class="btn" id="backupExport" type="button">⬇ Export profile</button>
      <label class="btn ghost media-file-btn">⬆ Import profile<input id="backupImport" type="file" accept="application/json" hidden></label></div>
      <p id="backupMsg" class="small muted"></p>`);
    const KEYS = ["nexus2-shortcuts", "nexus2-theme", "nexus2-accent", "nexus2-wall", "nexus2-custom-bangs", "nexus2-snippets", "nexus2-engines", "nexus2-reading", "nexus2-settings", "nexus2-speeddial", "nexus2-routines", "nexus2-pinned-searches", "nexus2-tasks"];
    $("#backupExport").onclick = () => {
      const profile = { app: "nexus-2.0", exportedAt: new Date().toISOString(), data: {} };
      KEYS.forEach((k) => { const v = localStorage.getItem(k); if (v !== null) profile.data[k] = v; });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" }));
      a.download = "nexus-profile.json"; a.click();
      URL.revokeObjectURL(a.href);
    };
    $("#backupImport").addEventListener("change", async (e) => {
      try {
        const profile = JSON.parse(await e.target.files[0].text());
        if (profile.app !== "nexus-2.0" || !profile.data) throw new Error("Not a Nexus profile file.");
        Object.entries(profile.data).forEach(([k, v]) => { if (KEYS.includes(k)) localStorage.setItem(k, v); });
        $("#backupMsg").textContent = "Imported! Reloading…";
        setTimeout(() => location.reload(), 700);
      } catch (err) { $("#backupMsg").textContent = err.message; }
    });
  } else if (tool === "settings") {
    const s = nxSettings();
    const toggle = (key, label) => `<label style="display:block;margin:10px 0">
      <input type="checkbox" data-setting="${key}" ${(["autoTheme","weekendMode","marketBadge","holidayPill"].includes(key) ? s[key] !== false : !!s[key]) ? "checked" : ""} style="width:auto"> ${label}</label>`;
    osPanel(`<h3>Settings</h3>
      ${toggle("particles", "✨ Click particle bursts")}
      ${toggle("sounds", "🔊 UI sound effects")}
      ${toggle("boot", "💾 Retro boot sequence on load")}
      ${toggle("autoTheme", "🌓 Dynamic time-of-day theme (auto)")}
      ${toggle("weekendMode", "🌴 Weekend mode (auto Sat/Sun)")}
      ${toggle("marketBadge", "📈 Market open/closed badge")}
      ${toggle("holidayPill", "🎉 Holiday countdown + Today pill")}
      <label style="display:block;margin:10px 0">🍂 Seasonal particles
        <select id="seasonalSel">
          ${[["auto","Auto by date"],["off","Off"],["snow","❄ Snow"],["leaves","🍂 Autumn leaves"],["blossoms","🌸 Cherry blossoms"],["fireworks","🎆 Fireworks"],["hearts","💗 Hearts"],["rain","🌧 Rain"]].map(([v,n]) =>
            `<option value="${v}" ${(s.seasonalParticles || "auto") === v ? "selected" : ""}>${n}</option>`).join("")}
        </select></label>
      <p class="small muted">Holidays, market holidays/early closes, seasons, market hours, weekends and special days are detected automatically by date.</p>
      ${toggle("cloaker", "🥸 Tab cloaker (panic button \` key)")}
      <label style="display:block;margin:10px 0">🖱 Custom cursor
        <select id="cursorSel">
          ${[["", "Default"], ["crosshair", "Crosshair"], ["pointer", "Pointer"], ["grab", "Grab"], ["cell", "Cell"]].map(([v, n]) =>
            `<option value="${v}" ${s.cursor === v ? "selected" : ""}>${n}</option>`).join("")}
        </select></label>
      <label style="display:block;margin:10px 0">💤 Screensaver (idle 2 min)
        <select id="screensaverSel">
          ${[["", "Off"], ["dvd", "DVD bounce"], ["matrix", "Matrix rain"], ["stars", "Starfield"]].map(([v, n]) =>
            `<option value="${v}" ${s.screensaver === v ? "selected" : ""}>${n}</option>`).join("")}
        </select></label>
      <label style="display:block;margin:10px 0">🎭 Logo animation
        <select id="logoAnimSel">
          ${[["", "Bounce"], ["crt", "CRT flicker"], ["neon", "Neon glow"]].map(([v, n]) =>
            `<option value="${v}" ${s.logoAnim === v ? "selected" : ""}>${n}</option>`).join("")}
        </select></label>
      <p class="small muted">Panic: press <code>\`</code> (backtick) or Esc twice to cloak the tab. Konami code ↑↑↓↓←→←→BA unlocks gold VIP theme.</p>`);
    $("#osPanel").querySelectorAll("[data-setting]").forEach((c) => c.onchange = () => {
      setNxSetting(c.dataset.setting, c.checked);
      if (c.dataset.setting === "autoTheme") applyAutoTheme();
      if (c.dataset.setting === "cloaker") applyCloaker();
      if (["weekendMode","marketBadge","holidayPill"].includes(c.dataset.setting) && typeof refreshAutoFeatures === "function") refreshAutoFeatures();
    });
    $("#cursorSel").onchange = () => { setNxSetting("cursor", $("#cursorSel").value); applyCursor(); };
    $("#screensaverSel").onchange = () => setNxSetting("screensaver", $("#screensaverSel").value);
    $("#logoAnimSel").onchange = () => { setNxSetting("logoAnim", $("#logoAnimSel").value); applyLogoAnim(); };
    $("#seasonalSel").onchange = () => { setNxSetting("seasonalParticles", $("#seasonalSel").value); if (typeof refreshAutoFeatures === "function") refreshAutoFeatures(); };
  } else if (tool === "badges") {
    const s = store("nexus2-streak", { days: 0, visits: 0, badges: [] });
    osPanel(`<h3>Achievements</h3>
      <p>🔥 Visit streak: <strong>${s.days} day${s.days === 1 ? "" : "s"}</strong> · Total visits: ${s.visits}</p>
      <div class="row">${(s.badges || []).map((b) => `<span class="bang-chip">${esc(b)}</span>`).join("") || '<span class="muted small">No badges yet — keep visiting!</span>'}</div>
      <p class="small muted">Badges: 🦉 Night Owl (visit after midnight) · ⚡ Power User (25 visits) · 🔥 3-Day Streak · 👑 Week Warrior · 🎮 Konami Master</p>`);
  } else if (tool === "puzzle") {
    const words = ["NEXUS", "ROCKET", "MONKEY", "GALAXY", "PUZZLE", "WIZARD", "CASTLE", "ORANGE", "PLANET", "GUITAR"];
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    const answer = words[dayOfYear % words.length];
    const state = store("nexus2-puzzle", {});
    const today = new Date().toDateString();
    const guesses = state.date === today ? state.guesses : [];
    osPanel(`<h3>Daily word puzzle</h3>
      <p class="small muted">Guess today's ${answer.length}-letter word. 🟩 right spot · 🟨 wrong spot · ⬛ not in word.</p>
      <div id="puzzleRows">${guesses.map((g) => puzzleRow(g, answer)).join("")}</div>
      <form id="puzzleForm" class="row" style="margin-top:10px">
        <input id="puzzleIn" maxlength="${answer.length}" placeholder="${answer.length} letters" style="text-transform:uppercase">
        <button class="btn ghost" type="submit">Guess</button></form>
      <p id="puzzleMsg" class="small muted">${guesses.includes(answer) ? "🎉 Solved today!" : guesses.length >= 6 ? "Out of guesses — answer was " + answer : ""}</p>`);
    $("#puzzleForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const guess = $("#puzzleIn").value.trim().toUpperCase();
      if (guess.length !== answer.length) { $("#puzzleMsg").textContent = `Needs ${answer.length} letters.`; return; }
      guesses.push(guess);
      saveStore("nexus2-puzzle", { date: today, guesses });
      renderOsPanel("puzzle");
    });
  } else if (tool === "destroyer") {
    osPanel(`<h3>Page destroyer</h3>
      <p class="small muted">Blast floating targets over the page. Esc exits. Nothing is really destroyed.</p>
      <button class="btn" id="destroyerStart" type="button">👾 Start destroyer</button>`);
    $("#destroyerStart").onclick = startDestroyer;
  }
}
function puzzleRow(guess, answer) {
  const cells = guess.split("").map((ch, i) => {
    const cls = ch === answer[i] ? "puzzle-green" : answer.includes(ch) ? "puzzle-yellow" : "puzzle-gray";
    return `<span class="puzzle-cell ${cls}">${esc(ch)}</span>`;
  }).join("");
  return `<div class="puzzle-row">${cells}</div>`;
}
function downloadCanvas(canvas, name) {
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = name; a.click();
}
function makeDrawable(canvas, colorFn, width = 4, pixel = false) {
  const ctx = canvas.getContext("2d");
  let drawing = false, last = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
  };
  canvas.addEventListener("pointerdown", (e) => { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const p = pos(e);
    ctx.strokeStyle = colorFn(); ctx.fillStyle = colorFn();
    ctx.lineWidth = width; ctx.lineCap = "round";
    if (pixel) ctx.fillRect(Math.floor(p.x / width) * width, Math.floor(p.y / width) * width, width, width);
    else { ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    last = p;
  });
  canvas.addEventListener("pointerup", () => { drawing = false; });
}

/* ---- floating scratchpad + clock (draggable) ---- */
function makeDraggable(widget) {
  const head = widget.querySelector("[data-drag]");
  if (!head) return;
  head.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const r = widget.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => {
      widget.style.left = Math.max(0, Math.min(innerWidth - 80, ev.clientX - dx)) + "px";
      widget.style.top = Math.max(0, Math.min(innerHeight - 60, ev.clientY - dy)) + "px";
      widget.style.right = "auto"; widget.style.bottom = "auto";
    };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  });
}
makeDraggable($("#scratchWidget")); makeDraggable($("#clockWidget"));
function toggleScratch() { $("#scratchWidget").hidden = !$("#scratchWidget").hidden; }
$("#scratchClose").onclick = () => { $("#scratchWidget").hidden = true; };
$("#scratchNote").value = localStorage.getItem("nexus2-scratch") || "";
$("#scratchNote").addEventListener("input", (e) => localStorage.setItem("nexus2-scratch", e.target.value));
$("#scratchMode").onclick = () => {
  const canvas = $("#scratchCanvas");
  canvas.hidden = !canvas.hidden;
  $("#scratchNote").hidden = !canvas.hidden;
};
makeDrawable($("#scratchCanvas"), () => "#fbbc05", 4);
$("#scratchClear").onclick = () => { const c = $("#scratchCanvas"); c.getContext("2d").clearRect(0, 0, c.width, c.height); };
$("#scratchDownload").onclick = () => downloadCanvas($("#scratchCanvas"), "nexus-scratch.png");
$("#clockClose").onclick = () => { $("#clockWidget").hidden = true; };
let clockSw = { start: 0, iv: null };
setInterval(() => {
  if ($("#clockWidget").hidden) return;
  const now = new Date();
  $("#clockTime").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
  $("#clockDate").textContent = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}, 500);
$("#clockStopwatch").onclick = (e) => {
  if (clockSw.iv) { clearInterval(clockSw.iv); clockSw.iv = null; e.target.textContent = "Stopwatch 00:00"; return; }
  clockSw.start = Date.now();
  clockSw.iv = setInterval(() => {
    const s = Math.floor((Date.now() - clockSw.start) / 1000);
    e.target.textContent = "⏱ " + String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0") + " (stop)";
  }, 250);
};

/* ---- whiteboard + sticky notes ---- */
function openWhiteboard() { $("#whiteboardModal").hidden = false; renderStickies(); }
document.querySelector("[data-close-whiteboard]").onclick = () => { $("#whiteboardModal").hidden = true; };
makeDrawable($("#boardCanvas"), () => $("#boardColor").value, 4);
$("#boardClear").onclick = () => { const c = $("#boardCanvas"); c.getContext("2d").clearRect(0, 0, c.width, c.height); };
function renderStickies() {
  const notes = store("nexus2-stickies", []);
  $("#stickyLayer").innerHTML = notes.map((n, i) =>
    `<div class="sticky-note" data-sticky="${i}" style="left:${n.x}px;top:${n.y}px;background:${esc(n.color)}">
       <button type="button" class="sticky-x" data-sticky-x="${i}">×</button>
       <textarea data-sticky-text="${i}" rows="4">${esc(n.text)}</textarea>
     </div>`).join("");
  $("#stickyLayer").querySelectorAll("[data-sticky-text]").forEach((t) => t.addEventListener("input", () => {
    notes[Number(t.dataset.stickyText)].text = t.value; saveStore("nexus2-stickies", notes);
  }));
  $("#stickyLayer").querySelectorAll("[data-sticky-x]").forEach((b) => b.onclick = () => {
    notes.splice(Number(b.dataset.stickyX), 1); saveStore("nexus2-stickies", notes); renderStickies();
  });
  $("#stickyLayer").querySelectorAll(".sticky-note").forEach((el) => {
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("textarea,button")) return;
      const stage = $("#boardStage").getBoundingClientRect();
      const dx = e.clientX - el.getBoundingClientRect().left, dy = e.clientY - el.getBoundingClientRect().top;
      const move = (ev) => {
        el.style.left = Math.max(0, ev.clientX - stage.left - dx) + "px";
        el.style.top = Math.max(0, ev.clientY - stage.top - dy) + "px";
      };
      const up = () => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        const i = Number(el.dataset.sticky);
        notes[i].x = parseInt(el.style.left); notes[i].y = parseInt(el.style.top);
        saveStore("nexus2-stickies", notes);
      };
      addEventListener("pointermove", move); addEventListener("pointerup", up);
    });
  });
}
$("#stickyAdd").onclick = () => {
  const notes = store("nexus2-stickies", []);
  const colors = ["#fff59d", "#a5d6a7", "#90caf9", "#f48fb1", "#ffcc80"];
  notes.push({ text: "New note", x: 30 + notes.length * 24, y: 30 + notes.length * 18, color: colors[notes.length % colors.length] });
  saveStore("nexus2-stickies", notes); renderStickies();
};

/* ---- tab bar browser-inside-browser ---- */
const TAB_APPS = [["notes", "📝 Notes"], ["calculator", "🧮 Calculator"], ["search", "🔍 Search"], ["media", "▶ Media"], ["tools", "🛠 Tools"]];
function openTabBar() {
  $("#tabBarModal").hidden = false;
  $("#tabBarTabs").innerHTML = TAB_APPS.map(([id, name]) => `<button type="button" class="tabbar-tab" data-tab="${id}">${name}</button>`).join("");
  renderTabApp("notes");
}
function renderTabApp(id) {
  document.querySelectorAll(".tabbar-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === id));
  const body = $("#tabBarBody");
  if (id === "notes") {
    body.innerHTML = `<textarea id="tabNote" rows="14" style="width:100%;box-sizing:border-box" placeholder="Notes…">${esc(localStorage.getItem("nexus2-tab-note") || "")}</textarea>`;
    $("#tabNote").addEventListener("input", (e) => localStorage.setItem("nexus2-tab-note", e.target.value));
  } else if (id === "calculator") {
    body.innerHTML = `<div class="row"><input id="tabCalcIn" placeholder="e.g. 25*48"><button class="btn ghost" id="tabCalcBtn" type="button">=</button></div><p id="tabCalcOut" class="instant-timer"></p>`;
    const run = () => { const r = tryCalculator($("#tabCalcIn").value.trim()); $("#tabCalcOut").innerHTML = r ? r.body : "Type a math expression."; };
    $("#tabCalcBtn").onclick = run;
    $("#tabCalcIn").addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  } else if (id === "search") {
    body.innerHTML = `<form id="tabSearchForm" class="row"><input id="tabSearchIn" placeholder="Search Nexus"><button class="btn">Search</button></form><div id="tabSearchOut" style="margin-top:12px"></div>`;
    $("#tabSearchForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("#tabSearchOut").textContent = "Searching…";
      try {
        const d = await api("/api/search", { q: $("#tabSearchIn").value.trim(), type: "web" });
        $("#tabSearchOut").innerHTML = d.results.map((r) => resultHtml(r, $("#tabSearchIn").value.trim())).join("");
      } catch (err) { $("#tabSearchOut").textContent = err.message; }
    });
  } else if (id === "media") {
    body.innerHTML = `<div class="row"><input id="tabMediaIn" placeholder="YouTube / MP4 / MP3 link"><button class="btn ghost" id="tabMediaBtn" type="button">Play</button></div>
      <div id="tabMediaStage" class="media-stage" style="margin-top:10px"></div>`;
    $("#tabMediaBtn").onclick = () => {
      const url = $("#tabMediaIn").value.trim(); if (!url) return;
      const kind = mediaKind(url);
      $("#tabMediaStage").innerHTML = kind === "youtube"
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId(url))}?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Tab media"></iframe>`
        : kind === "image" ? `<img src="${esc(url)}" alt="Tab media">`
        : `<video src="${esc(url)}" controls autoplay playsinline></video>`;
    };
  } else {
    body.innerHTML = `<iframe src="/tools" title="Nexus Tools" style="width:100%;height:60vh;border:1px solid var(--line);border-radius:14px"></iframe>`;
  }
}
$("#tabBarTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) renderTabApp(b.dataset.tab); });
document.querySelector("[data-close-tabbar]").onclick = () => { $("#tabBarModal").hidden = true; };

/* ---- retro terminal CLI ---- */
function openTerminal() { $("#terminalModal").hidden = false; setTimeout(() => $("#terminalIn").focus(), 30); }
document.querySelector("[data-close-terminal]").onclick = () => { $("#terminalModal").hidden = true; };
$("#terminalForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const raw = $("#terminalIn").value.trim();
  $("#terminalIn").value = "";
  const out = $("#terminalOut");
  const print = (html) => { out.innerHTML += `<div>${html}</div>`; out.scrollTop = 1e9; };
  print(`<span class="terminal-prompt">nexus&gt;</span> ${esc(raw)}`);
  const [cmd, ...rest] = raw.split(/\s+/);
  const arg = rest.join(" ");
  try {
    if (cmd === "help") print("Commands: open &lt;media|ai|tools|game|search&gt; · calc &lt;expr&gt; · weather &lt;city&gt; · search &lt;query&gt; · stock &lt;SYM&gt; · doodle · theme dark|light · clear · exit");
    else if (cmd === "clear") out.innerHTML = "";
    else if (cmd === "exit") $("#terminalModal").hidden = true;
    else if (cmd === "open") {
      if (arg === "tools") location.href = "/tools";
      else if (arg === "game") location.href = "/game";
      else { $("#terminalModal").hidden = true; scrollToId("#" + (arg || "search")); }
    } else if (cmd === "calc") {
      const r = tryCalculator(arg);
      print(r ? esc(r.body.replace(/<[^>]+>/g, "")) : "Bad expression.");
    } else if (cmd === "weather") {
      print("Checking weather…");
      const r = await fetch("/api/weather?q=" + encodeURIComponent(arg));
      const d = await r.json();
      print(r.ok ? `${esc(d.place)}: ${d.current.temperature_2m}°C, humidity ${d.current.relative_humidity_2m}%` : esc(d.error || "Failed"));
    } else if (cmd === "stock") {
      const sym = (arg || "NVDA").toUpperCase();
      const r = await fetch("/api/stocks?symbols=" + encodeURIComponent(sym.includes(".") ? sym : sym + ".US"));
      const d = await r.json();
      const s = d.stocks?.[0];
      print(s && !s.error ? `${esc(s.symbol)} $${s.price} (${s.changePct}%)` : "No data.");
    } else if (cmd === "search") {
      $("#terminalModal").hidden = true;
      $("#q").value = arg; $("#searchForm").requestSubmit(); scrollToId("#search");
    } else if (cmd === "doodle") { nextDoodle(); print("Doodle changed."); }
    else if (cmd === "theme") { localStorage.setItem("nexus2-theme", arg === "light" ? "light" : "dark"); applyLook(); print("Theme: " + arg); }
    else if (raw) print(`Unknown command: ${esc(cmd)} — type help`);
  } catch (err) { print("Error: " + esc(err.message)); }
});

/* ---- focus mode, layouts, live wallpaper ---- */
function setFocus(on) {
  document.body.classList.toggle("focus-mode", on);
  $("#focusBtn").setAttribute("aria-pressed", String(on));
  if (on) scrollToId("#search");
}
$("#focusBtn").onclick = () => setFocus(!document.body.classList.contains("focus-mode"));
function applyLayout(layout) {
  setNxSetting("layout", layout);
  document.body.classList.remove("layout-minimalist", "layout-dashboard", "layout-command");
  document.body.classList.add("layout-" + layout);
  if (layout === "minimalist") setFocus(true);
  else setFocus(false);
  if (layout === "dashboard") scrollToId("#dashboard");
  if (layout === "command") { openOs(); setSplit(true); }
}
let wallpaperCanvas = null, wallpaperAnim = null;
function applyWallpaper() {
  const kind = nxSettings().wallpaper || "";
  cancelAnimationFrame(wallpaperAnim);
  if (wallpaperCanvas) { wallpaperCanvas.remove(); wallpaperCanvas = null; }
  document.body.classList.remove("wallpaper-fireplace");
  if (!kind) return;
  if (kind === "fireplace") { document.body.classList.add("wallpaper-fireplace"); return; }
  wallpaperCanvas = document.createElement("canvas");
  wallpaperCanvas.className = "wallpaper-canvas";
  document.body.prepend(wallpaperCanvas);
  const ctx = wallpaperCanvas.getContext("2d");
  const resize = () => { wallpaperCanvas.width = innerWidth; wallpaperCanvas.height = innerHeight; };
  resize();
  const drops = Array.from({ length: 130 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, v: 9 + Math.random() * 14 }));
  let t = 0;
  const draw = () => {
    if (!wallpaperCanvas) return;
    t += 0.016;
    ctx.clearRect(0, 0, wallpaperCanvas.width, wallpaperCanvas.height);
    if (kind === "rain") {
      ctx.strokeStyle = "rgba(140,190,255,.45)"; ctx.lineWidth = 1.4; ctx.beginPath();
      drops.forEach((d) => { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + 16); d.y += d.v; if (d.y > innerHeight) { d.y = -20; d.x = Math.random() * innerWidth; } });
      ctx.stroke();
    } else {
      const horizon = innerHeight * 0.62;
      const grad = ctx.createLinearGradient(0, 0, 0, horizon);
      grad.addColorStop(0, "rgba(43,10,80,.55)"); grad.addColorStop(1, "rgba(255,64,129,.35)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, innerWidth, horizon);
      ctx.strokeStyle = "rgba(0,229,255,.65)"; ctx.lineWidth = 1.6;
      for (let i = -12; i <= 12; i++) {
        ctx.beginPath();
        ctx.moveTo(innerWidth / 2 + i * 34, horizon);
        ctx.lineTo(innerWidth / 2 + i * innerWidth * 0.14, innerHeight);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const y = horizon + Math.pow((i + (t % 1)) / 12, 2) * (innerHeight - horizon);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(innerWidth, y); ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,196,0,.85)";
      ctx.beginPath(); ctx.arc(innerWidth / 2, horizon - 70, 52, 0, Math.PI * 2); ctx.fill();
    }
    wallpaperAnim = requestAnimationFrame(draw);
  };
  draw();
}
applyWallpaper();
if (nxSettings().layout) {
  document.body.classList.add("layout-" + nxSettings().layout);
  if (nxSettings().layout === "minimalist") setFocus(true);
}

/* ---- cursor, particles, cloaker/panic, auto theme, logo anim, boot ---- */
function applyCursor() { document.body.style.cursor = nxSettings().cursor || ""; }
applyCursor();
document.addEventListener("click", (e) => {
  uiSound(520);
  if (!nxSettings().particles) return;
  for (let i = 0; i < 14; i++) {
    const p = document.createElement("span");
    p.className = "click-particle";
    p.style.left = e.clientX + "px"; p.style.top = e.clientY + "px";
    p.style.background = ["#4285f4", "#ea4335", "#fbbc05", "#34a853"][i % 4];
    const angle = Math.random() * Math.PI * 2, dist = 34 + Math.random() * 56;
    p.style.setProperty("--dx", Math.cos(angle) * dist + "px");
    p.style.setProperty("--dy", Math.sin(angle) * dist + "px");
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 750);
  }
});
let originalTitle = document.title, cloaked = false;
function applyCloaker() {
  if (nxSettings().cloaker && !cloaked) {
    document.title = "Untitled document - Google Docs";
  } else if (!cloaked) document.title = originalTitle;
}
function setPanic(on) {
  cloaked = on;
  $("#panicScreen").hidden = !on;
  document.title = on || nxSettings().cloaker ? "Untitled document - Google Docs" : originalTitle;
}
$("#panicScreen").addEventListener("click", () => setPanic(false));
let lastEsc = 0;
document.addEventListener("keydown", (e) => {
  const t = e.target;
  const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  if (e.key === "`" && !typing) { setPanic(!cloaked); return; }
  if (e.key === "~" && !typing) { openTerminal(); return; }
  if (e.key === "Escape") {
    closePalette();
    $("#osDrawer").hidden = true;
    $("#whiteboardModal").hidden = true;
    $("#terminalModal").hidden = true;
    $("#tabBarModal").hidden = true;
    stopDestroyer();
    const now = Date.now();
    if (now - lastEsc < 450 && !typing) setPanic(true);
    lastEsc = now;
  }
  if (!typing && (e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey) setFocus(!document.body.classList.contains("focus-mode"));
  if (!typing && $("#osPanel").dataset.synth && renderOsPanel.synthPlay) {
    const idx = "asdfghjk".indexOf(e.key.toLowerCase());
    if (idx >= 0) renderOsPanel.synthPlay([261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3][idx]);
  }
});
applyCloaker();
function applyAutoTheme() {
  /* applyAmbientTheme is hoisted but AMBIENT_PALETTES (const, below) is not
     initialized yet on this first call — guard so the rest of app.js runs;
     refreshAutoFeatures() re-applies the ambient theme at the end of load. */
  try { if (typeof applyAmbientTheme === "function") applyAmbientTheme(); } catch {}
}
applyAutoTheme();
function applyLogoAnim() {
  logoEl.classList.remove("logo-crt", "logo-neon");
  if (nxSettings().logoAnim) logoEl.classList.add("logo-" + nxSettings().logoAnim);
}
applyLogoAnim();
let logoAnimCycle = ["", "crt", "neon"], logoAnimIdx = Math.max(0, logoAnimCycle.indexOf(nxSettings().logoAnim || ""));
setInterval(() => {
  if (!nxSettings().logoCycle) return;
  logoAnimIdx = (logoAnimIdx + 1) % logoAnimCycle.length;
  setNxSetting("logoAnim", logoAnimCycle[logoAnimIdx]);
  applyLogoAnim();
}, 8000);
if (nxSettings().boot) {
  const boot = $("#bootScreen");
  boot.hidden = false;
  const lines = ["NEXUS BIOS v2.0 — Memory Test: 640K OK", "Detecting drives… C: NEXUS-2.0", "Loading search engine… OK", "Loading Nexus AI… OK", "Starting Nexus OS…"];
  let i = 0;
  const iv = setInterval(() => {
    $("#bootText").textContent += lines[i++] + "\n";
    if (i >= lines.length) { clearInterval(iv); setTimeout(() => { boot.hidden = true; }, 450); }
  }, 260);
  boot.addEventListener("click", () => { clearInterval(iv); boot.hidden = true; });
}

/* ---- Konami code gold VIP + screensaver + destroyer ---- */
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
let konamiIdx = 0;
document.addEventListener("keydown", (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  konamiIdx = key === KONAMI[konamiIdx] ? konamiIdx + 1 : key === KONAMI[0] ? 1 : 0;
  if (konamiIdx === KONAMI.length) {
    konamiIdx = 0;
    document.body.classList.toggle("vip-gold");
    const s = store("nexus2-streak", { days: 0, visits: 0, badges: [] });
    if (!s.badges.includes("🎮 Konami Master")) { s.badges.push("🎮 Konami Master"); saveStore("nexus2-streak", s); }
    $("#searchMsg").textContent = document.body.classList.contains("vip-gold")
      ? "👑 Gold VIP theme unlocked! Secret console: press ~ for terminal."
      : "Gold VIP theme off.";
    beep(784, 0.2); setTimeout(() => beep(1046, 0.3), 180);
  }
});
let idleTimer = null, screensaverAnim = null;
function resetIdle() {
  clearTimeout(idleTimer);
  if ($("#screensaver").hidden === false) stopScreensaver();
  const kind = nxSettings().screensaver;
  if (kind) idleTimer = setTimeout(() => startScreensaver(kind), 120000);
}
["mousemove", "keydown", "click", "touchstart"].forEach((ev) => addEventListener(ev, resetIdle, { passive: true }));
resetIdle();
function startScreensaver(kind) {
  const screen = $("#screensaver");
  screen.hidden = false;
  const canvas = $("#screensaverCanvas");
  canvas.width = innerWidth; canvas.height = innerHeight;
  const ctx = canvas.getContext("2d");
  const logo = $("#screensaverLogo");
  logo.style.display = kind === "dvd" ? "block" : "none";
  let x = 100, y = 100, vx = 2.4, vy = 1.8;
  const cols = Math.floor(innerWidth / 18);
  const drops = new Array(cols).fill(0).map(() => Math.random() * 40);
  const stars = Array.from({ length: 160 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, z: 0.4 + Math.random() * 2 }));
  const draw = () => {
    if (screen.hidden) return;
    if (kind === "dvd") {
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      x += vx; y += vy;
      if (x < 0 || x > innerWidth - 190) { vx *= -1; logo.style.color = ["#4285f4", "#ea4335", "#fbbc05", "#34a853"][Math.floor(Math.random() * 4)]; }
      if (y < 0 || y > innerHeight - 70) vy *= -1;
      logo.style.left = x + "px"; logo.style.top = y + "px";
    } else if (kind === "matrix") {
      ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#00ff41"; ctx.font = "16px monospace";
      drops.forEach((d, i) => {
        ctx.fillText(String.fromCharCode(0x30a0 + Math.random() * 80), i * 18, d * 18);
        drops[i] = d * 18 > innerHeight && Math.random() > 0.975 ? 0 : d + 1;
      });
    } else {
      ctx.fillStyle = "rgba(0,0,10,.35)"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#fff";
      stars.forEach((s) => {
        s.x += (s.x - innerWidth / 2) * 0.012 * s.z;
        s.y += (s.y - innerHeight / 2) * 0.012 * s.z;
        if (s.x < 0 || s.x > innerWidth || s.y < 0 || s.y > innerHeight) { s.x = innerWidth / 2 + (Math.random() - 0.5) * 80; s.y = innerHeight / 2 + (Math.random() - 0.5) * 80; }
        ctx.fillRect(s.x, s.y, s.z, s.z);
      });
    }
    screensaverAnim = requestAnimationFrame(draw);
  };
  draw();
}
function stopScreensaver() {
  $("#screensaver").hidden = true;
  cancelAnimationFrame(screensaverAnim);
}
let destroyer = null;
function startDestroyer() {
  const layer = $("#destroyerLayer");
  layer.hidden = false;
  const canvas = $("#destroyerCanvas");
  canvas.width = innerWidth; canvas.height = innerHeight;
  const ctx = canvas.getContext("2d");
  const targets = Array.from({ length: 14 }, () => ({
    x: 60 + Math.random() * (innerWidth - 120), y: 60 + Math.random() * (innerHeight - 160),
    vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, r: 22 + Math.random() * 22, hp: 2
  }));
  let score = 0;
  destroyer = { targets };
  const draw = () => {
    if (layer.hidden) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fbbc05"; ctx.font = "bold 22px Arial";
    ctx.fillText("Score: " + score, 22, 36);
    targets.forEach((t) => {
      t.x += t.vx; t.y += t.vy;
      if (t.x < t.r || t.x > innerWidth - t.r) t.vx *= -1;
      if (t.y < t.r || t.y > innerHeight - t.r) t.vy *= -1;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fillStyle = t.hp > 1 ? "#ea4335" : "#fb8c00"; ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center";
      ctx.fillText("👾", t.x, t.y + 6); ctx.textAlign = "left";
    });
    destroyer.raf = requestAnimationFrame(draw);
  };
  canvas.onclick = (e) => {
    const hit = targets.findIndex((t) => Math.hypot(t.x - e.clientX, t.y - e.clientY) <= t.r);
    if (hit >= 0) {
      targets[hit].hp -= 1; beep(220, 0.12);
      if (targets[hit].hp <= 0) { targets.splice(hit, 1); score += 100; beep(880, 0.15); }
      if (!targets.length) { score += 500; setTimeout(stopDestroyer, 900); }
    }
  };
  draw();
}
function stopDestroyer() {
  $("#destroyerLayer").hidden = true;
  if (destroyer?.raf) cancelAnimationFrame(destroyer.raf);
  destroyer = null;
}

/* ---- drag-drop widget dock (reorder dashboard widgets) ---- */
(function widgetDock() {
  const grid = document.querySelector("#dashboard .grid:last-of-type") || document.querySelectorAll("#dashboard .grid")[1];
  if (!grid) return;
  const order = store("nexus2-widget-order", []);
  if (order.length) {
    order.forEach((name) => {
      const el = grid.querySelector(`[data-widget="${name}"]`);
      if (el) grid.appendChild(el);
    });
  }
  grid.querySelectorAll("[data-widget]").forEach((card) => {
    card.draggable = true;
    card.title = "Drag to reorder";
    card.addEventListener("dragstart", () => card.classList.add("dragging"));
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      saveStore("nexus2-widget-order", [...grid.querySelectorAll("[data-widget]")].map((c) => c.dataset.widget));
    });
    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      const dragging = grid.querySelector(".dragging");
      if (dragging && dragging !== card) grid.insertBefore(dragging, card);
    });
  });
})();

/* ============================================================
   Auto by date: holidays, seasons, market hours, weekend mode
   Nexus detects these on its own — no manual setup needed.
   ============================================================ */
function nxAutoSettings() {
  const s = nxSettings();
  return {
    seasonalParticles: s.seasonalParticles || "auto",
    autoTheme: s.autoTheme !== false,
    weekendMode: s.weekendMode !== false,
    marketBadge: s.marketBadge !== false,
    holidayPill: s.holidayPill !== false
  };
}
function dateOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); }
function addDays(d, n) { const x = dateOnly(d); x.setDate(x.getDate() + n); return x; }
function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
function nthWeekday(year, month, weekday, n) {
  const first = new Date(year, month, 1, 12);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + offset + (n - 1) * 7, 12);
}
function lastWeekday(year, month, weekday) {
  const last = new Date(year, month + 1, 0, 12);
  return addDays(last, -((last.getDay() - weekday + 7) % 7));
}
function easterSunday(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day, 12);
}
function goodFriday(year) { return addDays(easterSunday(year), -2); }
function observedFixed(year, month, day) {
  const d = new Date(year, month, day, 12);
  if (d.getDay() === 6) return addDays(d, -1);
  if (d.getDay() === 0) return addDays(d, 1);
  return d;
}
function thanksgivingDay(year) { return nthWeekday(year, 10, 4, 4); }
function marketHolidays(year) {
  return [
    { name: "New Year's Day", emoji: "🎉", date: observedFixed(year, 0, 1) },
    { name: "Martin Luther King Jr. Day", emoji: "🕊", date: nthWeekday(year, 0, 1, 3) },
    { name: "Presidents' Day", emoji: "🇺🇸", date: nthWeekday(year, 1, 1, 3) },
    { name: "Good Friday", emoji: "✝️", date: goodFriday(year) },
    { name: "Memorial Day", emoji: "🎖", date: lastWeekday(year, 4, 1) },
    { name: "Juneteenth", emoji: "✊", date: observedFixed(year, 5, 19) },
    { name: "Independence Day", emoji: "🎆", date: observedFixed(year, 6, 4) },
    { name: "Labor Day", emoji: "🛠", date: nthWeekday(year, 8, 1, 1) },
    { name: "Thanksgiving", emoji: "🦃", date: thanksgivingDay(year) },
    { name: "Christmas Day", emoji: "🎄", date: observedFixed(year, 11, 25) }
  ];
}
function marketEarlyCloses(year) {
  const out = [];
  const add = (name, date) => {
    if (date.getDay() >= 1 && date.getDay() <= 5 && !marketHolidays(year).some((h) => sameDay(h.date, date)))
      out.push({ name, emoji: "🕐", date, closeHour: 13 });
  };
  add("Day after Thanksgiving (early close 1pm ET)", addDays(thanksgivingDay(year), 1));
  add("Christmas Eve (early close 1pm ET)", new Date(year, 11, 24, 12));
  add("July 3 (early close 1pm ET)", new Date(year, 6, 3, 12));
  return out;
}
function publicHolidays(year) {
  const mothers = nthWeekday(year, 4, 0, 2), fathers = nthWeekday(year, 5, 0, 3);
  return [
    { name: "New Year's Day", emoji: "🎉", date: new Date(year, 0, 1, 12) },
    { name: "Martin Luther King Jr. Day", emoji: "🕊", date: nthWeekday(year, 0, 1, 3) },
    { name: "Valentine's Day", emoji: "💘", date: new Date(year, 1, 14, 12) },
    { name: "Presidents' Day", emoji: "🇺🇸", date: nthWeekday(year, 1, 1, 3) },
    { name: "St. Patrick's Day", emoji: "☘️", date: new Date(year, 2, 17, 12) },
    { name: "Good Friday", emoji: "✝️", date: goodFriday(year) },
    { name: "Easter", emoji: "🐣", date: easterSunday(year) },
    { name: "Mother's Day", emoji: "💐", date: mothers },
    { name: "Memorial Day", emoji: "🎖", date: lastWeekday(year, 4, 1) },
    { name: "Father's Day", emoji: "👔", date: fathers },
    { name: "Juneteenth", emoji: "✊", date: new Date(year, 5, 19, 12) },
    { name: "Independence Day", emoji: "🎆", date: new Date(year, 6, 4, 12) },
    { name: "Labor Day", emoji: "🛠", date: nthWeekday(year, 8, 1, 1) },
    { name: "Indigenous Peoples' / Columbus Day", emoji: "🧭", date: nthWeekday(year, 9, 1, 2) },
    { name: "Halloween", emoji: "🎃", date: new Date(year, 9, 31, 12) },
    { name: "Veterans Day", emoji: "🎖", date: new Date(year, 10, 11, 12) },
    { name: "Thanksgiving", emoji: "🦃", date: thanksgivingDay(year) },
    { name: "Christmas Eve", emoji: "🎄", date: new Date(year, 11, 24, 12) },
    { name: "Christmas Day", emoji: "🎄", date: new Date(year, 11, 25, 12) },
    { name: "New Year's Eve", emoji: "🥳", date: new Date(year, 11, 31, 12) }
  ];
}
const SPECIAL_DAYS = {
  "01-01": { name: "New Year's Day", emoji: "🎉", action: "confetti", label: "Celebrate" },
  "02-14": { name: "Valentine's Day", emoji: "💘", action: "hearts", label: "Hearts" },
  "03-14": { name: "Pi Day", emoji: "🥧", action: "pi", label: "Play math game" },
  "04-01": { name: "April Fools' Day", emoji: "🤪", action: "fools", label: "Playful mode" },
  "05-04": { name: "May the 4th", emoji: "🚀", action: "scifi", label: "Sci-fi font" },
  "07-04": { name: "Independence Day", emoji: "🎆", action: "fireworks", label: "Fireworks" },
  "10-31": { name: "Halloween", emoji: "🎃", action: "spooky", label: "Spooky mode" },
  "12-25": { name: "Christmas Day", emoji: "🎄", action: "snow", label: "Snow" },
  "12-31": { name: "New Year's Eve", emoji: "🥳", action: "fireworks", label: "Fireworks" }
};
function specialDayFor(date) {
  const key = String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  return SPECIAL_DAYS[key] ? { key, ...SPECIAL_DAYS[key], date: dateOnly(date) } : null;
}
function holidaysToday(date = new Date()) {
  const today = dateOnly(date), out = [], seen = new Set();
  const push = (h, kind) => {
    const key = h.name + "|" + kind;
    if (sameDay(h.date, today) && !seen.has(key)) { seen.add(key); out.push({ ...h, kind }); }
  };
  publicHolidays(today.getFullYear()).forEach((h) => push(h, "public"));
  // observed market holidays can fall in adjacent year (e.g. Dec 31 for Jan 1 Saturday)
  [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1].forEach((y) => {
    marketHolidays(y).forEach((h) => push(h, "market"));
    marketEarlyCloses(y).forEach((h) => push(h, "early-close"));
  });
  const special = specialDayFor(today);
  if (special && !out.some((h) => h.name === special.name)) out.push({ ...special, kind: "special" });
  return out;
}
function countdownHolidays(year) {
  return [
    { name: "New Year", emoji: "🎉", date: new Date(year, 0, 1, 12) },
    { name: "Memorial Day", emoji: "🎖", date: lastWeekday(year, 4, 1) },
    { name: "July 4", emoji: "🎆", date: new Date(year, 6, 4, 12) },
    { name: "Labor Day", emoji: "🛠", date: nthWeekday(year, 8, 1, 1) },
    { name: "Halloween", emoji: "🎃", date: new Date(year, 9, 31, 12) },
    { name: "Thanksgiving", emoji: "🦃", date: thanksgivingDay(year) },
    { name: "Christmas", emoji: "🎄", date: new Date(year, 11, 25, 12) }
  ];
}
function nextHolidayCountdown(date = new Date()) {
  const today = dateOnly(date);
  const all = [...countdownHolidays(today.getFullYear()), ...countdownHolidays(today.getFullYear() + 1)]
    .map((h) => ({ ...h, days: Math.round((dateOnly(h.date) - today) / 864e5) }))
    .filter((h) => h.days >= 0)
    .sort((a, b) => a.days - b.days);
  return all[0] && all[0].days <= 7 ? all[0] : null;
}
function seasonalParticleForDate(date = new Date()) {
  const m = date.getMonth(), d = date.getDate();
  if ((m === 11 && d === 31) || (m === 0 && d === 1) || (m === 6 && (d === 3 || d === 4))) return "fireworks";
  if (m === 11 || m === 0) return "snow";
  if (m === 1) return "hearts";
  if (m === 2) return "blossoms";
  if (m === 3) return d <= 15 ? "blossoms" : "rain";
  if (m === 9) return "leaves";
  return "off";
}
function ambientThemeForHour(hour) {
  if (hour >= 5 && hour < 10) return "morning";
  if (hour >= 10 && hour < 17) return "midday";
  if (hour >= 17 && hour < 22) return "dusk";
  return "night";
}
function greetingContext(hour) {
  if (hour >= 5 && hour < 7) return { greeting: "Early start", placeholder: "Ready for the morning brief? Search news, stocks, weather…" };
  if (hour >= 7 && hour < 10) return { greeting: "Good morning — ready for the morning brief?", placeholder: "Morning brief: try !news, !stock NVDA, !weather…" };
  if (hour >= 10 && hour < 12) return { greeting: "Good morning", placeholder: "Search Nexus or type a URL" };
  if (hour >= 12 && hour < 14) return { greeting: "Good afternoon", placeholder: "Lunch-break search? Try !yt or Discover…" };
  if (hour >= 14 && hour < 17) return { greeting: "Good afternoon", placeholder: "Search, calculate (25*48), or ask Nexus AI…" };
  if (hour >= 17 && hour < 20) return { greeting: "Good evening", placeholder: "Evening wind-down: media, movies, music…" };
  if (hour >= 20 && hour < 22) return { greeting: "Good evening", placeholder: "Winding down? Try !play lofi or reading list…" };
  if (hour >= 22 || hour < 5) return { greeting: "Winding down for the night?", placeholder: "Night mode search — calm and dim…" };
  return { greeting: "Hello", placeholder: "Search Nexus or type a URL" };
}
/* Market state in ET. Pseudo-UTC dates keep arithmetic simple. */
function etParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t).value;
  return { weekday: get("weekday"), year: +get("year"), month: +get("month"), day: +get("day"),
    hour: +get("hour") % 24, minute: +get("minute"), second: +get("second") };
}
function marketDayInfo(y, m, d) {
  const date = new Date(y, m - 1, d, 12), dow = date.getDay();
  const holiday = [y - 1, y, y + 1].flatMap((yy) => marketHolidays(yy)).find((h) => sameDay(h.date, date));
  const early = [y - 1, y, y + 1].flatMap((yy) => marketEarlyCloses(yy)).find((h) => sameDay(h.date, date));
  return { date, dow, weekend: dow === 0 || dow === 6, holiday: holiday || null, earlyClose: early || null,
    trading: dow >= 1 && dow <= 5 && !holiday, closeHour: early ? 13 : 16 };
}
function fmtDuration(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return mins + "m";
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h < 24) return h + "h" + (m ? " " + m + "m" : "");
  return Math.floor(h / 24) + "d " + (h % 24) + "h";
}
function marketStateForET(y, m, d, hour, minute = 0, second = 0) {
  const now = Date.UTC(y, m - 1, d, hour, minute, second);
  const info = marketDayInfo(y, m, d);
  const open = Date.UTC(y, m - 1, d, 9, 30), close = Date.UTC(y, m - 1, d, info.closeHour, 0);
  const nextOpen = () => {
    for (let i = 0; i < 14; i++) {
      const cand = new Date(Date.UTC(y, m - 1, d + i, 9, 30));
      const ci = marketDayInfo(cand.getUTCFullYear(), cand.getUTCMonth() + 1, cand.getUTCDate());
      if (ci.trading && cand.getTime() > now) return cand.getTime();
    }
    return null;
  };
  let state, label;
  if (!info.trading) {
    state = "closed";
    label = info.holiday ? `Market Closed · ${info.holiday.name}` : "Market Closed · Weekend";
  } else if (now < open) { state = hour >= 4 ? "premarket" : "closed"; label = state === "premarket" ? "Pre-market" : "Market Closed"; }
  else if (now < close) { state = "open"; label = info.earlyClose ? "Market Open · early close 1pm ET" : "Market Open"; }
  else { state = hour < 20 ? "afterhours" : "closed"; label = state === "afterhours" ? "After-hours" : "Market Closed"; }
  const target = state === "open" ? close : nextOpen();
  return { state, label, info, et: { year: y, month: m, day: d, hour, minute },
    countdownMs: target ? target - now : null,
    countdownLabel: target ? (state === "open" ? "closes in " : "opens in ") + fmtDuration(target - now) : "" };
}
function marketState(date = new Date()) {
  const p = etParts(date);
  return marketStateForET(p.year, p.month, p.day, p.hour, p.minute, p.second);
}
function isWeekendDate(date = new Date()) { return date.getDay() === 0 || date.getDay() === 6; }

/* ---- ambient theme ---- */
const AMBIENT_PALETTES = {
  morning: { theme: "dark", bg: "#171006", panel: "#241708", panel2: "#2e1e0b", text: "#fff4e0", muted: "#cbb28a", line: "#4a3418", accent: "#f5a623",
    gradient: "radial-gradient(ellipse at 50% 0%,rgba(245,166,35,.28),transparent 42rem),linear-gradient(180deg,#1d1206,#120c04)" },
  midday: { theme: "light", bg: "#eef3fa", panel: "#ffffff", panel2: "#f4f8fd", text: "#12233a", muted: "#4c637e", line: "#c4d4e8", accent: "#1a73e8",
    gradient: "radial-gradient(ellipse at 50% 0%,rgba(66,133,244,.16),transparent 42rem),linear-gradient(180deg,#f7faff,#eaf1fa)" },
  dusk: { theme: "dark", bg: "#0d1220", panel: "#141b2e", panel2: "#1a2338", text: "#e8ecf6", muted: "#98a4bd", line: "#2b3852", accent: "#8b7cf6",
    gradient: "radial-gradient(ellipse at 50% 0%,rgba(139,124,246,.22),transparent 42rem),linear-gradient(180deg,#11182a,#0a0f1c)" },
  night: { theme: "dark", bg: "#000000", panel: "#050505", panel2: "#0a0a0a", text: "#d7dee9", muted: "#7d8797", line: "#1c2129", accent: "#5b8fe8",
    gradient: "linear-gradient(180deg,#000,#020305)" }
};
function applyAmbientTheme() {
  const classes = ["ambient-morning", "ambient-midday", "ambient-dusk", "ambient-night"];
  if (!nxAutoSettings().autoTheme) {
    document.body.classList.remove(...classes);
    applyLook();
    return;
  }
  const kind = ambientThemeForHour(new Date().getHours());
  const pal = AMBIENT_PALETTES[kind];
  localStorage.setItem("nexus2-theme", pal.theme);
  applyLook();
  document.body.classList.remove(...classes);
  document.body.classList.add("ambient-" + kind);
  const r = document.documentElement.style;
  r.setProperty("--bg", pal.bg); r.setProperty("--page", pal.bg);
  r.setProperty("--panel", pal.panel); r.setProperty("--surface", pal.panel);
  r.setProperty("--panel2", pal.panel2); r.setProperty("--surface-raised", pal.panel2);
  r.setProperty("--text", pal.text); r.setProperty("--muted", pal.muted); r.setProperty("--line", pal.line);
  if (!localStorage.getItem("nexus2-accent")) r.setProperty("--accent", pal.accent);
  if (![null, "", "default"].includes(localStorage.getItem("nexus2-search-bg"))) applySearchBg(); /* chosen search bg wins over ambient */
  else if (!localStorage.getItem("nexus2-wall")) document.body.style.background = pal.gradient;
  document.documentElement.style.colorScheme = pal.theme;
}

/* ---- seasonal particles engine ---- */
const particleEngine = { kind: "off", raf: null, items: [], bursts: [], rockets: [], sparks: [] };
function reducedMotion() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
function particleCount() { return Math.min(90, Math.max(28, Math.round(innerWidth / 18))); }
function makeParticle(kind, randomY) {
  return { x: Math.random() * innerWidth, y: randomY ? Math.random() * innerHeight : -20,
    r: 2 + Math.random() * 4, vy: 0.5 + Math.random() * 1.4, vx: -0.4 + Math.random() * 0.8,
    rot: Math.random() * Math.PI * 2, vr: -0.02 + Math.random() * 0.04, sway: Math.random() * Math.PI * 2,
    hue: Math.random() };
}
function drawHeart(ctx, x, y, s, color, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.4, y, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y, x, y + s * 0.9);
  ctx.fill(); ctx.restore();
}
function particleFrame() {
  const canvas = $("#seasonalCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const kind = particleEngine.kind;
  if (kind !== "off" && kind !== "fireworks" && !document.hidden) {
    const colors = { leaves: ["#e67e22", "#d35400", "#f39c12", "#c0392b", "#b9770e"],
      blossoms: ["#ffb7d5", "#ff8fb8", "#ffd3e6", "#fff0f6"], hearts: ["#ff5b8f", "#ea4335", "#ff8fb8", "#d81b60"] };
    particleEngine.items.forEach((p) => {
      p.sway += 0.015; p.rot += p.vr;
      p.y += kind === "rain" ? 9 + p.vy * 5 : p.vy;
      p.x += p.vx + Math.sin(p.sway) * (kind === "snow" ? 0.5 : 0.9);
      if (p.y > innerHeight + 24) Object.assign(p, makeParticle(kind, false));
      if (p.x < -24) p.x = innerWidth + 20;
      if (p.x > innerWidth + 24) p.x = -20;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      if (kind === "snow") {
        ctx.globalAlpha = 0.55 + p.hue * 0.45; ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
      } else if (kind === "rain") {
        ctx.globalAlpha = 0.4; ctx.strokeStyle = "#9ec7ff"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-3, 14 + p.r * 3); ctx.stroke();
      } else if (kind === "hearts") {
        ctx.rotate(-p.rot);
        drawHeart(ctx, 0, 0, 5 + p.r * 1.6, colors.hearts[Math.floor(p.hue * colors.hearts.length)], 0.75);
      } else {
        const cols = colors[kind] || colors.blossoms;
        ctx.globalAlpha = 0.85; ctx.fillStyle = cols[Math.floor(p.hue * cols.length)];
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.7, p.r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.moveTo(-p.r * 1.7, 0); ctx.lineTo(p.r * 1.7, 0); ctx.stroke();
      }
      ctx.restore();
    });
  }
  if (kind === "fireworks" && !document.hidden) {
    if (Math.random() < 0.035 && particleEngine.rockets.length < 5)
      particleEngine.rockets.push({ x: 80 + Math.random() * (innerWidth - 160), y: innerHeight, vy: -(9 + Math.random() * 4),
        targetY: 70 + Math.random() * innerHeight * 0.42, hue: Math.floor(Math.random() * 360) });
    particleEngine.rockets = particleEngine.rockets.filter((r) => {
      r.y += r.vy;
      ctx.fillStyle = `hsl(${r.hue} 100% 75%)`; ctx.beginPath(); ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2); ctx.fill();
      if (r.y <= r.targetY) {
        for (let i = 0; i < 46; i++) {
          const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 4.6;
          particleEngine.sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, hue: r.hue + Math.random() * 50 - 25 });
        }
        return false;
      }
      return true;
    });
    particleEngine.sparks = particleEngine.sparks.filter((s) => {
      s.x += s.vx; s.y += s.vy; s.vy += 0.045; s.vx *= 0.985; s.life -= 0.014;
      if (s.life <= 0) return false;
      ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = `hsl(${s.hue} 100% 68%)`;
      ctx.beginPath(); ctx.arc(s.x, s.y, 2.1, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      return true;
    });
  }
  particleEngine.bursts = particleEngine.bursts.filter((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.vx *= 0.99; p.rot += p.vr; p.life -= 0.011;
    if (p.life <= 0 || p.y > innerHeight + 30) return false;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, p.life);
    ctx.fillStyle = p.color; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    return true;
  });
  if (particleEngine.kind !== "off" || particleEngine.bursts.length)
    particleEngine.raf = requestAnimationFrame(particleFrame);
  else { particleEngine.raf = null; ctx.clearRect(0, 0, canvas.width, canvas.height); }
}
function ensureParticleLoop() {
  const canvas = $("#seasonalCanvas");
  if (!canvas) return;
  canvas.width = innerWidth; canvas.height = innerHeight;
  if (!particleEngine.raf && (particleEngine.kind !== "off" || particleEngine.bursts.length))
    particleEngine.raf = requestAnimationFrame(particleFrame);
}
addEventListener("resize", ensureParticleLoop);
function applySeasonalParticles() {
  const mode = nxAutoSettings().seasonalParticles;
  let kind = mode === "auto" ? seasonalParticleForDate(new Date()) : mode;
  if (reducedMotion()) kind = "off";
  if (kind !== particleEngine.kind) {
    particleEngine.kind = kind;
    particleEngine.items = kind !== "off" && kind !== "fireworks"
      ? Array.from({ length: particleCount() }, () => makeParticle(kind, true)) : [];
    particleEngine.rockets = []; particleEngine.sparks = [];
  }
  document.body.dataset.particles = kind;
  ensureParticleLoop();
}
function setSeasonalParticles(mode) {
  setNxSetting("seasonalParticles", mode);
  applySeasonalParticles();
  $("#searchMsg").textContent = mode === "auto"
    ? `Seasonal particles: auto (${particleEngine.kind} for today).`
    : mode === "off" ? "Seasonal particles off." : `Seasonal particles: ${mode}.`;
}
function confettiBurst() {
  if (reducedMotion()) { $("#searchMsg").textContent = "🎉 Confetti (reduced-motion is on, so no animation)."; return; }
  const cols = ["#4285f4", "#ea4335", "#fbbc05", "#34a853", "#ff5b8f", "#8b7cf6"];
  for (let i = 0; i < 130; i++) {
    particleEngine.bursts.push({ x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.5,
      y: innerHeight * 0.28, vx: (Math.random() - 0.5) * 11, vy: -(4 + Math.random() * 8),
      rot: Math.random() * Math.PI, vr: -0.25 + Math.random() * 0.5, life: 1,
      color: cols[i % cols.length] });
  }
  ensureParticleLoop();
}
function spookyMode() {
  const on = document.body.classList.toggle("spooky-mode");
  const layer = $("#batLayer");
  layer.innerHTML = "";
  if (on && !reducedMotion()) {
    for (let i = 0; i < 12; i++) {
      const bat = document.createElement("span");
      bat.className = "bat"; bat.textContent = "🦇";
      bat.style.top = (4 + Math.random() * 42) + "vh";
      bat.style.animationDelay = (Math.random() * 1.6) + "s";
      bat.style.animationDuration = (4.5 + Math.random() * 3.5) + "s";
      bat.style.fontSize = (20 + Math.random() * 26) + "px";
      layer.appendChild(bat);
    }
    setTimeout(() => { layer.innerHTML = ""; }, 9000);
  }
  $("#searchMsg").textContent = on ? "🎃 Spooky mode on! Type spooky again to turn it off." : "Spooky mode off.";
}
function runHolidayEgg(kind) {
  if (kind === "spooky") return spookyMode();
  if (kind === "confetti") { confettiBurst(); $("#searchMsg").textContent = "🎉 Confetti!"; return; }
  setSeasonalParticles(kind);
}

/* ---- pills, banners, weekend, Friday shift ---- */
let weekendOverride = null;
function effectiveWeekend(now = new Date()) {
  if (weekendOverride !== null) return weekendOverride;
  return nxAutoSettings().weekendMode && isWeekendDate(now);
}
function toggleWeekendMode() {
  weekendOverride = !effectiveWeekend();
  refreshAutoFeatures();
  $("#searchMsg").textContent = weekendOverride ? "🌴 Weekend mode on (manual override)." : "Weekend mode off (manual override).";
}
function showHolidayInfo() {
  const next = nextHolidayCountdown(new Date());
  const today = holidaysToday(new Date());
  showInstant("Holiday countdown", today.length
    ? `<strong>Today: ${today.map((h) => esc(h.emoji + " " + h.name)).join(" · ")}</strong><br><span class="muted">Detected automatically by date.</span>`
    : next ? `<strong>${esc(next.emoji + " " + next.name)}</strong> in ${next.days} day${next.days === 1 ? "" : "s"} (${esc(next.date.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }))}).`
    : "No major holiday in the next 7 days. Nexus will show the countdown pill automatically when one is close.");
  scrollToId("#search");
}
function showTodayInfo() {
  const today = holidaysToday(new Date());
  const special = specialDayFor(new Date());
  showInstant("Today", today.length
    ? `<strong>Today: ${today.map((h) => esc(h.emoji + " " + h.name)).join(" · ")}</strong><br>
       <span class="muted">${today.map((h) => h.kind === "market" ? "US market closed" : h.kind === "early-close" ? "US market early close 1pm ET" : h.kind).join(" · ")}</span>`
    : special ? `<strong>Today: ${esc(special.emoji + " " + special.name)}</strong>`
    : `No public/market holiday today (${esc(new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }))}). Nexus checks automatically every day.`);
  scrollToId("#search");
}
function showMarketStatus() {
  const ms = marketState(new Date());
  const nextHoliday = [new Date().getFullYear(), new Date().getFullYear() + 1]
    .flatMap((y) => marketHolidays(y)).filter((h) => dateOnly(h.date) >= dateOnly(new Date()))
    .sort((a, b) => a.date - b.date)[0];
  showInstant("Market status (ET)", `<strong>${esc(ms.label)}</strong>${ms.countdownLabel ? " · " + esc(ms.countdownLabel) : ""}
    <br><span class="muted">Regular hours 9:30am–4:00pm ET, weekdays. Pre-market from 4am, after-hours to 8pm ET.</span>
    ${nextHoliday ? `<br>Next market holiday: <strong>${esc(nextHoliday.emoji + " " + nextHoliday.name)}</strong> (${esc(nextHoliday.date.toLocaleDateString([], { month: "long", day: "numeric" }))}).` : ""}`);
  scrollToId("#search");
}
function piDayGame() {
  const a = 3 + Math.floor(Math.random() * 20), b = 3 + Math.floor(Math.random() * 20);
  showInstant("🥧 Pi Day math game", `<p>π ≈ 3.14159… Quick: what is <strong>${a} × ${b}</strong>?</p>
    <div class="row"><input id="piAnswer" type="number" placeholder="Answer"><button class="btn ghost" type="button" id="piCheck">Check</button></div>
    <p id="piMsg" class="small muted"></p>`);
  $("#piCheck").onclick = () => {
    $("#piMsg").textContent = Number($("#piAnswer").value) === a * b ? "🎉 Correct! Happy Pi Day!" : `Not quite — ${a} × ${b} = ${a * b}.`;
    if (Number($("#piAnswer").value) === a * b) confettiBurst();
  };
  scrollToId("#search");
}
function runSpecialAction(action) {
  if (action === "pi") return piDayGame();
  if (action === "scifi") { document.body.classList.toggle("sci-fi-font"); $("#searchMsg").textContent = "🚀 May the 4th be with you."; return; }
  if (action === "fools") { logoEl.classList.add("logo-party"); confettiBurst(); $("#searchMsg").textContent = "🤪 April Fools! Nexus is feeling playful."; return; }
  runHolidayEgg(action);
}
function refreshAutoFeatures() {
  const now = new Date(), auto = nxAutoSettings();
  applySeasonalParticles();
  applyAmbientTheme();
  if (typeof updateGreeting === "function") updateGreeting();

  const today = holidaysToday(now), special = specialDayFor(now);
  const todayPill = $("#todayPill");
  if (todayPill) {
    const show = auto.holidayPill && today.length > 0;
    todayPill.hidden = !show;
    if (show) todayPill.textContent = `Today: ${today[0].emoji} ${today[0].name}`;
  }
  const next = nextHolidayCountdown(now);
  const holidayPill = $("#holidayPill");
  if (holidayPill) {
    const show = auto.holidayPill && !!next;
    holidayPill.hidden = !show;
    if (show) holidayPill.textContent = next.days === 0
      ? `${next.emoji} ${next.name} today`
      : `${next.emoji} ${next.name} in ${next.days}d`;
  }
  const banner = $("#specialDayBanner");
  if (banner) {
    if (special) {
      banner.hidden = false;
      banner.innerHTML = `<span>${esc(special.emoji)} <strong>Today is ${esc(special.name)}!</strong></span>
        <button type="button" class="g-btn" id="specialActionBtn">${esc(special.label)}</button>`;
      $("#specialActionBtn").onclick = () => runSpecialAction(special.action);
      if (special.key === "05-04") document.body.classList.add("sci-fi-font");
    } else {
      banner.hidden = true;
      if (now.getMonth() !== 4 || now.getDate() !== 4) document.body.classList.remove("sci-fi-font");
    }
  }

  const ms = marketState(now);
  const badge = $("#marketBadge");
  if (badge) {
    badge.hidden = !auto.marketBadge;
    badge.textContent = `${ms.state === "open" ? "🟢" : ms.state === "premarket" || ms.state === "afterhours" ? "🟡" : "🔴"} ${ms.label}${ms.countdownLabel ? " · " + ms.countdownLabel : ""}`;
    badge.dataset.state = ms.state;
  }
  const ticker = $("#tickerStrip");
  if (ticker) {
    ticker.classList.toggle("market-open", ms.state === "open");
    ticker.classList.toggle("market-closed", ms.state !== "open");
  }

  const weekend = effectiveWeekend(now);
  const fridayShift = now.getDay() === 5 && now.getHours() >= 16;
  document.body.classList.toggle("weekend-mode", weekend);
  document.body.classList.toggle("friday-shift", fridayShift && !weekend);
  const bar = $("#weekendBar");
  if (bar) {
    bar.hidden = !(weekend || fridayShift);
    $("#weekendBarTitle").textContent = weekend ? "🌴 Weekend mode" : "🎉 Friday afternoon — weekend loading…";
  }
  if (fridayShift) {
    const key = "nexus2-friday-shift-" + now.toDateString();
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, "1");
      confettiBurst();
      $("#searchMsg").textContent = "🎉 Friday afternoon shift! Weekend entertainment shortcuts are on.";
    }
  }
}
$("#todayPill")?.addEventListener("click", showTodayInfo);
$("#holidayPill")?.addEventListener("click", showHolidayInfo);
$("#marketBadge")?.addEventListener("click", showMarketStatus);
$("#weekendReading")?.addEventListener("click", () => { $("#readingDrawer").hidden = false; renderReading(); });
$("#weekendGames")?.addEventListener("click", () => openOs("arcade"));
window.NexusAuto = { easterSunday, goodFriday, nthWeekday, lastWeekday, marketHolidays, marketEarlyCloses,
  publicHolidays, holidaysToday, nextHolidayCountdown, seasonalParticleForDate, ambientThemeForHour,
  greetingContext, marketState, marketStateForET, marketDayInfo, specialDayFor, isWeekendDate };
refreshAutoFeatures();
setInterval(refreshAutoFeatures, 60000);

/* ---- Logo changer (per-account only; guests/everyone else keep NEXUS®) ---- */
(function logoChanger() {
  const h1 = $("#nexusLogo");
  if (!h1) return;
  if (!h1.dataset.defaultHtml) h1.dataset.defaultHtml = h1.innerHTML;
  let uploadedImage = "";
  let accountKey = null; // localStorage key tied to the signed-in account
  function applyLogo(logo) {
    if (!logo || (!logo.text && !logo.emoji && !logo.image)) { h1.innerHTML = h1.dataset.defaultHtml; return; }
    h1.innerHTML = "";
    if (logo.image) {
      const img = document.createElement("img");
      img.src = logo.image; img.alt = logo.text || "Nexus"; img.className = "g-logo-custom-img";
      h1.appendChild(img);
    }
    const t = document.createElement("span");
    t.textContent = (logo.emoji ? logo.emoji + " " : "") + (logo.text || "");
    if (logo.color) t.style.color = logo.color;
    h1.appendChild(t);
  }
  function preview(logo) {
    const box = $("#logoPreview"); if (!box) return;
    box.innerHTML = "";
    if (logo && logo.image) {
      const img = document.createElement("img");
      img.src = logo.image; img.alt = "Logo preview"; img.className = "g-logo-custom-img";
      box.appendChild(img);
    }
    const t = document.createElement("span");
    t.textContent = logo && (logo.text || logo.emoji) ? (logo.emoji ? logo.emoji + " " : "") + (logo.text || "") : "NEXUS®";
    if (logo && logo.color) t.style.color = logo.color;
    box.appendChild(t);
  }
  function readForm() {
    return {
      text: ($("#logoText")?.value || "").trim().slice(0, 24),
      emoji: ($("#logoEmoji")?.value || "").trim().slice(0, 4),
      color: $("#logoColor")?.value || "",
      image: uploadedImage || ($("#logoImageUrl")?.value || "").trim().slice(0, 500),
    };
  }
  // Move the changer next to the API/status cards in the dashboard.
  const card = $("#logoCard"), grid = $("#statusGrid");
  if (card && grid) {
    const place = () => { if (grid.children.length && card.parentNode !== grid) grid.appendChild(card); };
    place();
    new MutationObserver(place).observe(grid, { childList: true });
    setTimeout(place, 1500);
  }
  preview(null);
  fetch("/api/me").then((r) => r.json()).then((me) => {
    if (!me || me.guest || !me.name) {
      applyLogo(null); preview(null);
      try { sessionStorage.removeItem("nexus2-logo-session"); } catch {}
      const msg = $("#logoMsg");
      if (msg) msg.textContent = "Sign in to change your own logo. Guests keep default NEXUS®.";
      return;
    }
    accountKey = "nexus2-logo:" + String(me.name).toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
    try { sessionStorage.setItem("nexus2-logo-session", accountKey); } catch {}
    let local = null;
    try { local = JSON.parse(localStorage.getItem(accountKey) || "null"); } catch {}
    if (local) {
      if ($("#logoText")) $("#logoText").value = local.text || "";
      if ($("#logoEmoji")) $("#logoEmoji").value = local.emoji || "";
      if ($("#logoColor") && local.color) $("#logoColor").value = local.color;
      if ($("#logoImageUrl") && local.image && !local.image.startsWith("data:")) $("#logoImageUrl").value = local.image;
      if (local.image && local.image.startsWith("data:")) uploadedImage = local.image;
      applyLogo(local); preview(local);
    }
  }).catch(() => {});
  ["logoText", "logoEmoji", "logoColor", "logoImageUrl"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => { if (id === "logoImageUrl") uploadedImage = ""; preview(readForm()); });
  });
  $("#logoImageFile")?.addEventListener("change", () => {
    const file = $("#logoImageFile").files[0];
    $("#logoImageFile").value = "";
    if (!file) return;
    if (file.size > 200 * 1024) { $("#logoMsg").textContent = "Image too big — max 200 KB."; return; }
    const reader = new FileReader();
    reader.onload = () => { uploadedImage = String(reader.result || ""); preview(readForm()); $("#logoMsg").textContent = "Image ready — press Save logo."; };
    reader.readAsDataURL(file);
  });
  $("#logoSave")?.addEventListener("click", () => {
    if (!accountKey) { $("#logoMsg").textContent = "Sign in first — logo is per-account. Guests keep default NEXUS®."; return; }
    const logo = readForm();
    if (logo.image && !/^(https?:\/\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(logo.image)) {
      $("#logoMsg").textContent = "Image must be an https URL or an uploaded PNG/JPG/WebP/GIF.";
      return;
    }
    try { localStorage.setItem(accountKey, JSON.stringify(logo)); }
    catch { $("#logoMsg").textContent = "Could not save in this browser (storage full?)."; return; }
    applyLogo(logo); preview(logo);
    $("#logoMsg").textContent = "Logo saved for your account in this browser.";
  });
  $("#logoReset")?.addEventListener("click", () => {
    if (accountKey) { try { localStorage.removeItem(accountKey); } catch {} }
    uploadedImage = "";
    ["logoText", "logoEmoji", "logoImageUrl"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
    applyLogo(null); preview(null);
    $("#logoMsg").textContent = "Logo reset to NEXUS® for your account.";
  });
})();

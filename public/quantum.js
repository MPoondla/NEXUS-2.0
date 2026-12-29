/* ⚛️ Quantum shell — 24,995 tools: 11,829 + 13,000 (incl. 132 secrets) + 40 flagship/playground + 20 reality/store/api/anti-abuse + 70 facility interactive world + grand circuit + 8 stocks + 8 stocks-widgets/promo-playable + 8 search-viewer + 2 our-story/cursor-boards + 6 viewer-embeds/clean-reader (hand-written) */
(function () {
  "use strict";
  var host = document.getElementById("nexusQuantum");
  if (!host) return;
  /* dedupe by name; original packs capped at 11,829 (as shipped), new v2 packs add exactly 13,000 */
  var seenNames = {}, oldFeatures = [], newFeatures = [], flagshipFeatures = [];
  (window.NexusQuantumFeatures || []).forEach(function (f) {
    var k = String(f.name || "").toLowerCase();
    if (seenNames[k]) return;
    seenNames[k] = 1;
    (f.v3 ? flagshipFeatures : f.v2 ? newFeatures : oldFeatures).push(f);
  });
  var features = oldFeatures.slice(0, 11829).concat(newFeatures.slice(0, 13000)).concat(flagshipFeatures);
  window.NexusQuantumFeatures = features;
  /* secret features stay hidden until OPENSESAME unlocks them */
  var secretsUnlocked = false;
  try { secretsUnlocked = !!JSON.parse(localStorage.getItem("nexus2-secrets-unlocked") || "false"); } catch (e) {}
  var visibleFeatures = features.filter(function (f) { return secretsUnlocked || !f.secret; });
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var cats = ["All"];
  visibleFeatures.forEach(function (f) { if (cats.indexOf(f.cat) < 0) cats.push(f.cat); });
  var activeCat = "All", query = "", openId = null;

  host.innerHTML =
    '<div class="quantum-bar"><input class="quantum-search" type="search" placeholder="⚛️ Search ' + features.length + ' Quantum tools…" aria-label="Search Quantum tools"></div>' +
    '<div class="quantum-cats" role="tablist" aria-label="Quantum categories">' +
    cats.map(function (c) { return '<button type="button" class="quantum-cat' + (c === "All" ? " active" : "") + '" data-qcat="' + esc(c) + '">' + esc(c) + "</button>"; }).join("") +
    '</div><div class="quantum-panel" hidden></div><div class="quantum-grid"></div><p class="quantum-empty" hidden>No Quantum tool matches — try another word.</p>';

  var grid = host.querySelector(".quantum-grid");
  var panel = host.querySelector(".quantum-panel");
  var empty = host.querySelector(".quantum-empty");
  var search = host.querySelector(".quantum-search");

  function visible() {
    var q = query.toLowerCase();
    return visibleFeatures.filter(function (f) {
      if (activeCat !== "All" && f.cat !== activeCat) return false;
      if (!q) return true;
      return (f.name + " " + f.desc + " " + f.cat).toLowerCase().indexOf(q) >= 0;
    });
  }
  var renderLimit = 120;
  function render() {
    var list = visible();
    var shown = list.slice(0, renderLimit);
    grid.innerHTML = shown.map(function (f) {
      return '<button type="button" class="quantum-card" data-qid="' + esc(f.id) + '"><span class="q-ico">' + esc(f.icon) + "</span><strong>" + esc(f.name) + "</strong><span>" + esc(f.desc) + "</span></button>";
    }).join("") + (list.length > shown.length
      ? '<button type="button" class="quantum-card quantum-more"><span class="q-ico">➕</span><strong>Show more</strong><span>' + shown.length + " of " + list.length + " shown — or search above</span></button>"
      : "");
    empty.hidden = list.length > 0;
    var more = grid.querySelector(".quantum-more");
    if (more) more.onclick = function () { renderLimit += 240; render(); };
  }
  function openFeature(id) {
    var f = features.filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    openId = id;
    panel.hidden = false;
    panel.innerHTML = '<div class="quantum-panel-head"><span style="font-size:30px">' + esc(f.icon) + "</span><h3>" + esc(f.name) + '</h3><button type="button" class="quantum-close">✕ Close</button></div><div class="quantum-body"></div>';
    panel.querySelector(".quantum-close").onclick = function () { panel.hidden = true; panel.innerHTML = ""; openId = null; };
    try { f.mount(panel.querySelector(".quantum-body")); }
    catch (e) { panel.querySelector(".quantum-body").innerHTML = '<div class="q-out">This tool hit a snag: ' + esc(e.message) + "</div>"; }
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  grid.addEventListener("click", function (e) {
    var card = e.target.closest("[data-qid]");
    if (card) openFeature(card.dataset.qid);
  });
  host.querySelector(".quantum-cats").addEventListener("click", function (e) {
    var b = e.target.closest("[data-qcat]");
    if (!b) return;
    activeCat = b.dataset.qcat;
    host.querySelectorAll(".quantum-cat").forEach(function (c) { c.classList.toggle("active", c === b); });
    render();
  });
  search.addEventListener("input", function () { query = search.value.trim(); renderLimit = 120; render(); });
  render();
  window.NexusQuantum = { count: features.length, visibleCount: visibleFeatures.length, open: openFeature, features: features };
})();

/* Nexus Edge OS — shared helpers + proactive companion cards (homepage).
   Suggestions come from Murali's own saved memory + time of day. Nothing
   is invented about him; cards are dismissible and can be turned off. */
(function () {
  "use strict";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  async function api(path, body) {
    const r = await fetch(path, body === undefined ? {} : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Request failed (HTTP ${r.status}).`);
    return d;
  }
  const store = {
    get(k, fallback) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? fallback; } catch { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  window.NexusEdge = { esc, api, store };

  /* Mirror browser memory facts to the server twin (once per day) so the
     agent + API-side context can use them too. */
  async function syncMemory() {
    const today = new Date().toISOString().slice(0, 10);
    if (store.get("nexus2-twin-synced", "") === today) return;
    const facts = store.get("nexus2-ai-memory", []);
    if (Array.isArray(facts) && facts.length) {
      try { await api("/api/memory/sync", { items: facts.filter((f) => typeof f === "string").slice(0, 100) }); } catch {}
    }
    store.set("nexus2-twin-synced", today);
  }

  function runAction(action) {
    if (!action) return;
    if (action.type === "link") { location.href = action.url; return; }
    if (action.type === "agent") { location.href = "/agent?goal=" + encodeURIComponent(action.goal || ""); return; }
    if (action.type === "prompt") {
      const input = document.querySelector("#aiInput");
      const form = document.querySelector("#aiForm");
      if (input && form) {
        input.value = action.prompt || "";
        document.querySelector("#ai")?.scrollIntoView({ behavior: "smooth" });
        form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      } else location.href = "/agent?goal=" + encodeURIComponent(action.prompt || "");
    }
  }

  async function mountSuggestions() {
    const pills = document.querySelector(".president-pills");
    if (!pills || store.get("nexus2-suggest-off", false)) return;
    let data;
    try { data = await api("/api/suggestions"); } catch { return; }
    const dismissed = new Set(store.get("nexus2-suggest-dismissed", []));
    const cards = (data.suggestions || []).filter((s) => !dismissed.has(s.title)).slice(0, 4);
    if (!cards.length) return;
    const wrap = document.createElement("section");
    wrap.className = "edge-suggest";
    wrap.setAttribute("aria-label", "Proactive suggestions from your saved memory");
    wrap.innerHTML =
      `<div class="edge-suggest-head"><span>✦ For you — based on your saved memory${data.memoryCount ? ` (${data.memoryCount} memories)` : ""} and the time of day</span>` +
      `<button type="button" data-edge-off>Turn off</button><a href="/memory" style="color:inherit">Memory</a></div>` +
      `<div class="edge-suggest-grid">` +
      cards.map((s, i) => `<div class="edge-scard" role="button" tabindex="0" data-edge-card="${i}"><button type="button" class="x" data-edge-dismiss="${esc(s.title)}" aria-label="Dismiss">✕</button><p class="t">${esc(s.icon || "✦")} ${esc(s.title)}</p><p class="d">${esc(s.detail || "")}</p></div>`).join("") +
      `</div>`;
    pills.after(wrap);
    wrap.addEventListener("click", (e) => {
      const dis = e.target.closest("[data-edge-dismiss]");
      if (dis) {
        e.stopPropagation();
        const list = store.get("nexus2-suggest-dismissed", []);
        list.push(dis.dataset.edgeDismiss);
        store.set("nexus2-suggest-dismissed", list.slice(-60));
        dis.closest(".edge-scard")?.remove();
        if (!wrap.querySelector(".edge-scard")) wrap.remove();
        return;
      }
      if (e.target.closest("[data-edge-off]")) { store.set("nexus2-suggest-off", true); wrap.remove(); return; }
      const card = e.target.closest("[data-edge-card]");
      if (card) runAction(cards[Number(card.dataset.edgeCard)]?.action);
    });
    wrap.addEventListener("keydown", (e) => {
      const card = e.target.closest?.("[data-edge-card]");
      if (card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); runAction(cards[Number(card.dataset.edgeCard)]?.action); }
    });
  }

  if (document.querySelector(".president-pills")) {
    syncMemory().finally(mountSuggestions);
  }
})();

"use strict";
/* Mega update core: hub, navigation, themes, security, feeds, data. Modules register tools. */
(function () {
  const $m = (s, r) => (r || document).querySelector(s);
  const escM = (s) => String(s ?? "").replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? f; } catch { return f; } };
  const setStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const tools = new Map(); const commands = [];
  let modalEl = null;
  function modal(title, html) {
    closeModal();
    modalEl = document.createElement("div"); modalEl.className = "mega-modal"; modalEl.id = "megaModal";
    modalEl.innerHTML = `<div class="mega-card" role="dialog" aria-label="${escM(title)}"><div class="mega-row" style="justify-content:space-between"><h3>${escM(title)}</h3><button class="btn ghost" id="megaClose" type="button">✕</button></div><div id="megaBody">${html || ""}</div></div>`;
    document.body.appendChild(modalEl);
    $m("#megaClose").onclick = closeModal;
    modalEl.addEventListener("click", (e) => { if (e.target === modalEl) closeModal(); });
    return $m("#megaBody");
  }
  function closeModal() { if (modalEl) { modalEl.remove(); modalEl = null; } }
  function toast(msg) { const t = document.createElement("div"); t.className = "mega-toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
  function download(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  function registerTool(id, label, fn) { tools.set(id, { label, fn }); }
  function openTool(id) { const t = tools.get(id); if (t) { pushCrumb(t.label, () => openTool(id)); t.fn(); } }
  function registerCommand(name, fn) { commands.push([name, fn]); if (typeof COMMANDS !== "undefined") COMMANDS.push([name, fn]); }
  window.Mega = { $, esc: escM, store, setStore, modal, closeModal, toast, download, registerTool, openTool, registerCommand, tools, incognito: false };

  /* incognito: block history/chat persistence */
  const rawSet = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (k, v) {
    if (window.Mega.incognito && /search-history|nexus2-chats|ai-memory/.test(k)) return;
    return rawSet(k, v);
  };

  /* ---------- hub ---------- */
  function openHub() {
    const body = modal("🚀 Nexus Mega Hub", `<input id="megaHubQ" placeholder="Filter tools…" style="width:100%;margin-bottom:12px"><div class="mega-grid" id="megaHubGrid"></div>`);
    const render = (q) => {
      $m("#megaHubGrid", body).innerHTML = [...tools.entries()].filter(([, t]) => !q || t.label.toLowerCase().includes(q.toLowerCase()))
        .map(([id, t]) => `<button class="mega-tool" data-mega-tool="${id}">${escM(t.label)}</button>`).join("") || "<p class='muted'>No tools match.</p>";
    };
    render("");
    $m("#megaHubQ", body).addEventListener("input", (e) => render(e.target.value));
    body.addEventListener("click", (e) => { const b = e.target.closest("[data-mega-tool]"); if (b) openTool(b.dataset.megaTool); });
  }
  window.Mega.openHub = openHub;
  const toolbar = $m(".nx-toolbar");
  if (toolbar) { const b = document.createElement("button"); b.type = "button"; b.className = "g-btn"; b.id = "megaBtn"; b.textContent = "🚀 Mega"; b.onclick = openHub; toolbar.appendChild(b); }
  registerCommand("🚀 Mega Hub (all new tools)", openHub);

  /* ---------- breadcrumbs + quick jump ---------- */
  const crumbs = [];
  function pushCrumb(label, fn) {
    if (crumbs[crumbs.length - 1]?.label === label) return;
    crumbs.push({ label, fn }); while (crumbs.length > 5) crumbs.shift(); renderCrumbs();
  }
  function renderCrumbs() {
    let bar = $m("#megaCrumbs");
    if (!bar) { bar = document.createElement("div"); bar.id = "megaCrumbs"; bar.className = "mega-crumbs"; $m("#systemBar")?.after(bar); }
    bar.innerHTML = crumbs.map((c, i) => `<button data-crumb="${i}">${escM(c.label)}</button>`).join("<span class='muted'>›</span>") +
      ["#search|Search", "#media|Media", "#dashboard|Dashboard", "#ai|AI®", "#discover|Discover"].map((s) => { const [h, l] = s.split("|"); return `<button data-jump="${h}">⚡${l}</button>`; }).join("");
    bar.querySelectorAll("[data-crumb]").forEach((b) => b.onclick = () => crumbs[Number(b.dataset.crumb)]?.fn?.());
    bar.querySelectorAll("[data-jump]").forEach((b) => b.onclick = () => { document.querySelector(b.dataset.jump)?.scrollIntoView({ behavior: "smooth" }); pushCrumb(b.textContent, () => document.querySelector(b.dataset.jump)?.scrollIntoView({ behavior: "smooth" })); });
  }
  renderCrumbs();
  document.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (a) pushCrumb(a.textContent.trim().slice(0, 24) || a.hash, () => document.querySelector(a.hash)?.scrollIntoView({ behavior: "smooth" })); });

  /* ---------- dock ---------- */
  const DOCK_ACTIONS = {
    search: ["🔍", "Search", () => { $m("#q")?.focus(); window.scrollTo({ top: 0, behavior: "smooth" }); }],
    media: ["▶️", "Media", () => $m("#media")?.scrollIntoView({ behavior: "smooth" })],
    ai: ["✦", "Nexus AI®", () => $m("#ai")?.scrollIntoView({ behavior: "smooth" })],
    tools: ["🛠", "Tools", () => location.href = "/tools"],
    racing: ["🏎", "Racing", () => location.href = "/game"],
    hub: ["🚀", "Mega Hub", openHub],
    os: ["🧰", "Nexus OS", () => typeof openOs === "function" && openOs()],
    vault: ["🔐", "Vault", () => typeof openVault === "function" && openVault()],
    palette: ["⌘", "Command palette", () => typeof openPalette === "function" && openPalette()],
    dashboard: ["☀", "Dashboard", () => $m("#dashboard")?.scrollIntoView({ behavior: "smooth" })],
  };
  function renderDock() {
    $m("#megaDock")?.remove();
    const ids = store("nexus2-dock", ["search", "media", "ai", "hub", "tools", "racing"]).filter((i) => DOCK_ACTIONS[i]).slice(0, 6);
    const dock = document.createElement("nav"); dock.id = "megaDock"; dock.className = "mega-dock"; dock.setAttribute("aria-label", "Pinned dock");
    dock.innerHTML = ids.map((id) => `<button data-dock="${id}" title="${DOCK_ACTIONS[id][1]}">${DOCK_ACTIONS[id][0]}</button>`).join("");
    dock.addEventListener("click", (e) => { const b = e.target.closest("[data-dock]"); if (b) { pushCrumb(DOCK_ACTIONS[b.dataset.dock][1], DOCK_ACTIONS[b.dataset.dock][2]); DOCK_ACTIONS[b.dataset.dock][2](); } });
    document.body.appendChild(dock);
  }
  renderDock();
  registerTool("dock", "📌 Pinned dock setup", () => {
    const cur = store("nexus2-dock", ["search", "media", "ai", "hub", "tools", "racing"]);
    const body = modal("📌 Pinned dock", `<p class="muted small">Pick up to 6 apps for the bottom dock.</p>` +
      Object.entries(DOCK_ACTIONS).map(([id, [icon, label]]) => `<label class="mega-row"><input type="checkbox" data-dockpick="${id}" ${cur.includes(id) ? "checked" : ""} style="width:auto"> ${icon} ${label}</label>`).join("") +
      `<button class="btn" id="dockSave">Save dock</button>`);
    $m("#dockSave", body).onclick = () => { const picked = [...body.querySelectorAll("[data-dockpick]:checked")].map((c) => c.dataset.dockpick).slice(0, 6); setStore("nexus2-dock", picked.length ? picked : ["search", "hub"]); renderDock(); toast("Dock saved"); closeModal(); };
  });

  /* ---------- workspace profiles ---------- */
  function applyProfile(name) {
    setStore("nexus2-profile", name);
    document.body.classList.remove("profile-study", "profile-coding", "profile-chill");
    document.body.classList.add("profile-" + name);
    if (name === "study") { document.body.classList.add("mega-cozy"); $m("#ai")?.scrollIntoView({ behavior: "smooth" }); }
    if (name === "coding") { document.body.classList.add("mega-compact", "mega-font-mono"); }
    if (name === "chill") { document.body.classList.remove("mega-compact", "mega-font-mono"); $m("#media")?.scrollIntoView({ behavior: "smooth" }); }
    toast(name[0].toUpperCase() + name.slice(1) + " Mode on");
  }
  registerTool("profiles", "🧭 Workspace profiles", () => {
    const body = modal("🧭 Workspace profiles", `<div class="mega-grid">
      <button class="mega-tool" data-profile="study">📚 Study Mode<br><span class="muted small">Cozy, AI first</span></button>
      <button class="mega-tool" data-profile="coding">💻 Coding Mode<br><span class="muted small">Compact, mono font</span></button>
      <button class="mega-tool" data-profile="chill">🌴 Chill Mode<br><span class="muted small">Media first</span></button></div>`);
    body.addEventListener("click", (e) => { const b = e.target.closest("[data-profile]"); if (b) { applyProfile(b.dataset.profile); closeModal(); } });
  });
  ["study", "coding", "chill"].forEach((p) => registerCommand("🧭 " + p[0].toUpperCase() + p.slice(1) + " Mode", () => applyProfile(p)));

  /* ---------- hotkeys + aliases ---------- */
  function hotkeyMap() { return store("nexus2-hotkeys", { h: "hub", d: "dashboard", m: "media" }); }
  document.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")) return;
    const action = hotkeyMap()[e.key.toLowerCase()];
    if (action && DOCK_ACTIONS[action]) DOCK_ACTIONS[action][2]();
  });
  registerTool("hotkeys", "⌨ Hotkey mapper + aliases", () => {
    const body = modal("⌨ Hotkeys & command aliases", `
      <h4>Hotkeys (key → action)</h4><div id="hkList"></div>
      <div class="mega-row"><input id="hkKey" maxlength="1" placeholder="Key e.g. x"><select id="hkAction">${Object.entries(DOCK_ACTIONS).map(([id, a]) => `<option value="${id}">${a[1]}</option>`).join("")}</select><button class="btn ghost" id="hkAdd">Add hotkey</button></div>
      <h4>Command aliases (type in search, e.g. gh)</h4><div id="aliasList"></div>
      <div class="mega-row"><input id="aliasName" placeholder="Alias e.g. gh"><input id="aliasUrl" placeholder="URL or #section"><button class="btn ghost" id="aliasAdd">Add alias</button></div>`);
    const draw = () => {
      $m("#hkList", body).innerHTML = Object.entries(hotkeyMap()).map(([k, a]) => `<div class="mega-row"><kbd>${escM(k)}</kbd> → ${escM(DOCK_ACTIONS[a]?.[1] || a)} <button class="btn ghost" data-hkdel="${escM(k)}">✕</button></div>`).join("") || "<p class='muted'>None</p>";
      $m("#aliasList", body).innerHTML = Object.entries(store("nexus2-aliases", {})).map(([k, v]) => `<div class="mega-row"><code>${escM(k)}</code> → ${escM(v)} <button class="btn ghost" data-aliasdel="${escM(k)}">✕</button></div>`).join("") || "<p class='muted'>None</p>";
    };
    draw();
    $m("#hkAdd", body).onclick = () => { const k = $m("#hkKey", body).value.trim().toLowerCase(); if (!k) return; const m = hotkeyMap(); m[k] = $m("#hkAction", body).value; setStore("nexus2-hotkeys", m); draw(); };
    $m("#aliasAdd", body).onclick = () => { const n = $m("#aliasName", body).value.trim().toLowerCase(), u = $m("#aliasUrl", body).value.trim(); if (!n || !u) return; const a = store("nexus2-aliases", {}); a[n] = u; setStore("nexus2-aliases", a); draw(); };
    body.addEventListener("click", (e) => {
      const hk = e.target.closest("[data-hkdel]"), al = e.target.closest("[data-aliasdel]");
      if (hk) { const m = hotkeyMap(); delete m[hk.dataset.hkdel]; setStore("nexus2-hotkeys", m); draw(); }
      if (al) { const a = store("nexus2-aliases", {}); delete a[al.dataset.aliasdel]; setStore("nexus2-aliases", a); draw(); }
    });
  });
  $m("#searchForm")?.addEventListener("submit", (e) => {
    const q = $m("#q").value.trim().toLowerCase();
    const alias = store("nexus2-aliases", {})[q];
    if (alias) { e.preventDefault(); e.stopImmediatePropagation(); if (alias.startsWith("#")) document.querySelector(alias)?.scrollIntoView({ behavior: "smooth" }); else location.href = /^https?:/.test(alias) ? alias : "https://" + alias; }
  }, true);

  /* ---------- radial menu (hold right-click) + gestures ---------- */
  let radialTimer = null;
  document.addEventListener("contextmenu", (e) => { if (radialTimer) e.preventDefault(); });
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== 2) return;
    radialTimer = setTimeout(() => {
      radialTimer = null;
      $m(".mega-radial")?.remove();
      const menu = document.createElement("div"); menu.className = "mega-radial";
      menu.style.left = e.clientX + "px"; menu.style.top = e.clientY + "px";
      const ids = ["search", "media", "ai", "hub", "tools", "racing"];
      menu.innerHTML = ids.map((id, i) => { const a = i / ids.length * Math.PI * 2; return `<button data-radial="${id}" title="${DOCK_ACTIONS[id][1]}" style="left:${69 + Math.cos(a) * 68}px;top:${69 + Math.sin(a) * 68}px">${DOCK_ACTIONS[id][0]}</button>`; }).join("");
      document.body.appendChild(menu);
      menu.addEventListener("click", (ev) => { const b = ev.target.closest("[data-radial]"); if (b) DOCK_ACTIONS[b.dataset.radial][2](); menu.remove(); });
      setTimeout(() => menu.remove(), 5000);
    }, 450);
  });
  document.addEventListener("pointerup", () => { if (radialTimer) { clearTimeout(radialTimer); radialTimer = null; } });
  let touchX = null;
  document.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) < 90) return;
    const sections = ["#search", "#discover", "#media", "#dashboard", "#ai"];
    const cur = sections.findIndex((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && r.top > -200 && r.top < innerHeight / 2; });
    const next = sections[Math.min(sections.length - 1, Math.max(0, (cur < 0 ? 0 : cur) + (dx < 0 ? 1 : -1)))];
    document.querySelector(next)?.scrollIntoView({ behavior: "smooth" });
  }, { passive: true });

  /* ---------- themes ---------- */
  const THEMES = {
    clean: { "--bg": "#eef3fa", "--panel": "#ffffff", "--panel2": "#f4f8fd", "--text": "#12233a", "--muted": "#4c637e", "--line": "#c4d4e8", "--accent": "#1a73e8" },
    oled: { "--bg": "#000000", "--panel": "#050505", "--panel2": "#0d0d0d", "--text": "#f5f5f5", "--muted": "#9a9a9a", "--line": "#222", "--accent": "#8ab4f8" },
    cyberpunk: { "--bg": "#0d0221", "--panel": "#1a0533", "--panel2": "#26094d", "--text": "#f0e6ff", "--muted": "#b388ff", "--line": "#ff2e97", "--accent": "#00f5d4" },
    retro98: { "--bg": "#008080", "--panel": "#c0c0c0", "--panel2": "#d4d0c8", "--text": "#000", "--muted": "#333", "--line": "#808080", "--accent": "#000080" },
  };
  function applyThemePreset(name) {
    const vars = THEMES[name]; if (!vars) return;
    Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
    setStore("nexus2-theme-preset", name); toast("Theme: " + name);
  }
  let matrixRaf = null;
  function toggleMatrix(on) {
    $m("#megaMatrix")?.remove(); if (matrixRaf) cancelAnimationFrame(matrixRaf); matrixRaf = null;
    if (!on) return;
    const c = document.createElement("canvas"); c.id = "megaMatrix"; document.body.prepend(c);
    const ctx = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight;
    const cols = Math.floor(c.width / 16), drops = Array(cols).fill(0);
    const draw = () => { ctx.fillStyle = "rgba(0,0,0,.08)"; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = "#0f0"; ctx.font = "15px monospace";
      drops.forEach((y, i) => { ctx.fillText(String.fromCharCode(0x30a0 + Math.random() * 80), i * 16, y * 16); drops[i] = y * 16 > c.height && Math.random() > .976 ? 0 : y + 1; });
      matrixRaf = requestAnimationFrame(draw); };
    draw();
  }
  registerTool("themes", "🎨 Theme engine & display", () => {
    const s = store("nexus2-display", {});
    const body = modal("🎨 Theme engine & display", `
      <div class="mega-grid">${Object.keys(THEMES).map((t) => `<button class="mega-tool" data-theme="${t}">${t === "clean" ? "☀ Clean Light" : t === "oled" ? "🌑 Midnight OLED" : t === "cyberpunk" ? "🌆 Cyberpunk Neon" : "🖥 Retro 98"}</button>`).join("")}</div>
      <div class="mega-row"><label>Accent <input type="color" id="megaAccent" value="${escM(localStorage.getItem("nexus2-accent") || "#3f8cff")}"></label>
      <label>Glass blur <input type="range" id="megaBlur" min="0" max="24" value="${s.blur || 0}"></label></div>
      <div class="mega-row"><select id="megaFont"><option value="">Sans font</option><option value="mega-font-mono">Monospace dev</option><option value="mega-font-pixel">Retro pixel</option></select>
      <select id="megaDensity"><option value="">Cozy density</option><option value="mega-compact">Compact</option><option value="mega-cozy">Extra cozy</option></select></div>
      <div class="mega-row"><button class="btn ghost" id="megaCrt">📺 CRT scanlines</button><button class="btn ghost" id="megaMatrixBtn">🟩 Matrix rain</button></div>
      <div class="mega-row"><input id="megaWallUrl" placeholder="Custom wallpaper image URL"><button class="btn ghost" id="megaWallBtn">Set wallpaper</button></div>
      <h4>Custom CSS injector</h4><textarea id="megaCss" placeholder="body { }">${escM(s.css || "")}</textarea>
      <button class="btn" id="megaCssApply">Apply CSS</button>`);
    body.addEventListener("click", (e) => { const b = e.target.closest("[data-theme]"); if (b) applyThemePreset(b.dataset.theme); });
    $m("#megaAccent", body).oninput = (e) => { localStorage.setItem("nexus2-accent", e.target.value); document.documentElement.style.setProperty("--accent", e.target.value); };
    $m("#megaBlur", body).oninput = (e) => { document.documentElement.style.setProperty("--mega-blur", e.target.value + "px"); const d = store("nexus2-display", {}); d.blur = e.target.value; setStore("nexus2-display", d); };
    $m("#megaFont", body).onchange = (e) => { document.body.classList.remove("mega-font-mono", "mega-font-pixel"); if (e.target.value) document.body.classList.add(e.target.value); };
    $m("#megaDensity", body).onchange = (e) => { document.body.classList.remove("mega-compact", "mega-cozy"); if (e.target.value) document.body.classList.add(e.target.value); };
    $m("#megaCrt", body).onclick = () => document.body.classList.toggle("mega-crt");
    $m("#megaMatrixBtn", body).onclick = () => toggleMatrix(!$m("#megaMatrix"));
    $m("#megaWallBtn", body).onclick = () => { const u = $m("#megaWallUrl", body).value.trim(); if (u) { document.body.style.background = `url("${u}") center/cover fixed`; localStorage.setItem("nexus2-wall", document.body.style.background); } };
    $m("#megaCssApply", body).onclick = () => { const css = $m("#megaCss", body).value; let st = $m("#megaCustomCss"); if (!st) { st = document.createElement("style"); st.id = "megaCustomCss"; document.head.appendChild(st); } st.textContent = css; const d = store("nexus2-display", {}); d.css = css; setStore("nexus2-display", d); toast("Custom CSS applied"); };
  });
  const savedPreset = store("nexus2-theme-preset", ""); if (savedPreset && THEMES[savedPreset]) setTimeout(() => applyThemePreset(savedPreset), 600);
  const savedCss = store("nexus2-display", {}).css; if (savedCss) { const st = document.createElement("style"); st.id = "megaCustomCss"; st.textContent = savedCss; document.head.appendChild(st); }

  /* ---------- security ---------- */
  async function pinDigest(pin) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("nexus2-lock:" + pin)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
  let idleTimer = null;
  function lockScreen() {
    if ($m(".mega-lock")) return;
    const has = !!localStorage.getItem("nexus2-lock-pin");
    const el = document.createElement("div"); el.className = "mega-lock";
    el.innerHTML = `<div class="mega-card" style="width:min(380px,92vw);text-align:center"><h3>🔒 Nexus locked</h3>
      <p class="muted small">${has ? "Enter your PIN" : "Set a 4-digit PIN"}</p>
      <input id="megaPin" type="password" inputmode="numeric" maxlength="8" placeholder="PIN" style="text-align:center;font-size:22px">
      <div class="mega-row" style="justify-content:center"><button class="btn" id="megaUnlock">${has ? "Unlock" : "Set PIN & lock"}</button></div><p id="megaPinMsg" class="small muted"></p></div>`;
    document.body.appendChild(el);
    $m("#megaPin", el).focus();
    const go = async () => {
      const pin = $m("#megaPin", el).value.trim(); if (pin.length < 4) { $m("#megaPinMsg", el).textContent = "PIN needs 4+ digits."; return; }
      const digest = await pinDigest(pin);
      if (!has) { localStorage.setItem("nexus2-lock-pin", digest); el.remove(); toast("PIN set. Use Mega → Security to lock."); return; }
      if (digest === localStorage.getItem("nexus2-lock-pin")) el.remove(); else $m("#megaPinMsg", el).textContent = "Wrong PIN.";
    };
    $m("#megaUnlock", el).onclick = go;
    $m("#megaPin", el).addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  }
  function armAutoLock() {
    clearTimeout(idleTimer);
    const mins = store("nexus2-autolock", 0);
    if (mins > 0) idleTimer = setTimeout(lockScreen, mins * 60000);
  }
  ["pointerdown", "keydown", "touchstart"].forEach((ev) => document.addEventListener(ev, armAutoLock, { passive: true }));
  armAutoLock();
  function cleanUrl(u) { try { const url = new URL(u); [...url.searchParams.keys()].forEach((k) => { if (/^(utm_|fbclid|gclid|mc_|ref$)/i.test(k)) url.searchParams.delete(k); }); return url.toString(); } catch { return u; } }
  document.addEventListener("paste", (e) => {
    const t = e.target; if (!/INPUT|TEXTAREA/.test(t.tagName)) return;
    const text = e.clipboardData?.getData("text") || "";
    if (/^https?:\/\//.test(text) && /utm_|fbclid|gclid/.test(text)) { e.preventDefault(); document.execCommand("insertText", false, cleanUrl(text)); toast("Tracking parameters stripped"); }
  });
  function pwStrength(pw) {
    let bits = 0; if (/[a-z]/.test(pw)) bits += 26; if (/[A-Z]/.test(pw)) bits += 26; if (/\d/.test(pw)) bits += 10; if (/[^A-Za-z0-9]/.test(pw)) bits += 33;
    const entropy = Math.round(pw.length * Math.log2(Math.max(bits, 1)));
    const years = Math.pow(2, entropy) / 1e10 / 31557600;
    return { entropy, label: entropy < 40 ? "Weak" : entropy < 65 ? "Okay" : entropy < 90 ? "Strong" : "Excellent", crack: years < 1 ? "under a year" : years > 1e6 ? "millions of years" : Math.round(years).toLocaleString() + " years" };
  }
  registerTool("security", "🔒 Security & privacy", () => {
    const body = modal("🔒 Security & privacy", `
      <div class="mega-grid">
        <button class="mega-tool" id="secLock">🔒 Lock screen now</button>
        <button class="mega-tool" id="secIncognito">${window.Mega.incognito ? "🕶 Incognito: ON" : "🕶 Incognito session"}</button>
        <button class="mega-tool" id="secFake">🚫 Fake 404 camouflage</button>
        <button class="mega-tool" id="secWipe">🧨 Panic wipe</button>
      </div>
      <div class="mega-row"><label>Auto-lock after <select id="secAutoLock"><option value="0">Never</option><option value="1">1 min</option><option value="5">5 min</option><option value="15">15 min</option></select></label></div>
      <h4>Tracker-free link cleaner</h4><div class="mega-row"><input id="secCleanIn" placeholder="Paste a URL with utm_…"><button class="btn ghost" id="secCleanBtn">Clean</button></div><p id="secCleanOut" class="mega-pre" hidden></p>
      <h4>Password strength</h4><input id="secPw" type="password" placeholder="Type a password to test (local only)" style="width:100%"><p id="secPwOut" class="muted small"></p>
      <h4>Local-only AI</h4>
      <label class="mega-row"><input type="checkbox" id="secLocalAi" style="width:auto"> Use my local AI instead of cloud AI</label>
      <div class="mega-row"><input id="secLocalUrl" placeholder="http://localhost:11434"><input id="secLocalModel" placeholder="Local model name"></div>
      <button class="btn ghost" id="secLocalSave">Save local AI settings</button>
      <h4>Inspector & permissions</h4><div id="secInspect" class="mega-pre">Loading…</div>`);
    $m("#secLock", body).onclick = () => { closeModal(); lockScreen(); };
    $m("#secIncognito", body).onclick = (e) => { window.Mega.incognito = !window.Mega.incognito; e.target.textContent = window.Mega.incognito ? "🕶 Incognito: ON" : "🕶 Incognito session"; toast(window.Mega.incognito ? "Incognito on — history/memory won't save" : "Incognito off"); };
    $m("#secFake", body).onclick = () => { closeModal(); fake404(); };
    $m("#secWipe", body).onclick = () => { if (confirm("Panic wipe: clear all Nexus local data and session history?")) { localStorage.clear(); sessionStorage.clear(); location.reload(); } };
    const al = $m("#secAutoLock", body); al.value = String(store("nexus2-autolock", 0)); al.onchange = () => { setStore("nexus2-autolock", Number(al.value)); armAutoLock(); };
    $m("#secCleanBtn", body).onclick = () => { const out = $m("#secCleanOut", body); out.hidden = false; out.textContent = cleanUrl($m("#secCleanIn", body).value.trim()); };
    $m("#secPw", body).addEventListener("input", (e) => { const r = pwStrength(e.target.value); $m("#secPwOut", body).textContent = e.target.value ? `${r.label} · ${r.entropy} bits entropy · crack time ~${r.crack}` : ""; });
    const la = store("nexus2-localai", {});
    $m("#secLocalAi", body).checked = !!la.enabled; $m("#secLocalUrl", body).value = la.url || "http://localhost:11434"; $m("#secLocalModel", body).value = la.model || "";
    $m("#secLocalSave", body).onclick = () => { setStore("nexus2-localai", { enabled: $m("#secLocalAi", body).checked, url: $m("#secLocalUrl", body).value.trim(), model: $m("#secLocalModel", body).value.trim() }); toast("Local AI settings saved"); };
    (async () => {
      let ip = "unknown"; try { ip = (await (await fetch("https://api.ipify.org?format=json")).json()).ip; } catch {}
      const perms = {};
      for (const name of ["microphone", "camera", "notifications", "clipboard-read", "geolocation"]) {
        try { perms[name] = (await navigator.permissions.query({ name })).state; } catch { perms[name] = "n/a"; }
      }
      $m("#secInspect", body).textContent = `IP: ${ip}\nScreen: ${screen.width}×${screen.height} @${devicePixelRatio}x\nWindow: ${innerWidth}×${innerHeight}\nLanguage: ${navigator.language}\nOnline: ${navigator.onLine}\nUser agent: ${navigator.userAgent}\nPermissions: ${Object.entries(perms).map(([k, v]) => k + "=" + v).join(", ")}`;
    })();
  });
  function fake404() {
    const el = document.createElement("div"); el.className = "mega-fake404";
    el.innerHTML = "<h1>404 Not Found</h1><p>The requested URL was not found on this server.</p><hr><address>Apache Server</address>";
    document.body.appendChild(el);
    const exit = (e) => { if ((e.ctrlKey && e.shiftKey && e.key === "9") || e.key === "`") { el.remove(); document.removeEventListener("keydown", exit); } };
    document.addEventListener("keydown", exit);
    el.addEventListener("dblclick", () => el.remove());
  }
  registerCommand("🔒 Lock Nexus", lockScreen);
  registerCommand("🚫 Fake 404 camouflage", fake404);

  /* ---------- feeds ---------- */
  registerTool("feeds", "📡 Feeds, ticker & status", () => {
    const body = modal("📡 Feeds, ticker & status", `
      <h4>Ticker strip content</h4><div class="mega-row"><select id="feedTicker"><option value="stocks">Stocks</option><option value="crypto">Crypto</option><option value="headlines">Tech headlines</option></select><button class="btn ghost" id="feedTickerApply">Apply ticker</button></div>
      <h4>GitHub repo tracker</h4><div class="mega-row"><input id="feedRepo" placeholder="owner/repo e.g. MPoondla/NEXUS-2.0"><button class="btn ghost" id="feedRepoBtn">Track</button></div><div id="feedRepoOut" class="mega-pre" hidden></div>
      <h4>Server status pinger</h4><div class="mega-row"><input id="feedPingUrl" placeholder="https://nexus-2-0-xwhb.onrender.com/health"><button class="btn ghost" id="feedPingBtn">Ping</button></div><div id="feedPingOut"></div>
      <h4>Countdown timers</h4><div class="mega-row"><input id="feedCdName" placeholder="Name"><input id="feedCdDate" type="datetime-local"><button class="btn ghost" id="feedCdAdd">Pin countdown</button></div><div id="feedCdList"></div>
      <h4>System resources</h4><div id="feedRes" class="mega-pre">Measuring FPS…</div>
      <h4>Audio visualizer</h4><canvas id="feedViz" width="640" height="110" style="width:100%;background:#050a14;border-radius:12px"></canvas>
      <div class="mega-row"><button class="btn ghost" id="feedVizBtn">▶ Start visualizer (demo tones)</button></div>`);
    $m("#feedTicker", body).value = store("nexus2-ticker-mode", "stocks");
    $m("#feedTickerApply", body).onclick = async () => {
      const mode = $m("#feedTicker", body).value; setStore("nexus2-ticker-mode", mode);
      const track = $m("#tickerTrack"); if (!track) return;
      try {
        if (mode === "crypto") { const d = await (await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true")).json();
          track.textContent = Object.entries(d).map(([k, v]) => `${k.toUpperCase()} $${Number(v.usd).toLocaleString()} ${v.usd_24h_change >= 0 ? "▲" : "▼"}${Math.abs(v.usd_24h_change).toFixed(2)}%`).join("   •   "); }
        else if (mode === "headlines") { const d = await api("/api/search", { q: "latest technology news", type: "web" }); track.textContent = d.results.slice(0, 8).map((r) => r.title).join("   •   "); }
        else if (typeof loadStocks === "function") loadStocks();
        toast("Ticker updated");
      } catch { toast("Ticker source unavailable"); }
    };
    $m("#feedRepoBtn", body).onclick = async () => {
      const repo = $m("#feedRepo", body).value.trim(); const out = $m("#feedRepoOut", body); out.hidden = false; out.textContent = "Loading…";
      try { const d = await (await fetch("https://api.github.com/repos/" + repo)).json();
        if (!d.full_name) throw new Error(d.message || "Repo not found");
        const commits = await (await fetch(`https://api.github.com/repos/${repo}/commits?per_page=3`)).json();
        out.textContent = `${d.full_name}\n⭐ ${d.stargazers_count} stars · 🍴 ${d.forks_count} forks · 🐛 ${d.open_issues_count} open issues\n${d.description || ""}\nLatest commits:\n` + (Array.isArray(commits) ? commits.map((c) => "• " + c.commit.message.split("\n")[0]).join("\n") : "");
      } catch (e) { out.textContent = e.message; }
    };
    const drawPings = async () => {
      const saved = store("nexus2-pingers", ["https://nexus-2-0-xwhb.onrender.com/health"]);
      const urls = [...new Set(saved.map((u) => String(u).replace("-0xe6.onrender.com", "-xwhb.onrender.com")))];
      if (JSON.stringify(urls) !== JSON.stringify(saved)) setStore("nexus2-pingers", urls);
      $m("#feedPingOut", body).innerHTML = urls.map((u) => `<div class="mega-row"><span data-ping="${escM(u)}">⚪</span> ${escM(u)} <button class="btn ghost" data-pingdel="${escM(u)}">✕</button></div>`).join("");
      for (const u of urls) { const dot = body.querySelector(`[data-ping="${CSS.escape(u)}"]`); const t0 = performance.now();
        try { await fetch(u, { mode: "no-cors", cache: "no-store" }); if (dot) dot.textContent = `🟢 ${Math.round(performance.now() - t0)}ms`; }
        catch { if (dot) dot.textContent = "🔴 down"; } }
    };
    drawPings();
    $m("#feedPingBtn", body).onclick = () => { const u = $m("#feedPingUrl", body).value.trim(); if (!u) return; const urls = store("nexus2-pingers", []); urls.push(u); setStore("nexus2-pingers", [...new Set(urls)].slice(0, 8)); drawPings(); };
    body.addEventListener("click", (e) => { const b = e.target.closest("[data-pingdel]"); if (b) { setStore("nexus2-pingers", store("nexus2-pingers", []).filter((u) => u !== b.dataset.pingdel)); drawPings(); } });
    const drawCd = () => { $m("#feedCdList", body).innerHTML = store("nexus2-countdowns", []).map((c, i) => { const ms = new Date(c.at) - Date.now();
      return `<div class="mega-row">⏳ <strong>${escM(c.name)}</strong> ${ms > 0 ? Math.floor(ms / 864e5) + "d " + Math.floor(ms / 36e5) % 24 + "h left" : "done!"} <button class="btn ghost" data-cddel="${i}">✕</button></div>`; }).join("") || "<p class='muted'>No countdowns pinned.</p>"; };
    drawCd();
    $m("#feedCdAdd", body).onclick = () => { const name = $m("#feedCdName", body).value.trim(), at = $m("#feedCdDate", body).value; if (!name || !at) return; const list = store("nexus2-countdowns", []); list.push({ name, at }); setStore("nexus2-countdowns", list); drawCd(); };
    body.addEventListener("click", (e) => { const b = e.target.closest("[data-cddel]"); if (b) { const list = store("nexus2-countdowns", []); list.splice(Number(b.dataset.cddel), 1); setStore("nexus2-countdowns", list); drawCd(); } });
    let frames = 0; const t0 = performance.now();
    const fpsLoop = () => { frames++; if (performance.now() - t0 < 1000) requestAnimationFrame(fpsLoop);
      else { const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + " MB JS heap" : "memory API n/a";
        const el = $m("#feedRes", body); if (el) el.textContent = `FPS: ${frames}\n${mem}\nCores: ${navigator.hardwareConcurrency || "?"} · Online: ${navigator.onLine}`; } };
    requestAnimationFrame(fpsLoop);
    $m("#feedVizBtn", body).onclick = () => {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = ctx.createAnalyser(); analyser.fftSize = 128;
      const gain = ctx.createGain(); gain.gain.value = 0.04; gain.connect(analyser); analyser.connect(ctx.destination);
      [220, 277, 330, 440].forEach((f, i) => { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.25;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.3 + i * 0.17; const lg = ctx.createGain(); lg.gain.value = 0.2;
        lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(gain); o.start(); lfo.start(); setTimeout(() => { o.stop(); lfo.stop(); ctx.close(); }, 20000); });
      const canvas = $m("#feedViz", body), c2 = canvas.getContext("2d"), data = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => { if (!document.body.contains(canvas)) return; analyser.getByteFrequencyData(data);
        c2.clearRect(0, 0, canvas.width, canvas.height); const w = canvas.width / data.length;
        data.forEach((v, i) => { c2.fillStyle = `hsl(${200 + i * 3},90%,60%)`; c2.fillRect(i * w, canvas.height - v / 255 * canvas.height, w - 2, v / 255 * canvas.height); });
        requestAnimationFrame(draw); };
      draw();
    };
  });

  /* ---------- data ---------- */
  function collectProfile() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("nexus2-") && !/vault|lock-pin/.test(k)) out[k] = localStorage.getItem(k); }
    return out;
  }
  function restoreProfile(obj) {
    let n = 0;
    Object.entries(obj || {}).forEach(([k, v]) => { if (k.startsWith("nexus2-") && typeof v === "string") { localStorage.setItem(k, v); n++; } });
    return n;
  }
  window.Mega.collectProfile = collectProfile; window.Mega.restoreProfile = restoreProfile;
  document.addEventListener("dragover", (e) => e.preventDefault());
  document.addEventListener("drop", async (e) => {
    const file = [...(e.dataTransfer?.files || [])].find((f) => /\.json$/i.test(f.name));
    if (!file || e.target.closest("#ai,#media,.mega-modal,#osDrawer")) return;
    e.preventDefault();
    try { const obj = JSON.parse(await file.text()); const n = restoreProfile(obj.profile || obj); toast(`Profile restored (${n} items). Reloading…`); setTimeout(() => location.reload(), 900); }
    catch { toast("That JSON backup could not be read."); }
  });
  registerTool("data", "💾 Data, backup & transfer", () => {
    const body = modal("💾 Data, backup & transfer", `
      <div class="mega-grid">
        <button class="mega-tool" id="dataExport">⬇ Export profile JSON</button>
        <label class="mega-tool">⬆ Restore backup<input id="dataImport" type="file" accept=".json" hidden></label>
        <label class="mega-tool">🔖 Import bookmarks HTML<input id="dataBookmarks" type="file" accept=".html,.htm" hidden></label>
        <button class="mega-tool" id="dataSnap">📸 Save layout snapshot</button>
      </div>
      <p class="muted small">Tip: drag a backup .json anywhere onto Nexus to restore it.</p>
      <h4>QR profile transfer</h4><canvas id="dataQr" style="max-width:100%"></canvas><p id="dataQrMsg" class="muted small"></p>
      <div class="mega-row"><input id="dataQrPaste" placeholder="Paste profile code from another device"><button class="btn ghost" id="dataQrImport">Import code</button></div>
      <h4>Local storage usage</h4><div id="dataMeter"></div>
      <h4>Layout snapshots (last 5)</h4><div id="dataSnaps"></div>`);
    $m("#dataExport", body).onclick = () => download("nexus-profile.json", JSON.stringify({ app: "Nexus 2.0", at: new Date().toISOString(), profile: collectProfile() }, null, 2), "application/json");
    $m("#dataImport", body).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const obj = JSON.parse(await f.text()); toast(`Restored ${restoreProfile(obj.profile || obj)} items. Reloading…`); setTimeout(() => location.reload(), 900); };
    $m("#dataBookmarks", body).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const doc = new DOMParser().parseFromString(await f.text(), "text/html");
      const links = [...doc.querySelectorAll("a[href]")].map((a) => ({ name: a.textContent.trim() || a.href, url: a.href })).filter((l) => /^https?:/.test(l.url)).slice(0, 200);
      const reading = store("nexus2-reading", []);
      setStore("nexus2-reading", [...links.map((l) => ({ url: l.url, title: l.name, at: new Date().toISOString() })), ...reading].slice(0, 200));
      toast(`Imported ${links.length} bookmarks into Reading list`);
    };
    try {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(collectProfile()))));
      if (code.length <= 140 && typeof drawQr === "function") { drawQr($m("#dataQr", body), code); $m("#dataQrMsg", body).textContent = "Scan / copy this code on another device."; }
      else $m("#dataQrMsg", body).textContent = `Profile is ${code.length} chars — too big for one QR. Use Export JSON instead, or copy the code from Export.`;
      $m("#dataQrPaste", body).placeholder = "Paste profile code (" + code.length + " chars for yours)";
    } catch {}
    $m("#dataQrImport", body).onclick = () => { try { const obj = JSON.parse(decodeURIComponent(escape(atob($m("#dataQrPaste", body).value.trim())))); toast(`Imported ${restoreProfile(obj)} items. Reloading…`); setTimeout(() => location.reload(), 900); } catch { toast("That code could not be read."); } };
    let bytes = 0; const rows = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const size = (localStorage.getItem(k) || "").length * 2; bytes += size; rows.push([k, size]); }
    rows.sort((a, b) => b[1] - a[1]);
    $m("#dataMeter", body).innerHTML = `<div style="background:var(--panel2);border-radius:8px;height:14px;overflow:hidden"><div style="height:100%;width:${Math.min(100, bytes / 5242880 * 100)}%;background:var(--accent)"></div></div>
      <p class="muted small">${(bytes / 1024).toFixed(1)} KB of ~5 MB · biggest: ${rows.slice(0, 5).map(([k, s]) => escM(k) + " " + Math.round(s / 1024) + "KB").join(", ")}</p>`;
    const drawSnaps = () => { $m("#dataSnaps", body).innerHTML = store("nexus2-snapshots", []).map((s, i) =>
      `<div class="mega-row">📸 ${escM(s.at)} <button class="btn ghost" data-snaprestore="${i}">Restore</button> <button class="btn ghost" data-snapdel="${i}">✕</button></div>`).join("") || "<p class='muted'>No snapshots yet.</p>"; };
    drawSnaps();
    $m("#dataSnap", body).onclick = () => { const snaps = store("nexus2-snapshots", []); snaps.unshift({ at: new Date().toLocaleString(), profile: collectProfile() }); setStore("nexus2-snapshots", snaps.slice(0, 5)); drawSnaps(); toast("Snapshot saved"); };
    body.addEventListener("click", (e) => {
      const r = e.target.closest("[data-snaprestore]"), d = e.target.closest("[data-snapdel]");
      if (r) { restoreProfile(store("nexus2-snapshots", [])[Number(r.dataset.snaprestore)]?.profile || {}); toast("Snapshot restored. Reloading…"); setTimeout(() => location.reload(), 900); }
      if (d) { const snaps = store("nexus2-snapshots", []); snaps.splice(Number(d.dataset.snapdel), 1); setStore("nexus2-snapshots", snaps); drawSnaps(); }
    });
  });
})();

/* Nexus Messages — texting + WebRTC calls between Nexus accounts.
   Not SMS. Signaling via the Nexus WebSocket server (same origin,
   wss:// on Render) with SSE + polling fallback; media is peer-to-peer
   WebRTC using free STUN servers (no TURN relay unless configured). */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const els = {
    root: $("#nxmsg"), auth: $("#nxmsgAuth"), inbox: $("#nxmsgInbox"),
    live: $("#nxmsgLive"), empty: $("#nxmsgEmpty"), thread: $("#nxmsgThread"),
    convs: $("#nxmsgConvs"), results: $("#nxmsgResults"), search: $("#nxmsgSearch"),
    messages: $("#nxmsgMessages"), input: $("#nxmsgInput"), typing: $("#nxmsgTyping"),
    toast: $("#nxmsgToast"),
  };
  let me = null, peer = null, blocked = false, authMode = "login";
  let activeGroup = null, groupList = [];
  let conversations = [], messages = [], events = null, pollTimer = null;
  let webUsers = [], webUsersLoadedAt = 0, webUsersPromise = null;
  let socket = null, wsReconnectTimer = null, wsBackoffMs = 1000, realtimeOn = false;
  const signalAcks = new Map(); // ackId -> {resolve, timer}
  let lastPoll = Date.now(), lastSignal = Date.now(), typingTimer = null, peerTypingTimer = null;
  const seenSignals = new Set();

  function toast(text) {
    els.toast.textContent = text; els.toast.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { els.toast.hidden = true; }, 3600);
  }
  /* ---- sound + notifications ---- */
  let audioCtx = null;
  function soundOn() {
    if (typeof progress !== "undefined" && progress?.settings?.sound !== undefined)
      return progress.settings.sound !== false;
    try { return localStorage.getItem("nexus2-messages-sound") !== "off"; } catch { return true; }
  }
  function playDing() {
    if (!soundOn()) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t = audioCtx.currentTime;
      [880, 1318].forEach((freq, i) => {
        const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
        osc.type = "sine"; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.12, t + i * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.35);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t + i * 0.12); osc.stop(t + i * 0.12 + 0.4);
      });
    } catch {}
  }
  function notifyIncoming(title, body) {
    playDing();
    try {
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        navigator.serviceWorker?.ready.then((reg) =>
          reg.showNotification(title, { body, icon: "/favicon-192.png", tag: "nexus-messages" }))
          .catch(() => { try { new Notification(title, { body }); } catch {} });
      }
    } catch {}
  }
  async function api(path, body, timeoutMs = 25000) {
    let res;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try { res = await fetch(path, body === undefined
      ? { credentials: "same-origin", cache: "no-store", signal: ctrl?.signal }
      : { method: "POST", credentials: "same-origin", signal: ctrl?.signal,
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch { throw new Error("Could not reach Nexus (it may be waking up on the free host). Check your connection, wait a few seconds, and try again."); }
    finally { if (timer) clearTimeout(timer); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.error || `Nexus Messages request failed (HTTP ${res.status}). Try again.`);
      err.code = data.code || ""; err.status = res.status; throw err; }
    return data;
  }
  const initial = (u) => (u?.displayName || u?.username || "N").trim().charAt(0).toUpperCase() || "N";
  const timeLabel = (at) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const dayLabel = (at) => {
    const d = new Date(at), now = new Date();
    if (d.toDateString() === now.toDateString()) return "Today";
    const y = new Date(now); y.setDate(y.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  };


  /* ---------------- progress autosave (no matter what, honestly) ----------------
     Account-scoped local progress survives reloads, browser restarts,
     app-window close/reopen, PWA relaunch and redeploys on this device.
     A synced copy also lives on the signed-in account (server storage can
     reset on Render Free, so the local copy + Export backup are the
     safety net). Private progress is segregated per account: signing out
     locks it away from the UI; only the same account restores it. */
  let progress = null, progressScope = "", progressCache = null;
  let progressSyncTimer = null, progressCacheTimer = null, queueFlushing = false;
  let mediaQueueFlushing = false, offlineCachedMode = false, sessionRetryTimer = null;
  let mediaQueueMeta = []; // IndexedDB-backed unsent media (this device)
  const PROGRESS_PREFIX = "nexus2-messages-progress-v2:";
  const CACHE_PREFIX = "nexus2-messages-cache-v2:";
  const LAST_SCOPE_KEY = "nexus2-messages-last-scope";
  const convKeyOf = (type, ref) => type === "group" ? "g:" + ref : "u:" + String(ref || "").toLowerCase();
  /* ---- View web users toggle ----
     On: Users list = people on the Nexus website right now (presence
     heartbeat from any Nexus page, findable accounts only) + people
     in the chat list + username search. Off: web users are hidden
     completely (no Users list, no 1:1 people in the chat list, no
     username search results); group chats stay. Persisted in account
     settings (server), in account-scoped progress, and locally, so it
     survives reloads, the installed app, and a free-host reset. */
  function viewWebUsersOn() {
    if (progress?.settings?.viewWebUsers !== undefined)
      return progress.settings.viewWebUsers !== false;
    if (me && me.viewWebUsers !== undefined) return me.viewWebUsers !== false;
    try { return localStorage.getItem("nexus2-messages-view-web-users") !== "off"; }
    catch { return true; }
  }
  function applyViewWebUsers() {
    const on = viewWebUsersOn();
    for (const sel of ["#nxmsgViewWebUsersToggle", "#nxmsgViewWebUsersToggleMain"]) {
      const el = $(sel); if (el) el.checked = on;
    }
    const state = $("#nxmsgWebUsersState");
    if (state) state.textContent = on ? "Showing people on Nexus now" : "Users list is off — web users hidden";
    const wrap = $("#nxmsgWebUsersWrap");
    if (wrap) wrap.hidden = !on || !me || !!me.guest;
    const searchWrap = $("#nxmsgSearchWrap");
    if (searchWrap) searchWrap.hidden = !on;
    if (!on) els.results.innerHTML = "";
    renderWebUsers();
    renderConversations();
  }
  async function setViewWebUsers(on) {
    on = !!on;
    if (me) me.viewWebUsers = on;
    if (progress) progress.settings.viewWebUsers = on;
    try { localStorage.setItem("nexus2-messages-view-web-users", on ? "on" : "off"); } catch {}
    if (!on) webUsers = [];
    applyViewWebUsers();
    persistProgress();
    toast(on ? "View web users on — people on Nexus now shown" : "View web users off — web users hidden");
    if (on) loadWebUsers(true).catch(() => {});
    if (!me || me.guest || offlineCachedMode) return;
    try {
      const d = await api("/api/messages/settings", { viewWebUsers: on });
      if (d.user) me = d.user;
      applyViewWebUsers();
    } catch { /* saved on this device + in progress; syncs next sign-in */ }
  }
  function renderWebUsers() {
    const box = $("#nxmsgWebUsers"); if (!box) return;
    const wrap = $("#nxmsgWebUsersWrap");
    const show = viewWebUsersOn() && me && !me.guest;
    if (wrap) wrap.hidden = !show;
    const heading = $("#nxmsgWebUsersHeading");
    if (!show) { box.innerHTML = ""; if (heading) heading.textContent = "Users — on Nexus now"; return; }
    /* Everyone currently on the website shows here, even if you
       already have a conversation with them (e.g. monkey is on Nexus
       -> "Users" shows monkey). Tap to text. */
    const list = webUsers.filter((u) => u.username !== me.username);
    if (heading) heading.textContent = "Users — on Nexus now" + (list.length ? " (" + list.length + ")" : "");
    box.innerHTML = list.length ? "" :
      '<p class="nxmsg-note">No one else is on Nexus right now. When someone signed in to Nexus Messages opens the website, they appear here.</p>';
    for (const u of list) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "nxmsg-result";
      b.innerHTML = `<span class="nxmsg-avatar">${esc(initial(u))}</span>
        <span class="nxmsg-conv-meta"><strong>${esc(u.displayName || u.username)}</strong>
        <small>@${esc(u.username)} · on Nexus now</small></span>
        <span class="nxmsg-dot on" title="On Nexus now"></span>`;
      b.addEventListener("click", () => openConversation(u.username));
      box.appendChild(b);
    }
  }
  function loadWebUsers(force = false) {
    if (!me || me.guest || !viewWebUsersOn()) { webUsers = []; renderWebUsers(); return Promise.resolve(); }
    if (webUsersPromise) return webUsersPromise;
    if (!force && Date.now() - webUsersLoadedAt < 10000) return Promise.resolve();
    webUsersPromise = (async () => {
      try {
        const d = await api("/api/messages/web-users");
        webUsersLoadedAt = Date.now();
        if (d.viewWebUsers === false) {
          /* Turned off on another device/session: follow the account. */
          if (me) me.viewWebUsers = false;
          if (progress) { progress.settings.viewWebUsers = false; persistProgress(); }
          webUsers = []; applyViewWebUsers(); return;
        }
        webUsers = Array.isArray(d.users) ? d.users : [];
        renderWebUsers();
      } catch { /* keep last list; offline/host waking */ }
      finally { webUsersPromise = null; }
    })();
    return webUsersPromise;
  }
  function currentConvKey() {
    return activeGroup ? convKeyOf("group", activeGroup.id)
      : peer ? convKeyOf("dm", peer.username) : "";
  }
  function selectedConvKey() {
    const s = progress?.selected;
    return s ? convKeyOf(s.type, s.type === "group" ? s.id : s.username) : "";
  }
  function scopeFor(user) { return user ? (user.guest ? "guest:" : "user:") + user.id : ""; }
  function defaultProgress(user) {
    return { version: 2, updatedAt: Date.now(),
      account: user ? { id: user.id, username: user.username,
        displayName: user.displayName || user.username, guest: !!user.guest } : null,
      selected: null, threadOpen: false, navView: "contacts",
      drafts: {}, queue: [], themes: {}, scroll: {}, pins: [], callLog: [],
      settings: {}, inputs: {} };
  }
  function readJsonStorage(key) {
    try { const v = JSON.parse(localStorage.getItem(key) || "null");
      return (v && typeof v === "object") ? v : null; } catch { return null; }
  }
  function migrateLegacyProgress() {
    /* Pre-autosave keys were global (shared-browser leak for call log /
       themes). Claim them into this account once, then remove them. */
    let changed = false;
    try {
      const legacyLog = JSON.parse(localStorage.getItem("nexus2-call-log") || "[]");
      if (Array.isArray(legacyLog) && legacyLog.length && !progress.callLog.length) {
        progress.callLog = legacyLog.slice(0, 50); changed = true;
      }
      localStorage.removeItem("nexus2-call-log");
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith("nexus2-msg-theme-")) {
          const conv = k.slice("nexus2-msg-theme-".length);
          if (/^(u:[a-z0-9_.-]+|g:.+)$/.test(conv) && !(conv in progress.themes))
            progress.themes[conv] = localStorage.getItem(k) || "glass";
          localStorage.removeItem(k); changed = true;
        }
      }
      if (progress.settings.sound === undefined) {
        const v = localStorage.getItem("nexus2-messages-sound");
        if (v) progress.settings.sound = v !== "off";
      }
      if (progress.settings.typingPreview === undefined) {
        const v = localStorage.getItem("nexus2-messages-typing-preview");
        if (v) progress.settings.typingPreview = v === "on";
      }
    } catch {}
    return changed;
  }
  function loadProgressFor(user) {
    const scope = scopeFor(user);
    if (progress && progressScope === scope) {
      progress.account = defaultProgress(user).account;
      return progress;
    }
    if (progress) persistProgress(true, false);
    progressScope = scope;
    const saved = readJsonStorage(PROGRESS_PREFIX + scope);
    progress = { ...defaultProgress(user), ...(saved || {}) };
    progress.account = defaultProgress(user).account;
    for (const k of ["drafts", "themes", "scroll", "settings", "inputs"])
      if (!progress[k] || typeof progress[k] !== "object" || Array.isArray(progress[k])) progress[k] = {};
    for (const k of ["queue", "pins", "callLog"])
      if (!Array.isArray(progress[k])) progress[k] = [];
    progressCache = readJsonStorage(CACHE_PREFIX + scope) ||
      { conversations: [], groups: [], threads: {}, cachedAt: 0 };
    if (!progressCache.threads || typeof progressCache.threads !== "object") progressCache.threads = {};
    migrateLegacyProgress();
    try { localStorage.setItem(LAST_SCOPE_KEY, scope); } catch {}
    persistProgress(true, false);
    loadMediaQueueMeta().catch(() => {});
    return progress;
  }
  function progressForSync() {
    if (!progress) return null;
    const { queue, account, ...rest } = progress; // queue stays on this device
    /* Keep the sync payload bounded; local copy keeps everything. */
    const draftEntries = Object.entries(rest.drafts || {})
      .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, 80);
    return { ...rest, drafts: Object.fromEntries(draftEntries) };
  }
  function persistProgress(immediate = false, sync = true) {
    if (!progress || !progressScope) return;
    progress.updatedAt = Date.now();
    try { localStorage.setItem(PROGRESS_PREFIX + progressScope, JSON.stringify(progress)); }
    catch {
      /* Quota: shed cached thread snapshots first, never drafts/queue. */
      try {
        progressCache = { conversations: progressCache?.conversations || [],
          groups: progressCache?.groups || [], threads: {}, cachedAt: Date.now() };
        localStorage.removeItem(CACHE_PREFIX + progressScope);
        localStorage.setItem(PROGRESS_PREFIX + progressScope, JSON.stringify(progress));
      } catch {}
    }
    const note = $("#nxmsgAutosaveNote");
    if (note) note.textContent = "✓ Progress autosaved on this device" +
      (me && !me.guest ? " and synced to your account" : "") +
      " — drafts, chats, settings and unsent messages restore after reloads.";
    if (sync && me && !me.guest && !offlineCachedMode) scheduleProgressSync(immediate);
  }
  function persistCache() {
    if (!progressScope || !progressCache) return;
    clearTimeout(progressCacheTimer);
    progressCacheTimer = setTimeout(() => {
      progressCache.cachedAt = Date.now();
      const threadKeys = Object.keys(progressCache.threads || {});
      if (threadKeys.length > 30)
        for (const k of threadKeys.slice(0, threadKeys.length - 30)) delete progressCache.threads[k];
      try { localStorage.setItem(CACHE_PREFIX + progressScope, JSON.stringify(progressCache)); }
      catch {
        try { progressCache.threads = {};
          localStorage.setItem(CACHE_PREFIX + progressScope, JSON.stringify(progressCache)); } catch {}
      }
    }, 250);
  }
  function scheduleProgressSync(immediate = false) {
    clearTimeout(progressSyncTimer);
    progressSyncTimer = setTimeout(() => syncProgressToServer().catch(() => {}),
      immediate ? 0 : 1200);
  }
  function mergeProgressClient(remote) {
    if (!remote || typeof remote !== "object" || !progress) return;
    const local = progress;
    const newer = (remote.updatedAt || 0) >= (local.updatedAt || 0) ? remote : local;
    const older = newer === remote ? local : remote;
    const merged = { ...local, selected: newer.selected ?? older.selected,
      threadOpen: newer.threadOpen, navView: newer.navView || older.navView,
      drafts: { ...(older.drafts || {}) }, themes: { ...(older.themes || {}), ...(newer.themes || {}) },
      scroll: { ...(older.scroll || {}) },
      pins: [...new Set([...(older.pins || []), ...(newer.pins || [])])],
      settings: { ...(older.settings || {}), ...(newer.settings || {}) },
      inputs: { ...(older.inputs || {}), ...(newer.inputs || {}) },
      queue: local.queue, account: local.account,
      updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0) };
    for (const [k, v] of Object.entries(newer.drafts || {}))
      if (!merged.drafts[k] || (v.updatedAt || 0) >= (merged.drafts[k].updatedAt || 0)) merged.drafts[k] = v;
    for (const [k, v] of Object.entries(newer.scroll || {}))
      if (!merged.scroll[k] || (v.updatedAt || 0) >= (merged.scroll[k].updatedAt || 0)) merged.scroll[k] = v;
    const seen = new Set();
    merged.callLog = [...(newer.callLog || []), ...(older.callLog || [])]
      .filter((c) => { const k = c.at + ":" + c.name + ":" + c.dir;
        if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => b.at - a.at).slice(0, 50);
    progress = merged;
  }
  async function syncProgressToServer() {
    if (!me || me.guest || offlineCachedMode || !progress) return;
    const d = await api("/api/messages/progress", { progress: progressForSync() });
    if (d.progress) { mergeProgressClient(d.progress); persistProgress(true, false); }
  }
  function saveDraftForCurrent() {
    if (!progress) return;
    const key = currentConvKey();
    if (!key) return;
    const text = els.input.value;
    if (text || replyToMsg) {
      progress.drafts[key] = { text: text.slice(0, 2000),
        burnSeconds: Number($("#nxmsgBurn").value || 0),
        replyToId: replyToMsg?.id || null,
        replyText: replyToMsg ? ((replyToMsg.from?.displayName || replyToMsg.from?.username ||
          (replyToMsg.fromMe ? "You" : "")) + ": " +
          (replyToMsg.text || (replyToMsg.media ? "📎 " + replyToMsg.media.kind : ""))) : "",
        updatedAt: Date.now() };
    } else delete progress.drafts[key];
    persistProgress();
  }
  function restoreDraftForCurrent() {
    if (!progress) return;
    const draft = progress.drafts[currentConvKey()];
    els.input.value = draft?.text || "";
    els.input.style.height = "auto";
    els.input.style.height = Math.min(140, els.input.scrollHeight) + "px";
    $("#nxmsgBurn").value = String(draft?.burnSeconds || 0);
    replyToMsg = draft?.replyToId
      ? (messages.find((m) => m.id === draft.replyToId) ||
         { id: draft.replyToId, text: draft.replyText || "", fromMe: false })
      : null;
    $("#nxmsgReplyBar").hidden = !replyToMsg;
    if (replyToMsg) $("#nxmsgReplyText").textContent = "↩ " +
      (draft.replyText || replyToMsg.text || "Reply").slice(0, 140);
  }
  function clearDraftFor(key) {
    if (!progress || !key) return;
    delete progress.drafts[key];
    if (key === currentConvKey()) {
      els.input.value = ""; els.input.style.height = "auto";
      replyToMsg = null; $("#nxmsgReplyBar").hidden = true;
    }
    persistProgress();
  }
  function saveScrollForCurrent() {
    if (!progress) return;
    const key = currentConvKey();
    if (!key || els.thread.hidden) return;
    const el = els.messages;
    progress.scroll[key] = { top: el.scrollTop,
      atBottom: el.scrollHeight - el.scrollTop - el.clientHeight < 90,
      updatedAt: Date.now() };
    persistProgress();
  }
  function cacheConversations() {
    if (!progressCache) return;
    progressCache.conversations = conversations.slice(0, 100);
    progressCache.groups = groupList.slice(0, 100);
    persistCache();
  }
  function cacheCurrentThread() {
    if (!progressCache) return;
    const key = currentConvKey();
    if (!key) return;
    progressCache.threads[key] = {
      peer: peer ? { ...peer } : null,
      group: activeGroup ? { ...activeGroup } : null,
      blocked, updatedAt: Date.now(),
      messages: messages.filter((m) => !m.queued).slice(-120),
    };
    persistCache();
  }
  function queuedFor(key) {
    const textItems = (progress?.queue || []).filter((q) => q.targetKey === key);
    const mediaItems = mediaQueueMeta.filter((q) => q.scope === progressScope && q.targetKey === key);
    return [...textItems, ...mediaItems].sort((a, b) => a.createdAt - b.createdAt);
  }
  function queuedMessageView(q) {
    return { id: "tmp-" + q.clientId, clientId: q.clientId, fromMe: true,
      text: q.text || q.caption || (q.kind === "media" ? "📎 " + (q.name || "file") : ""),
      at: q.createdAt, readAt: null, queued: true, queueKind: q.kind,
      queueStatus: q.status || "queued", queueError: q.lastError || "",
      fogNote: q.kind === "fog" };
  }
  function syncQueuedBubbles() {
    const key = currentConvKey();
    if (!key) return;
    const queued = queuedFor(key);
    const queuedIds = new Set(queued.map((q) => q.clientId));
    messages = messages.filter((m) => !m.queued || queuedIds.has(m.clientId));
    for (const q of queued)
      if (!messages.some((m) => m.clientId === q.clientId || m.id === "tmp-" + q.clientId))
        messages.push(queuedMessageView(q));
    messages.sort((a, b) => a.at - b.at);
  }
  function enqueueText(targetKey, text, opts = {}) {
    const clientId = opts.clientId ||
      Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    const item = { clientId, kind: opts.fogNote ? "fog" : "text", targetKey,
      text: String(text).slice(0, 2000), burnSeconds: Number(opts.burnSeconds || 0),
      replyToId: opts.replyToId || null, createdAt: Date.now(),
      attempts: 0, status: "queued", lastError: "", nextRetryAt: 0 };
    progress.queue.push(item);
    persistProgress(true);
    if (targetKey === currentConvKey()) { syncQueuedBubbles(); renderMessages(); }
    renderConversations();
    flushQueue().catch(() => {});
    return item;
  }
  async function flushQueue(force = false) {
    if (queueFlushing || !me || !progress?.queue?.length) return;
    queueFlushing = true;
    try {
      for (const item of [...progress.queue]) {
        if (!force && item.nextRetryAt && item.nextRetryAt > Date.now()) continue;
        item.status = "sending"; persistProgress(true, false);
        if (item.targetKey === currentConvKey()) { syncQueuedBubbles(); renderMessages(); }
        try {
          const isGroup = item.targetKey.startsWith("g:");
          const d = isGroup
            ? await api("/api/messages/group/send", { groupId: item.targetKey.slice(2),
                text: item.text, clientId: item.clientId, burnSeconds: item.burnSeconds,
                replyToId: item.replyToId, fogNote: item.kind === "fog" })
            : await api("/api/messages/send", { to: item.targetKey.slice(2),
                text: item.text, clientId: item.clientId, burnSeconds: item.burnSeconds,
                replyToId: item.replyToId, fogNote: item.kind === "fog" });
          progress.queue = progress.queue.filter((q) => q.clientId !== item.clientId);
          offlineCachedMode = false;
          if (item.targetKey === currentConvKey()) {
            messages = messages.filter((m) => m.clientId !== item.clientId);
            if (!messages.some((m) => m.id === d.message.id)) messages.push(d.message);
            messages.sort((a, b) => a.at - b.at);
            renderMessages(); cacheCurrentThread();
          }
          persistProgress(true);
          loadConversations();
        } catch (err) {
          item.attempts = (item.attempts || 0) + 1;
          item.status = "queued";
          item.lastError = err.message;
          item.nextRetryAt = Date.now() + Math.min(60000, 3000 * 2 ** Math.min(4, item.attempts));
          persistProgress(true, false);
          if (item.targetKey === currentConvKey()) { syncQueuedBubbles(); renderMessages(); }
          renderConversations();
          break; // likely offline / host waking: retry on reconnect
        }
      }
    } finally { queueFlushing = false; }
  }
  /* Unsent media blobs live in IndexedDB (localStorage cannot hold files). */
  function mediaDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open("nexus-messages-progress", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("mediaQueue", { keyPath: "clientId" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbMedia(op, value) {
    const db = await mediaDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("mediaQueue", op === "getAll" ? "readonly" : "readwrite");
      const store = tx.objectStore("mediaQueue");
      const req = op === "put" ? store.put(value)
        : op === "delete" ? store.delete(value) : store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  }
  async function loadMediaQueueMeta() {
    try {
      const all = await idbMedia("getAll");
      mediaQueueMeta = (all || []).filter((q) => q.scope === progressScope)
        .map(({ blob, ...meta }) => meta);
      if (currentConvKey()) { syncQueuedBubbles(); renderMessages(); }
      renderConversations();
      flushMediaQueue().catch(() => {});
    } catch { mediaQueueMeta = []; }
  }
  async function flushMediaQueue(force = false) {
    if (mediaQueueFlushing || !me || !mediaQueueMeta.length) return;
    mediaQueueFlushing = true;
    try {
      const all = await idbMedia("getAll").catch(() => []);
      for (const item of (all || []).filter((q) => q.scope === progressScope)) {
        if (!force && item.nextRetryAt && item.nextRetryAt > Date.now()) continue;
        try {
          const dataBase64 = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result).split(",")[1] || "");
            r.onerror = reject; r.readAsDataURL(item.blob);
          });
          const isGroup = item.targetKey.startsWith("g:");
          const d = await api("/api/messages/media", {
            ...(isGroup ? { groupId: item.targetKey.slice(2) } : { to: item.targetKey.slice(2) }),
            clientId: item.clientId, name: item.name, mime: item.mime, dataBase64,
            duration: item.duration || null, transcript: item.transcript || null,
            fog: !!item.fog, burnSeconds: item.burnSeconds || 0, text: item.caption || "" });
          await idbMedia("delete", item.clientId);
          mediaQueueMeta = mediaQueueMeta.filter((q) => q.clientId !== item.clientId);
          offlineCachedMode = false;
          if (item.targetKey === currentConvKey()) {
            messages = messages.filter((m) => m.clientId !== item.clientId);
            if (!messages.some((m) => m.id === d.message.id)) messages.push(d.message);
            renderMessages(); cacheCurrentThread();
          }
          loadConversations();
        } catch (err) {
          item.attempts = (item.attempts || 0) + 1;
          item.lastError = err.message;
          item.nextRetryAt = Date.now() + Math.min(60000, 3000 * 2 ** Math.min(4, item.attempts));
          await idbMedia("put", item).catch(() => {});
          await loadMediaQueueMeta().catch(() => {});
          break;
        }
      }
    } finally { mediaQueueFlushing = false; }
  }
  function safeMessagesTarget() {
    const params = new URLSearchParams(location.search);
    const raw = params.get("returnTo") || params.get("next") || "";
    let target = "";
    if (/^\/messages(?=[/?#]|$)/.test(raw) && !raw.includes("\\")) target = raw;
    else if (params.get("with")) target = "/messages?with=" + encodeURIComponent(params.get("with"));
    else if (params.get("group")) target = "/messages?group=" + encodeURIComponent(params.get("group"));
    else if (params.get("join")) target = "/messages?join=" + encodeURIComponent(params.get("join"));
    return target || "/messages";
  }
  function clearPrivateUi() {
    peer = null; activeGroup = null; blocked = false;
    conversations = []; groupList = []; messages = []; replyToMsg = null; webUsers = [];
    els.input.value = ""; els.search.value = ""; els.results.innerHTML = "";
    els.convs.innerHTML = ""; els.messages.innerHTML = "";
    els.thread.hidden = true; els.empty.hidden = false;
    els.root.classList.remove("thread-open");
    const log = $("#nxmsgCallLog"); if (log) log.innerHTML = "";
  }
  function applyProgressToUi() {
    if (!progress) return;
    syncSettingsToggles();
    const inputs = progress.inputs || {};
    if (inputs.search) els.search.value = inputs.search;
    const setVal = (sel, v) => { const el = $(sel); if (el && v) el.value = v; };
    setVal("#nxmsgMsgSearch", inputs.messageSearch);
    setVal("#nxmsgKeypadDisplay", inputs.keypad);
    setVal("#nxmsgGroupName", inputs.groupName);
    setVal("#nxmsgGroupMembers", inputs.groupMembers);
    setVal("#nxmsgJoinCode", inputs.joinCode);
    setNavView(progress.navView || "contacts", false);
  }
  async function enterMessages(user, serverProgress, opts = {}) {
    const scope = scopeFor(user);
    if (me && progressScope && progressScope !== scope) {
      saveDraftForCurrent(); saveScrollForCurrent(); persistProgress(true, false);
      stopRealtime(); clearPrivateUi();
    }
    me = user; offlineCachedMode = !!opts.offlineCached;
    loadProgressFor(user);
    if (serverProgress) mergeProgressClient(serverProgress);
    if (progress && progress.settings.viewWebUsers === undefined && me.viewWebUsers !== undefined)
      progress.settings.viewWebUsers = me.viewWebUsers !== false;
    else if (progress && me && !me.guest && !offlineCachedMode &&
        progress.settings.viewWebUsers !== undefined &&
        (progress.settings.viewWebUsers !== false) !== (me.viewWebUsers !== false))
      api("/api/messages/settings", { viewWebUsers: progress.settings.viewWebUsers !== false })
        .then((d) => { if (d.user) me = d.user; }).catch(() => {});
    applyProgressToUi();
    const target = opts.target || safeMessagesTarget();
    try { history.replaceState(null, "", target); } catch {}
    await showInbox({ target, inbox: opts.inbox || null });
    persistProgress(true);
    flushQueue().catch(() => {});
    flushMediaQueue().catch(() => {});
  }
  function exportProgressBackup() {
    if (!me || !progress) { toast("Sign in first, then export your backup."); return; }
    const finish = (serverExport) => {
      const backup = { app: "Nexus Messages backup", version: 2,
        exportedAt: new Date().toISOString(),
        account: { username: me.username, displayName: me.displayName, guest: !!me.guest },
        progress: { ...progress, queue: progress.queue },
        cache: progressCache, server: serverExport || null,
        vault: (() => { try { return JSON.parse(
          localStorage.getItem(VAULT_PREFIX + me.username) || "null"); } catch { return null; } })(),
        note: "Contains your drafts/unsent queue/settings and cached conversations. No password. Keep it private." };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "nexus-messages-backup-" + me.username + ".json";
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast("Backup exported — keep that file private");
    };
    if (me.guest || offlineCachedMode) finish(null);
    else api("/api/messages/export").then(finish).catch(() => finish(null));
  }
  async function importProgressBackup(file) {
    if (!me || !progress || !file) return;
    try {
      const backup = JSON.parse(await file.text());
      const imported = backup.progress || backup;
      if (!imported || typeof imported !== "object") throw new Error("That file is not a Nexus Messages backup.");
      if (backup.account?.username && backup.account.username !== me.username &&
          !confirm("This backup is for @" + backup.account.username +
            ", but you are signed in as @" + me.username + ". Import it anyway?"))
        return;
      mergeProgressClient(imported);
      if (Array.isArray(imported.queue)) {
        const have = new Set(progress.queue.map((q) => q.clientId));
        for (const q of imported.queue)
          if (q?.clientId && !have.has(q.clientId)) progress.queue.push(q);
      }
      if (backup.cache?.threads) {
        progressCache = backup.cache;
        persistCache();
      }
      applyProgressToUi(); persistProgress(true);
      await loadConversations();
      const sel = progress.selected;
      if (sel?.type === "group") openGroup(sel.id);
      else if (sel?.type === "dm") openConversation(sel.username);
      flushQueue(true).catch(() => {});
      toast("Backup imported ✓ Progress restored");
    } catch (err) { toast(err.message || "Could not import that backup."); }
  }
  $("#nxmsgExportBtn")?.addEventListener("click", exportProgressBackup);
  $("#nxmsgImportBtn")?.addEventListener("click", () => $("#nxmsgImportFile")?.click());
  $("#nxmsgImportFile")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (file) importProgressBackup(file);
  });
  $("#nxmsgPinBtn")?.addEventListener("click", () => {
    const key = currentConvKey();
    if (!key || !progress) return;
    progress.pins = progress.pins.includes(key)
      ? progress.pins.filter((k) => k !== key) : [key, ...progress.pins];
    persistProgress(); renderPeer(); renderConversations();
    toast(progress.pins.includes(key) ? "📌 Pinned to the top" : "Unpinned");
  });
  els.messages.addEventListener("scroll", () => {
    clearTimeout(saveScrollForCurrent._t);
    saveScrollForCurrent._t = setTimeout(saveScrollForCurrent, 200);
  }, { passive: true });
  for (const [sel, key] of [["#nxmsgSearch", "search"], ["#nxmsgMsgSearch", "messageSearch"],
      ["#nxmsgKeypadDisplay", "keypad"], ["#nxmsgGroupName", "groupName"],
      ["#nxmsgGroupMembers", "groupMembers"], ["#nxmsgJoinCode", "joinCode"]]) {
    $(sel)?.addEventListener("input", (e) => {
      if (!progress) return;
      progress.inputs[key] = e.target.value.slice(0, 300);
      persistProgress();
    });
  }
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && me) { loadConversations(); checkSession().catch(() => {}); }
  });
  window.addEventListener("pagehide", () => {
    saveDraftForCurrent(); saveScrollForCurrent(); persistProgress(true, false); saveVault();
  });
  setInterval(() => { if (me && !me.guest) saveVault(); }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { saveDraftForCurrent(); saveScrollForCurrent(); persistProgress(true, false); }
    else { flushQueue().catch(() => {}); flushMediaQueue().catch(() => {});
      if (me) { loadConversations(); checkSession().catch(() => {}); } }
  });
  window.addEventListener("online", () => {
    toast("Back online — sending anything queued…");
    if (offlineCachedMode) checkSession().catch(() => {});
    flushQueue(true).catch(() => {}); flushMediaQueue(true).catch(() => {});
    loadConversations(); scheduleProgressSync(true);
  });
  window.addEventListener("offline", () => {
    saveDraftForCurrent(); persistProgress(true, false);
    toast("Offline — drafts and unsent messages are saved on this device");
  });
  setInterval(() => { flushQueue().catch(() => {}); flushMediaQueue().catch(() => {}); }, 15000);
  async function checkSession() {
    const d = await api("/api/messages/me");
    if (d.user) {
      if (offlineCachedMode || !me || scopeFor(d.user) !== progressScope)
        await enterMessages(d.user, d.progress, { inbox: d.inbox || null });
      else { offlineCachedMode = false; if (d.inbox) applyInbox(d.inbox); }
    } else if (offlineCachedMode) {
      offlineCachedMode = false; me = null; stopRealtime(); clearPrivateUi(); showAuth();
      toast("Your Nexus Messages session ended. Sign in again — saved progress will restore.");
    }
    return d;
  }



  /* ---- device vault: account survives a server reset on this device ----
     Encrypted with a key derived from the Messages password (PBKDF2 +
     AES-GCM). The password itself is never stored. If Render Free storage
     resets and the server forgets the account, sign-in unlocks the vault,
     recreates the SAME username, and restores chats/drafts/progress. */
  const VAULT_PREFIX = "nexus2-messages-vault-v1:";
  const PENDING_RESTORE_KEY = "nexus2-messages-pending-restore";
  let vaultKey = null, vaultSalt = null, vaultTimer = null;
  const b64 = (buf) => { let t = ""; const u = new Uint8Array(buf);
    for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(t); };
  const unb64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  async function deriveVaultKey(pw, salt) {
    const base = await crypto.subtle.importKey("raw",
      new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  function vaultSnapshot() {
    return { version: 1, savedAt: Date.now(),
      account: { username: me.username, displayName: me.displayName || me.username,
        discoverable: me.discoverable !== false, viewWebUsers: viewWebUsersOn() },
      progress: progress ? { ...progress } : null,
      cache: progressCache || null,
      inbox: { conversations, groups: groupList } };
  }
  async function saveVault() {
    if (!me || me.guest || !vaultKey || !vaultSalt || !crypto?.subtle) return;
    try {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, vaultKey,
        new TextEncoder().encode(JSON.stringify(vaultSnapshot())));
      localStorage.setItem(VAULT_PREFIX + me.username, JSON.stringify(
        { v: 1, salt: b64(vaultSalt), iv: b64(iv), data: b64(data), savedAt: Date.now() }));
    } catch {}
  }
  async function unlockVault(username, pw) {
    let blob = null;
    try { blob = JSON.parse(localStorage.getItem(VAULT_PREFIX + username) || "null"); } catch {}
    if (!blob?.data || !crypto?.subtle) return null;
    const salt = unb64(blob.salt);
    const key = await deriveVaultKey(pw, salt);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unb64(blob.iv) }, key, unb64(blob.data));
    const snap = JSON.parse(new TextDecoder().decode(plain));
    if (snap?.account?.username !== username) return null;
    vaultKey = key; vaultSalt = salt;
    return snap;
  }
  async function armVault(pw) {
    if (!crypto?.subtle || !me) return;
    try {
      let blob = null;
      try { blob = JSON.parse(localStorage.getItem(VAULT_PREFIX + me.username) || "null"); } catch {}
      vaultSalt = blob?.salt ? unb64(blob.salt) : crypto.getRandomValues(new Uint8Array(16));
      vaultKey = await deriveVaultKey(pw, vaultSalt);
      await saveVault();
    } catch {}
  }
  function seedRestoredLocal(user, snap) {
    const scope = scopeFor(user);
    const prog = snap.progress && typeof snap.progress === "object" ? { ...snap.progress } : {};
    prog.account = { id: user.id, username: user.username,
      displayName: user.displayName || user.username, guest: false };
    try {
      localStorage.setItem(PROGRESS_PREFIX + scope, JSON.stringify(prog));
      if (snap.cache) localStorage.setItem(CACHE_PREFIX + scope, JSON.stringify(snap.cache));
      localStorage.setItem(LAST_SCOPE_KEY, scope);
    } catch {}
    const inbox = snap.inbox || { conversations: snap.cache?.conversations || [],
      groups: snap.cache?.groups || [] };
    for (const c of inbox.conversations || []) c.localOnly = true;
    for (const c of inbox.groups || []) c.localOnly = true;
    return inbox;
  }
  async function restoreAccountFromDevice(username, pw, btn) {
    const snap = await unlockVault(username, pw).catch(() => null);
    if (!snap) return null;
    btn.textContent = "Restoring your account from this device…";
    const data = await api("/api/messages/register", { username,
      displayName: snap.account.displayName || username, password: pw,
      discoverable: snap.account.discoverable !== false,
      viewWebUsers: snap.account.viewWebUsers !== false });
    const user = data.user;
    const inbox = seedRestoredLocal(user, snap);
    await enterMessages(user, null, { inbox });
    scheduleProgressSync(true); saveVault();
    toast("Account restored from this device ✓ Same username, chats and drafts are back.");
    return user;
  }

  /* ---------------- auth ---------------- */
  function setAuthMode(mode) {
    authMode = mode;
    $("#nxmsgTabLogin").classList.toggle("on", mode === "login");
    $("#nxmsgTabRegister").classList.toggle("on", mode === "register");
    $("#nxmsgDisplayWrap").hidden = mode !== "register";
    $("#nxmsgDiscoverWrap").hidden = mode !== "register";
    $("#nxmsgAuthBtn").textContent = mode === "register" ? "Create Nexus account" : "Sign in";
    $("#nxmsgPassword").autocomplete = mode === "register" ? "new-password" : "current-password";
    /* keep any visible error when re-applying the same mode after submit */
  }
  $("#nxmsgTabLogin").addEventListener("click", () => { $("#nxmsgAuthError").textContent = ""; setAuthMode("login"); });
  $("#nxmsgTabRegister").addEventListener("click", () => { $("#nxmsgAuthError").textContent = ""; setAuthMode("register"); });
  $("#nxmsgAuthForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#nxmsgAuthBtn"); btn.disabled = true;
    const errEl = $("#nxmsgAuthError"); errEl.textContent = "";
    const username = $("#nxmsgUsername").value.trim().toLowerCase().replace(/^@/, "");
    const password = $("#nxmsgPassword").value;
    try {
      if (!/^[a-z0-9_.-]{3,24}$/.test(username))
        throw new Error("Username must be 3-24 characters: letters, numbers, _ . - (no spaces or @).");
      if (!password) throw new Error("Enter your Nexus Messages password.");
      if (authMode === "register" && password.length < 8)
        throw new Error("Password must be at least 8 characters for a new account.");
      btn.textContent = authMode === "register" ? "Creating account…" : "Signing in…";
      let data;
      try {
        data = await api("/api/messages/" + authMode, {
          username,
          displayName: $("#nxmsgDisplay").value.trim(),
          password: password,
          discoverable: $("#nxmsgDiscoverable").checked,
        });
      } catch (err) {
        if (authMode === "login" && err.code === "account_not_found") {
          const restored = await restoreAccountFromDevice(username, password, btn)
            .catch(() => null);
          if (restored) return;
          errEl.textContent = "We could not find @" + username + " on the server, and no saved copy on this device unlocked with that password. Check the password, import a backup below, or create the account again with the same username.";
          $("#nxmsgRecovery")?.removeAttribute("hidden");
          return;
        }
        throw err;
      }
      /* Verify the session cookie stuck before showing the inbox, so a
         cookie-blocking browser gets a clear message, not a silent
         bounce back to sign-in on reload. */
      btn.textContent = "Loading your chats…";
      let check = await api("/api/messages/me").catch(() => ({}));
      if (!check.user) { await new Promise((r) => setTimeout(r, 700));
        check = await api("/api/messages/me").catch(() => ({})); }
      const signedInUser = check.user || data.user;
      if (!signedInUser) throw new Error("Sign-in did not return an account. Try again.");
      try { localStorage.setItem("nexus2-messages-username", signedInUser.username); } catch {}
      /* Straight to the Messages inbox (restoring saved progress), never
         back to the homepage/auth screen. Safe /messages return targets
         (with/group/join) are preserved; anything else is ignored. */
      await enterMessages(signedInUser, check.progress || data.progress,
        { inbox: check.inbox || data.inbox || null });
      await armVault(password);
      try {
        const pending = JSON.parse(localStorage.getItem(PENDING_RESTORE_KEY) || "null");
        if (pending?.progress) {
          localStorage.removeItem(PENDING_RESTORE_KEY);
          mergeProgressClient(pending.progress);
          if (pending.cache) { progressCache = pending.cache; persistCache(); }
          applyProgressToUi(); persistProgress(true); await loadConversations();
          toast("Backup restored ✓");
        }
      } catch {}
      toast(check.user ? "Signed in as @" + signedInUser.username + " — chats loaded ✓"
        : "Signed in — chats loaded. If reload asks again, allow cookies for Nexus (not private/incognito).");
    } catch (err) { errEl.textContent = err.message; }
    finally { btn.disabled = false; setAuthMode(authMode); }
  });
  $("#nxmsgAuthImportBtn")?.addEventListener("click", () => $("#nxmsgAuthImportFile")?.click());
  $("#nxmsgAuthImportFile")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      const username = backup.account?.username;
      if (backup.vault?.data && username) {
        localStorage.setItem(VAULT_PREFIX + username, JSON.stringify(backup.vault));
        $("#nxmsgUsername").value = username;
        $("#nxmsgAuthError").textContent = "";
        toast("Backup loaded ✓ Enter your password and tap Sign in — your account and chats will restore.");
        $("#nxmsgPassword").focus();
      } else if (backup.progress) {
        localStorage.setItem(PENDING_RESTORE_KEY, JSON.stringify(
          { progress: backup.progress, cache: backup.cache || null }));
        if (username) $("#nxmsgUsername").value = username;
        toast("Backup loaded ✓ Sign in (or create the same username) and it will restore.");
      } else throw new Error("That file is not a Nexus Messages backup.");
    } catch (err) { $("#nxmsgAuthError").textContent = err.message; }
  });
  $("#nxmsgLogoutBtn").addEventListener("click", async () => {
    endCall(false); endGroupCall(false);
    /* Save everything first; scoped progress stays locked on this device
       and only this same account can restore it after signing back in. */
    saveDraftForCurrent(); saveScrollForCurrent(); persistProgress(true, false);
    await Promise.race([syncProgressToServer().catch(() => {}),
      new Promise((r) => setTimeout(r, 1500))]);
    await api("/api/messages/logout", {}).catch(() => {});
    try { localStorage.removeItem(LAST_SCOPE_KEY); } catch {}
    me = null; vaultKey = null; offlineCachedMode = false; stopRealtime(); clearPrivateUi(); showAuth();
    toast("Signed out. Your saved progress will restore when you sign back in.");
  });
  $("#nxmsgSettingsBtn").addEventListener("click", () => {
    const el = $("#nxmsgSettings"); el.hidden = !el.hidden;
    $("#nxmsgDiscoverToggle").checked = me?.discoverable !== false;
  });
  $("#nxmsgDiscoverToggle").addEventListener("change", async (e) => {
    try {
      const d = await api("/api/messages/settings", { discoverable: e.target.checked });
      me = d.user;
      if (progress) { progress.settings.discoverable = e.target.checked; persistProgress(); }
      toast(e.target.checked ? "People can find you by username" : "Hidden from username search");
    } catch (err) { toast(err.message); }
  });

  function showAuth() {
    els.auth.hidden = false; els.inbox.hidden = true;
    $("#nxmsgBottomNav").hidden = true;
    els.thread.hidden = true; els.empty.hidden = false;
    els.root.classList.remove("thread-open");
  }
  function applyInbox(d) {
    if (!d || typeof d !== "object") return false;
    const serverConvs = Array.isArray(d.conversations) ? d.conversations : [];
    const serverGroups = Array.isArray(d.groups) ? d.groups : [];
    const haveU = new Set(serverConvs.map((c) => c.user.username));
    const haveG = new Set(serverGroups.map((c) => c.group.id));
    conversations = [...serverConvs,
      ...conversations.filter((c) => c.localOnly && !haveU.has(c.user.username))];
    groupList = [...serverGroups,
      ...groupList.filter((c) => c.localOnly && !haveG.has(c.group.id))];
    offlineCachedMode = false;
    cacheConversations(); renderConversations();
    return true;
  }
  async function showInbox(opts = {}) {
    els.auth.hidden = true; els.inbox.hidden = false;
    $("#nxmsgBottomNav").hidden = false;
    $("#nxmsgMyAvatar").textContent = initial(me);
    $("#nxmsgMyName").textContent = me.displayName || me.username;
    $("#nxmsgMyHandle").textContent = me.guest ? "guest" : "@" + me.username;
    if (progress) setNavView(progress.navView || "contacts", false);
    /* Chats NOW: snapshot from sign-in/session, else this device's cached
       inbox for this account — never a blank/stuck sign-in screen. */
    if (!applyInbox(opts.inbox)) {
      conversations = progressCache?.conversations || conversations;
      groupList = progressCache?.groups || groupList;
      renderConversations();
    }
    applyViewWebUsers();
    if (viewWebUsersOn()) loadWebUsers().catch(() => {});
    startRealtime(); warmCallSetup();
    const refresh = loadConversations(); // background refresh, deduped
    const target = opts.target || safeMessagesTarget();
    const params = new URLSearchParams(target.split("?")[1] || "");
    if (params.get("group")) await openGroup(params.get("group"));
    else if (params.get("with")) await openConversation(params.get("with"));
    else if (!params.get("join") && progress?.selected && (progress.threadOpen ||
        !window.matchMedia("(max-width: 820px)").matches)) {
      /* Restore the exact conversation/room/group left open. */
      if (progress.selected.type === "group") await openGroup(progress.selected.id);
      else await openConversation(progress.selected.username);
    }
    await refresh.catch(() => {});
    renderConversations();
  }

  /* ---------------- conversations ---------------- */
  let inboxLoadPromise = null;
  function loadConversations() {
    if (!me) return Promise.resolve();
    if (inboxLoadPromise) return inboxLoadPromise;
    inboxLoadPromise = (async () => {
      try {
        const d = await api("/api/messages/conversations");
        applyInbox(d);
        loadWebUsers().catch(() => {});
      } catch (err) {
        if (/sign in/i.test(err.message) && !offlineCachedMode &&
            !conversations.length && !groupList.length) { showAuth(); return; }
        /* Offline / host waking / session hiccup: keep cached chats visible. */
        conversations = progressCache?.conversations || conversations;
        groupList = progressCache?.groups || groupList;
        renderConversations();
      } finally { inboxLoadPromise = null; }
    })();
    return inboxLoadPromise;
  }
  function renderConversations() {
    const showPeople = viewWebUsersOn();
    els.convs.innerHTML = ((showPeople && conversations.length) || groupList.length) ? "" :
      (showPeople
        ? '<p class="nxmsg-note">No conversations yet. Search a Nexus username, or create a group chat.</p>'
        : '<p class="nxmsg-note">Web users are hidden. Turn on “View web users” above to see people. Group chats still show here.</p>');
    const pinRank = (key) => { const i = (progress?.pins || []).indexOf(key);
      return i < 0 ? 9999 : i; };
    const draftNote = (key) => progress?.drafts?.[key]?.text
      ? "✏️ Draft: " + progress.drafts[key].text : "";
    const queuedNote = (key) => queuedFor(key).length
      ? "🕐 " + queuedFor(key).length + " unsent saved" : "";
    const sortedGroups = [...groupList].sort((a, b) =>
      pinRank(convKeyOf("group", a.group.id)) - pinRank(convKeyOf("group", b.group.id)));
    const sortedConvs = (showPeople ? [...conversations] : []).sort((a, b) =>
      pinRank(convKeyOf("dm", a.user.username)) - pinRank(convKeyOf("dm", b.user.username)));
    for (const c of sortedGroups) {
      const key = convKeyOf("group", c.group.id);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nxmsg-conv" + (key === (currentConvKey() || selectedConvKey()) ? " on" : "");
      b.innerHTML = `<span class="nxmsg-avatar nxmsg-group-avatar">👥</span>
        <span class="nxmsg-conv-meta"><strong>${progress?.pins?.includes(key) ? "📌 " : ""}${esc(c.group.name)}</strong>
        <small>${esc(queuedNote(key) || draftNote(key)) ||
          (c.typingUsers?.length ? esc(c.typingUsers.join(", ")) + " typing…" :
          esc((c.localOnly ? "Saved on this device · " : "") + (c.lastMessage?.fromMe ? "You: " : "") + (c.lastMessage?.text ||
            c.group.memberCount + " people")))}</small></span>
        ${c.unread ? `<span class="nxmsg-badge">${c.unread}</span>` : ""}`;
      b.addEventListener("click", () => openGroup(c.group.id));
      els.convs.appendChild(b);
    }
    for (const c of sortedConvs) {
      const key = convKeyOf("dm", c.user.username);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nxmsg-conv" + (key === (currentConvKey() || selectedConvKey()) ? " on" : "");
      b.innerHTML = `<span class="nxmsg-avatar">${esc(initial(c.user))}</span>
        <span class="nxmsg-conv-meta"><strong>${progress?.pins?.includes(key) ? "📌 " : ""}${esc(c.user.displayName || c.user.username)}</strong>
        <small>${esc(queuedNote(key) || draftNote(key)) ||
          (c.typing ? "typing…" : esc((c.localOnly ? "Saved on this device · " : "") + (c.lastMessage?.fromMe ? "You: " : "") + (c.lastMessage?.text || "@" + c.user.username)))}</small></span>
        <span class="nxmsg-dot${c.user.online ? " on" : ""}" title="${c.user.online ? "Online" : "Offline"}"></span>
        ${c.unread ? `<span class="nxmsg-badge">${c.unread}</span>` : ""}`;
      b.addEventListener("click", () => openConversation(c.user.username));
      els.convs.appendChild(b);
    }
    renderWebUsers();
    const unreadTotal = conversations.reduce((n, c) => n + (c.unread || 0), 0) +
      groupList.reduce((n, c) => n + (c.unread || 0), 0);
    document.title = (unreadTotal ? "(" + unreadTotal + ") " : "") + "Nexus Messages";
  }
  let searchSeq = 0;
  els.search.addEventListener("input", () => {
    if (!viewWebUsersOn()) { els.results.innerHTML = ""; return; }
    const q = els.search.value.trim();
    const seq = ++searchSeq;
    if (q.length < 2) { els.results.innerHTML = ""; return; }
    setTimeout(async () => {
      if (seq !== searchSeq) return;
      try {
        const d = await api("/api/messages/search?q=" + encodeURIComponent(q));
        if (seq !== searchSeq) return;
        els.results.innerHTML = d.users.length ? "" :
          '<p class="nxmsg-note">No Nexus user found. They need a Nexus Messages account and to be findable.</p>';
        for (const u of d.users) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "nxmsg-result";
          b.innerHTML = `<span class="nxmsg-avatar">${esc(initial(u))}</span>
            <span class="nxmsg-conv-meta"><strong>${esc(u.displayName || u.username)}</strong>
            <small>@${esc(u.username)}${u.online ? " · online" : ""}</small></span>
            <span class="nxmsg-dot${u.online ? " on" : ""}"></span>`;
          b.addEventListener("click", () => { els.results.innerHTML = ""; els.search.value = ""; openConversation(u.username); });
          els.results.appendChild(b);
        }
      } catch (err) { toast(err.message); }
    }, 250);
  });

  async function openConversation(ref) {
    saveDraftForCurrent(); saveScrollForCurrent();
    const key = convKeyOf("dm", ref);
    try {
      const d = await api("/api/messages/conversation?with=" + encodeURIComponent(ref));
      peer = d.user; activeGroup = null; blocked = !!d.blocked; messages = d.messages || [];
      offlineCachedMode = false;
      $("#nxmsgGroupInfo").hidden = true;
      els.empty.hidden = true; els.thread.hidden = false;
      els.root.classList.add("thread-open");
      if (progress) { progress.selected = { type: "dm", username: peer.username };
        progress.threadOpen = true; persistProgress(); }
      syncQueuedBubbles();
      renderPeer(); renderMessages({ restoreScroll: true }); renderConversations();
      restoreDraftForCurrent(); cacheCurrentThread();
      if (d.typing) showPeerTyping();
      markRead(); flushQueue().catch(() => {}); flushMediaQueue().catch(() => {});
      els.input.focus();
    } catch (err) {
      const cached = progressCache?.threads?.[key];
      const conv = conversations.find((c) => c.user.username === String(ref).toLowerCase());
      if (cached?.peer || conv?.user) {
        peer = cached?.peer || conv.user; activeGroup = null;
        blocked = !!cached?.blocked; messages = cached?.messages || [];
        els.empty.hidden = true; els.thread.hidden = false;
        els.root.classList.add("thread-open");
        if (progress) { progress.selected = { type: "dm", username: peer.username };
          progress.threadOpen = true; persistProgress(); }
        syncQueuedBubbles();
        renderPeer(); renderMessages({ restoreScroll: true }); renderConversations();
        restoreDraftForCurrent();
        toast("Offline — showing your saved copy. Drafts/unsent messages are kept.");
      } else toast(err.message);
    }
  }
  async function openGroup(groupId) {
    saveDraftForCurrent(); saveScrollForCurrent();
    const key = convKeyOf("group", groupId);
    try {
      const d = await api("/api/messages/group?id=" + encodeURIComponent(groupId));
      activeGroup = d.group; peer = null; blocked = false; messages = d.messages || [];
      offlineCachedMode = false;
      els.empty.hidden = true; els.thread.hidden = false;
      els.root.classList.add("thread-open");
      if (progress) { progress.selected = { type: "group", id: activeGroup.id };
        progress.threadOpen = true; persistProgress(); }
      syncQueuedBubbles();
      renderPeer(); renderMessages({ restoreScroll: true }); renderConversations(); renderGroupInfo();
      restoreDraftForCurrent(); cacheCurrentThread();
      if (d.typingUsers?.length) showGroupTyping(d.typingUsers);
      markRead(); flushQueue().catch(() => {}); flushMediaQueue().catch(() => {});
      els.input.focus();
    } catch (err) {
      const cached = progressCache?.threads?.[key];
      const conv = groupList.find((c) => c.group.id === groupId);
      if (cached?.group || conv?.group) {
        activeGroup = cached?.group || conv.group; peer = null; blocked = false;
        messages = cached?.messages || [];
        els.empty.hidden = true; els.thread.hidden = false;
        els.root.classList.add("thread-open");
        if (progress) { progress.selected = { type: "group", id: activeGroup.id };
          progress.threadOpen = true; persistProgress(); }
        syncQueuedBubbles();
        renderPeer(); renderMessages({ restoreScroll: true }); renderConversations(); renderGroupInfo();
        restoreDraftForCurrent();
        toast("Offline — showing your saved copy. Drafts/unsent messages are kept.");
      } else toast(err.message);
    }
  }
  function renderPeer() {
    const pinBtn = $("#nxmsgPinBtn");
    if (pinBtn) pinBtn.textContent =
      progress?.pins?.includes(currentConvKey()) ? "📌 Pinned" : "📌 Pin";
    if (activeGroup) {
      $("#nxmsgPeerAvatar").textContent = "👥";
      $("#nxmsgPeerAvatar").classList.add("nxmsg-group-avatar");
      $("#nxmsgPeerName").textContent = activeGroup.name;
      const names = (activeGroup.members || []).map((m) =>
        m.id === me?.id ? "You" : (m.displayName || m.username) + (m.guest ? " (guest)" : ""));
      $("#nxmsgPeerStatus").textContent = activeGroup.memberCount + " people · " + names.join(", ");
      $("#nxmsgBlockBtn").hidden = true;
      $("#nxmsgGroupInfoBtn").hidden = false;
      els.input.disabled = false;
      els.input.placeholder = "Message " + activeGroup.name + "…";
      return;
    }
    $("#nxmsgPeerAvatar").classList.remove("nxmsg-group-avatar");
    $("#nxmsgBlockBtn").hidden = false;
    $("#nxmsgGroupInfoBtn").hidden = true;
    if (!peer) return;
    $("#nxmsgPeerAvatar").textContent = initial(peer);
    $("#nxmsgPeerName").textContent = peer.displayName || peer.username;
    $("#nxmsgPeerStatus").textContent = "@" + peer.username + " · " +
      (peer.online ? "online" : peer.lastSeenAt ? "last seen " + new Date(peer.lastSeenAt).toLocaleString() : "offline");
    $("#nxmsgBlockBtn").textContent = blocked ? "Unblock" : "Block";
    els.input.disabled = blocked;
    els.input.placeholder = blocked ? "You blocked this person" : "Message…";
  }
  let replyToMsg = null;
  function setReplyTo(m) {
    replyToMsg = m;
    $("#nxmsgReplyBar").hidden = false;
    $("#nxmsgReplyText").textContent = "↩ " +
      ((m.from?.displayName || m.from?.username || (m.fromMe ? "You" : "")) + ": " +
      (m.text || (m.media ? "📎 " + m.media.kind : ""))).slice(0, 140);
    els.input.focus(); saveDraftForCurrent();
  }
  $("#nxmsgReplyCancel").addEventListener("click", () => {
    replyToMsg = null; $("#nxmsgReplyBar").hidden = true; saveDraftForCurrent();
  });
  function linkify(text) {
    return esc(text).replace(/(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">$1</a>');
  }
  function youtubeId(url) {
    const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,20})/);
    return m ? m[1] : null;
  }
  function embedHtml(text) {
    const urls = String(text).match(/https?:\/\/[^\s<]+/g) || [];
    let out = "";
    for (const url of urls.slice(0, 2)) {
      const yt = youtubeId(url);
      const spot = url.match(/open\.spotify\.com\/(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
      if (yt) out += `<div class="nxmsg-embed"><iframe loading="lazy" allowfullscreen
        allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
        src="https://www.youtube-nocookie.com/embed/${yt}" title="YouTube video"></iframe></div>`;
      else if (spot) out += `<div class="nxmsg-embed spotify"><iframe loading="lazy"
        allow="encrypted-media" src="https://open.spotify.com/embed/${spot[1]}/${spot[2]}"
        title="Spotify"></iframe></div>`;
      else out += `<div data-link-preview="${esc(url)}"></div>`;
    }
    return out;
  }
  const previewCache = new Map();
  async function loadLinkPreview(el) {
    const url = el.dataset.linkPreview;
    if (!url || el.dataset.done) return;
    el.dataset.done = "1";
    try {
      if (!previewCache.has(url))
        previewCache.set(url, api("/api/messages/link-preview?url=" + encodeURIComponent(url)));
      const d = await previewCache.get(url);
      if (!d.title) return;
      el.innerHTML = `<a class="nxmsg-linkcard" href="${esc(d.url)}" target="_blank" rel="noopener">
        ${d.image ? `<img src="${esc(d.image)}" alt="" loading="lazy">` : ""}
        <span><strong>${esc(d.title)}</strong>
        ${d.description ? `<small>${esc(d.description)}</small>` : ""}
        <small>${esc(d.site || "")}</small></span></a>`;
    } catch {}
  }
  /* ---- Fogged Glass: wipe to reveal, fog creeps back ---- */
  function initFog(box) {
    const canvas = box.querySelector("canvas"), content = box.querySelector(".nxmsg-fog-content");
    const label = box.querySelector(".nxmsg-fog-label");
    if (!canvas || canvas.dataset.ready) return;
    canvas.dataset.ready = "1";
    const paintFog = (alpha) => {
      const r = box.getBoundingClientRect();
      canvas.width = Math.max(50, Math.round(r.width));
      canvas.height = Math.max(50, Math.round(r.height));
      const ctx = canvas.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, `rgba(226,238,250,${alpha})`);
      grad.addColorStop(0.5, `rgba(203,220,240,${alpha})`);
      grad.addColorStop(1, `rgba(232,242,252,${alpha})`);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = `rgba(255,255,255,${alpha * 0.5})`;
      for (let i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.ellipse(Math.random() * canvas.width, Math.random() * canvas.height,
          24 + Math.random() * 55, 10 + Math.random() * 22, Math.random(), 0, 7);
        ctx.fill();
      }
      content.style.filter = `blur(${Math.round(14 * alpha)}px)`;
      label.style.opacity = alpha > 0.55 ? "1" : "0";
    };
    requestAnimationFrame(() => paintFog(0.97));
    let wiping = false, creepTimer = null;
    const wipe = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (canvas.width / r.width);
      const y = (e.clientY - r.top) * (canvas.height / r.height);
      const ctx = canvas.getContext("2d");
      ctx.globalCompositeOperation = "destination-out";
      const grad = ctx.createRadialGradient(x, y, 4, x, y, 46);
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, 46, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      content.style.filter = "blur(0px)";
      label.style.opacity = "0";
    };
    const scheduleCreep = () => {
      clearTimeout(creepTimer);
      creepTimer = setTimeout(() => {
        // Fog creeps back over ~2.5 seconds.
        let step = 0;
        const iv = setInterval(() => {
          step++;
          paintFog(Math.min(0.97, 0.18 + step * 0.11));
          if (step >= 8) clearInterval(iv);
        }, 300);
        box._fogCreep = iv;
      }, 3500);
    };
    canvas.addEventListener("pointerdown", (e) => {
      wiping = true; canvas.setPointerCapture?.(e.pointerId);
      clearTimeout(creepTimer); clearInterval(box._fogCreep);
      wipe(e);
    });
    canvas.addEventListener("pointermove", (e) => { if (wiping) wipe(e); });
    const stop = () => { if (wiping) { wiping = false; scheduleCreep(); } };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
  }
  function renderMessages(opts = {}) {
    const prevKey = renderMessages._key, key = currentConvKey();
    const wasNearBottom = els.messages.scrollHeight -
      els.messages.scrollTop - els.messages.clientHeight < 140;
    const prevTop = els.messages.scrollTop;
    els.messages.innerHTML = "";
    let lastDay = "";
    for (const m of messages) {
      const day = dayLabel(m.at);
      if (day !== lastDay) {
        lastDay = day;
        const d = document.createElement("div"); d.className = "nxmsg-day"; d.textContent = day;
        els.messages.appendChild(d);
      }
      if (m.system) {
        const sys = document.createElement("div");
        sys.className = "nxmsg-system"; sys.textContent = m.text;
        els.messages.appendChild(sys); continue;
      }
      const wrap = document.createElement("div");
      wrap.className = "nxmsg-bubble-wrap" + (m.fromMe ? " me" : "");
      if (activeGroup && !m.fromMe && m.from) {
        const sender = document.createElement("p");
        sender.className = "nxmsg-sender";
        sender.textContent = (m.from.displayName || m.from.username) + (m.from.guest ? " (guest)" : "");
        wrap.appendChild(sender);
      }
      const b = document.createElement("div");
      b.className = "nxmsg-bubble" + (m.fromMe ? " me" : "");
      b.dataset.id = m.id;
      let inner = "";
      if (m.fogNote || m.media?.fog) {
        const fogContent = m.media?.fog
          ? `<img src="${esc(m.media.url)}" alt="Fogged photo">`
          : esc(m.text);
        inner += `<div class="nxmsg-fog" data-fog="1"><div class="nxmsg-fog-content">${fogContent}</div>
          <canvas></canvas><span class="nxmsg-fog-label">🌫️ Wipe to reveal</span></div>`;
        if (m.text && m.media?.fog) inner += esc(m.text);
      } else if (m.replyTo) inner += `<div class="nxmsg-quote"><strong>${esc(m.replyTo.fromName || "Reply")}</strong>${esc(m.replyTo.text)}</div>`;
      if (!m.fogNote && !m.media?.fog && m.media?.kind === "image")
        inner += `<a href="${esc(m.media.url)}" target="_blank" rel="noopener"><img class="nxmsg-media-img" src="${esc(m.media.url)}" alt="${esc(m.media.name)}" loading="lazy"></a>`;
      else if (m.media?.kind === "audio")
        inner += `<audio class="nxmsg-media-audio" controls preload="metadata" src="${esc(m.media.url)}"></audio>` +
          (m.media.duration ? `<small>🎤 Voice note · ${m.media.duration}s</small>` : "");
      else if (m.media?.kind === "video")
        inner += `<video class="nxmsg-media-img" controls preload="metadata" src="${esc(m.media.url)}"></video>`;
      else if (m.media?.kind === "location") {
        const d = 0.01, bbox = [m.media.lon - d, m.media.lat - d, m.media.lon + d, m.media.lat + d].join(",");
        inner += `<div class="nxmsg-location"><iframe loading="lazy" title="Location pin"
          src="https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${m.media.lat},${m.media.lon}"></iframe>
          <a class="nxmsg-file" href="https://www.openstreetmap.org/?mlat=${m.media.lat}&mlon=${m.media.lon}#map=16/${m.media.lat}/${m.media.lon}" target="_blank" rel="noopener">📍 ${esc(m.media.label || "Location pin")} · Open map</a></div>`;
      }
      else if (m.media)
        inner += `<a class="nxmsg-file" href="${esc(m.media.url)}" download>📎 ${esc(m.media.name)} <small>${Math.max(1, Math.round(m.media.size / 1024))} KB</small></a>`;
      if (m.media?.transcript) inner += `<small>📝 ${esc(m.media.transcript)}</small>`;
      if (m.text && !m.fogNote) inner += linkify(m.text) + embedHtml(m.text);
      const readLabel = m.queued
        ? (m.queueStatus === "sending" ? " · Sending…"
           : " · 🕐 Unsent — saved, will retry")
        : m.fromMe
        ? (activeGroup ? (m.readCount ? " · Read by " + m.readCount : " · Sent")
                       : (m.readAt ? " · Read" : " · Sent")) : "";
      const burnLabel = m.expiresAt ? ` <span class="nxmsg-burn">🔥 burns ${new Date(m.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>` : "";
      b.innerHTML = inner + `<small>${timeLabel(m.at)}${readLabel}${burnLabel}</small>`;
      if (m.queued) {
        b.classList.add("nxmsg-queued");
        const retry = document.createElement("button");
        retry.type = "button"; retry.className = "nxmsg-retry";
        retry.textContent = m.queueError ? "Retry now" : "Saved — tap to retry";
        retry.title = m.queueError || "Unsent message saved on this device";
        retry.addEventListener("click", () => {
          for (const q of progress?.queue || []) q.nextRetryAt = 0;
          flushQueue(true).catch(() => {}); flushMediaQueue(true).catch(() => {});
        });
        b.appendChild(retry);
      }
      b.querySelectorAll("[data-link-preview]").forEach((el) => loadLinkPreview(el));
      b.querySelectorAll("[data-fog]").forEach((el) => initFog(el));
      wrap.appendChild(b);
      const reactRow = document.createElement("div");
      reactRow.className = "nxmsg-reactions";
      for (const r of m.reactions || []) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "nxmsg-reaction" + (r.mine ? " mine" : "");
        chip.textContent = r.emoji + " " + r.count;
        chip.title = (r.by || []).join(", ");
        chip.addEventListener("click", () => reactTo(m.id, r.emoji));
        reactRow.appendChild(chip);
      }
      const reactBtn = document.createElement("button");
      reactBtn.type = "button"; reactBtn.className = "nxmsg-react-btn";
      reactBtn.textContent = "☺+"; reactBtn.title = "React";
      reactBtn.setAttribute("aria-label", "React to message");
      reactBtn.addEventListener("click", () => {
        wrap.querySelector(".nxmsg-react-picker")?.remove();
        const picker = document.createElement("div");
        picker.className = "nxmsg-react-picker";
        for (const emoji of ["❤️","👍","😂","😮","😢","🙏","🔥","🎉"]) {
          const eb = document.createElement("button");
          eb.type = "button"; eb.textContent = emoji;
          eb.addEventListener("click", () => { picker.remove(); reactTo(m.id, emoji); });
          picker.appendChild(eb);
        }
        wrap.appendChild(picker);
      });
      reactRow.appendChild(reactBtn);
      const replyBtn = document.createElement("button");
      replyBtn.type = "button"; replyBtn.className = "nxmsg-react-btn";
      replyBtn.textContent = "↩ Reply"; replyBtn.title = "Quote reply";
      replyBtn.addEventListener("click", () => setReplyTo(m));
      reactRow.appendChild(replyBtn);
      wrap.appendChild(reactRow);
      els.messages.appendChild(wrap);
    }
    renderMessages._key = key;
    const savedScroll = progress?.scroll?.[key];
    if (opts.restoreScroll && savedScroll && !savedScroll.atBottom)
      els.messages.scrollTop = savedScroll.top;
    else if (opts.restoreScroll || wasNearBottom || prevKey !== key)
      els.messages.scrollTop = els.messages.scrollHeight;
    else els.messages.scrollTop = prevTop; // reading history: do not yank
    cacheCurrentThread();
  }
  async function reactTo(messageId, emoji) {
    try {
      const d = await api("/api/messages/react", { messageId, emoji });
      const m = messages.find((x) => x.id === messageId);
      if (m) { m.reactions = d.reactions; renderMessages(); }
    } catch (err) { toast(err.message); }
  }
  async function markRead() {
    if (activeGroup) {
      await api("/api/messages/group/read", { groupId: activeGroup.id }).catch(() => {});
    } else if (peer) {
      await api("/api/messages/read", { with: peer.username }).catch(() => {});
    } else return;
    const key = currentConvKey();
    for (const c of conversations)
      if (convKeyOf("dm", c.user.username) === key) c.unread = 0;
    for (const c of groupList)
      if (convKeyOf("group", c.group.id) === key) c.unread = 0;
    cacheConversations(); renderConversations();
    loadConversations();
  }
  $("#nxmsgBack").addEventListener("click", () => {
    saveDraftForCurrent(); saveScrollForCurrent();
    if (progress) { progress.threadOpen = false; persistProgress(); }
    els.root.classList.remove("thread-open"); renderConversations();
  });
  $("#nxmsgBlockBtn").addEventListener("click", async () => {
    if (!peer) return;
    try {
      const d = await api("/api/messages/block", { to: peer.username, blocked: !blocked });
      blocked = d.blocked; renderPeer(); loadConversations();
      toast(blocked ? "Blocked — they cannot message or call you" : "Unblocked");
    } catch (err) { toast(err.message); }
  });

  /* ---------------- sending / typing ---------------- */
  els.input.addEventListener("input", () => {
    saveDraftForCurrent();
    els.input.style.height = "auto";
    els.input.style.height = Math.min(140, els.input.scrollHeight) + "px";
    if ((!peer && !activeGroup) || blocked) return;
    sendTyping(true);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => sendTyping(false), 2500);
  });
  els.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#nxmsgForm").requestSubmit(); }
  });
  const EMOJIS = ["😊","👍","❤️","😂","🎉","🔥","👏","🙏","😎","🤔"];
  let emojiAt = 0;
  $("#nxmsgEmoji")?.addEventListener("click", () => {
    els.input.value += EMOJIS[emojiAt++ % EMOJIS.length];
    els.input.dispatchEvent(new Event("input")); els.input.focus();
  });
  $("#nxmsgPlus")?.addEventListener("click", () => $("#nxmsgFile").click());
  $("#nxmsgBurn")?.addEventListener("change", saveDraftForCurrent);
  async function sendText(text, extra = {}) {
    const key = currentConvKey();
    const item = enqueueText(key, text, {
      burnSeconds: extra.burnSeconds ?? Number($("#nxmsgBurn").value || 0),
      replyToId: replyToMsg?.id || null, fogNote: !!extra.fogNote });
    replyToMsg = null; $("#nxmsgReplyBar").hidden = true;
    return queuedMessageView(item);
  }
  async function runSlash(text) {
    const ai = text.match(/^\/ai\s+(.+)/is), search = text.match(/^\/search\s+(.+)/is);
    if (!ai && !search) return false;
    els.input.value = ""; els.input.style.height = "auto"; saveDraftForCurrent();
    try {
      if (ai) {
        toast("Asking Nexus AI…");
        const res = await fetch("/api/ai", { method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: [{ role: "user", content: ai[1] }] }) });
        const raw = await res.text();
        let answer = raw;
        try { const j = JSON.parse(raw); answer = j.reply || j.text || j.message || raw; } catch {
          answer = raw.split("\n").filter((l) => l.startsWith("data:"))
            .map((l) => { try { return JSON.parse(l.slice(5)).delta || JSON.parse(l.slice(5)).text || ""; } catch { return ""; } })
            .join("") || raw;
        }
        await sendText("🤖 Nexus AI: " + String(answer).trim().slice(0, 1800));
      } else {
        toast("Searching Nexus…");
        const d = await api("/api/search", { q: search[1], type: "web" }).catch(async () => {
          const r = await fetch("/api/search", { method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ q: search[1], type: "web" }) });
          return r.json();
        });
        const top = (d.results || []).slice(0, 3)
          .map((r, i) => (i + 1) + ". " + (r.title || r.url) + "\n" + (r.url || "")).join("\n");
        await sendText("🔎 Nexus search: " + search[1] + "\n" + (top || "No results."));
      }
    } catch (err) { toast(err.message); els.input.value = text; saveDraftForCurrent(); }
    return true;
  }
  $("#nxmsgForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = els.input.value.trim();
    if (!text || (!peer && !activeGroup)) return;
    if (await runSlash(text)) return;
    /* Queue FIRST and persist, then send: a reload/offline/host-wake at
       any point keeps the unsent message and retries it automatically.
       Server clientId dedupe prevents doubles. */
    const key = currentConvKey();
    const burnSeconds = Number($("#nxmsgBurn").value || 0);
    const replyId = replyToMsg?.id || null;
    clearDraftFor(key);
    enqueueText(key, text, { burnSeconds, replyToId: replyId });
  });
  function showGroupTyping(names, preview) {
    els.typing.textContent = names.join(", ") + (names.length > 1 ? " are typing…" : " is typing…") +
      (preview ? " “" + preview + "”" : "");
    els.typing.hidden = false;
    clearTimeout(peerTypingTimer);
    peerTypingTimer = setTimeout(() => { els.typing.hidden = true; }, 6000);
  }
  function showPeerTyping() {
    if (!peer) return;
    els.typing.textContent = (peer.displayName || peer.username) + " is typing…" +
      (showPeerTyping._preview ? " “" + showPeerTyping._preview + "”" : "");
    els.typing.hidden = false;
    clearTimeout(peerTypingTimer);
    peerTypingTimer = setTimeout(() => { els.typing.hidden = true; }, 6000);
  }

  function typingPreview() {
    try {
      return progress?.settings?.typingPreview === true ||
        localStorage.getItem("nexus2-messages-typing-preview") === "on"
        ? els.input.value.trim().slice(0, 200) : null;
    } catch { return null; }
  }
  function sendTyping(typing) {
    if (!peer && !activeGroup) return;
    if (socket && socket.readyState === 1) {
      try {
        socket.send(JSON.stringify(activeGroup
          ? { kind: "typing", groupId: activeGroup.id, typing, preview: typingPreview() }
          : { kind: "typing", to: peer.username, typing, preview: typingPreview() }));
        return;
      } catch {}
    }
    if (activeGroup) api("/api/messages/group/typing", { groupId: activeGroup.id, typing, preview: typingPreview() }).catch(() => {});
    else api("/api/messages/typing", { to: peer.username, typing, preview: typingPreview() }).catch(() => {});
  }

  /* ---------------- realtime: WebSocket, SSE + polling fallback ---------------- */
  function onMessageEvent(data) {
    const m = data.message, from = data.from;
    if (!activeGroup && peer && from && peer.id === from.id) {
      if (!messages.some((x) => x.id === m.id)) { messages.push(m); renderMessages(); }
      els.typing.hidden = true; markRead();
      if (document.hidden) notifyIncoming(from.displayName || from.username, m.text || "New message");
    } else if (from) {
      toast("New message from " + (from.displayName || from.username));
      notifyIncoming((from.displayName || from.username) + " · Nexus Messages", m.text || "New message");
    }
    loadConversations();
  }
  function onGroupMessageEvent(data) {
    const m = data.message, g = data.group;
    if (activeGroup && g && activeGroup.id === g.id) {
      if (!messages.some((x) => x.id === m.id)) { messages.push(m); renderMessages(); }
      els.typing.hidden = true; markRead();
      if (document.hidden) notifyIncoming(g.name, (m.from?.displayName || "") + ": " + (m.text || "New message"));
    } else if (g) {
      toast("New message in " + g.name);
      notifyIncoming(g.name + " · Nexus Messages",
        (m.from?.displayName || m.from?.username || "") + ": " + (m.text || "New message"));
    }
    loadConversations();
  }
  function handleEvent(event, data) {
    if (event === "message") onMessageEvent(data);
    else if (event === "group-message") onGroupMessageEvent(data);
    else if (event === "sent") loadConversations();
    else if (event === "typing") {
      if (!activeGroup && peer && data.from?.id === peer.id) {
        showPeerTyping._preview = data.preview || null;
        if (data.typing) showPeerTyping(); else els.typing.hidden = true;
      }
      loadConversations();
    } else if (event === "group-typing") {
      if (activeGroup && data.groupId === activeGroup.id) {
        if (data.typing) showGroupTyping([data.from?.displayName || data.from?.username || "Someone"], data.preview);
        else els.typing.hidden = true;
      }
      loadConversations();
    } else if (event === "read") {
      if (!activeGroup && peer && data.by?.id === peer.id) {
        for (const m of messages) if (m.fromMe && !m.readAt) m.readAt = data.readAt;
        renderMessages();
      }
    } else if (event === "group-read") {
      if (activeGroup && data.groupId === activeGroup.id) {
        for (const m of messages) if (m.fromMe) m.readCount = (m.readCount || 0) + 1;
        renderMessages();
      }
    } else if (event === "group-updated") {
      if (activeGroup && data.group?.id === activeGroup.id) {
        activeGroup = data.group; renderPeer(); renderGroupInfo();
        if (data.message && !messages.some((x) => x.id === data.message.id)) {
          messages.push(data.message); renderMessages();
        }
      } else if (data.action === "created" || data.action === "joined" || data.action === "added")
        toast("👥 " + (data.group?.name || "Group") + " — you are in a group chat");
      loadConversations();
    } else if (event === "reaction") {
      const m = messages.find((x) => x.id === data.messageId);
      if (m) { m.reactions = data.reactions; renderMessages(); }
    } else if (event === "watch") onWatchEvent(data);
    else if (event === "call") onCallSignal(data);
  }
  function startSseFallback() {
    if (!realtimeOn || events) return;
    try {
      events = new EventSource("/api/messages/events");
      events.addEventListener("ready", () => { els.live.classList.add("on");
        flushQueue().catch(() => {}); flushMediaQueue().catch(() => {}); });
      for (const ev of ["message", "group-message", "sent", "typing", "group-typing", "read", "group-read", "group-updated", "reaction", "watch", "call"])
        events.addEventListener(ev, (e) => { try { handleEvent(ev, JSON.parse(e.data)); } catch {} });
      events.onerror = () => els.live.classList.remove("on");
    } catch { events = null; }
  }
  function connectWebSocket() {
    if (!realtimeOn || (socket && socket.readyState <= 1)) return;
    let ws;
    try {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(proto + "//" + location.host + "/api/messages/ws");
    } catch { startSseFallback(); scheduleWsReconnect(); return; }
    socket = ws;
    ws.onopen = () => {
      wsBackoffMs = 1000;
      els.live.classList.add("on");
      els.live.title = "Realtime: WebSocket signaling connected";
      if (events) { events.close(); events = null; } // WS is primary
      loadRtcConfig();
      flushQueue().catch(() => {}); flushMediaQueue().catch(() => {});
      loadConversations();
    };
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg.kind === "ack" && msg.ackId && signalAcks.has(msg.ackId)) {
        const pending = signalAcks.get(msg.ackId);
        signalAcks.delete(msg.ackId); clearTimeout(pending.timer);
        if (msg.ok) pending.resolve({ ok: true, online: !!msg.online, transport: "websocket" });
        else pending.reject(new Error(msg.error || "Call signal failed."));
        return;
      }
      if (msg.event && msg.event !== "ready") handleEvent(msg.event, msg.data || {});
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
    ws.onclose = () => {
      if (socket === ws) socket = null;
      els.live.classList.remove("on");
      els.live.title = "Realtime connection";
      if (!realtimeOn) return;
      startSseFallback(); // keep messages/calls flowing while WS retries
      scheduleWsReconnect();
    };
  }
  function scheduleWsReconnect() {
    if (!realtimeOn || wsReconnectTimer) return;
    wsReconnectTimer = setTimeout(() => {
      wsReconnectTimer = null; connectWebSocket();
    }, wsBackoffMs);
    wsBackoffMs = Math.min(30000, wsBackoffMs * 2);
  }
  function startRealtime() {
    stopRealtime();
    realtimeOn = true;
    lastPoll = Date.now(); lastSignal = Date.now();
    connectWebSocket();
    // If WS cannot connect quickly (blocked network), SSE takes over;
    // polling below covers both failing.
    setTimeout(() => { if (realtimeOn && !(socket && socket.readyState === 1)) startSseFallback(); }, 1500);
    pollTimer = setInterval(poll, 2000); // call signals must not wait 5s on fallback
  }
  function stopRealtime() {
    realtimeOn = false;
    if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null; }
    if (socket) { const ws = socket; socket = null; try { ws.close(); } catch {} }
    if (events) { events.close(); events = null; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    for (const pending of signalAcks.values()) { clearTimeout(pending.timer); pending.reject(new Error("Realtime stopped.")); }
    signalAcks.clear();
    els.live.classList.remove("on");
  }
  async function poll() {
    if (!me || (socket && socket.readyState === 1) || (events && events.readyState === 1)) return;
    try {
      const d = await api("/api/messages/poll?since=" + lastPoll);
      lastPoll = d.now || Date.now();
      for (const m of d.messages || []) onMessageEvent({ message: m, from: m.from });
      for (const m of d.groupMessages || []) onGroupMessageEvent({ message: m, group: m.group });
      const s = await api("/api/messages/call/signals?since=" + lastSignal);
      lastSignal = s.now || Date.now();
      for (const sig of s.signals || []) onCallSignal(sig);
      if ((d.messages || []).length) loadConversations();
    } catch {}
  }

  /* ---------------- WebRTC voice/video calls ----------------
     Signaling (ring/offer/answer/ICE) goes through the Nexus WebSocket
     server, with HTTP POST + SSE/polling fallback. Media is peer-to-peer.
     Free STUN servers help each browser find its public address and get
     past standard home routers. No TURN relay unless the server is
     configured with one, so some strict NAT/firewall pairs cannot
     connect; the UI says so instead of faking it. */
  // Three diverse anycast STUN services are plenty: duplicate Google
  // hostnames only added gathering work and duplicate candidates.
  // iceCandidatePoolSize pre-gathers candidates as soon as the peer
  // connection exists, so the first offer can trickle immediately.
  const RTC_CONFIG = {
    iceServers: [
      { urls: ["stun:stun.l.google.com:19302"] },
      { urls: ["stun:stun1.l.google.com:19302"] },
      { urls: ["stun:stun.cloudflare.com:3478"] },
      { urls: ["stun:global.stun.twilio.com:3478"] },
      { urls: ["stun:stun.nextcloud.com:443"] },
    ], // separate entries: browsers gather these in parallel
    iceCandidatePoolSize: 4,
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require",
    iceTransportPolicy: "all", // direct first; relay only if TURN is configured
  };
  let rtcConfigAt = 0, rtcConfigPromise = null;
  function loadRtcConfig() {
    if (rtcConfigAt && Date.now() - rtcConfigAt < 10 * 60 * 1000)
      return Promise.resolve(); // fresh enough; never delay a call for this
    if (rtcConfigPromise) return rtcConfigPromise;
    rtcConfigPromise = (async () => {
      try {
        const d = await api("/api/messages/rtc-config", undefined, 3000);
        if (Array.isArray(d.iceServers) && d.iceServers.length) {
          RTC_CONFIG.iceServers = d.iceServers; // may include env-configured TURN
          rtcConfigAt = Date.now();
        }
      } catch {} // built-in free STUN list above still applies
      rtcConfigPromise = null;
    })();
    return rtcConfigPromise;
  }
  // Safe warmup: fetch ICE config (incl. TURN if the server has it) ahead
  // of time so tapping Call does not wait on it. No mic/camera, no peer
  // connection, nothing sent to the other person.
  function warmCallSetup() { loadRtcConfig().catch(() => {}); }
  // Never let ICE-config fetch (free host waking) stall a call: built-in
  // STUN applies if the config has not arrived within ~1.2s.
  function rtcConfigSoon() {
    return Promise.race([loadRtcConfig(),
      new Promise((r) => setTimeout(r, 1200))]).catch(() => {});
  }

  /* Long-distance efficiency: start lean, then adapt to real stats.
     Audio always wins over video when bandwidth is tight. */
  const CALL_TIERS = [
    { label: "Low bandwidth", videoBitrate: 120000, fps: 12, scale: 3, audioBitrate: 16000 },
    { label: "Fair", videoBitrate: 300000, fps: 15, scale: 2, audioBitrate: 24000 },
    { label: "Good", videoBitrate: 700000, fps: 24, scale: 1.25, audioBitrate: 32000 },
    { label: "Excellent", videoBitrate: 1200000, fps: 30, scale: 1, audioBitrate: 32000 },
  ];
  function startTier() {
    const c = navigator.connection || {};
    if (c.saveData || /(^|-)2g$/.test(c.effectiveType || "")) return 0;
    if (c.effectiveType === "3g") return 1;
    return 2; // lean start; stats monitor ramps up within seconds if it can
  }
  function desiredTier(stats) {
    const { rttMs, loss, availBps } = stats;
    if ((availBps && availBps < 180000) || rttMs > 600 || loss > 0.12) return 0;
    if ((availBps && availBps < 450000) || rttMs > 350 || loss > 0.06) return 1;
    if ((availBps && availBps < 900000) || rttMs > 220 || loss > 0.03) return 2;
    return 3;
  }
  // Prefer efficient codecs where the browser supports them. Every codec
  // stays in the list (rtx/red/fec included) so negotiation never breaks
  // with a peer that only supports, say, H.264.
  function preferCodecs(peerConn) {
    try {
      if (!window.RTCRtpSender?.getCapabilities) return;
      const rank = {
        audio: { "audio/opus": 0, "audio/red": 1 },
        video: { "video/vp9": 0, "video/av1": 1, "video/h264": 2, "video/vp8": 3 },
      };
      for (const tr of peerConn.getTransceivers()) {
        const kind = tr.sender?.track?.kind || tr.receiver?.track?.kind;
        if (!kind || !tr.setCodecPreferences) continue;
        const caps = RTCRtpSender.getCapabilities(kind);
        if (!caps?.codecs?.length) continue;
        const order = rank[kind] || {};
        const sorted = caps.codecs
          .map((codec, i) => ({ codec, i }))
          .sort((a, b) =>
            ((order[a.codec.mimeType.toLowerCase()] ?? 9) -
             (order[b.codec.mimeType.toLowerCase()] ?? 9)) || a.i - b.i)
          .map((x) => x.codec);
        tr.setCodecPreferences(sorted);
      }
    } catch {} // codec preference is an optimization, never a blocker
  }
  // Opus voice tuning in SDP: in-band FEC (survives packet loss on long
  // routes), DTX (silence sends almost nothing), mono, capped bitrate.
  function tuneOpusSdp(desc) {
    if (!desc?.sdp) return desc;
    const lines = desc.sdp.split(/\r\n|\n/);
    const rtpmap = lines.find((l) => /^a=rtpmap:\d+ opus\/48000/i.test(l));
    if (!rtpmap) return desc;
    const pt = rtpmap.match(/^a=rtpmap:(\d+)/)[1];
    const want = { useinbandfec: "1", usedtx: "1", stereo: "0",
      "sprop-stereo": "0", maxaveragebitrate: "32000", cbr: "0" };
    const idx = lines.findIndex((l) => l.startsWith("a=fmtp:" + pt + " "));
    if (idx >= 0) {
      const params = {};
      for (const part of lines[idx].slice(("a=fmtp:" + pt + " ").length).split(";")) {
        const [k, v] = part.split("=").map((x) => (x || "").trim());
        if (k) params[k] = v ?? "";
      }
      Object.assign(params, want);
      lines[idx] = "a=fmtp:" + pt + " " +
        Object.entries(params).map(([k, v]) => v === "" ? k : k + "=" + v).join(";");
    } else {
      lines.splice(lines.indexOf(rtpmap) + 1, 0, "a=fmtp:" + pt + " " +
        Object.entries(want).map(([k, v]) => k + "=" + v).join(";"));
    }
    return { type: desc.type, sdp: lines.join("\r\n") };
  }
  // Cap sender bitrate/framerate/resolution; audio gets top priority.
  // Group mesh divides the video budget across peers (upload multiplies).
  async function tuneSenders(peerConn, tierIdx, peerCount = 1) {
    const tier = CALL_TIERS[Math.max(0, Math.min(3, tierIdx))];
    for (const sender of peerConn.getSenders()) {
      if (!sender.track) continue;
      try {
        const params = sender.getParameters();
        if (!params.encodings?.length) params.encodings = [{}];
        const enc = params.encodings[0];
        if (sender.track.kind === "audio") {
          enc.maxBitrate = tier.audioBitrate;
          enc.priority = "high"; enc.networkPriority = "high";
        } else if (sender.track.kind === "video") {
          enc.maxBitrate = Math.max(90000,
            Math.floor(tier.videoBitrate / Math.max(1, peerCount)));
          enc.maxFramerate = tier.fps;
          enc.scaleResolutionDownBy = tier.scale;
          enc.priority = "medium"; enc.networkPriority = "low";
          params.degradationPreference = "maintain-framerate";
        }
        await sender.setParameters(params);
      } catch {} // some browsers restrict params; call still works
    }
  }
  let pc = null, localStream = null, callPeer = null, callId = null;
  let callVideo = false, incoming = null, pendingIce = [], callTimer = null, callStarted = 0;
  let noAnswerTimer = null, incomingTimer = null, iceRestartAttempts = 0;
  let lastRestartAskAt = 0;
  let connectTimer = null, connectNudgeTimer = null, connectNudge2Timer = null, connectNudge3Timer = null;
  let connectStartedAt = 0, connectStage = "", localCand = { host: 0, srflx: 0, relay: 0 }, remoteCandCount = 0;
  // Generation + busy guards: an async accept/start that finishes after
  // the user (or the other side) ended the call must not resurrect it,
  // and a double-tap on Accept must not build two peer connections
  // (the second answer used to throw on the caller and trigger an
  // ICE-restart loop that ended the just-answered call).
  let callGeneration = 0, acceptBusy = false, startBusy = false;
  let callAnswered = false, lastRemoteIceAt = 0, lastIceRestartAt = 0;
  let connectArmedFor = null;
  function trackLocalCandidate(cand) {
    try {
      const s = String(cand?.candidate || cand || "");
      if (/ typ host/.test(s)) localCand.host++;
      else if (/ typ srflx/.test(s)) localCand.srflx++;
      else if (/ typ relay/.test(s)) localCand.relay++;
      else if (!cand) connectStage = localCand.srflx || localCand.relay
        ? "route found, checking it" : "direct route blocked, retrying";
    } catch {}
  }
  function connectingStatus() {
    if (!pc || callStarted || pc.connectionState === "connected") return;
    const secs = Math.max(0, Math.round((Date.now() - connectStartedAt) / 1000));
    callStatus("Connecting\u2026 " + secs + "s" +
      (connectStage ? " \u00b7 " + connectStage : " \u00b7 checking the fastest route") +
      (remoteCandCount ? " \u00b7 other side found" : ""));
    if (secs >= 15) callEls.retry.hidden = !lastCall;
  }
  let disconnectTimer = null;
  let qualityTimer = null, qualityTier = 2, qualityGoodStreak = 0;
  let callQualityLabel = "";
  let callRole = null, lastCall = null; // for Retry after a failed connect
  let cameraOn = false, cameraBusy = false, makingOffer = false;
  const earlyIce = []; // ICE that arrived before its ring/offer (poll reordering)
  const callEls = {
    box: $("#nxmsgCall"), remote: $("#nxmsgRemoteVideo"), local: $("#nxmsgLocalVideo"),
    name: $("#nxmsgCallName"), status: $("#nxmsgCallStatus"), avatar: $("#nxmsgCallAvatar"),
    accept: $("#nxmsgCallAccept"), retry: $("#nxmsgCallRetry"),
    mute: $("#nxmsgCallMute"), camera: $("#nxmsgCallCamera"),
  };
  async function signalTo(username, type, payload, opts = {}) {
    const body = { to: username, type, callId: opts.callId || callId,
      video: opts.video ?? callVideo, payload: payload || {} };
    if (socket && socket.readyState === 1) {
      if (opts.noAck) { // ICE candidates: fire-and-forget, no ack queue
        try { socket.send(JSON.stringify({ kind: "call-signal", ackId: "", ...body }));
          return { ok: true, online: true, transport: "websocket" }; } catch {}
      }
      const ackId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      try {
        return await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            signalAcks.delete(ackId);
            // No ack: the signal may still have been relayed, so do NOT
            // resend over HTTP (a duplicate ring/offer would look busy).
            resolve({ ok: true, online: true, transport: "websocket", ackTimeout: true });
          }, 1500);
          signalAcks.set(ackId, { resolve, reject, timer });
          socket.send(JSON.stringify({ kind: "call-signal", ackId, ...body }));
        });
      } catch (err) {
        if (socket && socket.readyState === 1) throw err; // server said no (blocked/rate/etc.)
        // socket died mid-send: fall through to HTTP fallback
      }
    }
    return api("/api/messages/call/signal", body);
  }
  async function signal(type, payload) {
    if (!callPeer) return { online: false };
    return signalTo(callPeer.username, type, payload);
  }
  function callStatus(text) { callEls.status.textContent = text; }
  function showCall(user, status) {
    callEls.box.hidden = false;
    callEls.box.classList.remove("is-connected", "is-group");
    callEls.retry.hidden = true;
    callEls.name.textContent = user.displayName || user.username;
    callEls.avatar.textContent = initial(user);
    callStatus(status);
  }
  function clearConnectTimers() {
    connectArmedFor = null;
    clearInterval(connectTimer?._tick);
    clearTimeout(connectTimer); connectTimer = null;
    clearTimeout(connectNudgeTimer); connectNudgeTimer = null;
    clearTimeout(connectNudge2Timer); connectNudge2Timer = null;
    clearTimeout(connectNudge3Timer); connectNudge3Timer = null;
    clearTimeout(disconnectTimer); disconnectTimer = null;
  }
  function stopQualityMonitor() {
    clearInterval(qualityTimer); qualityTimer = null;
    qualityGoodStreak = 0; callQualityLabel = "";
  }
  // Adapt video (and voice bitrate) to the real route every 2s using
  // getStats: round-trip time, packet loss, available outgoing bitrate.
  // Step down instantly on trouble, step up slowly (hysteresis) so the
  // picture does not flap on a long-distance link.
  function startQualityMonitor() {
    if (qualityTimer || !pc) return;
    qualityTier = startTier();
    tuneSenders(pc, qualityTier).catch(() => {});
    qualityTimer = setInterval(async () => {
      if (!pc || pc.connectionState !== "connected") return;
      try {
        const report = await pc.getStats();
        let rttMs = 0, loss = 0, availBps = 0;
        report.forEach((st) => {
          if (st.type === "candidate-pair" &&
              (st.nominated || st.state === "succeeded")) {
            if (st.currentRoundTripTime) rttMs = st.currentRoundTripTime * 1000;
            if (st.availableOutgoingBitrate) availBps = st.availableOutgoingBitrate;
          } else if (st.type === "remote-inbound-rtp") {
            if (typeof st.fractionLost === "number")
              loss = Math.max(loss, st.fractionLost);
            if (!rttMs && st.roundTripTime) rttMs = st.roundTripTime * 1000;
          }
        });
        const want = desiredTier({ rttMs, loss, availBps });
        if (want < qualityTier) {
          qualityTier = want; qualityGoodStreak = 0;
          tuneSenders(pc, qualityTier).catch(() => {});
        } else if (want > qualityTier) {
          if (++qualityGoodStreak >= 2) {
            qualityTier++; qualityGoodStreak = 0;
            tuneSenders(pc, qualityTier).catch(() => {});
          }
        } else qualityGoodStreak = 0;
        callQualityLabel = CALL_TIERS[qualityTier].label +
          (rttMs ? " · " + Math.round(rttMs) + " ms" : "");
      } catch {}
    }, 2000);
  }
  // ICE restart with a small budget (3 tries) instead of one-shot, so a
  // transient long-distance drop can recover; caller re-offers to avoid
  // glare, callee asks the caller (throttled).
  async function iceRestart(reason, force = false) {
    if (!pc || pc.connectionState === "connected" ||
        pc.connectionState === "closed") return false;
    const now = Date.now();
    // Never restart ICE while the route is actively being checked and
    // the other side's candidates are still arriving: a restart changes
    // the ICE credentials and throws away checks that were about to
    // succeed, which is how answered calls kept dying while
    // "connecting". Only restart on failure, disconnect, or a genuine
    // stall (no remote candidates / no progress).
    if (!force && pc.connectionState === "connecting" &&
        pc.iceConnectionState === "checking" && remoteCandCount > 0 &&
        now - lastRemoteIceAt < 12000) return false;
    if (now - lastIceRestartAt < (force ? 3000 : 8000)) return false;
    if (callRole === "callee") {
      if (now - lastRestartAskAt < 8000) return false;
      lastRestartAskAt = now; lastIceRestartAt = now;
      connectStage = "asking other side to retry"; connectingStatus();
      signal("accept", { iceRestart: true }).catch(() => {});
      return true;
    }
    if (iceRestartAttempts >= 4) return false;
    if (pc.signalingState !== "stable") {
      setTimeout(() => { if (pc && !callStarted) iceRestart(reason); }, 700);
      return true;
    }
    iceRestartAttempts++;
    lastIceRestartAt = Date.now();
    try {
      connectStage = "retrying route " + iceRestartAttempts; connectingStatus();
      preferCodecs(pc);
      const offer = tuneOpusSdp(await pc.createOffer({ iceRestart: true }));
      await pc.setLocalDescription(offer);
      // Trickle ICE immediately; do not wait for gathering to finish.
      await signal("offer", { sdp: offer, iceRestart: true });
      return true;
    } catch { return false; }
  }
  // Watchdog: "Connecting…" must never hang forever, but an answered
  // call must not be killed while its route is still being checked.
  // Nudges only fire on a genuine stall (iceRestart itself refuses to
  // restart a checking route with fresh candidates); an answered call
  // gets a full minute before failing honestly.
  function armConnectTimeout() {
    if (!pc || connectArmedFor === pc) return; // answer+accept must not re-arm/reset
    clearConnectTimers();
    connectArmedFor = pc;
    connectStartedAt = Date.now(); connectStage = "";
    connectingStatus();
    const tick = setInterval(connectingStatus, 1000);
    const nudge = () => {
      if (pc && pc.connectionState !== "connected" && !callStarted) iceRestart();
    };
    connectNudgeTimer = setTimeout(nudge, 12000);
    connectNudge2Timer = setTimeout(nudge, 30000);
    connectNudge3Timer = setTimeout(nudge, 45000);
    connectTimer = setTimeout(() => {
      clearInterval(tick);
      if (pc && pc.connectionState !== "connected" && !callStarted)
        failCall("Could not connect. One network may block peer-to-peer calls " +
          "(STUN only unless a TURN relay is configured). Tap Retry, try Wi-Fi, or text instead.");
    }, 60000);
    connectTimer._tick = tick;
  }
  function teardownCall(notify, keepBox) {
    if (notify && callPeer && callId) signal("end", {}).catch(() => {});
    callGeneration++; // invalidate any in-flight start/accept
    acceptBusy = false; startBusy = false;
    callAnswered = false; lastRemoteIceAt = 0; lastIceRestartAt = 0;
    clearInterval(callTimer); callTimer = null; callStarted = 0;
    clearTimeout(noAnswerTimer); noAnswerTimer = null;
    clearTimeout(incomingTimer); incomingTimer = null;
    clearConnectTimers();
    stopQualityMonitor();
    iceRestartAttempts = 0; lastRestartAskAt = 0; callRole = null;
    if (pc) { pc.close(); pc = null; }
    if (localStream) { for (const t of localStream.getTracks()) t.stop(); localStream = null; }
    callEls.remote.srcObject = null; callEls.local.srcObject = null;
    callEls.box.classList.remove("is-connected");
    callEls.accept.hidden = true;
    callEls.mute.textContent = "Mute"; cameraOn = false; cameraBusy = false; setCameraButton();
    callPeer = null; callId = null; incoming = null; pendingIce = [];
    if (!keepBox) { callEls.box.hidden = true; callEls.retry.hidden = true; }
  }
  function failCall(message) {
    const user = callPeer || lastCall?.peer;
    if (user) lastCall = { peer: user, video: callVideo };
    teardownCall(true, true); // keep the centered card up with Retry/End
    callEls.box.hidden = false;
    if (user) { callEls.name.textContent = user.displayName || user.username;
      callEls.avatar.textContent = initial(user); }
    callStatus(message);
    callEls.retry.hidden = !lastCall;
  }
  function mediaError(err, video) {
    const name = err?.name || "";
    if (name === "NotAllowedError" || name === "SecurityError")
      return new Error("Microphone" + (video ? "/camera" : "") +
        " blocked. Tap the lock/camera icon in the address bar, allow microphone" +
        (video ? " and camera" : "") + ", then call again.");
    if (name === "NotFoundError" || name === "OverconstrainedError")
      return new Error(video ? "No camera found on this device. Try a voice call instead."
        : "No microphone found on this device.");
    if (name === "NotReadableError" || name === "AbortError")
      return new Error("Microphone/camera is busy in another app or tab. Close it and call again.");
    return new Error(err?.message || "Could not start microphone/camera.");
  }
  async function getMedia(video) {
    if (!window.isSecureContext)
      throw new Error("Calls need HTTPS. Open Nexus at its https:// address, then call again.");
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error("This browser does not support calls. Try Chrome, Edge, Firefox, or Safari.");
    // Lean capture for long-distance links: mono voice with echo/noise
    // processing, video capped at 540p (360p ideal, less on slow/save-data
    // connections). The stats monitor adapts sending from there.
    const lean = startTier() <= 1;
    const audio = { echoCancellation: true, noiseSuppression: true,
      autoGainControl: true, channelCount: { ideal: 1 },
      sampleRate: { ideal: 48000 } };
    const videoConstraints = lean
      ? { facingMode: "user", width: { ideal: 320, max: 640 },
          height: { ideal: 180, max: 360 }, frameRate: { ideal: 15, max: 24 } }
      : { facingMode: "user", width: { ideal: 640, max: 960 },
          height: { ideal: 360, max: 540 }, frameRate: { ideal: 24, max: 30 } };
    try {
      return await navigator.mediaDevices.getUserMedia(
        { audio, video: video ? videoConstraints : false });
    } catch (err) {
      // Camera missing/blocked/busy should not kill the whole call:
      // fall back to voice-only and say so.
      if (video && err?.name !== "NotAllowedError") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
          toast("Camera unavailable — continuing as a voice call.");
          callVideo = false;
          return stream;
        } catch (err2) { throw mediaError(err2, false); }
      }
      throw mediaError(err, video);
    }
  }

  function videoConstraintsFor() {
    const lean = startTier() <= 1;
    return lean
      ? { facingMode: "user", width: { ideal: 320, max: 640 },
          height: { ideal: 180, max: 360 }, frameRate: { ideal: 15, max: 24 } }
      : { facingMode: "user", width: { ideal: 640, max: 960 },
          height: { ideal: 360, max: 540 }, frameRate: { ideal: 24, max: 30 } };
  }
  function setCameraButton() {
    callEls.camera.textContent = cameraBusy ? "Camera…" :
      cameraOn ? "Camera off" : "Camera on";
    callEls.camera.disabled = cameraBusy;
    callEls.camera.setAttribute("aria-pressed", String(cameraOn));
  }
  function activeCallStream() { return gc?.stream || localStream; }
  function refreshLocalPreview() {
    const stream = activeCallStream();
    const hasVideo = !!stream?.getVideoTracks().some((t) => t.readyState === "live");
    if (gc) {
      const tile = document.querySelector(`[data-gc-user="${CSS.escape(me.username)}"] video`);
      if (tile) { tile.srcObject = stream; tile.muted = true; tile.play?.().catch(() => {}); }
      callEls.local.hidden = true;
    } else {
      callEls.local.srcObject = stream;
      callEls.local.hidden = !hasVideo;
      if (hasVideo) callEls.local.play?.().catch(() => {});
    }
  }
  // Pre-negotiate a video m-line on voice calls so Camera on later is a
  // replaceTrack (no renegotiation, works even mid-call on a long route).
  function ensureVideoTransceiver(conn) {
    try {
      const has = conn.getTransceivers().some((tr) =>
        tr.receiver?.track?.kind === "video" || tr.sender?.track?.kind === "video");
      if (!has && conn.addTransceiver)
        conn.addTransceiver("video", { direction: "sendrecv" });
    } catch {}
  }
  function videoSender(conn) {
    const tr = conn.getTransceivers?.().find((t) =>
      t.receiver?.track?.kind === "video" || t.sender?.track?.kind === "video");
    if (tr) return tr.sender;
    return conn.getSenders().find((sd) => sd.track?.kind === "video") || null;
  }
  async function renegotiatePeer(conn, sendOffer) {
    if (conn.signalingState !== "stable") {
      await new Promise((r) => setTimeout(r, 350));
      if (conn.signalingState !== "stable") return false;
    }
    makingOffer = true;
    try {
      preferCodecs(conn);
      const offer = tuneOpusSdp(await conn.createOffer());
      await conn.setLocalDescription(offer);
      await sendOffer(offer);
      return true;
    } finally { makingOffer = false; }
  }
  async function applyCameraTrack(track) {
    // Returns true if every peer got the track without renegotiation.
    let allReplaced = true;
    const jobs = [];
    const apply = async (conn, sendOffer, tune) => {
      const sender = videoSender(conn);
      if (sender?.replaceTrack) {
        await sender.replaceTrack(track);
        const tr = conn.getTransceivers?.().find((t) => t.sender === sender);
        if (tr && tr.direction !== "sendrecv") tr.direction = "sendrecv";
      } else if (track) {
        conn.addTrack(track, activeCallStream());
        allReplaced = false;
        await renegotiatePeer(conn, sendOffer);
      }
      tune();
    };
    if (gc) {
      for (const [username, entry] of gc.peers) jobs.push(apply(entry.pc,
        (offer) => signalTo(username, "offer", gcPayload({ sdp: offer, renegotiate: true }),
          { callId: gc.id, video: true }),
        () => tuneSenders(entry.pc, Math.min(startTier(), 1),
          Math.max(1, gc.roster.size - 1)).catch(() => {})));
    } else if (pc) {
      jobs.push(apply(pc,
        (offer) => signal("offer", { sdp: offer, renegotiate: true }),
        () => tuneSenders(pc, qualityTier).catch(() => {})));
    }
    await Promise.all(jobs);
    return allReplaced;
  }
  function notifyCameraState() {
    if (gc) {
      for (const username of gc.peers.keys())
        signalTo(username, "camera-state", gcPayload({ cameraOn }),
          { callId: gc.id, video: cameraOn }).catch(() => {});
      gc.video = cameraOn; gcStatus();
    } else if (callPeer) {
      callVideo = cameraOn;
      signal("camera-state", { cameraOn }).catch(() => {});
    }
  }
  async function setCameraEnabled(on) {
    const stream = activeCallStream();
    if (!stream || (!pc && !gc)) { toast("Join the call first, then turn the camera on."); return; }
    if (cameraBusy || on === cameraOn) { setCameraButton(); return; }
    cameraBusy = true; setCameraButton();
    try {
      if (!on) {
        await applyCameraTrack(null);
        for (const t of stream.getVideoTracks()) { stream.removeTrack(t); t.stop(); }
        cameraOn = false;
        refreshLocalPreview(); notifyCameraState();
        toast("Camera off");
        return;
      }
      if (!window.isSecureContext)
        throw new Error("Camera needs HTTPS. Open Nexus at its https:// address.");
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("This browser does not support camera calls. Try Chrome, Edge, Firefox, or Safari.");
      let camStream;
      try {
        camStream = await navigator.mediaDevices.getUserMedia(
          { audio: false, video: videoConstraintsFor() });
      } catch (err) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "SecurityError")
          throw new Error("Camera blocked. Tap the lock/camera icon in the address bar, allow camera for Nexus, then press Camera on again.");
        if (name === "NotFoundError" || name === "OverconstrainedError")
          throw new Error("No camera found on this device.");
        if (name === "NotReadableError" || name === "AbortError")
          throw new Error("Camera is busy in another app or tab. Close it, then press Camera on again.");
        throw new Error(err?.message || "Could not start the camera.");
      }
      const track = camStream.getVideoTracks()[0];
      if (!track) throw new Error("No camera track was returned by this device.");
      if (activeCallStream() !== stream) { track.stop(); return; } // call ended meanwhile
      for (const old of stream.getVideoTracks()) { stream.removeTrack(old); old.stop(); }
      stream.addTrack(track);
      track.addEventListener("ended", () => {
        if (cameraOn && !activeCallStream()?.getVideoTracks().length) {
          cameraOn = false; setCameraButton(); refreshLocalPreview();
          toast("Camera stopped by the device.");
        }
      });
      cameraOn = true;
      refreshLocalPreview();
      await applyCameraTrack(track);
      notifyCameraState();
      toast("Camera on — the other side can see you");
    } catch (err) {
      toast(err.message || "Could not change the camera.");
      // Roll back a half-added track so the next press starts clean.
      if (on && cameraOn) {
        cameraOn = false;
        const st = activeCallStream();
        if (st) for (const t of st.getVideoTracks()) { st.removeTrack(t); t.stop(); }
        refreshLocalPreview();
      }
    } finally {
      cameraBusy = false; setCameraButton();
    }
  }
  function newPeerConnection() {
    connectStartedAt = Date.now(); connectStage = "";
    const conn = new RTCPeerConnection(RTC_CONFIG);
    pc = conn;
    // Every handler checks identity: events from a torn-down peer
    // connection must never act on (or end) the next call.
    conn.onicecandidate = (e) => {
      if (pc !== conn) return;
      trackLocalCandidate(e.candidate);
      if (!callPeer) return;
      signalTo(callPeer.username, "ice",
        { candidate: e.candidate || null, ...(e.candidate ? {} : { end: true }) },
        { noAck: true }).catch(() => {});
    };
    conn.ontrack = (e) => {
      if (pc !== conn) return;
      const stream = e.streams[0] || callEls.remote.srcObject || new MediaStream();
      if (e.track && !stream.getTracks().includes(e.track)) stream.addTrack(e.track);
      callEls.remote.srcObject = stream;
      callEls.remote.hidden = false;
      callEls.remote.play?.().catch(() => {}); // iOS/Safari autoplay guard
      if (e.track?.kind === "video") {
        e.track.onunmute = () => { callEls.remote.hidden = false; callEls.remote.play?.().catch(() => {}); };
        e.track.onmute = () => {};
      }
    };
    conn.onconnectionstatechange = () => {
      if (pc !== conn) return;
      if (conn.connectionState === "connected") {
        clearConnectTimers();
        clearTimeout(noAnswerTimer); noAnswerTimer = null;
        clearTimeout(incomingTimer); incomingTimer = null;
        callAnswered = true;
        iceRestartAttempts = 0; lastIceRestartAt = 0;
        startQualityMonitor();
        callEls.box.classList.add("is-connected"); // card shrinks to bottom, video visible
        callEls.retry.hidden = true;
        callStarted = Date.now();
        clearInterval(callTimer);
        callTimer = setInterval(() => {
          const s = Math.floor((Date.now() - callStarted) / 1000);
          callStatus("Connected · " + Math.floor(s / 60) + ":" +
            String(s % 60).padStart(2, "0") +
            (callQualityLabel ? " · " + callQualityLabel : ""));
        }, 1000);
        callStatus("Connected");
      } else if (conn.connectionState === "connecting") {
        if (!callStarted) connectingStatus();
      } else if (conn.connectionState === "disconnected") {
        // Brief disconnects (Wi-Fi/cellular handover) usually heal on
        // their own; give it time and never end a talking call for one.
        callStatus(callStarted ? "Connection interrupted — reconnecting…" :
          "Connection interrupted — trying to reconnect…");
        clearTimeout(disconnectTimer);
        disconnectTimer = setTimeout(() => {
          if (pc === conn && conn.connectionState === "disconnected")
            iceRestart("disconnected", true);
        }, 6000);
      } else if (conn.connectionState === "failed") {
        if (iceRestartAttempts < 4)
          iceRestart("retrying", true);
        else failCall("Could not connect directly. One network may block peer-to-peer calls " +
          "(STUN only unless a TURN relay is configured). Tap Retry, try Wi-Fi, or text instead.");
      }
    };
    conn.oniceconnectionstatechange = () => {
      if (pc !== conn) return;
      if (conn.iceConnectionState === "checking" && !callStarted)
        connectingStatus();
      else if (["connected", "completed"].includes(conn.iceConnectionState)) clearConnectTimers();
      else if (conn.iceConnectionState === "failed") iceRestart("ice-failed", true);
    };
    return conn;
  }
  async function startCall(video, target = peer) {
    if (!target) { toast("Open a conversation first, then call."); return; }
    if (blocked && target === peer) { toast("You blocked this person. Unblock them to call."); return; }
    if (me && target.id === me.id) { toast("You cannot call yourself. Pick another Nexus user."); return; }
    if (pc || incoming || gc || startBusy || acceptBusy) { toast("Already in a call"); return; }
    startBusy = true;
    const gen = callGeneration;
    const stale = () => gen !== callGeneration;
    callPeer = target; callVideo = video; callRole = "caller"; callAnswered = false;
    lastCall = { peer: target, video };
    logCall({ name: target.displayName || target.username, username: target.username,
      video, dir: "outgoing", at: Date.now() });
    callId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    incoming = null; pendingIce = []; iceRestartAttempts = 0; localCand = { host: 0, srflx: 0, relay: 0 }; remoteCandCount = 0;
    callEls.accept.hidden = true;
    showCall(callPeer, video ? "Starting video call…" : "Starting voice call…");
    try {
      const configReady = rtcConfigSoon(); // parallel, capped wait
      const stream = await getMedia(video);
      await configReady;
      if (stale()) { stream.getTracks().forEach((t) => t.stop()); return; }
      localStream = stream;
      video = callVideo; // getMedia may have fallen back to voice-only
      callEls.local.srcObject = localStream;
      callEls.local.hidden = !video;
      callEls.local.play?.().catch(() => {});
      newPeerConnection();
      for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
      ensureVideoTransceiver(pc);
      cameraOn = !!localStream.getVideoTracks().length; setCameraButton();
      preferCodecs(pc);
      tuneSenders(pc, startTier()).catch(() => {});
      // Ring and offer go out back-to-back: do not wait for the ring ack
      // (up to seconds on a slow link) before sending the offer. The
      // callee merges ring+offer for the same callId either way.
      const ringPromise = signal("ring", {}).catch(() => ({ online: false }));
      const offer = tuneOpusSdp(await pc.createOffer());
      if (stale() || !pc) return;
      await pc.setLocalDescription(offer);
      if (stale()) return;
      await signal("offer", { sdp: offer }); // ICE trickles right behind it
      ringPromise.then((ring) => {
        if (!stale() && pc && !callStarted && !callAnswered)
          callStatus(ring.online ? "Ringing…" :
            "Calling… (they look offline; they will see it if they open Nexus soon)");
      });
      clearTimeout(noAnswerTimer);
      noAnswerTimer = setTimeout(() => {
        // Answered (accept/answer seen) is not "no answer": the connect
        // watchdog owns that case and gives the route real time.
        if (!stale() && pc && pc.connectionState !== "connected" &&
            !callStarted && !callAnswered)
          failCall("No answer. They may be offline or have Nexus closed. Tap Retry to call again.");
      }, 60000);
    } catch (err) {
      if (!stale()) { toast(err.message); endCall(true); }
    } finally {
      if (!stale()) startBusy = false;
    }
  }
  async function acceptCall() {
    if (!incoming || acceptBusy || pc) return; // double-tap must not double-answer
    acceptBusy = true;
    const gen = callGeneration;
    const stale = () => gen !== callGeneration;
    clearTimeout(incomingTimer); incomingTimer = null;
    const from = incoming.from;
    callPeer = from; callVideo = !!incoming.video; callRole = "callee";
    callAnswered = true;
    // Tell the caller NOW that it was answered (before mic permission /
    // SDP), so their no-answer timer can never end an answered call.
    signal("accept", { answered: true }).catch(() => {});
    lastCall = { peer: from, video: callVideo };
    callEls.accept.hidden = true;
    showCall(from, "Connecting…");
    try {
      // Ring and offer are separate signals; if the user tapped Accept
      // on the ring, wait briefly for the offer instead of erroring.
      for (let i = 0; i < 50 && !stale() && incoming && !incoming.offer; i++) {
        callStatus("Connecting… waiting for call details");
        await new Promise((r) => setTimeout(r, 200));
      }
      if (stale()) return; // caller hung up while accepting: stay ended
      if (!incoming?.offer)
        throw new Error("Call details never arrived. Ask them to call again.");
      const offer = incoming.offer;
      const configReady = rtcConfigSoon(); // parallel, capped wait
      const stream = await getMedia(callVideo);
      await configReady;
      if (stale()) { stream.getTracks().forEach((t) => t.stop()); return; }
      localStream = stream;
      callEls.local.srcObject = localStream;
      callEls.local.hidden = !callVideo;
      callEls.local.play?.().catch(() => {});
      newPeerConnection();
      for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
      ensureVideoTransceiver(pc);
      cameraOn = !!localStream.getVideoTracks().length; setCameraButton();
      await pc.setRemoteDescription(offer);
      for (const c of pendingIce) await pc.addIceCandidate(c).catch(() => {});
      pendingIce = [];
      preferCodecs(pc);
      tuneSenders(pc, startTier()).catch(() => {});
      const answer = tuneOpusSdp(await pc.createAnswer());
      if (stale() || !pc) return;
      await pc.setLocalDescription(answer);
      if (stale()) return;
      await signal("answer", { sdp: answer }); // ICE trickles right behind it
      if (stale()) return;
      incoming = null;
      connectingStatus();
      armConnectTimeout(); // never hang on Connecting… forever
    } catch (err) {
      if (!stale()) {
        toast(err.message);
        signal("reject", {}).catch(() => {});
        endCall(false);
      }
    } finally {
      if (!stale()) acceptBusy = false;
    }
  }
  function endCall(notify) { teardownCall(notify, false); }
  async function onCallSignal(sig) {
    if (!sig || seenSignals.has(sig.id)) return;
    // Advance the poll watermark on every live signal too, so a later
    // WS drop + polling fallback cannot replay this call's ring/offer/
    // end signals and kill the connected call.
    if (sig.at) lastSignal = Math.max(lastSignal, sig.at);
    seenSignals.add(sig.id);
    while (seenSignals.size > 800) seenSignals.delete(seenSignals.values().next().value);
    if (sig.payload?.groupCall) return onGroupCallSignal(sig);
    const from = sig.from;
    if (!from) return;
    const sameCall = callId && sig.callId && sig.callId === callId &&
      callPeer && from.id === callPeer.id;

    if (sig.type === "ring" || sig.type === "offer") {
      // Ring and offer are two signals for the SAME call. The old code
      // treated the offer arriving after the ring as a second call and
      // replied "busy", so every call errored. Merge them instead.
      if (sameCall && incoming) {
        incoming.video = incoming.video || !!sig.video;
        if (sig.payload?.sdp) incoming.offer = sig.payload.sdp;
        callVideo = incoming.video;
        return;
      }
      if (sameCall && pc && sig.type === "offer" && sig.payload?.sdp) {
        // A replayed copy of the ORIGINAL offer (WS/SSE/poll overlap)
        // must be ignored: re-answering it throws on the caller and
        // used to trigger a restart loop that ended answered calls.
        // Only flagged ICE-restart / camera re-offers renegotiate.
        if (!sig.payload.iceRestart && !sig.payload.renegotiate) return;
        if (pc.remoteDescription?.sdp === sig.payload.sdp.sdp) return;
        // ICE-restart / camera renegotiation re-offer: answer it again.
        try {
          if (pc.signalingState !== "stable") {
            if (callRole !== "callee" || makingOffer) return; // impolite side keeps its offer
            await pc.setLocalDescription({ type: "rollback" }).catch(() => {});
          }
          await pc.setRemoteDescription(sig.payload.sdp);
          preferCodecs(pc);
          const answer = tuneOpusSdp(await pc.createAnswer());
          await pc.setLocalDescription(answer);
          await signal("answer", { sdp: answer });
          tuneSenders(pc, qualityTier).catch(() => {});
        } catch {}
        return;
      }
      if (pc || incoming) { // genuinely a different call -> busy
        const keepPeer = callPeer, keepId = callId, keepVideo = callVideo;
        callPeer = from; callId = sig.callId; callVideo = !!sig.video;
        signal("busy", {}).catch(() => {});
        callPeer = keepPeer; callId = keepId; callVideo = keepVideo;
        return;
      }
      callId = sig.callId;
      logCall({ name: from.displayName || from.username, username: from.username,
        video: !!sig.video, dir: "incoming", at: Date.now() });
      incoming = { from, video: !!sig.video, offer: sig.payload?.sdp || null, callId: sig.callId };
      callPeer = from; callVideo = !!sig.video; iceRestartAttempts = 0;
      // Adopt any ICE that beat the ring/offer here (poll reordering).
      pendingIce = earlyIce.filter((x) => x.callId === sig.callId).map((x) => x.candidate);
      callEls.accept.hidden = false;
      showCall(from, sig.video ? "Incoming video call…" : "Incoming voice call…");
      clearTimeout(incomingTimer);
      const incId = sig.callId;
      incomingTimer = setTimeout(() => {
        if (incoming?.callId === incId && !pc && !acceptBusy) {
          toast("Missed call from " + (from.displayName || from.username)); endCall(false);
        }
      }, 60000);
      return;
    }

    if (sig.type === "ice" && (sig.payload?.candidate || sig.payload?.end)) {
      if (sig.payload.candidate) { remoteCandCount++; lastRemoteIceAt = Date.now();
        if (pc && !callStarted) connectingStatus(); }
      if (sameCall || (callPeer && from.id === callPeer.id)) {
        if (pc && pc.remoteDescription) await pc.addIceCandidate(sig.payload.candidate).catch(() => {});
        else pendingIce.push(sig.payload.candidate);
      } else {
        earlyIce.push({ callId: sig.callId, candidate: sig.payload.candidate, at: Date.now() });
        while (earlyIce.length > 60) earlyIce.shift();
      }
      return;
    }

    if (!callPeer || from.id !== callPeer.id) return;
    if (callId && sig.callId && sig.callId !== callId) return; // stale call
    if (sig.type === "answer" && pc && sig.payload?.sdp) {
      callAnswered = true;
      clearTimeout(noAnswerTimer); noAnswerTimer = null;
      // Duplicate answer (transport overlap / double-tap): ignore it.
      // Applying it in stable state throws, and the old recovery asked
      // for an ICE restart that tore down the just-answered route.
      if (pc.signalingState !== "have-local-offer") return;
      const conn = pc;
      try { await conn.setRemoteDescription(sig.payload.sdp); }
      catch {
        if (pc !== conn || conn.connectionState === "connected") return;
        connectStage = "call details mismatch, retrying"; connectingStatus();
        iceRestart("answer-mismatch", true); return;
      }
      if (pc !== conn) return;
      for (const c of pendingIce) await conn.addIceCandidate(c).catch(() => {});
      pendingIce = [];
      connectingStatus();
      armConnectTimeout();
    } else if (sig.type === "accept" && sig.payload?.answered) {
      callAnswered = true;
      clearTimeout(noAnswerTimer); noAnswerTimer = null;
      if (pc && !callStarted) callStatus("Answered — connecting…");
    } else if (sig.type === "accept" && sig.payload?.iceRestart) { iceRestart(); }
    else if (sig.type === "reject") { toast("Call declined"); endCall(false); }
    else if (sig.type === "busy") { toast("They are in another call"); endCall(false); }
    else if (sig.type === "end") { toast("Call ended"); endCall(false); }
  }
  for (const id of ["#nxmsgVoiceBtn", "#nxmsgVideoBtn"]) {
    $(id).addEventListener("pointerenter", warmCallSetup);
    $(id).addEventListener("focus", warmCallSetup);
  }
  $("#nxmsgVoiceBtn").addEventListener("click", () => activeGroup ? startGroupCall(false) : startCall(false));
  $("#nxmsgVideoBtn").addEventListener("click", () => activeGroup ? startGroupCall(true) : startCall(true));
  callEls.accept.addEventListener("click", () => gcIncoming ? acceptGroupCall() : acceptCall());
  callEls.retry.addEventListener("click", () => {
    if (!lastCall) return;
    const { peer: target, video } = lastCall;
    teardownCall(true, false);
    startCall(video, target);
  });
  $("#nxmsgCallEnd").addEventListener("click", () => {
    if (gc || gcIncoming) { endGroupCall(true); return; }
    if (incoming && !pc) signal("reject", {}).catch(() => {});
    endCall(true);
  });
  callEls.mute.addEventListener("click", () => {
    const track = (gc?.stream || localStream)?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    callEls.mute.textContent = track.enabled ? "Mute" : "Unmute";
  });
  callEls.camera.addEventListener("click", () => { setCameraEnabled(!cameraOn); });
  setCameraButton();
  window.addEventListener("beforeunload", () => { if (pc) endCall(true); });


  /* ---------------- groups: create / join / invite / QR / guest ---------------- */
  function inviteUrl(code) { return location.origin + "/messages?join=" + code; }
  function renderGroupInfo() {
    if (!activeGroup) return;
    const list = $("#nxmsgMemberList");
    list.innerHTML = "<strong>Members (" + activeGroup.memberCount + ")</strong>";
    for (const m of activeGroup.members || []) {
      const row = document.createElement("div");
      row.className = "nxmsg-member";
      row.innerHTML = `<span class="nxmsg-avatar">${esc(initial(m))}</span>
        <span><strong>${esc(m.displayName || m.username)}</strong>
        <small>${m.guest ? "guest" : "@" + esc(m.username)}${m.id === activeGroup.ownerId ? " · owner" : ""}${m.online ? " · online" : ""}</small></span>`;
      list.appendChild(row);
    }
    const link = $("#nxmsgInviteLink"), qr = $("#nxmsgInviteQr");
    if (activeGroup.inviteCode) {
      link.value = inviteUrl(activeGroup.inviteCode) + "  (code: " + activeGroup.inviteCode + ")";
      qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=" +
        encodeURIComponent(inviteUrl(activeGroup.inviteCode));
      qr.hidden = false;
    } else { link.value = "Invite link is off"; qr.hidden = true; }
    const isOwner = activeGroup.isOwner;
    $("#nxmsgRenameWrap").hidden = !isOwner;
    $("#nxmsgRenameBtn").hidden = !isOwner;
    $("#nxmsgRename").value = activeGroup.name;
  }
  $("#nxmsgGroupInfoBtn").addEventListener("click", () => {
    const el = $("#nxmsgGroupInfo"); el.hidden = !el.hidden;
    if (!el.hidden) renderGroupInfo();
  });
  $("#nxmsgNewGroupBtn").addEventListener("click", () => {
    const el = $("#nxmsgGroupPanel"); el.hidden = !el.hidden;
    if (!el.hidden) $("#nxmsgGroupName").focus();
  });
  $("#nxmsgCancelGroup").addEventListener("click", () => { $("#nxmsgGroupPanel").hidden = true; });
  $("#nxmsgCreateGroup").addEventListener("click", async () => {
    const err = $("#nxmsgGroupError"); err.textContent = "";
    const members = $("#nxmsgGroupMembers").value.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
    try {
      const d = await api("/api/messages/groups/create",
        { name: $("#nxmsgGroupName").value.trim(), members });
      $("#nxmsgGroupPanel").hidden = true;
      toast("👥 Group created — invite link is in Members");
      await loadConversations(); openGroup(d.group.id);
    } catch (e) { err.textContent = e.message; }
  });
  async function joinByCode(code) {
    const d = await api("/api/messages/groups/join", { code });
    toast(d.alreadyMember ? "You are already in " + d.group.name : "Joined " + d.group.name + " 👥");
    await loadConversations(); openGroup(d.group.id);
    return d;
  }
  $("#nxmsgJoinGroup").addEventListener("click", async () => {
    try { await joinByCode($("#nxmsgJoinCode").value); $("#nxmsgGroupPanel").hidden = true; }
    catch (e) { $("#nxmsgGroupError").textContent = e.message; }
  });
  $("#nxmsgGuestJoin").addEventListener("click", async () => {
    const err = $("#nxmsgGuestError"); err.textContent = "";
    try {
      const name = $("#nxmsgGuestName").value.trim();
      const code = $("#nxmsgGuestCode").value.trim();
      if (!name) throw new Error("Type a display name.");
      if (!code) throw new Error("Enter the invite code.");
      const d = await api("/api/messages/guest", { name });
      await enterMessages(d.user, null, { target: "/messages?join=" + encodeURIComponent(code) });
      await joinByCode(code);
    } catch (e) { err.textContent = e.message; }
  });
  $("#nxmsgAddMemberBtn").addEventListener("click", async () => {
    if (!activeGroup) return;
    try {
      const d = await api("/api/messages/group/add",
        { groupId: activeGroup.id, username: $("#nxmsgAddMember").value.trim() });
      activeGroup = d.group; $("#nxmsgAddMember").value = "";
      renderPeer(); renderGroupInfo(); loadConversations();
      toast("Added to the group");
    } catch (e) { $("#nxmsgGroupInfoError").textContent = e.message; }
  });
  $("#nxmsgCopyInvite").addEventListener("click", async () => {
    if (!activeGroup?.inviteCode) { toast("Invite link is off — tap New code"); return; }
    try { await navigator.clipboard.writeText(inviteUrl(activeGroup.inviteCode)); toast("Invite link copied"); }
    catch { $("#nxmsgInviteLink").select(); toast("Copy the invite link above"); }
  });
  async function inviteAction(action) {
    if (!activeGroup) return;
    try {
      const d = await api("/api/messages/group/invite", { groupId: activeGroup.id, action });
      activeGroup.inviteCode = d.inviteCode; renderGroupInfo();
      toast(action === "revoke" ? "Invite link turned off" : "New invite code ready");
    } catch (e) { $("#nxmsgGroupInfoError").textContent = e.message; }
  }
  $("#nxmsgRegenInvite").addEventListener("click", () => inviteAction("regenerate"));
  $("#nxmsgRevokeInvite").addEventListener("click", () => inviteAction("revoke"));
  $("#nxmsgRenameBtn").addEventListener("click", async () => {
    if (!activeGroup) return;
    try {
      const d = await api("/api/messages/group/rename",
        { groupId: activeGroup.id, name: $("#nxmsgRename").value.trim() });
      activeGroup = d.group; renderPeer(); renderGroupInfo(); loadConversations();
    } catch (e) { $("#nxmsgGroupInfoError").textContent = e.message; }
  });
  $("#nxmsgLeaveGroup").addEventListener("click", async () => {
    if (!activeGroup || !confirm("Leave " + activeGroup.name + "?")) return;
    try {
      const leftKey = currentConvKey();
      await api("/api/messages/group/leave", { groupId: activeGroup.id });
      if (progress) {
        delete progress.drafts[leftKey]; delete progress.scroll[leftKey];
        progress.queue = progress.queue.filter((q) => q.targetKey !== leftKey);
        progress.pins = progress.pins.filter((k) => k !== leftKey);
        if (selectedConvKey() === leftKey) { progress.selected = null; progress.threadOpen = false; }
        if (progressCache?.threads) delete progressCache.threads[leftKey];
        persistProgress(); persistCache();
      }
      activeGroup = null; messages = [];
      els.thread.hidden = true; els.empty.hidden = false;
      els.root.classList.remove("thread-open");
      toast("Left the group"); loadConversations();
    } catch (e) { $("#nxmsgGroupInfoError").textContent = e.message; }
  });

  /* ---------------- media: photos, files, voice notes + transcript, fog ---------------- */
  let fogNextPhoto = false;
  async function sendMedia(file, opts = {}) {
    if (!peer && !activeGroup) { toast("Open a chat first."); return; }
    if (file.size > 4 * 1024 * 1024) { toast("File too large — 4 MB max in Nexus Messages."); return; }
    const key = currentConvKey();
    const caption = els.input.value.trim();
    const item = { clientId: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
      kind: "media", scope: progressScope, targetKey: key,
      name: file.name, mime: file.type || "application/octet-stream", blob: file,
      duration: opts.duration || null, transcript: opts.transcript || null,
      fog: !!opts.fog, burnSeconds: Number($("#nxmsgBurn").value || 0),
      caption, text: caption, createdAt: Date.now(), attempts: 0,
      status: "queued", lastError: "", nextRetryAt: 0 };
    try {
      await idbMedia("put", item); // unsent file survives reload/offline
    } catch {
      /* IndexedDB unavailable (rare/private mode): send directly now. */
      const dataBase64 = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(",")[1] || "");
        r.onerror = reject; r.readAsDataURL(file);
      });
      const d = await api("/api/messages/media", {
        ...(activeGroup ? { groupId: activeGroup.id } : { to: peer.username }),
        clientId: item.clientId, name: item.name, mime: item.mime, dataBase64,
        duration: item.duration, transcript: item.transcript, fog: item.fog,
        burnSeconds: item.burnSeconds, text: caption });
      clearDraftFor(key);
      if (!messages.some((x) => x.id === d.message.id)) messages.push(d.message);
      renderMessages(); loadConversations();
      return;
    }
    const { blob, ...meta } = item;
    mediaQueueMeta.push(meta);
    clearDraftFor(key);
    syncQueuedBubbles(); renderMessages(); renderConversations();
    toast("Sending " + (opts.kindLabel || file.name) + "… (saved until sent)");
    flushMediaQueue().catch(() => {});
  }
  $("#nxmsgFile").addEventListener("change", async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try { await sendMedia(file, { fog: fogNextPhoto }); }
    catch (err) { toast(err.message); }
    fogNextPhoto = false;
  });
  let recorder = null, recordChunks = [], recordStart = 0, recognition = null, transcriptText = "";
  $("#nxmsgMic").addEventListener("click", async () => {
    if (recorder && recorder.state === "recording") { recorder.stop(); return; }
    if (!peer && !activeGroup) { toast("Open a chat first."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordChunks = []; transcriptText = "";
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => { if (e.data.size) recordChunks.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        try { recognition?.stop(); } catch {}
        $("#nxmsgMic").classList.remove("nxmsg-recording");
        $("#nxmsgMic").textContent = "🎤";
        const blob = new Blob(recordChunks, { type: recorder.mimeType || "audio/webm" });
        const file = new File([blob], "voice-note.webm", { type: blob.type });
        try {
          await sendMedia(file, { kindLabel: "voice note",
            duration: Math.round((Date.now() - recordStart) / 1000),
            transcript: transcriptText.trim() || null });
        } catch (err) { toast(err.message); }
      };
      // Speech-to-text while recording where the browser supports it
      // (Chrome/Edge/Safari); elsewhere the voice note still sends.
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        try {
          recognition = new SR();
          recognition.continuous = true; recognition.interimResults = false;
          recognition.onresult = (e) => {
            for (const r of e.results) if (r.isFinal) transcriptText += r[0].transcript + " ";
          };
          recognition.onerror = () => {};
          recognition.start();
        } catch { recognition = null; }
      }
      recordStart = Date.now();
      recorder.start();
      $("#nxmsgMic").classList.add("nxmsg-recording");
      $("#nxmsgMic").textContent = "⏹";
      toast(SR ? "Recording voice note with transcript… tap ⏹ to send"
               : "Recording voice note… tap ⏹ to send (transcript not supported in this browser)");
    } catch (err) { toast(mediaError(err, false).message); }
  });
  $("#nxmsgFogBtn").addEventListener("click", async () => {
    if (!peer && !activeGroup) { toast("Open a chat first."); return; }
    const note = prompt("🌫️ Fogged Glass secret note — they wipe to reveal, fog creeps back.\nLeave blank to pick a fogged photo instead:");
    if (note === null) return;
    if (!note.trim()) { fogNextPhoto = true; $("#nxmsgFile").click(); return; }
    try { await sendText(note.trim(), { fogNote: true }); }
    catch (err) { toast(err.message); }
  });

  /* ---------------- location pin ---------------- */
  $("#nxmsgLocationBtn").addEventListener("click", () => {
    if (!peer && !activeGroup) { toast("Open a chat first."); return; }
    if (!navigator.geolocation) { toast("Location is not supported in this browser."); return; }
    toast("Getting your location…");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const d = await api("/api/messages/location", {
          ...(activeGroup ? { groupId: activeGroup.id } : { to: peer.username }),
          lat: pos.coords.latitude, lon: pos.coords.longitude,
          label: "Location pin", burnSeconds: Number($("#nxmsgBurn").value || 0) });
        if (!messages.some((x) => x.id === d.message.id)) messages.push(d.message);
        renderMessages(); loadConversations();
      } catch (err) { toast(err.message); }
    }, (err) => toast(err.code === 1
      ? "Location blocked. Allow location for Nexus in your browser settings, then try again."
      : "Could not get your location. Try again outdoors / with GPS on."),
    { enableHighAccuracy: true, timeout: 12000 });
  });

  /* ---------------- watch party (synced YouTube) ---------------- */
  let watch = null; // {videoId, host, player}
  function loadYtApi() {
    return new Promise((resolve) => {
      if (window.YT?.Player) return resolve();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
      setTimeout(resolve, 4000);
    });
  }
  async function showWatch(videoId, hostName, isHost) {
    $("#nxmsgWatch").hidden = false;
    $("#nxmsgWatchTitle").textContent = "🎬 Watch party" + (hostName ? " · hosted by " + hostName : "");
    await loadYtApi();
    $("#nxmsgWatchPlayer").innerHTML = '<div id="nxmsgYtPlayer"></div>';
    watch = { videoId, host: isHost, player: null };
    if (window.YT?.Player) {
      watch.player = new YT.Player("nxmsgYtPlayer", {
        videoId, playerVars: { playsinline: 1, rel: 0 },
        events: { onReady: (e) => { if (isHost) e.target.playVideo(); } },
      });
    } else {
      $("#nxmsgWatchPlayer").innerHTML =
        `<iframe src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1" allowfullscreen allow="autoplay; encrypted-media"></iframe>`;
    }
  }
  async function watchSend(action, time = 0) {
    try {
      await api("/api/messages/watch", {
        ...(activeGroup ? { groupId: activeGroup.id } : { to: peer?.username }),
        action, videoId: watch?.videoId || "", time });
    } catch (err) { toast(err.message); }
  }
  $("#nxmsgWatchBtn").addEventListener("click", async () => {
    if (!peer && !activeGroup) { toast("Open a chat first."); return; }
    const link = prompt("🎬 Watch party — paste a YouTube link. Everyone in this chat watches in sync:");
    if (!link) return;
    const videoId = youtubeId(link.trim()) || (/^[\w-]{6,20}$/.test(link.trim()) ? link.trim() : null);
    if (!videoId) { toast("That does not look like a YouTube link."); return; }
    await showWatch(videoId, "you", true);
    watchSend("start", 0);
  });
  $("#nxmsgWatchPlay").addEventListener("click", () => {
    watch?.player?.playVideo?.();
    watchSend("play", watch?.player?.getCurrentTime?.() || 0);
  });
  $("#nxmsgWatchPause").addEventListener("click", () => {
    watch?.player?.pauseVideo?.();
    watchSend("pause", watch?.player?.getCurrentTime?.() || 0);
  });
  $("#nxmsgWatchStop").addEventListener("click", () => {
    watchSend("stop"); watch = null; $("#nxmsgWatch").hidden = true;
    $("#nxmsgWatchPlayer").innerHTML = "";
  });
  async function onWatchEvent(data) {
    if (data.action === "start") {
      toast("🎬 Watch party started by " + (data.from?.displayName || data.from?.username || "someone"));
      notifyIncoming("Watch party", "Tap Messages to watch together");
      await showWatch(data.videoId, data.from?.displayName || data.from?.username, false);
      return;
    }
    if (!watch?.player) return;
    const drift = Math.abs((watch.player.getCurrentTime?.() || 0) - (data.time || 0));
    if (data.action === "play") { if (drift > 2) watch.player.seekTo(data.time, true); watch.player.playVideo(); }
    else if (data.action === "pause") { watch.player.seekTo(data.time, true); watch.player.pauseVideo(); }
    else if (data.action === "seek") watch.player.seekTo(data.time, true);
    else if (data.action === "stop") {
      watch = null; $("#nxmsgWatch").hidden = true; $("#nxmsgWatchPlayer").innerHTML = "";
      toast("Watch party ended");
    }
  }

  /* ---------------- chat themes (per conversation, this browser) ---------------- */
  function applyTheme() {
    const theme = progress?.themes?.[currentConvKey()] ?? "glass";
    els.thread.dataset.theme = theme;
    $("#nxmsgTheme").value = theme;
  }
  $("#nxmsgTheme").addEventListener("change", (e) => {
    if (progress && currentConvKey()) {
      progress.themes[currentConvKey()] = e.target.value;
      persistProgress();
    }
    applyTheme();
  });
  const _renderPeerTheme = renderPeer;
  renderPeer = function () { _renderPeerTheme(); applyTheme(); };

  /* ---------------- settings: sound / typing preview / push ---------------- */
  function syncSettingsToggles() {
    $("#nxmsgSoundToggle").checked = soundOn();
    $("#nxmsgTypingPreviewToggle").checked =
      progress?.settings?.typingPreview === true ||
      (() => { try { return localStorage.getItem("nexus2-messages-typing-preview") === "on"; } catch { return false; } })();
    if (me) $("#nxmsgDiscoverToggle").checked = me.discoverable !== false;
    applyViewWebUsers();
    if ("Notification" in window && Notification.permission === "granted")
      $("#nxmsgPushToggle").checked = true;
  }
  $("#nxmsgSettingsBtn").addEventListener("click", syncSettingsToggles);
  for (const sel of ["#nxmsgViewWebUsersToggle", "#nxmsgViewWebUsersToggleMain"])
    $(sel)?.addEventListener("change", (e) => setViewWebUsers(e.target.checked));
  $("#nxmsgSoundToggle").addEventListener("change", (e) => {
    try { localStorage.setItem("nexus2-messages-sound", e.target.checked ? "on" : "off"); } catch {}
    if (progress) { progress.settings.sound = e.target.checked; persistProgress(); }
    if (e.target.checked) playDing();
  });
  $("#nxmsgTypingPreviewToggle").addEventListener("change", (e) => {
    try { localStorage.setItem("nexus2-messages-typing-preview", e.target.checked ? "on" : "off"); } catch {}
    if (progress) { progress.settings.typingPreview = e.target.checked; persistProgress(); }
    toast(e.target.checked ? "Live typing preview on — people see what you type"
                           : "Live typing preview off");
  });
  function urlB64ToBytes(b64) {
    const pad = "=".repeat((4 - b64.length % 4) % 4);
    const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }
  $("#nxmsgPushToggle").addEventListener("change", async (e) => {
    const note = $("#nxmsgPushNote");
    try {
      if (!e.target.checked) {
        const reg = await navigator.serviceWorker?.ready;
        const sub = await reg?.pushManager.getSubscription();
        if (sub) { await api("/api/messages/push/subscribe", { subscription: sub.toJSON(), unsubscribe: true }); await sub.unsubscribe(); }
        toast("Push notifications off"); return;
      }
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
        throw new Error("Push is not supported in this browser. On iPhone/iPad, install Nexus (Add to Home Screen) first — iOS 16.4+.");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") throw new Error("Notifications were not allowed. Enable them in your browser/app settings.");
      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await api("/api/messages/push/key");
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) });
      await api("/api/messages/push/subscribe", { subscription: sub.toJSON() });
      note.textContent = "Push on ✓ — new Nexus Messages will notify this device, even with Nexus closed (where the browser allows).";
      toast("Push notifications on");
    } catch (err) {
      e.target.checked = false;
      note.textContent = err.message;
      toast(err.message);
    }
  });

  /* ---- iPhone keyboard: keep composer above it (visualViewport) ---- */
  function fitViewport() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--vvh", h + "px");
    if (document.activeElement === els.input)
      setTimeout(() => { els.messages.scrollTop = els.messages.scrollHeight; }, 60);
  }
  window.visualViewport?.addEventListener("resize", fitViewport);
  window.visualViewport?.addEventListener("scroll", fitViewport);
  window.addEventListener("orientationchange", () => setTimeout(fitViewport, 250));
  els.input.addEventListener("focus", () => setTimeout(fitViewport, 300));
  fitViewport();

  /* ---- Users presence refresh: people appear/disappear as they
     come and go from the website ---- */
  setInterval(() => {
    if (me && !me.guest && viewWebUsersOn() && !document.hidden)
      loadWebUsers(true).catch(() => {});
  }, 20000);

  /* ---- burn countdown: remove expired locally ---- */
  setInterval(() => {
    const now = Date.now();
    if (messages.some((m) => m.expiresAt && m.expiresAt <= now)) {
      messages = messages.filter((m) => !m.expiresAt || m.expiresAt > now);
      renderMessages(); loadConversations();
    }
  }, 5000);

  /* ---------------- group call (mesh WebRTC, up to 6) ---------------- */
  let gc = null, gcIncoming = null, gcQualityTimer = null, gcQualityLabel = "";
  let gcJoining = false, gcGeneration = 0;
  const GC_MAX = 6;
  function gcPayload(extra = {}) {
    return { groupCall: true, groupId: gc?.groupId || gcIncoming?.groupId,
      groupName: gc?.name || gcIncoming?.groupName, host: gc?.host || gcIncoming?.host, ...extra };
  }
  function gcTile(username, user) {
    const grid = $("#nxmsgCallGrid");
    let tile = grid.querySelector(`[data-gc-user="${CSS.escape(username)}"]`);
    if (!tile) {
      tile = document.createElement("div");
      tile.className = "nxmsg-call-tile"; tile.dataset.gcUser = username;
      tile.innerHTML = `<span class="nxmsg-avatar">${esc(initial(user || { username }))}</span>
        <video autoplay playsinline></video><span>${esc(user?.displayName || username)}</span>`;
      grid.appendChild(tile);
    }
    return tile;
  }
  function gcStatus() {
    if (!gc) return;
    const n = gc.roster.size;
    // Re-divide the mesh video budget when people join/leave.
    if (gc._tunedFor !== n) {
      gc._tunedFor = n;
      for (const entry of gc.peers.values())
        tuneSenders(entry.pc, Math.min(startTier(), 1),
          Math.max(1, n - 1)).catch(() => {});
    }
    callStatus(n <= 1 ? "Ringing the group…" :
      "Group call · " + n + " people" + (gc.video ? " · video" : " · voice") +
      (gcQualityLabel ? " · " + gcQualityLabel : ""));
    callEls.name.textContent = "👥 " + gc.name;
  }
  async function gcEnsurePeer(user) {
    if (!gc || user.username === me.username || gc.peers.has(user.username)) return;
    if (gc.roster.size > GC_MAX) return;
    const entry = { user, pc: new RTCPeerConnection(RTC_CONFIG), pendingIce: [] };
    gc.peers.set(user.username, entry);
    gcTile(user.username, user);
    for (const track of gc.stream.getTracks()) entry.pc.addTrack(track, gc.stream);
    ensureVideoTransceiver(entry.pc);
    preferCodecs(entry.pc);
    // Mesh upload multiplies per peer: divide the video budget.
    tuneSenders(entry.pc, Math.min(startTier(), 1),
      Math.max(1, gc.roster.size - 1)).catch(() => {});
    entry.pc.onicecandidate = (e) => {
      if (e.candidate) signalTo(user.username, "ice",
        gcPayload({ candidate: e.candidate }), { callId: gc.id, video: gc.video, noAck: true }).catch(() => {});
    };
    entry.pc.ontrack = (e) => {
      const tile = gcTile(user.username, user);
      const video = tile.querySelector("video");
      const stream = e.streams[0] || video.srcObject || new MediaStream();
      if (e.track && !stream.getTracks().includes(e.track)) stream.addTrack(e.track);
      video.srcObject = stream;
      video.play?.().catch(() => {});
      if (e.track?.kind === "video")
        e.track.onunmute = () => video.play?.().catch(() => {});
    };
    entry.restarts = 0; entry.remoteCand = 0; entry.lastRemoteIceAt = 0;
    const mine = () => gc?.peers.get(user.username) === entry;
    entry.pc.onconnectionstatechange = () => {
      if (!mine()) return; // stale peer from a previous group call
      const st = entry.pc.connectionState;
      if (st === "disconnected") {
        clearTimeout(entry._discT);
        entry._discT = setTimeout(() => { if (mine()) gcIceRestart(user, true); }, 6000);
      } else if (st === "failed") gcIceRestart(user, true);
      else if (st === "connected") { entry.restarts = 0; clearTimeout(entry._watchT); gcStatus(); }
      else if (st === "connecting" || st === "new") {
        clearTimeout(entry._watchT);
        // Watchdog only for a genuine stall: restarting a checking
        // mesh route at 8s threw away checks about to succeed.
        entry._watchT = setTimeout(() => {
          if (mine() && entry.pc.connectionState !== "connected") gcIceRestart(user);
        }, 20000);
        callStatus("Group call \u00b7 connecting to " +
          (user.displayName || user.username) + "\u2026");
      }
      else if (st === "closed") gcStatus();
    };
    entry.pc.oniceconnectionstatechange = () => {
      if (mine() && entry.pc.iceConnectionState === "failed") gcIceRestart(user, true);
    };
    // Deterministic offerer (lower username) avoids glare in the mesh.
    if (me.username < user.username) {
      const offer = tuneOpusSdp(await entry.pc.createOffer());
      if (!mine()) return;
      await entry.pc.setLocalDescription(offer);
      await signalTo(user.username, "offer",
        gcPayload({ sdp: offer }), { callId: gc.id, video: gc.video }).catch(() => {});
    }
  }
  async function gcIceRestart(user, force = false) {
    const entry = gc?.peers.get(user.username);
    if (!entry || entry.restarts >= 3 ||
        entry.pc.connectionState === "connected" ||
        entry.pc.connectionState === "closed") return;
    if (!force && entry.pc.connectionState === "connecting" &&
        entry.pc.iceConnectionState === "checking" && entry.remoteCand > 0 &&
        Date.now() - entry.lastRemoteIceAt < 12000) return;
    if (Date.now() - (entry.lastRestartAt || 0) < (force ? 3000 : 8000)) return;
    entry.lastRestartAt = Date.now();
    entry.restarts++;
    callStatus("Reconnecting to " + (user.displayName || user.username) + "…");
    if (me.username < user.username) {
      try {
        preferCodecs(entry.pc);
        const offer = tuneOpusSdp(await entry.pc.createOffer({ iceRestart: true }));
        await entry.pc.setLocalDescription(offer);
        await signalTo(user.username, "offer",
          gcPayload({ sdp: offer, iceRestart: true }),
          { callId: gc.id, video: gc.video });
      } catch {}
    } else {
      signalTo(user.username, "accept", gcPayload({ iceRestart: true }),
        { callId: gc.id, video: gc.video }).catch(() => {});
    }
  }
  function startGcQualityMonitor() {
    clearInterval(gcQualityTimer);
    let tier = Math.min(startTier(), 1), good = 0;
    gcQualityTimer = setInterval(async () => {
      if (!gc || !gc.peers.size) return;
      let worst = 3, worstRtt = 0, any = false;
      for (const entry of gc.peers.values()) {
        if (entry.pc.connectionState !== "connected") continue;
        any = true;
        try {
          const report = await entry.pc.getStats();
          let rttMs = 0, loss = 0, availBps = 0;
          report.forEach((st) => {
            if (st.type === "candidate-pair" && (st.nominated || st.state === "succeeded")) {
              if (st.currentRoundTripTime) rttMs = st.currentRoundTripTime * 1000;
              if (st.availableOutgoingBitrate) availBps = st.availableOutgoingBitrate;
            } else if (st.type === "remote-inbound-rtp") {
              if (typeof st.fractionLost === "number") loss = Math.max(loss, st.fractionLost);
              if (!rttMs && st.roundTripTime) rttMs = st.roundTripTime * 1000;
            }
          });
          worst = Math.min(worst, desiredTier({ rttMs, loss, availBps }));
          worstRtt = Math.max(worstRtt, rttMs);
        } catch {}
      }
      if (!any) return;
      const want = Math.min(worst, 2);
      if (want < tier) { tier = want; good = 0; }
      else if (want > tier && ++good >= 2) { tier++; good = 0; }
      else if (want === tier) good = 0;
      for (const entry of gc.peers.values())
        tuneSenders(entry.pc, tier, Math.max(1, gc.roster.size - 1)).catch(() => {});
      gcQualityLabel = CALL_TIERS[tier].label +
        (worstRtt ? " · " + Math.round(worstRtt) + " ms" : "");
      gcStatus();
    }, 2500);
  }
  async function gcBroadcastRoster() {
    if (!gc || gc.host !== me.username) return;
    const rosterUsers = [...gc.roster.values()];
    const targets = new Set([...rosterUsers.map((u) => u.username),
      ...(gc.ringing || [])]);
    for (const username of targets) {
      if (username === me.username) continue;
      signalTo(username, "group-roster",
        gcPayload({ rosterUsers }), { callId: gc.id, video: gc.video }).catch(() => {});
    }
  }
  async function gcJoin(groupId, name, video, hostUsername, callIdValue) {
    const gen = gcGeneration;
    const configReady = rtcConfigSoon(); // parallel, capped wait
    const stream = await getMedia(video);
    await configReady;
    if (gen !== gcGeneration) { // ended while joining: stay ended
      stream.getTracks().forEach((t) => t.stop());
      throw new Error("Group call ended.");
    }
    gc = { id: callIdValue, groupId, name, video, host: hostUsername,
      stream, peers: new Map(), roster: new Map(), ringing: [] };
    gc.roster.set(me.username, { id: me.id, username: me.username, displayName: me.displayName });
    callEls.box.hidden = false;
    callEls.box.classList.remove("is-connected"); callEls.box.classList.add("is-group");
    callEls.accept.hidden = true; callEls.retry.hidden = true;
    callEls.remote.hidden = true;
    $("#nxmsgCallGrid").hidden = false;
    $("#nxmsgCallGrid").innerHTML = "";
    const myTile = gcTile(me.username, me);
    const myVideo = myTile.querySelector("video");
    myVideo.srcObject = stream; myVideo.muted = true;
    myVideo.play?.().catch(() => {});
    callEls.local.hidden = true;
    callEls.avatar.textContent = "👥";
    cameraOn = !!stream.getVideoTracks().length; setCameraButton();
    gcStatus(); startGcQualityMonitor();
  }
  async function startGroupCall(video) {
    if (!activeGroup) return;
    if (pc || incoming || gc || gcIncoming || gcJoining) { toast("Already in a call"); return; }
    const others = (activeGroup.members || []).filter((m) => m.id !== me.id);
    if (!others.length) { toast("Add people to the group first."); return; }
    gcJoining = true;
    try {
      const callIdValue = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      logCall({ name: activeGroup.name, groupId: activeGroup.id, video,
        dir: "outgoing group", at: Date.now() });
      await gcJoin(activeGroup.id, activeGroup.name, video, me.username, callIdValue);
      gc.ringing = others.map((m) => m.username);
      for (const m of others.slice(0, 20))
        signalTo(m.username, "ring", gcPayload(), { callId: gc.id, video }).catch(() => {});
      gcStatus();
      const gid = gc.id;
      setTimeout(() => {
        if (gc?.id === gid && gc.roster.size <= 1) { toast("No answer from the group."); endGroupCall(true); }
      }, 60000);
    } catch (err) { toast(err.message); endGroupCall(false); }
    finally { gcJoining = false; }
  }
  async function acceptGroupCall() {
    if (!gcIncoming || gcJoining) return;
    const inc = gcIncoming; gcIncoming = null;
    gcJoining = true;
    try {
      await gcJoin(inc.groupId, inc.groupName, inc.video, inc.host, inc.callId);
      if (inc.from?.username) {
        gc.roster.set(inc.from.username, inc.from);
        await gcEnsurePeer(inc.from);
      }
      await signalTo(inc.host, "accept", gcPayload(), { callId: gc.id, video: gc.video }).catch(() => {});
      gcStatus();
    } catch (err) {
      toast(err.message);
      signalTo(inc.host, "reject", { groupCall: true, groupId: inc.groupId },
        { callId: inc.callId, video: inc.video }).catch(() => {});
      endGroupCall(false);
    } finally { gcJoining = false; }
  }
  function endGroupCall(notify) {
    gcGeneration++; // invalidate any in-flight join
    if (gcIncoming && notify)
      signalTo(gcIncoming.host, "reject", { groupCall: true, groupId: gcIncoming.groupId },
        { callId: gcIncoming.callId, video: gcIncoming.video }).catch(() => {});
    gcIncoming = null;
    if (!gc) { callEls.box.hidden = true; return; }
    if (notify) for (const username of gc.peers.keys())
      signalTo(username, "end", gcPayload(), { callId: gc.id, video: gc.video }).catch(() => {});
    if (notify && gc.host !== me.username)
      signalTo(gc.host, "end", gcPayload(), { callId: gc.id, video: gc.video }).catch(() => {});
    clearInterval(gcQualityTimer); gcQualityTimer = null; gcQualityLabel = "";
    for (const entry of gc.peers.values()) {
      clearTimeout(entry._discT); clearTimeout(entry._watchT); entry.pc.close();
    }
    gc.stream?.getTracks().forEach((t) => t.stop());
    gc = null;
    $("#nxmsgCallGrid").hidden = true;
    $("#nxmsgCallGrid").innerHTML = "";
    callEls.remote.hidden = false;
    callEls.box.classList.remove("is-group", "is-connected");
    callEls.box.hidden = true;
    callEls.accept.hidden = true; callEls.retry.hidden = true; connectStage = "";
    callEls.mute.textContent = "Mute"; cameraOn = false; cameraBusy = false; setCameraButton();
  }
  async function onGroupCallSignal(sig) {
    const from = sig.from, payload = sig.payload || {};
    if (sig.type === "ring") {
      if (gc || pc || incoming || gcIncoming || gcJoining) {
        signalTo(from.username, "busy", { groupCall: true, groupId: payload.groupId },
          { callId: sig.callId, video: sig.video }).catch(() => {});
        return;
      }
      logCall({ name: payload.groupName || "Group", groupId: payload.groupId,
        video: !!sig.video, dir: "incoming group", at: Date.now() });
      gcIncoming = { from, groupId: payload.groupId, groupName: payload.groupName || "Group",
        host: payload.host || from.username, video: !!sig.video, callId: sig.callId };
      callEls.box.hidden = false;
      callEls.box.classList.remove("is-connected", "is-group");
      callEls.accept.hidden = false; callEls.retry.hidden = true;
      callEls.name.textContent = "👥 " + gcIncoming.groupName;
      callEls.avatar.textContent = "👥";
      callStatus((from.displayName || from.username) + " started a group " +
        (sig.video ? "video" : "voice") + " call…");
      notifyIncoming("Group call", gcIncoming.groupName);
      setTimeout(() => {
        if (gcIncoming?.callId === sig.callId) { gcIncoming = null; callEls.box.hidden = true; }
      }, 60000);
      return;
    }
    if (!gc || sig.callId !== gc.id) return;
    if (sig.type === "accept" && payload.iceRestart) {
      gcIceRestart(from); return;
    }
    if (sig.type === "accept") {
      if (gc.roster.size >= GC_MAX) {
        signalTo(from.username, "busy", gcPayload(), { callId: gc.id, video: gc.video }).catch(() => {});
        return;
      }
      gc.roster.set(from.username, from);
      await gcEnsurePeer(from);
      gcBroadcastRoster();
      gcStatus();
    } else if (sig.type === "group-roster") {
      for (const u of payload.rosterUsers || []) {
        if (u.username === me.username) continue;
        gc.roster.set(u.username, u);
        await gcEnsurePeer(u);
      }
      gcStatus();
    } else if (sig.type === "offer" && payload.sdp) {
      gc.roster.set(from.username, from);
      await gcEnsurePeer(from);
      const entry = gc.peers.get(from.username);
      if (!entry) return;
      if (entry.pc.remoteDescription?.sdp === payload.sdp.sdp) return; // replay
      if (entry.pc.signalingState !== "stable") {
        // Deterministic polite peer (higher username rolls back).
        if (me.username < from.username) return;
        await entry.pc.setLocalDescription({ type: "rollback" }).catch(() => {});
      }
      await entry.pc.setRemoteDescription(payload.sdp).catch(() => {});
      for (const c of entry.pendingIce) await entry.pc.addIceCandidate(c).catch(() => {});
      entry.pendingIce = [];
      preferCodecs(entry.pc);
      const answer = tuneOpusSdp(await entry.pc.createAnswer());
      await entry.pc.setLocalDescription(answer);
      await signalTo(from.username, "answer",
        gcPayload({ sdp: answer }), { callId: gc.id, video: gc.video }).catch(() => {});
      gcStatus();
    } else if (sig.type === "answer" && payload.sdp) {
      const entry = gc.peers.get(from.username);
      if (entry && entry.pc.signalingState === "have-local-offer") {
        await entry.pc.setRemoteDescription(payload.sdp).catch(() => {});
        for (const c of entry.pendingIce) await entry.pc.addIceCandidate(c).catch(() => {});
        entry.pendingIce = [];
      }
    } else if (sig.type === "ice" && payload.candidate) {
      const entry = gc.peers.get(from.username);
      if (entry) { entry.remoteCand++; entry.lastRemoteIceAt = Date.now(); }
      if (entry?.pc.remoteDescription) await entry.pc.addIceCandidate(payload.candidate).catch(() => {});
      else if (entry) entry.pendingIce.push(payload.candidate);
    } else if (sig.type === "camera-state") {
      toast((from.displayName || from.username) +
        (payload.cameraOn ? " turned their camera on" : " turned their camera off"));
      const tile = document.querySelector(`[data-gc-user="${CSS.escape(from.username)}"] video`);
      if (tile && payload.cameraOn) tile.play?.().catch(() => {});
    } else if (sig.type === "reject" || sig.type === "busy") {
      toast((from.displayName || from.username) + (sig.type === "busy" ? " is in another call" : " declined"));
      gc.roster.delete(from.username); gcStatus();
    } else if (sig.type === "end") {
      const entry = gc.peers.get(from.username);
      if (entry) { entry.pc.close(); gc.peers.delete(from.username); }
      gc.roster.delete(from.username);
      document.querySelector(`[data-gc-user="${CSS.escape(from.username)}"]`)?.remove();
      if (from.username === gc.host && gc.roster.size <= 1) { toast("Group call ended"); endGroupCall(false); }
      else gcStatus();
    }
  }


  /* ---- Liquid Glass slider bottom nav: Calls · Contacts · Keypad · Search ---- */
  const NAV_VIEWS = { calls: "#nxmsgViewCalls", contacts: "#nxmsgViewContacts",
    keypad: "#nxmsgViewKeypad", search: "#nxmsgViewSearch" };
  function setNavView(name, save = true) {
    const buttons = [...document.querySelectorAll("#nxmsgBottomNav [data-nav]")];
    const idx = buttons.findIndex((b) => b.dataset.nav === name);
    if (idx < 0) return;
    buttons.forEach((b) => b.classList.toggle("on", b.dataset.nav === name));
    $("#nxmsgNavSlider").style.transform = `translateX(${idx * 100}%)`;
    for (const [key, sel] of Object.entries(NAV_VIEWS)) $(sel).hidden = key !== name;
    if (name === "calls") renderCallLog();
    if (name === "search") $("#nxmsgMsgSearch").focus();
    if (name === "keypad") $("#nxmsgKeypadDisplay").focus();
    if (save && progress) { progress.navView = name; persistProgress(); }
  }
  document.querySelectorAll("#nxmsgBottomNav [data-nav]").forEach((b) =>
    b.addEventListener("click", () => setNavView(b.dataset.nav)));

  function callLog() { return progress?.callLog || []; }
  function logCall(entry) {
    if (!progress) return;
    progress.callLog = [entry, ...callLog()].slice(0, 50);
    persistProgress();
  }
  function renderCallLog() {
    const box = $("#nxmsgCallLog");
    const log = callLog();
    box.innerHTML = log.length ? "" :
      '<p class="nxmsg-note">No calls yet. Open a chat and tap 📞 or 🎥, or use the Keypad.</p>';
    for (const c of log) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "nxmsg-callrow";
      b.innerHTML = `<span class="nxmsg-avatar${c.groupId ? " nxmsg-group-avatar" : ""}">${c.groupId ? "👥" : esc((c.name || "N").charAt(0).toUpperCase())}</span>
        <span class="nxmsg-conv-meta"><strong>${esc(c.name)}</strong>
        <small>${c.video ? "🎥" : "📞"} ${esc(c.dir)} · ${new Date(c.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small></span>
        <span aria-hidden="true">📞</span>`;
      b.addEventListener("click", async () => {
        if (c.groupId) { await openGroup(c.groupId); startGroupCall(!!c.video); }
        else if (c.username) { await openConversation(c.username); startCall(!!c.video); }
      });
      box.appendChild(b);
    }
  }

  /* Keypad: Nexus username -> WebRTC call; phone number -> dialer */
  const KEYPAD = [["1",""],["2","ABC"],["3","DEF"],["4","GHI"],["5","JKL"],["6","MNO"],
    ["7","PQRS"],["8","TUV"],["9","WXYZ"],["*",""],["0","+"],["#",""],["⌫",""]];
  const keypadEl = $("#nxmsgKeypad");
  for (const [digit, letters] of KEYPAD) {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = digit + (letters ? `<small>${letters}</small>` : "");
    b.setAttribute("aria-label", "Key " + digit);
    b.addEventListener("click", () => {
      const display = $("#nxmsgKeypadDisplay");
      if (digit === "⌫") display.value = display.value.slice(0, -1);
      else display.value += digit;
      display.focus();
    });
    keypadEl.appendChild(b);
  }
  $("#nxmsgKeypadCall").addEventListener("click", async () => {
    const value = $("#nxmsgKeypadDisplay").value.trim();
    if (!value) { toast("Type a Nexus username or phone number."); return; }
    if (/^[+()\-.\s\d]{7,}$/.test(value) && !/[a-z]/i.test(value)) {
      location.href = "tel:" + value.replace(/[^\d+]/g, "");
      return;
    }
    const username = value.toLowerCase().replace(/^@/, "");
    try {
      await openConversation(username);
      if (peer && peer.username === username) startCall(false);
    } catch { toast("No Nexus Messages account named @" + username); }
  });
  $("#nxmsgKeypadDisplay").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#nxmsgKeypadCall").click();
  });

  /* Search all messages */
  let msgSearchSeq = 0;
  $("#nxmsgMsgSearch").addEventListener("input", () => {
    const q = $("#nxmsgMsgSearch").value.trim();
    const seq = ++msgSearchSeq;
    const box = $("#nxmsgMsgResults");
    if (q.length < 2) { box.innerHTML = ""; return; }
    setTimeout(async () => {
      if (seq !== msgSearchSeq) return;
      try {
        const d = await api("/api/messages/search-messages?q=" + encodeURIComponent(q));
        if (seq !== msgSearchSeq) return;
        box.innerHTML = d.results.length ? "" : '<p class="nxmsg-note">No messages found.</p>';
        for (const r of d.results) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "nxmsg-callrow";
          b.innerHTML = `<span class="nxmsg-avatar${r.groupId ? " nxmsg-group-avatar" : ""}">${r.groupId ? "👥" : esc(initial(r.from || {}))}</span>
            <span class="nxmsg-conv-meta"><strong>${esc(r.groupName || r.from?.displayName || r.from?.username || "")}</strong>
            <small>${esc(r.text)}</small></span>
            <small>${new Date(r.at).toLocaleDateString([], { month: "short", day: "numeric" })}</small>`;
          b.addEventListener("click", () => {
            setNavView("contacts");
            if (r.groupId) openGroup(r.groupId);
            else if (r.withUsername) openConversation(r.withUsername);
          });
          box.appendChild(b);
        }
      } catch (err) { toast(err.message); }
    }, 300);
  });

  /* ---------------- boot ---------------- */
  setAuthMode("login");
  try { const last = localStorage.getItem("nexus2-messages-username");
    if (last) $("#nxmsgUsername").value = last; } catch {}
  const joinCode = new URLSearchParams(location.search).get("join");
  if (joinCode) {
    $("#nxmsgGuestCode").value = joinCode.toUpperCase();
    $("#nxmsgJoinCode").value = joinCode.toUpperCase();
    api("/api/messages/invite?code=" + encodeURIComponent(joinCode)).then((d) => {
      toast("👥 Invite to " + d.group.name + " (" + d.group.memberCount + " people)");
      if (!me) $("#nxmsgGuestName").focus();
    }).catch((err) => { $("#nxmsgGuestError").textContent = err.message; });
  }
  /* Reload/PWA: show this device's saved chats immediately while the
     session check runs, then replace with the live inbox. */
  try {
    const scope = localStorage.getItem(LAST_SCOPE_KEY);
    const saved = scope && readJsonStorage(PROGRESS_PREFIX + scope);
    if (saved?.account && !joinCode)
      enterMessages(saved.account, null, { offlineCached: true }).catch(() => {});
  } catch {}
  api("/api/messages/me").then(async (d) => {
    if (d.user) {
      await enterMessages(d.user, d.progress, { inbox: d.inbox || null });
      if (joinCode) { try { await joinByCode(joinCode); } catch (e) { toast(e.message); } }
    } else {
      /* Session ended: keep scoped progress locked, show sign-in only. */
      try { localStorage.removeItem(LAST_SCOPE_KEY); } catch {}
      showAuth();
    }
  }).catch(async (err) => {
    /* Offline / free host waking: restore this device's saved inbox for
       the last signed-in account (drafts/queue/settings intact), then
       re-check the session when the connection returns. */
    let restored = false;
    try {
      const scope = localStorage.getItem(LAST_SCOPE_KEY);
      const saved = scope && readJsonStorage(PROGRESS_PREFIX + scope);
      if (saved?.account) {
        await enterMessages(saved.account, null,
          { offlineCached: true, target: safeMessagesTarget() });
        restored = true;
        toast("Offline — your saved Messages progress is restored. It will sync when Nexus is back.");
        clearInterval(sessionRetryTimer);
        sessionRetryTimer = setInterval(() => {
          if (!offlineCachedMode) { clearInterval(sessionRetryTimer); return; }
          checkSession().catch(() => {});
        }, 20000);
      }
    } catch {}
    if (!restored) { showAuth(); $("#nxmsgAuthError").textContent = err.message; }
  });
})();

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
  function soundOn() { try { return localStorage.getItem("nexus2-messages-sound") !== "off"; } catch { return true; } }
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
  async function api(path, body) {
    let res;
    try { res = await fetch(path, body === undefined
      ? { credentials: "same-origin", cache: "no-store" }
      : { method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch { throw new Error("Could not reach Nexus (it may be waking up on the free host). Check your connection, wait a few seconds, and try again."); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Nexus Messages request failed (HTTP ${res.status}). Try again.`);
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
      const data = await api("/api/messages/" + authMode, {
        username,
        displayName: $("#nxmsgDisplay").value.trim(),
        password: $("#nxmsgPassword").value,
        discoverable: $("#nxmsgDiscoverable").checked,
      });
      /* Verify the session cookie stuck before showing the inbox, so a
         cookie-blocking browser gets a clear message, not a silent
         bounce back to sign-in on reload. */
      const check = await api("/api/messages/me").catch(() => ({}));
      if (!check.user) throw new Error("Signed in, but your browser did not keep the Nexus cookie. Allow cookies for this site (or turn off private/incognito), then sign in again.");
      me = check.user || data.user;
      try { localStorage.setItem("nexus2-messages-username", me.username); } catch {}
      showInbox();
      toast("Signed in as @" + me.username);
    } catch (err) { errEl.textContent = err.message; }
    finally { btn.disabled = false; setAuthMode(authMode); }
  });
  $("#nxmsgLogoutBtn").addEventListener("click", async () => {
    endCall(false);
    await api("/api/messages/logout", {}).catch(() => {});
    me = null; peer = null; activeGroup = null; endGroupCall(false); stopRealtime(); showAuth();
  });
  $("#nxmsgSettingsBtn").addEventListener("click", () => {
    const el = $("#nxmsgSettings"); el.hidden = !el.hidden;
    $("#nxmsgDiscoverToggle").checked = me?.discoverable !== false;
  });
  $("#nxmsgDiscoverToggle").addEventListener("change", async (e) => {
    try {
      const d = await api("/api/messages/settings", { discoverable: e.target.checked });
      me = d.user; toast(e.target.checked ? "People can find you by username" : "Hidden from username search");
    } catch (err) { toast(err.message); }
  });

  function showAuth() {
    els.auth.hidden = false; els.inbox.hidden = true;
    $("#nxmsgBottomNav").hidden = true;
    els.thread.hidden = true; els.empty.hidden = false;
    els.root.classList.remove("thread-open");
  }
  function showInbox() {
    els.auth.hidden = true; els.inbox.hidden = false;
    $("#nxmsgBottomNav").hidden = false;
    $("#nxmsgMyAvatar").textContent = initial(me);
    $("#nxmsgMyName").textContent = me.displayName || me.username;
    $("#nxmsgMyHandle").textContent = me.guest ? "guest" : "@" + me.username;
    startRealtime();
    loadConversations();
    const params = new URLSearchParams(location.search);
    if (params.get("group")) openGroup(params.get("group"));
    else if (params.get("with")) openConversation(params.get("with"));
  }

  /* ---------------- conversations ---------------- */
  async function loadConversations() {
    if (!me) return;
    try {
      const d = await api("/api/messages/conversations");
      conversations = d.conversations || [];
      groupList = d.groups || [];
      renderConversations();
    } catch (err) { if (/sign in/i.test(err.message)) showAuth(); }
  }
  function renderConversations() {
    els.convs.innerHTML = (conversations.length || groupList.length) ? "" :
      '<p class="nxmsg-note">No conversations yet. Search a Nexus username, or create a group chat.</p>';
    for (const c of groupList) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nxmsg-conv" + (activeGroup && activeGroup.id === c.group.id ? " on" : "");
      b.innerHTML = `<span class="nxmsg-avatar nxmsg-group-avatar">👥</span>
        <span class="nxmsg-conv-meta"><strong>${esc(c.group.name)}</strong>
        <small>${c.typingUsers?.length ? esc(c.typingUsers.join(", ")) + " typing…" :
          esc((c.lastMessage?.fromMe ? "You: " : "") + (c.lastMessage?.text ||
            c.group.memberCount + " people"))}</small></span>
        ${c.unread ? `<span class="nxmsg-badge">${c.unread}</span>` : ""}`;
      b.addEventListener("click", () => openGroup(c.group.id));
      els.convs.appendChild(b);
    }
    for (const c of conversations) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nxmsg-conv" + (!activeGroup && peer && peer.id === c.user.id ? " on" : "");
      b.innerHTML = `<span class="nxmsg-avatar">${esc(initial(c.user))}</span>
        <span class="nxmsg-conv-meta"><strong>${esc(c.user.displayName || c.user.username)}</strong>
        <small>${c.typing ? "typing…" : esc((c.lastMessage?.fromMe ? "You: " : "") + (c.lastMessage?.text || "@" + c.user.username))}</small></span>
        <span class="nxmsg-dot${c.user.online ? " on" : ""}" title="${c.user.online ? "Online" : "Offline"}"></span>
        ${c.unread ? `<span class="nxmsg-badge">${c.unread}</span>` : ""}`;
      b.addEventListener("click", () => openConversation(c.user.username));
      els.convs.appendChild(b);
    }
  }
  let searchSeq = 0;
  els.search.addEventListener("input", () => {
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
    try {
      const d = await api("/api/messages/conversation?with=" + encodeURIComponent(ref));
      peer = d.user; activeGroup = null; blocked = !!d.blocked; messages = d.messages || [];
      $("#nxmsgGroupInfo").hidden = true;
      els.empty.hidden = true; els.thread.hidden = false;
      els.root.classList.add("thread-open");
      renderPeer(); renderMessages(); renderConversations();
      if (d.typing) showPeerTyping();
      markRead();
      els.input.focus();
    } catch (err) { toast(err.message); }
  }
  async function openGroup(groupId) {
    try {
      const d = await api("/api/messages/group?id=" + encodeURIComponent(groupId));
      activeGroup = d.group; peer = null; blocked = false; messages = d.messages || [];
      els.empty.hidden = true; els.thread.hidden = false;
      els.root.classList.add("thread-open");
      renderPeer(); renderMessages(); renderConversations(); renderGroupInfo();
      if (d.typingUsers?.length) showGroupTyping(d.typingUsers);
      markRead();
      els.input.focus();
    } catch (err) { toast(err.message); }
  }
  function renderPeer() {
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
    els.input.focus();
  }
  $("#nxmsgReplyCancel").addEventListener("click", () => {
    replyToMsg = null; $("#nxmsgReplyBar").hidden = true;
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
  function renderMessages() {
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
      const readLabel = m.fromMe
        ? (activeGroup ? (m.readCount ? " · Read by " + m.readCount : " · Sent")
                       : (m.readAt ? " · Read" : " · Sent")) : "";
      const burnLabel = m.expiresAt ? ` <span class="nxmsg-burn">🔥 burns ${new Date(m.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>` : "";
      b.innerHTML = inner + `<small>${timeLabel(m.at)}${readLabel}${burnLabel}</small>`;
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
    els.messages.scrollTop = els.messages.scrollHeight;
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
    loadConversations();
  }
  $("#nxmsgBack").addEventListener("click", () => els.root.classList.remove("thread-open"));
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
  async function sendText(text, extra = {}) {
    const clientId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    const burnSeconds = Number($("#nxmsgBurn").value || 0);
    const d = activeGroup
      ? await api("/api/messages/group/send", { groupId: activeGroup.id, text, clientId,
          burnSeconds, replyToId: replyToMsg?.id, ...extra })
      : await api("/api/messages/send", { to: peer.username, text, clientId,
          burnSeconds, replyToId: replyToMsg?.id, ...extra });
    replyToMsg = null; $("#nxmsgReplyBar").hidden = true;
    if (!messages.some((x) => x.id === d.message.id)) messages.push(d.message);
    renderMessages(); loadConversations();
    return d.message;
  }
  async function runSlash(text) {
    const ai = text.match(/^\/ai\s+(.+)/is), search = text.match(/^\/search\s+(.+)/is);
    if (!ai && !search) return false;
    els.input.value = ""; els.input.style.height = "auto";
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
    } catch (err) { toast(err.message); els.input.value = text; }
    return true;
  }
  $("#nxmsgForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = els.input.value.trim();
    if (!text || (!peer && !activeGroup)) return;
    if (await runSlash(text)) return;
    els.input.value = ""; els.input.style.height = "auto";
    const clientId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    const optimistic = { id: "tmp-" + clientId, fromMe: true, text, at: Date.now(), readAt: null };
    messages.push(optimistic); renderMessages();
    try {
      const burnSeconds = Number($("#nxmsgBurn").value || 0);
      const d = activeGroup
        ? await api("/api/messages/group/send", { groupId: activeGroup.id, text, clientId, burnSeconds, replyToId: replyToMsg?.id })
        : await api("/api/messages/send", { to: peer.username, text, clientId, burnSeconds, replyToId: replyToMsg?.id });
      replyToMsg = null; $("#nxmsgReplyBar").hidden = true;
      const i = messages.findIndex((m) => m.id === optimistic.id);
      if (i >= 0) messages[i] = d.message; else if (!messages.some((x) => x.id === d.message.id)) messages.push(d.message);
      renderMessages(); loadConversations();
    } catch (err) {
      messages = messages.filter((m) => m.id !== optimistic.id);
      renderMessages(); els.input.value = text; toast(err.message);
    }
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
      return localStorage.getItem("nexus2-messages-typing-preview") === "on"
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
      events.addEventListener("ready", () => els.live.classList.add("on"));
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
    setTimeout(() => { if (realtimeOn && !(socket && socket.readyState === 1)) startSseFallback(); }, 4000);
    pollTimer = setInterval(poll, 5000);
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
      { urls: ["stun:stun.l.google.com:19302",
        "stun:stun.cloudflare.com:3478",
        "stun:global.stun.twilio.com:3478"] },
    ],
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
        const d = await api("/api/messages/rtc-config");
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
  let connectTimer = null, connectNudgeTimer = null, connectNudge2Timer = null;
  let disconnectTimer = null;
  let qualityTimer = null, qualityTier = 2, qualityGoodStreak = 0;
  let callQualityLabel = "";
  let callRole = null, lastCall = null; // for Retry after a failed connect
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
      const ackId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      try {
        return await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            signalAcks.delete(ackId);
            // No ack: the signal may still have been relayed, so do NOT
            // resend over HTTP (a duplicate ring/offer would look busy).
            resolve({ ok: true, online: true, transport: "websocket", ackTimeout: true });
          }, 4000);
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
    clearTimeout(connectTimer); connectTimer = null;
    clearTimeout(connectNudgeTimer); connectNudgeTimer = null;
    clearTimeout(connectNudge2Timer); connectNudge2Timer = null;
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
  async function iceRestart(reason) {
    if (!pc || pc.connectionState === "connected" ||
        pc.connectionState === "closed") return false;
    if (callRole === "callee") {
      if (Date.now() - lastRestartAskAt < 5000) return false;
      lastRestartAskAt = Date.now();
      callStatus("Still connecting… asking the other side to retry the route");
      signal("accept", { iceRestart: true }).catch(() => {});
      return true;
    }
    if (iceRestartAttempts >= 3) return false;
    iceRestartAttempts++;
    try {
      callStatus(reason || "Still connecting… retrying the route");
      preferCodecs(pc);
      const offer = tuneOpusSdp(await pc.createOffer({ iceRestart: true }));
      await pc.setLocalDescription(offer);
      // Trickle ICE immediately; do not wait for gathering to finish.
      await signal("offer", { sdp: offer, iceRestart: true });
      return true;
    } catch { return false; }
  }
  // Watchdog: "Connecting…" must never hang forever. Nudge with ICE
  // restarts at 8s and 20s (long routes get time), fail honestly at 35s.
  function armConnectTimeout() {
    clearConnectTimers();
    const nudge = () => {
      if (pc && pc.connectionState !== "connected" && !callStarted) iceRestart();
    };
    connectNudgeTimer = setTimeout(nudge, 8000);
    connectNudge2Timer = setTimeout(nudge, 20000);
    connectTimer = setTimeout(() => {
      if (pc && pc.connectionState !== "connected" && !callStarted)
        failCall("Could not connect. One network may block peer-to-peer calls " +
          "(STUN only unless a TURN relay is configured). Tap Retry, try Wi-Fi, or text instead.");
    }, 35000);
  }
  function teardownCall(notify, keepBox) {
    if (notify && callPeer && callId) signal("end", {}).catch(() => {});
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
    callEls.mute.textContent = "Mute"; callEls.camera.textContent = "Camera off";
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
  function newPeerConnection() {
    pc = new RTCPeerConnection(RTC_CONFIG);
    pc.onicecandidate = (e) => {
      if (e.candidate) signal("ice", { candidate: e.candidate }).catch(() => {});
      else signal("ice", { candidate: null, end: true }).catch(() => {}); // end-of-candidates
    };
    pc.ontrack = (e) => {
      callEls.remote.srcObject = e.streams[0];
      callEls.remote.play?.().catch(() => {}); // iOS/Safari autoplay guard
    };
    pc.onconnectionstatechange = () => {
      if (!pc) return;
      if (pc.connectionState === "connected") {
        clearConnectTimers();
        iceRestartAttempts = 0;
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
      } else if (pc.connectionState === "connecting") {
        if (!callStarted) callStatus("Connecting… finding a route");
      } else if (pc.connectionState === "disconnected") {
        callStatus("Connection interrupted — trying to reconnect…");
        clearTimeout(disconnectTimer);
        disconnectTimer = setTimeout(() => {
          if (pc && pc.connectionState === "disconnected") iceRestart();
        }, 4000);
      } else if (pc.connectionState === "failed") {
        if (iceRestartAttempts < 3)
          iceRestart("Connection failed — retrying the route…");
        else failCall("Could not connect directly. One network may block peer-to-peer calls " +
          "(STUN only unless a TURN relay is configured). Tap Retry, try Wi-Fi, or text instead.");
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (!pc) return;
      if (pc.iceConnectionState === "checking" && !callStarted)
        callStatus("Connecting… finding a route");
      else if (["connected", "completed"].includes(pc.iceConnectionState)) clearConnectTimers();
      else if (pc.iceConnectionState === "failed") iceRestart();
    };
    return pc;
  }
  async function startCall(video, target = peer) {
    if (!target) { toast("Open a conversation first, then call."); return; }
    if (blocked && target === peer) { toast("You blocked this person. Unblock them to call."); return; }
    if (me && target.id === me.id) { toast("You cannot call yourself. Pick another Nexus user."); return; }
    if (pc || incoming || gc) { toast("Already in a call"); return; }
    callPeer = target; callVideo = video; callRole = "caller";
    lastCall = { peer: target, video };
    logCall({ name: target.displayName || target.username, username: target.username,
      video, dir: "outgoing", at: Date.now() });
    callId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    incoming = null; pendingIce = []; iceRestartAttempts = 0;
    callEls.accept.hidden = true;
    showCall(callPeer, video ? "Starting video call…" : "Starting voice call…");
    try {
      const configReady = loadRtcConfig(); // parallel with mic/camera
      localStream = await getMedia(video);
      await configReady;
      video = callVideo; // getMedia may have fallen back to voice-only
      callEls.local.srcObject = localStream;
      callEls.local.hidden = !video;
      callEls.local.play?.().catch(() => {});
      newPeerConnection();
      for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
      preferCodecs(pc);
      tuneSenders(pc, startTier()).catch(() => {});
      // Ring and offer go out back-to-back: do not wait for the ring ack
      // (up to seconds on a slow link) before sending the offer. The
      // callee merges ring+offer for the same callId either way.
      const ringPromise = signal("ring", {}).catch(() => ({ online: false }));
      const offer = tuneOpusSdp(await pc.createOffer());
      await pc.setLocalDescription(offer);
      await signal("offer", { sdp: offer }); // ICE trickles right behind it
      ringPromise.then((ring) => {
        if (pc && !callStarted)
          callStatus(ring.online ? "Ringing…" :
            "Calling… (they look offline; they will see it if they open Nexus soon)");
      });
      clearTimeout(noAnswerTimer);
      noAnswerTimer = setTimeout(() => {
        if (pc && pc.connectionState !== "connected" && !callStarted)
          failCall("No answer. They may be offline or have Nexus closed. Tap Retry to call again.");
      }, 60000);
    } catch (err) {
      toast(err.message);
      endCall(true);
    }
  }
  async function acceptCall() {
    if (!incoming) return;
    clearTimeout(incomingTimer); incomingTimer = null;
    const from = incoming.from;
    callPeer = from; callVideo = !!incoming.video; callRole = "callee";
    lastCall = { peer: from, video: callVideo };
    callEls.accept.hidden = true;
    showCall(from, "Connecting…");
    try {
      // Ring and offer are separate signals; if the user tapped Accept
      // on the ring, wait briefly for the offer instead of erroring.
      for (let i = 0; i < 50 && incoming && !incoming.offer; i++) {
        callStatus("Connecting… waiting for call details");
        await new Promise((r) => setTimeout(r, 200));
      }
      if (!incoming?.offer)
        throw new Error("Call details never arrived. Ask them to call again.");
      const offer = incoming.offer;
      const configReady = loadRtcConfig(); // parallel with mic/camera
      localStream = await getMedia(callVideo);
      await configReady;
      callEls.local.srcObject = localStream;
      callEls.local.hidden = !callVideo;
      callEls.local.play?.().catch(() => {});
      newPeerConnection();
      for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
      await pc.setRemoteDescription(offer);
      for (const c of pendingIce) await pc.addIceCandidate(c).catch(() => {});
      pendingIce = [];
      preferCodecs(pc);
      tuneSenders(pc, startTier()).catch(() => {});
      const answer = tuneOpusSdp(await pc.createAnswer());
      await pc.setLocalDescription(answer);
      await signal("answer", { sdp: answer }); // ICE trickles right behind it
      incoming = null;
      callStatus("Connecting… finding a route");
      armConnectTimeout(); // never hang on Connecting… forever
    } catch (err) {
      toast(err.message);
      signal("reject", {}).catch(() => {});
      endCall(false);
    }
  }
  function endCall(notify) { teardownCall(notify, false); }
  async function onCallSignal(sig) {
    if (!sig || seenSignals.has(sig.id)) return;
    if (sig.payload?.groupCall) { seenSignals.add(sig.id); return onGroupCallSignal(sig); }
    seenSignals.add(sig.id);
    if (seenSignals.size > 500) seenSignals.clear();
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
        // ICE-restart re-offer on the live call: answer it again.
        try {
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
      incomingTimer = setTimeout(() => {
        if (incoming && !pc) { toast("Missed call from " + (from.displayName || from.username)); endCall(false); }
      }, 60000);
      return;
    }

    if (sig.type === "ice" && (sig.payload?.candidate || sig.payload?.end)) {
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
      clearTimeout(noAnswerTimer); noAnswerTimer = null;
      await pc.setRemoteDescription(sig.payload.sdp).catch(() => {});
      for (const c of pendingIce) await pc.addIceCandidate(c).catch(() => {});
      pendingIce = [];
      callStatus("Connecting… finding a route");
      armConnectTimeout();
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
  callEls.camera.addEventListener("click", () => {
    const track = (gc?.stream || localStream)?.getVideoTracks()[0];
    if (!track) { toast("Voice call — no camera"); return; }
    track.enabled = !track.enabled;
    callEls.camera.textContent = track.enabled ? "Camera off" : "Camera on";
  });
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
      me = d.user; showInbox();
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
      await api("/api/messages/group/leave", { groupId: activeGroup.id });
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
    const dataBase64 = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] || "");
      r.onerror = reject; r.readAsDataURL(file);
    });
    toast("Sending " + (opts.kindLabel || file.name) + "…");
    const d = await api("/api/messages/media", {
      ...(activeGroup ? { groupId: activeGroup.id } : { to: peer.username }),
      name: file.name, mime: file.type || "application/octet-stream", dataBase64,
      duration: opts.duration || null, transcript: opts.transcript || null,
      fog: !!opts.fog, burnSeconds: Number($("#nxmsgBurn").value || 0),
      text: els.input.value.trim(),
    });
    els.input.value = "";
    if (!messages.some((x) => x.id === d.message.id)) messages.push(d.message);
    renderMessages(); loadConversations();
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
    try {
      const clientId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      const burnSeconds = Number($("#nxmsgBurn").value || 0);
      const d = activeGroup
        ? await api("/api/messages/group/send", { groupId: activeGroup.id, text: note.trim(), clientId, burnSeconds, fogNote: true })
        : await api("/api/messages/send", { to: peer.username, text: note.trim(), clientId, burnSeconds, fogNote: true });
      if (!messages.some((x) => x.id === d.message.id)) messages.push(d.message);
      renderMessages(); loadConversations();
    } catch (err) { toast(err.message); }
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
  function themeKey() { return "nexus2-msg-theme-" + (activeGroup ? "g:" + activeGroup.id : "u:" + (peer?.username || "")); }
  function applyTheme() {
    let theme = "glass";
    try { theme = localStorage.getItem(themeKey()) ?? "glass"; } catch {}
    els.thread.dataset.theme = theme;
    $("#nxmsgTheme").value = theme;
  }
  $("#nxmsgTheme").addEventListener("change", (e) => {
    try { localStorage.setItem(themeKey(), e.target.value); } catch {}
    applyTheme();
  });
  const _renderPeerTheme = renderPeer;
  renderPeer = function () { _renderPeerTheme(); applyTheme(); };

  /* ---------------- settings: sound / typing preview / push ---------------- */
  function syncSettingsToggles() {
    $("#nxmsgSoundToggle").checked = soundOn();
    try { $("#nxmsgTypingPreviewToggle").checked =
      localStorage.getItem("nexus2-messages-typing-preview") === "on"; } catch {}
    if ("Notification" in window && Notification.permission === "granted")
      $("#nxmsgPushToggle").checked = true;
  }
  $("#nxmsgSettingsBtn").addEventListener("click", syncSettingsToggles);
  $("#nxmsgSoundToggle").addEventListener("change", (e) => {
    try { localStorage.setItem("nexus2-messages-sound", e.target.checked ? "on" : "off"); } catch {}
    if (e.target.checked) playDing();
  });
  $("#nxmsgTypingPreviewToggle").addEventListener("change", (e) => {
    try { localStorage.setItem("nexus2-messages-typing-preview", e.target.checked ? "on" : "off"); } catch {}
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

  /* ---- burn countdown: remove expired locally ---- */
  setInterval(() => {
    const now = Date.now();
    if (messages.some((m) => m.expiresAt && m.expiresAt <= now)) {
      messages = messages.filter((m) => !m.expiresAt || m.expiresAt > now);
      renderMessages(); loadConversations();
    }
  }, 5000);

  /* ---------------- group call (mesh WebRTC, up to 6) ---------------- */
  let gc = null, gcIncoming = null;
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
      "Group call · " + n + " people" + (gc.video ? " · video" : " · voice"));
    callEls.name.textContent = "👥 " + gc.name;
  }
  async function gcEnsurePeer(user) {
    if (!gc || user.username === me.username || gc.peers.has(user.username)) return;
    if (gc.roster.size > GC_MAX) return;
    const entry = { user, pc: new RTCPeerConnection(RTC_CONFIG), pendingIce: [] };
    gc.peers.set(user.username, entry);
    gcTile(user.username, user);
    for (const track of gc.stream.getTracks()) entry.pc.addTrack(track, gc.stream);
    preferCodecs(entry.pc);
    // Mesh upload multiplies per peer: divide the video budget.
    tuneSenders(entry.pc, Math.min(startTier(), 1),
      Math.max(1, gc.roster.size - 1)).catch(() => {});
    entry.pc.onicecandidate = (e) => {
      if (e.candidate) signalTo(user.username, "ice",
        gcPayload({ candidate: e.candidate }), { callId: gc.id, video: gc.video }).catch(() => {});
    };
    entry.pc.ontrack = (e) => {
      const tile = gcTile(user.username, user);
      const video = tile.querySelector("video");
      video.srcObject = e.streams[0];
      video.play?.().catch(() => {});
    };
    entry.pc.onconnectionstatechange = () => {
      if (["failed", "closed"].includes(entry.pc.connectionState)) gcStatus();
    };
    // Deterministic offerer (lower username) avoids glare in the mesh.
    if (me.username < user.username) {
      const offer = tuneOpusSdp(await entry.pc.createOffer());
      await entry.pc.setLocalDescription(offer);
      await signalTo(user.username, "offer",
        gcPayload({ sdp: offer }), { callId: gc.id, video: gc.video }).catch(() => {});
    }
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
    const configReady = loadRtcConfig(); // parallel with mic/camera
    const stream = await getMedia(video);
    await configReady;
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
    gcStatus();
  }
  async function startGroupCall(video) {
    if (!activeGroup) return;
    if (pc || incoming || gc || gcIncoming) { toast("Already in a call"); return; }
    const others = (activeGroup.members || []).filter((m) => m.id !== me.id);
    if (!others.length) { toast("Add people to the group first."); return; }
    try {
      const callIdValue = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      logCall({ name: activeGroup.name, groupId: activeGroup.id, video,
        dir: "outgoing group", at: Date.now() });
      await gcJoin(activeGroup.id, activeGroup.name, video, me.username, callIdValue);
      gc.ringing = others.map((m) => m.username);
      for (const m of others.slice(0, 20))
        signalTo(m.username, "ring", gcPayload(), { callId: gc.id, video }).catch(() => {});
      gcStatus();
      setTimeout(() => {
        if (gc && gc.roster.size <= 1) { toast("No answer from the group."); endGroupCall(true); }
      }, 60000);
    } catch (err) { toast(err.message); endGroupCall(false); }
  }
  async function acceptGroupCall() {
    if (!gcIncoming) return;
    const inc = gcIncoming; gcIncoming = null;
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
    }
  }
  function endGroupCall(notify) {
    if (gcIncoming && notify)
      signalTo(gcIncoming.host, "reject", { groupCall: true, groupId: gcIncoming.groupId },
        { callId: gcIncoming.callId, video: gcIncoming.video }).catch(() => {});
    gcIncoming = null;
    if (!gc) { callEls.box.hidden = true; return; }
    if (notify) for (const username of gc.peers.keys())
      signalTo(username, "end", gcPayload(), { callId: gc.id, video: gc.video }).catch(() => {});
    if (notify && gc.host !== me.username)
      signalTo(gc.host, "end", gcPayload(), { callId: gc.id, video: gc.video }).catch(() => {});
    for (const entry of gc.peers.values()) entry.pc.close();
    gc.stream?.getTracks().forEach((t) => t.stop());
    gc = null;
    $("#nxmsgCallGrid").hidden = true;
    $("#nxmsgCallGrid").innerHTML = "";
    callEls.remote.hidden = false;
    callEls.box.classList.remove("is-group", "is-connected");
    callEls.box.hidden = true;
    callEls.accept.hidden = true; callEls.retry.hidden = true;
    callEls.mute.textContent = "Mute"; callEls.camera.textContent = "Camera off";
  }
  async function onGroupCallSignal(sig) {
    const from = sig.from, payload = sig.payload || {};
    if (sig.type === "ring") {
      if (gc || pc || incoming || gcIncoming) {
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
      if (entry) {
        await entry.pc.setRemoteDescription(payload.sdp).catch(() => {});
        for (const c of entry.pendingIce) await entry.pc.addIceCandidate(c).catch(() => {});
        entry.pendingIce = [];
      }
    } else if (sig.type === "ice" && payload.candidate) {
      const entry = gc.peers.get(from.username);
      if (entry?.pc.remoteDescription) await entry.pc.addIceCandidate(payload.candidate).catch(() => {});
      else if (entry) entry.pendingIce.push(payload.candidate);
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
  function setNavView(name) {
    const buttons = [...document.querySelectorAll("#nxmsgBottomNav [data-nav]")];
    const idx = buttons.findIndex((b) => b.dataset.nav === name);
    if (idx < 0) return;
    buttons.forEach((b) => b.classList.toggle("on", b.dataset.nav === name));
    $("#nxmsgNavSlider").style.transform = `translateX(${idx * 100}%)`;
    for (const [key, sel] of Object.entries(NAV_VIEWS)) $(sel).hidden = key !== name;
    if (name === "calls") renderCallLog();
    if (name === "search") $("#nxmsgMsgSearch").focus();
    if (name === "keypad") $("#nxmsgKeypadDisplay").focus();
  }
  document.querySelectorAll("#nxmsgBottomNav [data-nav]").forEach((b) =>
    b.addEventListener("click", () => setNavView(b.dataset.nav)));

  function callLog() {
    try { return JSON.parse(localStorage.getItem("nexus2-call-log") || "[]"); } catch { return []; }
  }
  function logCall(entry) {
    try {
      const log = [entry, ...callLog()].slice(0, 50);
      localStorage.setItem("nexus2-call-log", JSON.stringify(log));
    } catch {}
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
  api("/api/messages/me").then(async (d) => {
    if (d.user) {
      me = d.user; showInbox();
      if (joinCode) { try { await joinByCode(joinCode); } catch (e) { toast(e.message); } }
    } else showAuth();
  }).catch((err) => { showAuth(); $("#nxmsgAuthError").textContent = err.message; });
})();

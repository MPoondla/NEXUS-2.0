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
  let conversations = [], messages = [], events = null, pollTimer = null;
  let socket = null, wsReconnectTimer = null, wsBackoffMs = 1000, realtimeOn = false;
  const signalAcks = new Map(); // ackId -> {resolve, timer}
  let lastPoll = Date.now(), lastSignal = Date.now(), typingTimer = null, peerTypingTimer = null;
  const seenSignals = new Set();

  function toast(text) {
    els.toast.textContent = text; els.toast.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { els.toast.hidden = true; }, 3600);
  }
  async function api(path, body) {
    const res = await fetch(path, body === undefined
      ? { credentials: "same-origin", cache: "no-store" }
      : { method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Failed (HTTP ${res.status}).`);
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
    $("#nxmsgAuthError").textContent = "";
  }
  $("#nxmsgTabLogin").addEventListener("click", () => setAuthMode("login"));
  $("#nxmsgTabRegister").addEventListener("click", () => setAuthMode("register"));
  $("#nxmsgAuthForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#nxmsgAuthBtn"); btn.disabled = true;
    try {
      const data = await api("/api/messages/" + authMode, {
        username: $("#nxmsgUsername").value.trim(),
        displayName: $("#nxmsgDisplay").value.trim(),
        password: $("#nxmsgPassword").value,
        discoverable: $("#nxmsgDiscoverable").checked,
      });
      me = data.user; showInbox();
    } catch (err) { $("#nxmsgAuthError").textContent = err.message; }
    finally { btn.disabled = false; }
  });
  $("#nxmsgLogoutBtn").addEventListener("click", async () => {
    endCall(false);
    await api("/api/messages/logout", {}).catch(() => {});
    me = null; peer = null; stopRealtime(); showAuth();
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
    els.thread.hidden = true; els.empty.hidden = false;
    els.root.classList.remove("thread-open");
  }
  function showInbox() {
    els.auth.hidden = true; els.inbox.hidden = false;
    $("#nxmsgMyAvatar").textContent = initial(me);
    $("#nxmsgMyName").textContent = me.displayName || me.username;
    $("#nxmsgMyHandle").textContent = "@" + me.username;
    startRealtime();
    loadConversations();
    const wanted = new URLSearchParams(location.search).get("with");
    if (wanted) openConversation(wanted);
  }

  /* ---------------- conversations ---------------- */
  async function loadConversations() {
    if (!me) return;
    try {
      const d = await api("/api/messages/conversations");
      conversations = d.conversations || [];
      renderConversations();
    } catch (err) { if (/sign in/i.test(err.message)) showAuth(); }
  }
  function renderConversations() {
    els.convs.innerHTML = conversations.length ? "" :
      '<p class="nxmsg-note">No conversations yet. Search a Nexus username above.</p>';
    for (const c of conversations) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "nxmsg-conv" + (peer && peer.id === c.user.id ? " on" : "");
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
      peer = d.user; blocked = !!d.blocked; messages = d.messages || [];
      els.empty.hidden = true; els.thread.hidden = false;
      els.root.classList.add("thread-open");
      renderPeer(); renderMessages(); renderConversations();
      if (d.typing) showPeerTyping();
      markRead();
      els.input.focus();
    } catch (err) { toast(err.message); }
  }
  function renderPeer() {
    if (!peer) return;
    $("#nxmsgPeerAvatar").textContent = initial(peer);
    $("#nxmsgPeerName").textContent = peer.displayName || peer.username;
    $("#nxmsgPeerStatus").textContent = "@" + peer.username + " · " +
      (peer.online ? "online" : peer.lastSeenAt ? "last seen " + new Date(peer.lastSeenAt).toLocaleString() : "offline");
    $("#nxmsgBlockBtn").textContent = blocked ? "Unblock" : "Block";
    els.input.disabled = blocked;
    els.input.placeholder = blocked ? "You blocked this person" : "Message…";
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
      const b = document.createElement("div");
      b.className = "nxmsg-bubble" + (m.fromMe ? " me" : "");
      b.dataset.id = m.id;
      b.innerHTML = esc(m.text) + `<small>${timeLabel(m.at)}${m.fromMe ? (m.readAt ? " · Read" : " · Sent") : ""}</small>`;
      els.messages.appendChild(b);
    }
    els.messages.scrollTop = els.messages.scrollHeight;
  }
  async function markRead() {
    if (!peer) return;
    await api("/api/messages/read", { with: peer.username }).catch(() => {});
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
    if (!peer || blocked) return;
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
  $("#nxmsgPlus")?.addEventListener("click", () =>
    toast("Voice 📞 and video 🎥 call buttons are at the top of the chat."));
  $("#nxmsgForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = els.input.value.trim();
    if (!text || !peer) return;
    els.input.value = ""; els.input.style.height = "auto";
    const clientId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    const optimistic = { id: "tmp-" + clientId, fromMe: true, text, at: Date.now(), readAt: null };
    messages.push(optimistic); renderMessages();
    try {
      const d = await api("/api/messages/send", { to: peer.username, text, clientId });
      const i = messages.findIndex((m) => m.id === optimistic.id);
      if (i >= 0) messages[i] = d.message; else messages.push(d.message);
      renderMessages(); loadConversations();
    } catch (err) {
      messages = messages.filter((m) => m.id !== optimistic.id);
      renderMessages(); els.input.value = text; toast(err.message);
    }
  });
  function showPeerTyping() {
    if (!peer) return;
    els.typing.textContent = (peer.displayName || peer.username) + " is typing…";
    els.typing.hidden = false;
    clearTimeout(peerTypingTimer);
    peerTypingTimer = setTimeout(() => { els.typing.hidden = true; }, 6000);
  }

  function sendTyping(typing) {
    if (!peer) return;
    if (socket && socket.readyState === 1) {
      try { socket.send(JSON.stringify({ kind: "typing", to: peer.username, typing })); return; } catch {}
    }
    api("/api/messages/typing", { to: peer.username, typing }).catch(() => {});
  }

  /* ---------------- realtime: WebSocket, SSE + polling fallback ---------------- */
  function onMessageEvent(data) {
    const m = data.message, from = data.from;
    if (peer && from && peer.id === from.id) {
      if (!messages.some((x) => x.id === m.id)) { messages.push(m); renderMessages(); }
      els.typing.hidden = true; markRead();
    } else if (from) toast("New message from " + (from.displayName || from.username));
    loadConversations();
  }
  function handleEvent(event, data) {
    if (event === "message") onMessageEvent(data);
    else if (event === "sent") loadConversations();
    else if (event === "typing") {
      if (peer && data.from?.id === peer.id) {
        if (data.typing) showPeerTyping(); else els.typing.hidden = true;
      }
      loadConversations();
    } else if (event === "read") {
      if (peer && data.by?.id === peer.id) {
        for (const m of messages) if (m.fromMe && !m.readAt) m.readAt = data.readAt;
        renderMessages();
      }
    } else if (event === "call") onCallSignal(data);
  }
  function startSseFallback() {
    if (!realtimeOn || events) return;
    try {
      events = new EventSource("/api/messages/events");
      events.addEventListener("ready", () => els.live.classList.add("on"));
      for (const ev of ["message", "sent", "typing", "read", "call"])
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
  const RTC_CONFIG = { iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302",
      "stun:stun2.l.google.com:19302", "stun:stun.cloudflare.com:3478",
      "stun:global.stun.twilio.com:3478"] },
  ] };
  let rtcConfigLoaded = false;
  async function loadRtcConfig() {
    if (rtcConfigLoaded) return;
    try {
      const d = await api("/api/messages/rtc-config");
      if (Array.isArray(d.iceServers) && d.iceServers.length) {
        RTC_CONFIG.iceServers = d.iceServers;
        rtcConfigLoaded = true;
      }
    } catch {} // built-in free STUN list above still applies
  }
  let pc = null, localStream = null, callPeer = null, callId = null;
  let callVideo = false, incoming = null, pendingIce = [], callTimer = null, callStarted = 0;
  let noAnswerTimer = null, incomingTimer = null, iceRestarted = false;
  const earlyIce = []; // ICE that arrived before its ring/offer (poll reordering)
  const callEls = {
    box: $("#nxmsgCall"), remote: $("#nxmsgRemoteVideo"), local: $("#nxmsgLocalVideo"),
    name: $("#nxmsgCallName"), status: $("#nxmsgCallStatus"), avatar: $("#nxmsgCallAvatar"),
    accept: $("#nxmsgCallAccept"), mute: $("#nxmsgCallMute"), camera: $("#nxmsgCallCamera"),
  };
  async function signal(type, payload) {
    if (!callPeer) return { online: false };
    const body = { to: callPeer.username, type, callId, video: callVideo, payload: payload || {} };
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
  function callStatus(text) { callEls.status.textContent = text; }
  function showCall(user, status) {
    callEls.box.hidden = false;
    callEls.name.textContent = user.displayName || user.username;
    callEls.avatar.textContent = initial(user);
    callStatus(status);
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
    try {
      return await navigator.mediaDevices.getUserMedia(
        { audio: true, video: video ? { facingMode: "user" } : false });
    } catch (err) {
      // Camera missing/blocked/busy should not kill the whole call:
      // fall back to voice-only and say so.
      if (video && err?.name !== "NotAllowedError") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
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
    pc.onicecandidate = (e) => { if (e.candidate) signal("ice", { candidate: e.candidate }).catch(() => {}); };
    pc.ontrack = (e) => {
      callEls.remote.srcObject = e.streams[0];
      callEls.remote.play?.().catch(() => {}); // iOS/Safari autoplay guard
    };
    pc.onconnectionstatechange = () => {
      if (!pc) return;
      if (pc.connectionState === "connected") {
        callStarted = Date.now();
        clearInterval(callTimer);
        callTimer = setInterval(() => {
          const s = Math.floor((Date.now() - callStarted) / 1000);
          callStatus("Connected · " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"));
        }, 1000);
        callStatus("Connected");
      } else if (pc.connectionState === "disconnected") {
        callStatus("Connection interrupted — trying to reconnect…");
      } else if (pc.connectionState === "failed") {
        callStatus("Could not connect directly. One network may block peer-to-peer calls " +
          "(Nexus has STUN but no TURN relay yet). Try again on Wi-Fi, or text instead.");
      }
    };
    pc.oniceconnectionstatechange = async () => {
      if (!pc || pc.iceConnectionState !== "failed" || iceRestarted) return;
      // One ICE restart attempt (caller re-offers) before giving up.
      if (incoming) return; // callee waits for the caller's new offer
      iceRestarted = true;
      try {
        callStatus("Reconnecting…");
        const offer = await pc.createOffer({ iceRestart: true });
        await pc.setLocalDescription(offer);
        await signal("offer", { sdp: pc.localDescription });
      } catch {}
    };
    return pc;
  }
  async function startCall(video) {
    if (!peer) { toast("Open a conversation first, then call."); return; }
    if (blocked) { toast("You blocked this person. Unblock them to call."); return; }
    if (me && peer.id === me.id) { toast("You cannot call yourself. Pick another Nexus user."); return; }
    if (pc || incoming) { toast("Already in a call"); return; }
    callPeer = peer; callVideo = video;
    callId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    incoming = null; pendingIce = []; iceRestarted = false;
    callEls.accept.hidden = true;
    showCall(callPeer, video ? "Starting video call…" : "Starting voice call…");
    try {
      await loadRtcConfig();
      localStream = await getMedia(video);
      video = callVideo; // getMedia may have fallen back to voice-only
      callEls.local.srcObject = localStream;
      callEls.local.hidden = !video;
      callEls.local.play?.().catch(() => {});
      newPeerConnection();
      for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
      const ring = await signal("ring", {});
      callStatus(ring.online ? "Ringing…" : "Calling… (they look offline; they will see it if they open Nexus soon)");
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await signal("offer", { sdp: pc.localDescription });
      clearTimeout(noAnswerTimer);
      noAnswerTimer = setTimeout(() => {
        if (pc && pc.connectionState !== "connected" && !callStarted) {
          toast("No answer. They may be offline or have Nexus closed.");
          endCall(true);
        }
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
    callPeer = from; callVideo = !!incoming.video;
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
      await loadRtcConfig();
      localStream = await getMedia(callVideo);
      callEls.local.srcObject = localStream;
      callEls.local.hidden = !callVideo;
      callEls.local.play?.().catch(() => {});
      newPeerConnection();
      for (const track of localStream.getTracks()) pc.addTrack(track, localStream);
      await pc.setRemoteDescription(offer);
      for (const c of pendingIce) await pc.addIceCandidate(c).catch(() => {});
      pendingIce = [];
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await signal("answer", { sdp: pc.localDescription });
      incoming = null;
    } catch (err) {
      toast(err.message);
      signal("reject", {}).catch(() => {});
      endCall(false);
    }
  }
  function endCall(notify) {
    if (notify && callPeer && callId) signal("end", {}).catch(() => {});
    clearInterval(callTimer); callTimer = null; callStarted = 0;
    clearTimeout(noAnswerTimer); noAnswerTimer = null;
    clearTimeout(incomingTimer); incomingTimer = null;
    iceRestarted = false;
    if (pc) { pc.close(); pc = null; }
    if (localStream) { for (const t of localStream.getTracks()) t.stop(); localStream = null; }
    callEls.remote.srcObject = null; callEls.local.srcObject = null;
    callEls.box.hidden = true; callEls.accept.hidden = true;
    callEls.mute.textContent = "Mute"; callEls.camera.textContent = "Camera off";
    callPeer = null; callId = null; incoming = null; pendingIce = [];
  }
  async function onCallSignal(sig) {
    if (!sig || seenSignals.has(sig.id)) return;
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
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await signal("answer", { sdp: pc.localDescription });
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
      incoming = { from, video: !!sig.video, offer: sig.payload?.sdp || null, callId: sig.callId };
      callPeer = from; callVideo = !!sig.video; iceRestarted = false;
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

    if (sig.type === "ice" && sig.payload?.candidate) {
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
      callStatus("Connecting…");
    } else if (sig.type === "reject") { toast("Call declined"); endCall(false); }
    else if (sig.type === "busy") { toast("They are in another call"); endCall(false); }
    else if (sig.type === "end") { toast("Call ended"); endCall(false); }
  }
  $("#nxmsgVoiceBtn").addEventListener("click", () => startCall(false));
  $("#nxmsgVideoBtn").addEventListener("click", () => startCall(true));
  callEls.accept.addEventListener("click", acceptCall);
  $("#nxmsgCallEnd").addEventListener("click", () => {
    if (incoming && !pc) signal("reject", {}).catch(() => {});
    endCall(true);
  });
  callEls.mute.addEventListener("click", () => {
    const track = localStream?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    callEls.mute.textContent = track.enabled ? "Mute" : "Unmute";
  });
  callEls.camera.addEventListener("click", () => {
    const track = localStream?.getVideoTracks()[0];
    if (!track) { toast("Voice call — no camera"); return; }
    track.enabled = !track.enabled;
    callEls.camera.textContent = track.enabled ? "Camera off" : "Camera on";
  });
  window.addEventListener("beforeunload", () => { if (pc) endCall(true); });

  /* ---------------- boot ---------------- */
  setAuthMode("login");
  api("/api/messages/me").then((d) => {
    if (d.user) { me = d.user; showInbox(); } else showAuth();
  }).catch(showAuth);
})();

"use strict";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function api(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}
$("#logout").onclick = async () => { await api("/api/logout"); location.href = "/signin"; };
fetch("/api/me").then((r) => r.json()).then((d) => {
  $("#who").textContent = d.name ? `Signed in as ${d.name}` : "";
  const f = d.features || {};
  const cards = [
    ["AI", f.groqConfigured ? "Groq connected" : f.ollamaConfigured ? "Ollama connected" : "Not configured — add GROQ_API_KEY"],
    ["Tools admin", f.adminConfigured ? "Admin password set" : "Set NEXUS_ADMIN_PASSWORD"],
    ["Computer control", f.companionOnline ? "Companion online" : f.companionConfigured ? "Companion offline" : "Set NEXUS_COMPANION_TOKEN"],
    ["Vision", f.visionConfigured ? "Configured" : "Optional: GROQ_VISION_MODEL"],
  ];
  $("#statusGrid").innerHTML = cards.map(([t, v]) => `<div class="card"><div class="muted small">${esc(t)}</div><strong>${esc(v)}</strong></div>`).join("");
}).catch(() => {});

$("#searchForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const q = $("#q").value.trim(), type = $("#type").value;
  $("#searchMsg").textContent = "Searching…"; $("#results").innerHTML = "";
  try {
    const d = await api("/api/search", { q, type });
    $("#searchMsg").textContent = `${d.results.length} results`;
    $("#results").innerHTML = type === "images"
      ? `<div class="imgs">${d.results.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener"><img src="${esc(r.image)}" alt="${esc(r.title)}" loading="lazy"></a>`).join("")}</div>`
      : d.results.map((r) => `<div class="result"><h3><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></h3><div class="muted small">${esc(r.domain)}</div><p>${esc(r.snippet)}</p></div>`).join("") || "<p class='muted'>No results.</p>";
  } catch (err) { $("#searchMsg").textContent = err.message; }
});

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
  document.body.style.background = localStorage.getItem("nexus2-wall") || "";
  const hidden = JSON.parse(localStorage.getItem("nexus2-hidden-widgets") || "[]");
  document.querySelectorAll("[data-widget]").forEach((w) => { w.style.display = hidden.includes(w.dataset.widget) ? "none" : ""; });
  $("#widgetToggles").innerHTML = [...document.querySelectorAll("[data-widget]")].map((w) =>
    `<label class="small"><input type="checkbox" data-wtoggle="${w.dataset.widget}" ${hidden.includes(w.dataset.widget) ? "" : "checked"} style="width:auto"> ${w.dataset.widget}</label>`).join("");
}
$("#dashTheme").onclick = () => { localStorage.setItem("nexus2-theme", localStorage.getItem("nexus2-theme") === "light" ? "dark" : "light"); applyLook(); };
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
/* speak replies: wrap history push via observer on chat */
let lastSpoken = "";
setInterval(() => {
  if (!$("#ttsToggle")?.checked) return;
  const bubbles = document.querySelectorAll("#chat .bubble.ai");
  const last = bubbles[bubbles.length - 1];
  if (last && last.textContent && last.textContent !== "Thinking…" && last.textContent !== lastSpoken && !speechSynthesis.speaking) {
    lastSpoken = last.textContent;
    speechSynthesis.speak(new SpeechSynthesisUtterance(lastSpoken.slice(0, 600)));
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
$("#mediaPip").onclick = async () => {
  const v = $("#mediaVideo");
  try {
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else if (v.requestPictureInPicture && !v.hidden) await v.requestPictureInPicture();
    else $("#mediaMsg").textContent = "Picture-in-picture needs a playing video file (not YouTube/Vimeo embeds).";
  } catch { $("#mediaMsg").textContent = "Picture-in-picture is not supported in this browser."; }
};
renderPlaylist();

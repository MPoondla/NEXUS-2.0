"use strict";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function api(path, body, method = "POST") {
  const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: method === "GET" ? undefined : JSON.stringify(body || {}) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}
const download = (name, text, type = "text/plain") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); };
$("#logout").onclick = async () => { await api("/api/logout"); location.href = "/signin"; };

/* tabs */
const panels = [...document.querySelectorAll(".panel")];
$("#tabs").innerHTML = panels.map((p, i) => `<button data-tab="${i}" class="${i === 0 ? "active" : ""}">${esc(p.dataset.panel)}</button>`).join("");
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]"); if (!b) return;
  document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("active", x === b));
  panels.forEach((p, i) => p.classList.toggle("active", i === +b.dataset.tab));
});
panels[0].classList.add("active");

async function checkAdmin() {
  try {
    const d = await api("/api/admin/status", null, "GET");
    const ind = $("#adminConfigured");
    if (ind) ind.textContent = d.adminConfigured ? "Admin configured on server: yes ✅ — unlock with the exact NEXUS_ADMIN_PASSWORD from Render Environment." : "Admin configured on server: NO ❌ — set NEXUS_ADMIN_PASSWORD (12+ characters) in Render Environment, save, wait for redeploy.";
    if (!d.adminConfigured) { $("#unlockMsg").textContent = d.hint || "Admin not configured on server."; return; }
    if (d.admin) { $("#unlockCard").style.display = "none"; $("#toolsArea").style.display = "block"; loadPlanning(); loadAudit(); compStatus(); loadLaunch(); }
    else { $("#unlockCard").style.display = ""; $("#toolsArea").style.display = "none"; }
  } catch (err) { $("#unlockMsg").textContent = "Could not check admin status: " + err.message + " (try refreshing / signing in again)"; }
}
$("#unlockForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#unlockMsg").textContent = "Unlocking…";
  try { await api("/api/admin/unlock", { password: $("#adminPw").value.trim() }); $("#adminPw").value = ""; $("#unlockMsg").textContent = "🔓 Admin unlocked."; checkAdmin(); }
  catch (err) { $("#unlockMsg").textContent = err.message; checkAdmin(); }
});
checkAdmin();

/* writing */
$("#writeBtn").onclick = async () => {
  $("#writeOut").textContent = "Working…";
  try { const d = await api("/api/write", { mode: $("#writeMode").value, instruction: $("#writeInstruction").value, text: $("#writeText").value }); $("#writeOut").textContent = d.result; }
  catch (e) { $("#writeOut").textContent = e.message; }
};
$("#writeCopy").onclick = () => navigator.clipboard.writeText($("#writeOut").textContent);
$("#writeDownload").onclick = () => download("nexus-writing.txt", $("#writeOut").textContent);

/* research */
$("#researchForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#researchOut").textContent = "Researching…"; $("#researchSources").innerHTML = "";
  try {
    const d = await api("/api/research", { q: $("#researchQ").value });
    $("#researchOut").textContent = d.answer;
    $("#researchSources").innerHTML = d.sources.map((s, i) => `<div class="result"><h3>[${i + 1}] <a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a></h3><div class="muted small">${esc(s.domain)}</div><p>${esc(s.snippet)}</p></div>`).join("");
  } catch (err) { $("#researchOut").textContent = err.message; }
});

/* coding */
$("#codeListBtn").onclick = async () => { try { const d = await api("/api/code/list", null, "GET"); $("#codeFiles").textContent = d.files.map((f) => `${f.name} (${f.bytes} B)`).join("  ·  ") || "No files yet."; } catch (e) { $("#codeFiles").textContent = e.message; } };
$("#codeLoadBtn").onclick = async () => { try { const d = await api("/api/code/read", { name: $("#codeName").value }); $("#codeText").value = d.content; } catch (e) { $("#codeOut").textContent = e.message; } };
$("#codeSaveBtn").onclick = async () => { try { await api("/api/code/save", { name: $("#codeName").value, content: $("#codeText").value }); $("#codeOut").textContent = "Saved."; } catch (e) { $("#codeOut").textContent = e.message; } };
$("#codeDeleteBtn").onclick = async () => { if (!confirm("Delete this file?")) return; try { await api("/api/code/delete", { name: $("#codeName").value }); $("#codeOut").textContent = "Deleted."; } catch (e) { $("#codeOut").textContent = e.message; } };
$("#codeDownloadBtn").onclick = () => { location.href = "/api/code/download?name=" + encodeURIComponent($("#codeName").value); };
$("#codeRunBtn").onclick = async () => {
  $("#codeOut").textContent = "Running…";
  try { const d = await api("/api/code/run", { code: $("#codeText").value }); $("#codeOut").textContent = `exit ${d.exitCode}\n${d.stdout}${d.stderr ? "\n[stderr]\n" + d.stderr : ""}`; }
  catch (e) { $("#codeOut").textContent = e.message; }
};

/* image generate */
$("#imageForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#imageMsg").textContent = "Generating… (free service can be slow)";
  try {
    const d = await api("/api/image", { prompt: $("#imagePrompt").value });
    $("#imageOut").src = d.image; $("#imageOut").style.display = "block";
    const dl = $("#imageDownload"); dl.href = d.image; dl.style.display = "inline-block"; $("#imageMsg").textContent = "Done.";
  } catch (err) { $("#imageMsg").textContent = err.message; }
});

/* image edit */
let editImg = null;
function drawEdit() {
  if (!editImg) return;
  const w = Math.min(4096, Math.max(64, +$("#editW").value || 1024));
  const c = $("#editCanvas"); c.width = w; c.height = Math.round(w * editImg.height / editImg.width);
  const ctx = c.getContext("2d");
  ctx.filter = `brightness(${ $("#fltB").value }%) contrast(${ $("#fltC").value }%) saturate(${ $("#fltS").value }%)`;
  ctx.drawImage(editImg, 0, 0, c.width, c.height);
}
$("#editFile").addEventListener("change", () => { const f = $("#editFile").files[0]; if (!f) return; const img = new Image(); img.onload = () => { editImg = img; drawEdit(); }; img.src = URL.createObjectURL(f); });
["fltB", "fltC", "fltS", "editW"].forEach((i) => $("#" + i).addEventListener("input", drawEdit));
$("#editDownload").onclick = () => { const a = document.createElement("a"); a.href = $("#editCanvas").toDataURL("image/png"); a.download = "nexus-edited.png"; a.click(); };

/* video maker */
function drawVideo(t = 0) {
  const c = $("#videoCanvas"), ctx = c.getContext("2d");
  ctx.fillStyle = $("#videoColor").value; ctx.fillRect(0, 0, c.width, c.height);
  const g = ctx.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, "rgba(63,140,255,.55)"); g.addColorStop(1, "rgba(124,92,255,.15)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `800 ${90 + Math.sin(t / 300) * 8}px Segoe UI, Arial`;
  ctx.fillText($("#videoText").value || "Nexus 2.0", c.width / 2, c.height / 2);
  ctx.font = "36px Segoe UI, Arial"; ctx.fillText("Made with Nexus 2.0", c.width / 2, c.height / 2 + 80);
}
drawVideo(); $("#videoText").addEventListener("input", () => drawVideo()); $("#videoColor").addEventListener("input", () => drawVideo());
$("#videoBtn").onclick = () => {
  const c = $("#videoCanvas");
  if (!c.captureStream || typeof MediaRecorder === "undefined") { $("#videoMsg").textContent = "Video recording is not supported in this browser."; return; }
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: "video/webm" });
  const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
  rec.onstop = () => { const url = URL.createObjectURL(new Blob(chunks, { type: "video/webm" })); const dl = $("#videoDownload"); dl.href = url; dl.style.display = "inline-block"; $("#videoMsg").textContent = "Video ready."; };
  rec.start(); $("#videoMsg").textContent = "Recording 4 seconds…";
  const t0 = performance.now(); const tick = (t) => { drawVideo(t - t0); if (t - t0 < 4000) requestAnimationFrame(tick); else rec.stop(); };
  requestAnimationFrame(tick);
};

/* audio */
$("#ttsBtn").onclick = () => { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance($("#ttsText").value)); };
$("#ttsStop").onclick = () => speechSynthesis.cancel();
let recorder = null, recChunks = [];
$("#recBtn").onclick = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream); recChunks = [];
    recorder.ondataavailable = (e) => recChunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(recChunks, { type: recorder.mimeType || "audio/webm" });
      const reader = new FileReader();
      reader.onload = async () => {
        $("#audioMsg").textContent = "Transcribing…";
        try { const d = await api("/api/transcribe", { audio: reader.result, mime: blob.type }); $("#transcriptOut").textContent = d.text; $("#audioMsg").textContent = "Done."; }
        catch (e) { $("#audioMsg").textContent = e.message; }
      };
      reader.readAsDataURL(blob);
    };
    recorder.start(); $("#recStop").disabled = false; $("#audioMsg").textContent = "Recording…";
  } catch (e) { $("#audioMsg").textContent = "Microphone blocked: " + e.message; }
};
$("#recStop").onclick = () => { if (recorder) recorder.stop(); $("#recStop").disabled = true; };

/* camera / vision */
let camStream = null;
function showVision(source, w, h) {
  const c = $("#visionCanvas"); const scale = Math.min(1, 1280 / w);
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const ctx = c.getContext("2d"); ctx.drawImage(source, 0, 0, c.width, c.height);
  try {
    const d = ctx.getImageData(0, 0, Math.min(c.width, 64), Math.min(c.height, 64)).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    $("#visionInfo").textContent = `${c.width}×${c.height} · average color rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`;
  } catch { $("#visionInfo").textContent = `${c.width}×${c.height}`; }
}
$("#camBtn").onclick = async () => {
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: true });
    const v = $("#camVideo"); v.srcObject = camStream; v.style.display = "block";
    $("#camSnap").disabled = false; $("#camStop").disabled = false;
  } catch (e) { $("#visionOut").textContent = "Camera blocked: " + e.message + " You can upload an image instead."; }
};
$("#camSnap").onclick = () => { const v = $("#camVideo"); showVision(v, v.videoWidth, v.videoHeight); };
$("#camStop").onclick = () => { if (camStream) camStream.getTracks().forEach((t) => t.stop()); $("#camVideo").style.display = "none"; $("#camSnap").disabled = true; $("#camStop").disabled = true; };
$("#visionFile").addEventListener("change", () => { const f = $("#visionFile").files[0]; if (!f) return; const img = new Image(); img.onload = () => showVision(img, img.width, img.height); img.src = URL.createObjectURL(f); });
$("#visionBtn").onclick = async () => {
  $("#visionOut").textContent = "Analyzing…";
  try { const d = await api("/api/vision", { image: $("#visionCanvas").toDataURL("image/jpeg", 0.85), prompt: $("#visionPrompt").value }); $("#visionOut").textContent = d.result; }
  catch (e) { $("#visionOut").textContent = e.message; }
};

/* planning */
let planStore = { tasks: [], reminders: [], notes: [] };
function renderPlanning() {
  const kind = $("#planKind").value;
  $("#planList").innerHTML = planStore[kind].map((i) => `<div class="plan-item"><input type="checkbox" data-done="${i.id}" ${i.done ? "checked" : ""} style="width:auto">
    <div class="grow"><strong class="${i.done ? "done" : ""}">${esc(i.title)}</strong>
    <div class="muted small">${i.due ? "Due " + esc(i.due.replace("T", " ")) + " · " : ""}${esc(i.detail || "")}</div></div>
    <button class="btn ghost" data-del="${i.id}">Delete</button></div>`).join("") || "<p class='muted'>Nothing yet.</p>";
}
async function loadPlanning() { try { planStore = await api("/api/planning", null, "GET"); renderPlanning(); } catch {} }
$("#planKind").addEventListener("change", renderPlanning);
$("#planRefresh").onclick = loadPlanning;
$("#planAdd").onclick = async () => {
  try { const d = await api(`/api/planning/add?kind=${$("#planKind").value}`, { title: $("#planTitle").value, detail: $("#planDetail").value, due: $("#planDue").value }); planStore = d.store; $("#planTitle").value = ""; $("#planDetail").value = ""; renderPlanning(); }
  catch (e) { alert(e.message); }
};
$("#planList").addEventListener("click", async (e) => {
  const kind = $("#planKind").value;
  const del = e.target.closest("[data-del]"), done = e.target.closest("[data-done]");
  try {
    if (del) { const d = await api(`/api/planning/delete?kind=${kind}`, { id: del.dataset.del }); planStore = d.store; renderPlanning(); }
    if (done) { const d = await api(`/api/planning/update?kind=${kind}`, { id: done.dataset.done, done: done.checked }); planStore = d.store; renderPlanning(); }
  } catch (err) { alert(err.message); }
});

/* files */
let dataContent = "", dataName = "", dataAnalysis = null;
$("#dataFile").addEventListener("change", async () => { const f = $("#dataFile").files[0]; if (!f) return; dataName = f.name; dataContent = await f.text(); $("#dataOut").textContent = `${dataName} loaded (${dataContent.length} chars). Click Analyze.`; });
$("#dataAnalyze").onclick = async () => {
  try {
    const d = await api("/api/files/analyze", { name: dataName, content: dataContent }); dataAnalysis = d.analysis;
    $("#dataOut").textContent = JSON.stringify(d.analysis, null, 2);
    $("#dataTable").innerHTML = d.analysis.preview && Array.isArray(d.analysis.preview)
      ? `<table>${d.analysis.preview.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>` : "";
  } catch (e) { $("#dataOut").textContent = e.message; }
};
$("#dataSummarize").onclick = async () => {
  $("#dataOut").textContent = "Summarizing…";
  try { const d = await api("/api/write", { mode: "summarize", text: dataContent.slice(0, 30000) }); $("#dataOut").textContent = d.result; }
  catch (e) { $("#dataOut").textContent = e.message; }
};
$("#dataDownload").onclick = () => download("nexus-analysis.json", JSON.stringify(dataAnalysis || {}, null, 2), "application/json");

/* computer: AI proposes -> admin approves -> companion executes */
async function compStatus() {
  try {
    const d = await api("/api/computer/status", null, "GET");
    const who = d.companion ? ` (${esc(d.companion.name)} v${esc(d.companion.version)})` : "";
    $("#companionStatus").innerHTML = d.companionOnline
      ? `<span class='ok'>🟢 Companion online${who}</span>`
      : `<span class='err'>🔴 Companion offline</span> — run nexus-companion-setup.bat on your PC (see setup guide). Commands expire in 5 minutes; nothing stale runs later.`;
    if (d.screenshot) { $("#compShot").src = d.screenshot; $("#compShot").style.display = "block"; }
    const pend = d.pendingApprovals || [];
    $("#compPending").innerHTML = pend.length ? "<h4 style='margin:12px 0 6px'>⏳ Waiting for your approval</h4>" + pend.map((c) =>
      `<div class="row" style="align-items:center"><span>${c.danger ? "⚠️ " : ""}<b>${esc(c.action)}</b> ${esc(JSON.stringify(c.params || {}))}${c.why ? " — " + esc(c.why) : ""}</span>` +
      `<button class="btn" data-approve="${esc(c.batchId)}" data-danger="${c.danger ? 1 : 0}">✅ Approve batch</button>` +
      `<button class="btn ghost" data-deny="${esc(c.batchId)}">❌ Deny</button></div>`).join("") : "";
    document.querySelectorAll("[data-approve]").forEach((b) => b.onclick = async () => {
      const danger = b.dataset.danger === "1";
      if (danger && !confirm("⚠️ This batch has a DANGEROUS action (delete/sleep/shutdown). Approve anyway?")) return;
      try { await api("/api/computer/approve", { batchId: b.dataset.approve, confirm: danger }); $("#compOut").textContent = "Approved — companion is doing it. Refreshing…"; setTimeout(compStatus, 3000); }
      catch (e) { $("#compOut").textContent = e.message; }
    });
    document.querySelectorAll("[data-deny]").forEach((b) => b.onclick = async () => {
      try { await api("/api/computer/deny", { batchId: b.dataset.deny }); compStatus(); } catch (e) { $("#compOut").textContent = e.message; }
    });
    $("#compOut").textContent = d.commands.map((c) => `${c.createdAt} [${c.source}] ${c.action} — ${c.status}${c.result ? "\n" + c.result : ""}`).join("\n\n");
  } catch (e) { $("#companionStatus").textContent = e.message; }
}
$("#compRefresh").onclick = compStatus;
$("#compClear").onclick = async () => { try { const d = await api("/api/computer/clear", {}); $("#compOut").textContent = `Cleared ${d.cleared} queued/pending command(s) — they will never run.`; compStatus(); } catch (e) { $("#compOut").textContent = e.message; } };
$("#compPropose").onclick = async () => {
  const goal = $("#compGoal").value.trim();
  if (!goal) { $("#compOut").textContent = "Tell Nexus AI what to do on your PC first."; return; }
  $("#compOut").textContent = "🧠 Nexus AI is planning safe steps…";
  try {
    const d = await api("/api/computer/ai-propose", { goal });
    $("#compOut").textContent = `AI proposed ${d.steps.length} step(s). NOTHING runs until you approve below. Companion ${d.companionOnline ? "online" : "offline"}.`;
/* compStatus: admin-unlock only, avoids pre-unlock 403 console error */
  } catch (e) { $("#compOut").textContent = e.message; }
};
document.querySelectorAll("[data-comp]").forEach((b) => b.onclick = async () => {
  const action = b.dataset.comp;
  const params = {
    open_url: { url: $("#compUrl").value }, open_app: { app: $("#compApp").value },
    mouse_move: { x: +$("#compX").value || 0, y: +$("#compY").value || 0 },
    mouse_click: { x: +$("#compX").value || 0, y: +$("#compY").value || 0 },
    type_text: { text: $("#compType").value }, key_press: { key: $("#compKey").value },
    list_files: { path: "~" },
  }[action] || {};
  if (action === "stop" && !confirm("Stop the companion? You must restart it on the PC to reconnect.")) return;
  if (action === "lock" && !confirm("Lock your PC now?")) return;
  try { const d = await api("/api/computer/command", { action, params }); $("#compOut").textContent = `Queued ${action}. Companion ${d.companionOnline ? "online" : "offline — expires in 5 minutes if it does not connect"}. Refresh in a few seconds.`; setTimeout(compStatus, 3000); }
  catch (e) { $("#compOut").textContent = e.message; }
});
/* compStatus runs only after admin unlock (checkAdmin) — no 403 console error before unlock */

/* security */
async function loadAudit() {
  try { const d = await api("/api/audit", null, "GET"); $("#auditOut").textContent = `Uptime ${d.uptimeSeconds}s\nFeatures ${JSON.stringify(d.features)}\n\n` + d.log.map((l) => `${l.at} ${l.action} ${l.detail}`).join("\n"); }
  catch (e) { $("#auditOut").textContent = e.message; }
}
$("#auditRefresh").onclick = loadAudit;

/* utilities */
$("#calcBtn").onclick = () => {
  const expr = $("#calcInput").value.trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(expr)) { $("#calcOut").textContent = "Only numbers and + - * / ( ) % allowed."; return; }
  try { $("#calcOut").textContent = String(Function(`"use strict";return (${expr.replace(/%/g, "/100")})`)()); }
  catch { $("#calcOut").textContent = "Could not calculate that."; }
};
$("#convBtn").onclick = () => {
  const v = parseFloat($("#convValue").value);
  if (!Number.isFinite(v)) { $("#convOut").textContent = "Enter a number."; return; }
  const f = { "km-mi": v * 0.621371, "mi-km": v * 1.60934, "kg-lb": v * 2.20462, "lb-kg": v / 2.20462, "c-f": v * 9 / 5 + 32, "f-c": (v - 32) * 5 / 9, "mb-gb": v / 1024, "gb-mb": v * 1024 }[$("#convKind").value];
  $("#convOut").textContent = `${v} → ${Math.round(f * 10000) / 10000}`;
};
$("#pwGenBtn").onclick = () => {
  const len = Math.min(64, Math.max(8, +$("#pwLen").value || 20));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*";
  const buf = new Uint32Array(len); crypto.getRandomValues(buf);
  $("#pwOut").textContent = [...buf].map((n) => chars[n % chars.length]).join("");
};
$("#pwCopyBtn").onclick = () => navigator.clipboard.writeText($("#pwOut").textContent);
$("#qrBtn").onclick = () => {
  const t = $("#qrText").value.trim(); if (!t) return;
  try { drawQr($("#qrOut"), t); $("#qrOut").style.display = "block"; $("#qrMsg").textContent = "Generated locally in your browser."; }
  catch (err) { $("#qrMsg").textContent = err.message; }
};
let pomoTimer = null;
$("#pomoBtn").onclick = () => {
  clearInterval(pomoTimer); let left = 25 * 60;
  const tick = () => { $("#pomoOut").textContent = `Focus: ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`; if (left-- <= 0) { clearInterval(pomoTimer); $("#pomoOut").textContent = "Done — take a 5-minute break."; } };
  tick(); pomoTimer = setInterval(tick, 1000);
};
$("#pomoStop").onclick = () => { clearInterval(pomoTimer); $("#pomoOut").textContent = "Pomodoro stopped."; };
function renderBookmarks() {
  const list = JSON.parse(localStorage.getItem("nexus2-bookmarks") || "[]");
  $("#bmList").innerHTML = list.map((b, i) => `<div class="plan-item"><div class="grow"><a href="${esc(b.url)}" rel="noopener">${esc(b.title)}</a></div><button class="btn ghost" data-bm="${i}">Delete</button></div>`).join("") || "<p class='muted small'>No bookmarks yet (saved in this browser).</p>";
}
$("#bmAdd").onclick = () => {
  const title = $("#bmTitle").value.trim(), url = $("#bmUrl").value.trim();
  if (!title || !/^https?:\/\//i.test(url)) { alert("Add a title and an https:// URL."); return; }
  const list = JSON.parse(localStorage.getItem("nexus2-bookmarks") || "[]");
  list.unshift({ title, url }); localStorage.setItem("nexus2-bookmarks", JSON.stringify(list.slice(0, 100)));
  $("#bmTitle").value = ""; $("#bmUrl").value = ""; renderBookmarks();
};
$("#bmList").addEventListener("click", (e) => {
  const b = e.target.closest("[data-bm]"); if (!b) return;
  const list = JSON.parse(localStorage.getItem("nexus2-bookmarks") || "[]");
  list.splice(+b.dataset.bm, 1); localStorage.setItem("nexus2-bookmarks", JSON.stringify(list)); renderBookmarks();
});
renderBookmarks();
function applyTheme() {
  const light = localStorage.getItem("nexus2-theme") === "light";
  document.documentElement.style.setProperty("--bg", light ? "#eef3fa" : "#060b14");
  document.documentElement.style.setProperty("--panel", light ? "#ffffff" : "#0b1524");
  document.documentElement.style.setProperty("--panel2", light ? "#f4f8fd" : "#0e1c30");
  document.documentElement.style.setProperty("--text", light ? "#12233a" : "#e8f0fa");
  document.documentElement.style.setProperty("--muted", light ? "#4c637e" : "#93a9c4");
  document.documentElement.style.setProperty("--line", light ? "#c4d4e8" : "#1d3350");
}
$("#themeBtn").onclick = () => { localStorage.setItem("nexus2-theme", localStorage.getItem("nexus2-theme") === "light" ? "dark" : "light"); applyTheme(); };
applyTheme();

/* ---- life / study / automation / data ---- */
let life = { events: [], habits: [], expenses: [], bookmarks: [], flashcards: [], alerts: [], scheduled: [], watchers: [] };
async function loadLife() { try { life = await api("/api/life", null, "GET"); renderLife(); } catch {} }
async function lifeAdd(kind, item) { const d = await api(`/api/life/add?kind=${kind}`, item); life = d.store; renderLife(); }
async function lifeUpdate(kind, item) { const d = await api(`/api/life/update?kind=${kind}`, item); life = d.store; renderLife(); }
async function lifeDelete(kind, idv) { const d = await api(`/api/life/delete?kind=${kind}`, { id: idv }); life = d.store; renderLife(); }
const itemRow = (kind, i, label) => `<div class="plan-item"><div class="grow">${label}</div><button class="btn ghost" data-life-del="${kind}:${i.id}">Delete</button></div>`;
function renderLife() {
  // calendar
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  $("#calTitle").textContent = now.toLocaleString(undefined, { month: "long", year: "numeric" });
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  let cells = ["Su","Mo","Tu","We","Th","Fr","Sa"].map((d) => `<div class="small muted" style="text-align:center">${d}</div>`).join("");
  for (let i = 0; i < first; i++) cells += "<div></div>";
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const evs = life.events.filter((e) => e.date === ds);
    cells += `<div style="border:1px solid var(--line);border-radius:8px;padding:6px;min-height:52px;${d === now.getDate() ? "outline:2px solid var(--accent)" : ""}"><strong>${d}</strong>${evs.map((e) => `<div class="small">${esc(e.time || "")} ${esc(e.title)}</div>`).join("")}</div>`;
  }
  $("#calGrid").innerHTML = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">${cells}</div>`;
  $("#evList").innerHTML = life.events.map((e) => itemRow("events", e, `<strong>${esc(e.title)}</strong> <span class="muted small">${esc(e.date || "")} ${esc(e.time || "")}</span>`)).join("");
  const today = new Date().toISOString().slice(0, 10);
  $("#habitList").innerHTML = life.habits.map((h) => `<div class="plan-item"><input type="checkbox" data-habit="${h.id}" ${h.lastDone === today ? "checked" : ""} style="width:auto"><div class="grow"><strong>${esc(h.title)}</strong> <span class="muted small">streak ${h.streak || 0}</span></div><button class="btn ghost" data-life-del="habits:${h.id}">Delete</button></div>`).join("") || "<p class='muted small'>No habits yet.</p>";
  const total = life.expenses.reduce((a, e) => a + (Number(e.amount) || 0), 0);
  $("#expTotal").textContent = `Total: ${total.toFixed(2)} (${life.expenses.length} items)`;
  $("#expList").innerHTML = life.expenses.map((e) => itemRow("expenses", e, `<strong>${esc(e.title)}</strong> — ${esc(e.amount)} <span class="muted small">${esc(e.date || "")}</span>`)).join("");
  $("#sbmList").innerHTML = life.bookmarks.map((b) => itemRow("bookmarks", b, `<a href="${esc(b.url)}" rel="noopener">${esc(b.title)}</a>`)).join("");
  $("#alertList").innerHTML = life.alerts.map((a) => itemRow("alerts", a, `<strong>${esc(a.title)}</strong> ${esc(a.direction)} ${esc(a.price)} ${a.hit ? "<span class='ok'>HIT</span>" : ""}`)).join("");
  $("#schedList").innerHTML = life.scheduled.map((s) => {
    const due = s.when && new Date(s.when) <= new Date();
    return itemRow("scheduled", s, `<strong class="${due ? "err" : ""}">${esc(s.title)}</strong> <span class="muted small">${esc((s.when || "").replace("T", " "))}${due ? " — DUE" : ""}</span>`);
  }).join("");
  $("#watchList").innerHTML = life.watchers.map((w) => `<div class="plan-item"><div class="grow"><a href="${esc(w.url)}" rel="noopener">${esc(w.title || w.url)}</a>
    <div class="muted small">Last checked ${esc(w.lastChecked || "never")} · ${w.changed ? "<span class='err'>CHANGED</span>" : "no change"}</div></div>
    <button class="btn ghost" data-watch="${w.id}">Check</button><button class="btn ghost" data-life-del="watchers:${w.id}">Delete</button></div>`).join("");
  renderFlash();
}
document.addEventListener("click", async (e) => {
  const del = e.target.closest("[data-life-del]");
  if (del) { const [kind, idv] = del.dataset.lifeDel.split(":"); try { await lifeDelete(kind, idv); } catch (err) { alert(err.message); } }
  const habit = e.target.closest("[data-habit]");
  if (habit) {
    const h = life.habits.find((x) => x.id === habit.dataset.habit); const today = new Date().toISOString().slice(0, 10);
    try { await lifeUpdate("habits", { id: h.id, lastDone: habit.checked ? today : "", streak: habit.checked ? (h.streak || 0) + 1 : Math.max(0, (h.streak || 0) - 1) }); } catch {}
  }
  const watch = e.target.closest("[data-watch]");
  if (watch) { try { const d = await api("/api/watch/check", { id: watch.dataset.watch }); life = d.store; renderLife(); } catch (err) { alert(err.message); } }
});
$("#evAdd").onclick = () => lifeAdd("events", { title: $("#evTitle").value, date: $("#evDate").value, time: $("#evTime").value }).catch((e) => alert(e.message));
$("#habitAdd").onclick = () => lifeAdd("habits", { title: $("#habitName").value, streak: 0 }).catch((e) => alert(e.message));
$("#expAdd").onclick = () => lifeAdd("expenses", { title: $("#expTitle").value, amount: $("#expAmt").value, date: $("#expDate").value }).catch((e) => alert(e.message));
$("#sbmAdd").onclick = () => { if (!/^https?:\/\//i.test($("#sbmUrl").value)) return alert("URL must start https://"); lifeAdd("bookmarks", { title: $("#sbmTitle").value, url: $("#sbmUrl").value }).catch((e) => alert(e.message)); };
$("#alertAdd").onclick = () => lifeAdd("alerts", { title: $("#alertSym").value.toUpperCase(), price: $("#alertPrice").value, direction: $("#alertDir").value }).catch((e) => alert(e.message));
$("#alertCheck").onclick = async () => {
  if (!life.alerts.length) return;
  try {
    const syms = [...new Set(life.alerts.map((a) => a.title))].join(",");
    const r = await fetch("/api/stocks?symbols=" + encodeURIComponent(syms)); const d = await r.json();
    for (const a of life.alerts) {
      const s = d.stocks.find((x) => x.symbol === a.title);
      if (s && s.price !== undefined) {
        const hit = a.direction === "above" ? s.price >= Number(a.price) : s.price <= Number(a.price);
        await lifeUpdate("alerts", { id: a.id, hit, lastPrice: s.price });
        if (hit) alert(`Stock alert: ${a.title} is $${s.price} (${a.direction} ${a.price})`);
      }
    }
  } catch (e) { alert(e.message); }
};
$("#schedAdd").onclick = () => lifeAdd("scheduled", { title: $("#schedTitle").value, when: $("#schedWhen").value }).catch((e) => alert(e.message));
$("#watchAdd").onclick = async () => { try { const d = await api("/api/watch/check", { url: $("#watchUrl").value.trim() }); life = d.store; renderLife(); } catch (e) { alert(e.message); } };
$("#watchRefresh").onclick = loadLife;

/* flashcards */
let fcIndex = 0, fcFlipped = false;
function renderFlash() {
  const cards = life.flashcards || [];
  if (!cards.length) { $("#fcCard").textContent = "Add cards, then click here to flip."; $("#fcInfo").textContent = ""; return; }
  fcIndex = Math.min(fcIndex, cards.length - 1);
  const c = cards[fcIndex];
  $("#fcCard").textContent = fcFlipped ? c.back : c.front;
  $("#fcInfo").textContent = `Card ${fcIndex + 1} of ${cards.length} — ${fcFlipped ? "answer" : "question"}`;
}
$("#fcAdd").onclick = () => lifeAdd("flashcards", { title: $("#fcFront").value, front: $("#fcFront").value, back: $("#fcBack").value }).then(() => { $("#fcFront").value = ""; $("#fcBack").value = ""; }).catch((e) => alert(e.message));
$("#fcCard").onclick = () => { fcFlipped = !fcFlipped; renderFlash(); };
$("#fcFlip").onclick = () => { fcFlipped = !fcFlipped; renderFlash(); };
$("#fcNext").onclick = () => { fcIndex = (fcIndex + 1) % Math.max(1, life.flashcards.length); fcFlipped = false; renderFlash(); };
$("#fcPrev").onclick = () => { fcIndex = (fcIndex - 1 + life.flashcards.length) % Math.max(1, life.flashcards.length); fcFlipped = false; renderFlash(); };
$("#fcShuffle").onclick = () => { fcIndex = Math.floor(Math.random() * Math.max(1, life.flashcards.length)); fcFlipped = false; renderFlash(); };
$("#fcDelete").onclick = () => { const c = life.flashcards[fcIndex]; if (c) lifeDelete("flashcards", c.id); };

/* study AI */
$("#trBtn").onclick = async () => {
  $("#trOut").textContent = "Translating…";
  try { const d = await api("/api/write", { mode: "write", instruction: `Translate the following text to ${$("#trLang").value || "Spanish"}. Return only the translation.`, text: $("#trText").value }); $("#trOut").textContent = d.result; }
  catch (e) { $("#trOut").textContent = e.message; }
};
$("#pdfFile").addEventListener("change", async () => {
  const f = $("#pdfFile").files[0]; if (!f) return;
  const buf = new Uint8Array(await f.arrayBuffer());
  let raw = ""; for (let i = 0; i < buf.length; i += 8192) raw += String.fromCharCode(...buf.slice(i, i + 8192));
  const parts = [...raw.matchAll(/\(([^()]{2,})\)\s*Tj/g)].map((m) => m[1]);
  const text = parts.join(" ").replace(/\\([()\\])/g, "$1").trim();
  $("#pdfText").value = text || "";
  $("#pdfOut").textContent = text ? `Extracted ${text.length} characters. Click Summarize.` : "Could not extract text (scanned/compressed PDF). Paste the text instead.";
});
$("#pdfBtn").onclick = async () => {
  $("#pdfOut").textContent = "Summarizing…";
  try { const d = await api("/api/write", { mode: "summarize", text: $("#pdfText").value.slice(0, 30000) }); $("#pdfOut").textContent = d.result; }
  catch (e) { $("#pdfOut").textContent = e.message; }
};
$("#quizBtn").onclick = async () => {
  $("#quizOut").textContent = "Making quiz…";
  try { const d = await api("/api/write", { mode: "write", instruction: `Make a ${$("#quizCount").value}-question multiple-choice quiz with an answer key at the end.`, text: `Topic: ${$("#quizTopic").value}` }); $("#quizOut").textContent = d.result; }
  catch (e) { $("#quizOut").textContent = e.message; }
};

/* games */
let snakeTimer = null;
$("#snakeBtn").onclick = () => {
  const c = $("#snakeCanvas"), ctx = c.getContext("2d"), cell = 20, n = c.width / cell;
  let snake = [{ x: 10, y: 10 }], dir = { x: 1, y: 0 }, food = { x: 14, y: 10 }, score = 0;
  clearInterval(snakeTimer);
  const onKey = (e) => { const k = e.key.toLowerCase();
    if ((k === "arrowup" || k === "w") && dir.y !== 1) dir = { x: 0, y: -1 };
    if ((k === "arrowdown" || k === "s") && dir.y !== -1) dir = { x: 0, y: 1 };
    if ((k === "arrowleft" || k === "a") && dir.x !== 1) dir = { x: -1, y: 0 };
    if ((k === "arrowright" || k === "d") && dir.x !== -1) dir = { x: 1, y: 0 }; };
  document.addEventListener("keydown", onKey);
  snakeTimer = setInterval(() => {
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= n || head.y >= n || snake.some((s) => s.x === head.x && s.y === head.y)) {
      clearInterval(snakeTimer); document.removeEventListener("keydown", onKey);
      $("#snakeScore").textContent = `Game over. Score ${score}`; return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) { score += 10; food = { x: Math.floor(Math.random() * n), y: Math.floor(Math.random() * n) }; }
    else snake.pop();
    ctx.fillStyle = "#07101e"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#ff7a6b"; ctx.fillRect(food.x * cell + 2, food.y * cell + 2, cell - 4, cell - 4);
    ctx.fillStyle = "#3ddc97"; snake.forEach((s) => ctx.fillRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2));
    $("#snakeScore").textContent = `Score ${score}`;
  }, 130);
};
$("#memBtn").onclick = () => {
  const icons = ["🍎","🚗","⚽","🎸","🚀","🐶","🌙","⭐"];
  const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
  let open = [], matched = 0, moves = 0;
  $("#memInfo").textContent = "Find the pairs.";
  $("#memGrid").innerHTML = deck.map((icon, i) => `<button class="btn ghost" data-mem="${i}" style="height:64px;font-size:26px">?</button>`).join("");
  $("#memGrid").querySelectorAll("[data-mem]").forEach((b) => b.onclick = () => {
    const i = +b.dataset.mem;
    if (b.disabled || open.includes(i) || open.length === 2) return;
    b.textContent = deck[i]; open.push(i);
    if (open.length === 2) {
      moves++;
      const [a, c2] = open;
      if (deck[a] === deck[c2]) { matched++; open.forEach((x) => { $("#memGrid").children[x].disabled = true; }); open = []; }
      else setTimeout(() => { open.forEach((x) => { $("#memGrid").children[x].textContent = "?"; }); open = []; }, 700);
      $("#memInfo").textContent = matched === icons.length ? `You win in ${moves} moves!` : `${matched}/${icons.length} pairs · ${moves} moves`;
    }
  });
};
let reactState = "idle", reactAt = 0, reactTimeout = null;
$("#reactBtn").onclick = () => {
  const b = $("#reactBtn");
  if (reactState === "idle") {
    reactState = "wait"; b.textContent = "Wait for green…"; b.style.background = "#8a3324";
    reactTimeout = setTimeout(() => { reactState = "go"; reactAt = performance.now(); b.textContent = "CLICK!"; b.style.background = "#1e7a46"; }, 1200 + Math.random() * 2800);
  } else if (reactState === "wait") {
    clearTimeout(reactTimeout); reactState = "idle"; b.textContent = "Too soon — click to retry"; b.style.background = "";
  } else {
    const ms = Math.round(performance.now() - reactAt);
    $("#reactOut").textContent = `Reaction time: ${ms} ms`;
    reactState = "idle"; b.textContent = "Click to start again"; b.style.background = "";
  }
};

/* data / profile / backup */
async function loadProfile() {
  try {
    const me = await api("/api/me", null, "GET");
    $("#roleInfo").textContent = `Signed in as ${localStorage.getItem("nexus2-profile") || me.name || "Member"} · role: ${me.admin ? "admin" : "member"}`;
    $("#profileName").value = localStorage.getItem("nexus2-profile") || me.name || "";
  } catch {}
  const chats = JSON.parse(localStorage.getItem("nexus2-chats") || "[]");
  $("#savedChats").innerHTML = chats.length ? chats.map((c, i) => `<div class="plan-item"><div class="grow">${esc(c.title || "Chat")} <span class="muted small">${esc(c.at || "")}</span></div><button class="btn ghost" data-chat-del="${i}">Delete</button></div>`).join("") : "<p class='muted small'>No saved chats in this browser yet.</p>";
}
$("#profileSave").onclick = () => { localStorage.setItem("nexus2-profile", $("#profileName").value.trim()); loadProfile(); };
$("#backupExport").onclick = async () => {
  try { const d = await api("/api/backup", null, "GET"); d.savedChats = JSON.parse(localStorage.getItem("nexus2-chats") || "[]"); download("nexus-2.0-backup.json", JSON.stringify(d, null, 2), "application/json"); $("#backupMsg").textContent = "Backup downloaded."; }
  catch (e) { $("#backupMsg").textContent = e.message; }
};
$("#backupFile").addEventListener("change", async () => {
  const f = $("#backupFile").files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    await api("/api/backup/import", d);
    if (Array.isArray(d.savedChats)) localStorage.setItem("nexus2-chats", JSON.stringify(d.savedChats));
    $("#backupMsg").textContent = "Backup imported."; loadLife(); loadPlanning(); loadProfile();
  } catch (e) { $("#backupMsg").textContent = "Import failed: " + e.message; }
});
$("#chatExport").onclick = () => download("nexus-saved-chats.json", localStorage.getItem("nexus2-chats") || "[]", "application/json");
$("#savedChats").addEventListener("click", (e) => {
  const b = e.target.closest("[data-chat-del]"); if (!b) return;
  const chats = JSON.parse(localStorage.getItem("nexus2-chats") || "[]");
  chats.splice(+b.dataset.chatDel, 1); localStorage.setItem("nexus2-chats", JSON.stringify(chats)); loadProfile();
});

/* status in security panel */
const origLoadAudit = loadAudit;
loadAudit = async function () {
  try {
    const [a, s] = await Promise.all([api("/api/audit", null, "GET"), api("/api/status", null, "GET")]);
    $("#auditOut").textContent = `Host: ${s.host} · Node ${s.node} · uptime ${s.uptimeSeconds}s\nFeatures ${JSON.stringify(s.features)}\n\n` +
      a.log.map((l) => `${l.at} ${l.action} ${l.detail}`).join("\n");
  } catch (e) { $("#auditOut").textContent = e.message; }
};
$("#auditRefresh").onclick = loadAudit;

/* load life/profile once admin unlocked (checkAdmin also calls these via interval guard) */
const lifeGuard = setInterval(() => {
  if ($("#toolsArea").style.display === "block") { clearInterval(lifeGuard); loadLife(); loadProfile(); }
}, 800);

/* local QR generator (shared with homepage) */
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


/* ---- 🚀 Launch panel: guest toggle, analytics, feedback ---- */
let launchGuest = null;
async function loadLaunch() {
  try {
    const [a, f] = await Promise.all([api("/api/admin/analytics", null, "GET"), api("/api/admin/feedback", null, "GET")]);
    launchGuest = a.guestMode;
    const st = $("#launchGuestStatus");
    if (st) st.textContent = `Guest mode: ${a.guestMode ? "ON ✅ — anyone can try Nexus without a password (owner tools locked)" : "OFF 🔒 — site password required for everyone"} (source: ${a.guestModeSource}${a.guestModeSource === "env" ? " — host env NEXUS_GUEST_MODE overrides this toggle" : ""})`;
    const tg = $("#launchGuestToggle");
    if (tg) tg.textContent = a.guestMode ? "Turn guest mode OFF" : "Turn guest mode ON";
    const top = (a.topFeatures || []).map((x) => `${x.feature}: ${x.count}`).join("\n") || "(none yet)";
    const days = (a.days || []).map((d) => `${d.day}  visits ${d.visits || 0} · guest searches ${d.guestSearches || 0} · AI calls ${d.aiCalls || 0}`).join("\n");
    const el = $("#launchStats");
    if (el) el.textContent = `Visits: ${a.visits}\nUnique visitors today (hashed IP/day): ${a.uniqueToday}\nUnique visitor-days (last 14 days kept): ${a.uniqueVisitorDays}\nInvite-link visits (?ref=invite): ${a.inviteVisits}\nGuest searches: ${a.guestSearches}\nAI calls: ${a.aiCalls} (guests: ${a.guestAiCalls})\nFeedback messages: ${a.feedbackCount}\n\nTop features:\n${top}\n\nLast days:\n${days || "(none yet)"}\n\n${a.note || ""}`;
    const fb = $("#launchFeedback");
    if (fb) fb.innerHTML = (f.items || []).length
      ? f.items.map((i) => `<div style="border-top:1px solid var(--line,#333);padding:8px 0"><b>${esc(i.name || (i.guest ? "Guest" : "Member"))}</b> <span class="muted">${esc((i.at || "").slice(0, 16).replace("T", " "))}${i.page ? " · " + esc(i.page) : ""}</span><br>${esc(i.text)}</div>`).join("")
      : "No feedback yet. Visitors use the 💬 Feedback button on the homepage.";
  } catch (e) { const el = $("#launchStats"); if (el) el.textContent = e.message; }
}
const launchToggleBtn = $("#launchGuestToggle");
if (launchToggleBtn) launchToggleBtn.onclick = async () => {
  const next = !launchGuest;
  if (!next && !confirm("Turn guest mode OFF? Visitors will need the site password again.")) return;
  try {
    const d = await api("/api/admin/guest-mode", { enabled: next });
    $("#launchMsg").textContent = d.note || (d.guestMode ? "Guest mode ON." : "Guest mode OFF.");
    loadLaunch();
  } catch (e) { $("#launchMsg").textContent = e.message; }
};
const launchRefreshBtn = $("#launchRefresh");
if (launchRefreshBtn) launchRefreshBtn.onclick = loadLaunch;
const launchInviteBtn = $("#launchInviteCopy");
if (launchInviteBtn) launchInviteBtn.onclick = async () => {
  const link = location.origin + "/?ref=invite";
  try { await navigator.clipboard.writeText(link); $("#launchMsg").textContent = "Invite link copied: " + link; }
  catch { $("#launchMsg").textContent = "Invite link: " + link; }
};

/* ---- Games hub: 15 real playable games (4 existing + 11 hand-written mini-games) ---- */
(function gamesHub() {
  const hub = $("#gamesHub"), wrap = $("#miniGames");
  if (!hub || !wrap) return;
  const escG = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function card(id, title, inner) {
    const d = document.createElement("div"); d.className = "card"; d.id = "game-" + id;
    d.innerHTML = "<h3>" + escG(title) + "</h3>" + inner; wrap.appendChild(d); return d;
  }
  const games = [
    ["🏎 Racing (5K)", "/game"], ["🐍 Snake", "#game-snake"], ["🃏 Memory match", "#game-memory"],
    ["⚡ Reaction test", "#game-reaction"], ["🧱 Breakout", "#game-breakout"], ["🏓 Pong vs AI", "#game-pong"],
    ["❌ Tic-Tac-Toe vs AI", "#game-ttt"], ["💣 Minesweeper", "#game-mines"], ["🐹 Whack-a-Mole", "#game-mole"],
    ["🎵 Simon Says", "#game-simon"], ["⌨️ Typing Sprint", "#game-typing"], ["🔢 Number Guess", "#game-guess"],
    ["✊ Rock Paper Scissors", "#game-rps"], ["🎲 Dice Duel", "#game-dice"], ["🎨 Color Match", "#game-color"],
  ];
  hub.innerHTML = games.map(([n, h]) => `<a class="btn ghost" href="${h}" style="text-decoration:none">${escG(n)}</a>`).join("");

  /* Breakout */
  (() => { const c = card("breakout", "🧱 Breakout", '<canvas width="420" height="300" class="preview" style="max-width:420px;background:#101418"></canvas><div class="row" style="margin-top:8px"><button class="btn ghost">Start</button></div><p class="muted small">Mouse / touch moves paddle. Clear all bricks.</p>');
    const cv = c.querySelector("canvas"), x = cv.getContext("2d"); let raf = null;
    c.querySelector("button").onclick = () => { cancelAnimationFrame(raf);
      let px = 170, bx = 210, by = 240, vx = 3, vy = -3, score = 0;
      let bricks = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) bricks.push({ x: 12 + i * 58, y: 20 + r * 22, on: true });
      const move = (e) => { const r = cv.getBoundingClientRect(); const cx = (e.touches ? e.touches[0].clientX : e.clientX); px = Math.max(0, Math.min(340, (cx - r.left) * 420 / r.width - 40)); };
      cv.onmousemove = move; cv.ontouchmove = move;
      const step = () => { bx += vx; by += vy; if (bx < 6 || bx > 414) vx = -vx; if (by < 6) vy = -vy;
        if (by > 278 && bx > px && bx < px + 80) { vy = -Math.abs(vy); vx = (bx - px - 40) / 12; }
        bricks.forEach(b => { if (b.on && bx > b.x && bx < b.x + 50 && by > b.y && by < b.y + 16) { b.on = false; vy = -vy; score++; } });
        x.fillStyle = "#101418"; x.fillRect(0, 0, 420, 300); x.fillStyle = "#8ab4f8"; x.fillRect(px, 282, 80, 10);
        x.fillStyle = "#fff"; x.beginPath(); x.arc(bx, by, 6, 0, 7); x.fill();
        bricks.forEach(b => { if (b.on) { x.fillStyle = "#34d399"; x.fillRect(b.x, b.y, 50, 16); } });
        x.fillStyle = "#e8eaed"; x.font = "14px sans-serif"; x.fillText("Score " + score + " / 28", 10, 295);
        if (by > 305) { x.fillText("Game over — press Start", 140, 160); return; }
        if (score >= 28) { x.fillText("You win! 🎉", 170, 160); return; }
        raf = requestAnimationFrame(step); }; step(); }; })();

  /* Pong vs AI */
  (() => { const c = card("pong", "🏓 Pong vs AI", '<canvas width="420" height="260" class="preview" style="max-width:420px;background:#101418"></canvas><div class="row" style="margin-top:8px"><button class="btn ghost">Start</button></div><p class="muted small">Mouse / touch moves your paddle (left). First to 5.</p>');
    const cv = c.querySelector("canvas"), x = cv.getContext("2d"); let raf = null;
    c.querySelector("button").onclick = () => { cancelAnimationFrame(raf);
      let py = 105, ay = 105, bx = 210, by = 130, vx = 4, vy = 2, ps = 0, as = 0;
      const move = (e) => { const r = cv.getBoundingClientRect(); const cy = (e.touches ? e.touches[0].clientY : e.clientY); py = Math.max(0, Math.min(210, (cy - r.top) * 260 / r.height - 25)); };
      cv.onmousemove = move; cv.ontouchmove = move;
      const step = () => { bx += vx; by += vy; if (by < 6 || by > 254) vy = -vy;
        ay += Math.max(-3.4, Math.min(3.4, by - 25 - ay));
        if (bx < 24 && by > py && by < py + 50) { vx = Math.abs(vx) + 0.2; vy = (by - py - 25) / 6; }
        if (bx > 396 && by > ay && by < ay + 50) { vx = -Math.abs(vx) - 0.2; vy = (by - ay - 25) / 6; }
        if (bx < 0) { as++; bx = 210; vx = 4; } if (bx > 420) { ps++; bx = 210; vx = -4; }
        x.fillStyle = "#101418"; x.fillRect(0, 0, 420, 260); x.fillStyle = "#8ab4f8"; x.fillRect(12, py, 10, 50);
        x.fillStyle = "#f87171"; x.fillRect(398, ay, 10, 50); x.fillStyle = "#fff"; x.beginPath(); x.arc(bx, by, 6, 0, 7); x.fill();
        x.font = "18px sans-serif"; x.fillText(ps + " : " + as, 195, 24);
        if (ps >= 5 || as >= 5) { x.fillText(ps >= 5 ? "You win! 🎉" : "AI wins — rematch?", 155, 140); return; }
        raf = requestAnimationFrame(step); }; step(); }; })();

  /* Tic-Tac-Toe vs AI */
  (() => { const c = card("ttt", "❌ Tic-Tac-Toe vs AI", '<div style="display:grid;grid-template-columns:repeat(3,72px);gap:8px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">New game</button></div><p class="muted small"></p>');
    const g = c.querySelector("div"), msg = c.querySelector("p"); let b, over;
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const win = (p) => wins.some(w => w.every(i => b[i] === p));
    function draw() { g.innerHTML = b.map((v, i) => `<button class="btn ghost" data-i="${i}" style="height:72px;font-size:30px">${v}</button>`).join("");
      g.querySelectorAll("button").forEach(btn => btn.onclick = () => play(+btn.dataset.i)); }
    function play(i) { if (over || b[i]) return; b[i] = "X";
      if (win("X")) { over = 1; msg.textContent = "You win! 🎉"; draw(); return; }
      const free = b.map((v, j) => v ? -1 : j).filter(j => j >= 0);
      if (!free.length) { over = 1; msg.textContent = "Draw."; draw(); return; }
      let pick = free.find(j => { b[j] = "O"; const w = win("O"); b[j] = ""; return w; });
      if (pick === undefined) pick = free.find(j => { b[j] = "X"; const w = win("X"); b[j] = ""; return w; });
      if (pick === undefined) pick = free.includes(4) ? 4 : free[Math.floor(Math.random() * free.length)];
      b[pick] = "O"; if (win("O")) { over = 1; msg.textContent = "AI wins — rematch?"; }
      else if (!b.includes("")) { over = 1; msg.textContent = "Draw."; } draw(); }
    c.querySelector(".row button").onclick = () => { b = Array(9).fill(""); over = 0; msg.textContent = "You are X. Tap a square."; draw(); };
    c.querySelector(".row button").click(); })();

  /* Minesweeper */
  (() => { const c = card("mines", "💣 Minesweeper", '<div style="display:grid;grid-template-columns:repeat(8,38px);gap:4px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">New game</button></div><p class="muted small">8×8, 10 mines. Numbers = nearby mines.</p>');
    const g = c.querySelector("div"), msg = c.querySelector("p"); let mines, open, over;
    function start() { mines = new Set(); while (mines.size < 10) mines.add(Math.floor(Math.random() * 64));
      open = new Set(); over = 0; msg.textContent = "8×8, 10 mines. Numbers = nearby mines."; draw(); }
    const near = (i) => { let n = 0; const r = i >> 3, col = i % 8;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = col + dc;
        if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && mines.has(rr * 8 + cc)) n++; } return n; };
    function draw() { g.innerHTML = Array.from({ length: 64 }, (_, i) =>
      `<button class="btn ghost" data-i="${i}" style="height:38px;padding:0">${open.has(i) ? (mines.has(i) ? "💣" : (near(i) || "·")) : "?"}</button>`).join("");
      g.querySelectorAll("button").forEach(btn => btn.onclick = () => { const i = +btn.dataset.i;
        if (over || open.has(i)) return; open.add(i);
        if (mines.has(i)) { over = 1; mines.forEach(m => open.add(m)); msg.textContent = "Boom 💥 — New game to retry."; }
        else if (open.size >= 54) { over = 1; msg.textContent = "You cleared the field! 🎉"; } draw(); }); }
    c.querySelector(".row button").onclick = start; start(); })();

  /* Whack-a-Mole */
  (() => { const c = card("mole", "🐹 Whack-a-Mole", '<div style="display:grid;grid-template-columns:repeat(3,84px);gap:8px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">Start (30s)</button></div><p class="muted small">Tap the mole when it pops up.</p>');
    const g = c.querySelector("div"), msg = c.querySelector("p"); let timer = null;
    g.innerHTML = Array.from({ length: 9 }, (_, i) => `<button class="btn ghost" data-i="${i}" style="height:72px;font-size:34px">🕳️</button>`).join("");
    c.querySelector(".row button").onclick = () => { clearInterval(timer); let score = 0, left = 30, mole = -1;
      const cells = g.querySelectorAll("button");
      cells.forEach((b, i) => b.onclick = () => { if (i === mole) { score++; mole = -1; b.textContent = "🕳️"; msg.textContent = "Score " + score + " · " + left + "s"; } });
      timer = setInterval(() => { cells.forEach(b => b.textContent = "🕳️");
        mole = Math.floor(Math.random() * 9); cells[mole].textContent = "🐹";
        if (--left <= 0) { clearInterval(timer); cells.forEach(b => b.textContent = "🕳️"); msg.textContent = "Time! Final score " + score + " 🎉"; }
        else msg.textContent = "Score " + score + " · " + left + "s"; }, 750); }; })();

  /* Simon Says */
  (() => { const c = card("simon", "🎵 Simon Says", '<div class="row" style="gap:8px"></div><div class="row" style="margin-top:8px"><button class="btn ghost">Start</button></div><p class="muted small">Watch the sequence, then repeat it.</p>');
    const g = c.querySelector(".row"), msg = c.querySelector("p");
    const cols = ["#f87171", "#34d399", "#60a5fa", "#fbbf24"]; let seq = [], pos = 0, busy = true;
    g.innerHTML = cols.map((col, i) => `<button data-i="${i}" aria-label="Simon pad ${i + 1}" style="width:76px;height:76px;border-radius:14px;border:2px solid #3c4043;background:${col};opacity:.45;cursor:pointer"></button>`).join("");
    const pads = g.querySelectorAll("button");
    const flash = (i) => { pads[i].style.opacity = 1; setTimeout(() => pads[i].style.opacity = .45, 320); };
    function playSeq() { busy = true; msg.textContent = "Watch… level " + seq.length;
      seq.forEach((v, k) => setTimeout(() => flash(v), 500 * (k + 1)));
      setTimeout(() => { busy = false; pos = 0; msg.textContent = "Your turn — level " + seq.length; }, 500 * (seq.length + 1)); }
    pads.forEach((b, i) => b.onclick = () => { if (busy) return; flash(i);
      if (i !== seq[pos]) { busy = true; msg.textContent = "Wrong pad! Reached level " + seq.length + ". Press Start."; return; }
      if (++pos >= seq.length) { seq.push(Math.floor(Math.random() * 4)); setTimeout(playSeq, 600); } });
    c.querySelectorAll(".row button")[4].onclick = () => { seq = [Math.floor(Math.random() * 4)]; playSeq(); }; })();

  /* Typing Sprint */
  (() => { const c = card("typing", "⌨️ Typing Sprint", '<p style="font-size:19px"></p><div class="row"><input placeholder="Type the sentence here…" aria-label="Typing sprint input"></div><div class="row" style="margin-top:8px"><button class="btn ghost">New sentence</button></div><p class="muted small"></p>');
    const sent = c.querySelector("p"), inp = c.querySelector("input"), msg = c.querySelectorAll("p")[1]; let target = "", t0 = 0;
    const lines = ["nexus searches the whole web for you", "the quick brown fox jumps over the lazy dog", "dark mode forever and free for everyone", "secret features hide in every corner"];
    function start() { target = lines[Math.floor(Math.random() * lines.length)]; sent.textContent = target; inp.value = ""; t0 = 0; msg.textContent = "Timer starts on first key."; inp.focus(); }
    inp.oninput = () => { if (!t0) t0 = Date.now();
      if (inp.value === target) { const s = (Date.now() - t0) / 1000;
        msg.textContent = "Done in " + s.toFixed(1) + "s — " + Math.round(target.split(" ").length / (s / 60)) + " WPM 🎉"; }
      else msg.textContent = target.startsWith(inp.value) ? "Keep going…" : "Typo — check the sentence."; };
    c.querySelector(".row button").onclick = start; start(); })();

  /* Number Guess */
  (() => { const c = card("guess", "🔢 Number Guess", '<div class="row"><input type="number" min="1" max="100" placeholder="1–100" aria-label="Your guess"><button class="btn ghost">Guess</button><button class="btn ghost">New</button></div><p class="muted small">I picked a number from 1 to 100.</p>');
    const inp = c.querySelector("input"), msg = c.querySelector("p"); let n = 1 + Math.floor(Math.random() * 100), tries = 0;
    c.querySelectorAll("button")[0].onclick = () => { const v = +inp.value; if (!v) { msg.textContent = "Type a number 1–100."; return; } tries++;
      msg.textContent = v === n ? "Correct in " + tries + " tries! 🎉" : (v < n ? "Higher ↑" : "Lower ↓") + " · tries " + tries; };
    c.querySelectorAll("button")[1].onclick = () => { n = 1 + Math.floor(Math.random() * 100); tries = 0; inp.value = ""; msg.textContent = "New number picked, 1–100."; }; })();

  /* Rock Paper Scissors */
  (() => { const c = card("rps", "✊ Rock Paper Scissors", '<div class="row" style="gap:8px"><button class="btn ghost">✊ Rock</button><button class="btn ghost">✋ Paper</button><button class="btn ghost">✌️ Scissors</button></div><p class="muted small">First to 5 wins the match.</p>');
    const msg = c.querySelector("p"); let you = 0, ai = 0; const names = ["✊ Rock", "✋ Paper", "✌️ Scissors"];
    c.querySelectorAll("button").forEach((b, i) => b.onclick = () => { const a = Math.floor(Math.random() * 3);
      const r = i === a ? "Draw" : ((i - a + 3) % 3 === 1 ? "You win the round" : "AI wins the round");
      if (r.startsWith("You")) you++; if (r.startsWith("AI")) ai++;
      msg.textContent = "You " + names[i] + " vs AI " + names[a] + " — " + r + ". Score " + you + " : " + ai +
        (you >= 5 ? " · Match won! 🎉" : ai >= 5 ? " · Match lost — play again!" : "");
      if (you >= 5 || ai >= 5) { you = 0; ai = 0; } }); })();

  /* Dice Duel */
  (() => { const c = card("dice", "🎲 Dice Duel", '<div class="row"><button class="btn ghost">Roll two dice</button></div><p class="muted small">You and the AI roll two dice each round. First to 50 total wins.</p>');
    const msg = c.querySelector("p"); let you = 0, ai = 0; const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
    const roll = () => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    c.querySelector("button").onclick = () => { const y = roll(), a = roll();
      you += y[0] + y[1]; ai += a[0] + a[1];
      msg.textContent = "You " + faces[y[0] - 1] + faces[y[1] - 1] + " (" + (y[0] + y[1]) + ") vs AI " + faces[a[0] - 1] + faces[a[1] - 1] + " (" + (a[0] + a[1]) + ") · Totals " + you + " : " + ai +
        (you >= 50 || ai >= 50 ? (you > ai ? " · You win! 🎉" : you < ai ? " · AI wins — rematch!" : " · Tie!") : "");
      if (you >= 50 || ai >= 50) { you = 0; ai = 0; } }; })();

  /* Color Match (Stroop) */
  (() => { const c = card("color", "🎨 Color Match", '<p style="font-size:34px;font-weight:800;margin:6px 0"></p><div class="row" style="gap:8px;flex-wrap:wrap"></div><p class="muted small">Tap the button matching the INK color, not the word. 30 seconds.</p>');
    const word = c.querySelector("p"), g = c.querySelector(".row"), msg = c.querySelectorAll("p")[1];
    const cols = [["RED", "#f87171"], ["GREEN", "#34d399"], ["BLUE", "#60a5fa"], ["YELLOW", "#fbbf24"], ["PURPLE", "#c084fc"]];
    let ink = 0, score = 0, end = 0;
    g.innerHTML = cols.map(([n], i) => `<button class="btn ghost" data-i="${i}">${n}</button>`).join("");
    function next() { const w = Math.floor(Math.random() * 5); ink = Math.floor(Math.random() * 5);
      word.textContent = cols[w][0]; word.style.color = cols[ink][1]; }
    g.querySelectorAll("button").forEach((b, i) => b.onclick = () => { const now = Date.now();
      if (!end || now > end) { score = 0; end = now + 30000; }
      if (i === ink) score++; else score = Math.max(0, score - 1);
      msg.textContent = "Score " + score + " · " + Math.max(0, Math.ceil((end - now) / 1000)) + "s left"; next(); });
    next(); })();
})();

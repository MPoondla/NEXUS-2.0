"use strict";
/* Nexus 2.0 — fresh build. No npm dependencies. Node >= 18. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");
const { spawn } = require("child_process");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA_DIR = process.env.NEXUS_DATA_DIR || path.join(ROOT, "data");
const CODE_DIR = path.join(DATA_DIR, "code");
const PORT = Number(process.env.PORT || 3000);
const STARTED = Date.now();
fs.mkdirSync(CODE_DIR, { recursive: true });

const env = (k) => (process.env[k] || "").trim();
const passwordOk = () => env("NEXUS_PASSWORD").length >= 12;
const adminOk = () => env("NEXUS_ADMIN_PASSWORD").length >= 12;
const companionOk = () => env("NEXUS_COMPANION_TOKEN").length >= 16;

/* ---------- helpers ---------- */
function headers(res, type, extra = {}) {
  res.writeHead(extra.status || 200, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
    "Cache-Control": extra.cache || "no-store",
    ...(extra.headers || {}),
  });
}
const json = (res, status, obj) => { headers(res, "application/json; charset=utf-8", { status }); res.end(JSON.stringify(obj)); };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const decodeHtml = (s) => String(s || "")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
const stripTags = (s) => decodeHtml(String(s || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const clip = (s, n) => String(s || "").slice(0, n);
const id = () => crypto.randomBytes(9).toString("base64url");

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error("Request too large."), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function readJson(req, limit) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try { return JSON.parse(buf.toString("utf8")); } catch { throw Object.assign(new Error("Invalid JSON."), { status: 400 }); }
}

/* rate limit: simple fixed window per ip+bucket */
const buckets = new Map();
function rateLimited(req, bucket, max, windowMs) {
  const key = `${bucket}:${req.socket.remoteAddress || "?"}`;
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.reset) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.count++;
  if (buckets.size > 5000) buckets.clear();
  return b.count > max;
}

/* ---------- sessions (stateless signed) ---------- */
function sign(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}
function verify(token, secret) {
  if (!token || !secret) return null;
  const [body, sig] = String(token).split(".");
  if (!body || !sig) return null;
  const want = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const p = JSON.parse(Buffer.from(body, "base64url").toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
}
function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("="); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const isHttps = (req) => String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https" || req.socket.encrypted;
function setCookie(req, res, name, value, maxAgeSec) {
  const https = isHttps(req);
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", `Max-Age=${maxAgeSec}`];
  if (https) parts.push("Secure", "SameSite=None", "Partitioned"); else parts.push("SameSite=Lax");
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [].concat(prev, parts.join("; ")) : parts.join("; "));
}
const sessionOf = (req) => passwordOk() ? verify(cookies(req).nexus2_session, env("NEXUS_PASSWORD")) : null;
const adminOf = (req) => adminOk() ? verify(cookies(req).nexus2_admin, env("NEXUS_ADMIN_PASSWORD")) : null;
function secretEquals(given, expected) {
  const a = crypto.createHash("sha256").update(String(given || "")).digest();
  const b = crypto.createHash("sha256").update(String(expected || "")).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ---------- storage (ephemeral on free hosts) ---------- */
function readStore(name, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8")); } catch { return fallback; }
}
function writeStore(name, value) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = path.join(DATA_DIR, name + ".tmp");
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, path.join(DATA_DIR, name));
}
function audit(action, detail = "") {
  const log = readStore("audit.json", []);
  log.unshift({ at: new Date().toISOString(), action, detail: clip(detail, 300) });
  writeStore("audit.json", log.slice(0, 300));
}

/* ---------- search (Bing) ---------- */
async function fetchText(url, { timeout = 15000, limit = 2 * 1024 * 1024 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36", "Accept-Language": "en-US,en;q=0.9" } });
    const buf = Buffer.from(await r.arrayBuffer());
    return { status: r.status, text: buf.slice(0, limit).toString("utf8"), finalUrl: r.url };
  } finally { clearTimeout(t); }
}
function unwrapBingUrl(raw) {
  let url = decodeHtml(String(raw || ""));
  try {
    const u = new URL(url);
    if (!/(^|\.)bing\.com$/i.test(u.hostname)) return url;
    const target = u.searchParams.get("u") || u.searchParams.get("url") || u.searchParams.get("r") || "";
    if (!target) return url;
    if (/^https?:\/\//i.test(target)) return target;
    // Bing ck/a: u=a1<base64url of real URL> (a1 prefix), sometimes plain base64
    let b64 = target.replace(/^a1/i, "").replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const decoded = Buffer.from(b64, "base64").toString("utf8");
    if (/^https?:\/\//i.test(decoded)) return decoded;
    const plain = decodeURIComponent(target);
    if (/^https?:\/\//i.test(plain)) return plain;
  } catch {}
  return url;
}
function parseWeb(html) {
  const out = []; const seen = new Set();
  const blocks = html.split(/<li class="b_algo"/i).slice(1);
  for (const block of blocks) {
    const link = block.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const url = unwrapBingUrl(link[1]);
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    const snip = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    seen.add(url);
    let domain = ""; try { domain = new URL(url).hostname.replace(/^www\./, ""); } catch {}
    out.push({ title: stripTags(link[2]), url, domain, snippet: snip ? stripTags(snip[1]) : "" });
    if (out.length >= 12) break;
  }
  return out;
}
function parseImages(html) {
  const out = []; const seen = new Set();
  for (const m of html.matchAll(/m="({&quot;[\s\S]*?})"/g)) {
    try {
      const meta = JSON.parse(decodeHtml(m[1]));
      if (!/^https?:\/\//i.test(meta.murl || "") || seen.has(meta.murl)) continue;
      seen.add(meta.murl);
      const pageUrl = unwrapBingUrl(meta.purl || meta.murl);
      out.push({ title: meta.t || "Image", url: pageUrl, image: meta.turl || meta.murl, domain: (() => { try { return new URL(pageUrl).hostname.replace(/^www\./, ""); } catch { return ""; } })() });
      if (out.length >= 24) break;
    } catch {}
  }
  return out;
}
async function search(q, type = "web", page = 1) {
  const u = new URL(type === "images" ? "https://www.bing.com/images/search" : "https://www.bing.com/search");
  u.searchParams.set("q", q); u.searchParams.set("count", "20");
  u.searchParams.set("first", String((Math.max(1, page) - 1) * 20 + 1));
  const { text } = await fetchText(u.toString());
  return type === "images" ? parseImages(text) : parseWeb(text);
}

/* SSRF guard for research fetching */
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v.startsWith("fe80") || v.startsWith("fc") || v.startsWith("fd") || v === "::";
}
async function assertPublicUrl(raw) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http/https URLs.");
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Blocked local address.");
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new Error("Blocked private address."); return u; }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) throw new Error("Blocked private address.");
  return u;
}

/* ---------- AI providers ---------- */
const SYSTEM = "You are Nexus 2.0, a helpful assistant. Be clear, accurate and concise. Use simple formatting.";
function cleanMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-16).filter((m) => m && ["user", "assistant", "system"].includes(m.role) && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: clip(m.content, 12000) }));
}
async function groqChat(messages, { model, maxTokens = 900 } = {}) {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("GROQ_API_KEY")}` },
    body: JSON.stringify({ model: model || env("GROQ_MODEL") || "openai/gpt-oss-20b", messages, temperature: 0.6, max_tokens: maxTokens }),
    signal: AbortSignal.timeout(60000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error?.message || `Groq HTTP ${r.status}`), { status: 502 });
  return data.choices?.[0]?.message?.content || "";
}
async function ollamaChat(messages) {
  const base = env("OLLAMA_URL").replace(/\/$/, "");
  const r = await fetch(`${base}/api/chat`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: env("OLLAMA_MODEL") || "llama3.2:3b", stream: false, messages }),
    signal: AbortSignal.timeout(90000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Ollama HTTP ${r.status}`), { status: 502 });
  return data.message?.content || "";
}
async function aiOnce(messages, opts) {
  if (env("GROQ_API_KEY")) return groqChat(messages, opts);
  if (env("OLLAMA_URL")) return ollamaChat(messages);
  throw Object.assign(new Error("Nexus AI is not configured yet. Add GROQ_API_KEY in the host environment. Search and the rest of Nexus still work."), { status: 503 });
}
const AI_MODELS = ["openai/gpt-oss-20b", "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant", "qwen/qwen3-32b", "moonshotai/kimi-k2-instruct"];
const PERSONAS = {
  default: "",
  coder: "Persona: expert coder. Give working code first, brief explanation after.",
  summarizer: "Persona: summarizer. Be brief, bullet points, key facts only.",
  tutor: "Persona: Socratic tutor. Ask guiding questions and help the user discover the answer; do not just hand over solutions.",
  hacker: "Persona: sarcastic hacker. Witty, a little snarky, but still accurate and helpful. Keep it friendly.",
};
async function aiStream(req, res, messages, opts = {}) {
  const started = Date.now();
  const persona = PERSONAS[opts.persona] || "";
  const full = [{ role: "system", content: SYSTEM + (persona ? " " + persona : "") }, ...messages];
  if (!env("GROQ_API_KEY") && !env("OLLAMA_URL")) {
    return json(res, 503, { error: "Nexus AI is not configured yet. Add GROQ_API_KEY in the host environment. Search and the rest of Nexus still work." });
  }
  headers(res, "application/x-ndjson; charset=utf-8", { headers: { "X-Accel-Buffering": "no" } });
  const send = (o) => res.write(JSON.stringify(o) + "\n");
  try {
    if (env("GROQ_API_KEY")) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("GROQ_API_KEY")}` },
        body: JSON.stringify({ model: AI_MODELS.includes(opts.model) ? opts.model : (env("GROQ_MODEL") || "openai/gpt-oss-20b"), stream: true, temperature: 0.6, max_tokens: 900, messages: full }),
        signal: AbortSignal.timeout(90000),
      });
      if (!r.ok || !r.body) { const t = await r.text().catch(() => ""); console.error("Groq", r.status, clip(t, 300)); send({ error: "Nexus AI is temporarily unavailable. Please try again." }); return res.end(); }
      const dec = new TextDecoder(); let buf = "";
      for await (const chunk of r.body) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() || "";
        for (const line of lines) {
          const s = line.trim(); if (!s.startsWith("data:")) continue;
          const d = s.slice(5).trim(); if (!d || d === "[DONE]") continue;
          try { const c = JSON.parse(d).choices?.[0]?.delta?.content || ""; if (c) send({ content: c }); } catch {}
        }
      }
    } else {
      const base = env("OLLAMA_URL").replace(/\/$/, "");
      const r = await fetch(`${base}/api/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: env("OLLAMA_MODEL") || "llama3.2:3b", stream: true, messages: full }),
        signal: AbortSignal.timeout(120000),
      });
      if (!r.ok || !r.body) { send({ error: "Nexus AI is temporarily unavailable. Please try again." }); return res.end(); }
      const dec = new TextDecoder(); let buf = "";
      for await (const chunk of r.body) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() || "";
        for (const line of lines) { try { const c = JSON.parse(line).message?.content || ""; if (c) send({ content: c }); } catch {} }
      }
    }
    send({ done: true, elapsedMs: Date.now() - started });
  } catch (e) { console.error("AI stream", e.message); send({ error: "The AI response was interrupted. Please try again." }); }
  res.end();
}

/* ---------- computer control queue ---------- */
let commands = []; // {id,action,params,status,result,createdAt,finishedAt}
let companionSeen = 0;
let latestScreenshot = null;
const LIFE_KINDS = ["events","habits","expenses","bookmarks","flashcards","alerts","scheduled","watchers"];
function lifeStore(){ const d=readStore("life.json",{}); for(const k of LIFE_KINDS) if(!Array.isArray(d[k])) d[k]=[]; return d; }
async function checkWatcher(w){
  const url=await assertPublicUrl(w.url);
  const {text}=await fetchText(url.toString(),{timeout:12000,limit:800000});
  const hash=crypto.createHash("sha256").update(text).digest("hex");
  const changed=!!w.lastHash && w.lastHash!==hash;
  w.lastHash=hash; w.lastChecked=new Date().toISOString(); w.changed=changed; w.bytes=text.length;
  return w;
}
setInterval(async()=>{ try{ const d=lifeStore(); let dirty=false;
  for(const w of d.watchers.slice(0,10)){ try{ await checkWatcher(w); dirty=true; }catch{} }
  if(dirty) writeStore("life.json",d);
}catch{} },30*60*1000).unref();

/* ---------- file analysis ---------- */
function parseCsv(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; }
    else cell += c;
    if (rows.length > 5000) break;
  }
  row.push(cell); if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}
function analyzeFile(name, content) {
  const ext = path.extname(name).toLowerCase();
  const base = { name, bytes: Buffer.byteLength(content), lines: content.split("\n").length, words: content.split(/\s+/).filter(Boolean).length };
  if (ext === ".csv") {
    const rows = parseCsv(content);
    const head = rows[0] || [], data = rows.slice(1);
    const numeric = {};
    head.forEach((h, i) => {
      const vals = data.map((r) => Number(r[i])).filter((n) => Number.isFinite(n));
      if (vals.length) numeric[h || `col${i + 1}`] = { count: vals.length, min: Math.min(...vals), max: Math.max(...vals), avg: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(4) };
    });
    return { ...base, kind: "csv", rows: data.length, columns: head, numeric, preview: rows.slice(0, 11) };
  }
  if (ext === ".json") {
    try { const v = JSON.parse(content); return { ...base, kind: "json", topType: Array.isArray(v) ? `array(${v.length})` : typeof v, keys: v && typeof v === "object" ? Object.keys(v).slice(0, 50) : [], preview: clip(JSON.stringify(v, null, 2), 4000) }; }
    catch (e) { return { ...base, kind: "json", error: "Invalid JSON: " + e.message }; }
  }
  return { ...base, kind: ext === ".md" ? "markdown" : "text", preview: clip(content, 4000) };
}

/* ---------- code workspace ---------- */
const safeCodeName = (name) => {
  const clean = path.basename(String(name || "")).replace(/[^\w.\- ]/g, "_").slice(0, 80);
  if (!clean || clean.startsWith(".")) throw Object.assign(new Error("Bad file name."), { status: 400 });
  return clean;
};
function runJs(code) {
  return new Promise((resolve) => {
    const file = path.join(CODE_DIR, `.run-${id()}.js`);
    fs.writeFileSync(file, clip(code, 100000));
    const child = spawn(process.execPath, [file], { cwd: CODE_DIR, env: { PATH: process.env.PATH || "" }, timeout: 5000 });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out = clip(out + d, 20000); });
    child.stderr.on("data", (d) => { err = clip(err + d, 20000); });
    child.on("close", (code2) => { fs.unlink(file, () => {}); resolve({ exitCode: code2, stdout: out, stderr: err }); });
    child.on("error", (e) => { fs.unlink(file, () => {}); resolve({ exitCode: -1, stdout: out, stderr: err + e.message }); });
  });
}

/* ---------- static ---------- */
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json" };
function serveFile(res, file) {
  fs.readFile(file, (e, data) => {
    if (e) return json(res, 404, { error: "Not found." });
    headers(res, MIME[path.extname(file)] || "application/octet-stream", { cache: "no-cache" });
    res.end(data);
  });
}
function features() {
  return {
    passwordConfigured: passwordOk(), adminConfigured: adminOk(), companionConfigured: companionOk(),
    groqConfigured: !!env("GROQ_API_KEY"), ollamaConfigured: !!env("OLLAMA_URL"),
    visionConfigured: !!(env("GROQ_API_KEY") && env("GROQ_VISION_MODEL")),
    companionOnline: Date.now() - companionSeen < 30000,
  };
}

/* ---------- routing ---------- */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  const p = u.pathname;
  try {
    if (p === "/health" || p === "/healthz") return json(res, 200, { status: "ok", app: "Nexus 2.0", uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000), ...features() });

    if (p === "/signin" && req.method === "GET") return serveFile(res, path.join(PUBLIC, "signin.html"));
    if (["/styles.css", "/app.js", "/tools.js", "/tools.css", "/game.js", "/mega.css", "/mega-core.js", "/mega-search.js", "/mega-ai.js", "/mega-apps.js", "/mega-fun.js", "/ultra.css", "/ultra.js", "/galaxy.css", "/galaxy.js"].includes(p)) return serveFile(res, path.join(PUBLIC, p.slice(1)));

    if (p === "/api/login" && req.method === "POST") {
      if (rateLimited(req, "login", 20, 60000)) return json(res, 429, { error: "Too many tries. Wait a minute." });
      if (!passwordOk()) return json(res, 503, { error: "Sign-in setup required: set NEXUS_PASSWORD (12+ characters) in the host environment." });
      const body = await readJson(req, 10000);
      if (!secretEquals(body.password, env("NEXUS_PASSWORD"))) { audit("login_failed"); return json(res, 401, { error: "Wrong password." }); }
      setCookie(req, res, "nexus2_session", sign({ name: clip(body.name || "Member", 40), exp: Date.now() + 30 * 864e5 }, env("NEXUS_PASSWORD")), 30 * 86400);
      audit("login", clip(body.name || "", 40));
      return json(res, 200, { ok: true });
    }
    if (p === "/api/logout" && req.method === "POST") {
      setCookie(req, res, "nexus2_session", "", 0); setCookie(req, res, "nexus2_admin", "", 0);
      return json(res, 200, { ok: true });
    }

    /* companion endpoints use their own token, not the session */
    if (p.startsWith("/api/companion/")) {
      if (!companionOk()) return json(res, 503, { error: "Companion not configured: set NEXUS_COMPANION_TOKEN (16+ characters)." });
      if (!secretEquals(req.headers["x-companion-token"], env("NEXUS_COMPANION_TOKEN"))) return json(res, 401, { error: "Bad companion token." });
      companionSeen = Date.now();
      if (p === "/api/companion/poll" && req.method === "GET") {
        const next = commands.find((c) => c.status === "queued");
        if (next) { next.status = "running"; return json(res, 200, { command: next }); }
        return json(res, 200, { command: null });
      }
      if (p === "/api/companion/result" && req.method === "POST") {
        const body = await readJson(req, 6 * 1024 * 1024);
        const cmd = commands.find((c) => c.id === body.id);
        if (!cmd) return json(res, 404, { error: "Unknown command." });
        cmd.status = body.ok === false ? "error" : "done";
        cmd.result = clip(body.result || "", 20000);
        cmd.finishedAt = new Date().toISOString();
        if (body.screenshot && String(body.screenshot).startsWith("data:image/")) latestScreenshot = clip(body.screenshot, 5 * 1024 * 1024);
        audit("computer_result", `${cmd.action}:${cmd.status}`);
        return json(res, 200, { ok: true });
      }
      return json(res, 404, { error: "Not found." });
    }

    const session = sessionOf(req);
    if (!session) {
      if (p.startsWith("/api/")) return json(res, 401, { error: "Sign in required." });
      res.writeHead(302, { Location: `/signin?returnTo=${encodeURIComponent(p)}` }); return res.end();
    }

    if (p === "/" || p === "/embed" || p === "/embed/" || p === "/standalone") return serveFile(res, path.join(PUBLIC, "index.html"));
    if (p === "/tools") return serveFile(res, path.join(PUBLIC, "tools.html"));
    if (p === "/game") return serveFile(res, path.join(PUBLIC, "game.html"));
    if (p === "/api/me") return json(res, 200, { name: session.name, admin: !!adminOf(req), features: features() });


    if (p === "/api/search" && req.method === "POST") {
      if (rateLimited(req, "search", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
      const body = await readJson(req, 20000);
      const q = clip(body.q || "", 300).trim();
      if (!q) return json(res, 400, { error: "Type a search." });
      return json(res, 200, { results: await search(q, body.type === "images" ? "images" : "web", body.page || 1) });
    }
    if (p === "/api/ai" && req.method === "POST") {
      if (rateLimited(req, "ai", 40, 60000)) return json(res, 429, { error: "AI rate limit. Wait a minute." });
      const body = await readJson(req, 200000);
      const messages = cleanMessages(body.messages);
      if (!messages.length) return json(res, 400, { error: "Type a message." });
      return aiStream(req, res, messages, { model: clip(body.model || "", 80), persona: clip(body.persona || "", 30) });
    }

    if (p === "/api/stocks" && req.method === "GET") {
      if (rateLimited(req, "stocks", 60, 60000)) return json(res, 429, { error: "Stocks rate limit." });
      const symbols = String(u.searchParams.get("symbols") || "NVDA.US,KLAC.US").split(",").map((x) => x.trim().toUpperCase()).filter((x) => /^[A-Z0-9.\-]{1,15}$/.test(x)).slice(0, 8);
      const out = [];
      for (const sym of symbols) {
        const plain = sym.replace(/\.US$/, "");
        try {
          const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(plain)}?range=1mo&interval=1d`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(12000) });
          const data = await r.json();
          const result = data.chart?.result?.[0];
          const closes = (result?.indicators?.quote?.[0]?.close || []).filter((n) => Number.isFinite(n));
          if (!result || closes.length < 2) throw new Error("no data");
          const price = result.meta.regularMarketPrice ?? closes[closes.length - 1];
          const prev = closes[closes.length - 2];
          out.push({ symbol: sym, date: new Date((result.meta.regularMarketTime || Date.now() / 1000) * 1000).toISOString().slice(0, 10),
            price: +Number(price).toFixed(2), change: +(price - prev).toFixed(2),
            changePct: prev ? +(((price - prev) / prev) * 100).toFixed(2) : 0, spark: closes.slice(-30) });
          continue;
        } catch {}
        try {
          const { text } = await fetchText(`https://stooq.com/q/d/l/?s=${encodeURIComponent(sym.toLowerCase())}&i=d`, { timeout: 12000, limit: 400000 });
          const lines = text.trim().split("\n").slice(1).filter(Boolean);
          const rows = lines.slice(-30).map((l) => { const c = l.split(","); return { date: c[0], close: Number(c[4]) }; }).filter((r) => Number.isFinite(r.close));
          if (!rows.length) { out.push({ symbol: sym, error: "No data (try NVDA.US format)." }); continue; }
          const last = rows[rows.length - 1], prev = rows[rows.length - 2] || last;
          out.push({ symbol: sym, date: last.date, price: last.close, change: +(last.close - prev.close).toFixed(2), changePct: prev.close ? +(((last.close - prev.close) / prev.close) * 100).toFixed(2) : 0, spark: rows.map((r) => r.close) });
        } catch (e) { out.push({ symbol: sym, error: "Lookup failed." }); }
      }
      return json(res, 200, { stocks: out, source: "Yahoo Finance / Stooq (delayed)" });
    }
    if (p === "/api/weather" && req.method === "GET") {
      if (rateLimited(req, "weather", 60, 60000)) return json(res, 429, { error: "Weather rate limit." });
      let lat = Number(u.searchParams.get("lat")), lon = Number(u.searchParams.get("lon")), place = clip(u.searchParams.get("q") || "", 80);
      try {
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
          if (!place) return json(res, 400, { error: "Type a city." });
          const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`, { signal: AbortSignal.timeout(12000) })).json();
          const hit = g.results?.[0];
          if (!hit) return json(res, 404, { error: "City not found." });
          lat = hit.latitude; lon = hit.longitude; place = [hit.name, hit.admin1, hit.country].filter(Boolean).join(", ");
        }
        const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`, { signal: AbortSignal.timeout(12000) })).json();
        if (!w.error && w.current) return json(res, 200, { place: place || `${lat},${lon}`, current: w.current, daily: w.daily });
        const t = await (await fetch(`https://wttr.in/${encodeURIComponent(place || lat + "," + lon)}?format=j1`, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Nexus/2.0" } })).json();
        const cur = t.current_condition?.[0];
        if (!cur) return json(res, 502, { error: "Weather service limit reached. Try again later." });
        const area = t.nearest_area?.[0];
        return json(res, 200, {
          place: area ? [area.areaName?.[0]?.value, area.region?.[0]?.value, area.country?.[0]?.value].filter(Boolean).join(", ") : place,
          current: { temperature_2m: Number(cur.temp_C), relative_humidity_2m: Number(cur.humidity), weather_code: 0, wind_speed_10m: Number(cur.windspeedKmph) },
          daily: {
            time: (t.weather || []).map((d) => d.date),
            temperature_2m_min: (t.weather || []).map((d) => Number(d.mintempC)),
            temperature_2m_max: (t.weather || []).map((d) => Number(d.maxtempC)),
            precipitation_probability_max: (t.weather || []).map((d) => Math.max(...(d.hourly || []).map((h) => Number(h.chanceofrain) || 0), 0))
          }
        });
      } catch (e) { return json(res, 502, { error: "Weather service failed. Try again." }); }
    }

    if (p === "/api/proxy" && req.method === "POST") {
      if (rateLimited(req, "proxy", 60, 60000)) return json(res, 429, { error: "Proxy rate limit." });
      const body = await readJson(req, 200000);
      const method = ["GET", "POST", "PUT", "DELETE"].includes(String(body.method || "GET").toUpperCase()) ? String(body.method).toUpperCase() : "GET";
      let target;
      try { target = await assertPublicUrl(clip(body.url || "", 2000)); }
      catch (e) { return json(res, 400, { error: e.message || "Bad or blocked URL." }); }
      const fwdHeaders = {};
      if (body.headers && typeof body.headers === "object") {
        for (const [k, v] of Object.entries(body.headers).slice(0, 20)) {
          if (!/^(host|cookie|authorization|content-length|connection)$/i.test(k)) fwdHeaders[clip(k, 80)] = clip(String(v), 500);
        }
      }
      const started = Date.now();
      try {
        const r = await fetch(target, { method, headers: fwdHeaders, body: method === "GET" ? undefined : clip(body.body || "", 100000) || undefined, redirect: "follow", signal: AbortSignal.timeout(20000) });
        const text = clip(await r.text(), 300000);
        const respHeaders = {}; r.headers.forEach((v, k) => { if (!/set-cookie/i.test(k)) respHeaders[k] = v; });
        audit("proxy", method + " " + target.hostname);
        return json(res, 200, { status: r.status, headers: respHeaders, body: text, elapsedMs: Date.now() - started, finalUrl: r.url });
      } catch (e) { return json(res, 502, { error: "Request failed: " + e.message, elapsedMs: Date.now() - started }); }
    }

    /* ---- admin gate ---- */
    if (p === "/api/admin/unlock" && req.method === "POST") {
      if (rateLimited(req, "admin", 20, 60000)) return json(res, 429, { error: "Too many tries. Wait a minute." });
      if (!adminOk()) return json(res, 503, { error: "Tools setup required: set NEXUS_ADMIN_PASSWORD (12+ characters) in the host environment, then redeploy." });
      const body = await readJson(req, 10000);
      if (!secretEquals(body.password, env("NEXUS_ADMIN_PASSWORD"))) { audit("admin_unlock_failed"); return json(res, 401, { error: "Wrong admin password." }); }
      setCookie(req, res, "nexus2_admin", sign({ admin: true, exp: Date.now() + 12 * 3600e3 }, env("NEXUS_ADMIN_PASSWORD")), 12 * 3600);
      audit("admin_unlock");
      return json(res, 200, { ok: true });
    }
    if (p === "/api/admin/status") return json(res, 200, { adminConfigured: adminOk(), admin: !!adminOf(req), features: features() });

    const adminPaths = ["/api/write", "/api/research", "/api/code", "/api/image", "/api/transcribe", "/api/vision", "/api/planning", "/api/files", "/api/computer", "/api/audit", "/api/companion-download", "/api/life", "/api/backup", "/api/watch", "/api/status"];
    if (adminPaths.some((a) => p.startsWith(a))) {
      if (!adminOk()) return json(res, 503, { error: "Tools setup required: set NEXUS_ADMIN_PASSWORD (12+ characters) in the host environment, then redeploy." });
      if (!adminOf(req)) return json(res, 403, { error: "Admin unlock required." });
    } else if (p.startsWith("/api/")) return json(res, 404, { error: "Not found." });
    else return json(res, 404, { error: "Not found." });

    /* ---- writing ---- */
    if (p === "/api/write" && req.method === "POST") {
      if (rateLimited(req, "ai", 40, 60000)) return json(res, 429, { error: "AI rate limit. Wait a minute." });
      const body = await readJson(req, 200000);
      const modes = { write: "Write the requested text well.", edit: "Edit and improve the text. Keep its meaning. Return only the edited text.", summarize: "Summarize clearly with the key points.", expand: "Expand the text with useful detail.", shorten: "Make the text shorter and clearer. Return only the result." };
      const mode = modes[body.mode] ? body.mode : "write";
      const text = clip(body.text || "", 30000);
      if (!text.trim()) return json(res, 400, { error: "Add some text first." });
      const out = await aiOnce([{ role: "system", content: `You are Nexus 2.0 writing assistant. ${modes[mode]}` }, { role: "user", content: `${clip(body.instruction || "", 1000)}\n\n${text}` }], { maxTokens: 1400 });
      audit("write", mode);
      return json(res, 200, { result: out });
    }

    /* ---- research ---- */
    if (p === "/api/research" && req.method === "POST") {
      if (rateLimited(req, "research", 20, 60000)) return json(res, 429, { error: "Research rate limit. Wait a minute." });
      const body = await readJson(req, 20000);
      const q = clip(body.q || "", 300).trim();
      if (!q) return json(res, 400, { error: "Type a research question." });
      const results = (await search(q, "web", 1)).slice(0, 6);
      const sources = [];
      for (const r of results.slice(0, 4)) {
        try {
          const url = await assertPublicUrl(r.url);
          const { text } = await fetchText(url.toString(), { timeout: 10000, limit: 600000 });
          sources.push({ ...r, text: clip(stripTags(text), 3500) });
        } catch { sources.push({ ...r, text: r.snippet || "" }); }
      }
      let answer = "";
      try {
        answer = await aiOnce([
          { role: "system", content: "Answer the research question using only the sources. Cite like [1], [2]. Say if sources disagree or are thin." },
          { role: "user", content: `Question: ${q}\n\n` + sources.map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.text}`).join("\n\n") },
        ], { maxTokens: 1200 });
      } catch (e) { answer = e.status === 503 ? "AI is not configured, so here are the sources only. Add GROQ_API_KEY for a written answer." : "AI summary failed; sources are below."; }
      audit("research", q);
      return json(res, 200, { answer, sources: sources.map(({ title, url, domain, snippet }) => ({ title, url, domain, snippet })) });
    }

    /* ---- code workspace ---- */
    if (p.startsWith("/api/code")) {
      if (p === "/api/code/list") {
        const files = fs.readdirSync(CODE_DIR).filter((f) => !f.startsWith(".")).map((f) => { const s = fs.statSync(path.join(CODE_DIR, f)); return { name: f, bytes: s.size, modified: s.mtime.toISOString() }; });
        return json(res, 200, { files });
      }
      if (p === "/api/code/read" && req.method === "POST") {
        const body = await readJson(req, 20000); const name = safeCodeName(body.name);
        const file = path.join(CODE_DIR, name);
        if (!fs.existsSync(file)) return json(res, 404, { error: "File not found." });
        return json(res, 200, { name, content: clip(fs.readFileSync(file, "utf8"), 200000) });
      }
      if (p === "/api/code/save" && req.method === "POST") {
        const body = await readJson(req, 300000); const name = safeCodeName(body.name);
        fs.writeFileSync(path.join(CODE_DIR, name), clip(body.content || "", 200000));
        audit("code_save", name);
        return json(res, 200, { ok: true, name });
      }
      if (p === "/api/code/delete" && req.method === "POST") {
        const body = await readJson(req, 20000); const name = safeCodeName(body.name);
        fs.rmSync(path.join(CODE_DIR, name), { force: true });
        audit("code_delete", name);
        return json(res, 200, { ok: true });
      }
      if (p === "/api/code/download") {
        const name = safeCodeName(u.searchParams.get("name"));
        const file = path.join(CODE_DIR, name);
        if (!fs.existsSync(file)) return json(res, 404, { error: "File not found." });
        headers(res, "application/octet-stream", { headers: { "Content-Disposition": `attachment; filename="${name}"` } });
        return res.end(fs.readFileSync(file));
      }
      if (p === "/api/code/run" && req.method === "POST") {
        if (rateLimited(req, "coderun", 30, 60000)) return json(res, 429, { error: "Run rate limit. Wait a minute." });
        const body = await readJson(req, 200000);
        if (!String(body.code || "").trim()) return json(res, 400, { error: "Write some JavaScript first." });
        audit("code_run", `${String(body.code).length} chars`);
        return json(res, 200, await runJs(body.code));
      }
      return json(res, 404, { error: "Not found." });
    }

    /* ---- image generation ---- */
    if (p === "/api/image" && req.method === "POST") {
      if (rateLimited(req, "image", 20, 60000)) return json(res, 429, { error: "Image rate limit. Wait a minute." });
      const body = await readJson(req, 20000);
      const prompt = clip(body.prompt || "", 500).trim();
      if (!prompt) return json(res, 400, { error: "Describe the image." });
      const w = Math.min(1536, Math.max(256, +body.width || 1024)), h = Math.min(1536, Math.max(256, +body.height || 1024));
      try {
        const r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&nologo=true`, { signal: AbortSignal.timeout(90000) });
        if (!r.ok) throw new Error(`Image service HTTP ${r.status}`);
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 6 * 1024 * 1024) throw new Error("Image too large.");
        audit("image", prompt);
        return json(res, 200, { image: `data:${r.headers.get("content-type") || "image/jpeg"};base64,${buf.toString("base64")}` });
      } catch (e) { return json(res, 502, { error: "Free image service failed right now. Try again in a minute. (" + e.message + ")" }); }
    }

    /* ---- transcription (Groq Whisper) ---- */
    if (p === "/api/transcribe" && req.method === "POST") {
      if (!env("GROQ_API_KEY")) return json(res, 503, { error: "Transcription needs GROQ_API_KEY in the host environment." });
      const body = await readJson(req, 8 * 1024 * 1024);
      const b64 = String(body.audio || "").split(",").pop() || "";
      if (!b64) return json(res, 400, { error: "Record or upload audio first." });
      const buf = Buffer.from(b64, "base64");
      if (buf.length > 5 * 1024 * 1024) return json(res, 413, { error: "Audio too large (5 MB max)." });
      const form = new FormData();
      form.append("file", new Blob([buf], { type: body.mime || "audio/webm" }), "audio.webm");
      form.append("model", env("GROQ_WHISPER_MODEL") || "whisper-large-v3-turbo");
      const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${env("GROQ_API_KEY")}` }, body: form, signal: AbortSignal.timeout(90000) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return json(res, 502, { error: data.error?.message || "Transcription failed." });
      audit("transcribe", `${buf.length} bytes`);
      return json(res, 200, { text: data.text || "" });
    }

    /* ---- vision ---- */
    if (p === "/api/vision" && req.method === "POST") {
      const body = await readJson(req, 8 * 1024 * 1024);
      if (!String(body.image || "").startsWith("data:image/")) return json(res, 400, { error: "Capture or upload an image first." });
      if (!env("GROQ_API_KEY") || !env("GROQ_VISION_MODEL")) {
        return json(res, 200, { result: "Image received. AI vision is not configured: set GROQ_VISION_MODEL (a Groq vision model name) in the host environment to enable descriptions. Basic size/color info is shown in the page." });
      }
      const out = await groqChat([{ role: "user", content: [
        { type: "text", text: clip(body.prompt || "Describe this image clearly.", 1000) },
        { type: "image_url", image_url: { url: clip(body.image, 6 * 1024 * 1024) } },
      ] }], { model: env("GROQ_VISION_MODEL"), maxTokens: 800 });
      audit("vision");
      return json(res, 200, { result: out });
    }

    /* ---- planning ---- */
    if (p.startsWith("/api/planning")) {
      const store = readStore("planning.json", { tasks: [], reminders: [], notes: [] });
      const kind = ["tasks", "reminders", "notes"].includes(u.searchParams.get("kind")) ? u.searchParams.get("kind") : "tasks";
      if (req.method === "GET") return json(res, 200, store);
      const body = await readJson(req, 50000);
      if (p === "/api/planning/add" && req.method === "POST") {
        const item = { id: id(), title: clip(body.title || "", 300), detail: clip(body.detail || "", 4000), due: clip(body.due || "", 40), done: false, createdAt: new Date().toISOString() };
        if (!item.title.trim()) return json(res, 400, { error: "Add a title." });
        store[kind].unshift(item); writeStore("planning.json", store); audit("planning_add", kind);
        return json(res, 200, { item, store });
      }
      if (p === "/api/planning/update" && req.method === "POST") {
        const item = store[kind].find((x) => x.id === body.id);
        if (!item) return json(res, 404, { error: "Not found." });
        if (typeof body.done === "boolean") item.done = body.done;
        if (body.title) item.title = clip(body.title, 300);
        if (body.detail !== undefined) item.detail = clip(body.detail, 4000);
        if (body.due !== undefined) item.due = clip(body.due, 40);
        writeStore("planning.json", store);
        return json(res, 200, { item, store });
      }
      if (p === "/api/planning/delete" && req.method === "POST") {
        store[kind] = store[kind].filter((x) => x.id !== body.id);
        writeStore("planning.json", store); audit("planning_delete", kind);
        return json(res, 200, { store });
      }
      return json(res, 404, { error: "Not found." });
    }

    /* ---- files/data ---- */
    if (p === "/api/files/analyze" && req.method === "POST") {
      const body = await readJson(req, 3 * 1024 * 1024);
      const name = clip(body.name || "file.txt", 120);
      const content = clip(body.content || "", 2 * 1024 * 1024);
      if (!/\.(txt|md|csv|json)$/i.test(name)) return json(res, 400, { error: "Supported: .txt .md .csv .json" });
      if (!content) return json(res, 400, { error: "File is empty." });
      audit("file_analyze", name);
      return json(res, 200, { analysis: analyzeFile(name, content) });
    }

    /* ---- computer control (admin side) ---- */
    if (p === "/api/computer/command" && req.method === "POST") {
      const body = await readJson(req, 50000);
      const allowed = ["screenshot", "open_url", "open_app", "mouse_move", "mouse_click", "type_text", "key_press", "powershell", "stop"];
      if (!allowed.includes(body.action)) return json(res, 400, { error: "Unknown action." });
      if (!companionOk()) return json(res, 503, { error: "Set NEXUS_COMPANION_TOKEN (16+ characters) in the host environment first." });
      const cmd = { id: id(), action: body.action, params: body.params || {}, status: "queued", result: "", createdAt: new Date().toISOString() };
      commands.unshift(cmd); commands = commands.slice(0, 50);
      audit("computer_command", body.action);
      return json(res, 200, { command: cmd, companionOnline: Date.now() - companionSeen < 30000 });
    }
    if (p === "/api/computer/status") return json(res, 200, { companionOnline: Date.now() - companionSeen < 30000, lastSeen: companionSeen ? new Date(companionSeen).toISOString() : null, commands: commands.slice(0, 20), screenshot: latestScreenshot });
    if (p === "/api/companion-download") {
      const file = path.join(ROOT, "nexus-companion.ps1");
      if (!fs.existsSync(file)) return json(res, 404, { error: "Companion file missing." });
      headers(res, "application/octet-stream", { headers: { "Content-Disposition": 'attachment; filename="nexus-companion.ps1"' } });
      return res.end(fs.readFileSync(file));
    }
    if (p.startsWith("/api/life")) {
      const store = lifeStore();
      const kind = LIFE_KINDS.includes(u.searchParams.get("kind")) ? u.searchParams.get("kind") : "events";
      if (req.method === "GET") return json(res, 200, store);
      const body = await readJson(req, 100000);
      if (p === "/api/life/add" && req.method === "POST") {
        const item = { id: id(), createdAt: new Date().toISOString() };
        for (const [k, v] of Object.entries(body)) item[k] = typeof v === "string" ? clip(v, 4000) : v;
        if (!String(item.title || item.name || item.front || item.url || "").trim()) return json(res, 400, { error: "Add a title/name first." });
        store[kind].unshift(item); store[kind] = store[kind].slice(0, 500);
        writeStore("life.json", store); audit("life_add", kind);
        return json(res, 200, { item, store });
      }
      if (p === "/api/life/update" && req.method === "POST") {
        const item = store[kind].find((x) => x.id === body.id);
        if (!item) return json(res, 404, { error: "Not found." });
        for (const [k, v] of Object.entries(body)) if (k !== "id") item[k] = typeof v === "string" ? clip(v, 4000) : v;
        writeStore("life.json", store);
        return json(res, 200, { item, store });
      }
      if (p === "/api/life/delete" && req.method === "POST") {
        store[kind] = store[kind].filter((x) => x.id !== body.id);
        writeStore("life.json", store); audit("life_delete", kind);
        return json(res, 200, { store });
      }
      return json(res, 404, { error: "Not found." });
    }
    if (p === "/api/backup" && req.method === "GET") {
      return json(res, 200, { app: "Nexus 2.0", exportedAt: new Date().toISOString(), planning: readStore("planning.json", { tasks: [], reminders: [], notes: [] }), life: lifeStore() });
    }
    if (p === "/api/backup/import" && req.method === "POST") {
      const body = await readJson(req, 3 * 1024 * 1024);
      if (body.planning && typeof body.planning === "object") writeStore("planning.json", body.planning);
      if (body.life && typeof body.life === "object") { const d = lifeStore(); for (const k of LIFE_KINDS) if (Array.isArray(body.life[k])) d[k] = body.life[k].slice(0, 500); writeStore("life.json", d); }
      audit("backup_import");
      return json(res, 200, { ok: true });
    }
    if (p === "/api/watch/check" && req.method === "POST") {
      if (rateLimited(req, "watch", 30, 60000)) return json(res, 429, { error: "Checker rate limit." });
      const body = await readJson(req, 20000);
      const store = lifeStore();
      let w = store.watchers.find((x) => x.id === body.id) || store.watchers.find((x) => x.url === body.url);
      if (!w) { w = { id: id(), title: clip(body.title || body.url || "", 200), url: clip(body.url || "", 500), createdAt: new Date().toISOString() }; store.watchers.unshift(w); }
      try { await checkWatcher(w); } catch (e) { return json(res, 400, { error: "Check failed: " + e.message }); }
      writeStore("life.json", store); audit("watch_check", w.url);
      return json(res, 200, { watcher: w, store });
    }
    if (p === "/api/status") {
      return json(res, 200, { app: "Nexus 2.0", uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000),
        host: process.env.RENDER ? "Render" : (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) ? "Railway" : "Local/other",
        features: features(), node: process.version });
    }
    if (p === "/api/audit") return json(res, 200, { log: readStore("audit.json", []), features: features(), uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000) });

    return json(res, 404, { error: "Not found." });
  } catch (e) {
    console.error(p, e.message);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : "Something went wrong. Try again." });
    else if (!res.writableEnded) res.end();
  }
});
server.listen(PORT, "0.0.0.0", () => console.log(`Nexus 2.0 listening on ${PORT}`));

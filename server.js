const http = require("http");
const https = require("https");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const port = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, "public");
const nexusPassword = process.env.NEXUS_PASSWORD || "";
const passwordConfigured = Buffer.byteLength(nexusPassword) >= 12;
// Stateless signed sessions: works across multiple cloud instances (no shared memory needed).
const sessionSecret = process.env.SESSION_SECRET || crypto.createHash("sha256").update("nexus-session:" + nexusPassword).digest("hex");

function passwordMatches(candidate) {
  const expected = Buffer.from(nexusPassword);
  const provided = Buffer.from(candidate);
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

function readRequestBody(req, maxBytes = 4096) {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) tooLarge = true;
      else body += chunk.toString("utf8");
    });
    req.on("end", () => {
      if (tooLarge) {
        const error = new Error("Request body is too large.");
        error.statusCode = 413;
        reject(error);
      } else {
        resolve(body);
      }
    });
    req.on("error", reject);
  });
}

async function readAuthBody(req) {
  const raw = await readRequestBody(req, 4096);
  const text = String(raw || "").trim();
  if (!text) return {};
  const type = String(req.headers["content-type"] || "").toLowerCase();
  // Accept JSON (Nexus 2-style clients) and form-urlencoded (Nexus 1 clients),
  // regardless of a mismatched/missing Content-Type, so a partial upload can
  // never produce "Invalid JSON" at sign-in. Values are never logged.
  if (type.includes("application/json") || text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object") return parsed;
    } catch { /* fall through to form parsing */ }
  }
  const form = new URLSearchParams(text);
  return { name: form.get("name") || "", password: form.get("password") || "" };
}

function safeReturnTo(value) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  const target = new URL(value, "http://localhost");
  if (!["/", "/embed", "/embed/", "/standalone", "/standalone.html", "/game", "/game.html", "/tools", "/tools.html", "/stocks", "/stocks.html", "/why", "/why.html", "/flagship", "/flagship.html", "/playground", "/playground.html", "/reality", "/reality.html", "/store", "/store.html", "/drift", "/drift.html", "/thoughtmap", "/thoughtmap.html", "/builder", "/builder.html", "/developers", "/developers.html", "/facility", "/facility.html", "/view"].includes(target.pathname)) return "/";
  return `${target.pathname}${target.search}`;
}

function sendPasswordSetupError(res) {
  res.writeHead(503, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
  });
  res.end("<!doctype html><meta charset=utf-8><title>Sign-in setup required</title><h1>Sign-in setup required</h1><p>The site owner must set NEXUS_PASSWORD to at least 12 characters on the server before this site can be used.</p>");
}

function readCookies(req) {
  return (req.headers.cookie || "").split(";").reduce((cookies, part) => {
    const separator = part.indexOf("=");
    if (separator > 0) {
      const name = part.slice(0, separator).trim();
      const value = part.slice(separator + 1).trim();
      try {
        cookies[name] = decodeURIComponent(value);
      } catch {
        cookies[name] = "";
      }
    }
    return cookies;
  }, {});
}

function signSession(name, expiresAt) {
  const payload = Buffer.from(JSON.stringify({ name, expiresAt })).toString("base64url");
  const sig = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function getSession(req) {
  const token = readCookies(req).messi_session;
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!session.expiresAt || session.expiresAt <= Date.now()) return null;
    return session;
  } catch { return null; }
}

function setSessionCookie(req, res, sessionId, maxAge) {
  const isHttps = req.socket.encrypted || String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https";
  const sameSite = isHttps ? "None" : "Lax";
  const secure = isHttps ? "; Secure" : "";
  const partitioned = isHttps ? "; Partitioned" : "";
  const cookie = `messi_session=${encodeURIComponent(sessionId)}; HttpOnly; Path=/; SameSite=${sameSite}; Max-Age=${maxAge}${secure}${partitioned}`;
  const existing = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", existing ? [].concat(existing, cookie) : cookie);
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(value));
}

function sendFile(res, filePath, contentType) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  });
}

function sendPrivatePage(res, filePath, session) {
  fs.readFile(filePath, "utf8", (error, html) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const authData = session ? { name: session.name || "" } : null;
    const authState = `<script>window.NEXUS_AUTH=${JSON.stringify(authData).replace(/</g, "\\u003c")};</script>`;
    html = html.replace("</head>", `${authState}</head>`);
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    });
    res.end(html);
  });
}

function fetchText(url, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    }, (response) => {
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Search provider returned ${response.statusCode}`));
        return;
      }
      let html = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => { html += chunk; });
      response.on("end", () => resolve(html));
    });
    request.setTimeout(timeout, () => {
      request.destroy(new Error("Search provider timed out"));
    });
    request.on("error", reject);
  });
}

function decodeHtml(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getDomain(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function decodeBingUrl(value) {
  try {
    const url = new URL(value);
    if (url.hostname !== "www.bing.com" && url.hostname !== "bing.com") return value;
    const encoded = url.searchParams.get("u");
    if (!encoded) return value;
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = Buffer.from(base64.slice(2), "base64").toString("utf8");
    return /^https?:\/\//i.test(decoded) ? decoded : value;
  } catch {
    return value;
  }
}

function parseBing(html) {
  const results = [];
  const seen = new Set();
  const liPattern = /<li class="b_algo"[\s\S]*?<\/li>/gi;
  let block;

  while ((block = liPattern.exec(html)) !== null) {
    const linkMatch = block[0].match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"/i);
    if (!linkMatch) continue;

    const titleMatch = block[0].match(/<h2[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>/i);
    const snippetMatch = block[0].match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    let url = decodeHtml(linkMatch[1].replace(/&amp;/g, "&"));
    url = decodeBingUrl(url);

    if (url.startsWith("/")) {
      try { url = new URL(url, "https://www.bing.com").toString(); } catch {}
    }
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;

    seen.add(url);
    results.push({
      title: decodeHtml(titleMatch ? titleMatch[1] : getDomain(url)),
      url,
      domain: getDomain(url),
      snippet: decodeHtml(snippetMatch ? snippetMatch[1] : ""),
    });
  }
  return results;
}

function parseBingImages(html) {
  const results = [];
  const seen = new Set();
  const pattern = /<a\b[^>]*class="iusc"[^>]*\bm="([^"]+)"[^>]*>/gi;
  let match;

  while ((match = pattern.exec(html)) !== null && results.length < 20) {
    let metadata;
    try {
      metadata = JSON.parse(decodeHtml(match[1]));
    } catch {
      continue;
    }

    if (!/^https?:\/\//i.test(metadata.purl || "") ||
        !/^https?:\/\//i.test(metadata.turl || "") ||
        seen.has(metadata.purl)) continue;

    seen.add(metadata.purl);
    results.push({
      title: decodeHtml(metadata.t || metadata.desc || getDomain(metadata.purl)),
      url: metadata.purl,
      domain: getDomain(metadata.purl),
      snippet: decodeHtml(metadata.desc || ""),
      image: metadata.turl,
    });
  }
  return results;
}

async function search(query, page, type) {
  const images = type === "images";
  const bingUrl = new URL(images ? "https://www.bing.com/images/search" : "https://www.bing.com/search");
  bingUrl.searchParams.set("q", query);
  bingUrl.searchParams.set("count", "20");
  bingUrl.searchParams.set("first", String((page - 1) * 20 + 1));

  const html = await fetchText(bingUrl.toString());
  return images ? parseBingImages(html) : parseBing(html);
}

async function streamGroqModel(messages, res, started) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        stream: true,
        temperature: 0.6,
        max_tokens: 700,
        messages: [
          { role: "system", content: "You are Nexus AI, the assistant inside Nexus. Be clear and accurate." },
          ...messages.slice(-12),
        ],
      }),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      console.error("Groq returned HTTP", response.status, (await response.text()).slice(0, 500));
      sendJson(res, 502, { error: "Nexus AI is temporarily unavailable. Search and the rest of Nexus still work." });
      return;
    }
    res.writeHead(200, {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    });
    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content || "";
          if (content) res.write(`${JSON.stringify({ content, message: { content } })}\n`);
        } catch {}
      }
    }
    res.write(`${JSON.stringify({ elapsedMs: Date.now() - started })}\n`);
    res.end();
  } catch (error) {
    console.error("Groq request failed:", error.message);
    if (!res.headersSent) {
      sendJson(res, 502, { error: "Nexus AI is temporarily unavailable. Search and the rest of Nexus still work." });
    } else if (!res.writableEnded) {
      res.write(`${JSON.stringify({ error: "The AI response was interrupted. Please try again." })}\n`);
      res.end();
    }
  } finally {
    clearTimeout(timer);
  }
}

function streamLocalModel(messages, res, started) {
  if (!process.env.OLLAMA_URL) {
    sendJson(res, 503, { error: "Nexus AI is not configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY, MODEL_API_KEY or GROQ_API_KEY in the Nexus 1 Render Environment. Search and the rest of Nexus still work." });
    return;
  }
  let ollamaUrl;
  try { ollamaUrl = new URL(process.env.OLLAMA_URL); } catch {
    sendJson(res, 503, { error: "Nexus AI is misconfigured on this deployment. Search and the rest of Nexus still work." });
    return;
  }
  if (ollamaUrl.protocol !== "http:" && ollamaUrl.protocol !== "https:") {
    sendJson(res, 500, { error: "OLLAMA_URL must use HTTP or HTTPS." });
    return;
  }
  const transport = ollamaUrl.protocol === "https:" ? https : http;
  const payload = JSON.stringify({
    model: process.env.OLLAMA_MODEL || "llama3.2:3b",
    stream: true,
    keep_alive: "10m",
    options: { temperature: 0.6, num_predict: 400 },
    messages: [
      { role: "system", content: "You are Nexus AI, the assistant inside Nexus. Be clear and accurate." },
      ...messages.slice(-12),
    ],
  });

  const request = transport.request({
    hostname: ollamaUrl.hostname,
    port: ollamaUrl.port || (ollamaUrl.protocol === "https:" ? 443 : 80),
    path: `${ollamaUrl.pathname.replace(/\/$/, "")}/api/chat`,
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(payload),
    },
    timeout: 60000,
  }, (response) => {
    response.setEncoding("utf8");
    if (response.statusCode < 200 || response.statusCode >= 300) {
      let errorBody = "";
      response.on("data", (chunk) => { errorBody += chunk; });
      response.on("end", () => {
        console.error("Ollama returned HTTP", response.statusCode, errorBody.slice(0, 500));
        sendJson(res, 502, {
          error: "Nexus AI is temporarily unavailable. Search and the rest of Nexus still work.",
        });
      });
      return;
    }

    res.writeHead(200, {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    });
    response.on("data", (chunk) => res.write(chunk));
    response.on("end", () => {
      res.write(`${JSON.stringify({ elapsedMs: Date.now() - started })}\n`);
      res.end();
    });
    response.on("error", (error) => {
      console.error("Ollama response stream failed:", error.message);
      if (!res.writableEnded) {
        res.write(`${JSON.stringify({ error: "The AI response was interrupted. Please try again." })}\n`);
        res.end();
      }
    });
  });
  request.on("timeout", () => request.destroy(new Error("Ollama request timed out.")));
  request.on("error", (error) => {
    console.error("Local AI request failed:", error.message);
    if (!res.headersSent) {
      sendJson(res, 502, {
        error: "Nexus AI is temporarily unavailable. Search and the rest of Nexus still work.",
      });
    } else if (!res.writableEnded) {
      res.write(`${JSON.stringify({ error: "The AI response was interrupted. Please try again." })}\n`);
      res.end();
    }
  });
  res.on("close", () => {
    if (!res.writableEnded) request.destroy();
  });
  request.end(payload);
}


// ===== Nexus Tools: admin, planning, code, media, companion, monitoring =====
const { spawn } = require("child_process");
const dns = require("dns").promises;
const adminPassword = process.env.NEXUS_ADMIN_PASSWORD || "";
const adminConfigured = Buffer.byteLength(adminPassword) >= 12;
const companionToken = process.env.NEXUS_COMPANION_TOKEN || "";
const companionConfigured = Buffer.byteLength(companionToken) >= 16;
const dataDir = process.env.NEXUS_DATA_DIR || path.join(__dirname, "data");
const workspaceDir = path.join(dataDir, "workspace");
const planningFile = path.join(dataDir, "planning.json");
const auditFile = path.join(dataDir, "audit.json");
let planning = { tasks: [], notes: [] };
let auditLog = [];
let companionCommands = [];
let companionLastSeen = 0;
const rateBuckets = new Map();
function ensureDataDirs() { try { fs.mkdirSync(workspaceDir, { recursive: true }); } catch {} }
function loadJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return fallback; } }
function saveJson(file, value) { ensureDataDirs(); fs.writeFileSync(file, JSON.stringify(value, null, 2)); }
ensureDataDirs(); planning = loadJson(planningFile, planning); auditLog = loadJson(auditFile, []);
if (!Array.isArray(planning.tasks)) planning.tasks = []; if (!Array.isArray(planning.notes)) planning.notes = []; if (!Array.isArray(auditLog)) auditLog = [];
function audit(req, action, detail = "") { auditLog.push({ at: new Date().toISOString(), ip: clientIp(req), action, detail: String(detail).slice(0, 300) }); auditLog = auditLog.slice(-300); try { saveJson(auditFile, auditLog); } catch {} }
function clientIp(req) { return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown").split(",")[0].trim(); }
function rateLimit(req, res, bucket, limit, windowMs) { const key = bucket + ":" + clientIp(req), now = Date.now(); let b = rateBuckets.get(key); if (!b || b.reset <= now) { b = { count: 0, reset: now + windowMs }; rateBuckets.set(key, b); } b.count++; if (b.count > limit) { sendJson(res, 429, { error: "Too many requests. Wait a moment and try again." }); return false; } return true; }
function secretMatches(candidate, expected) { const a = Buffer.from(String(candidate || "")), b = Buffer.from(String(expected || "")); return b.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b); }
function signPayload(payload) { const body = Buffer.from(JSON.stringify(payload)).toString("base64url"); return body + "." + crypto.createHmac("sha256", sessionSecret).update(body).digest("base64url"); }
function verifyPayload(token) { if (!token || !token.includes(".")) return null; const [body, sig] = token.split("."); const exp = crypto.createHmac("sha256", sessionSecret).update(body).digest("base64url"); const a = Buffer.from(sig), b = Buffer.from(exp); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null; try { const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")); return p.expiresAt > Date.now() ? p : null; } catch { return null; } }
function isAdmin(req) { const p = verifyPayload(readCookies(req).nexus_admin); return !!(adminConfigured && p && p.role === "admin"); }
function setAdminCookie(req, res, value, maxAge) { const isHttps = req.socket.encrypted || String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https"; const cookie = `nexus_admin=${encodeURIComponent(value)}; HttpOnly; Path=/; SameSite=${isHttps ? "None" : "Lax"}; Max-Age=${maxAge}${isHttps ? "; Secure; Partitioned" : ""}`; const old = res.getHeader("Set-Cookie"); res.setHeader("Set-Cookie", old ? [].concat(old, cookie) : cookie); }
function requireAdmin(req, res) { if (!adminConfigured) { sendJson(res, 503, { error: "Admin tools are disabled. Set NEXUS_ADMIN_PASSWORD (12+ characters) in the host environment and redeploy." }); return false; } if (!isAdmin(req)) { sendJson(res, 403, { error: "Admin unlock required." }); return false; } return true; }
async function readJson(req, max = 1048576) { const body = await readRequestBody(req, max); return body ? JSON.parse(body) : {}; }
function featureStatus() { return { adminConfigured, companionConfigured, geminiConfigured: geminiConfigured(), openaiConfigured: openaiConfigured(), museConfigured: museConfigured(), groqConfigured: !!process.env.GROQ_API_KEY, visionConfigured: !!(geminiConfigured() || openaiConfigured() || museConfigured() || (process.env.GROQ_API_KEY && process.env.GROQ_VISION_MODEL)), ollamaConfigured: !!process.env.OLLAMA_URL, imageProvider: geminiConfigured() ? "gemini" : openaiConfigured() ? "openai" : "pollinations-free", storage: "ephemeral-json-file" }; }
async function groqChat(messages, model, maxTokens = 900) { if (!process.env.GROQ_API_KEY) throw Object.assign(new Error("Groq AI is not configured. Set GROQ_API_KEY on the host."), { statusCode: 503 }); const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 60000); try { const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: JSON.stringify({ model: model || process.env.GROQ_MODEL || "openai/gpt-oss-20b", messages, temperature: 0.5, max_tokens: maxTokens }), signal: controller.signal }); const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error("Groq AI is temporarily unavailable."), { statusCode: 502 }); return d.choices?.[0]?.message?.content || ""; } finally { clearTimeout(timer); } }
function isPrivateIp(ip) { return /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fe80:|fc|fd)/i.test(ip); }
async function fetchPageText(value) { let url = await assertPublicUrl(value); for (let hop = 0; hop < 4; hop++) { const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 12000); try { const r = await fetch(url, { redirect: "manual", signal: controller.signal, headers: { "User-Agent": "Mozilla/5.0 NexusResearch" } }); if ([301,302,303,307,308].includes(r.status)) { const loc = r.headers.get("location"); if (!loc) break; url = await assertPublicUrl(new URL(loc, url).toString()); continue; } if (!r.ok) throw new Error("Source returned " + r.status); const html = (await r.text()).slice(0, 800000); return decodeHtml(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")).slice(0, 6000); } finally { clearTimeout(timer); } } throw new Error("Too many redirects."); }
const stripTags = (s) => decodeHtml(String(s || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const clip = (s, n) => String(s || "").slice(0, n);

/* ---------- Gemini + OpenAI providers (keys only in Nexus 1 host env) ----------
   Murali types GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY) and/or
   OPENAI_API_KEY only in the Nexus 1 Render service Environment page.
   Keys are never accepted from the browser, logged, returned, or stored. */
const env = (name) => String(process.env[name] || "").trim();
/* ---------- Gemini provider (key only in host env) ----------
   Set GEMINI_API_KEY in Render Environment (GOOGLE_GENERATIVE_AI_API_KEY is
   also accepted). The key is sent only in x-goog-api-key to Google, never
   logged, returned, or stored. Models are discovered from the API for the
   configured key, so newly available models appear without a code change. */
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const geminiKey = () => env("GEMINI_API_KEY") || env("GOOGLE_GENERATIVE_AI_API_KEY");
const geminiConfigured = () => !!geminiKey();
let geminiModelsCache = { at: 0, models: null };
let geminiModelsInflight = null;
function geminiError(status, upstreamMessage) {
  const clean = clip(String(upstreamMessage || "").replace(/key=[^&\s]+/gi, "key=[redacted]"), 300);
  const msg = status === 400 || status === 401 || status === 403
    ? "Gemini rejected the request. Check that GEMINI_API_KEY in Render Environment is valid and has access to this model."
    : status === 404 ? "That Gemini model is not available for this API key."
    : status === 429 ? "Gemini rate limit or quota reached. Try again later or use another Nexus AI model."
    : `Gemini is temporarily unavailable (HTTP ${status || 502}).`;
  return Object.assign(new Error(msg), { status: status === 429 ? 429 : 502, geminiStatus: status || 502, upstream: clean });
}
async function geminiFetch(pathname, { method = "GET", body, timeout = 45000 } = {}) {
  if (!geminiConfigured()) throw Object.assign(new Error("Gemini is not configured. Add GEMINI_API_KEY in Render Environment."), { status: 503 });
  let r;
  try {
    r = await fetch(GEMINI_BASE + pathname, {
      method,
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey() },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) { throw geminiError(502, e.message); }
  return r;
}
async function geminiJson(pathname, opts = {}) {
  const r = await geminiFetch(pathname, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw geminiError(r.status, data.error?.message || data.message || "");
  return data;
}
const geminiModelId = (name) => String(name || "").replace(/^models\//, "").trim();
function geminiCapability(model) {
  const id = geminiModelId(model.name || model.id).toLowerCase();
  const methods = model.supportedGenerationMethods || model.methods || [];
  const caps = [];
  if (methods.includes("generateContent") || methods.includes("streamGenerateContent")) caps.push("chat");
  if (methods.includes("embedContent") || methods.includes("batchEmbedContents")) caps.push("embeddings");
  if (methods.includes("predictLongRunning") || /veo|video/.test(id)) caps.push("video");
  if (/image|imagen|nano-banana/.test(id)) caps.push("image");
  if (/tts|speech|audio/.test(id)) caps.push("audio");
  if (/embedding/.test(id) && !caps.includes("embeddings")) caps.push("embeddings");
  return [...new Set(caps)];
}
async function geminiListModels(force = false) {
  if (!geminiConfigured()) return [];
  if (!force && geminiModelsCache.models && Date.now() - geminiModelsCache.at < 10 * 60000) return geminiModelsCache.models;
  if (geminiModelsInflight) return geminiModelsInflight;
  geminiModelsInflight = (async () => {
    const models = [];
    let pageToken = "";
    for (let page = 0; page < 10; page++) {
      const q = new URLSearchParams({ pageSize: "1000" });
      if (pageToken) q.set("pageToken", pageToken);
      const data = await geminiJson(`/models?${q}`, { timeout: 20000 });
      for (const m of data.models || []) {
        const id = geminiModelId(m.name);
        if (!id) continue;
        models.push({
          id, name: m.name, displayName: m.displayName || id, description: m.description || "",
          inputTokenLimit: m.inputTokenLimit || null, outputTokenLimit: m.outputTokenLimit || null,
          methods: m.supportedGenerationMethods || [], capabilities: geminiCapability(m),
        });
      }
      pageToken = data.nextPageToken || "";
      if (!pageToken) break;
    }
    geminiModelsCache = { at: Date.now(), models };
    return models;
  })();
  try { return await geminiModelsInflight; } finally { geminiModelsInflight = null; }
}
function geminiPick(models, capability, preferences) {
  const usable = models.filter((m) => m.capabilities.includes(capability));
  for (const pref of preferences) {
    const hit = usable.find((m) => pref.test(m.id.toLowerCase()));
    if (hit) return hit.id;
  }
  return usable[0]?.id || null;
}
async function geminiResolveModel(requested, capability, task = "standard") {
  const models = await geminiListModels();
  const wanted = geminiModelId(requested || "");
  if (wanted) {
    const hit = models.find((m) => m.id === wanted);
    if (!hit) throw Object.assign(new Error(`Gemini model "${wanted}" is not available for this API key. List models in Nexus Developers/Admin.`), { status: 404 });
    if (!hit.capabilities.includes(capability)) throw Object.assign(new Error(`Gemini model "${wanted}" does not support ${capability}. Supported: ${hit.capabilities.join(", ") || "none listed"}.`), { status: 400 });
    return wanted;
  }
  const envName = capability === "chat"
    ? (task === "fast" ? "GEMINI_MODEL_FAST" : task === "smart" ? "GEMINI_MODEL_SMART" : "GEMINI_MODEL")
    : capability === "embeddings" ? "GEMINI_EMBEDDING_MODEL"
    : capability === "image" ? "GEMINI_IMAGE_MODEL"
    : capability === "audio" ? "GEMINI_TTS_MODEL" : "GEMINI_VIDEO_MODEL";
  const override = geminiModelId(env(envName) || (capability === "chat" ? env("GEMINI_MODEL") : ""));
  if (override) return geminiResolveModel(override, capability, task);
  const prefs = capability === "chat"
    ? task === "fast" ? [/flash-lite/, /flash/, /pro/]
      : task === "smart" ? [/pro/, /flash/, /flash-lite/]
      : [/flash(?!-lite)/, /pro/, /flash-lite/]
    : capability === "embeddings" ? [/gemini-embedding/, /embedding/]
    : capability === "image" ? [/flash-image/, /image/, /imagen/]
    : capability === "audio" ? [/flash.*tts/, /tts/, /speech/]
    : [/veo.*fast/, /veo/, /video/];
  // Chat must not accidentally pick image/TTS-only generateContent models.
  const pool = capability === "chat" ? models.filter((m) => !m.capabilities.includes("image") && !m.capabilities.includes("audio") && !m.capabilities.includes("video")) : models;
  const picked = geminiPick(pool, capability, prefs);
  if (!picked) throw Object.assign(new Error(`No Gemini ${capability} model is available for this API key.`), { status: 404 });
  return picked;
}
function geminiContents(messages) {
  const textOf = (content) => typeof content === "string" ? content : Array.isArray(content) ? content.map((part) => part?.text || "").join("\n") : "";
  const system = messages.filter((m) => m.role === "system").map((m) => textOf(m.content)).join("\n\n");
  const contents = messages.filter((m) => m.role !== "system").map((m) => {
    const parts = [];
    if (typeof m.content === "string") {
      if (m.content) parts.push({ text: m.content });
    } else if (Array.isArray(m.content)) {
      for (const part of m.content) {
        if (part?.type === "text" && part.text) parts.push({ text: String(part.text) });
        const imageUrl = part?.image_url?.url || part?.imageUrl?.url || "";
        const inline = imageUrl ? parseInlineImage(imageUrl) : null;
        if (inline) parts.push({ inlineData: inline });
      }
    }
    return { role: m.role === "assistant" ? "model" : "user", parts };
  }).filter((m) => m.parts.length);
  return { system, contents: contents.length ? contents : [{ role: "user", parts: [{ text: "Hello" }] }] };
}
function geminiText(data) {
  return (data.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("");
}
async function geminiChatFull(messages, { model, task = "standard", maxTokens = 900 } = {}) {
  const modelId = await geminiResolveModel(model, "chat", task);
  const { system, contents } = geminiContents(messages);
  const data = await geminiJson(`/models/${encodeURIComponent(modelId)}:generateContent`, {
    method: "POST", timeout: 90000,
    body: {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: Math.max(64, Math.min(8192, Number(maxTokens) || 900)) },
    },
  });
  const text = geminiText(data);
  if (!text) throw geminiError(502, data.candidates?.[0]?.finishReason || "empty response");
  return { text, model: "gemini:" + modelId, provider: "gemini", usage: data.usageMetadata || null, finishReason: data.candidates?.[0]?.finishReason || null };
}
async function geminiStream(messages, { model, task = "standard", maxTokens = 900, onToken, onModel } = {}) {
  const modelId = await geminiResolveModel(model, "chat", task);
  const { system, contents } = geminiContents(messages);
  const r = await geminiFetch(`/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`, {
    method: "POST", timeout: 120000,
    body: {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: Math.max(64, Math.min(8192, Number(maxTokens) || 900)) },
    },
  });
  if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw geminiError(r.status, d.error?.message || ""); }
  if (onModel) onModel("gemini:" + modelId, task);
  const dec = new TextDecoder(); let buf = "", sent = 0;
  const handle = (line) => {
    const s = line.trim(); if (!s.startsWith("data:")) return;
    const raw = s.slice(5).trim(); if (!raw || raw === "[DONE]") return;
    try { const c = geminiText(JSON.parse(raw)); if (c) { sent += c.length; onToken(c); } } catch {}
  };
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split("\n"); buf = lines.pop() || "";
    for (const line of lines) handle(line);
  }
  if (buf) handle(buf);
  if (!sent) throw geminiError(502, "empty streaming response");
  return { model: "gemini:" + modelId, provider: "gemini", task };
}
async function geminiEmbeddings(inputs, { model, taskType, dimensions } = {}) {
  const modelId = await geminiResolveModel(model, "embeddings");
  const texts = (Array.isArray(inputs) ? inputs : [inputs]).map((x) => clip(String(x || ""), 20000)).filter(Boolean).slice(0, 100);
  if (!texts.length) throw Object.assign(new Error("Send input text for embeddings."), { status: 400 });
  const config = {};
  if (taskType) config.taskType = clip(taskType, 60);
  if (Number(dimensions) > 0) config.outputDimensionality = Math.min(8192, Math.max(1, Math.floor(Number(dimensions))));
  const data = texts.length === 1
    ? await geminiJson(`/models/${encodeURIComponent(modelId)}:embedContent`, { method: "POST", body: { model: "models/" + modelId, content: { parts: [{ text: texts[0] }] }, ...(Object.keys(config).length ? { embedContentConfig: config } : {}) } })
    : await geminiJson(`/models/${encodeURIComponent(modelId)}:batchEmbedContents`, { method: "POST", body: { requests: texts.map((text) => ({ model: "models/" + modelId, content: { parts: [{ text }] }, ...(Object.keys(config).length ? { embedContentConfig: config } : {}) })) } });
  const embeddings = texts.length === 1 ? [data.embedding?.values || []] : (data.embeddings || []).map((e) => e.values || []);
  if (!embeddings.length || embeddings.some((v) => !v.length)) throw geminiError(502, "empty embedding response");
  return { model: "gemini:" + modelId, embeddings, usage: data.usageMetadata || null };
}
function parseInlineImage(value) {
  const raw = String(value || "");
  const m = raw.match(/^data:(image\/(?:png|jpeg|webp|heic|heif));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  if (m[2].length > 8 * 1024 * 1024) throw Object.assign(new Error("Input image too large (about 6 MB max)."), { status: 413 });
  return { mimeType: m[1], data: m[2] };
}
async function geminiImage({ prompt, image, images, model, aspectRatio, imageSize } = {}) {
  const modelId = await geminiResolveModel(model, "image");
  const inputs = [...(Array.isArray(images) ? images : []), ...(image ? [image] : [])].slice(0, 14).map(parseInlineImage).filter(Boolean);
  const imageConfig = {};
  if (/^\d+:\d+$/.test(String(aspectRatio || ""))) imageConfig.aspectRatio = aspectRatio;
  if (["0.5K", "1K", "2K", "4K"].includes(String(imageSize || ""))) imageConfig.imageSize = imageSize;
  const data = await geminiJson(`/models/${encodeURIComponent(modelId)}:generateContent`, {
    method: "POST", timeout: 180000,
    body: {
      contents: [{ role: "user", parts: [{ text: clip(prompt || "Create an image.", 8000) }, ...inputs.map((inlineData) => ({ inlineData }))] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], ...(Object.keys(imageConfig).length ? { imageConfig } : {}) },
    },
  });
  const parts = data.candidates?.[0]?.content?.parts || [];
  const outImages = parts.filter((part) => part.inlineData?.data).map((part) => ({ mimeType: part.inlineData.mimeType || "image/png", data: part.inlineData.data, dataUrl: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}` }));
  if (!outImages.length) throw geminiError(502, data.candidates?.[0]?.finishReason || "no image returned");
  return { model: "gemini:" + modelId, text: parts.map((part) => part.text || "").join(""), images: outImages, usage: data.usageMetadata || null };
}
function pcmToWav(pcm, sampleRate = 24000) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + pcm.length, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
async function geminiSpeech({ input, voice = "Kore", model } = {}) {
  const modelId = await geminiResolveModel(model, "audio");
  const data = await geminiJson(`/models/${encodeURIComponent(modelId)}:generateContent`, {
    method: "POST", timeout: 180000,
    body: {
      contents: [{ role: "user", parts: [{ text: clip(input || "", 8000) }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: clip(voice || "Kore", 40) } } } },
    },
  });
  const parts = (data.candidates?.[0]?.content?.parts || []).filter((part) => part.inlineData?.data);
  if (!parts.length) throw geminiError(502, data.candidates?.[0]?.finishReason || "no audio returned");
  const mime = parts[0].inlineData.mimeType || "audio/L16;codec=pcm;rate=24000";
  const raw = Buffer.concat(parts.map((part) => Buffer.from(part.inlineData.data, "base64")));
  const rate = Number((mime.match(/rate=(\d+)/i) || [])[1]) || 24000;
  const isPcm = /pcm|l16/i.test(mime);
  const audio = isPcm ? pcmToWav(raw, rate) : raw;
  const outMime = isPcm ? "audio/wav" : mime;
  return { model: "gemini:" + modelId, mimeType: outMime, audio: audio.toString("base64"), dataUrl: `data:${outMime};base64,${audio.toString("base64")}`, usage: data.usageMetadata || null };
}
async function geminiVideoStart({ prompt, image, model, aspectRatio, durationSeconds, resolution } = {}) {
  const modelId = await geminiResolveModel(model, "video");
  const instance = { prompt: clip(prompt || "", 8000) };
  const inline = parseInlineImage(image);
  if (inline) instance.image = { bytesBase64Encoded: inline.data, mimeType: inline.mimeType };
  const parameters = {};
  if (["16:9", "9:16"].includes(aspectRatio)) parameters.aspectRatio = aspectRatio;
  if ([4, 6, 8].includes(Number(durationSeconds))) parameters.durationSeconds = Number(durationSeconds);
  if (["720p", "1080p", "4k"].includes(String(resolution || "").toLowerCase())) parameters.resolution = String(resolution).toLowerCase();
  const data = await geminiJson(`/models/${encodeURIComponent(modelId)}:predictLongRunning`, { method: "POST", timeout: 90000, body: { instances: [instance], parameters } });
  if (!data.name) throw geminiError(502, "video operation was not created");
  return { model: "gemini:" + modelId, operation: data.name, done: !!data.done, status: data.done ? "done" : "processing" };
}
async function geminiVideoStatus(operation) {
  const op = String(operation || "").trim();
  if (!/^(models\/[A-Za-z0-9._-]+\/operations\/[A-Za-z0-9._-]+|operations\/[A-Za-z0-9._-]+)$/.test(op)) throw Object.assign(new Error("Invalid Gemini video operation name."), { status: 400 });
  const data = await geminiJson("/" + op.split("/").map(encodeURIComponent).join("/"), { timeout: 60000 });
  const sample = data.response?.generateVideoResponse?.generatedSamples?.[0];
  return {
    operation: data.name || op, done: !!data.done, status: data.error ? "failed" : data.done ? "done" : "processing",
    error: data.error ? clip(data.error.message || "Video generation failed.", 300) : null,
    // Never expose a Google file URI that needs the server key; download via Nexus instead.
    downloadPath: sample?.video?.uri ? "/api/v1/videos/download?operation=" + encodeURIComponent(op) : null,
    _uri: sample?.video?.uri || null,
  };
}


/* ---------- OpenAI provider (key only in host env) ----------
   Set OPENAI_API_KEY in Render Environment. Models are discovered from
   GET /v1/models for that key; capability is inferred from model id because
   OpenAI's list endpoint does not return supported methods. */
const OPENAI_BASE = "https://api.openai.com/v1";
const openaiKey = () => env("OPENAI_API_KEY");
const openaiConfigured = () => !!openaiKey();
let openaiModelsCache = { at: 0, models: null };
let openaiModelsInflight = null;
function openaiError(status, upstreamMessage) {
  const msg = status === 401 || status === 403
    ? "OpenAI rejected the request. Check that OPENAI_API_KEY in Render Environment is valid and has access to this model."
    : status === 404 ? "That OpenAI model is not available for this API key."
    : status === 429 ? "OpenAI rate limit or quota reached. Try again later or use another Nexus AI model."
    : status === 400 ? "OpenAI rejected the request parameters for this model."
    : `OpenAI is temporarily unavailable (HTTP ${status || 502}).`;
  return Object.assign(new Error(msg), { status: status === 429 ? 429 : 502, openaiStatus: status || 502, upstream: clip(String(upstreamMessage || ""), 300) });
}
async function openaiFetch(pathname, { method = "GET", body, form, timeout = 90000 } = {}) {
  if (!openaiConfigured()) throw Object.assign(new Error("OpenAI is not configured. Add OPENAI_API_KEY in Render Environment."), { status: 503 });
  let r;
  try {
    r = await fetch(OPENAI_BASE + pathname, {
      method,
      headers: { Authorization: `Bearer ${openaiKey()}`, ...(form ? {} : { "Content-Type": "application/json" }) },
      body: form || (body === undefined ? undefined : JSON.stringify(body)),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) { throw openaiError(502, e.message); }
  return r;
}
async function openaiJson(pathname, opts = {}) {
  const r = await openaiFetch(pathname, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw openaiError(r.status, data.error?.message || data.message || "");
  return data;
}
function openaiCapability(idRaw) {
  const id = String(idRaw || "").toLowerCase(), caps = [];
  if (/embedding/.test(id)) caps.push("embeddings");
  if (/gpt-image|dall-e|chatgpt-image/.test(id)) caps.push("image");
  if (/tts|speech/.test(id)) caps.push("audio");
  if (/whisper|transcribe/.test(id)) caps.push("transcription");
  if (/sora|video/.test(id)) caps.push("video");
  if (/^(gpt-|o\d|chatgpt-)/.test(id) && !caps.includes("image") && !/audio|realtime|transcribe|tts/.test(id)) caps.push("chat");
  if (/audio/.test(id) && !caps.includes("audio")) caps.push("audio");
  return caps;
}
async function openaiListModels(force = false) {
  if (!openaiConfigured()) return [];
  if (!force && openaiModelsCache.models && Date.now() - openaiModelsCache.at < 10 * 60000) return openaiModelsCache.models;
  if (openaiModelsInflight) return openaiModelsInflight;
  openaiModelsInflight = (async () => {
    const data = await openaiJson("/models", { timeout: 20000 });
    const models = (data.data || []).map((m) => ({ id: m.id, displayName: m.id, ownedBy: m.owned_by || null, created: m.created || null, capabilities: openaiCapability(m.id) })).filter((m) => m.id);
    openaiModelsCache = { at: Date.now(), models };
    return models;
  })();
  try { return await openaiModelsInflight; } finally { openaiModelsInflight = null; }
}
async function openaiResolveModel(requested, capability, task = "standard") {
  const models = await openaiListModels();
  const wanted = String(requested || "").replace(/^openai:/, "").trim();
  if (wanted) {
    const hit = models.find((m) => m.id === wanted);
    if (!hit) throw Object.assign(new Error(`OpenAI model "${wanted}" is not available for this API key. List models in Nexus Developers/Admin.`), { status: 404 });
    if (!hit.capabilities.includes(capability)) throw Object.assign(new Error(`OpenAI model "${wanted}" does not support ${capability} in Nexus routing. Supported: ${hit.capabilities.join(", ") || "none inferred"}.`), { status: 400 });
    return wanted;
  }
  const envName = capability === "chat" ? (task === "fast" ? "OPENAI_MODEL_FAST" : task === "smart" ? "OPENAI_MODEL_SMART" : "OPENAI_MODEL")
    : capability === "embeddings" ? "OPENAI_EMBEDDING_MODEL" : capability === "image" ? "OPENAI_IMAGE_MODEL"
    : capability === "audio" ? "OPENAI_TTS_MODEL" : capability === "transcription" ? "OPENAI_TRANSCRIBE_MODEL" : "OPENAI_VIDEO_MODEL";
  const override = env(envName) || (capability === "chat" ? env("OPENAI_MODEL") : "");
  if (override) return openaiResolveModel(override, capability, task);
  const usable = models.filter((m) => m.capabilities.includes(capability));
  const prefs = capability === "chat"
    ? task === "fast" ? [/mini/, /nano/, /gpt-/] : task === "smart" ? [/^o\d/, /pro/, /gpt-.*(?!mini|nano)/, /gpt-/] : [/gpt-.*(?!mini|nano)/, /mini/, /^o\d/]
    : capability === "embeddings" ? [/embedding-3-large/, /embedding-3-small/, /embedding/]
    : capability === "image" ? [/gpt-image/, /dall-e/]
    : capability === "audio" ? [/tts/, /audio/]
    : capability === "transcription" ? [/transcribe/, /whisper/] : [/sora/, /video/];
  for (const pref of prefs) { const hit = usable.find((m) => pref.test(m.id.toLowerCase())); if (hit) return hit.id; }
  if (usable[0]) return usable[0].id;
  throw Object.assign(new Error(`No OpenAI ${capability} model is available for this API key.`), { status: 404 });
}
async function openaiChatFull(messages, { model, task = "standard", maxTokens = 900 } = {}) {
  const modelId = await openaiResolveModel(model, "chat", task);
  const data = await openaiJson("/chat/completions", { method: "POST", timeout: 90000, body: { model: modelId, messages, max_completion_tokens: Math.max(64, Math.min(8192, Number(maxTokens) || 900)) } });
  const text = data.choices?.[0]?.message?.content || "";
  if (!text) throw openaiError(502, "empty response");
  return { text, model: "openai:" + (data.model || modelId), provider: "openai", usage: data.usage || null, finishReason: data.choices?.[0]?.finish_reason || null };
}
async function openaiStream(messages, { model, task = "standard", maxTokens = 900, onToken, onModel } = {}) {
  const modelId = await openaiResolveModel(model, "chat", task);
  const r = await openaiFetch("/chat/completions", { method: "POST", timeout: 120000, body: { model: modelId, messages, stream: true, max_completion_tokens: Math.max(64, Math.min(8192, Number(maxTokens) || 900)) } });
  if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw openaiError(r.status, d.error?.message || ""); }
  if (onModel) onModel("openai:" + modelId, task);
  const dec = new TextDecoder(); let buf = "", sent = 0;
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split("\n"); buf = lines.pop() || "";
    for (const line of lines) {
      const s = line.trim(); if (!s.startsWith("data:")) continue;
      const d = s.slice(5).trim(); if (!d || d === "[DONE]") continue;
      try { const c = JSON.parse(d).choices?.[0]?.delta?.content || ""; if (c) { sent += c.length; onToken(c); } } catch {}
    }
  }
  if (!sent) throw openaiError(502, "empty streaming response");
  return { model: "openai:" + modelId, provider: "openai", task };
}
async function openaiEmbeddings(inputs, { model, dimensions } = {}) {
  const modelId = await openaiResolveModel(model, "embeddings");
  const texts = (Array.isArray(inputs) ? inputs : [inputs]).map((x) => clip(String(x || ""), 20000)).filter(Boolean).slice(0, 100);
  if (!texts.length) throw Object.assign(new Error("Send input text for embeddings."), { status: 400 });
  const data = await openaiJson("/embeddings", { method: "POST", body: { model: modelId, input: texts, ...(Number(dimensions) > 0 ? { dimensions: Math.min(8192, Math.floor(Number(dimensions))) } : {}) } });
  const embeddings = (data.data || []).sort((a, b) => a.index - b.index).map((d) => d.embedding || []);
  if (!embeddings.length || embeddings.some((v) => !v.length)) throw openaiError(502, "empty embedding response");
  return { model: "openai:" + modelId, embeddings, usage: data.usage || null };
}
async function openaiImage({ prompt, image, images, model, size } = {}) {
  const modelId = await openaiResolveModel(model, "image");
  const inputs = [...(Array.isArray(images) ? images : []), ...(image ? [image] : [])].slice(0, 16).map(parseInlineImage).filter(Boolean);
  let data;
  if (inputs.length) {
    const form = new FormData();
    form.append("model", modelId); form.append("prompt", clip(prompt || "Edit this image.", 8000));
    if (/^\d+x\d+$/.test(String(size || ""))) form.append("size", size);
    inputs.forEach((img, i) => form.append(inputs.length > 1 ? "image[]" : "image", new Blob([Buffer.from(img.data, "base64")], { type: img.mimeType }), `image-${i + 1}.${img.mimeType.split("/")[1] || "png"}`));
    data = await openaiJson("/images/edits", { method: "POST", form, timeout: 240000 });
  } else {
    data = await openaiJson("/images/generations", { method: "POST", timeout: 240000, body: { model: modelId, prompt: clip(prompt || "Create an image.", 8000), n: 1, ...(/^\d+x\d+$/.test(String(size || "")) ? { size } : {}), response_format: "b64_json" } });
  }
  const outImages = (data.data || []).filter((d) => d.b64_json || d.url).map((d) => d.b64_json
    ? { mimeType: "image/png", data: d.b64_json, dataUrl: "data:image/png;base64," + d.b64_json }
    : { mimeType: "image/png", url: d.url, dataUrl: d.url });
  if (!outImages.length) throw openaiError(502, "no image returned");
  return { model: "openai:" + modelId, text: data.data?.[0]?.revised_prompt || "", images: outImages, usage: data.usage || null };
}
async function openaiSpeech({ input, voice = "alloy", model } = {}) {
  const modelId = await openaiResolveModel(model, "audio");
  const r = await openaiFetch("/audio/speech", { method: "POST", timeout: 180000, body: { model: modelId, input: clip(input || "", 8000), voice: clip(voice || "alloy", 40), response_format: "mp3" } });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw openaiError(r.status, d.error?.message || ""); }
  const audio = Buffer.from(await r.arrayBuffer());
  if (!audio.length) throw openaiError(502, "no audio returned");
  return { model: "openai:" + modelId, mimeType: "audio/mpeg", audio: audio.toString("base64"), dataUrl: "data:audio/mpeg;base64," + audio.toString("base64") };
}
async function openaiTranscribe({ audio, mime = "audio/webm", model } = {}) {
  const modelId = await openaiResolveModel(model, "transcription");
  const b64 = String(audio || "").split(",").pop() || "";
  const buf = Buffer.from(b64, "base64");
  if (!buf.length || buf.length > 25 * 1024 * 1024) throw Object.assign(new Error("Audio missing or too large (25 MB max)."), { status: 400 });
  const ext = mime.includes("mp4") ? "mp4" : mime.includes("mpeg") ? "mp3" : mime.includes("wav") ? "wav" : "webm";
  const form = new FormData();
  form.append("model", modelId);
  form.append("file", new Blob([buf], { type: mime }), "audio." + ext);
  const data = await openaiJson("/audio/transcriptions", { method: "POST", form, timeout: 180000 });
  return { model: "openai:" + modelId, text: data.text || "" };
}
async function openaiVideoStart({ prompt, model, size, seconds } = {}) {
  const modelId = await openaiResolveModel(model, "video");
  const form = new FormData();
  form.append("model", modelId); form.append("prompt", clip(prompt || "", 8000));
  if (/^\d+x\d+$/.test(String(size || ""))) form.append("size", size);
  if ([4, 8, 12].includes(Number(seconds))) form.append("seconds", String(Number(seconds)));
  const data = await openaiJson("/videos", { method: "POST", form, timeout: 90000 });
  if (!data.id) throw openaiError(502, "video job was not created");
  return { model: "openai:" + modelId, operation: "openai:" + data.id, done: data.status === "completed", status: data.status || "processing" };
}
async function openaiVideoStatus(operation) {
  const idv = String(operation || "").replace(/^openai:/, "");
  if (!/^[A-Za-z0-9_-]+$/.test(idv)) throw Object.assign(new Error("Invalid OpenAI video id."), { status: 400 });
  const data = await openaiJson("/videos/" + encodeURIComponent(idv), { timeout: 60000 });
  return { operation: "openai:" + idv, done: data.status === "completed", status: data.status || "processing", error: data.error ? clip(data.error.message || "Video generation failed.", 300) : null,
    downloadPath: data.status === "completed" ? "/api/v1/videos/download?operation=" + encodeURIComponent("openai:" + idv) : null, _openaiId: idv };
}

/* ---------- Meta Muse provider (key only in host env) ----------
   Official Meta Model API: https://api.meta.ai/v1 with MODEL_API_KEY
   (MUSE_API_KEY is accepted as an alias). Type the key only in Render
   Environment; it is sent only as a Bearer token to Meta, never logged,
   returned, or stored. Models are discovered from GET /v1/models. */
const museBase = () => (env("MUSE_BASE_URL") || env("MODEL_API_BASE_URL") || "https://api.meta.ai/v1").replace(/\/$/, "");
const museKey = () => env("MODEL_API_KEY") || env("MUSE_API_KEY");
const museConfigured = () => !!museKey();
let museModelsCache = { at: 0, models: null };
let museModelsInflight = null;
function museError(status, upstreamMessage) {
  const clean = clip(String(upstreamMessage || "")
    .replace(/LLM_[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]"), 300);
  const msg = status === 400 ? "Muse rejected the request. Check the selected model and message format."
    : status === 401 || status === 403 ? "Muse rejected the request. Check that MODEL_API_KEY in Render Environment is valid and has access to this model."
    : status === 404 ? "That Muse model is not available for this API key."
    : status === 429 ? "Muse rate limit or quota reached. Try again later or use another Nexus AI model."
    : `Muse is temporarily unavailable (HTTP ${status || 502}).`;
  return Object.assign(new Error(msg), { status: status === 429 ? 429 : status === 400 ? 400 : 502, statusCode: status === 429 ? 429 : status === 400 ? 400 : 502, museStatus: status || 502, upstream: clean });
}
async function museFetch(pathname, { method = "GET", body, timeout = 90000 } = {}) {
  if (!museConfigured()) throw Object.assign(new Error("Muse is not configured. Add MODEL_API_KEY in Render Environment."), { status: 503, statusCode: 503 });
  let r;
  try {
    r = await fetch(museBase() + pathname, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${museKey()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) { throw museError(502, e.message); }
  return r;
}
async function museJson(pathname, opts = {}) {
  const r = await museFetch(pathname, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw museError(r.status, data.error?.message || data.message || "");
  return data;
}
function museCapability(idRaw) {
  const id = String(idRaw || "").toLowerCase();
  if (/muse-(wonder|spark|ember)/.test(id)) return ["chat", "vision", "tools"];
  if (/muse-image/.test(id)) return ["image"];
  if (/muse-video/.test(id)) return ["video"];
  if (/voice-transcribe|transcribe/.test(id)) return ["transcription"];
  if (/realtime-voice/.test(id)) return ["audio", "realtime"];
  if (/^sam-|segment/.test(id)) return ["vision", "segmentation"];
  return [];
}
async function museListModels(force = false) {
  if (!museConfigured()) return [];
  if (!force && museModelsCache.models && Date.now() - museModelsCache.at < 10 * 60000) return museModelsCache.models;
  if (museModelsInflight) return museModelsInflight;
  museModelsInflight = (async () => {
    const data = await museJson("/models", { timeout: 20000 });
    const models = (data.data || []).filter((m) => m?.id).map((m) => ({
      id: m.id,
      displayName: m.display_name || m.name || m.id,
      created: m.created || null,
      ownedBy: m.owned_by || "meta",
      capabilities: museCapability(m.id),
    }));
    museModelsCache = { at: Date.now(), models };
    return models;
  })();
  try { return await museModelsInflight; } finally { museModelsInflight = null; }
}
async function museResolveModel(requested, task = "standard") {
  const models = await museListModels();
  const wanted = String(requested || "").replace(/^muse:/, "").trim();
  if (wanted) {
    const exact = models.find((m) => m.id === wanted);
    if (!exact) throw museError(404, `Model ${wanted} is not in this key's model list.`);
    if (!exact.capabilities.includes("chat")) throw museError(400, `Model ${wanted} is not a Muse chat model.`);
    return exact.id;
  }
  const override = env(task === "fast" ? "MUSE_MODEL_FAST" : task === "smart" ? "MUSE_MODEL_SMART" : "MUSE_MODEL") || env("MUSE_MODEL");
  if (override) return museResolveModel(override, task);
  const chat = models.filter((m) => m.capabilities.includes("chat"));
  if (!chat.length) throw museError(404, "No Muse chat models returned for this API key.");
  const prefs = task === "fast" ? [/^muse-ember-1\.1$/, /^muse-ember-/, /^muse-spark-1\.3$/, /^muse-spark-/]
    : task === "smart" ? [/^muse-wonder-/, /^muse-spark-1\.3$/, /^muse-spark-/, /^muse-ember-/]
    : [/^muse-spark-1\.3$/, /^muse-spark-/, /^muse-wonder-/, /^muse-ember-/];
  for (const pref of prefs) {
    const picked = chat.find((m) => pref.test(m.id));
    if (picked) return picked.id;
  }
  return chat[0].id;
}
function museMessages(messages) {
  const out = [];
  for (const m of Array.isArray(messages) ? messages.slice(-32) : []) {
    if (!m || typeof m !== "object") continue;
    const role = ["system", "developer", "user", "assistant", "tool"].includes(m.role) ? m.role : "user";
    const item = { role, content: m.content ?? "" };
    if (Array.isArray(m.tool_calls) && m.tool_calls.length) item.tool_calls = m.tool_calls;
    if (m.tool_call_id) item.tool_call_id = String(m.tool_call_id);
    if (m.name && role === "tool") item.name = String(m.name);
    out.push(item);
  }
  if (!out.some((m) => m.role === "user" || m.role === "tool")) out.push({ role: "user", content: "Hello" });
  return out;
}
function museRequestBody(messages, modelId, { maxTokens = 900, tools, toolChoice, temperature, stream = false } = {}) {
  return {
    model: modelId,
    messages: museMessages(messages),
    max_completion_tokens: Math.max(1, Math.min(131072, Math.floor(Number(maxTokens) || 900))),
    ...(Number.isFinite(Number(temperature)) && temperature !== undefined ? { temperature: Math.max(0, Math.min(2, Number(temperature))) } : {}),
    ...(Array.isArray(tools) && tools.length ? { tools } : {}),
    ...(toolChoice !== undefined && Array.isArray(tools) && tools.length ? { tool_choice: toolChoice } : {}),
    ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
  };
}
function museResult(message, data, modelId, task) {
  const content = message?.content;
  const text = typeof content === "string" ? content
    : Array.isArray(content) ? content.filter((p) => p?.type === "text" || p?.type === "output_text").map((p) => p.text || "").join("") : "";
  return {
    text,
    toolCalls: Array.isArray(message?.tool_calls) ? message.tool_calls : [],
    model: "muse:" + (data?.model || modelId), provider: "muse",
    usage: data?.usage || null,
    finishReason: data?.choices?.[0]?.finish_reason || data?.finish_reason || null,
    ...(task ? { task } : {}),
  };
}
async function museChatFull(messages, { model, task = "standard", maxTokens = 900, tools, toolChoice, temperature } = {}) {
  const modelId = await museResolveModel(model, task);
  const data = await museJson("/chat/completions", {
    method: "POST", timeout: 180000,
    body: museRequestBody(messages, modelId, { maxTokens, tools, toolChoice, temperature }),
  });
  const out = museResult(data.choices?.[0]?.message, data, modelId, task);
  if (!out.text && !out.toolCalls.length) throw museError(502, "empty response");
  return out;
}
async function museStream(messages, { model, task = "standard", maxTokens = 900, tools, toolChoice, temperature, onToken, onModel } = {}) {
  const modelId = await museResolveModel(model, task);
  const r = await museFetch("/chat/completions", {
    method: "POST", timeout: 240000,
    body: museRequestBody(messages, modelId, { maxTokens, tools, toolChoice, temperature, stream: true }),
  });
  if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw museError(r.status, d.error?.message || ""); }
  if (onModel) onModel("muse:" + modelId, task);
  const decoder = new TextDecoder();
  let buffer = "", sent = 0, usage = null, finishReason = null;
  const toolCalls = new Map();
  const handle = (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") return;
    let chunk;
    try { chunk = JSON.parse(payload); } catch { return; }
    if (chunk.error) throw museError(chunk.error.status || 502, chunk.error.message || "stream error");
    if (chunk.usage) usage = chunk.usage;
    const choice = chunk.choices?.[0];
    if (choice?.finish_reason) finishReason = choice.finish_reason;
    const delta = choice?.delta || {};
    if (typeof delta.content === "string" && delta.content) {
      sent += delta.content.length;
      if (onToken) onToken(delta.content);
    }
    for (const call of delta.tool_calls || []) {
      const index = Number.isInteger(call.index) ? call.index : toolCalls.size;
      const current = toolCalls.get(index) || { id: "", type: "function", function: { name: "", arguments: "" } };
      if (call.id) current.id = call.id;
      if (call.type) current.type = call.type;
      if (call.function?.name) current.function.name += call.function.name;
      if (call.function?.arguments) current.function.arguments += call.function.arguments;
      toolCalls.set(index, current);
    }
  };
  for await (const chunk of r.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) handle(line);
  }
  buffer += decoder.decode();
  if (buffer.trim()) handle(buffer);
  const calls = [...toolCalls.entries()].sort((a, b) => a[0] - b[0]).map(([, call]) => call);
  if (!sent && !calls.length) throw museError(502, "empty streaming response");
  return { text: "", toolCalls: calls, model: "muse:" + modelId, provider: "muse", usage, finishReason, task };
}
const isMuseModel = (model) => /^muse:/.test(String(model || ""));
const museModelName = (model) => String(model || "").replace(/^muse:/, "") || undefined;

const aiNotConfigured = () => Object.assign(new Error("Nexus AI is not configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY or GROQ_API_KEY in the Nexus 1 Render Environment. Search and the rest of Nexus still work."), { status: 503, statusCode: 503 });
function aiTaskHint(messages, hint) {
  const h = String(hint || "").toLowerCase();
  if (["fast", "standard", "smart"].includes(h)) return h;
  const last = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const t = typeof last === "string" ? last : "";
  if (/```|\b(code|function|debug|script|bug|error|python|javascript|sql|regex|algorithm|analyze|analyse|compare|explain why|step by step|plan|strategy|research)\b/i.test(t)) return "smart";
  if (t.length < 60) return "fast";
  return "standard";
}
async function aiChatRouted(messages, { model, task, maxTokens = 900, tools, toolChoice, temperature } = {}) {
  const requested = String(model || "");
  const t = aiTaskHint(messages, task);
  let lastErr;
  if (Array.isArray(tools) && tools.length && museConfigured() && (!requested || requested.startsWith("muse:"))) {
    try { return { ...(await museChatFull(messages, { model: museModelName(requested), task: t, maxTokens, tools, toolChoice, temperature })), task: t }; }
    catch (e) { lastErr = e; console.error("Muse tools fallback:", e.message); if (requested.startsWith("muse:")) throw e; }
  }
  if (geminiConfigured() && (!requested || requested.startsWith("gemini:"))) {
    try { return { ...(await geminiChatFull(messages, { model: requested.replace(/^gemini:/, "") || undefined, task: t, maxTokens })), task: t }; }
    catch (e) { lastErr = e; console.error("Gemini fallback:", e.message); if (requested.startsWith("gemini:")) throw e; }
  }
  if (openaiConfigured() && (!requested || requested.startsWith("openai:"))) {
    try { return { ...(await openaiChatFull(messages, { model: requested.replace(/^openai:/, "") || undefined, task: t, maxTokens })), task: t }; }
    catch (e) { lastErr = e; console.error("OpenAI fallback:", e.message); if (requested.startsWith("openai:")) throw e; }
  }
  if (museConfigured() && (!requested || requested.startsWith("muse:"))) {
    try { return { ...(await museChatFull(messages, { model: museModelName(requested), task: t, maxTokens, tools, toolChoice, temperature })), task: t }; }
    catch (e) { lastErr = e; console.error("Muse fallback:", e.message); if (requested.startsWith("muse:")) throw e; }
  }
  if (process.env.GROQ_API_KEY && !requested.startsWith("gemini:") && !requested.startsWith("openai:") && !requested.startsWith("muse:")) {
    try { return { text: await groqChat(messages, requested || null, maxTokens), model: requested || process.env.GROQ_MODEL || "openai/gpt-oss-20b", provider: "groq", task: t }; }
    catch (e) { lastErr = e; console.error("Groq fallback:", e.message); }
  }
  throw lastErr || aiNotConfigured();
}
async function aiChatText(messages, opts = {}) { return (await aiChatRouted(messages, opts)).text; }
async function groqStreamCallback(messages, { maxTokens = 700, onToken, onModel } = {}) {
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({ model, stream: true, temperature: 0.6, max_tokens: maxTokens, messages }),
      signal: controller.signal,
    });
    if (!response.ok || !response.body) throw Object.assign(new Error("Groq AI is temporarily unavailable."), { status: 502, statusCode: 502 });
    if (onModel) onModel(model, "standard");
    const decoder = new TextDecoder(); let buffer = "", sent = 0;
    const handle = (line) => {
      const trimmed = line.trim(); if (!trimmed.startsWith("data:")) return;
      const data = trimmed.slice(5).trim(); if (!data || data === "[DONE]") return;
      try { const content = JSON.parse(data).choices?.[0]?.delta?.content || ""; if (content) { sent += content.length; onToken(content); } } catch {}
    };
    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split("\n"); buffer = lines.pop() || "";
      for (const line of lines) handle(line);
    }
    if (buffer) handle(buffer);
    if (!sent) throw Object.assign(new Error("Groq AI returned an empty response."), { status: 502, statusCode: 502 });
    return { model, provider: "groq", task: "standard" };
  } finally { clearTimeout(timer); }
}
async function streamRoutedNexus1(messages, res, started, opts = {}) {
  const full = [{ role: "system", content: "You are Nexus AI, the assistant inside Nexus. Be clear and accurate." }, ...messages.slice(-12)];
  const requested = String(opts.model || "");
  const task = aiTaskHint(full, opts.task);
  const maxTokens = Math.max(64, Math.min(8192, Number(opts.maxTokens) || 700));
  if (!geminiConfigured() && !openaiConfigured() && !museConfigured() && !process.env.GROQ_API_KEY && !process.env.OLLAMA_URL) {
    sendJson(res, 503, { error: aiNotConfigured().message }); return;
  }
  let headersSent = false, sentAny = false, modelName = "";
  const ensureHeaders = () => {
    if (headersSent) return; headersSent = true;
    res.writeHead(200, { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" });
    if (modelName) res.write(`${JSON.stringify({ model: modelName, task })}\n`);
  };
  const onModel = (model) => { modelName = model; };
  const onToken = (content) => { ensureHeaders(); sentAny = true; res.write(`${JSON.stringify({ content, message: { content } })}\n`); };
  const attempts = [];
  if (Array.isArray(opts.tools) && opts.tools.length && museConfigured() && (!requested || requested.startsWith("muse:"))) attempts.push(() => museStream(full, { model: museModelName(requested), task, maxTokens, tools: opts.tools, toolChoice: opts.toolChoice, temperature: opts.temperature, onToken, onModel }));
  if (geminiConfigured() && (!requested || requested.startsWith("gemini:"))) attempts.push(() => geminiStream(full, { model: requested.replace(/^gemini:/, "") || undefined, task, maxTokens, onToken, onModel }));
  if (openaiConfigured() && (!requested || requested.startsWith("openai:"))) attempts.push(() => openaiStream(full, { model: requested.replace(/^openai:/, "") || undefined, task, maxTokens, onToken, onModel }));
  if (museConfigured() && (!requested || requested.startsWith("muse:")) && !(Array.isArray(opts.tools) && opts.tools.length)) attempts.push(() => museStream(full, { model: museModelName(requested), task, maxTokens, tools: opts.tools, toolChoice: opts.toolChoice, temperature: opts.temperature, onToken, onModel }));
  if (process.env.GROQ_API_KEY && !requested.startsWith("gemini:") && !requested.startsWith("openai:") && !requested.startsWith("muse:")) attempts.push(() => groqStreamCallback(full, { maxTokens, onToken, onModel }));
  let lastErr;
  for (const attempt of attempts) {
    try {
      const out = await attempt();
      ensureHeaders();
      res.write(`${JSON.stringify({ done: true, model: out.model || modelName, provider: out.provider || null, ...(out.toolCalls?.length ? { tool_calls: out.toolCalls } : {}), elapsedMs: Date.now() - started })}\n`);
      res.end(); return;
    } catch (e) {
      lastErr = e; console.error("Nexus AI stream fallback:", e.message);
      if (sentAny || requested.startsWith("gemini:") || requested.startsWith("openai:") || requested.startsWith("muse:")) break;
    }
  }
  if (!sentAny && !requested && process.env.OLLAMA_URL) { streamLocalModel(messages, res, started); return; }
  if (!headersSent) {
    const status = lastErr?.status || lastErr?.statusCode || 502;
    sendJson(res, status === 503 ? 503 : 502, { error: status === 503 ? lastErr.message : "Nexus AI is temporarily unavailable. Search and the rest of Nexus still work." });
  } else if (!res.writableEnded) {
    res.write(`${JSON.stringify({ error: "The AI response was interrupted. Please try again." })}\n`); res.end();
  }
}
function cleanAiMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-16).filter((m) => m && ["user", "assistant", "system"].includes(m.role) && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: clip(m.content, 12000) }));
}
function cleanRichAiMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-32).filter((m) => m && ["user", "assistant", "system", "developer", "tool"].includes(m.role))
    .map((m) => {
      const out = { role: m.role, content: typeof m.content === "string" ? clip(m.content, 50000) : Array.isArray(m.content) ? m.content.slice(0, 40) : "" };
      if (Array.isArray(m.tool_calls)) out.tool_calls = m.tool_calls.slice(0, 20);
      if (m.tool_call_id) out.tool_call_id = String(m.tool_call_id).slice(0, 200);
      if (m.name) out.name = String(m.name).slice(0, 128);
      return out;
    }).filter((m) => m.content || m.tool_calls?.length);
}
async function aiModelCatalogNexus1(refresh = false) {
  const configured = { gemini: geminiConfigured(), openai: openaiConfigured(), muse: museConfigured(), groq: !!process.env.GROQ_API_KEY };
  const [geminiResult, openaiResult, museResult] = await Promise.allSettled([
    configured.gemini ? geminiListModels(refresh) : Promise.resolve([]),
    configured.openai ? openaiListModels(refresh) : Promise.resolve([]),
    configured.muse ? museListModels(refresh) : Promise.resolve([]),
  ]);
  const group = (id, label, result) => {
    const models = result.status === "fulfilled" ? result.value.map((m) => {
      const capabilities = [...new Set(m.capabilities || [])];
      const chat = capabilities.includes("chat") && !(id === "gemini" && capabilities.some((c) => ["image", "audio", "video"].includes(c)));
      const displayName = m.displayName || m.id;
      const base = displayName && displayName !== m.id ? `${displayName} — ${m.id}` : m.id;
      return { id: `${id}:${m.id}`, provider: id, model: m.id, displayName, label: chat ? base : `${base} (${capabilities.join(", ") || "not chat in Nexus"})`, capabilities, chat };
    }).sort((a, b) => Number(b.chat) - Number(a.chat) || a.model.localeCompare(b.model, undefined, { numeric: true })) : [];
    return { id, label, configured: configured[id], models, error: !configured[id] ? `${label} is not configured.` : result.status === "rejected" ? result.reason.message : null, count: models.length, chatCount: models.filter((m) => m.chat).length };
  };
  const groqModels = configured.groq ? [{ id: "groq:" + (process.env.GROQ_MODEL || "openai/gpt-oss-20b"), provider: "groq", model: process.env.GROQ_MODEL || "openai/gpt-oss-20b", displayName: process.env.GROQ_MODEL || "openai/gpt-oss-20b", label: process.env.GROQ_MODEL || "openai/gpt-oss-20b", capabilities: ["chat"], chat: true }] : [];
  const groups = [
    { id: "default", label: "Default", configured: true, error: null, models: [{ id: "", provider: "default", model: "", displayName: "Default", label: "Default — Nexus AI auto", capabilities: ["chat"], chat: true }], count: 1, chatCount: 1 },
    group("gemini", "Gemini", geminiResult),
    group("openai", "OpenAI", openaiResult),
    group("muse", "Muse", museResult),
    { id: "groq", label: "Groq", configured: configured.groq, models: groqModels, error: configured.groq ? null : "Groq is not configured.", count: groqModels.length, chatCount: groqModels.length },
  ];
  return { signedIn: true, canSelect: true, configured, groups, counts: { total: groups.reduce((n, g) => n + g.models.length, 0), chat: groups.reduce((n, g) => n + g.models.filter((m) => m.chat).length, 0) } };
}
async function handleDeveloperAi(req, res, requestUrl) {
  const p = requestUrl.pathname;
  if (!p.startsWith("/api/v1/")) return false;
  if (!rateLimit(req, res, "developer-ai", 240, 60 * 1000)) return true;
  try {
    if (p === "/api/v1/models" && req.method === "GET") {
      let geminiModels = [], openaiModels = [], museModels = [], geminiError = null, openaiError = null, museError = null;
      if (geminiConfigured()) {
        try { geminiModels = (await geminiListModels(requestUrl.searchParams.get("refresh") === "1")).map((m) => ({ id: "gemini:" + m.id, provider: "gemini", displayName: m.displayName, description: m.description, capabilities: m.capabilities, methods: m.methods, inputTokenLimit: m.inputTokenLimit, outputTokenLimit: m.outputTokenLimit })); }
        catch (e) { geminiError = e.message; }
      }
      if (openaiConfigured()) {
        try { openaiModels = (await openaiListModels(requestUrl.searchParams.get("refresh") === "1")).map((m) => ({ id: "openai:" + m.id, provider: "openai", displayName: m.displayName, capabilities: m.capabilities, ownedBy: m.ownedBy })); }
        catch (e) { openaiError = e.message; }
      }
      if (museConfigured()) {
        try { museModels = (await museListModels(requestUrl.searchParams.get("refresh") === "1")).map((m) => ({ id: "muse:" + m.id, provider: "muse", displayName: m.displayName, capabilities: m.capabilities, ownedBy: m.ownedBy, created: m.created })); }
        catch (e) { museError = e.message; }
      }
      sendJson(res, 200, { object: "list", sessionAuthenticated: true, geminiConfigured: geminiConfigured(), openaiConfigured: openaiConfigured(), museConfigured: museConfigured(), groqConfigured: !!process.env.GROQ_API_KEY,
        setup: { geminiVariable: "GEMINI_API_KEY", geminiFallbackVariable: "GOOGLE_GENERATIVE_AI_API_KEY", openaiVariable: "OPENAI_API_KEY", museVariable: "MODEL_API_KEY", museAliasVariable: "MUSE_API_KEY" },
        ...(geminiError ? { geminiError } : {}), ...(openaiError ? { openaiError } : {}), ...(museError ? { museError } : {}),
        models: [{ id: "auto", provider: "nexus", description: "Gemini, then OpenAI, then Muse, then Groq fallback" }, ...geminiModels, ...openaiModels, ...museModels] });
      return true;
    }
    if (p === "/api/v1/chat" && req.method === "POST") {
      const body = await readJson(req, 200000);
      let messages = (Array.isArray(body.tools) && body.tools.length) || /^muse:/.test(String(body.model || "")) ? cleanRichAiMessages(body.messages) : cleanAiMessages(body.messages);
      if (!messages.length && typeof body.message === "string" && body.message.trim()) messages = [{ role: "user", content: clip(body.message, 12000) }];
      if (!messages.length) { sendJson(res, 400, { error: "Send {\"message\":\"...\"} or {\"messages\":[{\"role\":\"user\",\"content\":\"...\"}]}." }); return true; }
      const full = [{ role: "system", content: "You are Nexus AI, the assistant inside Nexus. Be clear, accurate and concise." }, ...messages];
      const requestedModel = typeof body.model === "string" && /^(gemini|openai|muse):/.test(body.model) ? clip(body.model, 160) : undefined;
      const maxTokens = Math.min(8192, Math.max(64, Number(body.max_tokens || body.maxTokens) || 900));
      if (body.stream) {
        // Reuse the signed-in Nexus AI NDJSON streamer (same format as /api/ai).
        await streamRoutedNexus1(messages, res, Date.now(), { model: requestedModel, task: body.task, maxTokens, tools: body.tools, toolChoice: body.tool_choice ?? body.toolChoice, temperature: body.temperature });
        return true;
      }
      const out = await aiChatRouted(full, { model: requestedModel, task: body.task, maxTokens, tools: body.tools, toolChoice: body.tool_choice ?? body.toolChoice, temperature: body.temperature });
      audit(req, "developer-ai-chat", out.provider || "");
      sendJson(res, 200, { model: out.model, provider: out.provider || null, task: out.task, answer: out.text, text: out.text, ...(out.toolCalls?.length ? { tool_calls: out.toolCalls } : {}), usage: out.usage || null, finishReason: out.finishReason || null });
      return true;
    }
    if (["/api/v1/embeddings", "/api/v1/images", "/api/v1/audio/speech", "/api/v1/audio/transcriptions", "/api/v1/videos", "/api/v1/videos/status", "/api/v1/videos/download"].includes(p)) {
      if (p === "/api/v1/videos/status" && req.method === "GET") {
        const op = requestUrl.searchParams.get("operation") || "";
        const out = op.startsWith("openai:") ? await openaiVideoStatus(op) : await geminiVideoStatus(op);
        delete out._uri; delete out._openaiId; sendJson(res, 200, out); return true;
      }
      if (p === "/api/v1/videos/download" && req.method === "GET") {
        const op = requestUrl.searchParams.get("operation") || "";
        const out = op.startsWith("openai:") ? await openaiVideoStatus(op) : await geminiVideoStatus(op);
        if (!out.done || (!out._uri && !out._openaiId)) { sendJson(res, 409, { error: out.error || "Video is not ready yet.", status: out.status }); return true; }
        const vr = out._openaiId
          ? await openaiFetch("/videos/" + encodeURIComponent(out._openaiId) + "/content", { timeout: 120000 })
          : await fetch(out._uri, { headers: { "x-goog-api-key": geminiKey() }, signal: AbortSignal.timeout(120000) });
        if (!vr.ok || !vr.body) throw Object.assign(new Error("Video download failed."), { status: 502, statusCode: 502 });
        res.writeHead(200, { "Content-Type": vr.headers.get("content-type") || "video/mp4", "Content-Disposition": "attachment; filename=nexus-video.mp4", "Cache-Control": "no-store" });
        for await (const chunk of vr.body) res.write(chunk);
        res.end(); return true;
      }
      if (req.method !== "POST") { sendJson(res, 405, { error: "Use POST for this endpoint." }); return true; }
      if (!geminiConfigured() && !openaiConfigured()) { sendJson(res, 503, { error: "No Gemini/OpenAI key configured. Add GEMINI_API_KEY or OPENAI_API_KEY in the Nexus 1 Render Environment." }); return true; }
      const body = await readJson(req, 12 * 1024 * 1024);
      const rawModel = String(body.model || "");
      const provider = rawModel.startsWith("openai:") || body.provider === "openai" ? "openai"
        : rawModel.startsWith("gemini:") || body.provider === "gemini" ? "gemini"
        : geminiConfigured() ? "gemini" : "openai";
      const requested = rawModel.replace(/^(gemini|openai):/, "") || undefined;
      let out;
      if (p === "/api/v1/embeddings") out = provider === "openai"
        ? await openaiEmbeddings(body.input ?? body.inputs ?? body.text, { model: requested, dimensions: body.dimensions })
        : await geminiEmbeddings(body.input ?? body.inputs ?? body.text, { model: requested, taskType: body.task_type || body.taskType, dimensions: body.dimensions });
      else if (p === "/api/v1/images") {
        if (!String(body.prompt || "").trim()) { sendJson(res, 400, { error: "Send a prompt." }); return true; }
        out = provider === "openai"
          ? await openaiImage({ prompt: body.prompt, image: body.image, images: body.images, model: requested, size: body.size })
          : await geminiImage({ prompt: body.prompt, image: body.image, images: body.images, model: requested, aspectRatio: body.aspect_ratio || body.aspectRatio, imageSize: body.image_size || body.imageSize });
      } else if (p === "/api/v1/audio/speech") {
        if (!String(body.input || body.text || "").trim()) { sendJson(res, 400, { error: "Send input text." }); return true; }
        out = provider === "openai"
          ? await openaiSpeech({ input: body.input || body.text, voice: body.voice || "alloy", model: requested })
          : await geminiSpeech({ input: body.input || body.text, voice: body.voice || "Kore", model: requested });
      } else if (p === "/api/v1/audio/transcriptions") {
        if (!body.audio) { sendJson(res, 400, { error: "Send audio as a data URL." }); return true; }
        if (!openaiConfigured()) { sendJson(res, 503, { error: "Transcription here needs OPENAI_API_KEY. Groq transcription remains in Tools." }); return true; }
        out = await openaiTranscribe({ audio: body.audio, mime: body.mime || "audio/webm", model: provider === "openai" ? requested : undefined });
      } else if (p === "/api/v1/videos") {
        if (!String(body.prompt || "").trim()) { sendJson(res, 400, { error: "Send a prompt." }); return true; }
        out = provider === "openai"
          ? await openaiVideoStart({ prompt: body.prompt, model: requested, size: body.size, seconds: body.seconds || body.duration_seconds })
          : await geminiVideoStart({ prompt: body.prompt, image: body.image, model: requested, aspectRatio: body.aspect_ratio || body.aspectRatio, durationSeconds: body.duration_seconds || body.durationSeconds, resolution: body.resolution });
        out.statusPath = "/api/v1/videos/status?operation=" + encodeURIComponent(out.operation);
      }
      audit(req, "developer-ai", p.replace("/api/v1/", ""));
      sendJson(res, 200, out); return true;
    }
    sendJson(res, 404, { error: "Not found. Endpoints: GET /api/v1/models, POST /api/v1/chat, POST /api/v1/embeddings, POST /api/v1/images, POST /api/v1/audio/speech, POST /api/v1/audio/transcriptions, POST /api/v1/videos." });
    return true;
  } catch (error) {
    if (!res.headersSent) sendJson(res, error.status || error.statusCode || 502, { error: error.message || "Nexus AI request failed." });
    else if (!res.writableEnded) res.end();
    return true;
  }
}
const NexusEmbed = require("./public/embed.js");
const net = require("net");
function isPrivateIp2(ip){return isPrivateIp(ip)||/^(0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|192\.0\.|198\.51\.100\.|203\.0\.113\.|2(2[4-9]|3\d|4\d|5[0-5])\.)/.test(ip)||/::ffff:(10\.|127\.|192\.168\.)/i.test(ip);}
const dnsCache = new Map();
async function assertPublicUrl(raw) {
  const normalized = NexusEmbed.normalize(raw);
  if (!normalized) throw new Error("That does not look like a complete website address. Try something like youtube.com.");
  const u = new URL(normalized);
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http/https URLs.");
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Blocked local address.");
  if (net.isIP(host)) { if (isPrivateIp2(host)) throw new Error("Blocked private address."); return u; }
  const cached = dnsCache.get(host);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return u;
  const records = await Promise.race([dns.lookup(host, { all: true }),
    new Promise((_, rej) => setTimeout(() => rej(new Error("That site took too long to answer.")), 2500))]);
  dnsCache.set(host, { at: Date.now() });
  if (dnsCache.size > 500) dnsCache.delete(dnsCache.keys().next().value);
  if (!records.length || records.some((r) => isPrivateIp2(r.address))) throw new Error("Blocked private address.");
  return u;
}

const readerCache = new Map();
async function fetchPublicPage(rawUrl, { timeout = 6000, limit = 800 * 1024 } = {}) {
  const deadline = Date.now() + timeout;
  let current = NexusEmbed.normalize(rawUrl);
  if (!current) throw new Error("That does not look like a complete website address. Try something like youtube.com.");
  for (let hop = 0; hop <= 5; hop++) {
    const u = await assertPublicUrl(current); // throws on private/local/non-http
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("That site took too long to answer.");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), remaining);
    let r;
    try {
      r = await fetch(u.toString(), {
        signal: ctrl.signal, redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36 NexusViewer/2.0", "Accept": "text/html,application/xhtml+xml,text/plain;q=0.8", "Accept-Language": "en-US,en;q=0.9", "Accept-Encoding": "gzip, deflate, br" },
      });
    } catch (e) { clearTimeout(t); throw e; }
    if ([301, 302, 303, 307, 308].includes(r.status)) {
      clearTimeout(t); try { await r.body?.cancel(); } catch {}
      const loc = r.headers.get("location");
      if (!loc) throw new Error("Redirect without a destination.");
      current = new URL(loc, u).toString();
      continue;
    }
    const ctype = String(r.headers.get("content-type") || "");
    if (ctype && !/text\/html|application\/xhtml|text\/plain|xml/i.test(ctype)) {
      clearTimeout(t); try { await r.body?.cancel(); } catch {}
      return { status: r.status, finalUrl: u.toString(), contentType: ctype,
        xFrameOptions: String(r.headers.get("x-frame-options") || ""),
        csp: String(r.headers.get("content-security-policy") || ""), text: "", truncated: false };
    }
    const chunks = []; let total = 0, truncated = false;
    try {
    if (r.body) {
      const reader = r.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > limit) { chunks.push(value.slice(0, value.length - (total - limit))); truncated = true; try { await reader.cancel(); } catch {} break; }
        chunks.push(value);
      }
    }
    } finally { clearTimeout(t); }
    const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
    return {
      status: r.status, finalUrl: u.toString(),
      contentType: String(r.headers.get("content-type") || ""),
      xFrameOptions: String(r.headers.get("x-frame-options") || ""),
      csp: String(r.headers.get("content-security-policy") || ""),
      text: buf.toString("utf8"),
      truncated,
    };
  }
  throw new Error("Too many redirects.");
}
function framingAllowed(page) {
  const xfo = page.xFrameOptions.toLowerCase();
  if (xfo.includes("deny") || xfo.includes("sameorigin")) return false;
  const fa = page.csp.toLowerCase().match(/frame-ancestors([^;]*)/);
  if (fa && !fa[1].includes("*")) return false; // 'self'/'none'/specific hosts block Nexus
  return true;
}
const READER_SPAM = /^(terms( of service| & conditions)?|privacy( policy)?|about( us)?|press|copyright|contact( us)?|creators?|advertise|developers?|policy & safety|how \w+ works|test new features|sign in|sign up|log in|subscribe|search settings|advanced search|history|preferences|cookie(s| policy| settings)?|settings|help( center)?|faq|sitemap|accessibility|do not sell.*|your privacy choices|©.*|all rights reserved.*)$/i;
function metaContent(clean, names) {
  for (const name of names) {
    const re1 = new RegExp("<meta[^>]+(?:name|property)=[\"']" + name + "[\"'][^>]+content=[\"']([^\"']*)[\"']", "i");
    const re2 = new RegExp("<meta[^>]+content=[\"']([^\"']*)[\"'][^>]+(?:name|property)=[\"']" + name + "[\"']", "i");
    const m = clean.match(re1) || clean.match(re2);
    if (m && decodeHtml(m[1]).trim()) return decodeHtml(m[1]).trim();
  }
  return "";
}
function extractReader(html, baseUrl) {
  const clean = String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ").replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const title = stripTags((clean.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "")
    .replace(/\s*[-|–—]\s*(YouTube|Google|Facebook|Instagram|X|Twitter)\s*$/i, "").trim();
  const description = metaContent(clean, ["description", "og:description", "twitter:description"]);
  const siteName = metaContent(clean, ["og:site_name", "application-name"]);
  const heroRaw = metaContent(clean, ["og:image", "twitter:image", "twitter:image:src"]);
  let heroImage = "";
  try { const h = heroRaw ? new URL(heroRaw, baseUrl) : null; if (!h) throw 0; if (/^https?:$/.test(h.protocol)) heroImage = h.toString(); } catch {}
  const videoRaw = metaContent(clean, ["og:video:url", "og:video:secure_url", "twitter:player"]);
  let videoEmbed = null;
  try { if (videoRaw) videoEmbed = NexusEmbed.resolve(new URL(videoRaw, baseUrl).toString()); } catch {}
  // Drop page chrome (nav/header/footer/aside/forms) so footer link spam
  // like Terms/Privacy/About never reaches the reader.
  const body = clean
    .replace(/<(header|footer|nav|aside|form|button|select|textarea)[\s\S]*?<\/\1>/gi, " ");
  const main = (body.match(/<(?:article|main)[^>]*>([\s\S]*?)<\/(?:article|main)>/i) || [])[1] || body;
  const blocks = [];
  const seenText = new Set([title.toLowerCase(), description.toLowerCase()].filter(Boolean));
  for (const m of main.matchAll(/<(h1|h2|h3|p|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const kind = m[1].toLowerCase();
    const text = stripTags(m[2]);
    if (text.length < (kind.startsWith("h") ? 3 : kind === "li" ? 60 : 40)) continue;
    if (READER_SPAM.test(text)) continue;
    if (/^(cookie|we use cookies|accept all|subscribe to|sign in to|log in to|enable javascript|please enable|advertisement)\b/i.test(text)) continue;
    const key = text.toLowerCase();
    if (seenText.has(key)) continue;
    seenText.add(key);
    blocks.push({ kind, text: clip(text, 1200) });
    if (blocks.length >= 60) break;
  }
  const images = [];
  for (const m of main.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)) {
    try {
      const src = new URL(decodeHtml(m[1]), baseUrl);
      if (!/^https?:$/.test(src.protocol)) continue;
      if (src.toString() === heroImage) continue;
      if (/(sprite|icon|logo|pixel|tracking|avatar|badge|button)/i.test(src.pathname)) continue;
      const alt = decodeHtml((m[0].match(/alt=["']([^"']*)["']/i) || [])[1] || "");
      if (!images.some((i) => i.src === src.toString())) images.push({ src: src.toString(), alt: clip(alt, 160) });
      if (images.length >= 8) break;
    } catch {}
  }
  const links = [];
  for (const m of main.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const href = new URL(decodeHtml(m[1]), baseUrl);
      if (!/^https?:$/.test(href.protocol)) continue;
      const text = stripTags(m[2]);
      if (text.length < 12 || READER_SPAM.test(text)) continue;
      if (/\/(terms|privacy|cookies?|about|press|copyright|contact|advertis\w*|developers?|login|signin|signup|subscribe|preferences|advanced_search|history|settings|intl)(\/|$|\?)/i.test(href.pathname)) continue;
      if (href.pathname === "/" && href.hostname === new URL(baseUrl).hostname) continue;
      if (/footer|housepromo/i.test(href.search)) continue;
      if (links.some((l) => l.url === href.toString())) continue;
      links.push({ url: href.toString(), text: clip(text, 120) });
      if (links.length >= 12) break;
    } catch {}
  }
  return { title, description, siteName, heroImage, videoEmbed, blocks, images, links };
}
const readerInflight = new Map();
async function readerFor(rawUrl) {
  const key = NexusEmbed.normalize(rawUrl);
  if (!key) throw new Error("That does not look like a complete website address. Try something like youtube.com.");
  const hit = readerCache.get(key);
  if (hit && Date.now() - hit.at < (hit.error ? 60 * 1000 : 30 * 60 * 1000)) {
    if (hit.error) throw hit.error;
    return hit.data;
  }
  if (readerInflight.has(key)) return readerInflight.get(key);
  const job = (async () => {
    const embed = NexusEmbed.resolve(key);
    if (embed) {
      // Official embed is instant: never wait on fetching the watch page.
      const data = { url: key, finalUrl: key, framable: true, embed,
        reader: { title: "", description: "", siteName: embed.label, heroImage: embed.thumbnail || "", videoEmbed: embed, blocks: [], images: [], links: [] },
        note: "" };
      readerCache.set(key, { at: Date.now(), data });
      return data;
    }
    let page;
    try { page = await fetchPublicPage(key, { timeout: 6000, limit: 800 * 1024 }); }
    catch (err) {
      const friendly = new Error(NexusEmbed.friendlyError(err));
      readerCache.set(key, { at: Date.now(), error: friendly });
      throw friendly;
    }
    const framable = framingAllowed(page);
    let data;
    if (!/text\/html|application\/xhtml|text\/plain/i.test(page.contentType)) {
      data = { url: key, finalUrl: page.finalUrl, framable, embed: null, reader: null,
        note: "This link is not a readable web page, so Nexus shows it live if it can." };
    } else {
      const reader = extractReader(page.text, page.finalUrl);
      data = { url: key, finalUrl: page.finalUrl, framable, embed: reader.videoEmbed || null, reader, note: "" };
    }
    readerCache.set(key, { at: Date.now(), data });
    if (readerCache.size > 200) readerCache.delete(readerCache.keys().next().value);
    return data;
  })();
  readerInflight.set(key, job);
  try { return await job; } finally { readerInflight.delete(key); }
}

function safeWorkspaceName(name) { const base = path.basename(String(name || "").trim()); if (!/^[A-Za-z0-9._-]{1,80}$/.test(base) || base.startsWith(".")) throw Object.assign(new Error("Use a simple filename with letters, numbers, dot, dash, or underscore."), { statusCode: 400 }); if (!/\.(js|mjs|json|txt|md|html|css|csv|py|ps1)$/i.test(base)) throw Object.assign(new Error("Allowed extensions: js, mjs, json, txt, md, html, css, csv, py, ps1."), { statusCode: 400 }); return base; }
function parseCsv(text) { const rows = []; let row = [], cell = "", quoted = false; for (let i = 0; i < text.length && rows.length < 1000; i++) { const c = text[i]; if (quoted) { if (c === '"' && text[i+1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; } else if (c === '"') quoted = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else cell += c; } if (cell || row.length) { row.push(cell); rows.push(row); } return rows; }
function analyzeFile(name, content) { const ext = path.extname(name).toLowerCase(); const lines = content.split(/\r?\n/); const base = { name, bytes: Buffer.byteLength(content), characters: content.length, lines: lines.length, words: (content.match(/\S+/g) || []).length }; if (ext === ".csv") { const rows = parseCsv(content); const headers = rows[0] || []; const numeric = {}; headers.forEach((h, i) => { const nums = rows.slice(1).map(r => Number(r[i])).filter(Number.isFinite); if (nums.length) numeric[h] = { count: nums.length, min: Math.min(...nums), max: Math.max(...nums), average: nums.reduce((a,b)=>a+b,0)/nums.length }; }); return { ...base, type: "csv", rows: rows.length, columns: headers, numeric, preview: rows.slice(0, 11) }; } if (ext === ".json") { const parsed = JSON.parse(content); return { ...base, type: "json", topLevel: Array.isArray(parsed) ? "array" : typeof parsed, items: Array.isArray(parsed) ? parsed.length : Object.keys(parsed || {}).length, keys: parsed && typeof parsed === "object" ? Object.keys(parsed).slice(0, 50) : [], preview: [] }; } return { ...base, type: ext === ".md" ? "markdown" : "text", headings: lines.filter(l => /^#{1,6}\s/.test(l)).slice(0, 50), preview: lines.slice(0, 20).map(l => [l]) }; }
async function handleTools(req, res, requestUrl, session) {
  const p = requestUrl.pathname;
  if (p === "/api/tools/status") { sendJson(res, 200, { signedIn: !!session, admin: isAdmin(req), ...featureStatus() }); return true; }
  if (p === "/api/admin/login") { if (req.method !== "POST") { sendJson(res, 405, { error: "Use POST." }); return true; } if (!rateLimit(req, res, "admin-login", 10, 15*60*1000)) return true; if (!adminConfigured) { sendJson(res, 503, { error: "Admin tools are disabled. Set NEXUS_ADMIN_PASSWORD (12+ characters) in the host environment and redeploy." }); return true; } const body = await readAuthBody(req).catch(() => ({})); if (!secretMatches(body.password, adminPassword)) { audit(req, "admin-login-failed"); sendJson(res, 401, { error: "Admin password is incorrect." }); return true; } setAdminCookie(req, res, signPayload({ role: "admin", expiresAt: Date.now() + 8*60*60*1000 }), 8*60*60); audit(req, "admin-login"); sendJson(res, 200, { ok: true }); return true; }
  if (p.startsWith("/api/companion/")) {
    if (!companionConfigured) { sendJson(res, 503, { error: "Companion is disabled. Set NEXUS_COMPANION_TOKEN (16+ characters) on the host." }); return true; }
    if (!secretMatches(req.headers["x-nexus-companion-token"], companionToken)) { sendJson(res, 401, { error: "Companion token is incorrect." }); return true; }
    companionLastSeen = Date.now();
    if (p === "/api/companion/poll" && req.method === "GET") { const ready = companionCommands.filter(c => c.status === "queued"); ready.forEach(c => { c.status = "delivered"; c.deliveredAt = new Date().toISOString(); }); sendJson(res, 200, { commands: ready }); return true; }
    if (p === "/api/companion/result" && req.method === "POST") { const body = await readJson(req, 12*1024*1024); const cmd = companionCommands.find(c => c.id === body.id); if (!cmd) { sendJson(res, 404, { error: "Command not found." }); return true; } cmd.status = body.status === "error" ? "error" : "done"; cmd.output = String(body.output || "").slice(0, 20000); if (typeof body.screenshot === "string" && body.screenshot.startsWith("data:image/") && body.screenshot.length < 10*1024*1024) cmd.screenshot = body.screenshot; cmd.finishedAt = new Date().toISOString(); audit(req, "companion-result", cmd.type + ":" + cmd.status); sendJson(res, 200, { ok: true }); return true; }
    sendJson(res, 404, { error: "Not found" }); return true;
  }
  if (p === "/api/admin/gemini/models" || p === "/api/admin/openai/models" || p === "/api/admin/muse/models") {
    if (req.method !== "GET") { sendJson(res, 405, { error: "Use GET." }); return true; }
    if (!requireAdmin(req, res)) return true;
    const provider = p.includes("/gemini/") ? "gemini" : p.includes("/muse/") ? "muse" : "openai";
    if (provider === "gemini" && !geminiConfigured()) { sendJson(res, 503, { error: "Gemini is not configured. Add GEMINI_API_KEY in the Nexus 1 Render Environment.", variable: "GEMINI_API_KEY", fallbackVariable: "GOOGLE_GENERATIVE_AI_API_KEY", geminiConfigured: false, models: [] }); return true; }
    if (provider === "openai" && !openaiConfigured()) { sendJson(res, 503, { error: "OpenAI is not configured. Add OPENAI_API_KEY in the Nexus 1 Render Environment.", variable: "OPENAI_API_KEY", openaiConfigured: false, models: [] }); return true; }
    if (provider === "muse" && !museConfigured()) { sendJson(res, 503, { error: "Muse is not configured. Add MODEL_API_KEY in the Nexus 1 Render Environment.", variable: "MODEL_API_KEY", aliasVariable: "MUSE_API_KEY", museConfigured: false, models: [] }); return true; }
    try {
      const refresh = requestUrl.searchParams.get("refresh") === "1";
      const models = provider === "gemini" ? await geminiListModels(refresh) : provider === "muse" ? await museListModels(refresh) : await openaiListModels(refresh);
      sendJson(res, 200, provider === "gemini"
        ? { geminiConfigured: true, variable: "GEMINI_API_KEY", fallbackVariable: "GOOGLE_GENERATIVE_AI_API_KEY", count: models.length, models }
        : provider === "muse"
          ? { museConfigured: true, variable: "MODEL_API_KEY", aliasVariable: "MUSE_API_KEY", count: models.length, models }
          : { openaiConfigured: true, variable: "OPENAI_API_KEY", count: models.length, models });
    } catch (e) {
      sendJson(res, e.status || e.statusCode || 502, provider === "gemini"
        ? { error: e.message, geminiConfigured: true, variable: "GEMINI_API_KEY", models: [] }
        : provider === "muse"
          ? { error: e.message, museConfigured: true, variable: "MODEL_API_KEY", models: [] }
          : { error: e.message, openaiConfigured: true, variable: "OPENAI_API_KEY", models: [] });
    }
    return true;
  }
  if (!p.startsWith("/api/tools/")) return false;
  if (!requireAdmin(req, res)) return true;
  if (!rateLimit(req, res, "tools", 240, 60*1000)) return true;
  try {
    if (p === "/api/tools/research" && req.method === "POST") { const { query } = await readJson(req, 8192); const q = String(query || "").trim().slice(0, 300); if (!q) throw Object.assign(new Error("Enter a research question."), { statusCode: 400 }); const results = (await search(q, 1, "web")).slice(0, 6); const sources = []; for (const r of results.slice(0, 4)) { let text = ""; try { text = await fetchPageText(r.url); } catch {} sources.push({ ...r, text }); } let answer; try { answer = await aiChatText([{ role: "user", content: `Answer this research question using only these sources. Cite source numbers like [1]. Question: ${q}\n\n` + sources.map((s,i)=>`[${i+1}] ${s.title} ${s.url}\n${s.snippet}\n${s.text.slice(0,2500)}`).join("\n\n") }]); } catch (e) { answer = "AI synthesis unavailable: " + e.message + "\n\nSources are listed below."; } audit(req, "research", q); sendJson(res, 200, { answer, sources: sources.map(({text, ...s}) => s) }); return true; }
    if (p === "/api/tools/code/list") { ensureDataDirs(); sendJson(res, 200, { files: fs.readdirSync(workspaceDir).filter(f => !f.startsWith(".")).slice(0, 200), ephemeral: true }); return true; }
    if (p.startsWith("/api/tools/code/") && req.method === "POST") { const body = await readJson(req, 600000); const name = safeWorkspaceName(body.name || "main.js"); const file = path.join(workspaceDir, name); ensureDataDirs();
      if (p.endsWith("/read")) { sendJson(res, 200, { name, content: fs.readFileSync(file, "utf8").slice(0, 512000) }); return true; }
      if (p.endsWith("/save")) { const content = String(body.content || ""); if (Buffer.byteLength(content) > 512000) throw Object.assign(new Error("File too large. Limit is 512 KB."), { statusCode: 413 }); fs.writeFileSync(file, content); audit(req, "code-save", name); sendJson(res, 200, { ok: true, name }); return true; }
      if (p.endsWith("/delete")) { fs.rmSync(file, { force: true }); audit(req, "code-delete", name); sendJson(res, 200, { ok: true }); return true; }
      if (p.endsWith("/run")) { if (!/\.(js|mjs)$/i.test(name)) throw Object.assign(new Error("Only JavaScript files can be run."), { statusCode: 400 }); const content = String(body.content || ""); if (Buffer.byteLength(content) > 262144) throw Object.assign(new Error("Code too large."), { statusCode: 413 }); fs.writeFileSync(file, content); const started = Date.now(); const result = await new Promise(resolve => { const child = spawn(process.execPath, [file], { cwd: workspaceDir, env: { PATH: process.env.PATH || "" }, timeout: 5000 }); let stdout = "", stderr = ""; child.stdout.on("data", d => { stdout = (stdout + d).slice(0, 20000); }); child.stderr.on("data", d => { stderr = (stderr + d).slice(0, 20000); }); child.on("error", e => resolve({ exitCode: -1, stdout, stderr: stderr + e.message })); child.on("close", code => resolve({ exitCode: code, stdout, stderr })); }); audit(req, "code-run", name); sendJson(res, 200, { ...result, elapsedMs: Date.now() - started }); return true; }
    }
    if (p === "/api/tools/image" && req.method === "POST") { const { prompt } = await readJson(req, 8192); const text = String(prompt || "").trim().slice(0, 500); if (!text) throw Object.assign(new Error("Describe the image."), { statusCode: 400 });
      if (geminiConfigured() || openaiConfigured()) {
        let providerErr;
        if (geminiConfigured()) { try { const out = await geminiImage({ prompt: text }); audit(req, "image-generate", "gemini"); sendJson(res, 200, { dataUrl: out.images[0].dataUrl, model: out.model, provider: "gemini" }); return true; } catch (e) { providerErr = e; console.error("Gemini image fallback:", e.message); } }
        if (openaiConfigured()) { try { const out = await openaiImage({ prompt: text }); audit(req, "image-generate", "openai"); sendJson(res, 200, { dataUrl: out.images[0].dataUrl, model: out.model, provider: "openai" }); return true; } catch (e) { providerErr = e; console.error("OpenAI image fallback:", e.message); } }
        console.error("Image provider fallback to free provider:", providerErr?.message || "unavailable");
      }
      const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 90000); try { const r = await fetch("https://image.pollinations.ai/prompt/" + encodeURIComponent(text) + "?width=1024&height=1024&nologo=true", { signal: controller.signal }); if (!r.ok) throw new Error("provider " + r.status); const type = r.headers.get("content-type") || ""; if (!type.startsWith("image/")) throw new Error("provider did not return an image"); const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 8*1024*1024) throw new Error("image too large"); audit(req, "image-generate"); sendJson(res, 200, { dataUrl: `data:${type.split(";")[0]};base64,${buf.toString("base64")}` }); } catch (e) { sendJson(res, 502, { error: "Free image provider is unavailable or slow right now. Try again later. (" + e.message + ")" }); } finally { clearTimeout(timer); } return true; }
    if (p === "/api/tools/transcribe" && req.method === "POST") { if (!openaiConfigured() && !process.env.GROQ_API_KEY) { sendJson(res, 503, { error: "Transcription needs OPENAI_API_KEY or GROQ_API_KEY in the Nexus 1 Render Environment." }); return true; } const { dataUrl } = await readJson(req, 12*1024*1024); const m = String(dataUrl || "").match(/^data:([^;]+);base64,(.+)$/); if (!m) throw Object.assign(new Error("Invalid audio data."), { statusCode: 400 }); const buf = Buffer.from(m[2], "base64"); if (buf.length > 8*1024*1024) throw Object.assign(new Error("Audio too large. Limit is 8 MB."), { statusCode: 413 });
      if (openaiConfigured()) { try { const out = await openaiTranscribe({ audio: dataUrl, mime: m[1] }); audit(req, "transcribe", "openai"); sendJson(res, 200, { text: out.text || "", model: out.model, provider: "openai" }); return true; } catch (e) { console.error("OpenAI transcription fallback:", e.message); if (!process.env.GROQ_API_KEY) { sendJson(res, e.status || e.statusCode || 502, { error: e.message }); return true; } } }
      const form = new FormData(); form.append("file", new Blob([buf], { type: m[1] }), "recording.webm"); form.append("model", process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo"); const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: form }); const d = await r.json().catch(() => ({})); if (!r.ok) { sendJson(res, 502, { error: "Transcription provider is temporarily unavailable." }); return true; } audit(req, "transcribe"); sendJson(res, 200, { text: d.text || "" }); return true; }
    if (p === "/api/tools/vision" && req.method === "POST") { const body = await readJson(req, 12*1024*1024); if (!geminiConfigured() && !openaiConfigured() && !museConfigured() && !process.env.GROQ_VISION_MODEL) { sendJson(res, 200, { answer: "Vision AI is not configured. Add GEMINI_API_KEY, OPENAI_API_KEY or MODEL_API_KEY in the Nexus 1 Render Environment (or set GROQ_VISION_MODEL) to enable AI image analysis. Basic size/color analysis above still works." }); return true; } const dataUrl = String(body.dataUrl || ""); if (!dataUrl.startsWith("data:image/") || dataUrl.length > 10*1024*1024) throw Object.assign(new Error("Invalid or too-large image."), { statusCode: 400 }); const visionMessages = [{ role: "user", content: [{ type: "text", text: String(body.question || "Describe this image.").slice(0, 1000) }, { type: "image_url", image_url: { url: dataUrl } }] }]; const answer = (geminiConfigured() || openaiConfigured() || museConfigured()) ? await aiChatText(visionMessages, { maxTokens: 900 }) : await groqChat(visionMessages, process.env.GROQ_VISION_MODEL, 900); audit(req, "vision"); sendJson(res, 200, { answer }); return true; }
    if (p === "/api/tools/planning" && req.method === "GET") { sendJson(res, 200, planning); return true; }
    if (p === "/api/tools/planning/task" && req.method === "POST") { const b = await readJson(req, 8192); if (b.action === "delete") planning.tasks = planning.tasks.filter(t => t.id !== b.id); else if (b.action === "toggle") { const t = planning.tasks.find(t => t.id === b.id); if (t) t.done = !t.done; } else { const title = String(b.title || "").trim().slice(0, 300); if (!title) throw Object.assign(new Error("Enter a task."), { statusCode: 400 }); planning.tasks.push({ id: crypto.randomUUID(), title, due: b.due || null, done: false, createdAt: new Date().toISOString() }); } planning.tasks = planning.tasks.slice(-500); saveJson(planningFile, planning); audit(req, "planning-task"); sendJson(res, 200, planning); return true; }
    if (p === "/api/tools/planning/note" && req.method === "POST") { const b = await readJson(req, 65536); if (b.action === "delete") planning.notes = planning.notes.filter(n => n.id !== b.id); else planning.notes.push({ id: crypto.randomUUID(), title: String(b.title || "Note").slice(0, 200), text: String(b.text || "").slice(0, 20000), createdAt: new Date().toISOString() }); planning.notes = planning.notes.slice(-200); saveJson(planningFile, planning); audit(req, "planning-note"); sendJson(res, 200, planning); return true; }
    if (p === "/api/tools/file/analyze" && req.method === "POST") { const b = await readJson(req, 700000); const name = path.basename(String(b.name || "file.txt")); const content = String(b.content || ""); if (Buffer.byteLength(content) > 524288) throw Object.assign(new Error("File too large. Limit is 512 KB."), { statusCode: 413 }); if (!/\.(txt|md|csv|json)$/i.test(name)) throw Object.assign(new Error("Only txt, md, csv, and json files are supported."), { statusCode: 400 }); audit(req, "file-analyze", name); sendJson(res, 200, analyzeFile(name, content)); return true; }
    if (p === "/api/tools/companion/download" && req.method === "GET") { const file = path.join(__dirname, "nexus-companion.ps1"); res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": "attachment; filename=nexus-companion.ps1", "Cache-Control": "no-store" }); res.end(fs.readFileSync(file)); audit(req, "companion-download"); return true; }
    if (p === "/api/tools/companion/status") { sendJson(res, 200, { configured: companionConfigured, online: Date.now() - companionLastSeen < 15000, lastSeen: companionLastSeen || null, commands: companionCommands.slice(-30) }); return true; }
    if (p === "/api/tools/companion/command" && req.method === "POST") { if (!companionConfigured) { sendJson(res, 503, { error: "Companion is disabled. Set NEXUS_COMPANION_TOKEN (16+ characters) on the host and the same token on your PC." }); return true; } const b = await readJson(req, 32768); const allowed = ["screenshot","open","mouseMove","mouseClick","type","key","powershell","stop"]; if (!allowed.includes(b.type)) throw Object.assign(new Error("Unknown companion command."), { statusCode: 400 }); const cmd = { id: crypto.randomUUID(), type: b.type, status: "queued", createdAt: new Date().toISOString() }; if (b.type === "open") cmd.target = String(b.target || "").slice(0, 500); if (b.type === "mouseMove" || b.type === "mouseClick") { cmd.x = Math.max(0, Math.min(10000, Number(b.x) || 0)); cmd.y = Math.max(0, Math.min(10000, Number(b.y) || 0)); } if (b.type === "type") cmd.text = String(b.text || "").slice(0, 2000); if (b.type === "key") cmd.key = String(b.key || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20); if (b.type === "powershell") { if (b.approved !== true) throw Object.assign(new Error("PowerShell requires explicit approval."), { statusCode: 400 }); cmd.command = String(b.command || "").slice(0, 4000); cmd.approved = true; if (!cmd.command.trim()) throw Object.assign(new Error("Enter a PowerShell command."), { statusCode: 400 }); } if (b.type === "stop") companionCommands.forEach(c => { if (c.status === "queued") c.status = "cancelled"; }); companionCommands.push(cmd); companionCommands = companionCommands.slice(-100); audit(req, "companion-command", b.type); sendJson(res, 200, { ok: true, command: cmd }); return true; }
    if (p === "/api/tools/security") { sendJson(res, 200, { status: "ok", uptimeSeconds: Math.round(process.uptime()), features: featureStatus(), companionOnline: Date.now() - companionLastSeen < 15000, audit: auditLog.slice(-100) }); return true; }
    sendJson(res, 404, { error: "Tool endpoint not found." }); return true;
  } catch (error) { sendJson(res, error.statusCode || 500, { error: error.message || "Tool request failed." }); return true; }
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' https://widgets.tradingview-widget.com https://s3.tradingview.com; style-src 'self' 'unsafe-inline' https://widgets.tradingview-widget.com; img-src 'self' data: https:; media-src 'self' data: https:; connect-src 'self' https:; frame-src 'self' data: blob: https:; font-src 'self' data: https://widgets.tradingview-widget.com; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'");
  if (req.socket.encrypted || String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() === "https") res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  // Deliberately no X-Frame-Options / CSP frame-ancestors: Google Sites embed must keep working.

  if (requestUrl.pathname === "/health" || requestUrl.pathname === "/healthz") {
    sendJson(res, 200, { status: "ok", app: "Nexus Public Archive", uptimeSeconds: Math.round(process.uptime()), passwordConfigured, geminiConfigured: geminiConfigured(), openaiConfigured: openaiConfigured(), museConfigured: museConfigured(), groqConfigured: !!process.env.GROQ_API_KEY, features: featureStatus() });
    return;
  }

  if (requestUrl.pathname === "/google6feb555b5189910d.html" || requestUrl.pathname === "/google76e884337cf53be9.html") {
    sendFile(res, path.join(publicDir, requestUrl.pathname.slice(1)), "text/html; charset=utf-8");
    return;
  }

  if (["/promo.mp4", "/promo-poster.jpg", "/messi-celebration.gif", "/favicon.ico", "/favicon.png", "/favicon-144.png", "/favicon-192.png", "/favicon-512.png", "/apple-touch-icon.png", "/manifest.webmanifest"].includes(requestUrl.pathname)) {
    const types = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".gif": "image/gif", ".ico": "image/x-icon", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
    sendFile(res, path.join(publicDir, requestUrl.pathname.slice(1)), types[path.extname(requestUrl.pathname)] || "application/octet-stream");
    return;
  }

  if (requestUrl.pathname === "/signin" || requestUrl.pathname === "/signin.html") {
    if (!passwordConfigured) {
      sendPasswordSetupError(res);
      return;
    }
    if (getSession(req)) {
      res.writeHead(302, {
        Location: safeReturnTo(requestUrl.searchParams.get("returnTo")),
        "Cache-Control": "no-store",
      });
      res.end();
      return;
    }
    sendFile(res, path.join(publicDir, "signin.html"), "text/html; charset=utf-8");
    return;
  }

  if (requestUrl.pathname === "/api/login") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Use POST to sign in." });
      return;
    }
    if (!passwordConfigured) {
      sendJson(res, 503, { error: "The site owner has not configured the sign-in password." });
      return;
    }
    if (!rateLimit(req, res, "login", 30, 15*60*1000)) return;
    let values;
    try {
      values = await readAuthBody(req);
    } catch (error) {
      sendJson(res, error.statusCode || 400, { error: "Could not read the sign-in request. Try again." });
      return;
    }
    const name = String(values.name || "").trim();
    const password = String(values.password || "");
    if (!name || name.length > 80 || password.length > 256) {
      sendJson(res, 400, { error: "Enter a display name and password." });
      return;
    }
    if (!passwordMatches(password)) {
      sendJson(res, 401, { error: "The password is incorrect." });
      return;
    }
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    setSessionCookie(req, res, signSession(name, expiresAt), 24 * 60 * 60);
    sendJson(res, 200, {
      redirectTo: safeReturnTo(requestUrl.searchParams.get("returnTo")),
    });
    return;
  }

  if (requestUrl.pathname === "/auth/logout") {
    setSessionCookie(req, res, "", 0);
    res.writeHead(302, {
      Location: "/signin",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    });
    res.end();
    return;
  }

  const protectedRoute = requestUrl.pathname === "/" ||
    requestUrl.pathname === "/embed" ||
    requestUrl.pathname === "/embed/" ||
    requestUrl.pathname === "/standalone" ||
    requestUrl.pathname === "/standalone.html" ||
    requestUrl.pathname === "/api/search" ||
    requestUrl.pathname === "/view" ||
    requestUrl.pathname === "/api/reader" ||
    requestUrl.pathname === "/api/ai" ||
    requestUrl.pathname === "/api/ai/models" ||
    requestUrl.pathname === "/game" ||
    requestUrl.pathname === "/game.html" ||
    requestUrl.pathname === "/tools" ||
    requestUrl.pathname === "/tools.html" ||
    requestUrl.pathname === "/stocks" ||
    requestUrl.pathname === "/stocks.html" ||
    requestUrl.pathname === "/why" ||
    requestUrl.pathname === "/why.html" ||
    ["/flagship", "/flagship.html", "/playground", "/playground.html", "/reality", "/reality.html", "/store", "/store.html", "/drift", "/drift.html", "/thoughtmap", "/thoughtmap.html", "/builder", "/builder.html", "/developers", "/developers.html", "/facility", "/facility.html", "/api/weather", "/api/ticker", "/api/stocks", "/api/thoughtmap", "/api/flagship/ai-json"].includes(requestUrl.pathname) ||
    requestUrl.pathname.startsWith("/api/tools/") ||
    requestUrl.pathname.startsWith("/api/v1/") ||
    requestUrl.pathname === "/api/admin/gemini/models" ||
    requestUrl.pathname === "/api/admin/openai/models" ||
    requestUrl.pathname === "/api/admin/muse/models" ||
    requestUrl.pathname === "/api/admin/login";
  if (protectedRoute && !passwordConfigured) {
    if (requestUrl.pathname.startsWith("/api/")) {
      sendJson(res, 503, { error: "The site owner has not configured the sign-in password." });
    } else {
      sendPasswordSetupError(res);
    }
    return;
  }
  const session = protectedRoute ? getSession(req) : null;
  if (protectedRoute && !session) {
    if (requestUrl.pathname.startsWith("/api/")) {
      sendJson(res, 401, { error: "Sign in to continue." });
    } else {
      const returnTo = `${requestUrl.pathname}${requestUrl.search}`;
      const query = new URLSearchParams({ returnTo });
      res.writeHead(302, {
        Location: `/signin?${query.toString()}`,
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      res.end();
    }
    return;
  }

  if (requestUrl.pathname.startsWith("/api/v1/")) {
    if (await handleDeveloperAi(req, res, requestUrl)) return;
  }
  if (requestUrl.pathname === "/api/ai/models" && req.method === "GET") {
    if (!rateLimit(req, res, "ai-models", 60, 60 * 1000)) return;
    sendJson(res, 200, await aiModelCatalogNexus1(requestUrl.searchParams.get("refresh") === "1"));
    return;
  }
  if (requestUrl.pathname.startsWith("/api/tools/") || requestUrl.pathname === "/api/admin/login" || requestUrl.pathname === "/api/admin/gemini/models" || requestUrl.pathname === "/api/admin/openai/models" || requestUrl.pathname === "/api/admin/muse/models" || requestUrl.pathname.startsWith("/api/companion/")) {
    if (await handleTools(req, res, requestUrl, session || getSession(req))) return;
  }

  if (requestUrl.pathname === "/api/ai") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Use POST to send a message." });
      return;
    }
    let messages; let aiOptions = {};
    try {
      const body = JSON.parse(await readRequestBody(req, 8 * 1024 * 1024));
      messages = body.messages;
      aiOptions = { model: typeof body.model === "string" && /^(gemini|openai|muse|groq):/.test(body.model) ? body.model.slice(0, 160) : undefined, task: String(body.task || "").slice(0, 20), maxTokens: body.maxTokens || body.max_tokens, tools: body.tools, toolChoice: body.tool_choice ?? body.toolChoice, temperature: body.temperature };
      const rich = (Array.isArray(body.tools) && body.tools.length) || /^muse:/.test(String(body.model || ""));
      if (rich) messages = cleanRichAiMessages(messages);
      if (!Array.isArray(messages) || messages.length < 1 || messages.length > (rich ? 32 : 12) ||
          messages.some((message) =>
            !message ||
            !(rich ? ["user", "assistant", "system", "developer", "tool"] : ["user", "assistant"]).includes(message.role) ||
            (!rich && (typeof message.content !== "string" || !message.content.trim() || message.content.length > 4000))
          ) ||
          !messages.some((message) => message.role === "user" || message.role === "tool")) {
        sendJson(res, 400, { error: "Send 1–12 user or assistant messages, each up to 4,000 characters." });
        return;
      }
    } catch (error) {
      sendJson(res, error.statusCode || 400, { error: error.statusCode === 413 ? error.message : "The AI request must contain valid JSON." });
      return;
    }

    if (!rateLimit(req, res, "ai", 60, 60*1000)) return;
    await streamRoutedNexus1(messages, res, Date.now(), aiOptions);
    return;
  }


  /* Stocks + sports ticker (sign-in gated). Real delayed data only:
     Yahoo Finance quotes + ESPN public scoreboards. No invented numbers — if a
     provider is down that section is simply empty and labelled. */
  if (requestUrl.pathname === "/api/ticker" || requestUrl.pathname === "/api/stocks") {
    if (!rateLimit(req, res, "ticker", 60, 60*1000)) return;
    const now = Date.now();
    if (!global.__nxTickerCache || now - global.__nxTickerCache.at > 120000) {
      const stocks = [];
      const syms = ["NVDA","KLAC","AAPL","TSLA","SPY","QQQ","MSFT","AMZN","GOOG","META"];
      await Promise.all(syms.map(async (sym) => {
        try {
          const d = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=1d&interval=5m`,
            { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "Mozilla/5.0 (Nexus Archive ticker)" } })).json();
          const meta = d && d.chart && d.chart.result && d.chart.result[0] && d.chart.result[0].meta;
          if (!meta || !(meta.regularMarketPrice > 0)) return;
          const prev = meta.chartPreviousClose || meta.previousClose;
          stocks.push({ symbol: sym, price: meta.regularMarketPrice,
            changePct: typeof meta.regularMarketChangePercent === "number" ? meta.regularMarketChangePercent
              : (prev > 0 ? ((meta.regularMarketPrice - prev) / prev) * 100 : null) });
        } catch {}
      }));
      stocks.sort((a, b) => syms.indexOf(a.symbol) - syms.indexOf(b.symbol));
      const sports = [];
      const leagues = [["🏀 NBA","basketball/nba"],["🏈 NFL","football/nfl"],["⚾ MLB","baseball/mlb"],["🏒 NHL","hockey/nhl"],["⚽ Soccer","soccer/eng.1"]];
      await Promise.all(leagues.map(async ([label, pathPart]) => {
        try {
          const d = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${pathPart}/scoreboard`, { signal: AbortSignal.timeout(8000) })).json();
          (d.events || []).slice(0, 4).forEach((ev) => {
            const comp = ev.competitions && ev.competitions[0];
            const teams = comp && comp.competitors;
            if (!teams || teams.length < 2) return;
            const fmt = (x) => `${(x.team && (x.team.abbreviation || x.team.shortDisplayName)) || "?"} ${x.score != null ? x.score : ""}`.trim();
            sports.push({ league: label, text: `${fmt(teams[1])} @ ${fmt(teams[0])}`,
              detail: (ev.status && ev.status.type && (ev.status.type.shortDetail || ev.status.type.description)) || "" });
          });
        } catch {}
      }));
      global.__nxTickerCache = { at: now, data: { stocks, sports,
        note: "Stocks: Yahoo Finance delayed quotes. Sports: ESPN scoreboards. Information only — not financial advice." } };
    }
    const data = global.__nxTickerCache.data;
    if (requestUrl.pathname === "/api/stocks") {
      const want = (requestUrl.searchParams.get("symbols") || "").toUpperCase().split(",").map((s) => s.trim()).filter(Boolean);
      const list = want.length ? data.stocks.filter((s) => want.includes(s.symbol)) : data.stocks;
      sendJson(res, 200, { stocks: list, quotes: list, note: data.note });
    } else {
      sendJson(res, 200, data);
    }
    return;
  }

  if (requestUrl.pathname === "/api/weather") {
    const place = (requestUrl.searchParams.get("q") || "").trim().slice(0, 120);
    if (!place) { sendJson(res, 400, { error: "Enter a city." }); return; }
    if (!rateLimit(req, res, "weather", 60, 60*1000)) return;
    try {
      const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`, { signal: AbortSignal.timeout(12000) })).json();
      const hit = g.results && g.results[0];
      if (!hit) { sendJson(res, 404, { error: "City not found. Try another spelling." }); return; }
      const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`, { signal: AbortSignal.timeout(12000) })).json();
      if (w.error || !w.current) { sendJson(res, 502, { error: "Weather provider limit reached — try again later." }); return; }
      sendJson(res, 200, { place: [hit.name, hit.admin1, hit.country].filter(Boolean).join(", "), current: w.current, daily: w.daily || {} });
    } catch (error) {
      sendJson(res, 502, { error: "Weather is temporarily unavailable." });
    }
    return;
  }

  if (requestUrl.pathname === "/api/thoughtmap") {
    if (req.method !== "POST") { sendJson(res, 405, { error: "Use POST." }); return; }
    if (!rateLimit(req, res, "thoughtmap", 30, 60*1000)) return;
    let topic = "";
    try { topic = String((JSON.parse(await readRequestBody(req, 8192))).topic || "").trim().slice(0, 120); } catch {}
    if (!topic) { sendJson(res, 400, { error: "Enter a topic." }); return; }
    try {
      const results = (await search(topic, 1, "web")).slice(0, 14);
      const cats = ["Present", "Science", "Technology", "Culture", "Business", "History", "Future", "Concept"];
      const nodes = [{ id: "center", label: topic, desc: "Thought-Map built from live search results for this topic.", category: "Topic", time: 0, year: null }];
      const edges = [];
      results.forEach((r, i) => {
        const id = "n" + i;
        nodes.push({ id, label: r.title.slice(0, 60), desc: (r.snippet || "").slice(0, 240), category: cats[i % cats.length], time: (i % 5) - 2, year: null, url: r.url });
        edges.push(["center", id]);
        if (i > 0 && i % 3 === 0) edges.push(["n" + (i - 1), id]);
      });
      sendJson(res, 200, { topic, nodes, edges, source: "Live search results" });
    } catch (error) {
      sendJson(res, 502, { error: "Thought-Map search is temporarily unavailable." });
    }
    return;
  }

  if (requestUrl.pathname === "/api/flagship/ai-json") {
    if (req.method !== "POST") { sendJson(res, 405, { error: "Use POST." }); return; }
    if (!rateLimit(req, res, "flagship-ai", 40, 60*1000)) return;
    let body = {};
    try { body = JSON.parse(await readRequestBody(req, 32768)); } catch {}
    const user = String(body.user || "").slice(0, 8000);
    if (!user.trim()) { sendJson(res, 400, { error: "Nothing to ask." }); return; }
    try {
      const messages = [];
      if (body.system) messages.push({ role: "system", content: String(body.system).slice(0, 4000) });
      messages.push({ role: "user", content: user });
      const text = await aiChatText(messages, { maxTokens: Math.min(2000, Number(body.maxTokens) || 900) });
      sendJson(res, 200, { text, sources: [] });
    } catch (error) {
      sendJson(res, error.status || error.statusCode || 502, { error: error.message || "Nexus AI is temporarily unavailable." });
    }
    return;
  }

  if (requestUrl.pathname === "/view") { sendPrivatePage(res, path.join(publicDir, "viewer.html"), session); return; }
  if (requestUrl.pathname === "/embed.js") { sendFile(res, path.join(publicDir, "embed.js"), "application/javascript; charset=utf-8"); return; }
  if (requestUrl.pathname === "/api/reader" && req.method === "GET") {
    if (!rateLimit(req, res, "reader", 90, 60000)) return;
    try { sendJson(res, 200, await readerFor(requestUrl.searchParams.get("url") || "")); }
    catch (err) { sendJson(res, err.status || 502, { error: NexusEmbed.friendlyError(err), framable: false, reader: null }); }
    return;
  }
  if (requestUrl.pathname === "/api/search" && req.method === "POST") {
    let body = {};
    try { body = JSON.parse(await readRequestBody(req, 8192)); } catch {}
    const q = String(body.q || "").trim().slice(0, 300);
    if (!q) { sendJson(res, 400, { error: "Enter a search term." }); return; }
    if (!rateLimit(req, res, "search", 120, 60*1000)) return;
    try {
      const results = await search(q, 1, body.type === "images" ? "images" : "web");
      sendJson(res, 200, { query: q, count: results.length, results });
    } catch (error) {
      sendJson(res, 502, { error: "The search provider is temporarily unavailable.", results: [] });
    }
    return;
  }

  if (requestUrl.pathname === "/api/search") {
    const q = (requestUrl.searchParams.get("q") || "").trim();
    if (!q) {
      sendJson(res, 400, { error: "Enter a search term." });
      return;
    }
    if (q.length > 300) {
      sendJson(res, 400, { error: "Search term is too long." });
      return;
    }
    const page = Math.max(1, Math.min(20, Number(requestUrl.searchParams.get("page")) || 1));
    const type = requestUrl.searchParams.get("type") === "images" ? "images" : "web";
    if (!rateLimit(req, res, "search", 120, 60*1000)) return;
    const started = Date.now();
    try {
      const results = await search(q, page, type);
      let imageResults = [];
      let imageError = null;
      if (type === "web") {
        const imagePromise = search(q, 1, "images").catch((error) => {
          console.error("Image search provider request failed:", error.message);
          imageError = "Image previews are temporarily unavailable.";
          return [];
        });
        imageResults = (await imagePromise).slice(0, 4);
      }
      sendJson(res, 200, {
        query: q,
        page,
        type,
        count: results.length,
        elapsedMs: Date.now() - started,
        results,
        imageResults,
        imageError,
      });
    } catch (error) {
      console.error("Search provider request failed:", error.message);
      sendJson(res, 502, { error: "The search provider is temporarily unavailable.", results: [] });
    }
    return;
  }

  if (requestUrl.pathname === "/" ||
      requestUrl.pathname === "/embed" ||
      requestUrl.pathname === "/embed/") {
    sendPrivatePage(res, path.join(publicDir, "index.html"), session);
    return;
  }
  if (requestUrl.pathname === "/styles.css") {
    sendFile(res, path.join(publicDir, "styles.css"), "text/css; charset=utf-8");
    return;
  }
  if (requestUrl.pathname === "/app.js") {
    sendFile(res, path.join(publicDir, "app.js"), "application/javascript; charset=utf-8");
    return;
  }
  if (requestUrl.pathname === "/ai-chat.js") {
    sendFile(res, path.join(publicDir, "ai-chat.js"), "application/javascript; charset=utf-8");
    return;
  }
  if (requestUrl.pathname === "/game" || requestUrl.pathname === "/game.html") {
    sendPrivatePage(res, path.join(publicDir, "game.html"), session);
    return;
  }
  if (requestUrl.pathname === "/game.js") {
    sendFile(res, path.join(publicDir, "game.js"), "application/javascript; charset=utf-8");
    return;
  }
  if (requestUrl.pathname === "/tools" || requestUrl.pathname === "/tools.html") {
    sendPrivatePage(res, path.join(publicDir, "tools.html"), session);
    return;
  }
  if (requestUrl.pathname === "/tools.css") { sendFile(res, path.join(publicDir, "tools.css"), "text/css; charset=utf-8"); return; }
  if (requestUrl.pathname === "/tools.js") { sendFile(res, path.join(publicDir, "tools.js"), "application/javascript; charset=utf-8"); return; }
  if (requestUrl.pathname === "/standalone" || requestUrl.pathname === "/standalone.html") {
    sendPrivatePage(res, path.join(publicDir, "standalone.html"), session);
    return;
  }
  const privatePages = { "/stocks": "stocks.html", "/why": "why.html", "/flagship": "flagship.html", "/playground": "playground.html", "/reality": "reality.html", "/store": "store.html", "/drift": "drift.html", "/thoughtmap": "thoughtmap.html", "/builder": "builder.html", "/developers": "developers.html", "/facility": "facility.html" };
  const pageFile = privatePages[requestUrl.pathname] || privatePages[requestUrl.pathname.replace(/\.html$/, "")];
  if (pageFile) {
    sendPrivatePage(res, path.join(publicDir, pageFile), session);
    return;
  }
  /* Nexus 2-style feature assets + Quantum catalogue packs (static, no secrets) */
  if (/^\/(fun\.css|fun\.js|tilt\.css|tilt\.js|nexus2-features\.js|quantum\.css|quantum\.js|quantum-[a-z0-9-]+\.js|promo\.css|promo\.js|flagship[a-z-]*\.(css|js)|playground-[a-c]\.(css|js)|reality[a-z-]*\.(css|js)|store\.(css|js)|thoughtmap\.(css|js)|drift\.js)$/.test(requestUrl.pathname)) {
    const type = requestUrl.pathname.endsWith(".css") ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8";
    sendFile(res, path.join(publicDir, requestUrl.pathname.slice(1)), type);
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

server.listen(port, "0.0.0.0", () => {
  console.log(`messi.web running at http://localhost:${port}`);
});

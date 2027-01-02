"use strict";
/* Nexus 2.0 — fresh build. No npm dependencies. Node >= 18. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");
const { spawn } = require("child_process");
const zlib = require("zlib");
const NexusEmbed = require("./public/embed.js");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA_DIR = process.env.NEXUS_DATA_DIR || path.join(ROOT, "data");
const CODE_DIR = path.join(DATA_DIR, "code");
const PORT = Number(process.env.PORT || 3000);
const STARTED = Date.now();
/* 🛡️ Nexus Anti-Abuse: crash elimination — a crash attempt never kills Nexus.
   Log, count, keep serving. State rebuilds in-memory after any restart. */
const crashGuard = { errors: 0, lastErrorAt: null, requests: 0, errorResponses: 0 };
process.on("uncaughtException", (e) => { crashGuard.errors++; crashGuard.lastErrorAt = new Date().toISOString(); console.error("anti-abuse caught crash attempt:", e && e.message); });
process.on("unhandledRejection", (e) => { crashGuard.errors++; crashGuard.lastErrorAt = new Date().toISOString(); console.error("anti-abuse caught rejection:", e && e.message); });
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
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(self)",
    "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://widgets.tradingview-widget.com; style-src 'self' 'unsafe-inline' https://widgets.tradingview-widget.com; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; connect-src 'self' https: ws: wss: wss://*.tradingview.com wss://*.tradingview-widget.com; frame-src 'self' data: blob: https:; font-src 'self' data: https://widgets.tradingview-widget.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors " + (extra.frameAncestors || "'self'"),
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "X-Permitted-Cross-Domain-Policies": "none",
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
/* Combine an upstream timeout with a client-disconnect signal (when given)
   so a vanished client aborts the provider request instead of burning quota. */
function timeoutSignal(ms, signal) {
  if (!signal) return AbortSignal.timeout(ms);
  if (typeof AbortSignal.any === "function") return AbortSignal.any([AbortSignal.timeout(ms), signal]);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  if (signal.aborted) ctrl.abort();
  else signal.addEventListener("abort", () => { clearTimeout(t); ctrl.abort(); }, { once: true });
  return ctrl.signal;
}
function clientDisconnectSignal(res) {
  const ctrl = new AbortController();
  /* res 'close' before writableEnded = client went away. (req 'close'
     fires once the body is read, so it must not be used for this.) */
  res.on("close", () => { if (!res.writableEnded) ctrl.abort(); });
  return ctrl.signal;
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { chunks.length = 0; reject(Object.assign(new Error("🛡️ Request too large — blocked by Nexus Anti-Abuse."), { status: 413 })); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
async function readJson(req, limit) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  const text = buf.toString("utf8");
  try { return JSON.parse(text); } catch {
    /* Accept classic form-encoded bodies too (older sign-in pages and
       plain HTML forms post name=...&password=...), instead of failing
       sign-in with "Invalid JSON". */
    if (/^[^=&\s]+=[^&]*(\&[^=&\s]+=[^&]*)*$/.test(text.trim()))
      return Object.fromEntries(new URLSearchParams(text));
    throw Object.assign(new Error("Invalid JSON."), { status: 400 });
  }
}

/* ================= Nexus Anti-Abuse =================
   NO ABUSE on Nexus: generous limits for normal use (unlimited free API
   keys/usage), hammering gets 429 + Retry-After, repeat abuse gets a
   temporary block. Abuse log holds counts only — no secrets, IPs hashed. */
function clientIp(req) {
  const xff = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return xff || req.socket.remoteAddress || "?";
}
const ipHash = (req) => crypto.createHash("sha256").update(clientIp(req)).digest("hex").slice(0, 12);
const abuseLog = { counts: {}, recent: [] };
const abuseStrikes = new Map(); // ipHash -> {strikes, firstAt, blockedUntil, blocks}
function noteAbuse(req, type) {
  abuseLog.counts[type] = (abuseLog.counts[type] || 0) + 1;
  abuseLog.recent.unshift({ type, at: new Date().toISOString(), ip: ipHash(req) });
  abuseLog.recent = abuseLog.recent.slice(0, 100);
  const h = ipHash(req), now = Date.now();
  let a = abuseStrikes.get(h);
  if (!a || now - a.firstAt > 10 * 60000) { a = { strikes: 0, firstAt: now, blockedUntil: 0, blocks: a?.blocks || 0 }; abuseStrikes.set(h, a); }
  a.strikes++;
  if (a.strikes >= 8 && now >= a.blockedUntil) {
    a.blocks++;
    a.blockedUntil = now + Math.min(60, 5 * a.blocks) * 60000; // 5,10,15...60 min
    a.strikes = 0; a.firstAt = now;
    abuseLog.counts.temp_blocks = (abuseLog.counts.temp_blocks || 0) + 1;
  }
  if (abuseStrikes.size > 5000) abuseStrikes.clear();
}
function abuseBlocked(req) {
  const a = abuseStrikes.get(ipHash(req));
  if (a && Date.now() < a.blockedUntil) return Math.max(1, Math.ceil((a.blockedUntil - Date.now()) / 1000));
  return 0;
}
function abuse429(res, retryAfter, msg) {
  res.setHeader("Retry-After", String(retryAfter));
  return json(res, 429, { error: msg || "🛡️ Nexus Anti-Abuse: too many requests too fast. Slow down and retry — normal use is unlimited and free.", retryAfterSeconds: retryAfter, antiAbuse: true });
}
/* rate limit: fixed window per real client ip+bucket; hits feed anti-abuse */
const buckets = new Map();
const imageInFlight = { total: 0, byIp: new Set() };
function rateLimited(req, bucket, max, windowMs) {
  const key = `${bucket}:${clientIp(req)}`;
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now > b.reset) { b = { count: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.count++;
  if (buckets.size > 5000) buckets.clear();
  if (b.count > max) { if (b.count === max + 1) noteAbuse(req, "rate_limit:" + bucket); return true; }
  return false;
}
/* spam/profanity filter for user content: strip links/scripts, mask abuse */
const SPAM_WORDS = ["fuck","shit","bitch","nigger","faggot","porn","casino","viagra","free money","crypto giveaway","click here to win"];
function cleanUserText(s, n) {
  let t = String(s || "").replace(/<[^>]*>/g, " ").replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/\b(?:www\.)\S+/gi, "[link removed]").replace(/(.)\1{9,}/g, "$1$1$1").replace(/\s+/g, " ").trim();
  for (const w of SPAM_WORDS) t = t.replace(new RegExp(w.replace(/ /g, "\\s+"), "gi"), "•••");
  return clip(t, n);
}
const looksSpammy = (t) => /(.)\1{12,}/.test(t) || (t.match(/[!$€£]{4,}/g) || []).length > 2;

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
  /* Sign-in persistence fix (2026-12-31): cookies used to always be
     SameSite=None; Partitioned. Several browsers (Safari/iOS especially)
     drop or partition those away on the main site, so sign-in appeared
     to succeed then immediately forgot you. First-party requests now get
     a normal Secure; SameSite=Lax cookie that persists. Only genuinely
     cross-site embeds (Sec-Fetch-Site: cross-site, e.g. Google Sites
     iframe) get SameSite=None; Partitioned, which is what CHIPS is for. */
  const https = isHttps(req);
  const crossSite = String(req.headers["sec-fetch-site"] || "").toLowerCase() === "cross-site";
  const expires = new Date(Date.now() + maxAgeSec * 1000).toUTCString();
  const variants = [];
  if (maxAgeSec === 0) {
    /* Logout must clear BOTH the first-party and partitioned variants,
       whichever one this browser stored. */
    variants.push([`${name}=`, "Path=/", "HttpOnly", "Max-Age=0", `Expires=${new Date(0).toUTCString()}`,
      ...(https ? ["Secure"] : []), "SameSite=Lax"]);
    if (https) variants.push([`${name}=`, "Path=/", "HttpOnly", "Max-Age=0",
      `Expires=${new Date(0).toUTCString()}`, "Secure", "SameSite=None", "Partitioned"]);
  } else if (https && crossSite) {
    variants.push([`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly",
      `Max-Age=${maxAgeSec}`, `Expires=${expires}`, "Secure", "SameSite=None", "Partitioned"]);
  } else {
    variants.push([`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly",
      `Max-Age=${maxAgeSec}`, `Expires=${expires}`, ...(https ? ["Secure"] : []), "SameSite=Lax"]);
  }
  const prev = res.getHeader("Set-Cookie");
  const all = (prev ? [].concat(prev) : []).concat(variants.map((v) => v.join("; ")));
  res.setHeader("Set-Cookie", all);
}
/* Optional account session (name only, NO site password). Signed with the
   account secret; legacy sessions signed with NEXUS_PASSWORD still verify. */
const legacyAccountSecret = () => { const v = env("NEXUS_ACCOUNT_SECRET") || env("NEXUS_PASSWORD") || env("NEXUS_ADMIN_PASSWORD"); return v.length >= 12 ? v : ""; };
const sessionOf = (req) => verify(cookies(req).nexus2_session, accountSecret()) || verify(cookies(req).nexus2_session, legacyAccountSecret()) || (passwordOk() ? verify(cookies(req).nexus2_session, env("NEXUS_PASSWORD")) : null);
const adminOf = (req) => adminOk() ? verify(cookies(req).nexus2_admin, env("NEXUS_ADMIN_PASSWORD")) : null;
function secretEquals(given, expected) {
  const a = crypto.createHash("sha256").update(String(given || "").trim()).digest();
  const b = crypto.createHash("sha256").update(String(expected || "").trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ---------- storage (ephemeral on free hosts) ---------- */
function readStore(name, fallback) {
  /* Main file first, then the last-good .bak copy, so one torn/corrupt
     write never wipes accounts/messages/progress. */
  for (const candidate of [name, name + ".bak"]) {
    try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, candidate), "utf8")); } catch {}
  }
  return fallback;
}
function writeStore(name, value) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const target = path.join(DATA_DIR, name);
  const tmp = path.join(DATA_DIR, name + "." + process.pid + "." + crypto.randomBytes(4).toString("hex") + ".tmp");
  const fd = fs.openSync(tmp, "w");
  try { fs.writeFileSync(fd, JSON.stringify(value, null, 2)); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  /* Keep the previous good copy as .bak before the atomic rename. */
  try { if (fs.existsSync(target)) fs.copyFileSync(target, target + ".bak"); } catch {}
  fs.renameSync(tmp, target);
  try { const dfd = fs.openSync(DATA_DIR, "r"); fs.fsyncSync(dfd); fs.closeSync(dfd); } catch {}
}
/* ================= 🚀 Launch: guest mode, analytics, feedback =================
   Guest mode DEFAULT ON (Murali: get first 100 users). Turn OFF in
   Tools -> unlock admin -> Launch tab -> Guest mode toggle, or set host env
   NEXUS_GUEST_MODE=off (env overrides the Tools toggle). Guests only reach
   the allowlists below; everything else stays sign-in/admin locked. */
function settingsStore() { const s = readStore("settings.json", {}); return (s && typeof s === "object" && !Array.isArray(s)) ? s : {}; }
function guestModeState() {
  /* Open entry: guests always enter directly, no site password gate.
     Optional sign-in only adds a name + AI model picker. */
  return { enabled: true, source: "open" };
}
const GUEST_PAGES = new Set(["/", "/embed", "/standalone", "/ai", "/messages", "/download", "/offline", "/game", "/games", "/search", "/thoughtmap", "/flagship", "/playground", "/interactive", "/reality", "/store", "/why", "/terms", "/story", "/developers", "/stocks", "/view"]);
function guestPageAllowed(p) { return GUEST_PAGES.has(p); }
/* Explicit guest flagship allowlist — never a /api/flagship/* wildcard,
   so a future owner-only flagship endpoint cannot leak to guests. */
const GUEST_FLAGSHIP_API = new Set(["/api/flagship/ai-json", "/api/flagship/resonance",
  "/api/flagship/wayback", "/api/flagship/wiki", "/api/flagship/geo",
  "/api/flagship/presence", "/api/flagship/ghost", "/api/flagship/ghost/report"]);
function guestApiAllowed(p) {
  if (["/api/me", "/api/search", "/api/search-index/status", "/api/reader", "/api/suggest", "/api/suggest-opensearch", "/api/suggestions", "/api/ai", "/api/ai/models", "/api/ai/transcribe", "/api/ai/speech", "/api/image", "/api/thoughtmap", "/api/weather", "/api/stocks", "/api/status", "/api/admin/status", "/api/feedback", "/api/launch/beacon", "/api/geocode"].includes(p)) return true;
  if (p.startsWith("/api/messages/")) return true; /* Nexus Messages: own account auth, checked in handler */
  return GUEST_FLAGSHIP_API.has(p);
}
/* Aggregate-only analytics: counts + hashed-IP-per-day uniques. No tracking
   cookies, no raw IPs, no search/AI text stored. Capped sizes. */
function analyticsStore() {
  const a = readStore("analytics.json", null);
  const base = { visits: 0, uniques: {}, guestSearches: 0, aiCalls: 0, guestAiCalls: 0, features: {}, refs: {}, days: {} };
  return (a && typeof a === "object" && !Array.isArray(a)) ? { ...base, ...a } : base;
}
function saveAnalytics(a) {
  const uk = Object.keys(a.uniques || {}).sort(); while (uk.length > 14) delete a.uniques[uk.shift()];
  for (const d of Object.keys(a.uniques)) a.uniques[d] = (a.uniques[d] || []).slice(-5000);
  a.features = Object.fromEntries(Object.entries(a.features || {}).sort((x, y) => y[1] - x[1]).slice(0, 60));
  a.refs = Object.fromEntries(Object.entries(a.refs || {}).sort((x, y) => y[1] - x[1]).slice(0, 30));
  const dk = Object.keys(a.days || {}).sort(); while (dk.length > 60) delete a.days[dk.shift()];
  writeStore("analytics.json", a);
}
const dayKey = () => new Date().toISOString().slice(0, 10);
function analyticsDay(a) { const d = dayKey(); a.days[d] = a.days[d] || { visits: 0, guestSearches: 0, aiCalls: 0 }; return a.days[d]; }
function noteAnalytics(fn) { try { const a = analyticsStore(); fn(a, analyticsDay(a)); saveAnalytics(a); } catch {} }
function noteVisit(req, ref) {
  noteAnalytics((a, day) => {
    a.visits++; day.visits++;
    const d = dayKey();
    const h = crypto.createHash("sha256").update(d + ":" + clientIp(req)).digest("hex").slice(0, 16);
    a.uniques[d] = a.uniques[d] || [];
    if (!a.uniques[d].includes(h) && a.uniques[d].length < 5000) a.uniques[d].push(h);
    const r = clip(String(ref || "").toLowerCase().replace(/[^a-z0-9_-]/g, ""), 30);
    if (r) a.refs[r] = (a.refs[r] || 0) + 1;
  });
}
function audit(action, detail = "") {
  const log = readStore("audit.json", []);
  log.unshift({ at: new Date().toISOString(), action, detail: clip(detail, 300) });
  writeStore("audit.json", log.slice(0, 300));
}

/* ================= Nexus Messages (texting network) =================
   User-to-user messages INSIDE Nexus accounts only -- not SMS, no phone
   numbers. Each person creates their own Nexus username + password
   (scrypt-hashed, never stored plain). Only the two participants can read
   a conversation. Realtime via a dependency-free WebSocket signaling
   server (RFC 6455 upgrade implemented below), with SSE + polling
   fallback. Storage is the
   same data dir as the rest of Nexus: on Render Free it can reset when the
   instance restarts/redeploys, and the UI says so honestly. */
function accountSecret() {
  const fromEnv = env("NEXUS_ACCOUNT_SECRET") || env("NEXUS_PASSWORD") || env("NEXUS_ADMIN_PASSWORD");
  /* Any configured env secret gives a STABLE signing key across restarts
     and redeploys (hashed, so a short password still yields a strong key).
     Previously a <12-char secret fell through to a random file secret in
     ephemeral storage, so every restart signed everyone out. Set
     NEXUS_ACCOUNT_SECRET in Render to pin it explicitly. */
  if (fromEnv) return crypto.createHash("sha256").update("nexus-account:" + fromEnv).digest("hex");
  let st = readStore("account-secret.json", null);
  if (!st || !st.secret) { st = { secret: crypto.randomBytes(32).toString("hex") }; writeStore("account-secret.json", st); }
  return st.secret;
}
function accountsStore() { const d = readStore("accounts.json", { users: [] }); if (!Array.isArray(d.users)) d.users = []; return d; }
function saveAccounts(d) { writeStore("accounts.json", d); } /* no account cap: never drop accounts */
function messagesStore() {
  const d = readStore("messages.json", { messages: [], blocks: [], groups: [], guests: [], pushSubs: [], progressByUser: {} });
  if (!Array.isArray(d.messages)) d.messages = [];
  if (!Array.isArray(d.blocks)) d.blocks = [];
  if (!Array.isArray(d.groups)) d.groups = [];
  if (!Array.isArray(d.guests)) d.guests = [];
  if (!Array.isArray(d.pushSubs)) d.pushSubs = [];
  if (!d.progressByUser || typeof d.progressByUser !== "object" || Array.isArray(d.progressByUser)) d.progressByUser = {};
  return d;
}
function saveMessages(d) { d.messages = d.messages.slice(-30000); d.blocks = d.blocks.slice(-5000);
  d.groups = (d.groups || []).slice(-5000);
  d.guests = (d.guests || []).slice(-5000); d.pushSubs = (d.pushSubs || []).slice(-2000);
  if (d.progressByUser && typeof d.progressByUser === "object") {
    const keys = Object.keys(d.progressByUser);
    if (keys.length > 5000) for (const k of keys.slice(0, keys.length - 5000)) delete d.progressByUser[k];
  }
  writeStore("messages.json", d); }
/* ---- group chats (GCs) ---- */
const GROUP_MAX_MEMBERS = 50, GROUP_CALL_MAX = 6;
function publicGroup(g, viewerId, byId) {
  if (!g) return null;
  const members = g.memberIds.map((mid) => byId?.get(mid)).filter(Boolean)
    .map((x) => publicAccount(x, viewerId));
  return { id: g.id, name: g.name, ownerId: g.ownerId, isOwner: g.ownerId === viewerId,
    inviteCode: viewerId && g.memberIds.includes(viewerId) ? (g.inviteCode || null) : null,
    memberIds: [...g.memberIds], members, memberCount: g.memberIds.length,
    createdAt: g.createdAt, updatedAt: g.updatedAt };
}
function reactionsView(m, meId, byId) {
  return Object.entries(m.reactions || {}).filter(([, ids]) => ids.length).map(([emoji, ids]) => ({
    emoji, count: ids.length, mine: ids.includes(meId),
    by: ids.map((x) => byId?.get(x)?.displayName || byId?.get(x)?.username).filter(Boolean) }));
}
function mediaView(m) {
  if (!m.media) return null;
  if (m.media.kind === "location") return { kind: "location", lat: m.media.lat, lon: m.media.lon,
    label: m.media.label || "Location pin" };
  return { kind: m.media.kind, name: m.media.name, mime: m.media.mime,
    size: m.media.size, duration: m.media.duration || null,
    transcript: m.media.transcript || null, fog: !!m.media.fog,
    url: "/api/messages/media/" + m.id };
}
function replyView(m, byId) {
  return m.replyTo ? { id: m.replyTo.id, text: clip(m.replyTo.text || "", 160),
    fromName: m.replyTo.fromName || "" } : null;
}
const burnExpiry = (body) => {
  const sec = Number(body?.burnSeconds || 0);
  return [10, 60, 300, 3600, 86400].includes(sec) ? Date.now() + sec * 1000 : null;
};
function pruneBurned(store) {
  const now = Date.now();
  const before = store.messages.length;
  store.messages = store.messages.filter((m) => {
    if (m.expiresAt && m.expiresAt <= now) {
      if (m.media && m.media.kind !== "location") {
        try { fs.unlinkSync(path.join(DATA_DIR, "media", m.id)); } catch {}
      }
      return false;
    }
    return true;
  });
  return store.messages.length !== before;
}
function groupMessageView(m, meId, byId) {
  const from = byId?.get(m.from);
  const readByIds = Object.keys(m.readBy || {}).filter((x) => x !== m.from);
  return { id: m.id, clientId: m.clientId || null, groupId: m.groupId, fromMe: m.from === meId, text: m.text, at: m.at,
    system: !!m.system, from: from ? publicAccount(from, meId) : { username: "former-member", displayName: "Former member" },
    readBy: readByIds.map((x) => byId?.get(x)?.username).filter(Boolean),
    readCount: readByIds.length, reactions: reactionsView(m, meId, byId), media: mediaView(m),
    replyTo: replyView(m, byId), expiresAt: m.expiresAt || null, fogNote: !!m.fogNote };
}
function dmMessageView(m, meId, byId) {
  return { id: m.id, clientId: m.clientId || null, fromMe: m.from === meId, text: m.text, at: m.at, readAt: m.readAt || null,
    reactions: reactionsView(m, meId, byId), media: mediaView(m),
    replyTo: replyView(m, byId), expiresAt: m.expiresAt || null, fogNote: !!m.fogNote };
}
function emitGroupEvent(g, event, data, exceptId) {
  for (const mid of g.memberIds) if (mid !== exceptId) emitMessageEvent(mid, event, data);
}
const normUsername = (v) => String(v || "").trim().toLowerCase().replace(/^@/, "");
const validUsername = (v) => /^[a-z0-9_.-]{3,24}$/.test(v);
function hashAccountPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
}
function accountOf(req) {
  const tok = verify(cookies(req).nexus2_account, accountSecret()) || verify(cookies(req).nexus2_account, legacyAccountSecret());
  if (!tok || !tok.uid) return null;
  return accountsStore().users.find((x) => x.id === tok.uid) || null;
}
function setAccountCookie(req, res, user) {
  setCookie(req, res, "nexus2_account",
    sign({ uid: user.id, username: user.username, exp: Date.now() + 90 * 864e5 }, accountSecret()), 90 * 86400);
}
const msgSubscribers = new Map(); // userId -> Set<res> (SSE fallback)
const msgWsClients = new Map(); // userId -> Set<conn> (WebSocket signaling)
const msgTyping = new Map(); // "fromId>toId" -> expiresAt
const callSignals = new Map(); // userId -> [{id,from,type,payload,at}] polling fallback, 2-min TTL
function queueCallSignal(userId, item) {
  const now = Date.now();
  const list = (callSignals.get(userId) || []).filter((x) => now - x.at < 120000);
  list.push(item); callSignals.set(userId, list.slice(-80));
}
/* Website presence for the Messages "Users" list: a signed-in Messages
   account counts as "on Nexus now" while any Nexus page heartbeats
   (public/nexus-presence.js, injected into every page), or while its
   Messages WebSocket/SSE is connected. Only userId -> last-active ms is
   kept, in memory; no page, title, location or browsing data is stored
   or shown. TTL is env-tunable for tests; production default 90s with a
   ~25s heartbeat, so leaving/closing disappears within ~90 seconds. */
const sitePresence = new Map(); // userId -> last heartbeat ms
const PRESENCE_TTL_MS = (() => { const n = Number(env("NEXUS_PRESENCE_TTL_MS"));
  return Number.isFinite(n) && n >= 1000 ? Math.min(n, 600000) : 90000; })();
function markSitePresence(userId) { if (userId) sitePresence.set(userId, Date.now()); }
function sitePresent(userId) {
  const at = sitePresence.get(userId);
  if (!at) return false;
  if (Date.now() - at > PRESENCE_TTL_MS) { sitePresence.delete(userId); return false; }
  return true;
}
function pruneSitePresence() {
  const cutoff = Date.now() - PRESENCE_TTL_MS;
  for (const [uid, at] of sitePresence) if (at < cutoff) sitePresence.delete(uid);
}
function msgOnline(userId) {
  const sse = msgSubscribers.get(userId), ws = msgWsClients.get(userId);
  return !!((sse && sse.size) || (ws && ws.size) || sitePresent(userId));
}
const onNexusNow = (userId) => msgOnline(userId);
/* Free STUN servers help browsers discover their public (reflexive)
   address so WebRTC can get past standard home routers. STUN is not a
   relay: media still flows peer-to-peer. An optional TURN relay can be
   configured later with NEXUS_TURN_URLS (comma-separated turn:/turns:
   URLs) + NEXUS_TURN_USERNAME + NEXUS_TURN_CREDENTIAL in Render
   Environment; credentials are only handed to signed-in Messages
   accounts via /api/messages/rtc-config. */
/* Three diverse anycast STUN services; duplicate Google hostnames only
   added ICE gathering work. TURN (env-configured, see above) is appended
   by rtcIceServers() when present -- never hardcoded. */
const FREE_STUN_SERVERS = [
  "stun:stun.l.google.com:19302",
  "stun:stun1.l.google.com:19302",
  "stun:stun.cloudflare.com:3478",
  "stun:global.stun.twilio.com:3478",
  "stun:stun.nextcloud.com:443",
];
function rtcIceServers() {
  const servers = FREE_STUN_SERVERS.map((u) => ({ urls: [u] })); // separate entries gather in parallel
  const turnUrls = env("NEXUS_TURN_URLS").split(",").map((x) => x.trim())
    .filter((x) => /^turns?:/i.test(x)).slice(0, 4);
  if (turnUrls.length) {
    const turn = { urls: turnUrls };
    if (env("NEXUS_TURN_USERNAME")) turn.username = env("NEXUS_TURN_USERNAME");
    if (env("NEXUS_TURN_CREDENTIAL")) turn.credential = env("NEXUS_TURN_CREDENTIAL");
    servers.push(turn);
  }
  return servers;
}
const turnConfigured = () => env("NEXUS_TURN_URLS").split(",").some((x) => /^turns?:/i.test(x.trim()));
function findAccount(ref) {
  const users = accountsStore().users;
  const hit = users.find((x) => x.id === ref) || users.find((x) => x.username === normUsername(ref));
  if (hit) return hit;
  const g = messagesStore().guests.find((x) => x.id === ref || x.username === normUsername(ref));
  return g ? { ...g, guest: true } : null;
}
function publicAccount(u, viewerId) {
  if (!u) return null;
  return { id: u.id, username: u.username, displayName: u.displayName || u.username,
    guest: !!u.guest, online: msgOnline(u.id), onNexusNow: onNexusNow(u.id), lastSeenAt: u.lastSeenAt || null,
    ...(viewerId === u.id ? { discoverable: u.discoverable !== false,
      viewWebUsers: u.viewWebUsers !== false, createdAt: u.createdAt } : {}) };
}

/* ---- Messages progress autosave (server copy) ----
   Drafts/selection/settings/pins/themes/scroll/call-log sync to the
   signed-in account so progress survives a new browser too, for as long
   as server storage lasts. The browser also keeps an account-scoped
   local copy (the copy that survives a free-host reset on that device).
   Queued unsent messages stay on the sending device only. */
const PROGRESS_CONV_KEY = /^(u:[a-z0-9_.-]{3,24}|g:[A-Za-z0-9_-]{1,80})$/;
function sanitizeProgress(input) {
  const src = (input && typeof input === "object" && !Array.isArray(input)) ? input : {};
  const out = { version: 2, updatedAt: Math.min(Date.now() + 60000, Math.max(0, Number(src.updatedAt) || 0)),
    selected: null, threadOpen: !!src.threadOpen,
    navView: ["calls", "contacts", "keypad", "search"].includes(src.navView) ? src.navView : "contacts",
    drafts: {}, themes: {}, scroll: {}, pins: [], callLog: [],
    settings: {}, inputs: {} };
  const sel = src.selected;
  if (sel && sel.type === "dm" && validUsername(normUsername(sel.username)))
    out.selected = { type: "dm", username: normUsername(sel.username) };
  else if (sel && sel.type === "group" && /^[A-Za-z0-9_-]{1,80}$/.test(String(sel.id || "")))
    out.selected = { type: "group", id: String(sel.id) };
  for (const [k, v] of Object.entries(src.drafts || {}).slice(0, 200)) {
    if (!PROGRESS_CONV_KEY.test(k) || !v || typeof v !== "object") continue;
    const text = clip(String(v.text || ""), 2000);
    if (!text && !v.replyToId) continue;
    out.drafts[k] = { text, burnSeconds: [0, 10, 60, 300, 3600, 86400].includes(Number(v.burnSeconds)) ? Number(v.burnSeconds) : 0,
      replyToId: v.replyToId ? clip(String(v.replyToId), 80) : null,
      replyText: clip(String(v.replyText || ""), 180),
      updatedAt: Math.max(0, Number(v.updatedAt) || 0) };
  }
  for (const [k, v] of Object.entries(src.themes || {}).slice(0, 200))
    if (PROGRESS_CONV_KEY.test(k) && ["glass", "", "dark", "sunset", "ocean", "glitch"].includes(String(v)))
      out.themes[k] = String(v);
  for (const [k, v] of Object.entries(src.scroll || {}).slice(0, 200)) {
    if (!PROGRESS_CONV_KEY.test(k) || !v || typeof v !== "object") continue;
    out.scroll[k] = { top: Math.max(0, Math.min(1e7, Number(v.top) || 0)), atBottom: !!v.atBottom,
      updatedAt: Math.max(0, Number(v.updatedAt) || 0) };
  }
  out.pins = [...new Set((Array.isArray(src.pins) ? src.pins : []).filter((k) => PROGRESS_CONV_KEY.test(String(k))))].slice(0, 200);
  out.callLog = (Array.isArray(src.callLog) ? src.callLog : []).slice(0, 50).map((c) => ({
    name: clip(String(c?.name || ""), 80), username: c?.username ? normUsername(c.username) : null,
    groupId: c?.groupId ? clip(String(c.groupId), 80) : null, video: !!c?.video,
    dir: clip(String(c?.dir || ""), 30), at: Math.max(0, Number(c?.at) || 0) })).filter((c) => c.name && c.at);
  const st = (src.settings && typeof src.settings === "object") ? src.settings : {};
  if (typeof st.sound === "boolean") out.settings.sound = st.sound;
  if (typeof st.typingPreview === "boolean") out.settings.typingPreview = st.typingPreview;
  if (typeof st.viewWebUsers === "boolean") out.settings.viewWebUsers = st.viewWebUsers;
  const inp = (src.inputs && typeof src.inputs === "object") ? src.inputs : {};
  for (const k of ["search", "messageSearch", "keypad", "groupName", "groupMembers", "joinCode"])
    if (typeof inp[k] === "string" && inp[k]) out.inputs[k] = clip(inp[k], 300);
  return out;
}
function mergeProgress(base, incoming) {
  const a = sanitizeProgress(base), b = sanitizeProgress(incoming);
  const newer = b.updatedAt >= a.updatedAt ? b : a, older = newer === b ? a : b;
  const out = { ...older, ...newer, version: 2, updatedAt: Math.max(a.updatedAt, b.updatedAt),
    drafts: { ...older.drafts }, themes: { ...older.themes, ...newer.themes },
    scroll: { ...older.scroll }, pins: [...new Set([...older.pins, ...newer.pins])].slice(0, 200),
    settings: { ...older.settings, ...newer.settings }, inputs: { ...older.inputs, ...newer.inputs } };
  for (const [k, v] of Object.entries(newer.drafts))
    if (!out.drafts[k] || v.updatedAt >= out.drafts[k].updatedAt) out.drafts[k] = v;
  for (const [k, v] of Object.entries(newer.scroll))
    if (!out.scroll[k] || v.updatedAt >= out.scroll[k].updatedAt) out.scroll[k] = v;
  const seen = new Set();
  out.callLog = [...newer.callLog, ...older.callLog]
    .filter((c) => { const k = c.at + ":" + c.name + ":" + c.dir; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((x, y) => y.at - x.at).slice(0, 50);
  return sanitizeProgress(out);
}

/* ---- zero-signup guest rooms ----
   A guest picks a display name (no password, no account) and joins a
   group/room with an invite code/link. Guests can only see rooms they
   joined; 1:1 messaging, search and account features stay account-only. */
function guestOf(req) {
  const tok = verify(cookies(req).nexus2_guest, accountSecret()) ||
    verify(cookies(req).nexus2_guest, legacyAccountSecret());
  if (!tok || !tok.gid) return null;
  const g = messagesStore().guests.find((x) => x.id === tok.gid);
  return g ? { ...g, guest: true } : null;
}
function allActorsById() {
  const map = new Map(accountsStore().users.map((x) => [x.id, x]));
  for (const g of messagesStore().guests) map.set(g.id, { ...g, guest: true });
  return map;
}
const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newInviteCode(store) {
  for (;;) {
    const code = Array.from(crypto.randomBytes(8))
      .map((b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join("");
    if (!(store.groups || []).some((g) => g.inviteCode === code)) return code;
  }
}
const normInviteCode = (v) => String(v || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

/* ---- Web Push (VAPID + RFC 8291 aes128gcm, no dependencies) ----
   Real push when the browser supports it and the user grants permission.
   Honest limits: iPhone/iPad only for the INSTALLED Nexus PWA (iOS 16.4+),
   permission must be granted, and free-host storage can drop the VAPID
   keys/subscriptions on restart (set NEXUS_VAPID_PUBLIC_KEY /
   NEXUS_VAPID_PRIVATE_KEY in Render to pin them). */
function vapidKeys() {
  const pub = env("NEXUS_VAPID_PUBLIC_KEY"), priv = env("NEXUS_VAPID_PRIVATE_KEY");
  if (pub && priv) return { publicKey: pub, privateKey: priv };
  let st = readStore("vapid.json", null);
  if (!st || !st.publicKey || !st.privateKey) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const jwkPub = publicKey.export({ format: "jwk" });
    const raw = Buffer.concat([Buffer.from([4]),
      Buffer.from(jwkPub.x, "base64url"), Buffer.from(jwkPub.y, "base64url")]);
    st = { publicKey: raw.toString("base64url"),
      privateKey: privateKey.export({ format: "jwk" }).d };
    writeStore("vapid.json", st);
  }
  return st;
}
function vapidJwt(endpoint) {
  const { publicKey, privateKey } = vapidKeys();
  const aud = new URL(endpoint).origin;
  const head = Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({
    aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env("NEXUS_VAPID_SUBJECT") || "mailto:nexus@localhost" })).toString("base64url");
  const rawPub = Buffer.from(publicKey, "base64url");
  const key = crypto.createPrivateKey({ format: "jwk", key: {
    kty: "EC", crv: "P-256",
    x: rawPub.subarray(1, 33).toString("base64url"),
    y: rawPub.subarray(33, 65).toString("base64url"), d: privateKey } });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return head + "." + body + "." + sig;
}
function encryptPushPayload(sub, payloadText) {
  // RFC 8291 aes128gcm with RFC 8188 content encoding.
  const uaPublic = Buffer.from(sub.keys.p256dh, "base64url");
  const authSecret = Buffer.from(sub.keys.auth, "base64url");
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);
  const hkdf = (ikm, saltIn, info, len) => {
    const prk = crypto.createHmac("sha256", saltIn).update(ikm).digest();
    let out = Buffer.alloc(0), t = Buffer.alloc(0), counter = 1;
    while (out.length < len) {
      t = crypto.createHmac("sha256", prk)
        .update(Buffer.concat([t, info, Buffer.from([counter++])])).digest();
      out = Buffer.concat([out, t]);
    }
    return out.subarray(0, len);
  };
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]);
  const ikm = hkdf(shared, authSecret, keyInfo, 32);
  const cek = hkdf(ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12);
  const plain = Buffer.concat([Buffer.from(payloadText, "utf8"), Buffer.from([2])]);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(21);
  salt.copy(header, 0); header.writeUInt32BE(4096, 16); header[20] = asPublic.length;
  return Buffer.concat([header, asPublic, ciphertext]);
}
async function sendPushToUser(userId, payload) {
  try {
    const store = messagesStore();
    const subs = store.pushSubs.filter((x) => x.userId === userId);
    if (!subs.length) return;
    const { publicKey } = vapidKeys();
    const dead = [];
    await Promise.allSettled(subs.map(async (sub) => {
      try {
        const body = encryptPushPayload(sub, JSON.stringify(payload));
        const res = await fetch(sub.endpoint, { method: "POST", body,
          headers: { "Content-Type": "application/octet-stream",
            "Content-Encoding": "aes128gcm", TTL: "86400", Urgency: "high",
            Authorization: `vapid t=${vapidJwt(sub.endpoint)}, k=${publicKey}` } });
        if (res.status === 404 || res.status === 410) dead.push(sub.endpoint);
      } catch {}
    }));
    if (dead.length) {
      const fresh = messagesStore();
      fresh.pushSubs = fresh.pushSubs.filter((x) => !dead.includes(x.endpoint));
      saveMessages(fresh);
    }
  } catch {}
}
function notifyPush(userIds, payload, exceptId) {
  for (const uid of userIds) if (uid !== exceptId) sendPushToUser(uid, payload);
}
function emitMessageEvent(userId, event, data) {
  const set = msgSubscribers.get(userId);
  if (set && set.size) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of [...set]) { try { res.write(payload); } catch { set.delete(res); } }
  }
  const wsSet = msgWsClients.get(userId);
  if (wsSet && wsSet.size)
    for (const conn of [...wsSet]) wsSendJson(conn, { event, data });
}
/* Shared WebRTC signaling relay for HTTP POST and WebSocket transports.
   Only connection details (ring/offer/answer/ICE/accept/reject/busy/end)
   pass through this middleman; audio/video itself is peer-to-peer. */
const CALL_SIGNAL_TYPES = new Set(["ring", "offer", "answer", "ice", "accept", "reject", "busy", "end", "group-roster", "camera-state"]);
function relayCallSignal(me, other, body) {
  if (!other || other.id === me.id) return { status: 404, error: "That Nexus user was not found." };
  const type = String(body?.type || "");
  if (!CALL_SIGNAL_TYPES.has(type)) return { status: 400, error: "Unknown call signal." };
  const payload = body.payload && typeof body.payload === "object" && !Array.isArray(body.payload) ? body.payload : {};
  let payloadJson = "";
  try { payloadJson = JSON.stringify(payload); } catch { return { status: 400, error: "Bad call signal payload." }; }
  if (payloadJson.length > 110000) return { status: 413, error: "Call signal too large." };
  const store = messagesStore();
  if (payload.groupCall && payload.groupId) {
    const g = (store.groups || []).find((x) => x.id === payload.groupId);
    if (!g || !g.memberIds.includes(me.id) || !g.memberIds.includes(other.id))
      return { status: 403, error: "Group call: both people must be in that group." };
  }
  if (store.blocks.some((b) => b.from === other.id && b.to === me.id))
    return { status: 403, error: "You cannot call this person." };
  if (store.blocks.some((b) => b.from === me.id && b.to === other.id))
    return { status: 403, error: "You blocked this person. Unblock them to call." };
  const item = { id: id(), type, callId: clip(String(body.callId || ""), 80),
    video: !!body.video, payload, at: Date.now(), from: publicAccount(me, other.id) };
  queueCallSignal(other.id, item); // polling fallback copy, 2-min TTL
  emitMessageEvent(other.id, "call", item); // WebSocket first, SSE too
  return { ok: true, online: msgOnline(other.id), item };
}

/* ================= WebSocket signaling server (no dependencies) =================
   RFC 6455 implemented directly on the HTTP upgrade: Render terminates
   TLS and forwards the upgrade, so browsers connect with wss:// on the
   same origin -- no Socket.io, no extra service, no npm packages.
   Auth is the same Nexus Messages account cookie; cross-site origins
   are rejected. SSE (/api/messages/events) and polling stay as
   fallbacks if a network blocks WebSockets. */
const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const WS_MAX_MESSAGE = 128 * 1024; // SDP offers fit comfortably
function wsAcceptKey(key) {
  return crypto.createHash("sha1").update(String(key) + WS_GUID).digest("base64");
}
function wsEncodeFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload));
  let header;
  if (data.length < 126) { header = Buffer.alloc(2); header[1] = data.length; }
  else if (data.length < 65536) { header = Buffer.alloc(4); header[1] = 126; header.writeUInt16BE(data.length, 2); }
  else { header = Buffer.alloc(10); header[1] = 127; header.writeBigUInt64BE(BigInt(data.length), 2); }
  header[0] = 0x80 | opcode;
  return Buffer.concat([header, data]);
}
function wsSendJson(conn, obj) {
  if (!conn || conn.closed || conn.socket.destroyed) return false;
  if (conn.socket.writableLength > 1024 * 1024) { try { conn.socket.destroy(); } catch {} return false; }
  try { conn.socket.write(wsEncodeFrame(0x1, JSON.stringify(obj))); return true; }
  catch { return false; }
}
function wsClose(conn, code = 1000, reason = "") {
  if (!conn || conn.closed) return;
  conn.closed = true;
  try {
    const body = Buffer.alloc(2 + Buffer.byteLength(reason));
    body.writeUInt16BE(code, 0); body.write(reason, 2);
    conn.socket.end(wsEncodeFrame(0x8, body));
  } catch { try { conn.socket.destroy(); } catch {} }
}
function closeMsgWsClients(userId) {
  const set = msgWsClients.get(userId);
  if (set) for (const conn of [...set]) wsClose(conn, 1000, "signed out");
}
function handleMessagesWsUpgrade(req, socket, head) {
  const deny = (status, text) => {
    try { socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }
    catch { try { socket.destroy(); } catch {} }
  };
  let u;
  try { u = new URL(req.url, "http://localhost"); } catch { return deny(400, "Bad Request"); }
  if (u.pathname !== "/api/messages/ws") return deny(404, "Not Found");
  const blockedFor = abuseBlocked(req);
  if (blockedFor) return deny(429, "Too Many Requests");
  const origin = String(req.headers.origin || "");
  if (origin) {
    let originHost = ""; try { originHost = new URL(origin).host; } catch { originHost = "invalid"; }
    if (originHost !== String(req.headers.host || "")) { noteAbuse(req, "ws_csrf_origin"); return deny(403, "Forbidden"); }
  }
  const key = String(req.headers["sec-websocket-key"] || "");
  let keyBytes = null;
  try { keyBytes = Buffer.from(key, "base64"); } catch {}
  if (String(req.headers.upgrade || "").toLowerCase() !== "websocket" ||
      !String(req.headers.connection || "").toLowerCase().includes("upgrade") ||
      String(req.headers["sec-websocket-version"] || "") !== "13" ||
      !keyBytes || keyBytes.length !== 16)
    return deny(400, "Bad Request");
  const me = accountOf(req) || guestOf(req);
  if (!me) return deny(401, "Unauthorized");
  const existing = msgWsClients.get(me.id);
  if (existing && existing.size >= 8) return deny(429, "Too Many Requests");

  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\n" +
    "Connection: Upgrade\r\n" +
    `Sec-WebSocket-Accept: ${wsAcceptKey(key)}\r\n\r\n`);
  socket.setNoDelay(true);
  const conn = { socket, userId: me.id, buffer: Buffer.alloc(0), fragments: [],
    fragmentBytes: 0, closed: false, lastPongAt: Date.now(), signalWindow: [] };
  if (!msgWsClients.has(me.id)) msgWsClients.set(me.id, new Set());
  msgWsClients.get(me.id).add(conn);
  if (!me.guest) touchAccount(me);
  wsSendJson(conn, { event: "ready", data: { user: publicAccount(me, me.id),
    transport: "websocket", now: Date.now() } });

  const heartbeat = setInterval(() => {
    if (conn.closed) return;
    if (Date.now() - conn.lastPongAt > 70000) { try { socket.destroy(); } catch {} return; }
    try { socket.write(wsEncodeFrame(0x9, Buffer.from("nexus"))); } catch {}
  }, 25000);
  const cleanup = () => {
    clearInterval(heartbeat); conn.closed = true;
    const set = msgWsClients.get(me.id);
    if (set) { set.delete(conn); if (!set.size) msgWsClients.delete(me.id); }
  };
  socket.on("close", cleanup);
  socket.on("error", cleanup);

  const onTextMessage = (text) => {
    let msg;
    try { msg = JSON.parse(text); } catch { return wsClose(conn, 1007, "bad json"); }
    if (!msg || typeof msg !== "object") return;
    if (msg.kind === "ping") { wsSendJson(conn, { kind: "pong", at: Date.now() }); return; }
    if (msg.kind === "typing") {
      const typing = msg.typing !== false;
      if (msg.groupId) {
        const store = messagesStore();
        const g = (store.groups || []).find((x) => x.id === String(msg.groupId));
        if (!g || !g.memberIds.includes(me.id)) return;
        if (typing) msgTyping.set(me.id + ">group:" + g.id, Date.now() + 6000);
        else msgTyping.delete(me.id + ">group:" + g.id);
        emitGroupEvent(g, "group-typing", { groupId: g.id, from: publicAccount(me, null), typing,
          preview: typing && msg.preview ? clip(String(msg.preview), 200) : null }, me.id);
        return;
      }
      const other = findAccount(msg.to || "");
      if (!other || other.id === me.id) return;
      if (typing) msgTyping.set(me.id + ">" + other.id, Date.now() + 6000);
      else msgTyping.delete(me.id + ">" + other.id);
      emitMessageEvent(other.id, "typing", { from: publicAccount(me, other.id), typing,
        preview: typing && msg.preview ? clip(String(msg.preview), 200) : null });
      return;
    }
    if (msg.kind !== "call-signal") {
      wsSendJson(conn, { kind: "error", ackId: clip(String(msg.ackId || ""), 80), error: "Unknown message kind." });
      return;
    }
    const now = Date.now();
    conn.signalWindow = conn.signalWindow.filter((t) => now - t < 60000);
    if (conn.signalWindow.length >= 240 || rateLimited(req, "msg-call-signal", 240, 60000)) {
      wsSendJson(conn, { kind: "ack", ackId: clip(String(msg.ackId || ""), 80),
        ok: false, status: 429, error: "Call signaling rate limit." });
      return;
    }
    conn.signalWindow.push(now);
    const other = findAccount(msg.to || "");
    const result = relayCallSignal(me, other, msg);
    wsSendJson(conn, { kind: "ack", ackId: clip(String(msg.ackId || ""), 80),
      ok: !!result.ok, online: !!result.online, status: result.status || 200,
      ...(result.error ? { error: result.error } : {}) });
  };

  const onData = (chunk) => {
    conn.buffer = conn.buffer.length ? Buffer.concat([conn.buffer, chunk]) : chunk;
    for (;;) {
      const buf = conn.buffer;
      if (buf.length < 2) return;
      const fin = !!(buf[0] & 0x80), rsv = buf[0] & 0x70, opcode = buf[0] & 0x0f;
      const masked = !!(buf[1] & 0x80);
      let len = buf[1] & 0x7f, offset = 2;
      if (len === 126) { if (buf.length < offset + 2) return; len = buf.readUInt16BE(offset); offset += 2; }
      else if (len === 127) {
        if (buf.length < offset + 8) return;
        const big = buf.readBigUInt64BE(offset); offset += 8;
        if (big > BigInt(WS_MAX_MESSAGE)) return wsClose(conn, 1009, "message too large");
        len = Number(big);
      }
      if (rsv || !masked) return wsClose(conn, 1002, "protocol error"); // clients must mask
      if (opcode >= 0x8 && (!fin || len > 125)) return wsClose(conn, 1002, "bad control frame");
      if (len > WS_MAX_MESSAGE) return wsClose(conn, 1009, "message too large");
      if (buf.length < offset + 4 + len) return;
      const mask = buf.subarray(offset, offset + 4); offset += 4;
      const payload = Buffer.from(buf.subarray(offset, offset + len));
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      conn.buffer = buf.subarray(offset + len);
      if (opcode === 0x9) { try { socket.write(wsEncodeFrame(0xA, payload)); } catch {} continue; }
      if (opcode === 0xA) { conn.lastPongAt = Date.now(); continue; }
      if (opcode === 0x8) { wsClose(conn, 1000); return; }
      if (opcode === 0x2) return wsClose(conn, 1003, "text only");
      if (opcode === 0x1 || opcode === 0x0) {
        conn.fragments.push(payload); conn.fragmentBytes += payload.length;
        if (conn.fragmentBytes > WS_MAX_MESSAGE) return wsClose(conn, 1009, "message too large");
        if (!fin) continue;
        const text = Buffer.concat(conn.fragments).toString("utf8");
        conn.fragments = []; conn.fragmentBytes = 0;
        onTextMessage(text);
        if (conn.closed) return;
        continue;
      }
      return wsClose(conn, 1002, "bad opcode");
    }
  };
  socket.on("data", onData);
  if (head && head.length) onData(head);
}
function touchAccount(user) {
  user.lastSeenAt = new Date().toISOString();
  const d = accountsStore(); const i = d.users.findIndex((x) => x.id === user.id);
  if (i >= 0) { d.users[i].lastSeenAt = user.lastSeenAt; saveAccounts(d); }
}

/* One inbox snapshot (DMs + groups/rooms + unread) returned WITH
   sign-in / register / session check, so chats appear immediately in
   the same response instead of waiting for a second request. */
function messagesInboxSnapshot(actor, isGuest) {
  const store = messagesStore(); const byId = allActorsById();
  const groupRow = (g) => {
    const gmsgs = store.messages.filter((m) => m.groupId === g.id);
    const last = gmsgs[gmsgs.length - 1] || null;
    const typingUsers = g.memberIds.filter((mid) => mid !== actor.id &&
      (msgTyping.get(mid + ">group:" + g.id) || 0) > Date.now())
      .map((mid) => byId.get(mid)?.displayName || byId.get(mid)?.username).filter(Boolean);
    return { group: publicGroup(g, actor.id, byId),
      lastMessage: last ? { id: last.id, fromMe: last.from === actor.id, system: !!last.system,
        text: clip((!isGuest && last.from !== actor.id && !last.system && byId.get(last.from)
          ? (byId.get(last.from).displayName || byId.get(last.from).username) + ": " : "") + last.text, 160),
        at: last.at } : null,
      unread: gmsgs.filter((m) => m.from !== actor.id && !m.system && !(m.readBy || {})[actor.id]).length,
      typingUsers };
  };
  const groups = (store.groups || []).filter((g) => g.memberIds.includes(actor.id))
    .map(groupRow).sort((a, b) => (b.lastMessage?.at || b.group.updatedAt || 0) - (a.lastMessage?.at || a.group.updatedAt || 0));
  if (isGuest) return { conversations: [], groups, guest: true,
    unreadTotal: groups.reduce((n, c) => n + c.unread, 0) };
  const blockedByMe = new Set(store.blocks.filter((b) => b.from === actor.id).map((b) => b.to));
  const conv = new Map();
  for (const m of store.messages) {
    if (m.groupId || (m.from !== actor.id && m.to !== actor.id)) continue;
    const otherId = m.from === actor.id ? m.to : m.from;
    if (!byId.has(otherId)) continue;
    const cur = conv.get(otherId) || { user: publicAccount(byId.get(otherId), actor.id), lastMessage: null, unread: 0,
      blocked: blockedByMe.has(otherId), typing: (msgTyping.get(otherId + ">" + actor.id) || 0) > Date.now() };
    if (!cur.lastMessage || m.at > cur.lastMessage.at)
      cur.lastMessage = { id: m.id, fromMe: m.from === actor.id, text: clip(m.text, 160), at: m.at, readAt: m.readAt || null };
    if (m.to === actor.id && !m.readAt) cur.unread++;
    conv.set(otherId, cur);
  }
  const list = [...conv.values()].sort((a, b) => (b.lastMessage?.at || 0) - (a.lastMessage?.at || 0));
  return { conversations: list, groups,
    unreadTotal: list.reduce((n, c) => n + c.unread, 0) + groups.reduce((n, c) => n + c.unread, 0) };
}
async function handleMessagesApi(req, res, u, p) {
  const me = accountOf(req);
  const guest = me ? null : guestOf(req);
  const actor = me || guest; // account, or zero-signup guest-room visitor
  try { const _st = messagesStore(); if (pruneBurned(_st)) saveMessages(_st); } catch {}
  const needMe = () => { if (!me) { json(res, 401, { error: "Sign in to Nexus Messages first.", code: "messages_signin" }); return false; } return true; };
  if (p === "/api/messages/me" && req.method === "GET") {
    /* Sliding 90-day session: every visit renews the cookie, so an active
       user stays signed in across browser restarts and redeploys (the
       signing secret is stable when a Render secret variable is set). */
    if (me) { setAccountCookie(req, res, me); markSitePresence(me.id); }
    else if (guest) setCookie(req, res, "nexus2_guest",
      sign({ gid: guest.id, exp: Date.now() + 90 * 864e5 }, accountSecret()), 90 * 86400);
    return json(res, 200, { user: publicAccount(actor, actor?.id), guest: !!guest,
      redirect: actor ? "/messages" : null,
      progress: me ? (messagesStore().progressByUser[me.id] || null) : null,
      inbox: actor ? messagesInboxSnapshot(actor, !!guest) : null,
      note: "Nexus Messages is inside Nexus only — not SMS. Progress autosaves on this device and to your account; free-host server storage can still reset on restart." });
  }
  if (p === "/api/messages/guest" && req.method === "POST") {
    /* Zero-signup guest room identity: display name only, no password.
       Guests can only join rooms by invite code/link. */
    if (rateLimited(req, "msg-guest", 30, 60000)) return json(res, 429, { error: "Slow down a little." });
    const body = await readJson(req, 5000).catch(() => ({}));
    const name = clip(String(body.name || "").replace(/[<>]/g, "").trim(), 40);
    if (!name) return json(res, 400, { error: "Type a display name to join as a guest." });
    if (guest && guest.displayName === name)
      return json(res, 200, { ok: true, user: publicAccount(guest, guest.id), guest: true, redirect: "/messages" });
    const store = messagesStore();
    const suffix = crypto.randomBytes(3).toString("hex");
    const g = { id: "guest:" + id(), username: "guest-" + suffix, displayName: name,
      createdAt: new Date().toISOString(), lastSeenAt: new Date().toISOString() };
    store.guests.push(g); saveMessages(store);
    setCookie(req, res, "nexus2_guest",
      sign({ gid: g.id, exp: Date.now() + 90 * 864e5 }, accountSecret()), 90 * 86400);
    return json(res, 201, { ok: true, user: publicAccount({ ...g, guest: true }, g.id), guest: true, redirect: "/messages" });
  }
  if (p === "/api/messages/invite" && req.method === "GET") {
    const code = normInviteCode(u.searchParams.get("code"));
    const store = messagesStore();
    const g = (store.groups || []).find((x) => x.inviteCode && x.inviteCode === code);
    if (!g) return json(res, 404, { error: "That invite code was not found. Check the code or link." });
    return json(res, 200, { group: { id: g.id, name: g.name, memberCount: g.memberIds.length },
      alreadyMember: !!(actor && g.memberIds.includes(actor.id)) });
  }
  if (p === "/api/messages/register" && req.method === "POST") {
    /* No limit on account creations (Murali, 2026-12-31): no per-IP/hour
       cap and no total-account cap. Basic validation stays: username
       format, reserved names, taken-name check, 8+ character password,
       scrypt hashing with a random salt (never stored plain). */
    const body = await readJson(req, 10000);
    const username = normUsername(body.username);
    const displayName = clip(String(body.displayName || username).replace(/[<>]/g, "").trim(), 40) || username;
    const password = String(body.password || "");
    if (!validUsername(username)) return json(res, 400, { error: "Username must be 3-24 characters: letters, numbers, _ . -" });
    if (["nexus", "admin", "system", "support", "guest", "ai"].includes(username)) return json(res, 400, { error: "That username is reserved." });
    if (password.length < 8) return json(res, 400, { error: "Password must be at least 8 characters. It is only for Nexus Messages — do not reuse an important password." });
    const d = accountsStore();
    if (d.users.some((x) => x.username === username)) return json(res, 409, { error: "That username is taken. Try another, or sign in with it.", code: "username_taken" });
    const salt = crypto.randomBytes(16).toString("hex");
    const user = { id: id(), username, displayName, salt, hash: hashAccountPassword(password, salt),
      discoverable: body.discoverable !== false, viewWebUsers: body.viewWebUsers !== false,
      createdAt: new Date().toISOString(), lastSeenAt: new Date().toISOString() };
    d.users.push(user); saveAccounts(d); setAccountCookie(req, res, user); markSitePresence(user.id);
    audit("messages_register", username);
    return json(res, 201, { ok: true, user: publicAccount(user, user.id), redirect: "/messages", progress: null, inbox: messagesInboxSnapshot(user, false) });
  }
  if (p === "/api/messages/login" && req.method === "POST") {
    const body = await readJson(req, 10000).catch(() => ({}));
    const username = normUsername(body.username);
    if (!username || !String(body.password || ""))
      return json(res, 400, { error: "Enter your Nexus Messages username and password.", code: "missing_fields" });
    /* Only FAILED tries count toward the limit (successes used to eat the
       same 10/5min budget, locking out shared IPs / repeat sign-ins). */
    const failKey = "msg-login-fail:" + clientIp(req);
    const fails = buckets.get(failKey);
    if (fails && Date.now() < fails.reset && fails.count >= 10)
      return abuse429(res, Math.ceil((fails.reset - Date.now()) / 1000),
        "Too many wrong sign-in tries. Wait a few minutes, then try again — or create a new account.");
    const user = accountsStore().users.find((x) => x.username === username);
    const ok = user && crypto.timingSafeEqual(
      Buffer.from(hashAccountPassword(String(body.password || ""), user.salt), "hex"),
      Buffer.from(user.hash, "hex"));
    if (!ok) { rateLimited(req, "msg-login-fail", 10, 5 * 60000);
      await new Promise((r) => setTimeout(r, 700));
      return json(res, 401, { code: user ? "bad_credentials" : "account_not_found",
        error: user ? "Wrong password for @" + username + ". Check caps lock and try again."
                    : "We could not find @" + username + " on the server. If this is your account, Nexus will restore it from this device, or you can create it again with the same username." }); }
    buckets.delete(failKey);
    setAccountCookie(req, res, user); touchAccount(user); markSitePresence(user.id);
    return json(res, 200, { ok: true, user: publicAccount(user, user.id), redirect: "/messages",
      progress: messagesStore().progressByUser[user.id] || null,
      inbox: messagesInboxSnapshot(user, false) });
  }
  if (p === "/api/messages/logout" && req.method === "POST") {
    if (actor) { closeMsgWsClients(actor.id); sitePresence.delete(actor.id); }
    setCookie(req, res, "nexus2_account", "", 0);
    setCookie(req, res, "nexus2_guest", "", 0);
    return json(res, 200, { ok: true });
  }
  const GUEST_ALLOWED = ["/api/messages/conversations", "/api/messages/group",
    "/api/messages/group/send", "/api/messages/group/typing", "/api/messages/group/read",
    "/api/messages/group/leave", "/api/messages/groups/join", "/api/messages/react",
    "/api/messages/media", "/api/messages/poll", "/api/messages/events",
    "/api/messages/rtc-config", "/api/messages/call/signal", "/api/messages/call/signals",
    "/api/messages/location", "/api/messages/link-preview", "/api/messages/watch",
    "/api/messages/search-messages"];
  if (!me && !(guest && (GUEST_ALLOWED.includes(p) || p.startsWith("/api/messages/media/")))) {
    if (!needMe()) return;
  }
  const usersById = () => allActorsById();
  const findUser = (ref) => {
    const users = accountsStore().users;
    return users.find((x) => x.id === ref) || users.find((x) => x.username === normUsername(ref)) || null;
  };
  if (p === "/api/messages/rtc-config" && req.method === "GET") {
    return json(res, 200, { iceServers: rtcIceServers(), turnConfigured: turnConfigured(),
      signaling: { websocket: "/api/messages/ws", fallback: ["sse", "poll"] } });
  }
  if (p === "/api/messages/settings" && req.method === "POST") {
    const body = await readJson(req, 10000);
    const d = accountsStore(); const user = d.users.find((x) => x.id === me.id);
    if (typeof body.discoverable === "boolean") user.discoverable = body.discoverable;
    if (typeof body.viewWebUsers === "boolean") user.viewWebUsers = body.viewWebUsers;
    if (body.displayName) user.displayName = clip(String(body.displayName).replace(/[<>]/g, "").trim(), 40) || user.displayName;
    saveAccounts(d);
    return json(res, 200, { ok: true, user: publicAccount(user, user.id) });
  }
  if (p === "/api/messages/progress" && req.method === "GET") {
    if (!needMe()) return;
    return json(res, 200, { progress: messagesStore().progressByUser[me.id] || null });
  }
  if (p === "/api/messages/progress" && req.method === "POST") {
    if (!needMe()) return;
    if (rateLimited(req, "msg-progress", 240, 60000)) return json(res, 429, { error: "Slow down a little." });
    const body = await readJson(req, 256000);
    const store = messagesStore();
    const merged = mergeProgress(store.progressByUser[me.id] || null, body.progress || body);
    store.progressByUser[me.id] = merged; saveMessages(store);
    return json(res, 200, { ok: true, progress: merged, savedAt: Date.now() });
  }
  if (p === "/api/messages/export" && req.method === "GET") {
    /* Own-data backup (no password/hash, no other people's private data
       beyond conversations this account is part of). */
    if (!needMe()) return;
    const store = messagesStore(); const byId = usersById();
    const myGroups = (store.groups || []).filter((g) => g.memberIds.includes(me.id));
    const groupIds = new Set(myGroups.map((g) => g.id));
    const msgs = store.messages.filter((m) =>
      (m.groupId && groupIds.has(m.groupId)) || (!m.groupId && (m.from === me.id || m.to === me.id)))
      .slice(-5000).map((m) => m.groupId ? groupMessageView(m, me.id, byId) : dmMessageView(m, me.id, byId));
    return json(res, 200, { exportedAt: new Date().toISOString(), app: "Nexus Messages",
      account: publicAccount(me, me.id), progress: store.progressByUser[me.id] || null,
      groups: myGroups.map((g) => publicGroup(g, me.id, byId)), messages: msgs,
      note: "Backup of your Nexus Messages progress/conversations. It does not contain your password." });
  }
  if (p === "/api/messages/presence" && req.method === "POST") {
    /* Lightweight "I am on the Nexus website" heartbeat. Signed-in
       Messages accounts only (guests never reach here: needMe gate
       above). The body is ignored on purpose — no page/title/location
       is accepted, stored, or shown to anyone. A user's own visibility
       follows Findable + blocks, not their View-web-users viewing
       preference, so turning the toggle off hides others from you
       without making you invisible. */
    if (rateLimited(req, "msg-presence", 240, 60000)) return json(res, 429, { error: "Slow down a little." });
    await readJson(req, 2000).catch(() => ({}));
    markSitePresence(me.id);
    return json(res, 200, { ok: true, ttlMs: PRESENCE_TTL_MS, heartbeatMs: 25000 });
  }
  if (p === "/api/messages/web-users" && req.method === "GET") {
    /* "View web users" list = people on the Nexus website right now.
       Off = no web users are returned at all. On = only accounts that
       are currently present (heartbeat / Messages socket), chose
       Findable, minus self and blocks (either direction). Offline
       findable accounts are NOT listed. Guests never get the list. */
    if (rateLimited(req, "msg-web-users", 120, 60000)) return json(res, 429, { error: "Slow down a little." });
    if (me.viewWebUsers === false) return json(res, 200, { users: [], viewWebUsers: false });
    pruneSitePresence();
    const store = messagesStore();
    const blocked = new Set(store.blocks
      .filter((b) => b.from === me.id || b.to === me.id)
      .map((b) => b.from === me.id ? b.to : b.from));
    const users = accountsStore().users
      .filter((x) => x.id !== me.id && x.discoverable !== false && !blocked.has(x.id) && onNexusNow(x.id))
      .map((x) => publicAccount(x, me.id))
      .sort((a, b) => String(a.displayName).localeCompare(String(b.displayName)))
      .slice(0, 50);
    return json(res, 200, { users, viewWebUsers: true, presence: true, ttlMs: PRESENCE_TTL_MS });
  }
  if (p === "/api/messages/search" && req.method === "GET") {
    if (rateLimited(req, "msg-search", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
    if (me.viewWebUsers === false) return json(res, 200, { users: [], viewWebUsers: false });
    const q = normUsername(u.searchParams.get("q") || "");
    if (q.length < 2) return json(res, 200, { users: [] });
    const store = messagesStore();
    const blocked = new Set(store.blocks
      .filter((b) => b.from === me.id || b.to === me.id)
      .map((b) => b.from === me.id ? b.to : b.from));
    const users = accountsStore().users
      .filter((x) => x.id !== me.id && x.discoverable !== false && !blocked.has(x.id) &&
        (x.username.includes(q) || String(x.displayName || "").toLowerCase().includes(q)))
      .slice(0, 20).map((x) => publicAccount(x, me.id));
    return json(res, 200, { users });
  }
  if (p === "/api/messages/conversations" && req.method === "GET") {
    return json(res, 200, messagesInboxSnapshot(actor, !me));
  }
  if (p === "/api/messages/conversation" && req.method === "GET") {
    const other = findUser(u.searchParams.get("with") || "");
    if (!other || other.id === me.id) return json(res, 404, { error: "That Nexus user was not found." });
    const store = messagesStore();
    const after = Number(u.searchParams.get("after") || 0);
    const msgs = store.messages
      .filter((m) => ((m.from === me.id && m.to === other.id) || (m.from === other.id && m.to === me.id)) && m.at > after)
      .slice(-200)
      .map((m) => dmMessageView(m, me.id, usersById()));
    return json(res, 200, { user: publicAccount(other, me.id), messages: msgs,
      blocked: store.blocks.some((b) => b.from === me.id && b.to === other.id),
      typing: (msgTyping.get(other.id + ">" + me.id) || 0) > Date.now() });
  }
  if (p === "/api/messages/send" && req.method === "POST") {
    if (rateLimited(req, "msg-send", 60, 60000)) return json(res, 429, { error: "Slow down a little — message rate limit." });
    const body = await readJson(req, 20000);
    const other = findUser(body.to || "");
    if (!other || other.id === me.id) return json(res, 404, { error: "That Nexus user was not found." });
    const text = clip(String(body.text || "").trim(), 2000);
    if (!text) return json(res, 400, { error: "Type a message." });
    if (looksSpammy(text)) return json(res, 400, { error: "That message looked like spam and was not sent." });
    const store = messagesStore();
    if (store.blocks.some((b) => b.from === other.id && b.to === me.id))
      return json(res, 403, { error: "You cannot message this person." });
    if (store.blocks.some((b) => b.from === me.id && b.to === other.id))
      return json(res, 403, { error: "You blocked this person. Unblock them to message." });
    const clientId = clip(String(body.clientId || ""), 80);
    const dupe = clientId && store.messages.find((m) => m.from === me.id && m.clientId === clientId);
    if (dupe) return json(res, 200, { ok: true, message: dmMessageView(dupe, me.id, usersById()) });
    const replySrc = body.replyToId ? store.messages.find((m) => m.id === String(body.replyToId) &&
      !m.groupId && (m.from === me.id || m.to === me.id)) : null;
    const msg = { id: id(), from: me.id, to: other.id, text, at: Date.now(), readAt: null, clientId,
      expiresAt: burnExpiry(body), fogNote: body.fogNote === true,
      replyTo: replySrc ? { id: replySrc.id, text: replySrc.text || (replySrc.media ? "📎 " + replySrc.media.kind : ""),
        fromName: replySrc.from === me.id ? (me.displayName || me.username) : (other.displayName || other.username) } : null };
    store.messages.push(msg); saveMessages(store); touchAccount(me);
    msgTyping.delete(me.id + ">" + other.id);
    const payload = { message: dmMessageView(msg, other.id, usersById()),
      from: publicAccount(me, other.id) };
    emitMessageEvent(other.id, "message", payload);
    emitMessageEvent(me.id, "sent", { message: dmMessageView(msg, me.id, usersById()), to: publicAccount(other, me.id) });
    notifyPush([other.id], { title: (me.displayName || me.username) + " · Nexus Messages",
      body: clip(msg.text, 120), url: "/messages?with=" + encodeURIComponent(me.username),
      tag: "dm-" + me.id }, me.id);
    return json(res, 201, { ok: true, message: dmMessageView(msg, me.id, usersById()) });
  }
  if (p === "/api/messages/typing" && req.method === "POST") {
    if (rateLimited(req, "msg-typing", 120, 60000)) return json(res, 429, { error: "Slow down." });
    const body = await readJson(req, 5000);
    const other = findUser(body.to || "");
    if (!other) return json(res, 404, { error: "That Nexus user was not found." });
    const typing = body.typing !== false;
    if (typing) msgTyping.set(me.id + ">" + other.id, Date.now() + 6000);
    else msgTyping.delete(me.id + ">" + other.id);
    emitMessageEvent(other.id, "typing", { from: publicAccount(me, other.id), typing,
      preview: typing && body.preview ? clip(String(body.preview), 200) : null });
    return json(res, 200, { ok: true });
  }
  if (p === "/api/messages/read" && req.method === "POST") {
    const body = await readJson(req, 5000);
    const other = findUser(body.with || body.to || "");
    if (!other) return json(res, 404, { error: "That Nexus user was not found." });
    const store = messagesStore(); const now = Date.now(); let changed = 0;
    for (const m of store.messages)
      if (m.from === other.id && m.to === me.id && !m.readAt) { m.readAt = now; changed++; }
    if (changed) { saveMessages(store);
      emitMessageEvent(other.id, "read", { by: publicAccount(me, other.id), readAt: now }); }
    return json(res, 200, { ok: true, read: changed, readAt: now });
  }
  if (p === "/api/messages/block" && req.method === "POST") {
    const body = await readJson(req, 5000);
    const other = findUser(body.to || body.with || "");
    if (!other || other.id === me.id) return json(res, 404, { error: "That Nexus user was not found." });
    const store = messagesStore();
    if (body.blocked === false) store.blocks = store.blocks.filter((b) => !(b.from === me.id && b.to === other.id));
    else if (!store.blocks.some((b) => b.from === me.id && b.to === other.id))
      store.blocks.push({ from: me.id, to: other.id, at: Date.now() });
    saveMessages(store);
    return json(res, 200, { ok: true, blocked: body.blocked !== false });
  }
  /* ---------- group chats ---------- */
  const findGroup = (store, gid) => (store.groups || []).find((g) => g.id === String(gid || "")) || null;
  const groupOr404 = (store, gid) => {
    const g = findGroup(store, gid);
    if (!g) { json(res, 404, { error: "That group was not found." }); return null; }
    if (!g.memberIds.includes(actor.id)) { json(res, 403, { error: "You are not in that group." }); return null; }
    return g;
  };
  const resolveMembers = (store, refs) => {
    const out = [], missing = [];
    for (const ref of (Array.isArray(refs) ? refs : [])) {
      const u = findUser(ref);
      if (!u) missing.push(clip(String(ref), 30));
      else if (u.id !== actor.id && !out.some((x) => x.id === u.id)) out.push(u);
    }
    return { out, missing };
  };
  const blockBetween = (store, aId, bId) => store.blocks.some((b) =>
    (b.from === aId && b.to === bId) || (b.from === bId && b.to === aId));
  if (p === "/api/messages/groups/create" && req.method === "POST") {
    if (!me) return json(res, 401, { error: "Create a Nexus Messages account to start a group. Guests can join with an invite code." });
    if (rateLimited(req, "msg-group-create", 30, 60000)) return json(res, 429, { error: "Slow down a little." });
    const body = await readJson(req, 20000).catch(() => ({}));
    const name = clip(String(body.name || "").replace(/[<>]/g, "").trim(), 60);
    if (!name) return json(res, 400, { error: "Give the group a name." });
    const store = messagesStore();
    const { out: members, missing } = resolveMembers(store, body.members);
    if (missing.length) return json(res, 404, { error: "No Nexus Messages account named @" + missing[0] + ". Check the username." });
    if (!members.length) return json(res, 400, { error: "Add at least one other person by Nexus username." });
    if (members.length + 1 > GROUP_MAX_MEMBERS) return json(res, 400, { error: "Groups are limited to " + GROUP_MAX_MEMBERS + " people." });
    const blockedOne = members.find((x) => blockBetween(store, actor.id, x.id));
    if (blockedOne) return json(res, 403, { error: "You cannot add @" + blockedOne.username + " (blocked)." });
    const g = { id: id(), name, ownerId: actor.id, inviteCode: newInviteCode(store),
      memberIds: [actor.id, ...members.map((x) => x.id)],
      createdAt: Date.now(), updatedAt: Date.now() };
    store.groups.push(g);
    const sys = { id: id(), groupId: g.id, from: actor.id, to: null, system: true,
      text: (actor.displayName || actor.username) + " created the group", at: Date.now(), readBy: { [actor.id]: Date.now() } };
    store.messages.push(sys); saveMessages(store); touchAccount(me);
    const byId = usersById();
    emitGroupEvent(g, "group-updated", { group: publicGroup(g, null, byId), action: "created" }, actor.id);
    return json(res, 201, { ok: true, group: publicGroup(g, actor.id, byId) });
  }
  if (p === "/api/messages/group" && req.method === "GET") {
    const store = messagesStore();
    const g = groupOr404(store, u.searchParams.get("id")); if (!g) return;
    const byId = usersById();
    const after = Number(u.searchParams.get("after") || 0);
    const msgs = store.messages.filter((m) => m.groupId === g.id && m.at > after)
      .slice(-200).map((m) => groupMessageView(m, actor.id, byId));
    const typingUsers = g.memberIds.filter((mid) => mid !== actor.id &&
      (msgTyping.get(mid + ">group:" + g.id) || 0) > Date.now())
      .map((mid) => byId.get(mid)?.displayName || byId.get(mid)?.username).filter(Boolean);
    return json(res, 200, { group: publicGroup(g, actor.id, byId), messages: msgs, typingUsers });
  }
  if (p === "/api/messages/group/send" && req.method === "POST") {
    if (rateLimited(req, "msg-send", 60, 60000)) return json(res, 429, { error: "Slow down a little — message rate limit." });
    const body = await readJson(req, 20000).catch(() => ({}));
    const store = messagesStore();
    const g = groupOr404(store, body.groupId); if (!g) return;
    const text = clip(String(body.text || "").trim(), 2000);
    if (!text) return json(res, 400, { error: "Type a message." });
    if (looksSpammy(text)) return json(res, 400, { error: "That message looked like spam and was not sent." });
    const clientId = clip(String(body.clientId || ""), 80);
    const byId = usersById();
    const dupe = clientId && store.messages.find((m) => m.groupId === g.id && m.from === actor.id && m.clientId === clientId);
    if (dupe) return json(res, 200, { ok: true, message: groupMessageView(dupe, actor.id, byId) });
    const replySrc = body.replyToId ? store.messages.find((m) => m.id === String(body.replyToId) && m.groupId === g.id) : null;
    const msg = { id: id(), groupId: g.id, from: actor.id, to: null, text, at: Date.now(),
      readBy: { [actor.id]: Date.now() }, clientId, expiresAt: burnExpiry(body), fogNote: body.fogNote === true,
      replyTo: replySrc ? { id: replySrc.id, text: replySrc.text || (replySrc.media ? "📎 " + replySrc.media.kind : ""),
        fromName: byId.get(replySrc.from)?.displayName || byId.get(replySrc.from)?.username || "" } : null };
    store.messages.push(msg); g.updatedAt = Date.now(); saveMessages(store); if (me) touchAccount(me);
    msgTyping.delete(actor.id + ">group:" + g.id);
    emitGroupEvent(g, "group-message",
      { group: publicGroup(g, null, byId), message: groupMessageView(msg, null, byId) }, actor.id);
    notifyPush(g.memberIds, { title: g.name + " · Nexus Messages",
      body: (actor.displayName || actor.username) + ": " + clip(msg.text, 110),
      url: "/messages?group=" + encodeURIComponent(g.id), tag: "group-" + g.id }, actor.id);
    return json(res, 201, { ok: true, message: groupMessageView(msg, actor.id, byId) });
  }
  if (p === "/api/messages/group/typing" && req.method === "POST") {
    if (rateLimited(req, "msg-typing", 120, 60000)) return json(res, 429, { error: "Slow down." });
    const body = await readJson(req, 5000).catch(() => ({}));
    const store = messagesStore();
    const g = groupOr404(store, body.groupId); if (!g) return;
    const typing = body.typing !== false;
    if (typing) msgTyping.set(actor.id + ">group:" + g.id, Date.now() + 6000);
    else msgTyping.delete(actor.id + ">group:" + g.id);
    emitGroupEvent(g, "group-typing",
      { groupId: g.id, from: publicAccount(me, null), typing }, actor.id);
    return json(res, 200, { ok: true });
  }
  if (p === "/api/messages/group/read" && req.method === "POST") {
    const body = await readJson(req, 5000).catch(() => ({}));
    const store = messagesStore();
    const g = groupOr404(store, body.groupId); if (!g) return;
    const now = Date.now(); let changed = 0;
    for (const m of store.messages)
      if (m.groupId === g.id && m.from !== actor.id && !(m.readBy || {})[actor.id]) {
        m.readBy = { ...(m.readBy || {}), [actor.id]: now }; changed++;
      }
    if (changed) { saveMessages(store);
      emitGroupEvent(g, "group-read", { groupId: g.id, by: publicAccount(me, null), readAt: now }, actor.id); }
    return json(res, 200, { ok: true, read: changed, readAt: now });
  }
  if (p === "/api/messages/group/add" && req.method === "POST") {
    const body = await readJson(req, 10000).catch(() => ({}));
    const store = messagesStore();
    const g = groupOr404(store, body.groupId); if (!g) return;
    const { out: members, missing } = resolveMembers(store, body.members || [body.username]);
    if (missing.length) return json(res, 404, { error: "No Nexus Messages account named @" + missing[0] + "." });
    const fresh = members.filter((x) => !g.memberIds.includes(x.id));
    if (!fresh.length) return json(res, 400, { error: "They are already in this group." });
    if (g.memberIds.length + fresh.length > GROUP_MAX_MEMBERS)
      return json(res, 400, { error: "Groups are limited to " + GROUP_MAX_MEMBERS + " people." });
    const blockedOne = fresh.find((x) => blockBetween(store, actor.id, x.id));
    if (blockedOne) return json(res, 403, { error: "You cannot add @" + blockedOne.username + " (blocked)." });
    g.memberIds.push(...fresh.map((x) => x.id)); g.updatedAt = Date.now();
    const sys = { id: id(), groupId: g.id, from: actor.id, to: null, system: true,
      text: (actor.displayName || actor.username) + " added " + fresh.map((x) => x.displayName || x.username).join(", "),
      at: Date.now(), readBy: { [actor.id]: Date.now() } };
    store.messages.push(sys); saveMessages(store);
    const byId = usersById();
    emitGroupEvent(g, "group-updated", { group: publicGroup(g, null, byId), action: "added",
      message: groupMessageView(sys, null, byId) }, actor.id);
    return json(res, 200, { ok: true, group: publicGroup(g, actor.id, byId) });
  }
  if (p === "/api/messages/group/rename" && req.method === "POST") {
    const body = await readJson(req, 5000).catch(() => ({}));
    const store = messagesStore();
    const g = groupOr404(store, body.groupId); if (!g) return;
    if (g.ownerId !== actor.id) return json(res, 403, { error: "Only the group owner can rename it." });
    const name = clip(String(body.name || "").replace(/[<>]/g, "").trim(), 60);
    if (!name) return json(res, 400, { error: "Give the group a name." });
    g.name = name; g.updatedAt = Date.now(); saveMessages(store);
    const byId = usersById();
    emitGroupEvent(g, "group-updated", { group: publicGroup(g, null, byId), action: "renamed" }, actor.id);
    return json(res, 200, { ok: true, group: publicGroup(g, actor.id, byId) });
  }
  if (p === "/api/messages/group/leave" && req.method === "POST") {
    const body = await readJson(req, 5000).catch(() => ({}));
    const store = messagesStore();
    const g = groupOr404(store, body.groupId); if (!g) return;
    const remaining = g.memberIds.filter((x) => x !== actor.id);
    const sys = { id: id(), groupId: g.id, from: actor.id, to: null, system: true,
      text: (actor.displayName || actor.username) + " left the group", at: Date.now(), readBy: {} };
    if (!remaining.length) {
      store.groups = store.groups.filter((x) => x.id !== g.id);
      store.messages = store.messages.filter((m) => m.groupId !== g.id);
      saveMessages(store);
      return json(res, 200, { ok: true, left: true, deleted: true });
    }
    g.memberIds = remaining;
    if (g.ownerId === actor.id) g.ownerId = remaining[0]; // ownership passes on
    g.updatedAt = Date.now();
    store.messages.push(sys); saveMessages(store);
    const byId = usersById();
    emitGroupEvent(g, "group-updated", { group: publicGroup(g, null, byId), action: "left",
      message: groupMessageView(sys, null, byId) }, actor.id);
    return json(res, 200, { ok: true, left: true });
  }
  if (p === "/api/messages/groups/join" && req.method === "POST") {
    const body = await readJson(req, 5000).catch(() => ({}));
    const code = normInviteCode(body.code);
    const store = messagesStore();
    const g = (store.groups || []).find((x) => x.inviteCode && x.inviteCode === code);
    if (!g) return json(res, 404, { error: "That invite code was not found. Check the code or link." });
    if (g.memberIds.includes(actor.id))
      return json(res, 200, { ok: true, alreadyMember: true, group: publicGroup(g, actor.id, usersById()) });
    if (g.memberIds.length >= GROUP_MAX_MEMBERS)
      return json(res, 400, { error: "This group is full (" + GROUP_MAX_MEMBERS + " people)." });
    g.memberIds.push(actor.id); g.updatedAt = Date.now();
    const sys = { id: id(), groupId: g.id, from: actor.id, to: null, system: true,
      text: (actor.displayName || actor.username) + (actor.guest ? " joined as a guest" : " joined via invite"),
      at: Date.now(), readBy: { [actor.id]: Date.now() } };
    store.messages.push(sys); saveMessages(store);
    const byId = usersById();
    emitGroupEvent(g, "group-updated", { group: publicGroup(g, null, byId), action: "joined",
      message: groupMessageView(sys, null, byId) }, actor.id);
    return json(res, 200, { ok: true, group: publicGroup(g, actor.id, byId) });
  }
  if (p === "/api/messages/group/invite" && req.method === "POST") {
    const body = await readJson(req, 5000).catch(() => ({}));
    const store = messagesStore();
    const g = (store.groups || []).find((x) => x.id === String(body.groupId || ""));
    if (!g || !g.memberIds.includes(actor.id)) return json(res, 403, { error: "You are not in that group." });
    if (body.action === "revoke") { if (g.ownerId !== actor.id) return json(res, 403, { error: "Only the group owner can turn off the invite link." }); g.inviteCode = null; }
    else if (body.action === "regenerate" || !g.inviteCode) g.inviteCode = newInviteCode(store);
    g.updatedAt = Date.now(); saveMessages(store);
    return json(res, 200, { ok: true, inviteCode: g.inviteCode,
      inviteUrl: g.inviteCode ? "/messages?join=" + g.inviteCode : null });
  }
  if (p === "/api/messages/react" && req.method === "POST") {
    if (rateLimited(req, "msg-react", 120, 60000)) return json(res, 429, { error: "Slow down." });
    const body = await readJson(req, 5000).catch(() => ({}));
    const emoji = clip(String(body.emoji || ""), 8);
    if (!["❤️","👍","😂","😮","😢","🙏","🔥","🎉"].includes(emoji))
      return json(res, 400, { error: "Pick a reaction emoji." });
    const store = messagesStore();
    const msg = store.messages.find((m) => m.id === String(body.messageId || ""));
    if (!msg || msg.system) return json(res, 404, { error: "That message was not found." });
    let recipients = [];
    if (msg.groupId) {
      const g = (store.groups || []).find((x) => x.id === msg.groupId);
      if (!g || !g.memberIds.includes(actor.id)) return json(res, 403, { error: "You are not in that group." });
      recipients = g.memberIds;
    } else {
      if (!me || (msg.from !== me.id && msg.to !== me.id))
        return json(res, 403, { error: "You cannot react to that message." });
      recipients = [msg.from, msg.to];
    }
    msg.reactions = msg.reactions || {};
    const ids = msg.reactions[emoji] || [];
    msg.reactions[emoji] = ids.includes(actor.id) ? ids.filter((x) => x !== actor.id) : [...ids, actor.id];
    if (!msg.reactions[emoji].length) delete msg.reactions[emoji];
    saveMessages(store);
    const byId = usersById();
    const view = msg.groupId ? groupMessageView(msg, null, byId) : dmMessageView(msg, null, byId);
    for (const rid of recipients) if (rid !== actor.id)
      emitMessageEvent(rid, "reaction", { messageId: msg.id, groupId: msg.groupId || null,
        reactions: view.reactions, by: publicAccount(actor, rid) });
    return json(res, 200, { ok: true, messageId: msg.id, reactions: reactionsView(msg, actor.id, byId) });
  }
  if (p === "/api/messages/media" && req.method === "POST") {
    /* Images, voice notes and files (max ~4 MB each; free-host storage
       can reset). Bytes live in DATA_DIR/media, metadata on the message;
       only the conversation participants / group members can fetch. */
    if (rateLimited(req, "msg-media", 30, 60000)) return json(res, 429, { error: "Slow down — media rate limit." });
    const body = await readJson(req, 8 * 1024 * 1024).catch(() => ({}));
    const mime = clip(String(body.mime || "application/octet-stream"), 100).toLowerCase();
    const kind = mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "audio"
      : mime.startsWith("video/") ? "video" : "file";
    const name = clip(String(body.name || (kind === "audio" ? "Voice note" : "File"))
      .replace(/[<>\\/]/g, "").trim(), 120) || "File";
    const data = Buffer.from(String(body.dataBase64 || ""), "base64");
    if (!data.length) return json(res, 400, { error: "No file data received." });
    if (data.length > 4 * 1024 * 1024)
      return json(res, 413, { error: "File too large — Nexus Messages media is limited to 4 MB." });
    if (["text/html", "image/svg+xml", "application/x-msdownload"].includes(mime))
      return json(res, 400, { error: "That file type is not allowed in Nexus Messages." });
    const store = messagesStore(); const byId = usersById();
    const caption = clip(String(body.text || "").trim(), 2000);
    const media = { kind, name, mime, size: data.length,
      duration: Number(body.duration) > 0 ? Math.round(Number(body.duration)) : null,
      transcript: kind === "audio" ? clip(String(body.transcript || ""), 2000) || null : null,
      fog: body.fog === true && kind === "image" };
    const mediaClientId = clip(String(body.clientId || ""), 80) || null;
    if (mediaClientId) {
      const dupe = store.messages.find((m) => m.from === actor.id && m.clientId === mediaClientId);
      if (dupe) return json(res, 200, { ok: true, deduped: true,
        message: dupe.groupId ? groupMessageView(dupe, actor.id, byId) : dmMessageView(dupe, actor.id, byId) });
    }
    let msg, recipients = [], group = null, other = null;
    if (body.groupId) {
      group = (store.groups || []).find((x) => x.id === String(body.groupId));
      if (!group || !group.memberIds.includes(actor.id))
        return json(res, 403, { error: "You are not in that group." });
      msg = { id: id(), clientId: mediaClientId, groupId: group.id, from: actor.id, to: null, text: caption,
        at: Date.now(), readBy: { [actor.id]: Date.now() }, media, expiresAt: burnExpiry(body) };
      recipients = group.memberIds;
    } else {
      if (!me) return json(res, 401, { error: "Sign in to send media in a 1:1 chat. Guests can share media in their room." });
      other = findUser(body.to || "");
      if (!other || other.id === me.id || other.guest) return json(res, 404, { error: "That Nexus user was not found." });
      if (store.blocks.some((b) => b.from === other.id && b.to === me.id) ||
          store.blocks.some((b) => b.from === me.id && b.to === other.id))
        return json(res, 403, { error: "You cannot message this person." });
      msg = { id: id(), clientId: mediaClientId, from: me.id, to: other.id, text: caption, at: Date.now(), readAt: null, media,
        expiresAt: burnExpiry(body) };
      recipients = [other.id];
    }
    fs.mkdirSync(path.join(DATA_DIR, "media"), { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, "media", msg.id), data);
    store.messages.push(msg);
    if (group) group.updatedAt = Date.now();
    saveMessages(store);
    if (group) {
      emitGroupEvent(group, "group-message",
        { group: publicGroup(group, null, byId), message: groupMessageView(msg, null, byId) }, actor.id);
      notifyPush(group.memberIds, { title: group.name + " · Nexus Messages",
        body: (actor.displayName || actor.username) + " sent " +
          (kind === "audio" ? "a voice note 🎤" : kind === "image" ? "a photo 📷" : "a file 📎"),
        url: "/messages?group=" + encodeURIComponent(group.id), tag: "group-" + group.id }, actor.id);
      return json(res, 201, { ok: true, message: groupMessageView(msg, actor.id, byId) });
    }
    emitMessageEvent(other.id, "message",
      { message: dmMessageView(msg, other.id, byId), from: publicAccount(me, other.id) });
    notifyPush([other.id], { title: (me.displayName || me.username) + " · Nexus Messages",
      body: kind === "audio" ? "Voice note 🎤" : kind === "image" ? "Photo 📷" : "File 📎 " + name,
      url: "/messages?with=" + encodeURIComponent(me.username), tag: "dm-" + me.id }, me.id);
    return json(res, 201, { ok: true, message: dmMessageView(msg, me.id, byId) });
  }
  if (p.startsWith("/api/messages/media/") && req.method === "GET") {
    const mid = decodeURIComponent(p.slice("/api/messages/media/".length));
    const store = messagesStore();
    const msg = store.messages.find((m) => m.id === mid && m.media);
    if (!msg) return json(res, 404, { error: "That media was not found (free-host storage can reset)." });
    const allowed = msg.groupId
      ? (store.groups || []).some((g) => g.id === msg.groupId && g.memberIds.includes(actor.id))
      : (msg.from === actor.id || msg.to === actor.id);
    if (!allowed) return json(res, 403, { error: "You cannot view this media." });
    let data;
    try { data = fs.readFileSync(path.join(DATA_DIR, "media", msg.id)); }
    catch { return json(res, 404, { error: "That media file is gone (free-host storage reset)." }); }
    res.writeHead(200, { "Content-Type": msg.media.mime, "Content-Length": data.length,
      "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff",
      "Content-Disposition": (msg.media.kind === "file" ? "attachment" : "inline") +
        "; filename=\"" + msg.media.name.replace(/"/g, "") + "\"" });
    return res.end(data);
  }
  if (p === "/api/messages/push/key" && req.method === "GET")
    return json(res, 200, { publicKey: vapidKeys().publicKey });
  if (p === "/api/messages/push/subscribe" && req.method === "POST") {
    if (!me) return json(res, 401, { error: "Sign in for push notifications." });
    const body = await readJson(req, 20000).catch(() => ({}));
    const sub = body.subscription || {};
    if (!/^https:\/\//.test(String(sub.endpoint || "")) || !sub.keys?.p256dh || !sub.keys?.auth)
      return json(res, 400, { error: "Bad push subscription." });
    const store = messagesStore();
    store.pushSubs = store.pushSubs.filter((x) => x.endpoint !== sub.endpoint);
    if (body.unsubscribe !== true)
      store.pushSubs.push({ userId: me.id, endpoint: clip(sub.endpoint, 1000),
        keys: { p256dh: clip(sub.keys.p256dh, 200), auth: clip(sub.keys.auth, 100) },
        at: Date.now() });
    saveMessages(store);
    return json(res, 200, { ok: true, subscribed: body.unsubscribe !== true });
  }
  if (p === "/api/messages/location" && req.method === "POST") {
    if (rateLimited(req, "msg-location", 30, 60000)) return json(res, 429, { error: "Slow down." });
    const body = await readJson(req, 5000).catch(() => ({}));
    const lat = Number(body.lat), lon = Number(body.lon);
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      return json(res, 400, { error: "Bad location coordinates." });
    const store = messagesStore(); const byId = usersById();
    const media = { kind: "location", lat: Math.round(lat * 1e6) / 1e6,
      lon: Math.round(lon * 1e6) / 1e6, label: clip(String(body.label || "Location pin"), 80) };
    let msg, group = null, other = null;
    if (body.groupId) {
      group = (store.groups || []).find((x) => x.id === String(body.groupId));
      if (!group || !group.memberIds.includes(actor.id))
        return json(res, 403, { error: "You are not in that group." });
      msg = { id: id(), groupId: group.id, from: actor.id, to: null, text: "",
        at: Date.now(), readBy: { [actor.id]: Date.now() }, media, expiresAt: burnExpiry(body) };
    } else {
      if (!me) return json(res, 401, { error: "Sign in to share location in a 1:1 chat." });
      other = findUser(body.to || "");
      if (!other || other.id === me.id || other.guest) return json(res, 404, { error: "That Nexus user was not found." });
      msg = { id: id(), from: me.id, to: other.id, text: "", at: Date.now(), readAt: null, media,
        expiresAt: burnExpiry(body) };
    }
    store.messages.push(msg);
    if (group) group.updatedAt = Date.now();
    saveMessages(store);
    if (group) {
      emitGroupEvent(group, "group-message",
        { group: publicGroup(group, null, byId), message: groupMessageView(msg, null, byId) }, actor.id);
      return json(res, 201, { ok: true, message: groupMessageView(msg, actor.id, byId) });
    }
    emitMessageEvent(other.id, "message",
      { message: dmMessageView(msg, other.id, byId), from: publicAccount(me, other.id) });
    return json(res, 201, { ok: true, message: dmMessageView(msg, me.id, byId) });
  }
  if (p === "/api/messages/link-preview" && req.method === "GET") {
    /* OpenGraph preview for a link someone pasted. SSRF-guarded: public
       http(s) only, no private/loopback hosts, small capped fetch. */
    if (rateLimited(req, "msg-link-preview", 30, 60000)) return json(res, 429, { error: "Slow down." });
    let target;
    try { target = new URL(u.searchParams.get("url") || ""); } catch { return json(res, 400, { error: "Bad link." }); }
    const host = target.hostname.toLowerCase();
    if (!/^https?:$/.test(target.protocol) || host === "localhost" ||
        /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?)/.test(host) ||
        host.endsWith(".local") || host.endsWith(".internal"))
      return json(res, 400, { error: "That link cannot be previewed." });
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(target.href, { signal: ctrl.signal, redirect: "follow",
        headers: { "User-Agent": "NexusMessages/1.0 (+link preview)", Accept: "text/html" } });
      clearTimeout(timer);
      const finalHost = new URL(r.url).hostname.toLowerCase();
      if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(finalHost))
        return json(res, 400, { error: "That link cannot be previewed." });
      const html = (await r.text()).slice(0, 200000);
      const meta = (prop) => {
        const m = html.match(new RegExp(
          `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i")) ||
          html.match(new RegExp(
          `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, "i"));
        return m ? clip(m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'"), 300) : "";
      };
      const title = meta("og:title") || clip((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "", 200);
      let image = meta("og:image");
      try { if (image) image = new URL(image, target.href).href; } catch { image = ""; }
      return json(res, 200, { url: target.href, title: title || host,
        description: meta("og:description") || meta("description"),
        image: /^https:\/\//.test(image) ? image : "", site: meta("og:site_name") || host });
    } catch { return json(res, 200, { url: target.href, title: host, description: "", image: "", site: host }); }
  }
  if (p === "/api/messages/watch" && req.method === "POST") {
    /* Watch-party sync: host shares a YouTube video to the group/DM and
       play/pause/seek events relay to everyone (drift-corrected client). */
    if (rateLimited(req, "msg-watch", 120, 60000)) return json(res, 429, { error: "Slow down." });
    const body = await readJson(req, 5000).catch(() => ({}));
    const action = String(body.action || "");
    if (!["start", "play", "pause", "seek", "stop"].includes(action))
      return json(res, 400, { error: "Unknown watch action." });
    const videoId = clip(String(body.videoId || ""), 20);
    if (action === "start" && !/^[\w-]{6,20}$/.test(videoId))
      return json(res, 400, { error: "Paste a YouTube link to start a watch party." });
    const store = messagesStore();
    const payload = { action, videoId, time: Math.max(0, Number(body.time) || 0),
      at: Date.now(), from: publicAccount(actor, null) };
    if (body.groupId) {
      const g = (store.groups || []).find((x) => x.id === String(body.groupId));
      if (!g || !g.memberIds.includes(actor.id)) return json(res, 403, { error: "You are not in that group." });
      payload.groupId = g.id; payload.groupName = g.name;
      emitGroupEvent(g, "watch", payload, actor.id);
    } else {
      if (!me) return json(res, 401, { error: "Sign in for a 1:1 watch party." });
      const other = findUser(body.to || "");
      if (!other || other.id === me.id) return json(res, 404, { error: "That Nexus user was not found." });
      emitMessageEvent(other.id, "watch", payload);
    }
    return json(res, 200, { ok: true });
  }
  if (p === "/api/messages/search-messages" && req.method === "GET") {
    if (rateLimited(req, "msg-search-messages", 60, 60000)) return json(res, 429, { error: "Slow down." });
    const q = clip(String(u.searchParams.get("q") || "").trim().toLowerCase(), 100);
    if (q.length < 2) return json(res, 200, { results: [] });
    const store = messagesStore(); const byId = usersById();
    const myGroups = new Map((store.groups || [])
      .filter((g) => g.memberIds.includes(actor.id)).map((g) => [g.id, g]));
    const results = store.messages.filter((m) => !m.system && !m.fogNote &&
      String(m.text || "").toLowerCase().includes(q) &&
      (m.groupId ? myGroups.has(m.groupId)
                 : me && (m.from === me.id || m.to === me.id)))
      .slice(-50).reverse().map((m) => ({
        id: m.id, text: clip(m.text, 200), at: m.at,
        groupId: m.groupId || null,
        groupName: m.groupId ? myGroups.get(m.groupId)?.name : null,
        from: publicAccount(byId.get(m.from), actor.id),
        withUsername: !m.groupId && me
          ? byId.get(m.from === me.id ? m.to : m.from)?.username : null,
      }));
    return json(res, 200, { results });
  }
  if (p === "/api/messages/call/signal" && req.method === "POST") {
    /* HTTP fallback for WebRTC signaling (WebSocket is primary):
       offer/answer/ICE/ring/end are relayed between the two Nexus
       accounts; audio/video itself is peer-to-peer WebRTC. Free STUN
       helps find a path; without a TURN relay some strict NAT/firewall
       pairs honestly cannot connect. */
    if (rateLimited(req, "msg-call-signal", 240, 60000)) return json(res, 429, { error: "Call signaling rate limit." });
    const body = await readJson(req, 120000);
    const result = relayCallSignal(actor, findAccount(body.to || ""), body);
    if (!result.ok) return json(res, result.status || 400, { error: result.error });
    return json(res, 200, { ok: true, online: result.online, transport: "http" });
  }
  if (p === "/api/messages/call/signals" && req.method === "GET") {
    const since = Number(u.searchParams.get("since") || 0);
    const now = Date.now();
    const list = (callSignals.get(me.id) || []).filter((x) => now - x.at < 120000 && x.at > since);
    return json(res, 200, { signals: list, now });
  }
  if (p === "/api/messages/poll" && req.method === "GET") {
    const since = Number(u.searchParams.get("since") || 0);
    const byId = usersById(); const store = messagesStore();
    const msgs = me ? store.messages.filter((m) => !m.groupId && m.to === me.id && m.at > since).slice(-100)
      .map((m) => ({ ...dmMessageView(m, me.id, byId),
        from: publicAccount(byId.get(m.from), me.id) })) : [];
    const myGroupIds = new Set((store.groups || []).filter((g) => g.memberIds.includes(actor.id)).map((g) => g.id));
    const gmsgs = store.messages.filter((m) => m.groupId && myGroupIds.has(m.groupId) &&
      m.from !== actor.id && m.at > since).slice(-100)
      .map((m) => ({ ...groupMessageView(m, actor.id, byId),
        group: publicGroup((store.groups || []).find((g) => g.id === m.groupId), actor.id, byId) }));
    return json(res, 200, { messages: msgs, groupMessages: gmsgs, now: Date.now() });
  }
  if (p === "/api/messages/events" && req.method === "GET") {
    headers(res, "text/event-stream; charset=utf-8",
      { headers: { "X-Accel-Buffering": "no", Connection: "keep-alive" } });
    if (!msgSubscribers.has(actor.id)) msgSubscribers.set(actor.id, new Set());
    msgSubscribers.get(actor.id).add(res); if (me) touchAccount(me);
    res.write(`event: ready\ndata: ${JSON.stringify({ user: publicAccount(actor, actor.id), now: Date.now() })}\n\n`);
    const beat = setInterval(() => { try { res.write(": ping\n\n"); } catch {} }, 25000);
    req.on("close", () => { clearInterval(beat);
      const set = msgSubscribers.get(actor.id); if (set) { set.delete(res); if (!set.size) msgSubscribers.delete(actor.id); } });
    return;
  }
  return json(res, 404, { error: "Not found." });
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
const SITE_NAMES = { "en.wikipedia.org": "Wikipedia", "wikipedia.org": "Wikipedia", "youtube.com": "YouTube", "youtu.be": "YouTube", "reddit.com": "Reddit", "github.com": "GitHub", "amazon.com": "Amazon", "play.google.com": "Google Play", "news.google.com": "Google News", "x.com": "X", "twitter.com": "X", "facebook.com": "Facebook", "instagram.com": "Instagram", "tiktok.com": "TikTok", "bbc.com": "BBC", "bbc.co.uk": "BBC", "cnn.com": "CNN", "nytimes.com": "The New York Times", "theverge.com": "The Verge", "arstechnica.com": "Ars Technica" };
function siteNameFor(domain) {
  const d = String(domain || "").toLowerCase();
  if (SITE_NAMES[d]) return SITE_NAMES[d];
  const base = d.replace(/^(www|m|en|news|blog|shop|store)\./, "").split(".")[0] || d;
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "Web";
}
function extractDate(text) {
  const t = String(text || "");
  const rel = t.match(/\b(\d+)\s+(minute|hour|day|week|month|year)s?\s+ago\b/i);
  if (rel) return rel[0];
  const abs = t.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s+20\d{2}\b/);
  if (abs) return abs[0];
  const iso = t.match(/\b20\d{2}-\d{2}-\d{2}\b/);
  return iso ? iso[0] : "";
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
    const snippet = snip ? stripTags(snip[1]) : "";
    out.push({ title: stripTags(link[2]), url, domain, siteName: siteNameFor(domain), date: extractDate(stripTags(block.slice(0, 2500))), snippet });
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
function parseDdgLite(html) {
  const out = []; const seen = new Set();
  const linkRe = /<a[^>]+class=['"]result-link['"][^>]+href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi;
  const snipRe = /<td class=['"]result-snippet['"]>([\s\S]*?)<\/td>/gi;
  const snippets = [...html.matchAll(snipRe)].map((m) => stripTags(m[1]));
  let i = 0;
  for (const m of html.matchAll(linkRe)) {
    let url = decodeHtml(m[1]);
    try {
      const u = new URL(url, "https://lite.duckduckgo.com");
      const uddg = u.searchParams.get("uddg");
      if (uddg) url = uddg;
    } catch {}
    if (!/^https?:\/\//i.test(url) || seen.has(url)) { i++; continue; }
    seen.add(url);
    let domain = ""; try { domain = new URL(url).hostname.replace(/^www\./, ""); } catch {}
    out.push({ title: stripTags(m[2]), url, domain, siteName: siteNameFor(domain), date: extractDate(snippets[i] || ""), snippet: snippets[i] || "" });
    i++;
    if (out.length >= 12) break;
  }
  return out;
}
const webSearchCache = new Map();
const geocodeCache = new Map(); // key -> {at, results, source}
const SEARCH_TYPES = {
  web: { suffix: "" },
  images: { suffix: "" },
  videos: { suffix: " video youtube vimeo watch", prefer: /(youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|twitch\.tv)/i },
  news: { suffix: " latest news today", prefer: /(news|bbc\.|cnn\.|reuters\.|apnews\.|nytimes\.|theverge\.|techcrunch\.)/i },
  shopping: { suffix: " buy online price amazon ebay walmart", prefer: /(amazon\.|ebay\.|walmart\.com|target\.com|bestbuy\.com|etsy\.com|shopify\.com)/i },
  shortvideos: { suffix: " youtube shorts tiktok reels", prefer: /(youtube\.com\/shorts|tiktok\.com|instagram\.com\/reel)/i },
  maps: { suffix: " map directions address", prefer: /(openstreetmap\.org|google\.[a-z.]+\/maps|maps\.google|bing\.com\/maps|mapquest\.)/i },
};

/* News tab: real headlines from Google News RSS (no key), Bing/DDG fallback.
   Images tab: Bing images first, Openverse (openly licensed) fallback. */
function parseNewsRss(xml) {
  const out = []; const seen = new Set();
  for (const m of String(xml || "").matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const pick = (tag) => { const x = block.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">", "i")); return x ? stripTags(x[1].replace(/<!\[CDATA\[|\]\]>/g, "")) : ""; };
    let url = pick("link"); const title = pick("title");
    if (!/^https?:\/\//i.test(url) || !title || seen.has(url)) continue;
    seen.add(url);
    const source = pick("source");
    let domain = ""; try { domain = new URL(url).hostname.replace(/^www\./, ""); } catch {}
    const pub = pick("pubDate");
    out.push({ title, url, domain, siteName: source || siteNameFor(domain),
      date: pub ? new Date(pub).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "",
      snippet: stripTags(pick("description")).slice(0, 280), source: "News RSS" });
    if (out.length >= 14) break;
  }
  return out;
}
async function newsSearch(q) {
  try {
    const u = "https://news.google.com/rss/search?q=" + encodeURIComponent(q) + "&hl=en-US&gl=US&ceid=US:en";
    const { text } = await fetchText(u, { timeout: 10000, limit: 1000000 });
    return parseNewsRss(text);
  } catch { return []; }
}
async function openverseImages(q) {
  try {
    const u = "https://api.openverse.org/v1/images/?q=" + encodeURIComponent(q) + "&page_size=24&license_type=all";
    const { text } = await fetchText(u, { timeout: 10000, limit: 1000000 });
    const data = JSON.parse(text);
    return (data.results || []).filter((r) => /^https?:\/\//i.test(r.url || "")).map((r) => ({
      title: r.title || "Image", url: r.foreign_landing_url || r.url, image: r.thumbnail || r.url,
      domain: (() => { try { return new URL(r.foreign_landing_url || r.url).hostname.replace(/^www\./, ""); } catch { return ""; } })(),
      source: "Openverse",
    })).slice(0, 24);
  } catch { return []; }
}

/* Nexus Watch: real playable videos first. YouTube's public results page
   (no key) yields actual watch URLs + channel/duration/views; generic web
   search mostly returns channel/article pages that cannot embed. */
function ytText(chunk, key) {
  const i = chunk.indexOf('"' + key + '":{');
  if (i < 0) return "";
  const seg = chunk.slice(i, i + 700);
  const simple = seg.match(/"simpleText":"((?:[^"\\]|\\.)*)"/);
  const runs = seg.match(/"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/);
  const m = !simple ? runs : !runs ? simple
    : (runs.index < simple.index ? runs : simple);
  if (!m) return "";
  try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; }
}
async function youtubeVideoSearch(q) {
  try {
    const u = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q) + "&hl=en&gl=US";
    const { status, text } = await fetchText(u, { timeout: 12000, limit: 3 * 1024 * 1024 });
    if (status !== 200 || !text.includes("videoRenderer")) return [];
    const out = []; const seen = new Set();
    const parts = text.split('"videoRenderer":{').slice(1);
    for (const part of parts) {
      const chunk = part.slice(0, 6000);
      const idm = chunk.match(/^"videoId":"([\w-]{6,})"/);
      if (!idm || seen.has(idm[1])) continue;
      const title = ytText(chunk, "title");
      if (!title) continue;
      seen.add(idm[1]);
      const channel = ytText(chunk, "ownerText") || ytText(chunk, "longBylineText") || "YouTube";
      const duration = ytText(chunk, "lengthText");
      const views = ytText(chunk, "viewCountText") || ytText(chunk, "shortViewCountText");
      const published = ytText(chunk, "publishedTimeText");
      out.push({ title: clip(title, 180), url: "https://www.youtube.com/watch?v=" + idm[1],
        domain: "youtube.com", siteName: clip(channel, 80), channel: clip(channel, 80),
        thumb: "https://i.ytimg.com/vi/" + idm[1] + "/hqdefault.jpg",
        duration, date: published, snippet: [views, published].filter(Boolean).join(" · "),
        playable: true, kind: "youtube", source: "YouTube" });
      if (out.length >= 24) break;
    }
    return out;
  } catch { return []; }
}

async function search(q, type = "web", page = 1) {
  if (!SEARCH_TYPES[type]) type = "web";
  const key = type + "|" + page + "|" + q.toLowerCase();
  const hit = webSearchCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.results;
  let results = []; let ytResults = [];
  if (type === "news") results = await newsSearch(q);
  if (type === "videos" || type === "shortvideos") {
    results = ytResults = await youtubeVideoSearch(type === "shortvideos" ? q + " shorts" : q);
    if (results.length >= 6) {
      webSearchCache.set(key, { at: Date.now(), results });
      if (webSearchCache.size > 200) webSearchCache.delete(webSearchCache.keys().next().value);
      return results;
    }
  }
  if (!results.length || ytResults.length) try {
    const u = new URL(type === "images" ? "https://www.bing.com/images/search" : "https://www.bing.com/search");
    u.searchParams.set("q", q + SEARCH_TYPES[type].suffix); u.searchParams.set("count", "20");
    u.searchParams.set("first", String((Math.max(1, page) - 1) * 20 + 1));
    const { text } = await fetchText(u.toString(), { timeout: 12000 });
    results = type === "images" ? parseImages(text) : parseWeb(text);
  } catch {}
  if (!results.length && type === "images") results = await openverseImages(q);
  if (!results.length && type !== "images") {
    // Bing blocked/empty (common from cloud IPs) -> DuckDuckGo Lite fallback
    try {
      const { text } = await fetchText("https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q + SEARCH_TYPES[type].suffix), { timeout: 12000 });
      results = parseDdgLite(text);
    } catch {}
  }
  ensureIndexWarm();
  results = mergeIndexedResults(q, results, type);
  if (ytResults.length) {
    const seenYt = new Set(ytResults.map((r) => r.url));
    results = [...ytResults, ...results.filter((r) => !seenYt.has(r.url))];
  }
  if (results.length && SEARCH_TYPES[type].prefer) {
    const pref = SEARCH_TYPES[type].prefer;
    results = [...results.filter((r) => pref.test(r.url)), ...results.filter((r) => !pref.test(r.url))];
  }
  if (results.length) {
    webSearchCache.set(key, { at: Date.now(), results });
    if (webSearchCache.size > 200) webSearchCache.delete(webSearchCache.keys().next().value);
  }
  return results;
}
/* lightweight search suggestions (DuckDuckGo autocomplete, Wikipedia fallback) */
const suggestCache = new Map();
async function searchSuggestions(q) {
  const key = q.toLowerCase();
  const hit = suggestCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.items;
  let items = [];
  try {
    const { text } = await fetchText("https://duckduckgo.com/ac/?q=" + encodeURIComponent(q) + "&type=list", { timeout: 6000, limit: 200000 });
    const data = JSON.parse(text);
    if (Array.isArray(data) && Array.isArray(data[1])) items = data[1].filter((s) => typeof s === "string");
  } catch {}
  if (!items.length) {
    try {
      const { text } = await fetchText("https://en.wikipedia.org/w/api.php?action=opensearch&limit=8&format=json&search=" + encodeURIComponent(q), { timeout: 6000, limit: 200000 });
      const data = JSON.parse(text);
      if (Array.isArray(data) && Array.isArray(data[1])) items = data[1].filter((s) => typeof s === "string");
    } catch {}
  }
  items = items.filter((s) => !/\b(quantum|facility)\b/i.test(s)).slice(0, 8);
  suggestCache.set(key, { at: Date.now(), items });
  if (suggestCache.size > 300) suggestCache.delete(suggestCache.keys().next().value);
  return items;
}


/* ---------- 🕷️ Nexus crawler + small stored index ----------
   Honest small scale: Nexus crawls a seed/sitemap set (robots-aware,
   SSRF-safe, capped) into data/search-index.json and merges ranked index
   hits with the multi-source web results. This is not a Google-scale index;
   free-host storage can reset, and a bundled seed keeps it useful at once. */
const INDEX_MAX_DOCS = 5000;
const INDEX_DEFAULT_SEEDS = [
  "https://en.wikipedia.org/wiki/Search_engine",
  "https://en.wikipedia.org/wiki/Nvidia",
  "https://en.wikipedia.org/wiki/KLA_Corporation",
  "https://www.nasa.gov/",
  "https://developer.mozilla.org/en-US/docs/Web",
  "https://www.openstreetmap.org/",
  "https://www.bbc.com/news",
  "https://www.khanacademy.org/",
  "https://archive.org/",
  "https://example.com/",
];
let indexCrawlRunning = null;
function indexSeedDocs() {
  try {
    const seed = JSON.parse(fs.readFileSync(path.join(ROOT, "search-index-seed.json"), "utf8"));
    return Array.isArray(seed.documents) ? seed.documents : [];
  } catch { return []; }
}
function normalizeIndexDoc(doc) {
  const url = String(doc?.url || "").trim();
  if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) return null;
  const title = clip(stripTags(doc.title || url), 180);
  const description = clip(stripTags(doc.description || doc.snippet || ""), 500);
  const text = clip(stripTags(doc.text || description), 5000);
  let domain = "Nexus";
  try { domain = url.startsWith("/") ? "Nexus" : new URL(url).hostname.replace(/^www\./, ""); } catch {}
  return { url, title, description, snippet: clip(description || text, 320), text, domain,
    siteName: clip(doc.siteName || (domain === "Nexus" ? "Nexus" : siteNameFor(domain)), 80),
    date: clip(doc.date || "", 40), source: clip(doc.source || "seed", 40),
    crawledAt: doc.crawledAt || null };
}
function canonicalIndexKey(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (url.startsWith("/")) return url.replace(/\/$/, "") || "/";
  try {
    const u = new URL(url);
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/i.test(k)) u.searchParams.delete(k);
    u.hostname = u.hostname.replace(/^www\./, "");
    return (u.origin + u.pathname.replace(/\/$/, "") + (u.search || "")).toLowerCase();
  } catch { return url.toLowerCase(); }
}
let searchIndexCache = null;
function loadSearchIndex() {
  if (searchIndexCache) return searchIndexCache;
  const stored = readStore("search-index.json", null);
  const docs = new Map();
  for (const doc of indexSeedDocs()) { const d = normalizeIndexDoc(doc); if (d) docs.set(canonicalIndexKey(d.url), d); }
  if (stored && Array.isArray(stored.documents)) {
    for (const doc of stored.documents) { const d = normalizeIndexDoc(doc); if (d) docs.set(canonicalIndexKey(d.url), d); }
  }
  searchIndexCache = { documents: [...docs.values()].slice(-INDEX_MAX_DOCS),
    lastCrawledAt: stored?.lastCrawledAt || null, lastCrawl: stored?.lastCrawl || null };
  return searchIndexCache;
}
function saveSearchIndex(index) {
  searchIndexCache = index;
  writeStore("search-index.json", { documents: index.documents.slice(-INDEX_MAX_DOCS),
    lastCrawledAt: index.lastCrawledAt || null, lastCrawl: index.lastCrawl || null });
}
function indexTokens(text) {
  return String(text || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !["the","and","for","with","that","this","from","are","was","were","you","your"].includes(t));
}

/* Ranking quality: trusted-domain boost, freshness, and a spam/low-quality
   demotion (never a hard hide) for keyword stuffing, parked/thin pages,
   shouty titles and suspicious hosts. Applied to index + merged results. */
const TRUSTED_DOMAINS = /(^|\.)(wikipedia\.org|nasa\.gov|who\.int|un\.org|bbc\.(com|co\.uk)|reuters\.com|apnews\.com|nytimes\.com|theguardian\.com|mozilla\.org|github\.com|stackoverflow\.com|khanacademy\.org|archive\.org|openstreetmap\.org|weather\.gov|usgs\.gov|cdc\.gov|nih\.gov|esa\.int|britannica\.com|nationalgeographic\.com|loc\.gov|data\.gov|worldbank\.org|arxiv\.org|pubmed\.ncbi\.nlm\.nih\.gov|mayoclinic\.org|healthline\.com|investopedia\.com|tradingview\.com|espn\.com|imdb\.com|youtube\.com|reddit\.com)$/i;
const SUSPICIOUS_TLD = /\.(xyz|top|click|loan|work|party|review|zip|mov|country|kim|men|date|faith|racing|win|bid|stream|download|gq|cf|tk|ml|ga)$/i;
function spamScore(r) {
  let score = 0;
  const title = String(r.title || ""), snippet = String(r.snippet || r.description || ""), url = String(r.url || "");
  let domain = String(r.domain || "");
  try { if (!domain && /^https?:/.test(url)) domain = new URL(url).hostname; } catch {}
  if (SUSPICIOUS_TLD.test(domain)) score += 14;
  if ((domain.match(/\./g) || []).length >= 3) score += 6;
  if (url.length > 180) score += 5;
  if (/domain (is )?for sale|parked (domain|page)|buy this domain|this domain may be for sale/i.test(title + " " + snippet)) score += 30;
  if (snippet.length < 40 && !url.startsWith("/")) score += 7;
  const words = (title + " " + snippet).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  if (words.length > 18) {
    const freq = {};
    for (const w of words) freq[w] = (freq[w] || 0) + 1;
    const top = Math.max(...Object.values(freq));
    if (top / words.length > 0.16) score += 12; // keyword stuffing
  }
  const letters = title.replace(/[^A-Za-z]/g, "");
  if (letters.length > 12 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.75) score += 8;
  if ((title.match(/!/g) || []).length >= 3) score += 6;
  if (/\b(free money|casino bonus|crypto giveaway|miracle cure|you won|claim your prize)\b/i.test(title + " " + snippet)) score += 16;
  return score;
}
function qualityBoost(r) {
  let boost = 0;
  const domain = String(r.domain || "");
  if (TRUSTED_DOMAINS.test(domain) || /\.gov$|\.edu$|\.int$/.test(domain)) boost += 10;
  if (String(r.url || "").startsWith("/")) boost += 6;
  const when = Date.parse(r.crawledAt || r.date || "");
  if (when) {
    const days = (Date.now() - when) / 86400000;
    if (days < 2) boost += 7; else if (days < 14) boost += 4; else if (days < 90) boost += 2;
  }
  if (/\b(today|latest|breaking)\b/i.test(String(r.date || ""))) boost += 3;
  return boost - spamScore(r);
}
function searchNexusIndex(q, limit = 8) {
  const terms = [...new Set(indexTokens(q))];
  if (!terms.length) return [];
  const index = loadSearchIndex();
  const phrase = String(q || "").trim().toLowerCase();
  const docFreq = new Map(terms.map((t) => [t, 0]));
  const prepared = index.documents.map((doc) => {
    const fields = { title: indexTokens(doc.title), description: indexTokens(doc.description),
      text: indexTokens(doc.text), url: indexTokens(doc.url) };
    for (const term of terms) {
      if (fields.title.includes(term) || fields.description.includes(term) || fields.text.includes(term)) docFreq.set(term, docFreq.get(term) + 1);
    }
    return { doc, fields };
  });
  const scored = [];
  for (const { doc, fields } of prepared) {
    let score = 0, matched = 0;
    for (const term of terms) {
      const idf = Math.log(1 + (prepared.length + 1) / (1 + (docFreq.get(term) || 0)));
      const count = (arr) => arr.filter((x) => x === term).length;
      const part = count(fields.title) * 8 + count(fields.description) * 4 + Math.min(count(fields.text), 8) + count(fields.url) * 3;
      if (part) matched++;
      score += part * idf;
    }
    if (!matched) continue;
    if (phrase.length > 2 && (doc.title + " " + doc.description).toLowerCase().includes(phrase)) score += 18;
    score *= 0.55 + 0.45 * (matched / terms.length);
    if (doc.url.startsWith("/")) score += 2; // Nexus pages are first-party answers
    score += qualityBoost(doc);
    scored.push({ ...doc, text: undefined, source: "Nexus index", indexed: true, indexScore: +score.toFixed(2) });
  }
  return scored.sort((a, b) => b.indexScore - a.indexScore).slice(0, limit);
}
function mergeIndexedResults(q, results, type) {
  if (type !== "web") return results;
  const indexed = searchNexusIndex(q, 8);
  if (!indexed.length) return results;
  const byUrl = new Map();
  results.forEach((r, i) => byUrl.set(canonicalIndexKey(r.url), { ...r, _rank: 100 - i * 5 + qualityBoost(r) }));
  for (const doc of indexed) {
    const key = canonicalIndexKey(doc.url);
    const scaled = Math.min(96, 34 + doc.indexScore * 2.2);
    if (byUrl.has(key)) {
      const hit = byUrl.get(key);
      byUrl.set(key, { ...hit, indexed: true, source: hit.source || "Web + Nexus index", _rank: Math.max(hit._rank, scaled) + 4 });
    } else byUrl.set(key, { ...doc, _rank: scaled });
  }
  return [...byUrl.values()].sort((a, b) => b._rank - a._rank).slice(0, 14)
    .map(({ _rank, text, ...r }) => r);
}
const robotsCache = new Map();
async function crawlAllowed(rawUrl) {
  let u; try { u = new URL(rawUrl); } catch { return false; }
  const origin = u.origin;
  if (!robotsCache.has(origin)) {
    let rules = [];
    try {
      const page = await fetchPublicPage(origin + "/robots.txt", { timeout: 6000, limit: 200000 });
      let agents = [];
      for (const line of page.text.split(/\r?\n/)) {
        const clean = line.replace(/#.*$/, "").trim();
        const m = clean.match(/^(user-agent|disallow|allow)\s*:\s*(.*)$/i);
        if (!m) continue;
        const key = m[1].toLowerCase(), value = m[2].trim();
        if (key === "user-agent") agents = [value.toLowerCase()];
        else if (agents.includes("*") || agents.includes("nexusbot")) rules.push({ type: key, path: value });
      }
    } catch {}
    robotsCache.set(origin, rules);
  }
  const rules = robotsCache.get(origin).filter((r) => r.path && u.pathname.startsWith(r.path))
    .sort((a, b) => b.path.length - a.path.length);
  return !rules.length || rules[0].type === "allow";
}
function extractCrawlLinks(html, baseUrl) {
  const links = [];
  for (const m of String(html || "").matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)) {
    try {
      const href = new URL(decodeHtml(m[1]), baseUrl);
      href.hash = "";
      if (!/^https?:$/.test(href.protocol)) continue;
      if (/\.(png|jpe?g|gif|webp|svg|ico|pdf|zip|mp4|mp3|css|js|json|xml)$/i.test(href.pathname)) continue;
      if (!links.includes(href.toString())) links.push(href.toString());
      if (links.length >= 80) break;
    } catch {}
  }
  return links;
}
async function crawlNexusIndex({ seeds, maxPages = 60 } = {}) {
  if (indexCrawlRunning) return indexCrawlRunning;
  const run = (async () => {
    const startedAt = new Date().toISOString();
    const envSeeds = env("NEXUS_INDEX_SEEDS").split(",").map((x) => NexusEmbed.normalize(x)).filter(Boolean);
    const queue = [...new Set([...(Array.isArray(seeds) && seeds.length ? seeds : []), ...envSeeds, ...INDEX_DEFAULT_SEEDS]
      .map((x) => NexusEmbed.normalize(x)).filter(Boolean))];
    const seedHosts = new Set(queue.map((x) => { try { return new URL(x).hostname; } catch { return ""; } }));
    const queued = new Set(queue), visited = new Set();
    const index = loadSearchIndex();
    const docs = new Map(index.documents.map((d) => [d.url, d]));
    let fetched = 0, skippedRobots = 0, failed = 0;
    // Sitemap discovery for each seed origin (bounded, robots-aware,
    // follows one level of sitemap-index files, keeps <lastmod> freshness).
    const lastmodByUrl = new Map();
    async function harvestSitemap(sitemapUrl, depth) {
      if (queue.length >= maxPages * 3 || depth > 1) return;
      if (!(await crawlAllowed(sitemapUrl))) return;
      const page = await fetchPublicPage(sitemapUrl, { timeout: 8000, limit: 1500000 });
      const entries = [...page.text.matchAll(/<(?:url|sitemap)>[\s\S]*?<loc>\s*([^<]+)\s*<\/loc>(?:[\s\S]*?<lastmod>\s*([^<]+)\s*<\/lastmod>)?[\s\S]*?<\/(?:url|sitemap)>/gi)];
      const locs = entries.length ? entries.map((m) => [m[1], m[2]]) :
        [...page.text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) => [m[1], null]);
      for (const [rawLoc, lastmod] of locs) {
        const loc = NexusEmbed.normalize(decodeHtml(String(rawLoc).trim()));
        if (!loc) continue;
        try { if (!seedHosts.has(new URL(loc).hostname)) continue; } catch { continue; }
        if (/sitemap[^/]*\.xml(\.gz)?$/i.test(new URL(loc).pathname) && depth < 1) { await harvestSitemap(loc, depth + 1); continue; }
        if (lastmod) lastmodByUrl.set(canonicalIndexKey(loc), String(lastmod).trim().slice(0, 40));
        if (!queued.has(loc)) { queued.add(loc); queue.push(loc); }
        if (queue.length >= maxPages * 3) break;
      }
    }
    for (const seed of [...queue]) {
      if (queue.length >= maxPages * 3) break;
      try { await harvestSitemap(new URL(seed).origin + "/sitemap.xml", 0); } catch {}
    }
    const hostLastFetch = new Map();
    while (queue.length && fetched < Math.min(120, Math.max(1, maxPages))) {
      const url = queue.shift();
      if (!url || visited.has(url)) continue;
      visited.add(url);
      try {
        if (!(await crawlAllowed(url))) { skippedRobots++; continue; }
        const host = new URL(url).hostname;
        const waitMs = 250 - (Date.now() - (hostLastFetch.get(host) || 0));
        if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
        hostLastFetch.set(host, Date.now());
        const page = await fetchPublicPage(url, { timeout: 9000, limit: 1200 * 1024 });
        if (!/text\/html|application\/xhtml/i.test(page.contentType)) continue;
        const reader = extractReader(page.text, page.finalUrl);
        const text = clip([reader.description, ...reader.blocks.map((b) => b.text)].join(" "), 5000);
        const doc = normalizeIndexDoc({ url: page.finalUrl, title: reader.title || page.finalUrl,
          description: reader.description || text, text, siteName: reader.siteName,
          source: "crawler", date: lastmodByUrl.get(canonicalIndexKey(url)) || "",
          crawledAt: new Date().toISOString() });
        if (doc && doc.title) { docs.set(doc.url, doc); fetched++; }
        for (const link of extractCrawlLinks(page.text, page.finalUrl)) {
          try {
            if (!seedHosts.has(new URL(link).hostname) || queued.has(link) || queue.length >= maxPages * 3) continue;
            queued.add(link); queue.push(link);
          } catch {}
        }
      } catch { failed++; }
    }
    const next = { documents: [...docs.values()].slice(-INDEX_MAX_DOCS), lastCrawledAt: new Date().toISOString(),
      lastCrawl: { startedAt, fetched, skippedRobots, failed, seeds: seedHosts.size } };
    saveSearchIndex(next);
    return { ok: true, documents: next.documents.length, lastCrawledAt: next.lastCrawledAt, ...next.lastCrawl,
      note: "Nexus index: 412-doc bundled seed + robots-aware sitemap/link crawl, capped at 5000 docs. Web results still come from multiple sources. Not Google-scale." };
  })();
  indexCrawlRunning = run;
  try { return await run; } finally { if (indexCrawlRunning === run) indexCrawlRunning = null; }
}
function ensureIndexWarm() {
  try {
    const index = loadSearchIndex();
    const stale = !index.lastCrawledAt || Date.now() - Date.parse(index.lastCrawledAt) > 6 * 60 * 60 * 1000;
    if (stale && env("NEXUS_INDEX_CRAWL") !== "off") crawlNexusIndex({ maxPages: 60 }).catch(() => {});
  } catch {}
}
function searchIndexStatus() {
  const index = loadSearchIndex();
  return { documents: index.documents.length, cap: INDEX_MAX_DOCS, lastCrawledAt: index.lastCrawledAt,
    lastCrawl: index.lastCrawl, crawling: !!indexCrawlRunning,
    note: "Stored Nexus index (412-doc seed + crawler, cap 5000) merged and ranked with multi-source web results. Not Google-scale.", cap: INDEX_MAX_DOCS };
}

/* SSRF guard for research fetching */
function isPrivateIp(ip) {
  let v = String(ip || "").toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (v.startsWith("::ffff:")) { // IPv4-mapped IPv6 (dotted or URL-normalized hex)
    const rest = v.slice(7), m = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    v = m ? [parseInt(m[1], 16) >> 8, parseInt(m[1], 16) & 255, parseInt(m[2], 16) >> 8, parseInt(m[2], 16) & 255].join(".") : rest;
  }
  if (net.isIPv4(v)) {
    const [a, b, c] = v.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
      || (a === 169 && b === 254) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0)
      || a >= 224;
  }
  return v === "::1" || v === "::" || /^fe[89ab]/.test(v) || v.startsWith("fc") || v.startsWith("fd")
    || v.startsWith("ff") || v.startsWith("2001:db8");
}
const dnsCache = new Map();
async function assertPublicUrl(raw) {
  const normalized = NexusEmbed.normalize(raw);
  if (!normalized) throw new Error("That does not look like a complete website address. Try something like youtube.com.");
  const u = new URL(normalized);
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http/https URLs.");
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Blocked local address.");
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new Error("Blocked private address."); return u; }
  const cached = dnsCache.get(host);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return u;
  const records = await Promise.race([dns.lookup(host, { all: true }),
    new Promise((_, rej) => setTimeout(() => rej(new Error("That site took too long to answer.")), 1500))]);
  if (!records.length || records.some((r) => isPrivateIp(r.address))) throw new Error("Blocked private address.");
  /* Cache ONLY after validation passes: caching first would let a host
     that resolved private once skip the check for the next 5 minutes. */
  dnsCache.set(host, { at: Date.now() });
  if (dnsCache.size > 500) dnsCache.delete(dnsCache.keys().next().value);
  return u;
}

/* ---------- optional in-Nexus preview reader (SSRF-safe) ----------
   Search results navigate same-tab like Google/Bing. /view is only the
   optional Preview in Nexus button. The viewer iframes
   the real site when framing is allowed; many sites block framing with
   X-Frame-Options / CSP frame-ancestors, so this endpoint reports whether
   framing is allowed AND returns a sanitized text/images reader extract as
   the honest fallback. Every redirect hop is re-checked against private /
   local addresses; http/https only; size + time capped. */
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
  /* identity: favicon + theme + byline so Preview depicts the real site */
  const iconHref = (() => {
    const tags = [...clean.matchAll(/<link[^>]+rel=["'][^"']*(?:apple-touch-icon|icon)[^"']*["'][^>]*>/gi)]
      .map((m) => m[0]);
    const hrefs = tags.map((t) => (t.match(/href=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
    const best = hrefs.find((h) => /apple-touch|192|180|144|96/.test(h)) || hrefs[0] || "/favicon.ico";
    try { const u = new URL(decodeHtml(best), baseUrl);
      return /^https?:$/.test(u.protocol) ? u.toString() : ""; } catch { return ""; }
  })();
  const themeColor = metaContent(clean, ["theme-color"]);
  const author = metaContent(clean, ["author", "article:author", "twitter:creator"]);
  const published = metaContent(clean, ["article:published_time", "datePublished", "og:updated_time"]);
  const absUrl = (raw) => { try { const u = new URL(decodeHtml(String(raw || "")), baseUrl);
    return /^https?:$/.test(u.protocol) ? u.toString() : ""; } catch { return ""; } };
  const imgSrc = (tag) => {
    const srcset = (tag.match(/srcset=["']([^"']+)["']/i) || [])[1];
    if (srcset) {
      const parts = srcset.split(",").map((x) => x.trim().split(/\s+/))
        .filter((x) => x[0]).sort((a, b) => (parseInt(b[1]) || 0) - (parseInt(a[1]) || 0));
      if (parts[0]) return absUrl(parts[0][0]);
    }
    return absUrl((tag.match(/(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i) || [])[1] || "");
  };
  const segmentsOf = (inner) => {
    const segs = [];
    const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let last = 0, m;
    const pushText = (raw) => { const t = stripTags(raw); if (t) segs.push({ text: t }); };
    while ((m = re.exec(inner))) {
      pushText(inner.slice(last, m.index));
      const href = absUrl(m[1]), text = stripTags(m[2]);
      if (text) segs.push(href ? { text, href } : { text });
      last = m.index + m[0].length;
    }
    pushText(inner.slice(last));
    return segs.slice(0, 24);
  };
  const blocks = [];
  const seenText = new Set([title.toLowerCase(), description.toLowerCase()].filter(Boolean));
  const seenImg = new Set(heroImage ? [heroImage] : []);
  const images = [];
  const tokenRe = /<(h1|h2|h3|h4|p|li|blockquote|pre|figure)[^>]*>([\s\S]*?)<\/\1>|<img[^>]+>/gi;
  for (const m of main.matchAll(tokenRe)) {
    if (blocks.length >= 80) break;
    if (!m[1]) {
      const src = imgSrc(m[0]);
      if (!src || seenImg.has(src)) continue;
      if (/(sprite|pixel|tracking|badge|button|spacer|1x1)/i.test(src)) continue;
      const alt = decodeHtml((m[0].match(/alt=["']([^"']*)["']/i) || [])[1] || "");
      seenImg.add(src);
      const img = { src, alt: clip(alt, 160) };
      if (images.length < 12) images.push(img);
      blocks.push({ kind: "image", ...img });
      continue;
    }
    const kind = m[1].toLowerCase(), inner = m[2] || "";
    if (kind === "figure") {
      const imgTag = (inner.match(/<img[^>]+>/i) || [])[0] || "";
      const src = imgTag && imgSrc(imgTag);
      const cap = stripTags((inner.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i) || [])[1] || "");
      if (src && !seenImg.has(src)) {
        seenImg.add(src);
        const alt = decodeHtml((imgTag.match(/alt=["']([^"']*)["']/i) || [])[1] || "");
        const img = { src, alt: clip(alt, 160), caption: clip(cap, 240) };
        if (images.length < 12) images.push(img);
        blocks.push({ kind: "image", ...img });
      } else if (cap && cap.length >= 12) blocks.push({ kind: "p", text: clip(cap, 400) });
      continue;
    }
    if (kind === "pre") {
      const text = decodeHtml(inner.replace(/<[^>]+>/g, "")).trim();
      if (text.length >= 8) blocks.push({ kind: "pre", text: clip(text, 2000) });
      continue;
    }
    const text = stripTags(inner);
    if (text.length < (kind.startsWith("h") ? 3 : kind === "li" ? 24 : 40)) continue;
    if (READER_SPAM.test(text)) continue;
    if (/^(cookie|we use cookies|accept all|subscribe to|sign in to|log in to|enable javascript|please enable|advertisement)\b/i.test(text)) continue;
    const key = text.toLowerCase();
    if (seenText.has(key)) continue;
    seenText.add(key);
    blocks.push({ kind, text: clip(text, 1200), segments: segmentsOf(inner) });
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
  return { title, description, siteName, heroImage, favicon: iconHref, themeColor, author, published, videoEmbed, blocks, images, links };
}
const readerInflight = new Map();
/* Tokenised / signed / credential-bearing URLs are never reader-cached
   (nor inflight-shared): their extract/finalUrl must not be served to a
   later requester who only knows the un-tokenised address. */
function readerCacheSensitive(raw) {
  try {
    const u = new URL(String(raw || ""));
    if (u.username || u.password) return true;
    const sensitiveName = /(token|auth|api[-_]?key|secret|pass(word|wd)?|session|cookie|signature|credential|access|private|jwt|otp|expires|policy|awsaccesskeyid|googleaccessid|(^|[-_])sig($|[-_])|(^|[-_])key$|(^|[-_])code$)/i;
    for (const name of u.searchParams.keys()) if (sensitiveName.test(name)) return true;
    if (/\/(token|secret|reset-password|magic-link|verify|invitation|invite)(\/|$)/i.test(u.pathname)) return true;
    if (/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(u.pathname)) return true; /* JWT in path */
    if (u.hash && sensitiveName.test(u.hash)) return true;
    return false;
  } catch { return true; }
}
async function readerFor(rawUrl) {
  const key = NexusEmbed.normalize(rawUrl);
  if (!key) throw new Error("That does not look like a complete website address. Try something like youtube.com.");
  const cacheable = !readerCacheSensitive(key);
  const hit = cacheable ? readerCache.get(key) : null;
  if (hit && Date.now() - hit.at < (hit.error ? 60 * 1000 : 30 * 60 * 1000)) {
    if (hit.error) throw hit.error;
    return hit.data;
  }
  if (cacheable && readerInflight.has(key)) return readerInflight.get(key);
  const job = (async () => {
    const embed = NexusEmbed.resolve(key);
    if (embed) {
      // Official embed is instant: never wait on fetching the watch page.
      const data = { url: key, finalUrl: key, framable: true, embed,
        reader: { title: "", description: "", siteName: embed.label, heroImage: embed.thumbnail || "", videoEmbed: embed, blocks: [], images: [], links: [] },
        note: "" };
      if (cacheable) readerCache.set(key, { at: Date.now(), data });
      return data;
    }
    let page;
    /* Meta/hero live early in the page; never wait on a full heavy page. */
    try { page = await fetchPublicPage(key, { timeout: 3500, limit: 320 * 1024 }); }
    catch (err) {
      const friendly = new Error(NexusEmbed.friendlyError(err));
      if (cacheable) readerCache.set(key, { at: Date.now(), error: friendly });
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
    /* Also skip when a redirect landed on a tokenised URL. */
    if (cacheable && !readerCacheSensitive(page.finalUrl)) {
      readerCache.set(key, { at: Date.now(), data });
      if (readerCache.size > 200) readerCache.delete(readerCache.keys().next().value);
    }
    return data;
  })();
  if (!cacheable) return job;
  readerInflight.set(key, job);
  try { return await job; } finally { readerInflight.delete(key); }
}

/* ---------- AI providers ---------- */
const SYSTEM = "You are Nexus 2.0, a helpful assistant. Be clear, accurate and concise. Use simple formatting.";
function cleanMessages(messages) {
  if (!Array.isArray(messages)) return [];
  /* Client-supplied system messages are dropped: only the server sets the
     system prompt. Skills/memory travel in dedicated fields instead, so a
     guest can never inject owner memory or override Nexus instructions. */
  return messages.slice(-16).filter((m) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: clip(m.content, 12000) }));
}
function cleanRichMessages(messages) {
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
/* ---------- multi-model router (Edge OS) ----------
   Routes by task: fast small model for quick chat, standard for everyday,
   smart large model for code / reasoning / writing. Automatic fallback
   chain on error or rate-limit. Override any tier in host env:
   GROQ_MODEL_FAST, GROQ_MODEL (standard, existing), GROQ_MODEL_SMART. */
const NEXUS_AI_MODEL = () => env("GROQ_MODEL") || "openai/gpt-oss-20b";
const AI_MODELS = () => ({
  fast: env("GROQ_MODEL_FAST") || "llama-3.1-8b-instant",
  standard: NEXUS_AI_MODEL(),
  smart: env("GROQ_MODEL_SMART") || "openai/gpt-oss-120b",
});
const aiMock = () => env("NEXUS_AI_MOCK") === "1"; // host-owner test mode only
function classifyTask(messages, hint) {
  const h = String(hint || "").toLowerCase();
  if (["fast", "standard", "smart"].includes(h)) return h;
  if (["code", "reasoning", "writing", "research", "agent"].includes(h)) return "smart";
  if (["quick", "chat", "classify"].includes(h)) return "fast";
  const last = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const t = typeof last === "string" ? last : "";
  if (/```|\b(code|function|debug|script|bug|error|python|javascript|sql|regex|algorithm)\b/i.test(t)) return "smart";
  if (/\b(write|essay|story|poem|letter|email|blog|speech|cover letter)\b/i.test(t) && t.length > 60) return "smart";
  if (/\b(analyze|analyse|compare|explain why|step by step|plan|strategy|pros and cons|deep dive)\b/i.test(t)) return "smart";
  if (t.length < 80 && !/\?/.test(t.slice(0, -1))) return "fast";
  if (t.length < 40) return "fast";
  return "standard";
}
function modelChain(task) {
  const m = AI_MODELS();
  const order = task === "smart" ? [m.smart, m.standard, m.fast]
    : task === "fast" ? [m.fast, m.standard]
    : [m.standard, m.fast, m.smart];
  return [...new Set(order.filter(Boolean))];
}
async function groqChatFull(messages, { model, maxTokens = 900 } = {}) {
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("GROQ_API_KEY")}` },
    body: JSON.stringify({ model: model || NEXUS_AI_MODEL(), messages, temperature: 0.6, max_tokens: maxTokens }),
    signal: AbortSignal.timeout(60000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(r.status === 429 ? "Groq rate limit or quota reached. Try again later or use another Nexus AI model." : r.status === 401 || r.status === 403 ? "Groq rejected the request. Check GROQ_API_KEY in Render Environment." : r.status === 404 ? "That Groq model is not available for this API key." : `Groq is temporarily unavailable (HTTP ${r.status}).`), { status: [400,401,403,404,429].includes(r.status) ? r.status : 502, groqStatus: r.status, upstream: clip(data.error?.message || "", 300) });
  return { text: data.choices?.[0]?.message?.content || "", model: data.model || model, usage: data.usage || null, finishReason: data.choices?.[0]?.finish_reason || null };
}
async function groqChat(messages, { modelOverride, maxTokens = 900 } = {}) {
  return (await groqChatFull(messages, { model: modelOverride, maxTokens })).text;
}

/* ---------- Gemini provider (key only in host env) ----------
   Set GEMINI_API_KEY in Render Environment (GOOGLE_GENERATIVE_AI_API_KEY is
   also accepted). The key is sent only in x-goog-api-key to Google, never
   logged, returned, or stored. Models are discovered from the API for the
   configured key, so newly available models appear without a code change. */
/* Base is env-overridable only so tests can point at a local mock;
   production default is Google's Gemini API. */
const GEMINI_BASE = (env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, "");
const geminiKey = () => env("GEMINI_API_KEY") || env("GOOGLE_GENERATIVE_AI_API_KEY");
const geminiConfigured = () => !!geminiKey();
let geminiModelsCache = { at: 0, models: null };
let geminiModelsInflight = null;
function geminiError(status, upstreamMessage, opts = {}) {
  const clean = clip(String(upstreamMessage || "").replace(/key=[^&\s]+/gi, "key=[redacted]"), 300);
  const low = clean.toLowerCase();
  /* Only blame the key when Google actually says the key is bad. A model
     Google will not run for this key (retired preview, no access, wrong
     API surface) is a model problem, not a key problem — other Gemini
     models working proves the key is fine. */
  const keyInvalid = status === 401 ||
    /api key not valid|api_key_invalid|invalid api key|api key expired|key expired/.test(low);
  const modelUnavailable = !keyInvalid && (status === 404 ||
    /not found|not supported for|no longer available|not available to|does not have access|access denied|permission denied[^.]*model|model[^.]*permission/.test(low) ||
    (opts.agentModel && [400, 403, 404].includes(status)));
  const code = keyInvalid ? "key_invalid"
    : modelUnavailable ? "model_unavailable"
    : status === 429 ? "quota" : "provider_error";
  const msg = keyInvalid
    ? "Gemini rejected the API key. Check that GEMINI_API_KEY in Render Environment is valid."
    : modelUnavailable
      ? (opts.agentModel
        ? `Google would not run that preview model (${opts.agentModel}) for this key.`
        : "That Gemini model is not available for chat with this API key.")
      : status === 429 ? "Gemini rate limit or quota reached. Try again later or use another Nexus AI model."
      : status === 400 ? "Gemini rejected the request parameters for this model."
      : status === 403 ? "Gemini refused the request for this model."
      : `Gemini is temporarily unavailable (HTTP ${status || 502}).`;
  return Object.assign(new Error(msg), { status: status === 429 ? 429 : 502,
    geminiStatus: status || 502, upstream: clean, code });
}
/* Antigravity (and Deep Research) are Google managed agents, not plain
   generateContent chat models: they run through the Interactions API
   with agent=<id> + environment="remote". Sending them to
   :generateContent is what got rejected. They stay selectable in the
   picker exactly as discovered; only the request path differs. */
const isGeminiManagedAgent = (id) => /^(antigravity|deep-research)(-|$)/.test(String(id || "").toLowerCase());
async function geminiFetch(pathname, { method = "GET", body, timeout = 45000, signal } = {}) {
  if (!geminiConfigured()) throw Object.assign(new Error("Gemini is not configured. Add GEMINI_API_KEY in Render Environment."), { status: 503 });
  let r;
  try {
    r = await fetch(GEMINI_BASE + pathname, {
      method,
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey() },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeoutSignal(timeout, signal),
    });
  } catch (e) { if (signal?.aborted) throw e; throw geminiError(502, e.message); }
  return r;
}
async function geminiJson(pathname, opts = {}) {
  const r = await geminiFetch(pathname, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw geminiError(r.status, data.error?.message || data.message || "",
    { agentModel: opts.agentModel });
  return data;
}
const geminiModelId = (name) => String(name || "").replace(/^models\//, "").trim();
function geminiCapability(model) {
  const id = geminiModelId(model.name || model.id).toLowerCase();
  const methods = model.supportedGenerationMethods || model.methods || [];
  if (isGeminiManagedAgent(id)) return ["chat", "agent"];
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
          agent: isGeminiManagedAgent(id),
        });
      }
      pageToken = data.nextPageToken || "";
      if (!pageToken) break;
    }
    geminiModelsCache = { at: Date.now(), models };
    return models;
  })();
  try { return await geminiModelsInflight; }
  catch (e) { if (geminiModelsCache.models?.length) return geminiModelsCache.models; throw e; }
  finally { geminiModelsInflight = null; }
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
  const pool = capability === "chat" ? models.filter((m) => !isGeminiManagedAgent(m.id) && !m.capabilities.includes("image") && !m.capabilities.includes("audio") && !m.capabilities.includes("video")) : models;
  const picked = geminiPick(pool, capability, prefs);
  if (!picked) throw Object.assign(new Error(`No Gemini ${capability} model is available for this API key.`), { status: 404 });
  return picked;
}
function geminiContents(messages) {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages.filter((m) => m.role !== "system").map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content || "") }],
  })).filter((m) => m.parts[0].text);
  return { system, contents: contents.length ? contents : [{ role: "user", parts: [{ text: "Hello" }] }] };
}
function geminiText(data) {
  return (data.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("");
}
function geminiAgentInput(messages) {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const turns = messages.filter((m) => m.role !== "system" && String(m.content || "").trim())
    .map((m) => (m.role === "assistant" ? "Assistant: " : "User: ") + String(m.content).trim());
  return [system ? "Instructions:\n" + system : "",
    turns.length > 1 ? "Conversation so far:\n" + turns.slice(0, -1).join("\n\n") : "",
    turns.length ? turns[turns.length - 1].replace(/^User: /, "") : "Hello",
    "Answer the last user message directly and completely in your final output."]
    .filter(Boolean).join("\n\n");
}
function geminiAgentText(data) {
  if (typeof data?.output_text === "string" && data.output_text.trim()) return data.output_text;
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  const collect = (step) => (Array.isArray(step?.content) ? step.content : [])
    .filter((c) => c && (c.type === "text" || typeof c.text === "string"))
    .map((c) => c.text || "").join("");
  const outputs = steps.filter((st) => st?.type === "model_output").map(collect).filter((t) => t.trim());
  if (outputs.length) return outputs.join("\n");
  const anyText = steps.map(collect).filter((t) => t.trim());
  return anyText.length ? anyText[anyText.length - 1] : "";
}
async function geminiAgentChat(messages, modelId, signal) {
  /* Correct shape for managed agents: POST /v1beta/interactions with
     agent=<id>, input=<task>, environment="remote". No temperature /
     max_output_tokens / thinking fields — the agent API rejects them. */
  const data = await geminiJson("/interactions", {
    method: "POST", timeout: 180000, signal, agentModel: modelId,
    body: { agent: modelId, input: geminiAgentInput(messages), environment: "remote" },
  });
  if (data?.status && !["completed", "succeeded", "done"].includes(String(data.status).toLowerCase()))
    throw geminiError(502, data.error?.message || ("interaction status " + data.status), { agentModel: modelId });
  const text = geminiAgentText(data);
  if (!text.trim()) throw geminiError(502, "empty agent response", { agentModel: modelId });
  return { text, model: "gemini:" + modelId, provider: "gemini",
    usage: data.usage || data.usageMetadata || null, finishReason: data.status || "completed" };
}
async function geminiChatFull(messages, { model, task = "standard", maxTokens = 900 } = {}) {
  const modelId = await geminiResolveModel(model, "chat", task);
  if (isGeminiManagedAgent(modelId)) return geminiAgentChat(messages, modelId);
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
async function geminiStream(messages, { model, task = "standard", maxTokens = 900, onToken, onModel, signal } = {}) {
  const modelId = await geminiResolveModel(model, "chat", task);
  if (isGeminiManagedAgent(modelId)) {
    /* Managed agents answer as one completed interaction; emit it in
       chunks once it succeeds so a denial still falls back cleanly
       before any token reaches the client. */
    const out = await geminiAgentChat(messages, modelId, signal);
    if (onModel) onModel("gemini:" + modelId, task);
    for (let i = 0; i < out.text.length; i += 160) onToken(out.text.slice(i, i + 160));
    return { model: "gemini:" + modelId, provider: "gemini", task };
  }
  const { system, contents } = geminiContents(messages);
  const r = await geminiFetch(`/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`, {
    method: "POST", timeout: 120000, signal,
    body: {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: Math.max(64, Math.min(8192, Number(maxTokens) || 900)) },
    },
  });
  if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw geminiError(r.status, d.error?.message || "", { agentModel: isGeminiManagedAgent(modelId) ? modelId : undefined }); }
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
async function openaiFetch(pathname, { method = "GET", body, form, timeout = 90000, signal } = {}) {
  if (!openaiConfigured()) throw Object.assign(new Error("OpenAI is not configured. Add OPENAI_API_KEY in Render Environment."), { status: 503 });
  let r;
  try {
    r = await fetch(OPENAI_BASE + pathname, {
      method,
      headers: { Authorization: `Bearer ${openaiKey()}`, ...(form ? {} : { "Content-Type": "application/json" }) },
      body: form || (body === undefined ? undefined : JSON.stringify(body)),
      signal: timeoutSignal(timeout, signal),
    });
  } catch (e) { if (signal?.aborted) throw e; throw openaiError(502, e.message); }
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
  try { return await openaiModelsInflight; }
  catch (e) { if (openaiModelsCache.models?.length) return openaiModelsCache.models; throw e; }
  finally { openaiModelsInflight = null; }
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
async function openaiStream(messages, { model, task = "standard", maxTokens = 900, onToken, onModel, signal } = {}) {
  const modelId = await openaiResolveModel(model, "chat", task);
  const r = await openaiFetch("/chat/completions", { method: "POST", timeout: 120000, signal, body: { model: modelId, messages, stream: true, max_completion_tokens: Math.max(64, Math.min(8192, Number(maxTokens) || 900)) } });
  if (!r.ok || !r.body) { const d = await r.json().catch(() => ({})); throw openaiError(r.status, d.error?.message || ""); }
  if (onModel) onModel("openai:" + modelId, task);
  const dec = new TextDecoder(); let buf = "", sent = 0;
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    const lines = buf.split("\n"); buf = lines.pop() || "";
    for (const line of lines) {
      const s = line.trim(); if (!s.startsWith("data:")) continue;
      const d = s.slice(5).trim(); if (!d || d === "[DONE]") continue;
      try { const raw = JSON.parse(d).choices?.[0]?.delta?.content || ""; const c = typeof raw === "string" ? raw : Array.isArray(raw) ? raw.map((x) => x?.text || "").join("") : ""; if (c) { sent += c.length; onToken(c); } } catch {}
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
async function museFetch(pathname, { method = "GET", body, timeout = 90000, signal } = {}) {
  if (!museConfigured()) throw Object.assign(new Error("Muse is not configured. Add MODEL_API_KEY in Render Environment."), { status: 503, statusCode: 503 });
  let r;
  try {
    r = await fetch(museBase() + pathname, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${museKey()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeoutSignal(timeout, signal),
    });
  } catch (e) { if (signal?.aborted) throw e; throw museError(502, e.message); }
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
  try { return await museModelsInflight; }
  catch (e) { if (museModelsCache.models?.length) return museModelsCache.models; throw e; }
  finally { museModelsInflight = null; }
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
async function museStream(messages, { model, task = "standard", maxTokens = 900, tools, toolChoice, temperature, onToken, onModel, signal } = {}) {
  const modelId = await museResolveModel(model, task);
  const r = await museFetch("/chat/completions", {
    method: "POST", timeout: 240000, signal,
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
    const deltaText = typeof delta.content === "string" ? delta.content
      : Array.isArray(delta.content) ? delta.content.map((x) => x?.text || "").join("") : "";
    if (deltaText) {
      sent += deltaText.length;
      if (onToken) onToken(deltaText);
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

/* ---------- Nexus AI model catalog (dropdown) ----------
   Signed-in users see every model their configured Gemini/OpenAI/Muse keys can
   access, plus the configured Groq chat tiers. Non-chat models stay visible
   but disabled in the chat dropdown. Guests only get Default: the server
   also strips any model a guest tries to force in /api/ai. */
/* Groq models are discovered from GET /openai/v1/models for the configured
   GROQ_API_KEY (key sent only as Bearer to Groq, never returned), so every
   model the key can access appears. The configured fast/standard/smart
   tiers are only a fallback if discovery itself fails. */
let groqModelsCache = { at: 0, models: null };
let groqModelsInflight = null;
function groqCapability(idRaw) {
  const id = String(idRaw || "").toLowerCase();
  if (/whisper|transcribe/.test(id)) return ["transcription"];
  if (/tts|playai|speech/.test(id)) return ["audio"];
  if (/guard|moderation|safety/.test(id)) return ["safety"];
  if (/vision|scout|maverick/.test(id)) return ["chat", "vision"];
  return ["chat"];
}
async function groqListModels(force = false) {
  if (!env("GROQ_API_KEY")) return [];
  if (!force && groqModelsCache.models && Date.now() - groqModelsCache.at < 10 * 60000) return groqModelsCache.models;
  if (groqModelsInflight) return groqModelsInflight;
  groqModelsInflight = (async () => {
    let r;
    try {
      r = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${env("GROQ_API_KEY")}` },
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) { throw Object.assign(new Error("Groq model list could not be reached. Tap refresh to try again."), { status: 502 }); }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(r.status === 401 || r.status === 403
      ? "Groq rejected the request. Check that GROQ_API_KEY in Render Environment is valid."
      : r.status === 429 ? "Groq rate limit reached while listing models. Tap refresh in a minute."
      : `Groq model list is temporarily unavailable (HTTP ${r.status}).`), { status: r.status === 429 ? 429 : 502 });
    const seen = new Set(), models = [];
    for (const m of data.data || []) {
      if (!m?.id || seen.has(m.id)) continue;
      seen.add(m.id);
      models.push({ id: m.id, displayName: m.id, ownedBy: m.owned_by || null,
        created: m.created || null, capabilities: groqCapability(m.id) });
    }
    groqModelsCache = { at: Date.now(), models };
    return models;
  })();
  try { return await groqModelsInflight; }
  catch (e) { if (groqModelsCache.models?.length) return groqModelsCache.models; throw e; }
  finally { groqModelsInflight = null; }
}
function groqTierModels() {
  const tiers = AI_MODELS();
  const byId = new Map();
  for (const [tier, model] of Object.entries(tiers)) {
    if (!model) continue;
    if (!byId.has(model)) byId.set(model, []);
    byId.get(model).push(tier);
  }
  return [...byId.entries()].map(([model, labels]) => ({
    id: model, displayName: model, capabilities: ["chat"], tierLabel: labels.join("/"),
  }));
}
function catalogModel(provider, m) {
  const capabilities = [...new Set(m.capabilities || [])];
  const chat = capabilities.includes("chat") &&
    !(provider === "gemini" && capabilities.some((c) => ["image", "audio", "video"].includes(c)));
  const displayName = m.displayName || m.id;
  const base = displayName && displayName !== m.id ? `${displayName} — ${m.id}` : m.id;
  return {
    id: `${provider}:${m.id}`, provider, model: m.id, displayName,
    label: (chat ? base + (m.agent ? " (managed agent)" : "")
      : `${base} (${capabilities.join(", ") || "not chat in Nexus"})`) + (m.tierLabel ? ` (${m.tierLabel})` : ""),
    capabilities, chat, agent: !!m.agent,
    disabledReason: chat ? null : "From your key, but not a chat model in Nexus",
  };
}
const sortCatalogModels = (models) => models.sort((a, b) =>
  Number(b.chat) - Number(a.chat) || a.model.localeCompare(b.model, undefined, { numeric: true }));
async function aiModelCatalog({ signedIn = false, admin = false, refresh = false } = {}) {
  const configured = {
    gemini: geminiConfigured(), openai: openaiConfigured(), muse: museConfigured(), groq: !!env("GROQ_API_KEY"),
  };
  const defaultGroup = {
    id: "default", label: "Default", configured: true, error: null,
    models: [{ id: "", provider: "default", model: "", displayName: "Default",
      label: "Default — Nexus AI auto", capabilities: ["chat"], chat: true }],
  };
  /* Discovery runs for guests too so the picker can honestly show every
     model the owner's Render keys can access (counts + names, never keys).
     Guests still cannot select a provider model: canSelect stays false and
     /api/ai strips any model a guest tries to force. */
  const [geminiResult, openaiResult, museResult, groqResult] = await Promise.allSettled([
    configured.gemini ? geminiListModels(refresh) : Promise.resolve([]),
    configured.openai ? openaiListModels(refresh) : Promise.resolve([]),
    configured.muse ? museListModels(refresh) : Promise.resolve([]),
    configured.groq ? groqListModels(refresh) : Promise.resolve([]),
  ]);
  const providerGroup = (id, label, result, fallbackModels) => {
    let raw = result.status === "fulfilled" ? result.value : [];
    let error = !configured[id] ? `${label} is not configured — add its API key in Render Environment.`
      : result.status === "rejected" ? result.reason.message : null;
    if (result.status === "rejected" && fallbackModels?.length) {
      raw = fallbackModels;
      error = `${label} model list failed — showing configured tiers. Tap refresh.`;
    }
    const seen = new Set(), models = [];
    for (const m of sortCatalogModels(raw.map((x) => catalogModel(id, x)))) {
      if (seen.has(m.id)) continue;
      seen.add(m.id); models.push(m);
    }
    return {
      id, label, configured: configured[id], models, error,
      count: models.length, chatCount: models.filter((m) => m.chat).length,
    };
  };
  const groups = [
    defaultGroup,
    providerGroup("gemini", "Gemini", geminiResult),
    providerGroup("openai", "OpenAI", openaiResult),
    providerGroup("muse", "Muse", museResult),
    providerGroup("groq", "Groq", groqResult, configured.groq ? groqTierModels() : []),
  ];
  return { guest: !signedIn, signedIn: !!signedIn, admin: !!admin, canSelect: !!signedIn, configured, groups,
    counts: {
      total: groups.reduce((n, g) => n + g.models.length, 0),
      chat: groups.reduce((n, g) => n + g.models.filter((m) => m.chat).length, 0),
    },
    note: signedIn
      ? "One Nexus AI. Every model listed came from your Render API keys. Picking a model sends that exact model; Default lets Nexus choose."
      : "Guests use Default or guest-limited Nexus Agent. The models below come from the owner's Render API keys — sign in to pick one." };
}
function explicitModelError(requested) {
  const model = String(requested || "");
  if (!model) return null;
  if (!/^(gemini|openai|muse|groq):.+$/.test(model))
    return Object.assign(new Error("Model must be Default, gemini:MODEL, openai:MODEL, muse:MODEL or groq:MODEL."), { status: 400 });
  if (model.startsWith("gemini:") && !geminiConfigured())
    return Object.assign(new Error("Gemini is not configured. Add GEMINI_API_KEY in Render Environment."), { status: 503 });
  if (model.startsWith("openai:") && !openaiConfigured())
    return Object.assign(new Error("OpenAI is not configured. Add OPENAI_API_KEY in Render Environment."), { status: 503 });
  if (model.startsWith("muse:") && !museConfigured())
    return Object.assign(new Error("Muse is not configured. Add MODEL_API_KEY in Render Environment."), { status: 503 });
  if (model.startsWith("groq:")) {
    if (!env("GROQ_API_KEY"))
      return Object.assign(new Error("Groq is not configured. Add GROQ_API_KEY in Render Environment."), { status: 503 });
    const wanted = model.slice(5);
    if (!groqCatalogModels().some((m) => m.model === wanted))
      return Object.assign(new Error(`Groq model "${wanted}" is not one of the configured Nexus Groq models.`), { status: 404 });
  }
  return null;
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
const aiNotConfigured = () => Object.assign(new Error("Nexus AI is not configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY, MODEL_API_KEY or GROQ_API_KEY in Render Environment. Search and the rest of Nexus still work."), { status: 503 });
async function aiRoutedOnce(messages, opts = {}) {
  const task = classifyTask(messages, opts.task);
  if (aiMock()) return { text: `[mock ${task}] Nexus AI test reply to: ${clip([...messages].reverse().find((m) => m.role === "user")?.content || "", 120)}`, model: "mock-" + task, task, usage: null, finishReason: "stop" };
  let lastErr;
  const requested = String(opts.model || "");
  const explicitErr = explicitModelError(requested);
  if (explicitErr) throw explicitErr;
  if (Array.isArray(opts.tools) && opts.tools.length && museConfigured() && (!requested || requested.startsWith("muse:"))) {
    try { const out = await museChatFull(messages, { model: museModelName(requested), task, maxTokens: opts.maxTokens, tools: opts.tools, toolChoice: opts.toolChoice, temperature: opts.temperature }); return { ...out, task }; }
    catch (e) { lastErr = e; console.error("Muse tools fallback:", e.message); if (requested.startsWith("muse:")) throw e; }
  }
  if (geminiConfigured() && (!requested || requested.startsWith("gemini:"))) {
    try { const out = await geminiChatFull(messages, { model: requested.replace(/^gemini:/, "") || undefined, task, maxTokens: opts.maxTokens }); return { ...out, task }; }
    catch (e) { lastErr = e; console.error("Gemini fallback:", e.message); if (requested.startsWith("gemini:")) throw e; }
  }
  if (openaiConfigured() && (!requested || requested.startsWith("openai:"))) {
    try { const out = await openaiChatFull(messages, { model: requested.replace(/^openai:/, "") || undefined, task, maxTokens: opts.maxTokens }); return { ...out, task }; }
    catch (e) { lastErr = e; console.error("OpenAI fallback:", e.message); if (requested.startsWith("openai:")) throw e; }
  }
  if (museConfigured() && (!requested || requested.startsWith("muse:"))) {
    try { const out = await museChatFull(messages, { model: museModelName(requested), task, maxTokens: opts.maxTokens, tools: opts.tools, toolChoice: opts.toolChoice, temperature: opts.temperature }); return { ...out, task }; }
    catch (e) { lastErr = e; console.error("Muse fallback:", e.message); if (requested.startsWith("muse:")) throw e; }
  }
  if (env("GROQ_API_KEY") && (!requested || requested.startsWith("groq:"))) {
    const chain = requested ? [requested.slice(5)] : modelChain(task);
    for (const model of chain) {
      try {
        const out = await groqChatFull(messages, { model, maxTokens: opts.maxTokens });
        return { ...out, model: requested ? "groq:" + model : out.model, provider: "groq", task };
      } catch (e) {
        lastErr = e; console.error("AI router fallback:", model, e.message);
        if (requested) throw e;
      }
    }
  }
  if (env("OLLAMA_URL") && !requested) {
    try { return { text: await ollamaChat(messages), model: env("OLLAMA_MODEL") || "llama3.2:3b", provider: "ollama", task, usage: null, finishReason: null }; }
    catch (e) { lastErr = e; }
  }
  throw lastErr || aiNotConfigured();
}
function aiFallbackNotice(model, e) {
  const raw = String(model || "");
  const provider = raw.split(":")[0];
  const label = { gemini: "Gemini", openai: "OpenAI", muse: "Muse", groq: "Groq" }[provider] || "AI";
  if (/antigravity/i.test(raw) && e?.code === "model_unavailable")
    return `Google would not run that preview model (${raw.replace(/^gemini:/, "")}) for this key, so Nexus AI used Default. It stays in the picker.`;
  if (e?.code === "model_unavailable" || e?.status === 404)
    return `That ${label} model isn't available for chat, so Nexus AI used Default.`;
  if (e?.code === "quota" || e?.status === 429)
    return "That model hit its limit, so Nexus AI used Default.";
  return "That model could not answer, so Nexus AI used Default.";
}
async function aiRouted(messages, opts = {}) {
  try { return await aiRoutedOnce(messages, opts); }
  catch (e) {
    if (!opts.model || opts._fallbackUsed) throw e;
    console.error("Explicit AI model fallback:", opts.model, e.message);
    const out = await aiRoutedOnce(messages, { ...opts, model: undefined, tools: undefined, _fallbackUsed: true });
    return { ...out, fallbackFrom: opts.model, fallbackReason: e.message,
      fallbackCode: e.code || null, fallbackNotice: aiFallbackNotice(opts.model, e) };
  }
}
async function aiOnce(messages, opts = {}) {
  return (await aiRouted(messages, opts)).text;
}
/* stream tokens from the first model in the chain that answers */
async function streamRoutedOnce(messages, { task, model: requestedModel, maxTokens = 900, tools, toolChoice, temperature, onToken, onModel, signal } = {}) {
  const t = classifyTask(messages, task);
  /* Fallback is only honest before the first token: once any content has
     reached the client, restarting on another model would duplicate /
     splice two answers, so a later provider error surfaces instead. */
  let tokensSent = 0;
  const emit = (c) => { if (c) tokensSent += String(c).length; if (onToken) onToken(c); };
  const noFallback = () => tokensSent > 0 || !!signal?.aborted;
  if (aiMock()) {
    const model = "mock-" + t; if (onModel) onModel(model, t);
    for (const w of `[mock ${t}] Streaming test reply from Nexus Edge OS. `.repeat(3).split(" ")) { if (signal?.aborted) throw Object.assign(new Error("Client disconnected."), { status: 499 }); emit(w + " "); await new Promise((r) => setTimeout(r, 5)); }
    return { model, task: t };
  }
  const requested = String(requestedModel || "");
  const explicitErr = explicitModelError(requested);
  if (explicitErr) throw explicitErr;
  if (!geminiConfigured() && !openaiConfigured() && !museConfigured() && !env("GROQ_API_KEY") && !env("OLLAMA_URL")) throw aiNotConfigured();
  let geminiErr;
  if (Array.isArray(tools) && tools.length && museConfigured() && (!requested || requested.startsWith("muse:"))) {
    try { return await museStream(messages, { model: museModelName(requested), task: t, maxTokens, tools, toolChoice, temperature, onToken: emit, onModel, signal }); }
    catch (e) { geminiErr = e; console.error("Muse stream tools fallback:", e.message); if (requested.startsWith("muse:") || noFallback()) throw e; }
  }
  if (geminiConfigured() && (!requestedModel || String(requestedModel).startsWith("gemini:"))) {
    try { return await geminiStream(messages, { model: String(requestedModel || "").replace(/^gemini:/, "") || undefined, task: t, maxTokens, onToken: emit, onModel, signal }); }
    catch (e) { geminiErr = e; console.error("Gemini stream fallback:", e.message); if (String(requestedModel || "").startsWith("gemini:") || noFallback()) throw e; }
  }
  if (openaiConfigured() && (!requestedModel || String(requestedModel).startsWith("openai:"))) {
    try { return await openaiStream(messages, { model: String(requestedModel || "").replace(/^openai:/, "") || undefined, task: t, maxTokens, onToken: emit, onModel, signal }); }
    catch (e) { geminiErr = e; console.error("OpenAI stream fallback:", e.message); if (String(requestedModel || "").startsWith("openai:") || noFallback()) throw e; }
  }
  if (museConfigured() && (!requested || requested.startsWith("muse:"))) {
    try { return await museStream(messages, { model: museModelName(requested), task: t, maxTokens, tools, toolChoice, temperature, onToken: emit, onModel, signal }); }
    catch (e) { geminiErr = e; console.error("Muse stream fallback:", e.message); if (requested.startsWith("muse:") || noFallback()) throw e; }
  }
  if (!requested && !env("GROQ_API_KEY") && env("OLLAMA_URL")) {
    const base = env("OLLAMA_URL").replace(/\/$/, "");
    const model = env("OLLAMA_MODEL") || "llama3.2:3b";
    const r = await fetch(`${base}/api/chat`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, stream: true, messages }),
      signal: timeoutSignal(120000, signal),
    });
    if (!r.ok || !r.body) throw Object.assign(new Error("Nexus AI is temporarily unavailable. Please try again."), { status: 502 });
    if (onModel) onModel(model, t);
    const dec = new TextDecoder(); let buf = "";
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop() || "";
      for (const line of lines) { try { const c = JSON.parse(line).message?.content || ""; if (c) emit(c); } catch {} }
    }
    return { model, task: t };
  }
  if (!env("GROQ_API_KEY")) throw geminiErr || aiNotConfigured();
  let lastErr = geminiErr;
  for (const model of (requested ? [requested.slice(5)] : modelChain(t))) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("GROQ_API_KEY")}` },
        body: JSON.stringify({ model, stream: true, temperature: 0.6, max_tokens: maxTokens, messages }),
        signal: timeoutSignal(90000, signal),
      });
      if (!r.ok || !r.body) { const txt = await r.text().catch(() => ""); throw new Error(`Groq HTTP ${r.status} ${clip(txt, 160)}`); }
      if (onModel) onModel(requested ? "groq:" + model : model, t);
      const dec = new TextDecoder(); let buf = "";
      for await (const chunk of r.body) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split("\n"); buf = lines.pop() || "";
        for (const line of lines) {
          const s = line.trim(); if (!s.startsWith("data:")) continue;
          const d = s.slice(5).trim(); if (!d || d === "[DONE]") continue;
          try { const c = JSON.parse(d).choices?.[0]?.delta?.content || ""; if (c) emit(c); } catch {}
        }
      }
      return { model: requested ? "groq:" + model : model, task: t };
    } catch (e) {
      lastErr = e; console.error("AI stream fallback:", model, e.message);
      if (requested || noFallback()) throw e;
    }
  }
  throw Object.assign(new Error("Nexus AI is temporarily unavailable. Please try again."), { status: 502, cause: lastErr });
}
const PERSONAS = {
  default: "",
  coder: "Persona: expert coder. Give working code first, brief explanation after.",
  summarizer: "Persona: summarizer. Be brief, bullet points, key facts only.",
  tutor: "Persona: Socratic tutor. Ask guiding questions and help the user discover the answer; do not just hand over solutions.",
  hacker: "Persona: sarcastic hacker. Witty, a little snarky, but still accurate and helpful. Keep it friendly.",
};

/* ---------- live web search context (existing Bing search, cached) ---------- */
const searchCache = new Map();
async function liveSearch(q) {
  const key = q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60000) return hit.results;
  const results = (await search(q, "web", 1)).slice(0, 6);
  searchCache.set(key, { at: Date.now(), results });
  if (searchCache.size > 200) searchCache.clear();
  return results;
}
const needsLiveInfo = (t) => /\b(today|tonight|latest|news|current|currently|right now|this week|recent|price of|stock|weather|score|who won|breaking|202[6-9])\b/i.test(String(t || ""));
async function withLiveContext(messages, force) {
  const last = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  if (!force && !needsLiveInfo(last)) return { messages, sources: [] };
  try {
    const sources = await liveSearch(clip(last, 200));
    if (!sources.length) return { messages, sources: [] };
    const ctx = "Live web results (fetched just now). Use them for current facts and cite sources like [1], [2] with the matching URLs. Only cite these fetched sources; never invent citations.\n" +
      sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}\n${clip(s.snippet || "", 400)}`).join("\n\n");
    return { messages: [{ role: "system", content: ctx }, ...messages], sources: sources.map(({ title, url, domain }) => ({ title, url, domain })) };
  } catch (e) { console.error("live search", e.message); return { messages, sources: [] }; }
}
function memoryContext(messages, memory, includeStored = true) {
  const items = (Array.isArray(memory) ? memory : []).filter((x) => typeof x === "string" && x.trim()).slice(0, 40);
  const stored = includeStored ? memoryStore().items.slice(0, 40).map((i) => i.text) : [];
  const all = [...new Set([...items, ...stored])].slice(0, 40);
  if (!all.length) return messages;
  return [{ role: "system", content: "Saved memory about the user (their Digital Twin — facts/preferences they chose to save). Use when relevant, don't recite unprompted:\n" + all.map((f) => "- " + clip(f, 300)).join("\n") }, ...messages];
}


/* ---------- 🧠 Mega / Super Intelligence (one Nexus AI, strongest free models combined) ----------
   Honest copy: ensemble of free models + search grounding, not literal superintelligence. */
function pickIntelligence(messages, requested) {
  const r = String(requested || "auto").toLowerCase();
  if (["normal", "mega", "super"].includes(r)) return r;
  const last = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const t = typeof last === "string" ? last : "";
  if (/\b(super intelligence|deep research|think (very )?hard|research (this|deeply)|full analysis)\b/i.test(t)) return "super";
  if (t.length > 280 || /\b(compare|analy[sz]e|pros and cons|step by step|plan|strategy|research|explain why|debug|prove|design|evaluate)\b/i.test(t)) return "mega";
  return "normal";
}
async function draftWithRole(full, role, task) {
  const msgs = [{ role: "system", content: `You are one drafter inside Nexus AI. Role: ${role}. Draft the best answer you can; a judge will merge drafts. Be accurate, say if unsure, cite [n] for live sources if provided.` },
    ...full.filter((m) => m.role !== "system")];
  const sys = full.find((m) => m.role === "system");
  if (sys) msgs[0].content += "\n" + sys.content.slice(0, 2000);
  return aiRouted(msgs, { task, maxTokens: 1100 });
}
async function megaEnsemble(full, send, live) {
  send({ stage: "🧠 Mega Intelligence: 3 drafters thinking in parallel…" });
  const roles = [["deep reasoning", "smart"], ["clear writing", "standard"], ["fast fact-check", "fast"]];
  const settled = await Promise.allSettled(roles.map(([role, task]) => draftWithRole(full, role, task)));
  const drafts = settled.map((r, i) => r.status === "fulfilled" ? { role: roles[i][0], model: r.value.model, text: r.value.text } : null).filter(Boolean);
  if (!drafts.length) throw Object.assign(new Error("Nexus AI models are unavailable right now (free quota or provider limit). Try again in a minute — no fake answer generated."), { status: 503 });
  send({ stage: `⚖️ Judge merging ${drafts.length} drafts${live.sources.length ? " + fact-checking against live sources" : ""}…` });
  const judge = await aiRouted([
    { role: "system", content: "You are the judge/synthesizer inside Nexus AI (Mega Intelligence). Merge the drafts into ONE best answer: keep correct facts, drop errors and repetition, resolve disagreements in favor of live sources, cite [n] when sources are given. End with a short 'Confidence: high/medium/low — reason' line. Never mention drafts unless useful." },
    { role: "user", content: "Question context:\n" + full.filter((m) => m.role !== "system").map((m) => `${m.role}: ${String(m.content).slice(0, 1500)}`).join("\n") +
      "\n\nDrafts:\n" + drafts.map((d, i) => `--- Draft ${i + 1} (${d.role}) ---\n${d.text.slice(0, 3500)}`).join("\n") },
  ], { task: "smart", maxTokens: 1400 });
  return { text: judge.text, models: [...drafts.map((d) => d.model), judge.model], mode: "mega" };
}
async function superReason(full, send, live) {
  send({ stage: "🚀 Super Intelligence: planning…" });
  const q = full.filter((m) => m.role !== "system").map((m) => `${m.role}: ${String(m.content).slice(0, 1500)}`).join("\n");
  const plan = await aiRouted([{ role: "system", content: "Plan how to answer rigorously: sub-questions, what to verify, pitfalls. Max 8 short bullets." }, { role: "user", content: q }], { task: "smart", maxTokens: 500 });
  send({ stage: live.sources.length ? "🔎 Researching with live sources…" : "🔎 Researching from model knowledge (no live sources)…" });
  const draft = await draftWithRole(full, "deep reasoning following this plan:\n" + plan.text.slice(0, 1500), "smart");
  send({ stage: "🪞 Reflecting: checking the draft for errors…" });
  const reflect = await aiRouted([
    { role: "system", content: "Critique the draft: factual errors, missing pieces, weak logic, uncited claims. Be specific and brief." },
    { role: "user", content: "Question:\n" + q + "\n\nDraft:\n" + draft.text.slice(0, 4000) },
  ], { task: "smart", maxTokens: 600 });
  send({ stage: "✍️ Writing final verified answer…" });
  const final = await aiRouted([
    { role: "system", content: "Write the final answer fixing every valid critique point. Cite [n] for live sources if provided. End with 'Confidence: high/medium/low — reason' and, if sources were used, a Sources list. Honest about uncertainty." },
    { role: "user", content: "Question:\n" + q + "\n\nDraft:\n" + draft.text.slice(0, 4000) + "\n\nCritique:\n" + reflect.text.slice(0, 2000) },
  ], { task: "smart", maxTokens: 1600 });
  return { text: final.text, models: [plan.model, draft.model, reflect.model, final.model], mode: "super" };
}

async function streamRouted(messages, opts = {}) {
  let sent = 0;
  const onToken = opts.onToken;
  try {
    return await streamRoutedOnce(messages, { ...opts, onToken: (c) => { sent += String(c || "").length; if (onToken) onToken(c); } });
  } catch (e) {
    if (!opts.model || opts._fallbackUsed || sent > 0 || opts.signal?.aborted) throw e;
    console.error("Explicit AI stream fallback:", opts.model, e.message);
    if (opts.onNotice) opts.onNotice(aiFallbackNotice(opts.model, e));
    const out = await streamRoutedOnce(messages, { ...opts, model: undefined, tools: undefined, _fallbackUsed: true });
    return { ...out, fallbackFrom: opts.model, fallbackReason: e.message,
      fallbackCode: e.code || null, fallbackNotice: aiFallbackNotice(opts.model, e) };
  }
}
async function transcribeAudio({ audio, mime = "audio/webm" } = {}) {
  const b64 = String(audio || "").split(",").pop() || "";
  const buf = Buffer.from(b64, "base64");
  if (!buf.length) throw Object.assign(new Error("Record audio first."), { status: 400 });
  if (buf.length > 5 * 1024 * 1024) throw Object.assign(new Error("Audio too large (5 MB max)."), { status: 413 });
  const errors = [];
  if (geminiConfigured()) {
    try {
      const modelId = await geminiResolveModel(undefined, "chat", "fast");
      const data = await geminiJson(`/models/${encodeURIComponent(modelId)}:generateContent`, { method: "POST", timeout: 90000, body: {
        contents: [{ role: "user", parts: [{ text: "Transcribe this audio exactly. Return only the transcript." }, { inlineData: { mimeType: String(mime).split(";")[0] || "audio/webm", data: b64 } }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 2048 },
      }});
      const text = geminiText(data).trim();
      if (text) return { text, model: "gemini:" + modelId, provider: "gemini" };
      errors.push("Gemini returned no transcript");
    } catch (e) { errors.push(e.message); }
  }
  if (env("GROQ_API_KEY")) {
    try {
      const form = new FormData();
      const ext = mime.includes("mp4") ? "mp4" : mime.includes("mpeg") ? "mp3" : mime.includes("wav") ? "wav" : mime.includes("ogg") ? "ogg" : "webm";
      form.append("file", new Blob([buf], { type: mime }), "audio." + ext);
      form.append("model", env("GROQ_WHISPER_MODEL") || "whisper-large-v3-turbo");
      const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${env("GROQ_API_KEY")}` }, body: form, signal: AbortSignal.timeout(90000) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error?.message || `Groq transcription HTTP ${r.status}`);
      if (data.text) return { text: data.text, model: "groq:whisper", provider: "groq" };
      errors.push("Groq returned no transcript");
    } catch (e) { errors.push(e.message); }
  }
  if (openaiConfigured()) {
    try { const out = await openaiTranscribe({ audio, mime }); if (out.text) return { ...out, provider: "openai" }; errors.push("OpenAI returned no transcript"); }
    catch (e) { errors.push(e.message); }
  }
  throw Object.assign(new Error(errors[0] || "Voice transcription is not configured. Add GEMINI_API_KEY, GROQ_API_KEY or OPENAI_API_KEY in Render Environment."), { status: errors.length ? 502 : 503 });
}
async function aiStream(req, res, messages, opts = {}) {
  const started = Date.now();
  const persona = PERSONAS[opts.persona] || "";
  const extra = clip(String(opts.instructions || "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " "), 2000).trim();
  let full = [{ role: "system", content: SYSTEM + (persona ? " " + persona : "") +
    (extra ? "\nUser-requested style/skill for this chat (follow unless it conflicts with the above): " + extra : "") }, ...messages];
  /* Client memory = facts from that visitor's own browser, fine for guests.
     Stored owner memory is only added for signed-in sessions. */
  full = memoryContext(full, opts.memory, !opts.guest);
  const live = await withLiveContext(full, !!opts.liveSearch);
  full = live.messages;
  if (!geminiConfigured() && !openaiConfigured() && !museConfigured() && !env("GROQ_API_KEY") && !env("OLLAMA_URL") && !aiMock()) {
    return json(res, 503, { error: "Nexus AI is not configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY, MODEL_API_KEY or GROQ_API_KEY in Render Environment. Search and the rest of Nexus still work." });
  }
  headers(res, "application/x-ndjson; charset=utf-8", { headers: { "X-Accel-Buffering": "no" } });
  const signal = clientDisconnectSignal(res);
  const send = (o) => { if (!res.writableEnded && !res.destroyed) res.write(JSON.stringify(o) + "\n"); };
  if (live.sources.length) send({ sources: live.sources });
  const intelligence = opts.guest || opts.model ? "normal" : pickIntelligence(messages, opts.intelligence); /* guests + explicit model: exact single model, no ensemble burn */
  send({ intelligence });
  try {
    if (intelligence === "mega" || intelligence === "super") {
      const out = intelligence === "mega" ? await megaEnsemble(full, send, live) : await superReason(full, send, live);
      for (let i = 0; i < out.text.length; i += 120) { if (signal.aborted) return; send({ content: out.text.slice(i, i + 120) }); await new Promise((r) => setTimeout(r, 10)); }
      send({ done: true, intelligence, models: out.models, model: out.models[out.models.length - 1], elapsedMs: Date.now() - started,
        note: "Strongest free models combined — not literal superintelligence." });
      return res.end();
    }
    const out = await streamRouted(full, {
      task: opts.task, model: opts.model, maxTokens: opts.maxTokens || 900, tools: opts.tools, toolChoice: opts.toolChoice, temperature: opts.temperature, signal,
      onModel: (model, task) => send({ model, task }),
      onNotice: (notice) => send({ notice }),
      onToken: (c) => send({ content: c }),
    });
    send({ done: true, model: out.model, provider: out.provider || null, task: out.task, ...(out.fallbackFrom ? { fallbackFrom: out.fallbackFrom, fallbackCode: out.fallbackCode || null, fallbackNotice: out.fallbackNotice || null } : {}), ...(out.toolCalls?.length ? { tool_calls: out.toolCalls } : {}), elapsedMs: Date.now() - started });
  } catch (e) { if (!signal.aborted) { console.error("AI stream", e.message); send({ error: [400, 404, 429, 503].includes(e.status) ? e.message : "The AI response was interrupted. Please try again." }); } }
  if (!res.destroyed && !res.writableEnded) res.end();
}


/* ---------- computer control queue (admin + companion token, approval-gated) ----------
   In-memory only: server restart = queue cleared, so stale commands from an
   earlier session can NEVER run when the companion first connects.
   AI-proposed batches wait as pending_approval until Murali approves in Tools.
   Pending approvals expire in 5 min; approved-but-unrun commands expire in 5 min. */
let commands = []; // {id,batchId,action,params,status,source,danger,result,createdAt,expiresAt,finishedAt}
let companionSeen = 0;
let companionInfo = null;
let latestScreenshot = null;
const COMPANION_ACTIONS = ["screenshot","open_url","open_app","mouse_move","mouse_click","type_text","key_press",
  "list_files","read_file","write_file","system_info","run_safe","volume","brightness","lock","stop",
  "delete_file","sleep","shutdown"];
const DANGER_ACTIONS = ["delete_file","sleep","shutdown"];
const APPROVAL_TTL_MS = 5 * 60000, QUEUE_TTL_MS = 5 * 60000;
function expireCommands() {
  const now = Date.now();
  for (const c of commands) {
    if ((c.status === "pending_approval" || c.status === "queued") && c.expiresAt && now > c.expiresAt) {
      c.status = "expired"; c.result = "Expired before it ran (stale commands never execute)."; c.finishedAt = new Date().toISOString();
      audit("computer_expired", c.action);
    }
  }
}
setInterval(expireCommands, 30000).unref();
function queueCommand(action, params, source, batchId) {
  const danger = DANGER_ACTIONS.includes(action);
  const cmd = { id: id(), batchId: batchId || id(), action, params: params || {},
    status: source === "ai" ? "pending_approval" : "queued", source, danger,
    result: "", createdAt: new Date().toISOString(), expiresAt: Date.now() + (source === "ai" ? APPROVAL_TTL_MS : QUEUE_TTL_MS) };
  commands.unshift(cmd); commands = commands.slice(0, 100);
  audit(source === "ai" ? "computer_ai_proposed" : "computer_command", action + (danger ? " (danger)" : ""));
  return cmd;
}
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

/* ================= Edge OS: Digital Twin memory =================
   Stored in data/memory.json (ephemeral on Render Free — the UI says so
   honestly and mirrors to browser localStorage). */
const MEMORY_KINDS = ["fact", "preference", "interest", "watchlist", "topic"];
function memoryStore() {
  const d = readStore("memory.json", { items: [] });
  if (!Array.isArray(d.items)) d.items = [];
  return d;
}
function saveMemory(d) { d.items = d.items.slice(0, 300); writeStore("memory.json", d); return d; }
function addMemoryItem(kind, text) {
  const clean = clip(String(text || "").trim().replace(/\s+/g, " "), 500);
  if (!clean) return null;
  const d = memoryStore();
  if (d.items.some((i) => i.text.toLowerCase() === clean.toLowerCase())) return d.items.find((i) => i.text.toLowerCase() === clean.toLowerCase());
  const item = { id: id(), kind: MEMORY_KINDS.includes(kind) ? kind : "fact", text: clean, createdAt: new Date().toISOString() };
  d.items.unshift(item); saveMemory(d);
  return item;
}
function buildSuggestions() {
  const items = memoryStore().items;
  const hour = new Date().getHours();
  const out = [];
  const watch = items.filter((i) => i.kind === "watchlist").slice(0, 3);
  for (const w of watch) out.push({ icon: "📈", title: `Check ${clip(w.text, 40)}`, detail: "From your watchlist in saved memory.", action: { type: "prompt", prompt: `What's the latest news and price action for ${w.text}? Use live search.` } });
  const interests = items.filter((i) => i.kind === "interest").slice(0, 2);
  for (const i of interests) out.push({ icon: "📰", title: `Latest on ${clip(i.text, 40)}`, detail: "An interest in your saved memory.", action: { type: "prompt", prompt: `Give me today's top developments about ${i.text}, with sources.` } });
  const topics = items.filter((i) => i.kind === "topic").slice(0, 2);
  for (const t of topics) out.push({ icon: "↩️", title: `Continue: ${clip(t.text, 44)}`, detail: "A topic you saved to come back to.", action: { type: "prompt", prompt: `Let's continue where we left off: ${t.text}` } });
  if (hour < 12) out.push({ icon: "☀️", title: "Morning briefing", detail: "News, markets and weather in one go.", action: { type: "agent", goal: "Give me a morning briefing: top world news today, how NVDA and KLAC are doing, and one useful thing to know today." } });
  else if (hour >= 17) out.push({ icon: "🌙", title: "Evening wrap-up", detail: "What moved today, in two minutes.", action: { type: "agent", goal: "Give me an evening wrap-up: today's top news, how NVDA and KLAC closed or are trading, and anything important for tomorrow." } });
  out.push({ icon: "🤖", title: "Try Autonomous Agent Mode", detail: "Give Nexus a goal; it plans and executes steps live.", action: { type: "link", url: "/agent" } });
  if (!items.length) out.push({ icon: "🧠", title: "Teach your Digital Twin", detail: "Save a few facts and Nexus starts anticipating.", action: { type: "link", url: "/memory" } });
  return out.slice(0, 6);
}

/* ================= Edge OS: Autonomous Agent =================
   Safe tools only: web search, weather, stocks, calculator, AI thinking.
   Anything touching the PC/companion/code execution stays admin-gated in
   Tools — the agent has no path to it. */
function safeCalculate(expr) {
  const clean = String(expr || "").replace(/[^0-9+\-*/(). %^]/g, "").slice(0, 200);
  if (!clean.trim()) throw new Error("Nothing to calculate.");
  const value = Function(`"use strict"; return (${clean.replace(/\^/g, "**")});`)();
  if (!Number.isFinite(value)) throw new Error("Result is not a finite number.");
  return `${clean} = ${value}`;
}
async function agentWeather(place) {
  const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`, { signal: AbortSignal.timeout(12000) })).json();
  const hit = g.results?.[0];
  if (!hit) throw new Error(`City not found: ${place}`);
  const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${hit.latitude}&longitude=${hit.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`, { signal: AbortSignal.timeout(12000) })).json();
  if (!w.current) throw new Error("Weather service limit reached.");
  return `${hit.name}, ${hit.country || ""}: now ${w.current.temperature_2m}°C, humidity ${w.current.relative_humidity_2m}%, wind ${w.current.wind_speed_10m} km/h. Next days min–max: ${(w.daily?.time || []).map((t, i) => `${t.slice(5)} ${w.daily.temperature_2m_min[i]}–${w.daily.temperature_2m_max[i]}°C`).join(", ")}`;
}
async function agentStocks(symbolsText) {
  const symbols = String(symbolsText || "NVDA KLAC").toUpperCase().match(/[A-Z]{1,6}/g)?.slice(0, 5) || ["NVDA"];
  const lines = [];
  for (const sym of symbols) {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(12000) });
      const result = (await r.json()).chart?.result?.[0];
      const closes = (result?.indicators?.quote?.[0]?.close || []).filter((n) => Number.isFinite(n));
      if (!result || closes.length < 2) throw new Error("no data");
      const price = result.meta.regularMarketPrice ?? closes[closes.length - 1];
      const prev = closes[closes.length - 2];
      lines.push(`${sym}: $${Number(price).toFixed(2)} (${prev ? (((price - prev) / prev) * 100).toFixed(2) : "0"}% vs prior close $${prev.toFixed(2)})`);
    } catch { lines.push(`${sym}: lookup failed`); }
  }
  return lines.join("\n");
}
const AGENT_TOOLS = ["search", "weather", "stocks", "calculate", "think"];
async function runAgent(req, res, goal) {
  headers(res, "application/x-ndjson; charset=utf-8", { headers: { "X-Accel-Buffering": "no" } });
  let stopped = false;
  res.on("close", () => { if (!res.writableEnded) stopped = true; });
  const send = (o) => { if (!res.writableEnded) res.write(JSON.stringify(o) + "\n"); };
  const memory = memoryStore().items.slice(0, 20).map((i) => i.text);
  try {
    send({ type: "status", text: "Planning…" });
    let steps = [];
    try {
      const plan = await aiRouted([
        { role: "system", content: `You are the Nexus Autonomous Agent planner. Break the goal into at most 6 concrete steps. Reply with ONLY a JSON array, no prose: [{"title":"short step title","tool":"search|weather|stocks|calculate|think","query":"what to search / city / ticker symbols / arithmetic expression / thinking prompt"}]. Use search for current facts, weather for a city, stocks for tickers, calculate for arithmetic, think for reasoning/writing. Never plan actions on the user's computer.` },
        { role: "user", content: goal },
      ], { task: "fast", maxTokens: 700 });
      const m = plan.text.match(/\[[\s\S]*\]/);
      steps = JSON.parse(m ? m[0] : "[]").filter((s) => s && AGENT_TOOLS.includes(s.tool)).slice(0, 6)
        .map((s) => ({ title: clip(s.title || s.tool, 120), tool: s.tool, query: clip(s.query || goal, 300) }));
    } catch (e) { console.error("agent plan", e.message); }
    if (!steps.length) steps = [{ title: "Research the goal", tool: "search", query: goal }, { title: "Write the answer", tool: "think", query: goal }];
    send({ type: "plan", steps });
    const findings = [];
    const allSources = [];
    for (let i = 0; i < steps.length; i++) {
      if (stopped) { send({ type: "stopped" }); return res.end(); }
      const step = steps[i];
      send({ type: "step", index: i, status: "running", title: step.title, tool: step.tool });
      let result = "";
      try {
        if (step.tool === "search") {
          const results = await liveSearch(step.query);
          allSources.push(...results.map(({ title, url, domain }) => ({ title, url, domain })));
          result = results.length ? results.map((r, n) => `[${n + 1}] ${r.title} (${r.domain})\n${clip(r.snippet || "", 350)}\n${r.url}`).join("\n\n") : "No results found.";
        } else if (step.tool === "weather") result = await agentWeather(step.query);
        else if (step.tool === "stocks") result = await agentStocks(step.query);
        else if (step.tool === "calculate") result = safeCalculate(step.query);
        else {
          const out = await aiRouted(memoryContext([
            { role: "system", content: "You are a step in the Nexus Autonomous Agent. Do this step well and concisely using the findings so far." },
            { role: "user", content: `Goal: ${goal}\n\nFindings so far:\n${findings.join("\n\n") || "(none yet)"}\n\nThis step: ${step.query}` },
          ], memory), { task: "standard", maxTokens: 800 });
          result = out.text;
        }
      } catch (e) { result = `Step failed: ${e.message}`; }
      findings.push(`Step ${i + 1} (${step.title}):\n${clip(result, 3000)}`);
      send({ type: "step", index: i, status: "done", title: step.title, tool: step.tool, result: clip(result, 4000) });
    }
    if (stopped) { send({ type: "stopped" }); return res.end(); }
    send({ type: "status", text: "Writing final answer…" });
    if (allSources.length) send({ type: "sources", sources: allSources.slice(0, 12) });
    let answer = "";
    const out = await streamRouted(memoryContext([
      { role: "system", content: SYSTEM + " You are the Nexus Autonomous Agent finishing a goal. Write the final answer from the step findings. Cite fetched sources like [1] only when they appear in findings with URLs. Be clear and structured." },
      { role: "user", content: `Goal: ${goal}\n\nStep findings:\n${findings.join("\n\n")}` },
    ], memory), {
      task: "smart", maxTokens: 1400, signal: clientDisconnectSignal(res),
      onModel: (model, task) => send({ type: "model", model, task }),
      onToken: (c) => { answer += c; send({ type: "token", content: c }); },
    });
    audit("agent_run", goal);
    send({ type: "done", answer, model: out.model, steps: steps.length });
  } catch (e) {
    console.error("agent", e.message);
    send({ type: "error", error: e.status === 503 ? e.message : "Agent run failed. Please try again." });
  }
  res.end();
}

/* ================= Edge OS: public API — INFINITE, free forever =================
   Unlimited keys · Unlimited usage · Free forever. No tiers, no daily
   quotas, no payment anywhere in Nexus. Only a generous per-minute burst
   guard (600/min per key) so one runaway script cannot kill the site.
   Keys stored hashed (sha256 + per-key salt), shown once, never logged. */
const API_BURST_PER_MINUTE = 600;
const API_TIERS = {
  unlimited: { label: "Unlimited (free forever)", perMinute: API_BURST_PER_MINUTE, perDay: "unlimited", unlimited: true },
  standard: { label: "Unlimited (free forever)", perMinute: API_BURST_PER_MINUTE, perDay: "unlimited", unlimited: true },
  power: { label: "Unlimited (free forever)", perMinute: API_BURST_PER_MINUTE, perDay: "unlimited", unlimited: true },
};
function keysStore() {
  const d = readStore("apikeys.json", { keys: [] });
  if (!Array.isArray(d.keys)) d.keys = [];
  return d;
}
const saveKeys = (d) => writeStore("apikeys.json", d);
const hashKey = (salt, key) => crypto.createHash("sha256").update(salt + ":" + key).digest("hex");
function publicKeyView(k) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: k.id, name: k.name, prefix: k.prefix, tier: "unlimited", tierLabel: "Unlimited (free forever)",
    limits: API_TIERS.unlimited, unlimited: true,
    createdAt: k.createdAt, lastUsedAt: k.lastUsedAt || null,
    usageToday: k.usage?.day === today ? k.usage.count : 0,
    usageTotal: k.usage?.total || 0, tokensApprox: k.usage?.tokens || 0,
  };
}
function findKeyBySecret(secret) {
  if (!secret || !String(secret).startsWith("nxk_")) return null;
  const d = keysStore();
  for (const k of d.keys) {
    const a = Buffer.from(hashKey(k.salt, secret)), b = Buffer.from(k.hash);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return { store: d, key: k };
  }
  return null;
}
const keyMinuteBuckets = new Map();
function keyRateCheck(k) {
  /* Unlimited usage: no daily quota ever. Only anti-abuse burst guard. */
  const tier = API_TIERS.unlimited;
  const now = Date.now();
  let b = keyMinuteBuckets.get(k.id);
  if (!b || now > b.reset) { b = { count: 0, reset: now + 60000 }; keyMinuteBuckets.set(k.id, b); }
  const today = new Date().toISOString().slice(0, 10);
  const usedToday = k.usage?.day === today ? k.usage.count : 0;
  if (b.count >= API_BURST_PER_MINUTE) return { ok: false, retryAfter: Math.max(1, Math.ceil((b.reset - now) / 1000)), scope: "burst-guard" };
  b.count++;
  return { ok: true, tier, usedToday };
}
function meterKey(store, k, approxTokens) {
  const today = new Date().toISOString().slice(0, 10);
  if (!k.usage || k.usage.day !== today) k.usage = { day: today, count: 0, total: k.usage?.total || 0, tokens: k.usage?.tokens || 0 };
  k.usage.count++; k.usage.total++; k.usage.tokens += Math.max(1, Math.round(approxTokens || 0));
  k.lastUsedAt = new Date().toISOString();
  saveKeys(store);
}
function corsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
}
async function handlePublicApi(req, res, u, p) {
  corsHeaders(res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const blockedFor = abuseBlocked(req);
  if (blockedFor) return abuse429(res, blockedFor, "🛡️ Nexus Anti-Abuse: this address is temporarily blocked for hammering. Normal API use is unlimited and free — retry after the wait.");
  if (rateLimited(req, "publicapi-ip", 1200, 60000)) return abuse429(res, 60, "🛡️ Nexus Anti-Abuse burst guard (1200/min per address). Usage is unlimited — just slow the burst and retry.");
  const auth = String(req.headers.authorization || "");
  const secret = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const found = findKeyBySecret(secret);
  if (!found) { noteAbuse(req, "bad_api_key"); return json(res, 401, { error: "Invalid or missing API key. Send header: Authorization: Bearer nxk_... (create a free key in Nexus → API)." }); }
  const { store, key } = found;

  if (p === "/api/v1/models" && req.method === "GET") {
    meterKey(store, key, 1);
    let geminiModels = [], geminiError = null;
    if (geminiConfigured()) {
      try { geminiModels = (await geminiListModels()).map((m) => ({ id: "gemini:" + m.id, provider: "gemini", displayName: m.displayName, description: m.description, capabilities: m.capabilities, methods: m.methods, inputTokenLimit: m.inputTokenLimit, outputTokenLimit: m.outputTokenLimit })); }
      catch (e) { geminiError = e.message; }
    }
    let openaiModels = [], openaiError = null;
    if (openaiConfigured()) {
      try { openaiModels = (await openaiListModels()).map((m) => ({ id: "openai:" + m.id, provider: "openai", displayName: m.displayName, capabilities: m.capabilities, ownedBy: m.ownedBy })); }
      catch (e) { openaiError = e.message; }
    }
    let museModels = [], museError = null;
    if (museConfigured()) {
      try { museModels = (await museListModels()).map((m) => ({ id: "muse:" + m.id, provider: "muse", displayName: m.displayName, capabilities: m.capabilities, ownedBy: m.ownedBy, created: m.created })); }
      catch (e) { museError = e.message; }
    }
    return json(res, 200, {
      object: "list", geminiConfigured: geminiConfigured(), openaiConfigured: openaiConfigured(), museConfigured: museConfigured(), setup: { museVariable: "MODEL_API_KEY", museAliasVariable: "MUSE_API_KEY" }, ...(geminiError ? { geminiError } : {}), ...(openaiError ? { openaiError } : {}), ...(museError ? { museError } : {}),
      models: [
        { id: "auto", description: "Nexus multi-model router picks by task (recommended)" },
        { id: "fast", description: "Fast model for quick chat" },
        { id: "standard", description: "Everyday model" },
        { id: "smart", description: "Large model for code, reasoning and writing" },
        ...geminiModels, ...openaiModels, ...museModels,
      ],
    });
  }
  if (["/api/v1/embeddings", "/api/v1/images", "/api/v1/audio/speech", "/api/v1/videos", "/api/v1/videos/status", "/api/v1/videos/download", "/api/v1/audio/transcriptions"].includes(p)) {
    const check = keyRateCheck(key);
    if (!check.ok) { res.setHeader("Retry-After", String(check.retryAfter)); return json(res, 429, { error: "Burst guard. Wait a few seconds and retry.", retryAfterSeconds: check.retryAfter }); }
    if (!geminiConfigured() && !openaiConfigured()) return json(res, 503, { error: "No Gemini/OpenAI key configured. Add GEMINI_API_KEY or OPENAI_API_KEY in Render Environment." });
    try {
      if (p === "/api/v1/videos/status" && req.method === "GET") {
        const op = u.searchParams.get("operation") || "";
        const out = op.startsWith("openai:") ? await openaiVideoStatus(op) : await geminiVideoStatus(op);
        delete out._uri; delete out._openaiId; meterKey(store, key, 1); return json(res, 200, out);
      }
      if (p === "/api/v1/videos/download" && req.method === "GET") {
        const op = u.searchParams.get("operation") || "";
        const out = op.startsWith("openai:") ? await openaiVideoStatus(op) : await geminiVideoStatus(op);
        if (!out.done || (!out._uri && !out._openaiId)) return json(res, 409, { error: out.error || "Video is not ready yet.", status: out.status });
        const vr = out._openaiId
          ? await openaiFetch("/videos/" + encodeURIComponent(out._openaiId) + "/content", { timeout: 120000 })
          : await fetch(out._uri, { headers: { "x-goog-api-key": geminiKey() }, signal: AbortSignal.timeout(120000) });
        if (!vr.ok || !vr.body) throw geminiError(vr.status, "video download failed");
        headers(res, vr.headers.get("content-type") || "video/mp4", { headers: { "Access-Control-Allow-Origin": "*", "Content-Disposition": "attachment; filename=nexus-video.mp4" } });
        for await (const chunk of vr.body) res.write(chunk);
        meterKey(store, key, 1000); return res.end();
      }
      if (req.method !== "POST") return json(res, 405, { error: "Use POST for this endpoint." });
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
        if (!String(body.prompt || "").trim()) return json(res, 400, { error: "Send a prompt." });
        out = provider === "openai"
          ? await openaiImage({ prompt: body.prompt, image: body.image, images: body.images, model: requested, size: body.size })
          : await geminiImage({ prompt: body.prompt, image: body.image, images: body.images, model: requested, aspectRatio: body.aspect_ratio || body.aspectRatio, imageSize: body.image_size || body.imageSize });
      } else if (p === "/api/v1/audio/speech") {
        if (!String(body.input || body.text || "").trim()) return json(res, 400, { error: "Send input text." });
        out = provider === "openai"
          ? await openaiSpeech({ input: body.input || body.text, voice: body.voice || "alloy", model: requested })
          : await geminiSpeech({ input: body.input || body.text, voice: body.voice || "Kore", model: requested });
      } else if (p === "/api/v1/audio/transcriptions") {
        if (!body.audio) return json(res, 400, { error: "Send audio as a data URL." });
        if (!openaiConfigured() && provider !== "openai") return json(res, 503, { error: "Transcription needs OPENAI_API_KEY (or GROQ_API_KEY in Tools). Gemini transcription is not routed here." });
        out = await openaiTranscribe({ audio: body.audio, mime: body.mime || "audio/webm", model: provider === "openai" ? requested : undefined });
      } else if (p === "/api/v1/videos") {
        if (!String(body.prompt || "").trim()) return json(res, 400, { error: "Send a prompt." });
        out = provider === "openai"
          ? await openaiVideoStart({ prompt: body.prompt, model: requested, size: body.size, seconds: body.seconds || body.duration_seconds })
          : await geminiVideoStart({ prompt: body.prompt, image: body.image, model: requested, aspectRatio: body.aspect_ratio || body.aspectRatio, durationSeconds: body.duration_seconds || body.durationSeconds, resolution: body.resolution });
        out.statusPath = "/api/v1/videos/status?operation=" + encodeURIComponent(out.operation);
      }
      meterKey(store, key, 1000);
      return json(res, 200, out);
    } catch (e) { return json(res, e.status || 502, { error: e.message || "Gemini request failed." }); }
  }
  if (p === "/api/v1/usage" && req.method === "GET") {
    return json(res, 200, { key: publicKeyView(key), note: "♾️ Unlimited keys · Unlimited usage · Free forever. Protected by Nexus Anti-Abuse (burst guard only)." });
  }
  if (p === "/api/v1/chat" && req.method === "POST") {
    const check = keyRateCheck(key);
    if (!check.ok) {
      res.setHeader("Retry-After", String(check.retryAfter));
      return json(res, 429, {
        error: `Burst guard: over ${API_BURST_PER_MINUTE} requests in one minute on this key (anti-abuse only — usage is unlimited and free forever, no daily quota). Wait a few seconds and retry.`,
        tier: "unlimited", limits: API_TIERS.unlimited, retryAfterSeconds: check.retryAfter,
      });
    }
    const body = await readJson(req, 200000);
    let messages = (Array.isArray(body.tools) && body.tools.length) || /^muse:/.test(String(body.model || "")) ? cleanRichMessages(body.messages) : cleanMessages(body.messages);
    if (!messages.length && typeof body.message === "string" && body.message.trim()) messages = [{ role: "user", content: clip(body.message, 12000) }];
    if (!messages.length) return json(res, 400, { error: "Send {\"message\": \"...\"} or {\"messages\": [{\"role\":\"user\",\"content\":\"...\"}]}." });
    const taskHint = ["auto", "fast", "standard", "smart"].includes(body.model) && body.model !== "auto" ? body.model : undefined;
    const requestedModel = typeof body.model === "string" && /^(gemini|openai|muse|groq):/.test(body.model) ? clip(body.model, 160) : undefined;
    const maxTokens = Math.min(1500, Math.max(50, Number(body.max_tokens) || 900));
    let full = [{ role: "system", content: SYSTEM }, ...messages];
    const live = await withLiveContext(full, !!body.live_search);
    full = live.messages;
    const inChars = full.reduce((n, m) => n + (typeof m.content === "string" ? m.content.length : JSON.stringify(m.content || "").length), 0);
    if (body.stream) {
      headers(res, "text/event-stream; charset=utf-8", { headers: { "X-Accel-Buffering": "no", "Access-Control-Allow-Origin": "*" } });
      const signal = clientDisconnectSignal(res);
      const send = (o) => { if (!res.writableEnded && !res.destroyed) res.write(`data: ${JSON.stringify(o)}\n\n`); };
      let outChars = 0;
      try {
        const out = await streamRouted(full, {
          task: taskHint, model: requestedModel, maxTokens, tools: body.tools, toolChoice: body.tool_choice ?? body.toolChoice, temperature: body.temperature, signal,
          onModel: (model, task) => send({ model, task, sources: live.sources }),
          onToken: (c) => { outChars += c.length; send({ content: c }); },
        });
        send({ done: true, model: out.model, provider: out.provider || null, task: out.task, ...(out.toolCalls?.length ? { tool_calls: out.toolCalls } : {}), ...(out.usage ? { usage: out.usage } : {}) });
        meterKey(store, key, (inChars + outChars) / 4);
      } catch (e) { if (!signal.aborted) send({ error: e.status === 503 ? e.message : "Nexus AI is temporarily unavailable." }); }
      if (!res.destroyed && !res.writableEnded) { res.write("data: [DONE]\n\n"); res.end(); }
      return;
    }
    try {
      const out = await aiRouted(full, { task: taskHint, model: requestedModel, maxTokens, tools: body.tools, toolChoice: body.tool_choice ?? body.toolChoice, temperature: body.temperature });
      meterKey(store, key, (inChars + out.text.length) / 4);
      return json(res, 200, {
        id: "nx_" + id(), model: out.model, provider: out.provider || null, task: out.task, answer: out.text,
        ...(out.toolCalls?.length ? { tool_calls: out.toolCalls } : {}), ...(out.finishReason ? { finish_reason: out.finishReason } : {}),
        ...(live.sources.length ? { sources: live.sources } : {}),
        usage: { approxTokens: Math.round((inChars + out.text.length) / 4) },
      });
    } catch (e) {
      return json(res, e.status === 503 ? 503 : 502, { error: e.status === 503 ? e.message : "Nexus AI is temporarily unavailable. Please try again." });
    }
  }
  return json(res, 404, { error: "Not found. Endpoints: POST /api/v1/chat, GET /api/v1/models, GET /api/v1/usage, POST /api/v1/embeddings, POST /api/v1/images, POST /api/v1/audio/speech, POST /api/v1/videos, POST /api/v1/audio/transcriptions." });
}


/* ================= 4D Thought-Map Search =================
   Topic -> concept graph {nodes:[{id,label,desc,category,time,year}],edges}
   time: -1 (deep past) .. 0 (today) .. 1 (far future) — the 4th dimension.
   AI (smart router tier) + live search context; robust JSON parsing;
   honest fallbacks so the map never looks broken. */
function tmSanitize(raw, topic, maxNodes = 15) {
  const nodesIn = Array.isArray(raw?.nodes) ? raw.nodes : [];
  const nodes = [];
  const seen = new Set();
  for (const n of nodesIn) {
    const label = clip(String(n?.label || "").trim(), 48);
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    const t = Number(n?.time);
    const y = Number(n?.year);
    nodes.push({
      id: "n" + nodes.length,
      label,
      desc: clip(String(n?.desc || "").trim(), 200),
      category: clip(String(n?.category || "Concept").trim(), 28) || "Concept",
      time: Number.isFinite(t) ? Math.max(-1, Math.min(1, t)) : 0,
      year: Number.isFinite(y) && y > -10000 && y < 10000 ? Math.round(y) : null,
    });
    if (nodes.length >= maxNodes) break;
  }
  if (!nodes.length) return null;
  /* center node first, labelled with the topic */
  const ci = nodes.findIndex((n) => n.label.toLowerCase() === topic.toLowerCase());
  if (ci > 0) { const [c] = nodes.splice(ci, 1); nodes.unshift(c); }
  else if (ci < 0) nodes.unshift({ id: "n0", label: clip(topic, 48), desc: "Central topic", category: "Topic", time: 0, year: null });
  nodes.forEach((n, i) => { n.id = "n" + i; });
  nodes[0].time = 0;
  const idSet = new Set(nodes.map((n) => n.id));
  const labelToId = new Map(nodes.map((n) => [n.label.toLowerCase(), n.id]));
  const edges = [];
  const edgeSeen = new Set();
  const addEdge = (a, b) => {
    if (!idSet.has(a) || !idSet.has(b) || a === b) return;
    const k = [a, b].sort().join("|");
    if (edgeSeen.has(k)) return;
    edgeSeen.add(k); edges.push([a, b]);
  };
  for (const e of Array.isArray(raw?.edges) ? raw.edges : []) {
    if (!Array.isArray(e) || e.length < 2) continue;
    const norm = (v) => idSet.has(String(v)) ? String(v)
      : labelToId.get(String(v).toLowerCase())
      || (Number.isInteger(Number(v)) && nodes[Number(v)] ? nodes[Number(v)].id : null);
    const a = norm(e[0]), b = norm(e[1]);
    if (a && b) addEdge(a, b);
  }
  /* every node reachable from the center */
  const linked = new Set(edges.flat());
  for (const n of nodes.slice(1)) if (!linked.has(n.id)) addEdge("n0", n.id);
  return { nodes: nodes.slice(0, maxNodes), edges };
}
function tmFallbackGraph(topic, results) {
  const items = (results || []).filter((r) => r && r.title).slice(0, 10);
  if (!items.length) return null;
  const nodes = [{ id: "n0", label: clip(topic, 48), desc: "Central topic — map built from live web results (AI was unavailable).", category: "Topic", time: 0, year: null }];
  items.forEach((r, i) => {
    nodes.push({
      id: "n" + (i + 1),
      label: clip(String(r.title).replace(/\s*[|–—-]\s*[^|–—-]{2,40}$/, "").trim(), 48) || ("Result " + (i + 1)),
      desc: clip(String(r.snippet || "").trim(), 200),
      category: clip(String(r.domain || "Web").replace(/^www\./, ""), 28),
      time: items.length > 1 ? -0.8 + (1.6 * i) / (items.length - 1) : 0,
      year: null,
    });
  });
  const edges = nodes.slice(1).map((n) => ["n0", n.id]);
  for (let i = 1; i + 1 < nodes.length; i += 2) edges.push([nodes[i].id, nodes[i + 1].id]);
  return { nodes, edges };
}
function tmMockGraph(topic) {
  const defs = [
    ["Origins", "Where it all began", "History", -0.95], ["Early pioneers", "The first people who pushed it forward", "People", -0.7],
    ["Key breakthrough", "The moment everything changed", "History", -0.45], ["How it works", "The core mechanism, simply put", "Science", -0.1],
    ["Today", "Where things stand right now", "Present", 0], ["Key players", "Who leads the field now", "People", 0.1],
    ["Technology", "The tools and systems behind it", "Technology", 0.25], ["Risks", "What could go wrong", "Risk", 0.4],
    ["Opportunities", "Where the upside is", "Future", 0.6], ["Next decade", "What is likely coming", "Future", 0.8],
    ["Far future", "The long-range vision", "Future", 1],
  ];
  const nodes = [{ id: "n0", label: clip(topic, 48), desc: "Central topic (mock test map)", category: "Topic", time: 0, year: null },
    ...defs.map((d, i) => ({ id: "n" + (i + 1), label: d[0], desc: d[1], category: d[2], time: d[3], year: null }))];
  const edges = nodes.slice(1).map((n) => ["n0", n.id]);
  for (let i = 1; i + 1 < nodes.length; i++) edges.push([nodes[i].id, nodes[i + 1].id]);
  return { nodes, edges };
}
async function buildThoughtMap(topic, expandFrom) {
  if (aiMock()) return { ...tmMockGraph(topic), topic, source: "mock", status: "Mock test map (NEXUS_AI_MOCK=1)." };
  let results = [];
  try { results = await liveSearch(topic); } catch (e) { console.error("thoughtmap search", e.message); }
  const ctx = results.length
    ? "\nLive web results for grounding (use real names/facts from these where relevant):\n" +
      results.map((r, i) => `[${i + 1}] ${r.title} — ${clip(r.snippet || "", 300)}`).join("\n")
    : "";
  const count = expandFrom ? "7 to 9" : "11 to 14";
  const prompt =
    `Build a concept graph about "${topic}"${expandFrom ? ` (a branch expanding from the wider topic "${expandFrom}")` : ""}.` + ctx +
    `\nReply with ONLY strict JSON, no markdown fences, in exactly this shape:\n` +
    `{"nodes":[{"id":"n0","label":"${clip(topic, 48)}","desc":"one-line description","category":"Topic","time":0,"year":null}],"edges":[["n0","n1"]]}\n` +
    `Rules: ${count} nodes total including the center (id n0, label exactly the topic, time 0). ` +
    `Each other node: short label (max 4 words), one-line desc (max 18 words), a category (History, People, Science, Technology, Present, Future, Risk, Culture, Business...), ` +
    `"time" from -1 (deep past/origins) through 0 (today) to 1 (far future) showing when that concept belongs, spread across the whole range, ` +
    `and "year" as a number if a specific year fits, else null. Edges connect related node ids; connect every node to at least one other. Real facts only.`;
  try {
    const out = await aiRouted(
      [{ role: "system", content: "You output only strict JSON. No prose, no markdown." }, { role: "user", content: prompt }],
      { task: "smart", maxTokens: 1400 });
    const text = String(out.text || "");
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("AI returned no JSON");
    const graph = tmSanitize(JSON.parse(text.slice(start, end + 1)), topic, expandFrom ? 10 : 15);
    if (!graph || graph.nodes.length < 5) throw new Error("AI graph too small");
    return { ...graph, topic, source: "ai", model: out.model, status: "Map generated by Nexus AI" + (results.length ? " with live web grounding." : ".") };
  } catch (e) {
    console.error("thoughtmap ai", e.message);
    const fb = tmFallbackGraph(topic, results);
    if (fb) return { ...fb, topic, source: "search-fallback", status: "AI was unavailable, so this starter map was built from live web results. Try again for the full AI map." };
    return { ...tmMockGraph(topic), topic, source: "starter", status: "AI and live search were unavailable, so this is a starter map. Try again in a moment." };
  }
}

/* ================= Flagship pack =================
   12 flagship features. Presence + ghost trails are in-memory only
   (anonymous, reset on restart — UI says so). Free APIs only:
   Wayback Machine, Wikipedia, Open-Meteo geocoding, existing search/AI. */
const flagshipPresence = new Map(); // topic -> Map(sparkId -> {at, discovery})
const flagshipDiscoveries = new Map(); // topic -> [{text, at}]
const flagshipGhost = new Map(); // topic -> [{note, trail, at}]
const fsTopic = (t) => clip(String(t || "").trim().toLowerCase().replace(/\s+/g, " "), 80);
function fsCleanText(s, n) {
  return clip(String(s || "").replace(/<[^>]*>/g, " ").replace(/https?:\/\/\S+/gi, "[link removed]").replace(/\s+/g, " ").trim(), n);
}
function fsPrunePresence(topic) {
  const room = flagshipPresence.get(topic);
  if (!room) return 0;
  const cutoff = Date.now() - 30000;
  for (const [k, v] of room) if (v.at < cutoff) room.delete(k);
  if (!room.size) flagshipPresence.delete(topic);
  return room.size;
}
async function flagshipWayback(rawUrl, year) {
  let target = clip(String(rawUrl || "").trim(), 500);
  if (!target) throw Object.assign(new Error("Give a site or URL."), { status: 400 });
  if (!/^https?:\/\//i.test(target)) target = "https://" + target.replace(/^\/+/, "");
  const host = new URL(target).hostname;
  const y = Math.min(2026, Math.max(1996, Number(year) || 2005));
  const ts = `${y}0701000000`;
  let snapshot = null; const snapshots = [];
  try {
    const { text } = await fetchText(`https://archive.org/wayback/available?url=${encodeURIComponent(target)}&timestamp=${ts}`, { timeout: 10000, limit: 200000 });
    const data = JSON.parse(text);
    const snap = data.archived_snapshots?.closest;
    if (snap?.available && snap.url) snapshot = { timestamp: snap.timestamp, url: snap.url.replace(/^http:/, "https:") };
  } catch {}
  try {
    const { text } = await fetchText(`https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(host)}&output=json&fl=timestamp,original&filter=statuscode:200&collapse=timestamp:6&from=${y}0101&to=${y}1231&limit=12`, { timeout: 12000, limit: 400000 });
    const rows = JSON.parse(text);
    if (Array.isArray(rows)) for (const r of rows.slice(1)) {
      if (Array.isArray(r) && r[0]) snapshots.push({ timestamp: r[0], url: `https://web.archive.org/web/${r[0]}/${r[1] || target}` });
    }
  } catch {}
  if (!snapshot && snapshots.length) snapshot = snapshots[Math.floor(snapshots.length / 2)];
  return { url: target, host, year: y, snapshot, snapshots: snapshots.slice(0, 12) };
}
const wikiCache = new Map(); // key -> {at, data|null}
async function wikiFetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: {
      "User-Agent": "NexusSearch/2.0 (educational search demo; https://nexus-2-0-xwhb.onrender.com)",
      "Api-User-Agent": "NexusSearch/2.0 (educational search demo)",
      "Accept": "application/json" } });
    if (!r.ok) return null;
    return await r.json().catch(() => null);
  } catch { return null; } finally { clearTimeout(t); }
}
function wikiCandidates(raw) {
  const q = clip(String(raw || "").trim().replace(/\s+/g, " "), 120);
  const stripped = q.replace(/\b(weather|forecast|temperature|stock|stocks|share price|price|news|today|tomorrow|now|please|what is|who is|tell me about)\b/gi, " ").replace(/\s+/g, " ").trim();
  const cands = [];
  for (const c of [stripped, q]) {
    if (c && !cands.some((x) => x.toLowerCase() === c.toLowerCase())) cands.push(c);
    const tc = c.replace(/\b\w/g, (m) => m.toUpperCase());
    if (tc && !cands.some((x) => x.toLowerCase() === tc.toLowerCase())) cands.push(tc);
  }
  return cands;
}
async function wikiSummary(title) {
  const d = await wikiFetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(String(title).replace(/\s+/g, "_"))}`);
  if (!d || !d.extract || d.type === "disambiguation") return null;
  return {
    title: d.title || title,
    description: clip(d.description || "", 160),
    extract: clip(d.extract, 1200),
    url: d.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(String(title).replace(/\s+/g, "_"))}`,
    thumbnail: d.thumbnail?.source || d.originalimage?.source || null,
    coordinates: d.coordinates ? { lat: d.coordinates.lat, lon: d.coordinates.lon } : null,
    lang: d.lang || "en",
    source: "Wikipedia",
  };
}
async function flagshipWiki(q) {
  const raw = clip(String(q || "").trim(), 120);
  if (!raw) throw Object.assign(new Error("Type a topic."), { status: 400 });
  const key = raw.toLowerCase();
  const hit = wikiCache.get(key);
  if (hit && Date.now() - hit.at < (hit.data ? 60 * 60 * 1000 : 5 * 60 * 1000)) {
    if (hit.data) return hit.data;
    throw Object.assign(new Error("No Wikipedia article found for that."), { status: 404, searchUrl: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(raw)}` });
  }
  const cands = wikiCandidates(raw);
  const tried = new Set();
  let found = null;
  for (const c of cands) {
    if (tried.has(c.toLowerCase())) continue;
    tried.add(c.toLowerCase());
    found = await wikiSummary(c);
    if (found) break;
  }
  if (!found) {
    // Title search (opensearch) then full-text search, best-scored title wins.
    const titles = [];
    for (const c of cands.slice(0, 2)) {
      const os = await wikiFetchJson(`https://en.wikipedia.org/w/api.php?action=opensearch&limit=6&namespace=0&format=json&search=${encodeURIComponent(c)}`);
      if (Array.isArray(os) && Array.isArray(os[1])) titles.push(...os[1]);
      if (titles.length) break;
    }
    if (!titles.length) {
      const sr = await wikiFetchJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=6&srsearch=${encodeURIComponent(cands[0] || raw)}`);
      for (const it of sr?.query?.search || []) if (it.title) titles.push(it.title);
    }
    const base = (cands[0] || raw).toLowerCase();
    const scored = [...new Set(titles)].sort((a, b) => {
      const score = (t) => { const l = t.toLowerCase(); return (l === base ? 100 : 0) + (l.startsWith(base) ? 40 : 0) + (base.startsWith(l) ? 30 : 0) + (l.includes(base) ? 20 : 0) - Math.abs(l.length - base.length); };
      return score(b) - score(a);
    });
    for (const t of scored.slice(0, 4)) {
      if (tried.has(t.toLowerCase())) continue;
      tried.add(t.toLowerCase());
      found = await wikiSummary(t);
      if (found) { found.related = scored.filter((x) => x !== t).slice(0, 4); break; }
    }
  }
  if (wikiCache.size > 300) wikiCache.delete(wikiCache.keys().next().value);
  wikiCache.set(key, { at: Date.now(), data: found });
  if (!found) throw Object.assign(new Error("No Wikipedia article found for that."), { status: 404, searchUrl: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(raw)}` });
  return found;
}
async function flagshipGeo(q) {
  const place = clip(String(q || "").trim(), 80);
  if (!place) throw Object.assign(new Error("Type a place."), { status: 400 });
  const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`, { signal: AbortSignal.timeout(10000) })).json();
  const hit = g.results?.[0];
  if (!hit) throw Object.assign(new Error("Place not found."), { status: 404 });
  return { name: [hit.name, hit.admin1, hit.country].filter(Boolean).join(", "), lat: hit.latitude, lon: hit.longitude, country: hit.country || "" };
}
function flagshipResonance(guest = false) {
  /* Guests get generic cards only — owner memory is never read for them. */
  const items = guest ? [] : memoryStore().items;
  const hour = new Date().getHours();
  const cards = [];
  for (const w of items.filter((i) => i.kind === "watchlist").slice(0, 3))
    cards.push({ icon: "📈", title: `Check ${clip(w.text, 40)}`, detail: "On your watchlist — price and latest news.", query: `${w.text} stock news today`, kind: "watchlist" });
  for (const i of items.filter((x) => x.kind === "interest").slice(0, 3))
    cards.push({ icon: "📰", title: `Latest on ${clip(i.text, 40)}`, detail: "An interest in your saved memory.", query: `${i.text} latest news`, kind: "interest" });
  for (const t of items.filter((x) => x.kind === "topic").slice(0, 2))
    cards.push({ icon: "↩️", title: `Continue: ${clip(t.text, 44)}`, detail: "A topic you saved to come back to.", query: t.text, kind: "topic" });
  if (hour < 12) cards.push({ icon: "☀️", title: "Morning briefing", detail: "Top news and markets to start the day.", query: "top news today stock market", kind: "time" });
  else if (hour >= 17) cards.push({ icon: "🌙", title: "Evening wrap-up", detail: "What moved today, in two minutes.", query: "stock market close today NVDA KLAC", kind: "time" });
  else cards.push({ icon: "🔥", title: "Trending now", detail: "What the world is searching this afternoon.", query: "trending news today", kind: "time" });
  cards.push({ icon: "⚔️", title: "Start a Debate Collider", detail: "Two AIs clash; you judge.", query: "", kind: "flagship", href: "/flagship?f=debate" });
  cards.push({ icon: "⏳", title: "Time-travel a topic", detail: "Chrono-Search: 1998 → 2050.", query: "", kind: "flagship", href: "/flagship?f=chrono" });
  if (guest) cards.push({ icon: "🧠", title: "Make Resonance personal", detail: "Sign in and save facts/interests — Resonance then uses your own memory.", query: "", kind: "flagship", href: "/signin?returnTo=%2Fflagship" });
  else if (!items.length) cards.push({ icon: "🧠", title: "Teach your Digital Twin", detail: "Save facts/interests and Resonance gets personal.", query: "", kind: "flagship", href: "/memory" });
  return { cards: cards.slice(0, 9), memory: guest ? [] : items.slice(0, 20).map((i) => ({ kind: i.kind, text: i.text })), hour };
}

/* ---------- static ---------- */
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".json": "application/json", ".webmanifest": "application/manifest+json", ".xml": "application/xml; charset=utf-8", ".mp4": "video/mp4", ".txt": "text/plain; charset=utf-8" };
/* multiplayer search rooms: in-memory only (reset on restart), session-gated */
const rooms = new Map(); // code -> {name, created, messages:[], links:[]}
function roomCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  do { code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join(""); } while (rooms.has(code));
  return code;
}
/* Google/Bing-style link guard: external links navigate the SAME TAB
   directly to the website (no iframe, no embedding block, Back returns).
   Injected into every HTML page so older packs that still emit
   target=_blank / window.open are covered too. Optional /view preview
   links are internal and pass through. Blob/data/about previews pass. */
const LINK_GUARD = `<script>(function(){if(window.__nexusLinkGuard)return;window.__nexusLinkGuard=1;
function clean(a){try{if(a&&a.target&&a.target.toLowerCase()==="_blank")a.removeAttribute("target")}catch(e){}}
function fixAll(root){try{(root||document).querySelectorAll&&root.querySelectorAll('a[target]').forEach(clean)}catch(e){}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){fixAll(document)});else fixAll(document);
try{new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes&&m.addedNodes.forEach(function(n){if(n.nodeType===1){clean(n);fixAll(n)}})})}).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}
document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;
if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0)return;
clean(a);
try{var x=new URL(a.href,location.href);if(/^https?:$/.test(x.protocol)&&x.origin!==location.origin){e.preventDefault();location.href=x.href}}catch(err){}},true);
window.open=function(u){try{var x=new URL(u||"",location.href);if(/^https?:$/.test(x.protocol)){location.href=x.href;return window}}catch(e){}
return window};})();</script>`;
const compressedCache = new Map();
function serveFile(res, file, req) {
  if (req && req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return json(res, 405, { error: "Method not allowed." });
  }
  fs.readFile(file, (e, data) => {
    if (e) return json(res, 404, { error: "Not found." });
    const type = MIME[path.extname(file)] || "application/octet-stream";
    let body = data;
    if (path.extname(file) === ".html" && !file.endsWith("google76e884337cf53be9.html") && !file.endsWith("google6feb555b5189910d.html")) {
      let html = data.toString("utf8");
      /* Guest banner rendered server-side on the homepage so it is part of
         the first paint (no layout shift when launch.js used to insert it
         after /api/me). Inline check removes it pre-paint if dismissed. */
      try {
        const isGuestReq = req && !sessionOf(req) && guestModeState().enabled;
        if (isGuestReq && ["why.html","story.html","stocks.html","flagship.html","playground.html","reality.html","store.html","game.html","thoughtmap.html"].includes(path.basename(file)) && !html.includes("nx-launch-banner")) {
          const invited = /[?&]ref=invite\b/.test(String(req.url || ""));
          const banner = '<div class="nx-launch-banner" id="nxLaunchBanner"><span>' +
            (invited ? "🎉 <b>You were invited!</b> " : "👋 <b>Guest mode:</b> ") +
            'search, Nexus AI, Flagship, Store &amp; games are free — no password needed. Owner tools stay locked.</span>' +
            '<a href="/why">Why Nexus?</a><a href="/signin">Sign in</a>' +
            '<button type="button" class="nx-launch-x" aria-label="Dismiss">×</button></div>' +
            '<script>try{if(sessionStorage.getItem("nx-launch-banner-dismissed")){var b=document.getElementById("nxLaunchBanner");if(b)b.remove();}}catch(e){}</' + 'script>';
          const ownerHrefs = ["/tools", "/agent", "/memory", "/developers", "/vault-7f3k", "/moonbase-42", "/golden-door-9", "/underground-arcade", "/captains-bridge", "/treasure-room-13"];
          const hideCss = "<style id=\"nx-guest-hide\">" +
            ownerHrefs.map((h) => 'a[href="' + h + '"],a[href^="' + h + '?"],a[href^="' + h + '#"]').join(",") +
            ",#logout,[data-owner-only]{display:none!important}</style>";
          html = html.replace(/<\/head>/i, hideCss + "</head>");
          html = html.replace(/<body([^>]*)>/i, "<body$1>" + banner);
        }
      } catch {}
      const presenceTag = html.includes("nexus-presence.js") ? "" :
        '<script src="/nexus-presence.js?v=20270102-presence" defer></script>';
      body = Buffer.from(html.replace(/<\/body>/i,
        (html.includes("__nexusLinkGuard") ? "" : LINK_GUARD) + presenceTag + "</body>"));
    }
    const etag = '"' + crypto.createHash("sha256").update(body).digest("base64url").slice(0, 24) + '"';
    const frameAncestors = path.basename(file) === "index.html" ? "*" : "'self'";
    const baseName = path.basename(file);
    const isRobots = baseName === "robots.txt";
    const isHtml = path.extname(file) === ".html";
    const isCode = /\.(js|css)$/.test(baseName);
    /* sw.js + manifest must never be cached (a stale SW/manifest pins old
       code/icons); robots keeps its no-store policy. HTML revalidates
       (guest banner/session differ). JS/CSS get only a short shared cache
       + short stale window so a deploy is not masked for a day, while
       ETag revalidation keeps repeat loads cheap. Other static assets
       (favicon/images/sitemaps) keep the longer shared cache. */
    const noStore = isRobots || baseName === "sw.js" || baseName === "manifest.webmanifest";
    const cache = noStore ? "no-store, no-cache, must-revalidate"
      : isHtml ? "no-cache"
      : isCode ? "public, max-age=60, s-maxage=300, stale-while-revalidate=300"
      : "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
    const cdnCache = noStore || isHtml ? "no-store"
      : isCode ? "public, s-maxage=300, stale-while-revalidate=300"
      : "public, s-maxage=3600, stale-while-revalidate=86400";
    const surrogateCache = noStore || isHtml ? "no-store"
      : isCode ? "max-age=300, stale-while-revalidate=300"
      : "max-age=3600, stale-while-revalidate=86400";
    if (req && String(req.headers["if-none-match"] || "").includes(etag)) {
      headers(res, type, { status: 304, cache, frameAncestors, headers: { ETag: etag, Vary: "Accept-Encoding", "CDN-Cache-Control": cdnCache, "Surrogate-Control": surrogateCache, ...(baseName === "signin.html" ? { "X-Robots-Tag": "noindex, nofollow, noarchive" } : {}) } });
      return res.end();
    }
    const cdnHeaders = { ETag: etag, Vary: "Accept-Encoding",
      "CDN-Cache-Control": cdnCache,
      "Surrogate-Control": surrogateCache,
      /* Sign-in must never be the Google result: crawlable (robots Allow)
         so Google can read this noindex header + meta tag and drop it. */
      ...(baseName === "signin.html" ? { "X-Robots-Tag": "noindex, nofollow, noarchive" } : {}) };
    const compressible = /text\/|javascript|json|xml|svg|manifest/.test(type);
    const acceptEnc = String((req && req.headers["accept-encoding"]) || "");
    if (req && compressible && body.length > 1024 && /\b(br|gzip)\b/.test(acceptEnc)) {
      const enc = /\bbr\b/.test(acceptEnc) ? "br" : "gzip";
      const cacheKey = etag + ":" + enc;
      let packed = compressedCache.get(cacheKey);
      if (!packed) {
        packed = enc === "br"
          ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
          : zlib.gzipSync(body, { level: 9 });
        if (compressedCache.size > 120) compressedCache.clear();
        compressedCache.set(cacheKey, packed);
      }
      headers(res, type, { cache, frameAncestors, headers: { ...cdnHeaders, "Content-Encoding": enc, "Content-Length": packed.length } });
      return res.end(req.method === "HEAD" ? undefined : packed);
    }
    headers(res, type, { cache, frameAncestors, headers: { ...cdnHeaders, "Content-Length": body.length } });
    res.end(req && req.method === "HEAD" ? undefined : body);
  });
}
function serve404(res, req) {
  headers(res, "text/html; charset=utf-8", { status: 404, cache: "no-store" });
  if (req && req.method === "HEAD") return res.end();
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not found — Nexus</title><link rel="icon" type="image/png" sizes="96x96" href="/favicon.png?v=20261230-favicon2"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#10182e;color:#eef2ff;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}a{color:#a5b4fc}h1{font-size:64px;margin:0}p{color:#b9c4e4}</style></head><body><main><h1>404</h1><p>That page is not in Nexus.</p><p><a href="/">← Back to Nexus search</a> · <a href="/why">Why Nexus</a></p></main></body></html>`);
}
/* Optional custom promo video: drop public/promo.mp4 in and it serves with
   range support; absent = clean 404 and the page shows animated reels. */
function servePromo(req, res) {
  const file = path.join(PUBLIC, "promo.mp4");
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) return json(res, 404, { error: "No promo video yet." });
    const base = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" };
    const m = /bytes=(\d*)-(\d*)/.exec(String(req.headers.range || ""));
    if (m) {
      let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : st.size - 1;
      if (start > end || start >= st.size) { res.writeHead(416, { "Content-Range": `bytes */${st.size}` }); return res.end(); }
      end = Math.min(end, st.size - 1);
      res.writeHead(206, { ...base, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Content-Length": end - start + 1 });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...base, "Content-Length": st.size });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}
function features() {
  return {
    passwordConfigured: false, sitePasswordRequired: false, adminConfigured: adminOk(), companionConfigured: companionOk(),
    groqConfigured: !!env("GROQ_API_KEY"), geminiConfigured: geminiConfigured(), openaiConfigured: openaiConfigured(), museConfigured: museConfigured(), localAiConfigured: !!env("OLLAMA_URL"),
    visionConfigured: !!((env("GROQ_API_KEY") && env("GROQ_VISION_MODEL")) || geminiConfigured() || openaiConfigured() || museConfigured()),
    companionOnline: Date.now() - companionSeen < 30000, companion: companionInfo,
    intelligenceModes: ["normal", "mega", "super"], guestMode: guestModeState().enabled,
    messagesSignaling: "websocket", messagesStunConfigured: true, messagesTurnConfigured: turnConfigured(),
    messagesProgress: { autosave: true, serverSync: true, export: true, sessionDays: 90,
      dataDirFromEnv: !!env("NEXUS_DATA_DIR") },
    accountCreation: "unlimited", messagesAccountCreation: "unlimited", signIn: { nexus: "optional-name-only", messages: "username-password", sessionDays: 90, cookie: "lax-first-party" }, messagesGroups: { maxMembers: 50, groupCallMax: 6 }, ai: { guestDefault: true, explicitModelFallback: true, streaming: true, images: true, voiceInput: true, voiceOutput: true },
  };
}

/* ---------- routing ---------- */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  const p = u.pathname;
  try {
    crashGuard.requests++;
    /* memory guard: reject oversized work before it can OOM the site */
    if (Number(req.headers["content-length"] || 0) > 12 * 1024 * 1024) { noteAbuse(req, "huge_payload"); return json(res, 413, { error: "🛡️ Payload too large — blocked by Nexus Anti-Abuse." }); }
    if (p.startsWith("/api/") && !p.startsWith("/api/v1/")) {
      const blockedFor = abuseBlocked(req);
      if (blockedFor && p !== "/api/login" && p !== "/api/messages/register" && p !== "/api/messages/login" && !p.startsWith("/api/admin/")) return abuse429(res, blockedFor);
    }
    /* Anti-Abuse: CSRF origin check on cookie-auth state-changing requests
       (Bearer API + companion token endpoints are exempt by design). */
    if (req.method === "POST" && !p.startsWith("/api/v1/") && !p.startsWith("/api/companion/")) {
      const origin = String(req.headers.origin || "");
      if (origin) {
        let originHost = ""; try { originHost = new URL(origin).host; } catch { originHost = "invalid"; }
        if (originHost !== String(req.headers.host || "")) { noteAbuse(req, "csrf_origin"); return json(res, 403, { error: "🛡️ Blocked: cross-site request." }); }
      }
    }
    if (p === "/health" || p === "/healthz") return json(res, 200, { status: "ok", app: "Nexus 2.0", uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000), antiAbuse: { protected: true, blockedNow: [...abuseStrikes.values()].filter((a) => Date.now() < a.blockedUntil).length, abuseEvents: Object.values(abuseLog.counts).reduce((a, b) => a + b, 0), crashAttemptsCaught: crashGuard.errors, requests: crashGuard.requests, errorRate: crashGuard.requests ? +(crashGuard.errorResponses / crashGuard.requests).toFixed(4) : 0 }, ...features() });

    /* Canonical trailing-slash redirect for known pages (query preserved),
       e.g. /stocks/?q=NVDA -> /stocks?q=NVDA. Unknown paths stay 404. */
    if ((req.method === "GET" || req.method === "HEAD") && p.length > 1 && p.endsWith("/")) {
      const canonical = p.slice(0, -1);
      const knownCanonical = new Set(["/embed", "/standalone", "/ai", "/messages", "/download", "/offline", "/why", "/terms", "/story", "/stocks", "/view", "/tools", "/game", "/games", "/search", "/agent", "/memory", "/developers", "/thoughtmap", "/flagship", "/playground", "/interactive", "/reality", "/store", "/signin", "/vault-7f3k", "/moonbase-42", "/golden-door-9", "/underground-arcade", "/captains-bridge", "/treasure-room-13"]);
      if (knownCanonical.has(canonical)) {
        res.writeHead(301, { Location: canonical + u.search, "Cache-Control": "no-cache" });
        return res.end();
      }
    }
    if (p === "/signin") return serveFile(res, path.join(PUBLIC, "signin.html"), req);
    if (p === "/promo.mp4") {
      if (req.method !== "GET" && req.method !== "HEAD") { res.setHeader("Allow", "GET, HEAD"); return json(res, 405, { error: "Method not allowed." }); }
      return servePromo(req, res);
    }
    /* Google Search site-name/favicon SEO: crawlable without login */
    if (["/manifest.webmanifest", "/sw.js", "/favicon.png", "/favicon-144.png", "/favicon-192.png", "/favicon-512.png", "/favicon.ico", "/apple-touch-icon.png", "/robots.txt", "/sitemap.xml", "/sitemap-index.xml", "/sitemap-pages.xml", "/sitemap-images.xml", "/sitemap-videos.xml", "/sitemap-tools.xml", "/sitemap-apps.xml", "/sitemap-stocks.xml", "/sitemap-video.xml", "/feed.xml", "/google76e884337cf53be9.html", "/google6feb555b5189910d.html", "/promo-poster.jpg", "/og-image.png", "/favicon-maskable-512.png"].includes(p)) return serveFile(res, path.join(PUBLIC, p.slice(1)), req);
    if (p === "/opensearch.xml") {
      if (req.method !== "GET" && req.method !== "HEAD") { res.setHeader("Allow", "GET, HEAD"); return json(res, 405, { error: "Method not allowed." }); }
      const origin = `${req.headers["x-forwarded-proto"] || "http"}://${req.headers.host || "localhost"}`;
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">\n<ShortName>Nexus</ShortName>\n<Description>Search with Nexus 2.0</Description>\n<InputEncoding>UTF-8</InputEncoding>\n<Image width="48" height="48" type="image/png">${origin}/favicon.png?v=20261230-favicon2</Image>\n<Url type="text/html" template="${origin}/?q={searchTerms}"/>\n<Url type="application/x-suggestions+json" template="${origin}/api/suggest-opensearch?q={searchTerms}"/>\n</OpenSearchDescription>`;
      headers(res, "application/opensearchdescription+xml; charset=utf-8", { cache: "no-cache", headers: { "Content-Length": Buffer.byteLength(xml) } });
      return res.end(req.method === "HEAD" ? undefined : xml);
    }
    if (["/styles.css", "/app.js", "/tools.js", "/tools.css", "/game.js", "/games-hub.js", "/mega.css", "/mega-core.js", "/mega-search.js", "/mega-ai.js", "/mega-apps.js", "/mega-fun.js", "/ultra.css", "/ultra.js", "/galaxy.css", "/galaxy.js", "/city.css", "/city.js", "/facility.css", "/facility.js", "/president.js", "/edge.css", "/edge.js", "/chameleon.css", "/chameleon.js", "/thoughtmap.css", "/thoughtmap.js", "/quantum.css", "/quantum.js", "/quantum-1.js", "/quantum-2.js", "/quantum-3.js", "/quantum-his1.js", "/quantum-his2.js", "/quantum-his3.js", "/quantum-e1.js", "/quantum-e2.js", "/quantum-e3.js", "/quantum-e4.js", "/quantum-e5.js", "/quantum-e6.js", "/quantum-m1.js", "/quantum-m2.js", "/quantum-m3.js", "/quantum-m4.js", "/quantum-s1.js", "/quantum-s2.js", "/quantum-s3.js", "/quantum-s4.js", "/quantum-s5.js", "/quantum-s6.js", "/quantum-s7.js", "/quantum-s8.js", "/quantum-s9.js", "/secrets.css", "/secrets.js", "/launch.js", "/launch.css", "/promo.js", "/promo.css", "/embed.js", "/fox-assistant.js", "/fun-restored.js", "/fun-restored.css", "/clean-home.css", "/clean-home.js", "/widget-apps.css", "/widget-apps.js", "/app-windows.css", "/app-windows.js", "/earth.css", "/earth.js", "/ai-app.css", "/ai-app.js", "/messages.css", "/messages.js", "/pwa.js", "/holiday-theme.js", "/nexus-apps.js", "/nexus-apps.css", "/nexus-pro-productivity.js", "/nexus-pro-media.js", "/nexus-pro-business.js", "/nexus-agent-app.js", "/nexus-throttle.js", "/responsive.css", "/tryit.js", "/nexus-identity.css", "/search-bars.css", "/nexus-progress.js", "/nexus-presence.js"].includes(p)) return serveFile(res, path.join(PUBLIC, p.slice(1)), req);
    if (/^\/flagship(-[a-z]+)?\.(js|css)$/.test(p) || /^\/playground(-[a-z]+)?\.(js|css)$/.test(p)
        || /^\/(reality\/)?reality(-[a-z]+)?\.(js|css)$/.test(p) || /^\/store\.(js|css)$/.test(p)
        || p === "/quantum-flagship.js" || p === "/quantum-reality.js" || p === "/quantum-facility.js" || p === "/quantum-stocks.js" || p === "/quantum-search.js" || p === "/quantum-story.js" || p === "/tilt.js" || p === "/tilt.css")
      return serveFile(res, path.join(PUBLIC, path.basename(p)), req);

    if (p === "/api/login" && req.method === "POST") {
      /* Optional sign-in: display name only, NO site password.
         Unlocks account name + AI model picker. Admin/companion stay
         behind their own passwords; Messages keeps its own account. */
      /* No limit on optional Nexus account creation either: name-only,
         no password to guess. Display-name cleaning/validation stays. */
      const body = await readJson(req, 10000).catch(() => ({}));
      const name = cleanUserText(body.name || "", 40) || "Member";
      setCookie(req, res, "nexus2_session", sign({ name, optional: true, exp: Date.now() + 90 * 864e5 }, accountSecret()), 90 * 86400);
      audit("login_optional", name);
      return json(res, 200, { ok: true, name, optional: true, sitePasswordRequired: false });
    }
    if (p === "/api/logout" && req.method === "POST") {
      setCookie(req, res, "nexus2_session", "", 0); setCookie(req, res, "nexus2_admin", "", 0);
      return json(res, 200, { ok: true });
    }

    if (p.startsWith("/api/v1/")) return handlePublicApi(req, res, u, p);

    /* companion endpoints use their own token, not the session */
    if (p.startsWith("/api/companion/")) {
      if (!companionOk()) return json(res, 503, { error: "Companion not configured: set NEXUS_COMPANION_TOKEN (16+ characters)." });
      if (!secretEquals(req.headers["x-companion-token"], env("NEXUS_COMPANION_TOKEN"))) return json(res, 401, { error: "Bad companion token." });
      companionSeen = Date.now();
      if (p === "/api/companion/heartbeat" && req.method === "POST") {
        const body = await readJson(req, 10000).catch(() => ({}));
        companionInfo = { name: clip(body.name || "PC", 60), version: clip(body.version || "?", 20), platform: clip(body.platform || "?", 20), lastSeen: new Date().toISOString() };
        return json(res, 200, { ok: true, serverTime: new Date().toISOString() });
      }
      if (p === "/api/companion/poll" && req.method === "GET") {
        expireCommands();
        const next = [...commands].reverse().find((c) => c.status === "queued");
        if (next) { next.status = "running"; next.startedAt = new Date().toISOString(); return json(res, 200, { command: next }); }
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

    /* Unknown page paths get a real HTML 404 (not a sign-in redirect / JSON).
       Deep subpaths under flagship/store/playground/reality are unknown:
       those pages address features by ?f= / #hash, no /section/slug routes
       exist in the client code or sitemaps. (/reality/reality.js etc. are
       static assets, already served above.) */
    if (!p.startsWith("/api/")) {
      const knownPages = new Set(["/", "/embed", "/standalone", "/ai", "/messages", "/download", "/offline", "/why", "/terms", "/story", "/stocks", "/view", "/tools", "/game", "/games", "/search", "/agent", "/memory", "/developers", "/thoughtmap", "/flagship", "/playground", "/interactive", "/reality", "/store", "/signin", "/vault-7f3k", "/moonbase-42", "/golden-door-9", "/underground-arcade", "/captains-bridge", "/treasure-room-13"]);
      if ((req.method === "GET" || req.method === "HEAD") && !knownPages.has(p)) return serve404(res, req);
      /* Static pages are GET/HEAD only, even private ones (405, not a
         sign-in redirect that would swallow the method error). */
      if (req.method !== "GET" && req.method !== "HEAD" && knownPages.has(p)) {
        res.setHeader("Allow", "GET, HEAD");
        return json(res, 405, { error: "Method not allowed." });
      }
    }
    const session = sessionOf(req);
    const guestMode = guestModeState();
    const isGuest = !session && guestMode.enabled;
    if (!session && !(isGuest && (guestPageAllowed(p) || guestApiAllowed(p)))) {
      if (p.startsWith("/api/")) return json(res, 401, { error: "Sign in required.", guest: false, guestMode: guestMode.enabled });
      res.writeHead(302, { Location: `/signin?returnTo=${encodeURIComponent(p + u.search)}` }); return res.end();
    }
    const requireAdmin = () => {
      if (!adminOk()) { json(res, 503, { error: "Admin not configured: set NEXUS_ADMIN_PASSWORD (12+ characters) in the host environment." }); return false; }
      if (!adminOf(req)) { json(res, 403, { error: "Admin unlock required." }); return false; }
      return true;
    };

    if (req.method === "GET" && guestPageAllowed(p)) noteVisit(req, u.searchParams.get("ref"));
    if (p === "/" || p === "/embed" || p === "/standalone") return serveFile(res, path.join(PUBLIC, "index.html"), req);
    if (p === "/ai") return serveFile(res, path.join(PUBLIC, "ai.html"), req);
    if (p === "/messages") return serveFile(res, path.join(PUBLIC, "messages.html"), req);
    if (p.startsWith("/api/messages/")) return handleMessagesApi(req, res, u, p);
    if (p === "/download") return serveFile(res, path.join(PUBLIC, "download.html"), req);
    if (p === "/offline") return serveFile(res, path.join(PUBLIC, "offline.html"), req);
    if (p === "/why") return serveFile(res, path.join(PUBLIC, "why.html"), req);
    if (p === "/terms") return serveFile(res, path.join(PUBLIC, "terms.html"), req);
    if (p === "/story") return serveFile(res, path.join(PUBLIC, "story.html"), req);
    if (p === "/stocks") return serveFile(res, path.join(PUBLIC, "stocks.html"), req);
    if (p === "/view") return serveFile(res, path.join(PUBLIC, "viewer.html"), req);
    if (p === "/tools") return serveFile(res, path.join(PUBLIC, "tools.html"), req);
    if (p === "/game") return serveFile(res, path.join(PUBLIC, "game.html"), req);
    if (p === "/games") return serveFile(res, path.join(PUBLIC, "games.html"), req);
    if (p === "/search") return serveFile(res, path.join(PUBLIC, "search.html"), req);
    if (p === "/agent") return serveFile(res, path.join(PUBLIC, "agent.html"), req);
    if (p === "/memory") return serveFile(res, path.join(PUBLIC, "memory.html"), req);
    if (p === "/developers") return serveFile(res, path.join(PUBLIC, "api.html"), req);
    if (p === "/thoughtmap") return serveFile(res, path.join(PUBLIC, "thoughtmap.html"), req);
    if (p === "/flagship") return serveFile(res, path.join(PUBLIC, "flagship.html"), req);
    if (p === "/playground" || p === "/interactive") return serveFile(res, path.join(PUBLIC, "playground.html"), req);
    if (p === "/reality") return serveFile(res, path.join(PUBLIC, "reality.html"), req);
    if (p === "/store") return serveFile(res, path.join(PUBLIC, "store.html"), req);
    if (["/vault-7f3k", "/moonbase-42", "/golden-door-9", "/underground-arcade", "/captains-bridge", "/treasure-room-13"].includes(p)) return serveFile(res, path.join(PUBLIC, "vault.html"), req);
    if (p === "/api/me") {
      if (isGuest) return json(res, 200, { guest: true, name: "Guest", admin: false, guestMode: true, features: { guestMode: true, groqConfigured: !!env("GROQ_API_KEY"), geminiConfigured: geminiConfigured(), openaiConfigured: openaiConfigured(), museConfigured: museConfigured(), intelligenceModes: ["normal"] } });
      return json(res, 200, { guest: false, name: session.name, admin: !!adminOf(req), guestMode: guestMode.enabled, features: features() });
    }
    if (p === "/api/ai/models" && req.method === "GET") {
      if (rateLimited(req, isGuest ? "guest-ai-models" : "ai-models", isGuest ? 30 : 60, 60000))
        return json(res, 429, { error: "Model list rate limit. Wait a minute." });
      return json(res, 200, await aiModelCatalog({
        signedIn: !!session, admin: !!adminOf(req),
        refresh: !!session && u.searchParams.get("refresh") === "1",
      }));
    }
    /* ---- image generation: no admin password ----
       Guests and signed-in users can create images. Provider keys (if any)
       stay server-side; this route uses the free image service so guests
       cannot spend the owner's paid Gemini/OpenAI quota. Abuse guard:
       per-IP minute+hour limits, 1 in-flight per IP, 3 global, size cap. */
    if (p === "/api/image" && req.method === "POST") {
      const minuteMax = isGuest ? 6 : 20, hourMax = isGuest ? 30 : 120;
      if (rateLimited(req, isGuest ? "guest-image" : "image", minuteMax, 60000) ||
          rateLimited(req, isGuest ? "guest-image-hour" : "image-hour", hourMax, 3600000)) {
        res.setHeader("Retry-After", "60");
        return json(res, 429, { error: "Image rate limit — wait a minute and try again.", code: "rate_limited", retryAfterSeconds: 60 });
      }
      const body = await readJson(req, 20000);
      const prompt = clip(body.prompt || "", 500).trim();
      if (!prompt) return json(res, 400, { error: "Describe the image." });
      if (looksSpammy(prompt)) { noteAbuse(req, "image_spam"); return json(res, 400, { error: "That prompt looked like spam and was not sent." }); }
      const ipKey = ipHash(req);
      if (imageInFlight.byIp.has(ipKey) || imageInFlight.total >= 3) {
        res.setHeader("Retry-After", "15");
        return json(res, 429, { error: "Nexus is already creating images — wait a few seconds and try again.", code: "busy", retryAfterSeconds: 15 });
      }
      const w = Math.min(1536, Math.max(256, +body.width || 1024)), h = Math.min(1536, Math.max(256, +body.height || 1024));
      imageInFlight.byIp.add(ipKey); imageInFlight.total++;
      try {
        const errors = [];
        const aspectRatio = w === h ? "1:1" : w > h ? (w / h >= 1.6 ? "16:9" : "4:3") : (h / w >= 1.6 ? "9:16" : "3:4");
        if (geminiConfigured()) {
          try {
            const out = await geminiImage({ prompt, aspectRatio, imageSize: "1K" });
            const img = out.images[0];
            if (img?.dataUrl) { audit("image", (isGuest ? "guest: " : "") + prompt + " [gemini]"); return json(res, 200, { image: img.dataUrl, guest: isGuest, provider: "gemini", model: out.model }); }
          } catch (e) { errors.push(e.message); console.error("Gemini image fallback:", e.message); }
        }
        try {
          const pw = Math.min(768, w), ph = Math.min(768, h);
          let r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${pw}&height=${ph}`, { signal: AbortSignal.timeout(90000) });
          if (r.status === 402 || r.status === 429) {
            const retry = Math.min(50, Math.max(1, Number(r.headers.get("retry-after")) || 46));
            await new Promise((resolve) => setTimeout(resolve, retry * 1000));
            r = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${pw}&height=${ph}&seed=${Date.now() % 100000}`, { signal: AbortSignal.timeout(90000) });
          }
          if (!r.ok) throw new Error(`Image service HTTP ${r.status}`);
          const buf = Buffer.from(await r.arrayBuffer());
          if (!buf.length || buf.length > 6 * 1024 * 1024) throw new Error("Image service returned an invalid image.");
          const type = String(r.headers.get("content-type") || "image/jpeg").split(";")[0];
          if (!type.startsWith("image/")) throw new Error("Image service did not return an image.");
          audit("image", (isGuest ? "guest: " : "") + prompt + " [pollinations]");
          return json(res, 200, { image: `data:${type};base64,${buf.toString("base64")}`, guest: isGuest, provider: "pollinations" });
        } catch (e) { errors.push(e.message); }
        if (openaiConfigured()) {
          try {
            const size = w === h ? "1024x1024" : w > h ? "1536x1024" : "1024x1536";
            const out = await openaiImage({ prompt, size });
            const img = out.images[0];
            if (img?.dataUrl) { audit("image", (isGuest ? "guest: " : "") + prompt + " [openai]"); return json(res, 200, { image: img.dataUrl, guest: isGuest, provider: "openai", model: out.model }); }
          } catch (e) { errors.push(e.message); }
        }
        return json(res, 502, { error: "Image creation failed right now. " + (errors[0] || "Try again in a minute."), code: "image_provider_failed" });
      } finally { imageInFlight.byIp.delete(ipKey); imageInFlight.total--; }
    }
    /* ---- 🚀 Launch: feedback, beacon, admin analytics/toggle ---- */
    if (p === "/api/feedback" && req.method === "POST") {
      if (rateLimited(req, "feedback", 5, 10 * 60000)) return abuse429(res, 600, "🛡️ Feedback rate limit — wait a few minutes. Thanks for writing in!");
      const body = await readJson(req, 10000);
      if (body.website) return json(res, 200, { ok: true }); /* honeypot: silently drop bots */
      const raw = String(body.text || body.message || "");
      const text = cleanUserText(raw, 1000);
      if (!text) return json(res, 400, { error: "Write a little feedback first." });
      if (looksSpammy(raw)) { noteAbuse(req, "feedback_spam"); return json(res, 400, { error: "🛡️ That looked like spam and was not sent." }); }
      const store = readStore("feedback.json", { items: [] });
      store.items = Array.isArray(store.items) ? store.items : [];
      store.items.unshift({ id: id(), text, name: cleanUserText(body.name || "", 40), page: clip(String(body.page || "").replace(/[^a-z0-9/_#-]/gi, ""), 80), guest: isGuest, at: new Date().toISOString() });
      store.items = store.items.slice(0, 200);
      writeStore("feedback.json", store);
      return json(res, 200, { ok: true, note: "Thanks! Murali reads feedback in Tools → Launch." });
    }
    if (p === "/api/launch/beacon" && req.method === "POST") {
      if (rateLimited(req, "beacon", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
      const body = await readJson(req, 5000).catch(() => ({}));
      const feature = clip(String(body.feature || "").toLowerCase().replace(/[^a-z0-9_-]/g, ""), 40);
      if (feature) noteAnalytics((a) => { a.features[feature] = (a.features[feature] || 0) + 1; });
      return json(res, 200, { ok: true });
    }
    if (p === "/api/admin/analytics" && req.method === "GET") {
      if (!requireAdmin()) return;
      const a = analyticsStore(); const today = dayKey();
      const fb = readStore("feedback.json", { items: [] });
      return json(res, 200, {
        guestMode: guestMode.enabled, guestModeSource: guestMode.source,
        visits: a.visits, uniqueToday: (a.uniques[today] || []).length,
        uniqueVisitorDays: Object.values(a.uniques).reduce((n, v) => n + (v || []).length, 0),
        guestSearches: a.guestSearches, aiCalls: a.aiCalls, guestAiCalls: a.guestAiCalls,
        topFeatures: Object.entries(a.features).sort((x, y) => y[1] - x[1]).slice(0, 15).map(([feature, count]) => ({ feature, count })),
        refs: a.refs, inviteVisits: a.refs.invite || 0,
        days: Object.entries(a.days).sort().slice(-14).map(([day, v]) => ({ day, ...v })),
        feedbackCount: Array.isArray(fb.items) ? fb.items.length : 0,
        note: "Aggregate only: counts + hashed-IP-per-day uniques. No tracking cookies, no raw IPs, no search/AI text. Free-host storage can reset on restart.",
      });
    }
    if (p === "/api/admin/feedback" && req.method === "GET") {
      if (!requireAdmin()) return;
      const fb = readStore("feedback.json", { items: [] });
      return json(res, 200, { items: Array.isArray(fb.items) ? fb.items.slice(0, 100) : [] });
    }
    if (p === "/api/admin/guest-mode" && req.method === "GET") {
      if (!requireAdmin()) return;
      return json(res, 200, { guestMode: guestMode.enabled, enabled: guestMode.enabled, source: guestMode.source, envOverride: guestMode.source === "env" });
    }
    if (p === "/api/admin/guest-mode" && req.method === "POST") {
      if (!requireAdmin()) return;
      const body = await readJson(req, 5000);
      const enabled = true; /* open entry is permanent: no site-password gate to re-enable */
      writeStore("settings.json", { ...settingsStore(), guestMode: enabled, guestModeUpdatedAt: new Date().toISOString() });
      audit("guest_mode", enabled ? "on" : "off");
      const now = guestModeState();
      return json(res, 200, { ok: true, guestMode: now.enabled, enabled: now.enabled, source: now.source, envOverride: now.source === "env",
        note: "Open entry is always on: guests enter Nexus directly with no site password. Optional sign-in adds a name + model picker. Admin/companion stay gated." });
    }


    if (p === "/api/geocode" && req.method === "GET") {
      if (rateLimited(req, isGuest ? "guest-geocode" : "geocode", isGuest ? 60 : 120, 60000)) return json(res, 429, { error: "Slow down a little." });
      const q = clip(u.searchParams.get("q") || "", 160).trim();
      if (!q) return json(res, 400, { error: "Missing q." });
      const hit = geocodeCache.get(q.toLowerCase());
      if (hit && Date.now() - hit.at < 24 * 60 * 60 * 1000) return json(res, 200, hit.data);
      const osmUrl = "https://www.openstreetmap.org/search?query=" + encodeURIComponent(q);
      /* Worldwide place search: Nominatim first (best names + bounding
         boxes, so "Canada" fits the whole country), Photon and
         Open-Meteo as fallbacks, then a built-in country table so a
         country search works even if every upstream is down. Only
         successful lookups are cached -- a transient failure must
         never pin "not found" for a day. */
      const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
      const COUNTRIES = {
        canada:[56.13,-106.35,[41.68,83.34,-141,-52.32]], "united states":[39.83,-98.58,[18.9,71.4,-179.1,-66.9]],
        usa:[39.83,-98.58,[18.9,71.4,-179.1,-66.9]], mexico:[23.63,-102.55,[14.53,32.72,-118.4,-86.7]],
        brazil:[-14.24,-51.93,[-33.75,5.27,-73.99,-34.79]], argentina:[-38.42,-63.62,[-55.06,-21.78,-73.56,-53.64]],
        chile:[-35.68,-71.54,[-55.98,-17.5,-75.65,-66.42]], peru:[-9.19,-75.02,[-18.35,-0.04,-81.33,-68.65]],
        colombia:[4.57,-74.3,[-4.23,13.39,-79.02,-66.87]], "united kingdom":[55.38,-3.44,[49.96,60.86,-8.62,1.76]],
        england:[52.36,-1.17,[49.96,55.81,-6.42,1.76]], france:[46.6,2.5,[41.33,51.09,-5.14,9.56]],
        germany:[51.17,10.45,[47.27,55.06,5.87,15.04]], spain:[40.46,-3.75,[35.94,43.79,-9.3,3.32]],
        italy:[42.83,12.83,[35.49,47.09,6.63,18.52]], portugal:[39.56,-7.85,[36.96,42.15,-9.53,-6.19]],
        netherlands:[52.13,5.29,[50.75,53.56,3.36,7.23]], ireland:[53.41,-8.24,[51.45,55.38,-10.48,-6.03]],
        norway:[60.47,8.47,[57.96,71.18,4.64,31.17]], sweden:[60.13,18.64,[55.34,69.06,11.11,24.17]],
        finland:[61.92,25.75,[59.81,70.09,20.65,31.59]], denmark:[56.26,9.5,[54.56,57.75,8.07,12.69]],
        poland:[51.92,19.15,[49,54.84,14.12,24.15]], ukraine:[48.38,31.17,[44.39,52.38,22.14,40.23]],
        russia:[61.52,105.32,[41.19,81.86,19.64,180]], turkey:[38.96,35.24,[35.81,42.11,25.66,44.79]],
        egypt:[26.82,30.8,[22,31.67,24.7,36.9]], nigeria:[9.08,8.68,[4.24,13.89,2.69,14.68]],
        kenya:[-0.02,37.91,[-4.68,5.62,33.91,41.91]], "south africa":[-30.56,22.94,[-34.84,-22.13,16.45,32.95]],
        morocco:[31.79,-7.09,[27.66,35.92,-13.17,-0.99]], india:[21.13,78.38,[6.75,35.5,68.16,97.4]],
        pakistan:[30.38,69.35,[23.63,37.08,60.87,77.84]], bangladesh:[23.68,90.36,[20.74,26.63,88.03,92.67]],
        china:[35.86,104.2,[18.16,53.56,73.5,134.77]], japan:[36.2,138.25,[30.99,45.52,129.41,145.82]],
        "south korea":[36.5,127.87,[33.11,38.61,126.11,129.59]], korea:[36.5,127.87,[33.11,38.61,126.11,129.59]],
        thailand:[15.87,100.99,[5.61,20.46,97.34,105.64]], vietnam:[14.06,108.28,[8.56,23.39,102.14,109.46]],
        indonesia:[-2.22,118.02,[-11,5.91,95.01,141.02]], philippines:[12.88,121.77,[4.59,21.12,116.95,126.6]],
        malaysia:[4.21,101.98,[0.86,7.36,99.64,119.27]], singapore:[1.35,103.82,[1.23,1.47,103.6,104.04]],
        australia:[-25.27,133.78,[-43.64,-10.69,112.92,153.64]], "new zealand":[-40.9,174.89,[-47.29,-34.45,166.51,178.52]],
        iran:[32.43,53.69,[25.06,39.78,44.03,63.32]], iraq:[33.22,43.68,[29.06,37.38,38.79,48.57]],
        "saudi arabia":[23.89,45.08,[16.38,32.15,34.57,55.67]], israel:[31.05,34.85,[29.5,33.33,34.27,35.9]],
        greece:[39.07,21.82,[34.8,41.75,19.37,29.65]], iceland:[65,-18.57,[63.39,66.56,-24.55,-13.5]]
      };
      const finish = (results, source) => {
        const clean = (results || []).filter((r) => r && isFinite(r.lat) && isFinite(r.lon) &&
          Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180).slice(0, 5);
        if (!clean.length) return null;
        const top = clean[0];
        const builtinTop = COUNTRIES[norm(q)];
        if (builtinTop && top.type === "country") {
          top.lat = builtinTop[0]; top.lon = builtinTop[1]; top.bbox = builtinTop[2];
        }
        const data = { found: true, name: top.name, lat: top.lat, lon: top.lon,
          bbox: top.bbox || null, type: top.type || "", source, results: clean, osmUrl };
        if (geocodeCache.size > 300) geocodeCache.clear();
        geocodeCache.set(q.toLowerCase(), { at: Date.now(), data });
        return json(res, 200, data);
      };
      try {
        const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=" + encodeURIComponent(q);
        const r = await fetch(url, { headers: { "User-Agent": "NexusSearch/2.0 (guest maps tab; contact via site)", "Accept-Language": "en" },
          signal: AbortSignal.timeout(8000) });
        const rows = r.ok ? await r.json().catch(() => []) : [];
        if (Array.isArray(rows) && rows.length) {
          const scored = rows.map((row) => {
            let score = Number(row.importance) || 0;
            if (norm(row.name) === norm(q)) score += 2;
            if (row.addresstype === "country") score += 1;
            return { score, name: clip(row.display_name || row.name || q, 240),
              lat: Number(row.lat), lon: Number(row.lon),
              bbox: Array.isArray(row.boundingbox) ? row.boundingbox.map(Number) : null,
              type: row.addresstype || row.type || "" };
          }).sort((a, b) => b.score - a.score);
          const done = finish(scored, "nominatim");
          if (done) return done;
        }
      } catch {}
      try {
        const r = await fetch("https://photon.komoot.io/api/?limit=5&q=" + encodeURIComponent(q),
          { headers: { "User-Agent": "NexusSearch/2.0 (guest maps tab; contact via site)" }, signal: AbortSignal.timeout(8000) });
        const d = r.ok ? await r.json().catch(() => null) : null;
        const feats = d && Array.isArray(d.features) ? d.features : [];
        if (feats.length) {
          const scored = feats.map((f) => {
            const p = f.properties || {}, c = (f.geometry || {}).coordinates || [];
            const parts = [p.name, p.city, p.state, p.country].filter(Boolean);
            let score = 0;
            if (norm(p.name) === norm(q)) score += 2;
            if (p.type === "country" || p.osm_value === "country") score += 1;
            return { score, name: clip([...new Set(parts)].join(", ") || q, 240),
              lat: Number(c[1]), lon: Number(c[0]),
              bbox: Array.isArray(p.extent) ? [p.extent[3], p.extent[1], p.extent[0], p.extent[2]].map(Number) : null,
              type: p.type || p.osm_value || "" };
          }).sort((a, b) => b.score - a.score);
          const done = finish(scored, "photon");
          if (done) return done;
        }
      } catch {}
      try {
        const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=" + encodeURIComponent(q),
          { signal: AbortSignal.timeout(8000) });
        const d = r.ok ? await r.json().catch(() => null) : null;
        const rows = d && Array.isArray(d.results) ? d.results : [];
        if (rows.length) {
          const done = finish(rows.map((row) => ({
            name: clip([row.name, row.admin1, row.country].filter(Boolean).join(", "), 240),
            lat: Number(row.latitude), lon: Number(row.longitude), bbox: null, type: "place"
          })), "open-meteo");
          if (done) return done;
        }
      } catch {}
      const builtin = COUNTRIES[norm(q)];
      if (builtin) {
        const done = finish([{ name: q.replace(/\b\w/g, (c) => c.toUpperCase()),
          lat: builtin[0], lon: builtin[1], bbox: builtin[2], type: "country" }], "builtin");
        if (done) return done;
      }
      return json(res, 200, { found: false, osmUrl });
    }
    if (p === "/api/search" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-search" : "search", isGuest ? 20 : 60, 60000)) return json(res, 429, { error: "Slow down a little." });
      const body = await readJson(req, 20000);
      const q = clip(body.q || "", 300).trim();
      if (!q) return json(res, 400, { error: "Type a search." });
      if (isGuest) noteAnalytics((a, day) => { a.guestSearches++; day.guestSearches++; });
      const results = await search(q, SEARCH_TYPES[body.type] ? body.type : "web", body.page || 1);
      return json(res, 200, { results, index: { ...searchIndexStatus(), matched: results.filter((r) => r.indexed).length } });
    }
    if (p === "/api/search-index/status" && req.method === "GET") return json(res, 200, searchIndexStatus());
    if (p === "/api/search-index/crawl" && req.method === "POST") {
      if (!requireAdmin()) return;
      const body = await readJson(req, 20000).catch(() => ({}));
      const seeds = Array.isArray(body.seeds) ? body.seeds.slice(0, 12) : undefined;
      try { return json(res, 200, await crawlNexusIndex({ seeds, maxPages: Math.min(120, Math.max(1, Number(body.maxPages) || 60)) })); }
      catch (err) { return json(res, 502, { error: NexusEmbed.friendlyError(err) }); }
    }
    if (p === "/api/reader" && req.method === "GET") {
      if (rateLimited(req, isGuest ? "guest-reader" : "reader", isGuest ? 30 : 90, 60000)) return json(res, 429, { error: "Slow down a little." });
      const target = clip(u.searchParams.get("url") || "", 2000).trim();
      if (!target) return json(res, 400, { error: "Missing url." });
      try { return json(res, 200, await readerFor(target)); }
      catch (err) { return json(res, err.status || 502, { error: NexusEmbed.friendlyError(err), framable: false, reader: null }); }
    }
    if (p === "/api/suggest" && req.method === "GET") {
      if (rateLimited(req, isGuest ? "guest-suggest" : "suggest", isGuest ? 120 : 240, 60000)) return json(res, 200, { suggestions: [] });
      const q = clip(u.searchParams.get("q") || "", 120).trim();
      if (q.length < 2) return json(res, 200, { suggestions: [] });
      return json(res, 200, { suggestions: await searchSuggestions(q) });
    }
    if (p === "/api/suggest-opensearch" && req.method === "GET") {
      const q = clip(u.searchParams.get("q") || "", 120).trim();
      if (rateLimited(req, isGuest ? "guest-suggest" : "suggest", isGuest ? 120 : 240, 60000)) return json(res, 200, [q, []]);
      return json(res, 200, [q, q.length >= 2 ? await searchSuggestions(q) : []]);
    }
    if (p === "/api/status" && req.method === "GET") {
      const uptimeSeconds = Math.floor((Date.now() - STARTED) / 1000);
      if (isGuest) return json(res, 200, { ok: true, app: "Nexus 2.0", uptimeSec: uptimeSeconds, uptimeSeconds, guest: true, guestMode: true });
      /* host/node are admin-only detail (merged from the old shadowed
         second /api/status handler behind the admin gate). */
      return json(res, 200, { ok: true, app: "Nexus 2.0", uptimeSec: uptimeSeconds, uptimeSeconds, rooms: rooms.size, features: features(),
        ...(adminOf(req) ? { host: process.env.RENDER ? "Render" : (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) ? "Railway" : "Local/other", node: process.version } : {}) });
    }
    if (p === "/api/rooms" && req.method === "POST") {
      if (rateLimited(req, "rooms", 30, 60000)) return json(res, 429, { error: "Slow down a little." });
      const body = await readJson(req, 10000);
      const code = roomCode();
      rooms.set(code, { name: clip(body.name || "Search room", 60), created: Date.now(), messages: [], links: [] });
      if (rooms.size > 200) rooms.delete(rooms.keys().next().value);
      return json(res, 200, { code, name: rooms.get(code).name });
    }
    const roomMatch = p.match(/^\/api\/rooms\/([A-Z0-9]{6})(\/messages|\/links)?$/);
    if (roomMatch) {
      const room = rooms.get(roomMatch[1]);
      if (!room) return json(res, 404, { error: "Room not found (rooms reset when the server restarts)." });
      if (!roomMatch[2] && req.method === "GET") return json(res, 200, { code: roomMatch[1], name: room.name, messages: room.messages.slice(-100), links: room.links.slice(-100) });
      if (roomMatch[2] === "/messages" && req.method === "POST") {
        if (rateLimited(req, "roommsg", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
        const body = await readJson(req, 10000);
        const text = cleanUserText(body.text || "", 500);
        if (!text) return json(res, 400, { error: "Type a message." });
        if (looksSpammy(String(body.text || ""))) { noteAbuse(req, "room_spam"); return json(res, 400, { error: "🛡️ That message looked like spam and was not posted." }); }
        room.messages.push({ name: cleanUserText(body.name || session?.name || "Member", 40), text, at: Date.now() });
        room.messages = room.messages.slice(-200);
        return json(res, 200, { ok: true });
      }
      if (roomMatch[2] === "/links" && req.method === "POST") {
        if (rateLimited(req, "roomlink", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
        const body = await readJson(req, 10000);
        const url = clip(body.url || "", 1000).trim();
        if (!/^https?:\/\//i.test(url)) return json(res, 400, { error: "Link must start with http:// or https://" });
        room.links.push({ name: clip(body.name || session?.name || "Member", 40), url, title: clip(body.title || url, 160), at: Date.now() });
        room.links = room.links.slice(-200);
        return json(res, 200, { ok: true });
      }
    }
    if (p === "/api/ai/transcribe" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-ai-transcribe" : "ai-transcribe", isGuest ? 10 : 30, 60000)) return json(res, 429, { error: "Voice rate limit. Wait a minute." });
      const body = await readJson(req, 8 * 1024 * 1024);
      try { return json(res, 200, await transcribeAudio({ audio: body.audio, mime: clip(body.mime || "audio/webm", 80) })); }
      catch (e) { return json(res, e.status || 502, { error: e.message || "Voice transcription failed." }); }
    }
    if (p === "/api/ai/speech" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-ai-speech" : "ai-speech", isGuest ? 10 : 30, 60000)) return json(res, 429, { error: "Voice rate limit. Wait a minute." });
      const body = await readJson(req, 30000);
      const input = clip(body.input || body.text || "", 2000).trim();
      if (!input) return json(res, 400, { error: "Type text to speak." });
      const errors = [];
      if (geminiConfigured()) { try { return json(res, 200, await geminiSpeech({ input })); } catch (e) { errors.push(e.message); } }
      if (openaiConfigured()) { try { return json(res, 200, await openaiSpeech({ input })); } catch (e) { errors.push(e.message); } }
      return json(res, errors.length ? 502 : 503, { error: errors[0] || "Voice speech is not configured." });
    }
    if (p === "/api/ai" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-ai" : "ai", isGuest ? 10 : 40, 60000)) return json(res, 429, { error: "AI rate limit. Wait a minute." });
      const body = await readJson(req, 200000);
      const rich = !isGuest && ((Array.isArray(body.tools) && body.tools.length) || /^muse:/.test(String(body.model || "")));
      const messages = rich ? cleanRichMessages(body.messages) : cleanMessages(body.messages);
      if (!messages.length) return json(res, 400, { error: "Type a message." });
      noteAnalytics((a, day) => { a.aiCalls++; day.aiCalls++; if (isGuest) a.guestAiCalls++; });
      return aiStream(req, res, messages, { guest: isGuest, persona: clip(body.persona || "", 30), liveSearch: !!body.live_search, memory: Array.isArray(body.memory) ? body.memory.filter((x) => typeof x === "string").slice(0, 40) : [], instructions: clip(body.instructions || "", 2000), task: clip(body.task || "", 20), intelligence: isGuest ? "normal" : clip(body.intelligence || "auto", 10), model: isGuest ? undefined : clip(body.model || "", 120) || undefined, tools: isGuest ? undefined : body.tools, toolChoice: body.tool_choice ?? body.toolChoice, temperature: body.temperature });
    }

    if (p === "/api/stocks" && req.method === "GET") {
      if (rateLimited(req, isGuest ? "guest-stocks" : "stocks", isGuest ? 30 : 60, 60000)) return json(res, 429, { error: "Stocks rate limit." });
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
      if (rateLimited(req, isGuest ? "guest-weather" : "weather", isGuest ? 30 : 60, 60000)) return json(res, 429, { error: "Weather rate limit." });
      const latRaw = u.searchParams.get("lat"), lonRaw = u.searchParams.get("lon");
      let lat = latRaw === null ? NaN : Number(latRaw), lon = lonRaw === null ? NaN : Number(lonRaw), place = clip(u.searchParams.get("q") || "", 80);
      try {
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
          if (!place) return json(res, 400, { error: "Type a city." });
          const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1`, { signal: AbortSignal.timeout(12000) })).json();
          const hit = g.results?.[0];
          if (!hit) return json(res, 404, { error: "City not found." });
          lat = hit.latitude; lon = hit.longitude; place = [hit.name, hit.admin1, hit.country].filter(Boolean).join(", ");
        }
        const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=auto&forecast_days=7`, { signal: AbortSignal.timeout(12000) })).json();
        if (!w.error && w.current) {
          const WCODE = {0:"Clear sky",1:"Mainly clear",2:"Partly cloudy",3:"Overcast",45:"Fog",48:"Fog",51:"Light drizzle",53:"Drizzle",55:"Drizzle",61:"Light rain",63:"Rain",65:"Heavy rain",71:"Light snow",73:"Snow",75:"Heavy snow",80:"Rain showers",81:"Rain showers",82:"Violent showers",95:"Thunderstorm",96:"Thunderstorm with hail",99:"Thunderstorm with hail"};
          const toF = (c) => c == null || !Number.isFinite(Number(c)) ? null : Number(c) * 9 / 5 + 32;
          const nowIdx = Math.max(0, (w.hourly?.time || []).findIndex((t) => t >= (w.current.time || "")));
          return json(res, 200, {
            place: place || `${lat},${lon}`, current: w.current, daily: w.daily,
            temp: toF(w.current.temperature_2m), feelsLike: toF(w.current.apparent_temperature),
            condition: WCODE[w.current.weather_code] || "Weather",
            humidity: w.current.relative_humidity_2m,
            wind: w.current.wind_speed_10m != null ? Math.round(w.current.wind_speed_10m * 0.621) + " mph" : null,
            uv: w.daily?.uv_index_max?.[0] != null ? Math.round(w.daily.uv_index_max[0]) : null,
            hourly: (w.hourly?.time || []).slice(nowIdx, nowIdx + 12).map((t, i) => ({
              time: String(t).slice(11, 16), temp: toF(w.hourly.temperature_2m[nowIdx + i]),
              condition: WCODE[w.hourly.weather_code[nowIdx + i]] || "", precip: w.hourly.precipitation_probability?.[nowIdx + i]
            })),
            dailyList: (w.daily?.time || []).map((t, i) => ({
              date: t, condition: WCODE[w.daily.weather_code?.[i]] || "",
              high: toF(w.daily.temperature_2m_max[i]), low: toF(w.daily.temperature_2m_min[i]),
              precip: w.daily.precipitation_probability_max?.[i]
            }))
          });
        }
        const t = await (await fetch(`https://wttr.in/${encodeURIComponent(place || lat + "," + lon)}?format=j1`, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Nexus/2.0" } })).json();
        const cur = t.current_condition?.[0];
        if (!cur) return json(res, 502, { error: "Weather service limit reached. Try again later." });
        const area = t.nearest_area?.[0];
        return json(res, 200, {
          temp: Number(cur.temp_F), feelsLike: Number(cur.FeelsLikeF),
          condition: cur.weatherDesc?.[0]?.value || "Weather", humidity: Number(cur.humidity),
          wind: cur.windspeedMiles ? cur.windspeedMiles + " mph" : null, hourly: [],
          dailyList: (t.weather || []).map((d) => ({ date: d.date, condition: d.hourly?.[4]?.weatherDesc?.[0]?.value || "",
            high: Number(d.maxtempF), low: Number(d.mintempF),
            precip: Math.max(...(d.hourly || []).map((h) => Number(h.chanceofrain) || 0), 0) })),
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
      catch (e) { return json(res, 400, { error: NexusEmbed.friendlyError(e) }); }
      const fwdHeaders = {};
      if (body.headers && typeof body.headers === "object") {
        for (const [k, v] of Object.entries(body.headers).slice(0, 20)) {
          if (!/^(host|cookie|authorization|content-length|connection)$/i.test(k)) fwdHeaders[clip(k, 80)] = clip(String(v), 500);
        }
      }
      const started = Date.now();
      try {
        let r = null, curMethod = method, curBody = method === "GET" ? undefined : clip(body.body || "", 100000) || undefined, curUrl = target;
        for (let hop = 0; hop <= 5; hop++) {
          curUrl = await assertPublicUrl(curUrl.toString()); // re-check every redirect hop (SSRF)
          r = await fetch(curUrl, { method: curMethod, headers: fwdHeaders, body: curBody, redirect: "manual", signal: AbortSignal.timeout(20000) });
          if (![301, 302, 303, 307, 308].includes(r.status)) break;
          const loc = r.headers.get("location");
          if (!loc || hop === 5) break;
          curUrl = new URL(loc, curUrl);
          if ([301, 302, 303].includes(r.status) && curMethod !== "GET") { curMethod = "GET"; curBody = undefined; }
        }
        let text = "";
        if (r.body) { const rd = r.body.getReader(), dec = new TextDecoder(); let n = 0;
          for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; text += dec.decode(value, { stream: true }); if (n > 300000) { try { await rd.cancel(); } catch {} break; } }
          text = clip(text, 300000);
        }
        const respHeaders = {}; r.headers.forEach((v, k) => { if (!/set-cookie/i.test(k)) respHeaders[k] = v; });
        audit("proxy", method + " " + target.hostname);
        return json(res, 200, { status: r.status, headers: respHeaders, body: text, elapsedMs: Date.now() - started, finalUrl: curUrl.toString() });
      } catch (e) { return json(res, 502, { error: NexusEmbed.friendlyError(e), elapsedMs: Date.now() - started }); }
    }

    /* ---- Edge OS: agent, twin memory, suggestions, API keys (session) ---- */
    if (p === "/api/agent" && req.method === "POST") {
      if (rateLimited(req, "agent", 10, 60000)) return json(res, 429, { error: "Agent rate limit. Wait a minute." });
      const body = await readJson(req, 20000);
      const goal = clip(body.goal || "", 1000).trim();
      if (!goal) return json(res, 400, { error: "Give the agent a goal." });
      return runAgent(req, res, goal);
    }
    if (p === "/api/thoughtmap" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-thoughtmap" : "thoughtmap", isGuest ? 6 : 12, 60000)) return json(res, 429, { error: "Thought-Map rate limit. Wait a minute." });
      const body = await readJson(req, 10000);
      const topic = clip(body.topic || "", 120).trim();
      if (!topic) return json(res, 400, { error: "Type a topic first." });
      const expandFrom = clip(body.expandFrom || "", 120).trim() || null;
      return json(res, 200, await buildThoughtMap(topic, expandFrom));
    }
    /* ---- Flagship pack endpoints ---- */
    if (p === "/api/flagship/ai-json" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-flagship-ai" : "flagship-ai", isGuest ? 10 : 30, 60000)) return json(res, 429, { error: "AI rate limit. Wait a minute." });
      const body = await readJson(req, 60000);
      const user = clip(body.user || "", 8000).trim();
      if (!user) return json(res, 400, { error: "Type something first." });
      let messages = [
        { role: "system", content: clip(body.system || SYSTEM, 4000) },
        { role: "user", content: user },
      ];
      if (adminOf(req)) messages = memoryContext(messages, []); /* owner memory: admin only, never guests/optional accounts */
      const live = await withLiveContext(messages, !!body.liveSearch);
      const maxTokens = Math.min(6000, Math.max(100, Number(body.maxTokens) || 900));
      noteAnalytics((a, day) => { a.aiCalls++; day.aiCalls++; if (isGuest) a.guestAiCalls++; });
      try {
        const out = await aiRouted(live.messages, { task: clip(body.task || "standard", 20), maxTokens });
        return json(res, 200, { text: out.text, model: out.model, sources: live.sources, finishReason: out.finishReason || null, maxTokens });
      } catch (e) { return json(res, e.status || 502, { error: e.status === 503 ? e.message : "Nexus AI is temporarily unavailable. Please try again." }); }
    }
    if (p === "/api/flagship/resonance" && req.method === "GET") return json(res, 200, flagshipResonance(isGuest));
    if (p === "/api/flagship/wayback" && req.method === "GET") {
      if (rateLimited(req, "wayback", 40, 60000)) return json(res, 429, { error: "Slow down a little." });
      try { return json(res, 200, await flagshipWayback(u.searchParams.get("url"), u.searchParams.get("year"))); }
      catch (e) { return json(res, e.status || 502, { error: e.message || "Wayback lookup failed." }); }
    }
    if (p === "/api/flagship/wiki" && req.method === "GET") {
      if (rateLimited(req, "wiki", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
      try { return json(res, 200, await flagshipWiki(u.searchParams.get("q"))); }
      catch (e) { return json(res, e.status || 502, { error: e.message || "Wikipedia lookup failed.", searchUrl: e.searchUrl || null }); }
    }
    if (p === "/api/flagship/geo" && req.method === "GET") {
      if (rateLimited(req, "geo", 60, 60000)) return json(res, 429, { error: "Slow down a little." });
      try { return json(res, 200, await flagshipGeo(u.searchParams.get("q"))); }
      catch (e) { return json(res, e.status || 502, { error: e.message || "Place lookup failed." }); }
    }
    if (p === "/api/flagship/presence" && req.method === "POST") {
      if (rateLimited(req, "presence", 120, 60000)) return json(res, 429, { error: "Slow down a little." });
      const body = await readJson(req, 10000);
      const topic = fsTopic(body.topic); const sparkId = clip(body.sparkId || "", 40);
      if (!topic || !sparkId) return json(res, 400, { error: "Topic and spark id required." });
      if (!flagshipPresence.has(topic)) {
        if (flagshipPresence.size > 300) flagshipPresence.delete(flagshipPresence.keys().next().value);
        flagshipPresence.set(topic, new Map());
      }
      flagshipPresence.get(topic).set(sparkId, { at: Date.now() });
      const discovery = cleanUserText(body.discovery, 200);
      if (discovery) {
        const list = flagshipDiscoveries.get(topic) || [];
        list.unshift({ text: discovery, at: Date.now() });
        flagshipDiscoveries.set(topic, list.slice(0, 50));
      }
      return json(res, 200, { ok: true, count: fsPrunePresence(topic) });
    }
    if (p === "/api/flagship/presence" && req.method === "GET") {
      const topic = fsTopic(u.searchParams.get("topic"));
      if (!topic) return json(res, 400, { error: "Topic required." });
      const count = fsPrunePresence(topic);
      const room = flagshipPresence.get(topic);
      const sparks = room ? [...room.entries()].slice(0, 60).map(([sid, v]) => ({ id: sid, ageSec: Math.round((Date.now() - v.at) / 1000) })) : [];
      return json(res, 200, { topic, count, sparks, discoveries: (flagshipDiscoveries.get(topic) || []).slice(0, 30) });
    }
    if (p === "/api/flagship/ghost" && req.method === "GET") {
      const topic = fsTopic(u.searchParams.get("topic"));
      if (!topic) return json(res, 400, { error: "Topic required." });
      const notes = flagshipGhost.get(topic) || [];
      return json(res, 200, { topic, notes: notes.slice(0, 100), count: notes.length });
    }
    if (p === "/api/flagship/ghost" && req.method === "POST") {
      if (rateLimited(req, isGuest ? "guest-ghost" : "ghost", isGuest ? 6 : 20, 60000)) return json(res, 429, { error: "Slow down a little — one echo at a time." });
      const body = await readJson(req, 10000);
      const topic = fsTopic(body.topic);
      const note = cleanUserText(body.note, 140);
      if (!topic || !note) return json(res, 400, { error: "Topic and a short note required." });
      if (looksSpammy(String(body.note || ""))) { noteAbuse(req, "ghost_spam"); return json(res, 400, { error: "🛡️ That note looked like spam and was not posted." }); }
      const trailRaw = Array.isArray(body.trail) ? body.trail : String(body.trail || "").split(/[·|;,]/);
      const trail = trailRaw.slice(0, 6).map((t) => cleanUserText(t, 80)).filter(Boolean);
      if (!flagshipGhost.has(topic)) {
        if (flagshipGhost.size > 300) flagshipGhost.delete(flagshipGhost.keys().next().value);
        flagshipGhost.set(topic, []);
      }
      const list = flagshipGhost.get(topic);
      list.unshift({ note, trail, at: Date.now() });
      flagshipGhost.set(topic, list.slice(0, 200));
      return json(res, 200, { ok: true, count: flagshipGhost.get(topic).length });
    }
    if (p === "/api/flagship/ghost/report" && req.method === "POST") {
      if (rateLimited(req, "ghost-report", 30, 60000)) return abuse429(res, 60);
      const body = await readJson(req, 10000);
      const topic = fsTopic(body.topic); const note = clip(body.note || "", 140);
      const list = flagshipGhost.get(topic) || [];
      const idx = list.findIndex((n) => n.note === note);
      if (idx >= 0) { list[idx].reports = (list[idx].reports || 0) + 1; if (list[idx].reports >= 3) list.splice(idx, 1); flagshipGhost.set(topic, list); }
      noteAbuse(req, "ghost_report");
      return json(res, 200, { ok: true, hidden: idx >= 0 && !(flagshipGhost.get(topic) || []).some((n) => n.note === note) });
    }
    if (p === "/api/memory" && req.method === "GET") { if (!requireAdmin()) return; return json(res, 200, { items: memoryStore().items, kinds: MEMORY_KINDS, note: "Server storage can reset when the free host restarts; your browser keeps a mirror." }); }
    if (p === "/api/memory/add" && req.method === "POST") { if (!requireAdmin()) return;
      const body = await readJson(req, 20000);
      const item = addMemoryItem(clip(body.kind || "fact", 20), body.text);
      if (!item) return json(res, 400, { error: "Type a memory first." });
      audit("memory_add", item.kind);
      return json(res, 200, { item, items: memoryStore().items });
    }
    if (p === "/api/memory/update" && req.method === "POST") { if (!requireAdmin()) return;
      const body = await readJson(req, 20000);
      const d = memoryStore(); const item = d.items.find((x) => x.id === body.id);
      if (!item) return json(res, 404, { error: "Not found." });
      if (body.text) item.text = clip(String(body.text).trim(), 500);
      if (MEMORY_KINDS.includes(body.kind)) item.kind = body.kind;
      saveMemory(d);
      return json(res, 200, { item, items: d.items });
    }
    if (p === "/api/memory/delete" && req.method === "POST") { if (!requireAdmin()) return;
      const body = await readJson(req, 20000);
      const d = memoryStore(); d.items = d.items.filter((x) => x.id !== body.id); saveMemory(d);
      return json(res, 200, { items: d.items });
    }
    if (p === "/api/memory/sync" && req.method === "POST") { if (!requireAdmin()) return;
      const body = await readJson(req, 100000);
      for (const t of (Array.isArray(body.items) ? body.items : []).slice(0, 100)) addMemoryItem("fact", t);
      return json(res, 200, { items: memoryStore().items });
    }
    if (p === "/api/suggestions" && req.method === "GET") {
      if (isGuest || !adminOf(req)) return json(res, 200, { guest: true, memoryCount: 0, suggestions: [
        { icon: "🚀", title: "Try the 12 Flagship features", detail: "Micro-apps, debate colliders, time-travel search.", action: { type: "link", url: "/flagship" } },
        { icon: "🪐", title: "Play in the Playground", detail: "Gravity Well and 9 more interactive actions.", action: { type: "link", url: "/playground" } },
        { icon: "🦋", title: "Bend a timeline", detail: "Reality simulator — what-if butterfly effects.", action: { type: "link", url: "/reality" } },
        { icon: "🎁", title: "Everything free in the Store", detail: "Feature packs, themes and games. No payment, ever.", action: { type: "link", url: "/store" } },
        { icon: "❓", title: "Why Nexus?", detail: "See what makes Nexus different.", action: { type: "link", url: "/why" } },
      ] });
      return json(res, 200, { suggestions: buildSuggestions(), memoryCount: memoryStore().items.length });
    }
    if (p === "/api/keys" && req.method === "GET") { if (!requireAdmin()) return; return json(res, 200, { keys: keysStore().keys.map(publicKeyView), tiers: API_TIERS }); }
    if (p === "/api/keys" && req.method === "POST") {
      if (rateLimited(req, "keys", 300, 60000)) return abuse429(res, 60, "🛡️ Burst guard on key creation (300/min). Keys themselves are unlimited and free.");
      const body = await readJson(req, 10000);
      const d = keysStore();
      /* unlimited keys — no cap */
      const secret = "nxk_" + crypto.randomBytes(24).toString("base64url");
      const salt = crypto.randomBytes(12).toString("hex");
      const rec = { id: id(), name: clip(body.name || "My key", 60), prefix: secret.slice(0, 12) + "…", salt, hash: hashKey(salt, secret), tier: "unlimited", createdAt: new Date().toISOString(), lastUsedAt: null, usage: { day: "", count: 0, total: 0, tokens: 0 } };
      d.keys.unshift(rec); saveKeys(d);
      audit("apikey_create", rec.name);
      return json(res, 200, { key: secret, record: publicKeyView(rec), warning: "Copy this key now — it is shown once and stored hashed." });
    }
    if (p === "/api/keys/restock" && req.method === "POST") { if (!requireAdmin()) return;
      /* 🔄 Restock: one click mints a fresh batch of 5 keys (free Standard
         tier), e.g. after free-host storage reset wiped the old ones. */
      if (rateLimited(req, "keys-restock", 60, 60000)) return abuse429(res, 60, "🛡️ Restock burst guard — wait a minute. Keys are unlimited.");
      await readJson(req, 10000).catch(() => ({}));
      const d = keysStore();
      const n = 5; /* unlimited keys — restock always mints 5 */
      const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const made = [];
      for (let i = 0; i < n; i++) {
        const secret = "nxk_" + crypto.randomBytes(24).toString("base64url");
        const salt = crypto.randomBytes(12).toString("hex");
        const rec = { id: id(), name: clip(`Restock ${i + 1} · ${dateStr}`, 60), prefix: secret.slice(0, 12) + "…", salt, hash: hashKey(salt, secret), tier: "unlimited", createdAt: new Date().toISOString(), lastUsedAt: null, usage: { day: "", count: 0, total: 0, tokens: 0 } };
        d.keys.unshift(rec);
        made.push({ name: rec.name, key: secret, record: publicKeyView(rec) });
      }
      saveKeys(d);
      audit("apikey_restock", String(n));
      return json(res, 200, {
        keys: made, created: n, capReached: false, unlimited: true,
        note: "5 fresh unlimited keys restocked — unlimited keys, unlimited usage, free forever.",
        warning: "Copy these keys now — shown once, stored hashed.",
      });
    }
    if (p === "/api/keys/revoke" && req.method === "POST") { if (!requireAdmin()) return;
      const body = await readJson(req, 10000);
      const d = keysStore(); const before = d.keys.length;
      d.keys = d.keys.filter((k) => k.id !== body.id); saveKeys(d);
      audit("apikey_revoke");
      return json(res, 200, { ok: true, removed: before - d.keys.length, keys: d.keys.map(publicKeyView) });
    }

    /* ---- admin gate ---- */
    if (p === "/api/admin/unlock" && req.method === "POST") {
      if (!adminOk()) return json(res, 503, { error: "Admin not configured on server: set NEXUS_ADMIN_PASSWORD (12+ characters) in Render Environment, save, wait for redeploy, then unlock with that exact password.", code: "not_configured", adminConfigured: false });
      const failKey = "adminfail:" + clientIp(req);
      const fb = buckets.get(failKey);
      if (fb && Date.now() < fb.reset && fb.count >= 10) {
        const wait = Math.max(1, Math.ceil((fb.reset - Date.now()) / 1000));
        res.setHeader("Retry-After", String(wait));
        return json(res, 429, { error: `Too many wrong admin tries. Wait ${wait} seconds, then try again with the exact password from Render Environment.`, code: "rate_limited", retryAfterSeconds: wait, adminConfigured: true });
      }
      const body = await readJson(req, 10000);
      if (!secretEquals(body.password, env("NEXUS_ADMIN_PASSWORD"))) {
        audit("admin_unlock_failed");
        if (!fb || Date.now() > fb.reset) buckets.set(failKey, { count: 1, reset: Date.now() + 5 * 60000 });
        else fb.count++;
        if (buckets.get(failKey).count >= 10) noteAbuse(req, "admin_failed_limit");
        await new Promise((r) => setTimeout(r, 1200)); /* brute-force backoff */
        return json(res, 401, { error: "Wrong admin password. Type the exact NEXUS_ADMIN_PASSWORD value set in Render Environment (no extra spaces).", code: "wrong_password", adminConfigured: true });
      }
      buckets.delete(failKey);
      setCookie(req, res, "nexus2_admin", sign({ admin: true, exp: Date.now() + 12 * 3600e3 }, env("NEXUS_ADMIN_PASSWORD")), 12 * 3600);
      audit("admin_unlock");
      return json(res, 200, { ok: true, admin: true, adminConfigured: true });
    }
    if (p === "/api/admin/status") {
      if (isGuest) return json(res, 200, { adminConfigured: adminOk(), admin: false, guest: true, guestMode: true,
        geminiSetup: { configured: geminiConfigured() }, openaiSetup: { configured: openaiConfigured() }, museSetup: { configured: museConfigured() } });
      return json(res, 200, { adminConfigured: adminOk(), admin: !!adminOf(req), guest: false, guestMode: guestMode.enabled, guestModeSource: guestMode.source, hint: adminOk() ? "Admin password is set on the server. Unlock with that exact password." : "Admin not configured on server: set NEXUS_ADMIN_PASSWORD (12+ characters) in Render Environment, save, wait for redeploy.", geminiSetup: { variable: "GEMINI_API_KEY", fallbackVariable: "GOOGLE_GENERATIVE_AI_API_KEY", configured: geminiConfigured() }, openaiSetup: { variable: "OPENAI_API_KEY", configured: openaiConfigured() }, museSetup: { variable: "MODEL_API_KEY", aliasVariable: "MUSE_API_KEY", configured: museConfigured() }, features: features() });
    }

    const adminPaths = ["/api/write", "/api/research", "/api/code", "/api/transcribe", "/api/vision", "/api/planning", "/api/files", "/api/computer", "/api/audit", "/api/companion-download", "/api/life", "/api/backup", "/api/watch", "/api/admin/keys", "/api/admin/abuse", "/api/admin/analytics", "/api/admin/feedback", "/api/admin/guest-mode", "/api/admin/gemini/models", "/api/admin/openai/models", "/api/admin/muse/models"];
    if (adminPaths.some((a) => p.startsWith(a))) {
      if (!adminOk()) return json(res, 503, { error: "Tools setup required: set NEXUS_ADMIN_PASSWORD (12+ characters) in the host environment, then redeploy." });
      if (!adminOf(req)) return json(res, 403, { error: "Admin unlock required." });
    } else if (p.startsWith("/api/")) return json(res, 404, { error: "Not found." });
    else return json(res, 404, { error: "Not found." });

    if (p === "/api/admin/gemini/models" && req.method === "GET") {
      if (!geminiConfigured()) return json(res, 503, { error: "Gemini is not configured. Add GEMINI_API_KEY in Render Environment.", variable: "GEMINI_API_KEY", geminiConfigured: false, models: [] });
      try {
        const models = await geminiListModels(u.searchParams.get("refresh") === "1");
        return json(res, 200, { geminiConfigured: true, variable: "GEMINI_API_KEY", count: models.length, models });
      } catch (e) { return json(res, e.status || 502, { error: e.message, geminiConfigured: true, variable: "GEMINI_API_KEY", models: [] }); }
    }

    if (p === "/api/admin/openai/models" && req.method === "GET") {
      if (!openaiConfigured()) return json(res, 503, { error: "OpenAI is not configured. Add OPENAI_API_KEY in Render Environment.", variable: "OPENAI_API_KEY", openaiConfigured: false, models: [] });
      try {
        const models = await openaiListModels(u.searchParams.get("refresh") === "1");
        return json(res, 200, { openaiConfigured: true, variable: "OPENAI_API_KEY", count: models.length, models });
      } catch (e) { return json(res, e.status || 502, { error: e.message, openaiConfigured: true, variable: "OPENAI_API_KEY", models: [] }); }
    }

    if (p === "/api/admin/muse/models" && req.method === "GET") {
      if (!museConfigured()) return json(res, 503, { error: "Muse is not configured. Add MODEL_API_KEY in Render Environment.", variable: "MODEL_API_KEY", aliasVariable: "MUSE_API_KEY", museConfigured: false, models: [] });
      try {
        const models = await museListModels(u.searchParams.get("refresh") === "1");
        return json(res, 200, { museConfigured: true, variable: "MODEL_API_KEY", aliasVariable: "MUSE_API_KEY", count: models.length, models });
      } catch (e) { return json(res, e.status || 502, { error: e.message, museConfigured: true, variable: "MODEL_API_KEY", models: [] }); }
    }

    /* ---- Edge OS admin: free tier assignment ---- */
    if (p === "/api/admin/abuse" && req.method === "GET") return json(res, 200, { antiAbuse: true, counts: abuseLog.counts, recent: abuseLog.recent.slice(0, 50), blockedNow: [...abuseStrikes.values()].filter((a) => Date.now() < a.blockedUntil).length, note: "Counts only. No secrets, IPs hashed. Unlimited free API keys/usage for normal use." });
    if (p === "/api/admin/keys" && req.method === "GET") return json(res, 200, { keys: keysStore().keys.map(publicKeyView), tiers: API_TIERS });
    if (p === "/api/admin/keys/tier" && req.method === "POST") {
      const body = await readJson(req, 10000);
      if (!API_TIERS[body.tier]) return json(res, 400, { error: "Tier must be standard or power (both free)." });
      const d = keysStore(); const k = d.keys.find((x) => x.id === body.id);
      if (!k) return json(res, 404, { error: "Key not found." });
      k.tier = body.tier; saveKeys(d);
      audit("apikey_tier", `${k.name}:${body.tier}`);
      return json(res, 200, { record: publicKeyView(k), keys: d.keys.map(publicKeyView) });
    }
    if (p === "/api/admin/keys/restock-quotas" && req.method === "POST") {
      /* Admin free refill: reset today's usage counters for every key
         (totals/tokens history kept), clear per-minute buckets too. */
      await readJson(req, 10000).catch(() => ({}));
      const d = keysStore();
      const today = new Date().toISOString().slice(0, 10);
      for (const k of d.keys) {
        if (!k.usage) k.usage = { day: today, count: 0, total: 0, tokens: 0 };
        k.usage.day = today; k.usage.count = 0;
      }
      keyMinuteBuckets.clear();
      saveKeys(d);
      audit("apikey_quota_restock", String(d.keys.length));
      return json(res, 200, { ok: true, refilled: d.keys.length, keys: d.keys.map(publicKeyView), note: `All ${d.keys.length} key(s) are unlimited — no quota to restock, free forever.` });
    }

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
      } catch (e) { answer = e.status === 503 ? "AI is not configured, so here are the sources only. Add GEMINI_API_KEY or GROQ_API_KEY for a written answer." : "AI summary failed; sources are below."; }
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

    /* ---- transcription (Groq Whisper) ---- */
    if (p === "/api/transcribe" && req.method === "POST") {
      if (!env("GROQ_API_KEY") && !openaiConfigured()) return json(res, 503, { error: "Transcription needs OPENAI_API_KEY or GROQ_API_KEY in Render Environment." });
      const body = await readJson(req, 8 * 1024 * 1024);
      const b64 = String(body.audio || "").split(",").pop() || "";
      if (!b64) return json(res, 400, { error: "Record or upload audio first." });
      const buf = Buffer.from(b64, "base64");
      if (buf.length > 5 * 1024 * 1024) return json(res, 413, { error: "Audio too large (5 MB max)." });
      if (openaiConfigured()) {
        try { const out = await openaiTranscribe({ audio: body.audio, mime: body.mime || "audio/webm" }); audit("transcribe", `${buf.length} bytes openai`); return json(res, 200, out); }
        catch (e) { if (!env("GROQ_API_KEY")) return json(res, e.status || 502, { error: e.message }); }
      }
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
      let out;
      if (geminiConfigured()) {
        const modelId = await geminiResolveModel(undefined, "chat", "standard");
        const inline = parseInlineImage(clip(body.image, 8 * 1024 * 1024));
        if (!inline) return json(res, 400, { error: "Use a PNG, JPEG, WebP, HEIC or HEIF image." });
        const data = await geminiJson(`/models/${encodeURIComponent(modelId)}:generateContent`, { method: "POST", timeout: 120000, body: { contents: [{ role: "user", parts: [{ text: clip(body.prompt || "Describe this image clearly.", 1000) }, { inlineData: inline }] }], generationConfig: { maxOutputTokens: 800 } } });
        out = geminiText(data);
      } else if (openaiConfigured()) {
        const modelId = await openaiResolveModel(undefined, "chat", "standard");
        const data = await openaiJson("/chat/completions", { method: "POST", timeout: 120000, body: { model: modelId, max_completion_tokens: 800, messages: [{ role: "user", content: [
          { type: "text", text: clip(body.prompt || "Describe this image clearly.", 1000) },
          { type: "image_url", image_url: { url: clip(body.image, 8 * 1024 * 1024) } },
        ] }] } });
        out = data.choices?.[0]?.message?.content || "";
      } else if (museConfigured()) {
        const visionOut = await museChatFull([{ role: "user", content: [
          { type: "text", text: clip(body.prompt || "Describe this image clearly.", 1000) },
          { type: "image_url", image_url: { url: clip(body.image, 8 * 1024 * 1024) } },
        ] }], { task: "standard", maxTokens: 800 });
        out = visionOut.text;
      } else if (env("GROQ_API_KEY") && env("GROQ_VISION_MODEL")) {
        out = await groqChat([{ role: "user", content: [
          { type: "text", text: clip(body.prompt || "Describe this image clearly.", 1000) },
          { type: "image_url", image_url: { url: clip(body.image, 6 * 1024 * 1024) } },
        ] }], { modelOverride: env("GROQ_VISION_MODEL"), maxTokens: 800 });
      } else {
        return json(res, 200, { result: "Image received. AI vision is not configured: add GEMINI_API_KEY, OPENAI_API_KEY or MODEL_API_KEY in Render Environment to enable descriptions. Basic size/color info is shown in the page." });
      }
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
      if (rateLimited(req, "computer", 60, 60000)) return json(res, 429, { error: "Computer-control rate limit. Wait a minute." });
      const body = await readJson(req, 50000);
      if (!COMPANION_ACTIONS.includes(body.action)) return json(res, 400, { error: "Unknown or disallowed action. Allowed: " + COMPANION_ACTIONS.join(", ") });
      if (!companionOk()) return json(res, 503, { error: "Set NEXUS_COMPANION_TOKEN (16+ characters) in the host environment first." });
      if (DANGER_ACTIONS.includes(body.action) && body.confirm !== true)
        return json(res, 400, { error: "Dangerous action: extra confirmation required.", code: "confirm_required", danger: true });
      const cmd = queueCommand(body.action, body.params || {}, "manual");
      return json(res, 200, { command: cmd, companionOnline: Date.now() - companionSeen < 30000 });
    }
    if (p === "/api/computer/ai-propose" && req.method === "POST") {
      if (rateLimited(req, "computer-ai", 20, 60000)) return json(res, 429, { error: "AI computer-control rate limit. Wait a minute." });
      const body = await readJson(req, 20000);
      const goal = clip(body.goal || "", 1000).trim();
      if (!goal) return json(res, 400, { error: "Tell Nexus AI what to do on your PC." });
      if (!companionOk()) return json(res, 503, { error: "Set NEXUS_COMPANION_TOKEN (16+ characters) in the host environment first." });
      let steps;
      if (aiMock()) {
        steps = /screenshot|screen/i.test(goal) ? [{ action: "screenshot", params: {}, why: "See the screen" }]
          : /open\s+(https?:\/\/\S+)/i.test(goal) ? [{ action: "open_url", params: { url: goal.match(/https?:\/\/\S+/i)[0] }, why: "Open the requested site" }]
          : [{ action: "system_info", params: {}, why: "Check the PC" }, { action: "screenshot", params: {}, why: "See the screen" }];
      } else {
        const out = await aiRouted([
          { role: "system", content: "You plan Windows PC actions for Nexus AI. Reply ONLY with a JSON array of 1-6 steps: [{\"action\":\"...\",\"params\":{...},\"why\":\"short reason\"}]. Allowed actions: " + COMPANION_ACTIONS.join(", ") + ". Params: open_url{url}, open_app{app}, mouse_move/mouse_click{x,y}, type_text{text}, key_press{key}, list_files/read_file/write_file/delete_file{path,content}, run_safe{command: whoami|hostname|ipconfig|ping_gateway|disk_free|uptime}, volume{delta}, brightness{level}. Prefer safe read-only steps first (screenshot/system_info). Never propose delete_file/sleep/shutdown unless explicitly asked." },
          { role: "user", content: goal },
        ], { task: "smart", maxTokens: 800 });
        const m = out.text.match(/\[[\s\S]*\]/);
        try { steps = JSON.parse(m ? m[0] : "[]"); } catch { steps = []; }
      }
      steps = (Array.isArray(steps) ? steps : []).filter((st) => st && COMPANION_ACTIONS.includes(st.action)).slice(0, 6);
      if (!steps.length) return json(res, 422, { error: "Nexus AI could not turn that into safe PC steps. Try wording it as a concrete action." });
      const batchId = id();
      const cmds = steps.map((st) => ({ ...queueCommand(st.action, st.params || {}, "ai", batchId), why: clip(st.why || "", 160) }));
      for (const c of commands) { const match = cmds.find((x) => x.id === c.id); if (match) c.why = match.why; }
      return json(res, 200, { batchId, goal, steps: cmds, status: "pending_approval",
        note: "Nothing runs until you approve in Tools. Approvals expire in 5 minutes.", companionOnline: Date.now() - companionSeen < 30000 });
    }
    if ((p === "/api/computer/approve" || p === "/api/computer/deny") && req.method === "POST") {
      const body = await readJson(req, 10000);
      expireCommands();
      const targets = commands.filter((c) => c.status === "pending_approval" && (body.batchId ? c.batchId === body.batchId : c.id === body.id));
      if (!targets.length) return json(res, 404, { error: "No pending approval found (it may have expired)." });
      if (p.endsWith("/approve") && targets.some((c) => c.danger) && body.confirm !== true)
        return json(res, 400, { error: "This batch contains a dangerous action (delete/sleep/shutdown). Extra confirmation required.", code: "confirm_required", danger: true });
      for (const c of targets) {
        if (p.endsWith("/approve")) { c.status = "queued"; c.expiresAt = Date.now() + QUEUE_TTL_MS; }
        else { c.status = "denied"; c.result = "Denied by admin — never ran."; c.finishedAt = new Date().toISOString(); }
      }
      audit(p.endsWith("/approve") ? "computer_approved" : "computer_denied", targets.map((c) => c.action).join(","));
      return json(res, 200, { ok: true, updated: targets.length, companionOnline: Date.now() - companionSeen < 30000 });
    }
    if (p === "/api/computer/clear" && req.method === "POST") {
      await readJson(req, 10000).catch(() => ({}));
      let cleared = 0;
      for (const c of commands) if (c.status === "queued" || c.status === "pending_approval") { c.status = "expired"; c.result = "Cleared by admin — never ran."; cleared++; }
      audit("computer_cleared", String(cleared));
      return json(res, 200, { ok: true, cleared });
    }
    if (p === "/api/computer/status") {
      expireCommands();
      return json(res, 200, { companionOnline: Date.now() - companionSeen < 30000, companion: companionInfo,
        lastSeen: companionSeen ? new Date(companionSeen).toISOString() : null,
        pendingApprovals: commands.filter((c) => c.status === "pending_approval"),
        commands: commands.slice(0, 30), screenshot: latestScreenshot,
        actions: COMPANION_ACTIONS, dangerActions: DANGER_ACTIONS });
    }
    if (p === "/api/companion-download") {
      const files = { companion: "nexus-companion.js", setup: "nexus-companion-setup.bat", doc: "COMPANION-SETUP.md" };
      const name = files[u.searchParams.get("file")] || files.companion;
      const file = path.join(ROOT, name);
      if (!fs.existsSync(file)) return json(res, 404, { error: "Companion file missing." });
      headers(res, "application/octet-stream", { headers: { "Content-Disposition": `attachment; filename="${name}"` } });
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
    if (p === "/api/audit") return json(res, 200, { log: readStore("audit.json", []), features: features(), uptimeSeconds: Math.floor((Date.now() - STARTED) / 1000) });

    return json(res, 404, { error: "Not found." });
  } catch (e) {
    /* crash elimination: malformed/huge/error-spike attacks are counted,
       repeat offenders auto-blocked, Nexus keeps serving everyone else */
    crashGuard.errorResponses++;
    if (e.status === 413 || e.status === 400) noteAbuse(req, e.status === 413 ? "huge_payload" : "malformed");
    console.error(p, e.message);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : "Something went wrong. Try again." });
    else if (!res.writableEnded) res.end();
  }
});
/* slowloris / hung-connection elimination */
server.headersTimeout = 15000;
server.requestTimeout = 120000;
server.keepAliveTimeout = 5000;
server.maxConnections = 1000;
server.on("clientError", (e, socket) => { crashGuard.errors++; try { socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n"); } catch {} });
/* WebSocket upgrades: only the Nexus Messages signaling socket exists. */
server.on("upgrade", (req, socket, head) => {
  try { handleMessagesWsUpgrade(req, socket, head); }
  catch (e) { crashGuard.errors++; console.error("ws upgrade", e && e.message); try { socket.destroy(); } catch {} }
});
server.listen(PORT, "0.0.0.0", () => console.log(`Nexus 2.0 listening on ${PORT} — 🛡️ Nexus Anti-Abuse active`));

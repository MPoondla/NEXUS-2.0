"use strict";
/* Galaxy update: 99 new tools behind Galaxy hub. Plain JS, local only. */
(function () {
  const $g = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = (k, f) => { try { const v = JSON.parse(localStorage.getItem("galaxy-" + k) || "null"); return v ?? f; } catch { return f; } };
  const setStore = (k, v) => { try { localStorage.setItem("galaxy-" + k, JSON.stringify(v)); } catch {} };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const money = (n) => "$" + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  let galaxyOverlay = null;
  function panel(title, html) {
    if (window.Mega && Mega.modal) {
      const b = Mega.modal(title, html);
      if (b && b.querySelector) return b;
    }
    /* Fallback (no Mega modal): own overlay so callers always get a real
       element to query — never document.body / null. */
    if (galaxyOverlay) galaxyOverlay.remove();
    galaxyOverlay = document.createElement("div");
    galaxyOverlay.className = "galaxy-overlay";
    galaxyOverlay.setAttribute("style", "position:fixed;inset:0;z-index:9999;background:rgba(4,10,20,.72);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box");
    galaxyOverlay.innerHTML = `<div role="dialog" aria-label="${esc(title)}" style="background:#121f31;color:#f1f6ff;border:1px solid #2b4a73;border-radius:16px;max-width:640px;width:100%;max-height:88vh;overflow:auto;padding:16px;box-sizing:border-box">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px"><h3 style="margin:0">${esc(title)}</h3>
      <button type="button" data-galaxy-close aria-label="Close" style="cursor:pointer;font:inherit;color:#fff;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.4);border-radius:50%;width:34px;height:34px">✕</button></div>
      <div class="galaxy-body">${html || ""}</div></div>`;
    document.body.appendChild(galaxyOverlay);
    const close = galaxyOverlay.querySelector("[data-galaxy-close]");
    if (close) close.onclick = () => { galaxyOverlay.remove(); galaxyOverlay = null; };
    galaxyOverlay.addEventListener("click", (e) => { if (e.target === galaxyOverlay) { galaxyOverlay.remove(); galaxyOverlay = null; } });
    return galaxyOverlay.querySelector(".galaxy-body");
  }
  function galaxyToast(msg) { if (window.Mega && Mega.toast) Mega.toast(msg); }
  const TOOLS = [];
  const tool = (cat, label, fn) => TOOLS.push({ cat, label, fn });
  const out = (b, html) => { const o = $g(".galaxy-out", b); if (o) o.innerHTML = html; };
  function copyBtn(b, get) {
    const c = $g("[data-copy]", b);
    if (!c) return;
    c.onclick = () => {
      const text = String(get() ?? "");
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        galaxyToast("Copy unavailable in this browser — select the result and copy it manually.");
        return;
      }
      navigator.clipboard.writeText(text)
        .then(() => galaxyToast("Copied"))
        .catch(() => galaxyToast("Copy failed — select the result and copy it manually."));
    };
  }

  /* factories */
  const textT = (cat, label, ph, fn, extra) => tool(cat, label, () => {
    const b = panel(label, `${extra || ""}<div class="galaxy-row"><textarea id="gIn" rows="4" placeholder="${esc(ph)}"></textarea></div>
      <div class="galaxy-row"><button class="btn" id="gGo">Convert</button><button class="btn ghost" data-copy>Copy result</button></div><div class="galaxy-out"></div>`);
    let last = "";
    $g("#gGo", b).onclick = () => { try { last = String(fn($g("#gIn", b).value, b)); out(b, esc(last)); } catch (e) { out(b, "" + esc(e.message)); } };
    copyBtn(b, () => last);
  });
  const calcT = (cat, label, fields, fn) => tool(cat, label, () => {
    const b = panel(label, fields.map(([id, lab, def]) => `<div class="galaxy-row"><label>${esc(lab)}</label><input id="g_${id}" type="number" step="any" value="${def ?? ""}"></div>`).join("") +
      `<div class="galaxy-row"><button class="btn" id="gGo">Calculate</button></div><div class="galaxy-out"></div>`);
    $g("#gGo", b).onclick = () => { const v = {}; fields.forEach(([id]) => v[id] = parseFloat($g("#g_" + id, b).value) || 0);
      try { out(b, fn(v)); } catch (e) { out(b, "" + esc(e.message)); } };
    $g("#gGo", b).click();
  });
  const genT = (cat, label, fn, btn) => tool(cat, label, () => {
    const b = panel(label, `<div class="galaxy-row"><button class="btn" id="gGo">${esc(btn || "Generate")}</button><button class="btn ghost" data-copy>Copy</button></div><div class="galaxy-out"></div>`);
    let last = "";
    const run = () => { const r = fn(); last = typeof r === "string" ? r.replace(/<[^>]+>/g, "") : ""; out(b, r); };
    $g("#gGo", b).onclick = run; copyBtn(b, () => last); run();
  });
  const listT = (cat, label, key, ph) => tool(cat, label, () => {
    const b = panel(label, `<div class="galaxy-row"><input id="gAdd" placeholder="${esc(ph)}"><button class="btn" id="gAddBtn">Add</button></div><div class="galaxy-out" id="gList"></div>`);
    const render = () => { const items = store(key, []);
      $g("#gList", b).innerHTML = items.map((it, i) => `<label class="galaxy-check"><input type="checkbox" data-i="${i}" ${it.done ? "checked" : ""}> <span style="${it.done ? "text-decoration:line-through;opacity:.6" : ""}">${esc(it.text)}</span> <button class="btn ghost" data-del="${i}" aria-label="Delete item">✕</button></label>`).join("") || "Nothing yet — add your first item."; };
    $g("#gAddBtn", b).onclick = () => { const t = $g("#gAdd", b).value.trim(); if (!t) return;
      const items = store(key, []); items.unshift({ text: t, done: false }); setStore(key, items.slice(0, 300)); $g("#gAdd", b).value = ""; render(); };
    $g("#gList", b).addEventListener("click", (e) => { const items = store(key, []);
      if (e.target.dataset.del !== undefined) { items.splice(Number(e.target.dataset.del), 1); setStore(key, items); render(); }
      else if (e.target.type === "checkbox") { items[Number(e.target.dataset.i)].done = e.target.checked; setStore(key, items); render(); } });
    render();
  });
  const refT = (cat, label, rows) => tool(cat, label, () => {
    const b = panel(label, `<div class="galaxy-row"><input id="gQ" placeholder="Search…"></div><div class="galaxy-out" id="gRows"></div>`);
    const render = (q) => { $g("#gRows", b).innerHTML = `<table class="galaxy-table">` + rows.filter((r) => !q || r.join(" ").toLowerCase().includes(q.toLowerCase()))
      .map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td></tr>`).join("") + `</table>`; };
    $g("#gQ", b).addEventListener("input", (e) => render(e.target.value)); render("");
  });

  /* ---------- A. Text & codes (15) ---------- */
  textT("Text & codes", "Binary text translator", "Hello — or paste 01001000 01101001", (s) =>
    /^[\s01]+$/.test(s.trim()) && s.trim().length > 7
      ? s.trim().split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2))).join("")
      : [...s].map((c) => c.charCodeAt(0).toString(2).padStart(8, "0")).join(" "));
  textT("Text & codes", "Base32 encoder", "Text to encode (prefix d: to decode)", (s) => {
    const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    if (s.startsWith("d:")) { let bits = ""; for (const c of s.slice(2).toUpperCase().replace(/=+$/, "")) { const i = A.indexOf(c); if (i < 0) throw new Error("Bad base32"); bits += i.toString(2).padStart(5, "0"); }
      let r = ""; for (let i = 0; i + 8 <= bits.length; i += 8) r += String.fromCharCode(parseInt(bits.slice(i, i + 8), 2)); return r; }
    let bits = ""; for (const c of s) bits += c.charCodeAt(0).toString(2).padStart(8, "0");
    let r = ""; for (let i = 0; i < bits.length; i += 5) r += A[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]; return r; });
  textT("Text & codes", "ROT13 / Caesar cipher", "Text (shift box below, 13 = ROT13)", (s, b) => {
    const n = ((parseInt($g("#gShift", b).value) || 13) % 26 + 26) % 26;
    return s.replace(/[a-z]/gi, (c) => { const base = c <= "Z" ? 65 : 97; return String.fromCharCode(base + (c.charCodeAt(0) - base + n) % 26); });
  }, `<div class="galaxy-row"><label>Shift</label><input id="gShift" type="number" value="13"></div>`);
  textT("Text & codes", "Vigenère cipher", "Text (key below; prefix d: to decode)", (s, b) => {
    const key = ($g("#gKey", b).value || "key").toLowerCase().replace(/[^a-z]/g, ""); if (!key) throw new Error("Enter a key");
    let dec = false; if (s.startsWith("d:")) { dec = true; s = s.slice(2); } let ki = 0;
    return s.replace(/[a-z]/gi, (c) => { const base = c <= "Z" ? 65 : 97, k = key.charCodeAt(ki++ % key.length) - 97;
      return String.fromCharCode(base + ((c.charCodeAt(0) - base + (dec ? -k : k)) % 26 + 26) % 26); });
  }, `<div class="galaxy-row"><label>Key</label><input id="gKey" value="nexus"></div>`);
  textT("Text & codes", "Atbash cipher", "Text", (s) => s.replace(/[a-z]/gi, (c) => {
    const base = c <= "Z" ? 65 : 97; return String.fromCharCode(base + 25 - (c.charCodeAt(0) - base)); }));
  textT("Text & codes", "Pig Latin translator", "Type a sentence", (s) => s.replace(/[A-Za-z]+/g, (w) => {
    const m = w.match(/^([^aeiouAEIOU]*)(.*)$/); return m[1] ? m[2] + m[1].toLowerCase() + "ay" : w + "way"; }));
  textT("Text & codes", "↩ Reverse text", "Text (reverses letters; prefix lines: reverses line order)", (s) =>
    s.startsWith("lines:") ? s.slice(6).split("\n").reverse().join("\n") : [...s].reverse().join(""));
  textT("Text & codes", "Remove duplicate lines", "Paste lines", (s) => [...new Set(s.split("\n"))].join("\n"));
  textT("Text & codes", "Sort lines A–Z", "Paste lines (prefix desc: for Z–A)", (s) => {
    const desc = s.startsWith("desc:"); const lines = (desc ? s.slice(5) : s).split("\n").filter((l) => l.trim());
    return lines.sort((a, b) => desc ? b.localeCompare(a) : a.localeCompare(b)).join("\n"); });
  textT("Text & codes", "Find & replace", "Text", (s, b) => s.split($g("#gFind", b).value).join($g("#gRep", b).value),
    `<div class="galaxy-row"><input id="gFind" placeholder="Find"><input id="gRep" placeholder="Replace with"></div>`);
  textT("Text & codes", "Slug generator", "My Cool Title!", (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  textT("Text & codes", "HTML entities encoder", "<b>Tom & Jerry</b> (prefix d: to decode)", (s) =>
    s.startsWith("d:") ? s.slice(2).replace(/&(#\d+|amp|lt|gt|quot|#39);/g, (m, e) => e[0] === "#" ? String.fromCharCode(Number(e.slice(1))) : ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[e]))
      : s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  textT("Text & codes", "URL parser", "https://example.com/path?a=1#top", (s) => { const u = new URL(s.trim());
    return `Protocol: ${u.protocol}\nHost: ${u.hostname}\nPort: ${u.port || "(default)"}\nPath: ${u.pathname}\nQuery: ${u.search || "—"}\nParams: ${[...u.searchParams].map(([k, v]) => k + "=" + v).join(", ") || "—"}\nHash: ${u.hash || "—"}`; });
  textT("Text & codes", "Query string builder", "One key=value per line", (s) => "?" + s.split("\n").filter(Boolean).map((l) => {
    const i = l.indexOf("="); return encodeURIComponent(l.slice(0, i).trim()) + "=" + encodeURIComponent(l.slice(i + 1).trim()); }).join("&"));
  textT("Text & codes", "ASCII banner maker", "NEXUS", (s) => {
    const F = { A:[" # ","# #","###","# #","# #"],B:["## ","# #","## ","# #","## "],C:[" ##","#  ","#  ","#  "," ##"],D:["## ","# #","# #","# #","## "],E:["###","#  ","## ","#  ","###"],F:["###","#  ","## ","#  ","#  "],G:[" ##","#  ","# #","# #"," ##"],H:["# #","# #","###","# #","# #"],I:["###"," # "," # "," # ","###"],J:["  #","  #","  #","# #"," # "],K:["# #","# #","## ","# #","# #"],L:["#  ","#  ","#  ","#  ","###"],M:["# #","###","###","# #","# #"],N:["# #","## #","# ##","# #","# #"],O:[" # ","# #","# #","# #"," # "],P:["## ","# #","## ","#  ","#  "],Q:[" # ","# #","# #","## "," ##"],R:["## ","# #","## ","# #","# #"],S:[" ##","#  "," # ","  #","## "],T:["###"," # "," # "," # "," # "],U:["# #","# #","# #","# #"," # "],V:["# #","# #","# #","# #"," # "],W:["# #","# #","###","###","# #"],X:["# #","# #"," # ","# #","# #"],Y:["# #","# #"," # "," # "," # "],Z:["###","  #"," # ","#  ","###"]," ":["   ","   ","   ","   ","   "],"!":[" # "," # "," # ","   "," # "] };
    const word = s.toUpperCase().replace(/[^A-Z !]/g, "").slice(0, 12) || "NEXUS";
    return [0,1,2,3,4].map((r) => [...word].map((c) => (F[c] || F[" "])[r]).join(" ")).join("\n").replace(/#/g, "█"); });

  /* ---------- B. Dev & web (15) ---------- */
  textT("Dev & web", "Meta tags generator", "Site title", (s, b) => {
    const d = $g("#gDesc", b).value, u = $g("#gUrl", b).value;
    return `<title>${s}</title>\n<meta name="description" content="${d}">\n<meta property="og:title" content="${s}">\n<meta property="og:description" content="${d}">\n<meta property="og:url" content="${u}">\n<meta name="twitter:card" content="summary">`; },
    `<div class="galaxy-row"><input id="gDesc" placeholder="Description"><input id="gUrl" placeholder="https://your-site.com"></div>`);
  textT("Dev & web", "robots.txt generator", "Domain e.g. example.com", (s) =>
    `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /private/\n\nSitemap: https://${s.trim().replace(/^https?:\/\//, "")}/sitemap.xml`);
  textT("Dev & web", ".gitignore generator", "node, python, macos… (comma list)", (s) => {
    const sets = { node: "node_modules/\n.env\nnpm-debug.log*\ndist/", python: "__pycache__/\n*.pyc\n.venv/\n.env", macos: ".DS_Store", windows: "Thumbs.db\ndesktop.ini", vscode: ".vscode/", java: "*.class\ntarget/", rust: "target/\nCargo.lock" };
    return s.toLowerCase().split(",").map((k) => sets[k.trim()] || `# unknown: ${k.trim()}`).join("\n\n") || sets.node; });
  genT("Dev & web", "License picker", () => `<b>MIT</b> — do anything, keep copyright notice. Best for sharing.<br><b>Apache-2.0</b> — like MIT + patent grant. Best for companies.<br><b>GPL-3.0</b> — derivatives must stay open source.<br><b>BSD-3</b> — permissive, no endorsement.<br><b>Unlicense</b> — public domain.<br><br>Pick MIT unless you need copyleft (GPL) or patents (Apache).`, "Show guide");
  refT("Dev & web", "HTTP status reference", [["200","OK"],["201","Created"],["204","No Content"],["301","Moved Permanently"],["302","Found (temporary redirect)"],["304","Not Modified"],["400","Bad Request"],["401","Unauthorized"],["403","Forbidden"],["404","Not Found"],["405","Method Not Allowed"],["408","Request Timeout"],["409","Conflict"],["410","Gone"],["418","I'm a teapot"],["429","Too Many Requests"],["500","Internal Server Error"],["502","Bad Gateway"],["503","Service Unavailable"],["504","Gateway Timeout"]]);
  refT("Dev & web", "Port lookup", [["21","FTP"],["22","SSH"],["23","Telnet"],["25","SMTP"],["53","DNS"],["80","HTTP"],["110","POP3"],["143","IMAP"],["443","HTTPS"],["3306","MySQL"],["5432","PostgreSQL"],["6379","Redis"],["8080","HTTP alt / dev servers"],["8443","HTTPS alt"],["27017","MongoDB"]]);
  textT("Dev & web", "MAC address converter", "aa:bb:cc:dd:ee:ff", (s) => { const h = s.replace(/[^0-9a-f]/gi, "").toUpperCase();
    if (h.length !== 12) throw new Error("Need 12 hex digits");
    return `Colon: ${h.match(/../g).join(":")}\nHyphen: ${h.match(/../g).join("-")}\nCisco: ${h.match(/..../g).join(".")}\nPlain: ${h}`; });
  textT("Dev & web", "IPv6 expander", "2001:db8::1", (s) => { let parts = s.trim().split("::");
    let left = parts[0] ? parts[0].split(":") : [], right = parts[1] ? parts[1].split(":") : [];
    if (parts.length === 1) { left = s.trim().split(":"); right = []; }
    const full = [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
    if (full.length !== 8) throw new Error("Invalid IPv6");
    return full.map((p) => p.padStart(4, "0")).join(":"); });
  textT("Dev & web", "CIDR visualizer", "192.168.1.0/24", (s) => { const [ip, bits] = s.trim().split("/"); const n = Number(bits);
    if (!ip || !(n >= 0 && n <= 32)) throw new Error("Use ip/bits, e.g. 10.0.0.0/8");
    const hosts = n >= 31 ? (n === 32 ? 1 : 2) : Math.pow(2, 32 - n) - 2;
    return `Network: ${ip}/${n}\nMask bits: ${"1".repeat(n)}${"0".repeat(32 - n)}\nTotal addresses: ${Math.pow(2, 32 - n).toLocaleString()}\nUsable hosts: ${hosts.toLocaleString()}`; });
  refT("Dev & web", "DNS record explainer", [["A","Maps name → IPv4 address"],["AAAA","Maps name → IPv6"],["CNAME","Alias to another name"],["MX","Mail servers for the domain"],["TXT","Text data (verification, SPF, DKIM)"],["NS","Authoritative name servers"],["SOA","Zone authority info"],["SRV","Service location (host+port)"],["PTR","Reverse lookup IP → name"],["CAA","Which CAs may issue certificates"]]);
  textT("Dev & web", "⏱ Timestamp converter", "Unix seconds, or a date like 2026-12-27", (s) => { s = s.trim();
    const d = /^\d{9,13}$/.test(s) ? new Date(Number(s) * (s.length <= 10 ? 1000 : 1)) : new Date(s);
    if (isNaN(d)) throw new Error("Unrecognized date/timestamp");
    return `Local: ${d.toLocaleString()}\nUTC: ${d.toUTCString()}\nISO: ${d.toISOString()}\nUnix seconds: ${Math.floor(d / 1000)}\nUnix ms: ${d.getTime()}`; });
  textT("Dev & web", "⏰ systemd timer generator", "Daily 09:00 — or: hourly / weekly Mon 08:30", (s) => {
    const cal = /hourly/i.test(s) ? "hourly" : /weekly/i.test(s) ? "Mon *-*-* 08:30:00" : `*-*-* ${(/(\d{1,2}:\d{2})/.exec(s) || [])[1] || "09:00"}:00`;
    return `[Unit]\nDescription=Nexus task\n\n[Timer]\nOnCalendar=${cal}\nPersistent=true\n\n[Install]\nWantedBy=timers.target`; });
  textT("Dev & web", "Docker Compose generator", "Service name (image + port below)", (s, b) =>
    `services:\n  ${s.trim() || "app"}:\n    image: ${$g("#gImg", b).value || "node:20"}\n    ports:\n      - "${$g("#gPort", b).value || "3000"}:${$g("#gPort", b).value || "3000"}"\n    restart: unless-stopped\n    environment:\n      - NODE_ENV=production`,
    `<div class="galaxy-row"><input id="gImg" placeholder="Image e.g. node:20"><input id="gPort" placeholder="Port e.g. 3000"></div>`);
  textT("Dev & web", "SQL formatter", "select id,name from users where age>18 order by name", (s) =>
    s.replace(/\s+/g, " ").replace(/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|JOIN|LEFT JOIN|INNER JOIN|ON|AND|OR|INSERT INTO|VALUES|UPDATE|SET|DELETE)\b/gi, "\n$1").trim());
  textT("Dev & web", "JSON Path tester", "Paste JSON (path below like a.b[0].c)", (s, b) => {
    let cur = JSON.parse(s); const path = $g("#gPath", b).value.trim().replace(/^\$\.?/, "");
    for (const part of path.split(/\.|\[|\]/).filter(Boolean)) { if (cur == null) break; cur = cur[part]; }
    return JSON.stringify(cur, null, 2) ?? "undefined"; },
    `<div class="galaxy-row"><input id="gPath" placeholder="Path e.g. user.name or items[0]"></div>`);

  /* ---------- C. Data & IDs (8) ---------- */
  textT("Data & IDs", "YAML to JSON (basic)", "name: Nexus\nport: 3000", (s) => { const o = {};
    s.split("\n").forEach((l) => { const m = l.match(/^([\w-]+):\s*(.*)$/); if (m) o[m[1]] = isNaN(Number(m[2])) || m[2] === "" ? m[2] : Number(m[2]); });
    return JSON.stringify(o, null, 2); });
  textT("Data & IDs", "CSV to JSON", "name,age\nAda,36", (s) => { const lines = s.trim().split("\n"); const head = lines[0].split(",").map((h) => h.trim());
    return JSON.stringify(lines.slice(1).map((l) => { const cells = l.split(","); const o = {}; head.forEach((h, i) => o[h] = (cells[i] || "").trim()); return o; }), null, 2); });
  textT("Data & IDs", "JSON to CSV", '[{"name":"Ada","age":36}]', (s) => { const arr = JSON.parse(s); if (!Array.isArray(arr) || !arr.length) throw new Error("Need a JSON array");
    const head = Object.keys(arr[0]); return head.join(",") + "\n" + arr.map((r) => head.map((h) => JSON.stringify(r[h] ?? "")).join(",")).join("\n"); });
  textT("Data & IDs", "XML formatter", "<root><item id='1'>Hi</item></root>", (s) => {
    let depth = 0; return s.replace(/>\s*</g, ">\n<").split("\n").map((l) => { l = l.trim();
      if (/^<\//.test(l)) depth = Math.max(0, depth - 1);
      const pad = "  ".repeat(depth);
      if (/^<[^!?/][^>]*[^/]>$/.test(l) && !/<\/\w+>$/.test(l)) depth++;
      return pad + l; }).join("\n"); });
  textT("Data & IDs", "▦ Markdown table generator", "Name,Age\nAda,36", (s) => { const lines = s.trim().split("\n").map((l) => l.split(",").map((c) => c.trim()));
    return "| " + lines[0].join(" | ") + " |\n| " + lines[0].map(() => "---").join(" | ") + " |\n" +
      lines.slice(1).map((r) => "| " + r.join(" | ") + " |").join("\n"); });
  genT("Data & IDs", "NanoID generator", () => { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    return Array.from({ length: 5 }, () => Array.from(crypto.getRandomValues(new Uint8Array(21)), (n) => A[n & 63]).join("")).join("\n"); });
  genT("Data & IDs", "ULID generator", () => { const A = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; let t = Date.now(), time = "";
    for (let i = 0; i < 10; i++) { time = A[t % 32] + time; t = Math.floor(t / 32); }
    return Array.from({ length: 5 }, () => time + Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => A[n & 31]).join("")).join("\n"); });
  tool("Data & IDs", "TOTP code generator", () => {
    const b = panel("TOTP code generator", `<p class="muted small">Local only — your secret never leaves this browser. Base32 secret from your 2FA setup:</p>
      <div class="galaxy-row"><input id="gTotp" placeholder="JBSWY3DPEHPK3PXP"><button class="btn" id="gTotpGo">Get code</button></div><div class="galaxy-out"></div>`);
    $g("#gTotpGo", b).onclick = async () => { try {
      const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = "";
      for (const c of $g("#gTotp", b).value.toUpperCase().replace(/[^A-Z2-7]/g, "")) bits += A.indexOf(c).toString(2).padStart(5, "0");
      const keyBytes = new Uint8Array(Math.floor(bits.length / 8));
      for (let i = 0; i < keyBytes.length; i++) keyBytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
      const counter = Math.floor(Date.now() / 30000); const msg = new DataView(new ArrayBuffer(8));
      msg.setUint32(4, counter >>> 0); msg.setUint32(0, Math.floor(counter / 4294967296));
      const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
      const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg.buffer));
      const o = sig[19] & 15; const code = ((sig[o] & 127) << 24 | sig[o + 1] << 16 | sig[o + 2] << 8 | sig[o + 3]) % 1000000;
      out(b, `Code: <b style="font-size:24px">${String(code).padStart(6, "0")}</b> · refreshes in ${30 - Math.floor(Date.now() / 1000) % 30}s`);
    } catch (e) { out(b, "" + esc(e.message)); } };
  });

  /* ---------- D. Design (14) ---------- */
  tool("Design", "⭐ Favicon emoji generator", () => {
    const b = panel("⭐ Favicon emoji generator", `<div class="galaxy-row"><input id="gFav" value="" maxlength="4"><button class="btn" id="gFavGo">Make favicon</button></div>
      <canvas class="galaxy-canvas" id="gFavC" width="128" height="128"></canvas><div class="galaxy-out">Right-click the image → Save, or use the download button.</div>
      <div class="galaxy-row"><button class="btn ghost" id="gFavDl">⬇ Download PNG</button></div>`);
    const draw = () => { const c = $g("#gFavC", b), x = c.getContext("2d"); x.clearRect(0, 0, 128, 128);
      x.font = "104px serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText($g("#gFav", b).value || "", 64, 70); };
    $g("#gFavGo", b).onclick = draw;
    $g("#gFavDl", b).onclick = () => { const a = document.createElement("a"); a.href = $g("#gFavC", b).toDataURL("image/png"); a.download = "favicon.png"; a.click(); };
    draw();
  });
  tool("Design", "Image compressor", () => {
    const b = panel("Image compressor", `<div class="galaxy-row"><input id="gImgF" type="file" accept="image/*">
      <label>Quality <input id="gImgQ" type="range" min="10" max="95" value="70"></label></div><div class="galaxy-out">Pick an image — it stays on your device.</div>`);
    $g("#gImgF", b).onchange = (e) => { const f = e.target.files[0]; if (!f) return;
      const img = new Image(); img.onload = () => { const c = document.createElement("canvas");
        const scale = Math.min(1, 1600 / img.width); c.width = img.width * scale; c.height = img.height * scale;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "compressed.jpg"; a.click();
          out(b, `Original ${(f.size / 1024).toFixed(0)} KB → compressed ${(blob.size / 1024).toFixed(0)} KB. Download started.`); }, "image/jpeg", Number($g("#gImgQ", b).value) / 100); };
      img.src = URL.createObjectURL(f); };
  });
  tool("Design", "Image rotate & flip", () => {
    const b = panel("Image rotate & flip", `<div class="galaxy-row"><input id="gRotF" type="file" accept="image/*"></div>
      <div class="galaxy-row"><button class="btn ghost" data-r="90">↻ 90°</button><button class="btn ghost" data-r="-90">↺ 90°</button>
      <button class="btn ghost" data-r="flip">⇋ Flip</button><button class="btn" id="gRotDl">⬇ Download</button></div>
      <canvas class="galaxy-canvas" id="gRotC" width="400" height="300"></canvas>`);
    let img = null, angle = 0, flip = 1;
    const draw = () => { if (!img) return; const c = $g("#gRotC", b), x = c.getContext("2d");
      const swap = Math.abs(angle) % 180 === 90; c.width = swap ? img.height : img.width; c.height = swap ? img.width : img.height;
      x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(angle * Math.PI / 180); x.scale(flip, 1);
      x.drawImage(img, -img.width / 2, -img.height / 2); x.restore(); };
    $g("#gRotF", b).onchange = (e) => { const f = e.target.files[0]; if (!f) return;
      img = new Image(); img.onload = () => { const s = Math.min(1, 900 / Math.max(img.width, img.height));
        const t = document.createElement("canvas"); t.width = img.width * s; t.height = img.height * s;
        t.getContext("2d").drawImage(img, 0, 0, t.width, t.height);
        const i2 = new Image(); i2.onload = () => { img = i2; angle = 0; flip = 1; draw(); }; i2.src = t.toDataURL(); };
      img.src = URL.createObjectURL(f); };
    b.addEventListener("click", (e) => { const r = e.target.dataset.r; if (!r) return;
      if (r === "flip") flip *= -1; else angle = (angle + Number(r) + 360) % 360; draw(); });
    $g("#gRotDl", b).onclick = () => { const a = document.createElement("a"); a.href = $g("#gRotC", b).toDataURL("image/png"); a.download = "rotated.png"; a.click(); };
  });
  textT("Design", "Gradient text maker", "NEXUS", (s, b) => {
    const c1 = $g("#gC1", b).value, c2 = $g("#gC2", b).value;
    return `background: linear-gradient(90deg, ${c1}, ${c2});\n-webkit-background-clip: text;\nbackground-clip: text;\ncolor: transparent;\n/* ${s} */`; },
    `<div class="galaxy-row"><input id="gC1" type="color" value="#7c5cff"><input id="gC2" type="color" value="#22c3aa"></div>`);
  textT("Design", "Glass card CSS generator", "Blur px (e.g. 12)", (s) => { const n = parseInt(s) || 12;
    return `background: rgba(255,255,255,.12);\nbackdrop-filter: blur(${n}px);\nborder: 1px solid rgba(255,255,255,.25);\nborder-radius: 16px;`; });
  textT("Design", "Neumorphism CSS generator", "Base color hex e.g. #e0e5ec", (s) => { const c = s.trim() || "#e0e5ec";
    return `background: ${c};\nborder-radius: 24px;\nbox-shadow: 9px 9px 16px rgba(0,0,0,.18), -9px -9px 16px rgba(255,255,255,.7);`; });
  genT("Design", "Animation easing playground", () =>
    ["ease", "ease-in", "ease-out", "ease-in-out", "linear", "cubic-bezier(.68,-0.55,.27,1.55)"].map((e) =>
      `<div style="margin:6px 0"><span style="display:inline-block;width:170px">${e}</span><span class="galaxy-ease" style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#7c5cff;transition:transform 1.2s ${e}"></span></div>`).join("") +
    `<button class="btn" onclick="document.querySelectorAll('.galaxy-ease').forEach(el=>el.style.transform=el.style.transform?'':'translateX(220px)')">▶ Run</button>`, "Show easings");
  textT("Design", "〰 Cubic-bezier editor", "0.68,-0.55,0.27,1.55", (s) => { const v = s.split(",").map(Number);
    if (v.length !== 4 || v.some(isNaN)) throw new Error("Enter 4 numbers");
    return `transition-timing-function: cubic-bezier(${v.join(", ")});`; });
  calcT("Design", "Type scale calculator", [["base", "Base size px", 16], ["ratio", "Ratio", 1.25]], (v) =>
    ["XS", "S", "M", "L", "XL", "2XL", "3XL"].map((n, i) => `${n}: ${(v.base * Math.pow(v.ratio, i - 2)).toFixed(1)}px`).join("<br>"));
  calcT("Design", "Spacing scale generator", [["base", "Base unit px", 4]], (v) =>
    [1, 2, 3, 4, 6, 8, 12, 16, 24].map((m) => `space-${m}: ${v.base * m}px`).join("<br>"));
  calcT("Design", "▦ CSS grid generator", [["cols", "Columns", 3], ["rows", "Rows", 2], ["gap", "Gap px", 16]], (v) =>
    `display: grid;<br>grid-template-columns: repeat(${v.cols}, 1fr);<br>grid-template-rows: repeat(${v.rows}, 1fr);<br>gap: ${v.gap}px;`);
  genT("Design", "Clip-path maker", () => { const shapes = {
      triangle: "polygon(50% 0, 100% 100%, 0 100%)", diamond: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)",
      hexagon: "polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)", circle: "circle(50% at 50% 50%)",
      star: "polygon(50% 0, 62% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 38% 35%)" };
    const [name, css] = pick(Object.entries(shapes));
    return `<div style="width:140px;height:140px;margin:8px auto;background:linear-gradient(135deg,#7c5cff,#22c3aa);clip-path:${css}"></div><b>${name}</b><br>clip-path: ${css};`; }, "Random shape");
  genT("Design", "Blob shape generator", () => { const r = () => 30 + Math.floor(Math.random() * 45);
    const br = `${r()}% ${r()}% ${r()}% ${r()}% / ${r()}% ${r()}% ${r()}% ${r()}%`;
    return `<div style="width:150px;height:150px;margin:8px auto;background:linear-gradient(135deg,#f5c542,#ff6b9d);border-radius:${br}"></div>border-radius: ${br};`; }, "New blob");
  genT("Design", "Wave divider SVG", () => { const c = pick(["#7c5cff", "#22c3aa", "#f5c542", "#ff6b9d", "#4da3ff"]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 120"><path fill="${c}" d="M0,64 C240,120 480,0 720,64 C960,128 1200,0 1440,64 L1440,120 L0,120 Z"/></svg>`;
    return svg + `<br>${esc(svg)}`; }, "New wave");

  /* ---------- E. Business & plan (10) ---------- */
  textT("Business & plan", "Invoice generator", "Client name", (s, b) => {
    const amt = parseFloat($g("#gAmt", b).value) || 0, item = $g("#gItem", b).value || "Services";
    return `INVOICE #${Date.now().toString().slice(-6)}\nBilled to: ${s}\nDate: ${new Date().toLocaleDateString()}\n\n${item} — ${money(amt)}\nTOTAL DUE: ${money(amt)}\n\nThank you for your business!`; },
    `<div class="galaxy-row"><input id="gItem" placeholder="Item / service"><input id="gAmt" type="number" placeholder="Amount $"></div>`);
  textT("Business & plan", "Receipt maker", "Store name", (s, b) => {
    const amt = parseFloat($g("#gAmt", b).value) || 0;
    return `${s.toUpperCase()}\n${new Date().toLocaleString()}\n--------------------------\nItems total      ${money(amt)}\nTax (8%)         ${money(amt * .08)}\nTOTAL            ${money(amt * 1.08)}\n--------------------------\nThank you!`; },
    `<div class="galaxy-row"><input id="gAmt" type="number" placeholder="Subtotal $"></div>`);
  textT("Business & plan", "Email signature builder", "Your name", (s, b) =>
    `${s}\n${$g("#gRole", b).value || "Role"} · ${$g("#gCo", b).value || "Company"}\n${$g("#gMail", b).value || "you@example.com"} · ${$g("#gWeb", b).value || "example.com"}`,
    `<div class="galaxy-row"><input id="gRole" placeholder="Role"><input id="gCo" placeholder="Company"></div><div class="galaxy-row"><input id="gMail" placeholder="Email"><input id="gWeb" placeholder="Website"></div>`);
  textT("Business & plan", "Resume bullet helper", "What did you do? e.g. built a dashboard", (s) => {
    const verbs = ["Delivered", "Built", "Led", "Improved", "Launched", "Automated"];
    return verbs.slice(0, 3).map((v) => `• ${v} ${s.replace(/^(i\s+)?(built|made|did|worked on)\s+/i, "")}, resulting in measurable impact (add a number!).`).join("\n"); });
  textT("Business & plan", "Cover letter template", "Job title", (s, b) =>
    `Dear Hiring Manager,\n\nI'm excited to apply for the ${s} role at ${$g("#gCo", b).value || "your company"}. My experience matches what you're looking for, and I'd love to bring my skills to your team.\n\nI'd welcome the chance to discuss how I can contribute. Thank you for your time and consideration.\n\nBest regards,\n${$g("#gName", b).value || "Your Name"}`,
    `<div class="galaxy-row"><input id="gCo" placeholder="Company"><input id="gName" placeholder="Your name"></div>`);
  textT("Business & plan", "Meeting agenda builder", "Meeting topic", (s) =>
    `Meeting: ${s}\nDate: ${new Date().toLocaleDateString()}\n\n1. Wins & updates (5 min)\n2. Main topic: ${s} (20 min)\n3. Decisions needed (10 min)\n4. Action items & owners (5 min)\n\nNotes:\n- `);
  textT("Business & plan", "SWOT board", "Your project / business", (s) =>
    `SWOT — ${s}\n\nStrengths:\n- \n\nWeaknesses:\n- \n\nOpportunities:\n- \n\nThreats:\n- `);
  textT("Business & plan", "Pros & cons list", "Decision you're weighing", (s) =>
    `${s}\n\nPros:\n- \n- \n\nCons:\n- \n- \n\nVerdict: `);
  textT("Business & plan", "Decision matrix (weighted)", "Options, comma separated", (s, b) => {
    const crit = ($g("#gCrit", b).value || "Cost,Quality,Speed").split(",").map((c) => c.trim()).filter(Boolean);
    const opts = s.split(",").map((o) => o.trim()).filter(Boolean);
    return "Score each 1–5, multiply, add up:\n\n" + opts.map((o) => `${o}: ` + crit.map((c) => `${c} [ ]`).join(" · ") + " = ___").join("\n"); },
    `<div class="galaxy-row"><input id="gCrit" placeholder="Criteria, comma separated"></div>`);
  listT("Business & plan", "OKR tracker", "okr", "Objective → Key result (e.g. Grow users → 1,000 signups)");

  /* ---------- F. Money (8) ---------- */
  calcT("Money", "Budget 50/30/20", [["income", "Monthly take-home $", 3000]], (v) =>
    `Needs (50%): <b>${money(v.income * .5)}</b><br>Wants (30%): <b>${money(v.income * .3)}</b><br>Save & debt (20%): <b>${money(v.income * .2)}</b>`);
  calcT("Money", "Debt payoff snowball", [["debt", "Total debt $", 5000], ["pay", "Monthly payment $", 300], ["apr", "APR %", 18]], (v) => {
    let bal = v.debt, months = 0, interest = 0;
    while (bal > 0 && months < 600) { const i = bal * v.apr / 1200; interest += i; bal = bal + i - v.pay; months++; }
    return bal > 0 ? "Payment doesn't cover interest — increase it." :
      `Debt-free in <b>${months} months</b> (${(months / 12).toFixed(1)} years)<br>Total interest: ${money(interest)}`; });
  calcT("Money", "Net worth tracker", [["assets", "Assets $ (cash, investments)", 10000], ["debts", "Debts $", 3000]], (v) =>
    `Net worth: <b>${money(v.assets - v.debts)}</b><br>Debt-to-asset ratio: ${v.assets ? (v.debts / v.assets * 100).toFixed(1) : 0}%`);
  calcT("Money", "Dividend calculator", [["shares", "Shares", 100], ["div", "Dividend per share $/yr", 2.4], ["price", "Share price $", 120]], (v) =>
    `Yearly dividends: <b>${money(v.shares * v.div)}</b> (${money(v.shares * v.div / 12)}/mo)<br>Yield: ${v.price ? (v.div / v.price * 100).toFixed(2) : 0}%`);
  calcT("Money", "Options payoff visualizer", [["strike", "Strike $", 100], ["premium", "Premium $", 3], ["spot", "Stock price at expiry $", 110]], (v) => {
    const call = Math.max(0, v.spot - v.strike) - v.premium, put = Math.max(0, v.strike - v.spot) - v.premium;
    const bar = (n) => "█".repeat(Math.min(30, Math.abs(Math.round(n)))) + (n < 0 ? " (loss)" : "");
    return `Educational only, not advice.<br>Long call P/L per share: <b>${money(call)}</b> ${bar(call)}<br>Long put P/L per share: <b>${money(put)}</b> ${bar(put)}<br>Call breakeven: ${money(v.strike + v.premium)} · Put breakeven: ${money(v.strike - v.premium)}`; });
  calcT("Money", "Crypto DCA calculator", [["amt", "Buy amount $ each time", 50], ["times", "Number of buys", 12], ["growth", "Avg price growth % per buy", 2]], (v) => {
    let coins = 0, price = 100;
    for (let i = 0; i < v.times; i++) { coins += v.amt / price; price *= 1 + v.growth / 100; }
    const invested = v.amt * v.times, value = coins * price;
    return `Invested: ${money(invested)}<br>Hypothetical value: <b>${money(value)}</b> (${value >= invested ? "+" : ""}${money(value - invested)})<br><span class="muted">Simulation only — crypto is volatile.</span>`; });
  calcT("Money", "Salary converter", [["salary", "Yearly salary $", 60000], ["hours", "Hours per week", 40]], (v) =>
    `Hourly: <b>${money(v.salary / (v.hours * 52))}</b><br>Monthly: ${money(v.salary / 12)} · Weekly: ${money(v.salary / 52)} · Daily: ${money(v.salary / 260)}`);
  calcT("Money", "⏰ Overtime calculator", [["rate", "Hourly rate $", 20], ["reg", "Regular hours", 40], ["ot", "Overtime hours (1.5×)", 5]], (v) =>
    `Regular: ${money(v.rate * v.reg)}<br>Overtime: ${money(v.rate * 1.5 * v.ot)}<br>Total: <b>${money(v.rate * v.reg + v.rate * 1.5 * v.ot)}</b>`);

  /* ---------- G. School (6) ---------- */
  textT("School", "GPA calculator", "Grades like A,B,A-,C (comma list)", (s) => {
    const pts = { "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, F: 0 };
    const grades = s.toUpperCase().split(",").map((g) => g.trim()).filter((g) => g in pts);
    if (!grades.length) throw new Error("Enter grades like A,B+,C");
    return `GPA: ${(grades.reduce((a, g) => a + pts[g], 0) / grades.length).toFixed(2)} across ${grades.length} classes`; });
  calcT("School", "Grade calculator", [["earned", "Points earned", 85], ["total", "Points possible", 100]], (v) => {
    const pct = v.total ? v.earned / v.total * 100 : 0;
    const letter = pct >= 90 ? "A" : pct >= 80 ? "B" : pct >= 70 ? "C" : pct >= 60 ? "D" : "F";
    return `<b>${pct.toFixed(1)}%</b> — grade ${letter}`; });
  calcT("School", "Final exam score needed", [["current", "Current grade %", 85], ["want", "Wanted grade %", 90], ["weight", "Final weight %", 20]], (v) => {
    const need = (v.want - v.current * (1 - v.weight / 100)) / (v.weight / 100);
    return need > 100 ? `You'd need <b>${need.toFixed(1)}%</b> — not possible. Max final grade: ${(v.current * (1 - v.weight / 100) + v.weight).toFixed(1)}%`
      : need <= 0 ? "You've already locked it in! " : `You need <b>${need.toFixed(1)}%</b> on the final.`; });
  textT("School", "Reading time estimator", "Paste text", (s) => { const words = s.trim().split(/\s+/).filter(Boolean).length;
    return `${words.toLocaleString()} words · ~${Math.max(1, Math.round(words / 200))} min reading · ~${Math.max(1, Math.round(words / 130))} min speaking`; });
  textT("School", "Citation generator APA/MLA", "Author Last, First", (s, b) => {
    const title = $g("#gTitle", b).value || "Title", year = $g("#gYear", b).value || new Date().getFullYear(), pub = $g("#gPub", b).value || "Publisher";
    const last = s.split(",")[0].trim(), first = (s.split(",")[1] || "").trim();
    return `APA: ${last}, ${first ? first[0] + "." : ""} (${year}). ${title}. ${pub}.\nMLA: ${last}, ${first}. "${title}." ${pub}, ${year}.`; },
    `<div class="galaxy-row"><input id="gTitle" placeholder="Title"><input id="gYear" placeholder="Year"><input id="gPub" placeholder="Publisher / site"></div>`);
  textT("School", "Anagram solver", "Letters e.g. listen", (s) => {
    const words = "listen silent enlist triangle integral alert later alter rat tar art tea eat ate seat east teas sate tease stone notes onset tones apple pale leap peal plea heart earth hater night thing earth".split(" ");
    const key = (w) => [...w].sort().join(""); const k = key(s.toLowerCase().replace(/[^a-z]/g, ""));
    const found = words.filter((w) => key(w) === k && w !== s.toLowerCase());
    return found.length ? "Anagrams: " + found.join(", ") : "No match in the built-in word list — try: listen, triangle, stone, heart…"; });

  /* ---------- H. Fun & words (8) ---------- */
  genT("Fun & words", "Haiku generator", () => {
    const a = ["Silent moon rises", "Soft rain on rooftops", "Old pine in the wind", "First light on water", "Snow falls without sound"];
    const b = ["a river remembers spring", "the city exhales slowly", "stars spill across the dark field", "footsteps fade into the pines", "the kettle sings at dawn"];
    const c = ["morning finds us here", "nothing needs to change", "the heart keeps its own time", "winter lets go at last", "we begin again"];
    return `${pick(a)}<br>${pick(b)}<br>${pick(c)}`; }, "New haiku");
  genT("Fun & words", "Story prompt generator", () => {
    const who = ["a retired astronaut", "a clockmaker who can hear time", "the last lighthouse keeper", "a chef on a space station", "a librarian in a floating city"];
    const what = ["finds a door that wasn't there yesterday", "receives a letter from their future self", "must deliver a package before sunrise", "discovers the moon is getting closer", "inherits a map with one location erased"];
    return `Write about ${pick(who)} who ${pick(what)}.`; }, "New prompt");
  genT("Fun & words", "Character name generator", () => {
    const f = ["Aria", "Kai", "Nova", "Ezra", "Luna", "Orion", "Mira", "Jasper", "Ivy", "Felix", "Sana", "Ravi"];
    const l = ["Vale", "Storm", "Quill", "Marsh", "Ember", "Frost", "Hollow", "Ridge", "Thorne", "Wilde"];
    return Array.from({ length: 6 }, () => pick(f) + " " + pick(l)).join("<br>"); }, "New names");
  genT("Fun & words", "Plot twist generator", () => pick([
    "The mentor was the villain all along — protecting the hero from the truth.",
    "The treasure was a decoy; the real prize is the map itself.",
    "The narrator has been telling the story from inside a simulation.",
    "The rival and the hero share the same secret identity.",
    "The prophecy was mistranslated — it describes the opposite outcome.",
    "The sidekick knew everything from page one."]), "Twist it");
  genT("Fun & words", "Joke bank", () => pick([
    "Why do programmers prefer dark mode? Because light attracts bugs. ",
    "I told my computer I needed a break. Now it won't stop sending KitKat ads.",
    "Why did the scarecrow win an award? He was outstanding in his field. ",
    "What do you call a fish without eyes? A fsh. ",
    "Why don't scientists trust atoms? Because they make up everything.",
    "Parallel lines have so much in common. Shame they'll never meet."]), "Tell me one");
  genT("Fun & words", "Compliment generator", () => pick([
    "You make hard things look easy. ", "Your ideas are genuinely interesting.",
    "The room is better because you're in it.", "You have excellent taste in tools. (Nexus, obviously.)",
    "Your curiosity is a superpower.", "You're someone's reason to smile today."]), "Compliment me");
  genT("Fun & words", "Would you rather", () => pick([
    "Would you rather fly or be invisible?", "Would you rather live by the beach or in the mountains?",
    "Would you rather always whisper or always shout?", "Would you rather travel to the past or the future?",
    "Would you rather have unlimited money or unlimited time?", "Would you rather fight one horse-sized duck or 100 duck-sized horses?"]), "Ask me");
  genT("Fun & words", "Icebreaker questions", () => pick([
    "What's a small thing that always makes your day better?",
    "If you could instantly master one skill, what would it be?",
    "What's the best meal you've ever had?", "Two truths and a lie — go!",
    "What's a place you'd revisit in a heartbeat?", "What song is stuck in your head lately?"]), "Break the ice");

  /* ---------- I. Health & life (7) ---------- */
  calcT("Health & life", "TDEE calorie calculator", [["weight", "Weight kg", 70], ["height", "Height cm", 175], ["age", "Age", 30], ["activity", "Activity 1.2–1.9", 1.55]], (v) => {
    const bmr = 10 * v.weight + 6.25 * v.height - 5 * v.age + 5;
    return `BMR ≈ ${Math.round(bmr)} kcal<br>TDEE ≈ <b>${Math.round(bmr * v.activity)} kcal/day</b><br>Lose: ${Math.round(bmr * v.activity - 500)} · Gain: ${Math.round(bmr * v.activity + 300)}<br><span class="muted">Estimate only, not medical advice.</span>`; });
  calcT("Health & life", "Macro calculator", [["kcal", "Daily calories", 2200]], (v) =>
    `Protein (30%): <b>${Math.round(v.kcal * .3 / 4)}g</b><br>Carbs (40%): <b>${Math.round(v.kcal * .4 / 4)}g</b><br>Fat (30%): <b>${Math.round(v.kcal * .3 / 9)}g</b>`);
  tool("Health & life", "Caffeine tracker", () => {
    const today = new Date().toISOString().slice(0, 10);
    let data = store("caffeine", {}); if (data.date !== today) data = { date: today, mg: 0 };
    const b = panel("Caffeine tracker", `<div class="galaxy-big" id="gCafN"></div>
      <div class="galaxy-row"><button class="btn" data-mg="95">Coffee 95mg</button><button class="btn ghost" data-mg="47">Tea 47mg</button>
      <button class="btn ghost" data-mg="80">Energy 80mg</button><button class="btn ghost" id="gCafReset">Reset</button></div><div class="galaxy-out"></div>`);
    const render = () => { $g("#gCafN", b).textContent = data.mg + " mg today";
      out(b, data.mg >= 400 ? "At/over the commonly cited 400mg daily limit." : `${400 - data.mg}mg below the 400mg guideline.`); setStore("caffeine", data); };
    b.addEventListener("click", (e) => { if (e.target.dataset.mg) { data.mg += Number(e.target.dataset.mg); render(); } });
    $g("#gCafReset", b).onclick = () => { data.mg = 0; render(); }; render();
  });
  listT("Health & life", "Medication reminder list", "meds", "e.g. Vitamin D — 9:00 AM daily");
  listT("Health & life", "Book reading tracker", "books", "Book title — author");
  listT("Health & life", "Movie watchlist", "movies", "Movie to watch");
  calcT("Health & life", "Recipe scaler", [["from", "Original servings", 4], ["to", "New servings", 6], ["amount", "Ingredient amount", 2]], (v) =>
    `Scale factor: <b>×${(v.to / v.from).toFixed(2)}</b><br>New amount: <b>${(v.amount * v.to / v.from).toFixed(2)}</b> (same unit)`);

  /* ---------- J. Home & travel (4) ---------- */
  listT("Home & travel", "Grocery list", "grocery", "Add item e.g. Milk");
  listT("Home & travel", "Meal planner (week)", "meals", "e.g. Mon — Pasta night");
  listT("Home & travel", "Plant watering tracker", "plants", "e.g. Fern — water every 3 days");
  calcT("Home & travel", "Fuel economy calculator", [["miles", "Distance (miles)", 300], ["gallons", "Fuel used (gallons)", 10], ["price", "Price per gallon $", 3.5]], (v) =>
    `Economy: <b>${(v.miles / v.gallons).toFixed(1)} MPG</b><br>Trip cost: ${money(v.gallons * v.price)} · Cost per mile: ${money(v.gallons * v.price / v.miles)}`);

  /* ---------- K. Science & geo (4) ---------- */
  calcT("Science & geo", "Ohm's law calculator", [["volts", "Voltage V", 12], ["ohms", "Resistance Ω", 6]], (v) =>
    `Current: <b>${(v.volts / v.ohms).toFixed(2)} A</b><br>Power: <b>${(v.volts * v.volts / v.ohms).toFixed(2)} W</b>`);
  calcT("Science & geo", "Projectile motion", [["speed", "Launch speed m/s", 30], ["angle", "Angle °", 45]], (v) => {
    const rad = v.angle * Math.PI / 180, g = 9.81;
    return `Range: <b>${(v.speed * v.speed * Math.sin(2 * rad) / g).toFixed(1)} m</b><br>Max height: ${(Math.pow(v.speed * Math.sin(rad), 2) / (2 * g)).toFixed(1)} m<br>Flight time: ${(2 * v.speed * Math.sin(rad) / g).toFixed(2)} s`; });
  calcT("Science & geo", "Distance & bearing between places", [["lat1", "Lat 1", 40.7128], ["lon1", "Lon 1", -74.006], ["lat2", "Lat 2", 51.5074], ["lon2", "Lon 2", -0.1278]], (v) => {
    const R = 6371, rad = (d) => d * Math.PI / 180;
    const dLat = rad(v.lat2 - v.lat1), dLon = rad(v.lon2 - v.lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(v.lat1)) * Math.cos(rad(v.lat2)) * Math.sin(dLon / 2) ** 2;
    const dist = 2 * R * Math.asin(Math.sqrt(a));
    const y = Math.sin(dLon) * Math.cos(rad(v.lat2));
    const x = Math.cos(rad(v.lat1)) * Math.sin(rad(v.lat2)) - Math.sin(rad(v.lat1)) * Math.cos(rad(v.lat2)) * Math.cos(dLon);
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return `Distance: <b>${dist.toFixed(0)} km</b> (${(dist * 0.621).toFixed(0)} mi)<br>Initial bearing: <b>${bearing.toFixed(0)}°</b>`; });
  calcT("Science & geo", "Geohash encoder", [["lat", "Latitude", 40.7128], ["lon", "Longitude", -74.006], ["prec", "Precision 1–12", 7]], (v) => {
    const A = "0123456789bcdefghjkmnpqrstuvwxyz";
    let latR = [-90, 90], lonR = [-180, 180], hash = "", bits = 0, ch = 0, even = true;
    while (hash.length < Math.min(12, Math.max(1, v.prec))) {
      if (even) { const mid = (lonR[0] + lonR[1]) / 2; if (v.lon >= mid) { ch = ch * 2 + 1; lonR[0] = mid; } else { ch *= 2; lonR[1] = mid; } }
      else { const mid = (latR[0] + latR[1]) / 2; if (v.lat >= mid) { ch = ch * 2 + 1; latR[0] = mid; } else { ch *= 2; latR[1] = mid; } }
      even = !even; if (++bits === 5) { hash += A[ch]; bits = 0; ch = 0; }
    }
    return `Geohash: <b>${hash}</b>`; });

  /* ---------- Galaxy hub + command palette ---------- */
  function openGalaxy() {
    const body = panel("Nexus Galaxy — 99 new updates",
      `<input id="galaxyQ" placeholder="Filter tools…" style="width:100%;margin-bottom:6px"><div class="galaxy-grid" id="galaxyGrid"></div>`);
    const render = (q) => { let lastCat = "";
      const grid = $g("#galaxyGrid", body); if (!grid) return;
      grid.innerHTML = TOOLS.filter((t) => !q || t.label.toLowerCase().includes(q.toLowerCase()))
        .map((t) => { const head = t.cat !== lastCat ? `<div class="galaxy-cat">${esc(t.cat)}</div>` : ""; lastCat = t.cat;
          return head + `<button class="galaxy-tool" data-galaxy="${esc(t.label)}">${esc(t.label)}</button>`; }).join("") || "<p class='muted'>No tools match.</p>"; };
    render("");
    const gq = $g("#galaxyQ", body); if (gq) gq.addEventListener("input", (e) => render(e.target.value));
    body.addEventListener("click", (e) => { const btn = e.target.closest("[data-galaxy]");
      if (btn) { const t = TOOLS.find((x) => x.label === btn.dataset.galaxy); if (t) t.fn(); } });
  }
  window.Galaxy = { open: openGalaxy, tools: TOOLS, count: TOOLS.length };
  const toolbar = document.querySelector(".nx-toolbar");
  if (toolbar) { const btn = document.createElement("button");
    btn.type = "button"; btn.className = "g-btn"; btn.id = "galaxyBtn"; btn.textContent = "🌌 Galaxy tools";
    btn.onclick = openGalaxy; toolbar.appendChild(btn); }
  if (window.Mega && Mega.registerCommand) {
    Mega.registerCommand("Galaxy tools", openGalaxy);
    TOOLS.forEach((t) => Mega.registerCommand(t.label, t.fn));
  } else if (typeof COMMANDS !== "undefined") {
    COMMANDS.push(["Galaxy tools", openGalaxy]);
    TOOLS.forEach((t) => COMMANDS.push([t.label, t.fn]));
  }
})();

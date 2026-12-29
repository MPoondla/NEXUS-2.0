// Nexus 2.0 Companion for Windows (Node version — no PowerShell script files,
// nothing to unblock, never disable antivirus for this).
//
// First time:  node nexus-companion.js --setup
//   Asks for your Nexus server URL + companion token (typed only on this PC),
//   tests the connection, saves nexus-companion-config.json next to this file,
//   and adds auto-start at Windows login (Startup folder .bat).
// Normal run:  node nexus-companion.js
// Remove auto-start: node nexus-companion.js --uninstall
// EMERGENCY STOP: Ctrl+C, close the window, or create a file named
//   nexus-companion.stop next to this file — it stops within seconds.
//
// Safety: whitelisted actions ONLY. No arbitrary shell/PowerShell commands.
// File access is limited to allowed folders in the config. Every action is
// written to nexus-companion.log. The token lives only in the local config.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const readline = require("readline");
const { execFile, spawn } = require("child_process");

const HERE = __dirname;
const CONFIG_PATH = path.join(HERE, "nexus-companion-config.json");
const LOG_PATH = path.join(HERE, "nexus-companion.log");
const STOP_PATH = path.join(HERE, "nexus-companion.stop");
const VERSION = "2.1.0";
const IS_WIN = process.platform === "win32";

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try { fs.appendFileSync(LOG_PATH, line + "\n"); } catch {}
}
function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => rl.question(q, (a) => { rl.close(); res(String(a).trim()); }));
}
function defaultAllowedFolders() {
  const home = os.homedir();
  return [home, path.join(home, "Desktop"), path.join(home, "Documents"), path.join(home, "Downloads"), HERE];
}
function loadConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")); } catch {}
  if (process.env.NEXUS_SERVER) cfg.server = process.env.NEXUS_SERVER;
  if (process.env.NEXUS_COMPANION_TOKEN) cfg.token = process.env.NEXUS_COMPANION_TOKEN;
  if (process.argv[2] && /^https?:\/\//.test(process.argv[2])) cfg.server = process.argv[2];
  if (process.argv[3] && !process.argv[3].startsWith("--")) cfg.token = process.argv[3];
  cfg.server = String(cfg.server || "").replace(/\/+$/, "").replace("-0xe6.onrender.com", "-xwhb.onrender.com");
  cfg.token = String(cfg.token || "").trim();
  if (!Array.isArray(cfg.allowedFolders) || !cfg.allowedFolders.length) cfg.allowedFolders = defaultAllowedFolders();
  return cfg;
}
function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2));
  try { fs.chmodSync(CONFIG_PATH, 0o600); } catch {}
}

/* ---------- Windows helpers (fixed scripts, validated params only) ---------- */
function ps(script) {
  if (!IS_WIN) return Promise.reject(new Error("This action needs Windows; companion is running on " + process.platform + "."));
  return new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script],
      { maxBuffer: 20 * 1024 * 1024, timeout: 30000, windowsHide: true },
      (err, stdout, stderr) => err ? reject(new Error(String(stderr || err.message).slice(0, 500))) : resolve(String(stdout).trim()));
  });
}
const esc = (s) => String(s).replace(/'/g, "''");
const clampInt = (v, lo, hi, dflt) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };

/* ---------- allowed-folder guard ---------- */
function allowedPath(cfg, p) {
  const home = os.homedir();
  let target = String(p || "").trim();
  if (!target) target = home;
  target = target.replace(/^~(?=$|[\\/])/, home);
  const resolved = path.resolve(target);
  const ok = cfg.allowedFolders.some((f) => {
    const root = path.resolve(String(f).replace(/^~(?=$|[\\/])/, home));
    return resolved === root || resolved.startsWith(root + path.sep);
  });
  if (!ok) throw new Error("Path is outside the companion's allowed folders: " + resolved);
  return resolved;
}

/* ---------- safe shell allowlist (fixed commands, no user shell text) ---------- */
const SAFE_COMMANDS = {
  whoami: IS_WIN ? ["whoami.exe", []] : ["whoami", []],
  hostname: IS_WIN ? ["hostname.exe", []] : ["hostname", []],
  ipconfig: IS_WIN ? ["ipconfig.exe", []] : ["ifconfig", []],
  ping_gateway: IS_WIN ? ["ping.exe", ["-n", "2", "8.8.8.8"]] : ["ping", ["-c", "2", "8.8.8.8"]],
  disk_free: IS_WIN ? ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Get-PSDrive -PSProvider FileSystem | Select-Object Name,@{n='FreeGB';e={[math]::Round($_.Free/1GB,1)}},@{n='UsedGB';e={[math]::Round($_.Used/1GB,1)}} | Format-Table -AutoSize | Out-String"]] : ["df", ["-h", "/"]],
  uptime: IS_WIN ? ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "[math]::Round(((Get-Date)-(Get-CimInstance Win32_OperatingSystem).LastBootUpTime).TotalHours,1)"]] : ["uptime", []],
};

/* ---------- actions (whitelist) ---------- */
async function runAction(cfg, cmd) {
  const p = cmd.params || {};
  switch (cmd.action) {
    case "screenshot": {
      const b64 = await ps("Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp=New-Object System.Drawing.Bitmap($b.Width,$b.Height); $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $ms=New-Object System.IO.MemoryStream; $bmp.Save($ms,[System.Drawing.Imaging.ImageFormat]::Jpeg); [Convert]::ToBase64String($ms.ToArray())");
      return { result: "Screenshot captured.", screenshot: "data:image/jpeg;base64," + b64 };
    }
    case "open_url": {
      const url = String(p.url || "");
      if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new Error("Only http(s) URLs can be opened.");
      if (IS_WIN) spawn("cmd.exe", ["/c", "start", "", url], { detached: true, stdio: "ignore", windowsHide: true }).unref();
      else spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
      return { result: "Opened " + url };
    }
    case "open_app": {
      const app = String(p.app || "").trim();
      if (!/^[A-Za-z0-9 ._\-]{1,60}$/.test(app)) throw new Error("App name not allowed (letters/numbers/spaces only).");
      if (!IS_WIN) throw new Error("open_app needs Windows.");
      spawn("cmd.exe", ["/c", "start", "", app], { detached: true, stdio: "ignore", windowsHide: true }).unref();
      return { result: "Opened app: " + app };
    }
    case "mouse_move":
    case "mouse_click": {
      const x = clampInt(p.x, 0, 10000, 0), y = clampInt(p.y, 0, 10000, 0);
      let s = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Cursor]::Position=New-Object System.Drawing.Point(${x},${y})`;
      if (cmd.action === "mouse_click") {
        const btn = p.button === "right" ? [8, 16] : [2, 4];
        s += `; Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,uint d,System.IntPtr e);' -Name M -Namespace N; [N.M]::mouse_event(${btn[0]},0,0,0,[System.IntPtr]::Zero); [N.M]::mouse_event(${btn[1]},0,0,0,[System.IntPtr]::Zero)`;
      }
      await ps(s);
      return { result: `${cmd.action} at ${x},${y}` };
    }
    case "type_text": {
      const text = String(p.text || "").slice(0, 2000);
      const t = text.replace(/([+^%~(){}])/g, "{$1}").replace(/\r?\n/g, "{ENTER}");
      await ps(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${esc(t)}')`);
      return { result: "Typed " + text.length + " characters." };
    }
    case "key_press": {
      const key = String(p.key || "ENTER").toUpperCase();
      if (!/^[A-Z0-9_ ]{1,20}$/.test(key)) throw new Error("Key not allowed.");
      const send = key.length === 1 ? key.toLowerCase() : `{${key}}`;
      await ps(`Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${esc(send)}')`);
      return { result: "Pressed " + key };
    }
    case "list_files": {
      const dir = allowedPath(cfg, p.path);
      const entries = fs.readdirSync(dir, { withFileTypes: true }).slice(0, 200)
        .map((e) => (e.isDirectory() ? "[folder] " : "[file] ") + e.name);
      return { result: dir + "\n" + (entries.join("\n") || "(empty)") };
    }
    case "read_file": {
      const file = allowedPath(cfg, p.path);
      const st = fs.statSync(file);
      if (!st.isFile()) throw new Error("Not a file.");
      if (st.size > 512 * 1024) throw new Error("File too large to read (512KB limit).");
      return { result: fs.readFileSync(file, "utf8").slice(0, 20000) };
    }
    case "write_file": {
      const file = allowedPath(cfg, p.path);
      const content = String(p.content || "");
      if (content.length > 512 * 1024) throw new Error("Content too large (512KB limit).");
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
      return { result: "Wrote " + content.length + " characters to " + file };
    }
    case "delete_file": { // danger: admin extra-confirm server-side; Recycle Bin on Windows
      const file = allowedPath(cfg, p.path);
      if (IS_WIN) await ps(`Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile('${esc(file)}','OnlyErrorDialogs','SendToRecycleBin')`);
      else fs.unlinkSync(file);
      return { result: "Moved to Recycle Bin: " + file };
    }
    case "system_info": {
      const cpus = os.cpus();
      return { result: [
        "Computer: " + os.hostname(),
        "System: " + os.type() + " " + os.release() + " (" + os.arch() + ")",
        "CPU: " + (cpus[0] ? cpus[0].model : "?") + " x" + cpus.length,
        "RAM free/total: " + Math.round(os.freemem() / 1073741824 * 10) / 10 + "GB / " + Math.round(os.totalmem() / 1073741824 * 10) / 10 + "GB",
        "Uptime hours: " + Math.round(os.uptime() / 360) / 10,
        "Companion version: " + VERSION,
      ].join("\n") };
    }
    case "run_safe": {
      const entry = SAFE_COMMANDS[String(p.command || "")];
      if (!entry) throw new Error("Command not in safe allowlist. Allowed: " + Object.keys(SAFE_COMMANDS).join(", "));
      const out = await new Promise((resolve, reject) => {
        execFile(entry[0], entry[1], { timeout: 20000, maxBuffer: 1024 * 1024, windowsHide: true },
          (err, stdout, stderr) => err ? reject(new Error(String(stderr || err.message).slice(0, 500))) : resolve(String(stdout).trim()));
      });
      return { result: out.slice(0, 10000) || "(no output)" };
    }
    case "volume": {
      const level = clampInt(p.level, 0, 100, 50);
      // SendKeys volume steps are relative; use nircmd-free approach: mute toggle + step keys toward target is imprecise,
      // so set via SoundVolumeView-less WMI is not reliable — use media keys in 2% steps from mute baseline is disruptive.
      // Honest approach: adjust by relative steps if p.delta given, else report limit.
      if (p.delta !== undefined) {
        const steps = clampInt(Math.round(Number(p.delta) / 2), -50, 50, 0);
        const key = steps >= 0 ? "{VOLUME_UP}" : "{VOLUME_DOWN}";
        await ps(`Add-Type -AssemblyName System.Windows.Forms; 1..${Math.max(1, Math.abs(steps))} | ForEach-Object { [System.Windows.Forms.SendKeys]::SendWait('${key}') }`);
        return { result: "Volume adjusted by about " + (steps * 2) + "%." };
      }
      throw new Error("Exact volume % is not reliable without extra tools; use delta (e.g. +10 / -10). Requested level " + level + " not applied.");
    }
    case "brightness": {
      const level = clampInt(p.level, 0, 100, 70);
      await ps(`(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1,${level})`);
      return { result: "Brightness set to " + level + "% (laptop screens; external monitors may ignore)." };
    }
    case "lock": {
      await ps("rundll32.exe user32.dll,LockWorkStation");
      return { result: "PC locked." };
    }
    case "sleep": { // danger-confirmed server-side
      await ps("rundll32.exe powrprof.dll,SetSuspendState 0,1,0");
      return { result: "PC going to sleep." };
    }
    case "shutdown": { // danger-confirmed server-side
      if (!IS_WIN) throw new Error("shutdown needs Windows.");
      spawn("shutdown.exe", ["/s", "/t", "30", "/c", "Nexus companion shutdown (approved in Nexus Tools). Run shutdown /a to cancel."], { detached: true, stdio: "ignore", windowsHide: true }).unref();
      return { result: "Shutdown in 30 seconds (cancel with shutdown /a on the PC)." };
    }
    case "stop":
      return { result: "Companion stopped by Nexus.", stop: true };
    default:
      throw new Error("Unknown or disallowed action: " + cmd.action);
  }
}

/* ---------- server talk ---------- */
async function api(cfg, method, p, body) {
  const r = await fetch(cfg.server + p, {
    method,
    headers: { "Content-Type": "application/json", "X-Companion-Token": cfg.token },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ("HTTP " + r.status));
  return data;
}

async function setup() {
  console.log("Nexus Companion setup — your token stays on this PC only. Never paste it in chat.");
  const existing = loadConfig();
  const server = (await ask(`Nexus server URL [${existing.server || "https://nexus-2-0-xwhb.onrender.com"}]: `)) || existing.server || "https://nexus-2-0-xwhb.onrender.com";
  const token = await ask("Companion token (from Render Environment NEXUS_COMPANION_TOKEN, typed only here): ");
  const cfg = { server: server.replace(/\/+$/, ""), token: token.trim(), allowedFolders: existing.allowedFolders };
  if (cfg.token.length < 16) { console.log("Token looks too short (16+ characters). Setup cancelled."); process.exit(1); }
  process.stdout.write("Testing connection... ");
  try {
    await api(cfg, "POST", "/api/companion/heartbeat", { name: os.hostname(), version: VERSION, platform: process.platform });
    console.log("connected ✅");
  } catch (e) {
    console.log("FAILED: " + e.message);
    console.log("Check the URL and that NEXUS_COMPANION_TOKEN in Render matches exactly. Setup cancelled.");
    process.exit(1);
  }
  saveConfig(cfg);
  console.log("Saved config: " + CONFIG_PATH);
  if (IS_WIN) {
    const startup = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
    try {
      fs.mkdirSync(startup, { recursive: true });
      const bat = path.join(startup, "NexusCompanion.bat");
      fs.writeFileSync(bat, `@echo off\r\ntitle Nexus Companion (close window or Ctrl+C to stop)\r\ncd /d "${HERE}"\r\nnode "${path.join(HERE, "nexus-companion.js")}"\r\npause\r\n`);
      console.log("Auto-start installed: " + bat + " (starts at Windows login)");
    } catch (e) { console.log("Auto-start install failed: " + e.message); }
  }
  const start = await ask("Start companion now? (y/n): ");
  if (/^y/i.test(start)) return run(cfg);
  console.log("Done. Run: node nexus-companion.js");
}

function uninstall() {
  if (IS_WIN) {
    const bat = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "NexusCompanion.bat");
    try { fs.unlinkSync(bat); console.log("Auto-start removed."); } catch { console.log("No auto-start file found."); }
  }
  console.log("Config/log left in place; delete nexus-companion-config.json yourself if you want the token gone.");
}

async function run(cfg) {
  if (!cfg.server || cfg.token.length < 16) {
    console.log("Not set up yet. Run: node nexus-companion.js --setup");
    process.exit(1);
  }
  try { fs.unlinkSync(STOP_PATH); } catch {}
  log(`Nexus companion v${VERSION} on ${os.hostname()} -> ${cfg.server}. Ctrl+C / close window / nexus-companion.stop file = emergency stop.`);
  let backoff = 2000;
  while (true) {
    if (fs.existsSync(STOP_PATH)) { log("Stop file found — companion stopped."); process.exit(0); }
    try {
      await api(cfg, "POST", "/api/companion/heartbeat", { name: os.hostname(), version: VERSION, platform: process.platform });
      const data = await api(cfg, "GET", "/api/companion/poll");
      backoff = 2000;
      const cmd = data.command;
      if (cmd) {
        log(`Action from Nexus (${cmd.source || "manual"}): ${cmd.action}`);
        let ok = true, out = { result: "done" };
        try { out = await runAction(cfg, cmd); }
        catch (e) { ok = false; out = { result: e.message }; }
        log(`  -> ${ok ? "ok" : "error"}: ${String(out.result).slice(0, 200)}`);
        await api(cfg, "POST", "/api/companion/result", { id: cmd.id, ok, result: String(out.result), screenshot: out.screenshot || undefined })
          .catch((e) => log("Result send failed: " + e.message));
        if (out.stop) { log("Stopped by Nexus."); process.exit(0); }
      }
    } catch (e) {
      log("Waiting for server... " + e.message);
      await new Promise((r) => setTimeout(r, backoff));
      backoff = Math.min(backoff * 2, 60000);
      continue;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
}

if (require.main === module) {
  if (process.argv.includes("--setup")) setup();
  else if (process.argv.includes("--uninstall")) uninstall();
  else run(loadConfig());
}
module.exports = { runAction, allowedPath, SAFE_COMMANDS, VERSION };

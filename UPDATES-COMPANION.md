# Companion + AI computer control + Mega/Super Intelligence

## 🖥️ Companion v2.1 (Node, Windows)
- Setup wizard (`--setup` / double-click `nexus-companion-setup.bat`): asks
  server URL + companion token typed only on the PC, tests connection, saves
  local config, installs auto-start at Windows login. `--uninstall` removes it.
- Heartbeat + reconnect with backoff; online/offline + PC name/version in
  Tools and `/health`.
- Whitelisted actions only: screenshot, open URL/app, mouse move/click,
  type text, key press, list/read/write files (allowed folders only),
  system info, safe commands (whoami/hostname/ipconfig/ping/disk/uptime),
  volume delta, brightness, lock, stop; delete (Recycle Bin)/sleep/shutdown
  are danger actions needing extra confirmation.
- No arbitrary shell/PowerShell. Every action logged on PC + Nexus audit.
- Kill switch: Ctrl+C, close window, or `nexus-companion.stop` file.
- Old PowerShell companion files removed (Defender-quarantined; never disable
  antivirus).

## 🤖 AI control when needed (approval-gated)
- Tools → Computer control: describe a goal → Nexus AI proposes 1–6 steps →
  **nothing runs until Murali approves the batch** (deny button too).
- Approvals expire in 5 minutes; approved-but-unrun commands expire in
  5 minutes; queue is in-memory so a server restart clears stale commands —
  they can never run on first connect. Clear-queue button included.
- Manual control panel kept. Admin password + companion token both required,
  rate limits + anti-abuse apply.

## 🧠 Mega / Super Intelligence (one Nexus AI®)
- Intelligence selector in AI chat: Auto (by question difficulty) / Normal /
  Mega / Super. No model-picker clutter; normal-speed voice unchanged.
- **Mega**: 3 parallel drafters (reasoning/writing/fact-check models via the
  router) + judge synthesizer; fact-check against live sources + citations
  when live search is on; confidence line.
- **Super**: plan → research → draft → reflection critique → verified final,
  with stage updates, confidence + sources.
- Honest: strongest free models combined, not literal superintelligence.
  If free quota/models are unavailable it says so — never a fake answer.

# Nexus Companion — setup (5 minutes, one time)

Lets Nexus AI® control your PC **when you approve it** in Tools. Nothing runs
without your approval. Emergency stop any time: close the companion window,
press Ctrl+C in it, or create a file named `nexus-companion.stop` next to it.

## Steps

1. **Install Node.js** (skip if already installed): https://nodejs.org → LTS → install with default options.
2. In Nexus, open **Tools → Computer control** (unlock admin) and download:
   - `nexus-companion.js`
   - `nexus-companion-setup.bat`
   Put both in the **same folder** (e.g. `Documents\NexusCompanion`).
3. **Double-click `nexus-companion-setup.bat`.**
   - It asks for your Nexus server URL (press Enter for the default,
     `https://nexus-2-0-xwhb.onrender.com`).
   - It asks for the companion token: copy `NEXUS_COMPANION_TOKEN` from
     Render → your Nexus service → Environment, and paste it **only into
     that window on your PC**. Never paste it in chat.
   - It tests the connection, saves the config on your PC, and installs
     auto-start at Windows login.
4. Say **y** to start now. Tools → Computer control should show
   **🟢 Companion online**.
5. Try it: type a goal under "Ask Nexus AI to control my PC", click
   **AI propose steps**, then **✅ Approve batch**. Watch it happen.

## Safety

- Admin password + companion token both required.
- AI steps wait for your approval; approvals expire in 5 minutes.
- Stale/queued commands expire and never run later.
- Dangerous actions (delete / sleep / shutdown) need extra confirmation;
  delete goes to the Recycle Bin.
- Files only inside allowed folders (your home, Desktop, Documents,
  Downloads, companion folder — edit `nexus-companion-config.json` to change).
- No arbitrary shell/PowerShell commands — whitelisted actions only.
- Every action is logged in `nexus-companion.log` on your PC and in Nexus audit.
- Never disable antivirus for this. If Windows warns, stop and ask — the
  Node companion is designed to not need any unblocking.

## Remove auto-start

Run `node nexus-companion.js --uninstall` in the companion folder.

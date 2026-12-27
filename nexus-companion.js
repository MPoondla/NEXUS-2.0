// Nexus 2.0 Companion (Node version for Windows)
// Run: node nexus-companion.js
// It asks for your Nexus server URL and companion token. Never share the token.
// EMERGENCY STOP: close this window or press Ctrl+C.
const readline = require('readline');
const { execFile, spawn } = require('child_process');

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(res => rl.question(q, a => { rl.close(); res(a.trim()); }));
}
function ps(script) {
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', script], { maxBuffer: 20 * 1024 * 1024, timeout: 30000 },
      (err, stdout, stderr) => err ? reject(new Error(stderr || err.message)) : resolve(stdout.trim()));
  });
}
const esc = s => String(s).replace(/'/g, "''");

async function main() {
  let server = process.argv[2] || await ask('Nexus server URL (https://...): ');
  server = server.replace(/\/+$/, '');
  const token = process.argv[3] || await ask('Companion token: ');
  console.log('Nexus companion connected to ' + server + ' - Ctrl+C or close window to stop.');

  async function sendResult(id, ok, result, screenshot) {
    const body = { id, ok, result: String(result) };
    if (screenshot) body.screenshot = screenshot;
    await fetch(server + '/api/companion/result', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Companion-Token': token },
      body: JSON.stringify(body)
    }).catch(e => console.log('Result send failed: ' + e.message));
  }

  while (true) {
    try {
      const r = await fetch(server + '/api/companion/poll', { headers: { 'X-Companion-Token': token } });
      const data = await r.json();
      const cmd = data.command;
      if (cmd) {
        console.log('Command: ' + cmd.action);
        let ok = true, result = 'done', shot = null;
        try {
          const p = cmd.params || {};
          if (cmd.action === 'screenshot') {
            const b64 = await ps("Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $bmp=New-Object System.Drawing.Bitmap($b.Width,$b.Height); $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $ms=New-Object System.IO.MemoryStream; $bmp.Save($ms,[System.Drawing.Imaging.ImageFormat]::Jpeg); [Convert]::ToBase64String($ms.ToArray())");
            shot = 'data:image/jpeg;base64,' + b64;
            result = 'Screenshot captured.';
          } else if (cmd.action === 'open_url') {
            spawn('cmd.exe', ['/c', 'start', '', String(p.url)], { detached: true, stdio: 'ignore' }).unref();
          } else if (cmd.action === 'open_app') {
            spawn('cmd.exe', ['/c', 'start', '', String(p.app)], { detached: true, stdio: 'ignore' }).unref();
          } else if (cmd.action === 'mouse_move' || cmd.action === 'mouse_click') {
            let s = "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Cursor]::Position=New-Object System.Drawing.Point(" + (parseInt(p.x) || 0) + "," + (parseInt(p.y) || 0) + ")";
            if (cmd.action === 'mouse_click') s += "; Add-Type -MemberDefinition '[DllImport(\"user32.dll\")] public static extern void mouse_event(uint f,uint x,uint y,uint d,System.IntPtr e);' -Name M -Namespace N; [N.M]::mouse_event(2,0,0,0,[System.IntPtr]::Zero); [N.M]::mouse_event(4,0,0,0,[System.IntPtr]::Zero)";
            await ps(s);
          } else if (cmd.action === 'type_text') {
            const t = String(p.text || '').replace(/([+^%~(){}])/g, '{$1}');
            await ps("Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('" + esc(t) + "')");
          } else if (cmd.action === 'key_press') {
            await ps("Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{" + esc(p.key || 'ENTER') + "}')");
          } else if (cmd.action === 'powershell') {
            ok = false; result = 'PowerShell commands are disabled in this companion.';
          } else if (cmd.action === 'stop') {
            await sendResult(cmd.id, true, 'Companion stopped.', null);
            console.log('Stopped by Nexus.');
            process.exit(0);
          } else { ok = false; result = 'Unknown action.'; }
        } catch (e) { ok = false; result = e.message; }
        await sendResult(cmd.id, ok, result, shot);
      }
    } catch (e) {
      console.log('Waiting for server... ' + e.message);
      await new Promise(r => setTimeout(r, 5000));
    }
    await new Promise(r => setTimeout(r, 2000));
  }
}
main();

# Nexus 2.0 Companion (Windows)
# Lets Nexus Tools control THIS pc: screenshot, open URL/app, mouse, typing, keys, PowerShell.
# Run:  powershell -ExecutionPolicy Bypass -File .\nexus-companion.ps1 -Server https://YOUR-NEXUS.onrender.com
# It asks for the companion token (same value as NEXUS_COMPANION_TOKEN in the host). Never share it.
# EMERGENCY STOP: close this window or press Ctrl+C.
param([string]$Server = "", [string]$Token = "")
if (-not $Server) { $Server = Read-Host "Nexus server URL (https://...)" }
$Server = $Server.TrimEnd("/")
if (-not $Token) {
  $secure = Read-Host "Companion token" -AsSecureString
  $Token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class NexusMouse {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, IntPtr extra);
}
"@
function Send-Result($id, $ok, $result, $screenshot) {
  $body = @{ id = $id; ok = $ok; result = [string]$result }
  if ($screenshot) { $body.screenshot = $screenshot }
  try { Invoke-RestMethod -Method Post -Uri "$Server/api/companion/result" -Headers @{ "X-Companion-Token" = $Token } -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 5) | Out-Null } catch { Write-Host "Result send failed: $($_.Exception.Message)" }
}
function Get-Screenshot {
  $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
  $gfx = [System.Drawing.Graphics]::FromImage($bmp)
  $gfx.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $gfx.Dispose(); $bmp.Dispose()
  return "data:image/jpeg;base64," + [Convert]::ToBase64String($ms.ToArray())
}
Write-Host "Nexus companion connected to $Server — Ctrl+C or close window to stop."
while ($true) {
  try {
    $poll = Invoke-RestMethod -Method Get -Uri "$Server/api/companion/poll" -Headers @{ "X-Companion-Token" = $Token } -TimeoutSec 20
    $cmd = $poll.command
    if ($cmd) {
      Write-Host "Command: $($cmd.action)"
      $shot = $null; $result = "done"; $ok = $true
      try {
        switch ($cmd.action) {
          "screenshot" { $shot = Get-Screenshot; $result = "Screenshot captured." }
          "open_url"   { Start-Process ([string]$cmd.params.url) }
          "open_app"   { Start-Process ([string]$cmd.params.app) }
          "mouse_move" { [NexusMouse]::SetCursorPos([int]$cmd.params.x, [int]$cmd.params.y) | Out-Null }
          "mouse_click" {
            [NexusMouse]::SetCursorPos([int]$cmd.params.x, [int]$cmd.params.y) | Out-Null
            Start-Sleep -Milliseconds 150
            [NexusMouse]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero)
            [NexusMouse]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero)
          }
          "type_text"  { [System.Windows.Forms.SendKeys]::SendWait(([string]$cmd.params.text) -replace '([+^%~(){}])', '{$1}') }
          "key_press"  { [System.Windows.Forms.SendKeys]::SendWait("{$([string]$cmd.params.key)}") }
          "powershell" {
            $out = Invoke-Expression ([string]$cmd.params.command) 2>&1 | Out-String
            $result = $out.Substring(0, [Math]::Min(8000, $out.Length))
          }
          "stop" { Send-Result $cmd.id $true "Companion stopped." $null; Write-Host "Stopped by Nexus."; exit 0 }
          default { $ok = $false; $result = "Unknown action." }
        }
      } catch { $ok = $false; $result = $_.Exception.Message }
      Send-Result $cmd.id $ok $result $shot
    }
  } catch {
    Write-Host "Waiting for server... $($_.Exception.Message)"
    Start-Sleep -Seconds 5
  }
  Start-Sleep -Seconds 2
}

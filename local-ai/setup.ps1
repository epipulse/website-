# Sets up the free laptop AI for Epinava. Everything large goes on drive D (or the drive you pass with -Root).
#   Run once in PowerShell:  powershell -ExecutionPolicy Bypass -File setup.ps1
#   Options: -Root "E:\epinava-local-ai"   -Model "qwen2.5:3b" (smaller, faster, less careful)   -At "07:00"   -WithBrowser
param(
  [string]$Root = "D:\epinava-local-ai",
  [string]$Model = "qwen2.5:7b",
  [string]$At = "07:00",
  [switch]$WithBrowser,
  [string]$Installer = ""   # an OllamaSetup.exe you already downloaded, e.g. -Installer "D:\Downloads\OllamaSetup.exe"
)
$ErrorActionPreference = "Stop"
$App = Join-Path $Root "ollama"          # the Ollama program
$Models = Join-Path $Root "models"       # the AI model (about 5 GB)
$Site = Join-Path $Root "website"        # the checker's own small copy of the website code and data
$Browsers = Join-Path $Root "browsers"   # the hidden browser, only with -WithBrowser
New-Item -ItemType Directory -Force $Root, $Models | Out-Null

Write-Host "1/5  Where things go: $Root"
[Environment]::SetEnvironmentVariable("OLLAMA_MODELS", $Models, "User")
[Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "https://epinava.org", "User")   # lets admin.html talk to Ollama too
$env:OLLAMA_MODELS = $Models

Write-Host "2/5  Ollama"
$exe = Join-Path $App "ollama.exe"
if (-not (Test-Path $exe)) {
  if ($Installer -and (Test-Path $Installer)) { $setup = $Installer } else {
    $setup = Join-Path $Root "OllamaSetup.exe"
    Write-Host "     Downloading the Ollama installer from ollama.com (about 1 GB)..."
    Invoke-WebRequest "https://ollama.com/download/OllamaSetup.exe" -OutFile $setup -UseBasicParsing
  }
  Write-Host "     Installing into $App (an installer window may open; accept it)..."
  # wait for the installer only: it starts Ollama's tray app, which keeps running (Start-Process -Wait would wait for it too)
  (Start-Process $setup -ArgumentList "/DIR=`"$App`"", "/SILENT" -PassThru).WaitForExit()
  if ($setup -ne $Installer) { Remove-Item $setup -Force }
}
if (-not (Test-Path $exe)) { throw "Ollama was not installed in $App. Run the installer again, or pass -Root with another folder." }
# start the Ollama server with the model folder on D (the tray app may have started with the old setting)
Get-Process "ollama*" -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Process $exe -ArgumentList "serve" -WindowStyle Hidden
Start-Sleep 5

Write-Host "3/5  The AI model $Model (about 5 GB, into $Models)"
& $exe pull $Model
[Environment]::SetEnvironmentVariable("EPINAVA_MODEL", $Model, "User")

Write-Host "4/5  The checker's copy of the website (only code and data, no pages)"
if (-not (Test-Path (Join-Path $Site ".git"))) {
  git clone --depth 1 --filter=blob:none --sparse https://github.com/epipulse/website-.git $Site
  git -C $Site sparse-checkout set scripts local-ai data docs/data
} else { git -C $Site pull -q }
# pypdf reads PDF calls; playwright drives the Edge or Chrome already on this laptop, hidden and with an empty profile,
# for pages built by scripts (no browser download)
python -m pip install --quiet --user pypdf playwright
if ($WithBrowser) {
  # only if neither Edge nor Chrome is installed: download Playwright's own Chromium to drive D
  [Environment]::SetEnvironmentVariable("PLAYWRIGHT_BROWSERS_PATH", $Browsers, "User")
  $env:PLAYWRIGHT_BROWSERS_PATH = $Browsers
  python -m playwright install chromium
}

Write-Host "5/5  Daily run at $At (or as soon as the laptop is on after that)"
$run = Join-Path $Root "run.cmd"
@"
@echo off
rem Epinava laptop AI: started by Windows Task Scheduler. The log is in $Root\last-run.txt
set OLLAMA_MODELS=$Models
set PYTHONIOENCODING=utf-8
set EPINAVA_MODEL=$Model
set PLAYWRIGHT_BROWSERS_PATH=$Browsers
tasklist /fi "imagename eq ollama.exe" | find /i "ollama.exe" >nul || start "" /b "$exe" serve
timeout /t 5 /nobreak >nul
git -C "$Site" pull -q
python "$Site\local-ai\check_cards.py" > "$Root\last-run.txt" 2>&1
"@ | Set-Content -Encoding ASCII $run
$action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"$run`""
$trigger = New-ScheduledTaskTrigger -Daily -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 4)
Register-ScheduledTask -TaskName "Epinava laptop AI" -Action $action -Trigger $trigger -Settings $settings -Description "Free local AI checks Epinava cards (local-ai/check_cards.py)" -Force | Out-Null

Write-Host ""
Write-Host "Done. Try it now with:  `"$run`""
Write-Host "Then read $Root\last-run.txt. Ollama and the model are in $Root; nothing large was put on drive C."

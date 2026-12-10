@echo off
rem Backup JSON data and uploads, keep the latest 7 archives.
setlocal

set "ROOT=%~dp0..\.."
pushd "%ROOT%" || (echo [ERROR] cannot enter project root & pause & exit /b 1)
set "ROOT=%CD%"
popd

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root='%ROOT%'; $dest=Join-Path $root 'backups'; New-Item -ItemType Directory -Force -Path $dest | Out-Null;" ^
  "$stamp=Get-Date -Format 'yyyyMMdd-HHmmss'; $zip=Join-Path $dest ('skilllink-' + $stamp + '.zip');" ^
  "$items=@(); if (Test-Path (Join-Path $root 'backend\data')) { $items += (Join-Path $root 'backend\data') };" ^
  "if (Test-Path (Join-Path $root 'backend\uploads')) { $items += (Join-Path $root 'backend\uploads') };" ^
  "if ($items.Count -eq 0) { Write-Host 'Nothing to backup'; exit 1 };" ^
  "Compress-Archive -Path $items -DestinationPath $zip -Force;" ^
  "Get-ChildItem (Join-Path $dest '*.zip') | Sort-Object LastWriteTime -Descending | Select-Object -Skip 7 | Remove-Item -Force;" ^
  "Write-Host ('Backup created: ' + $zip)"

echo.
echo Tip: schedule this script in Task Scheduler (daily) for automatic backups.
pause

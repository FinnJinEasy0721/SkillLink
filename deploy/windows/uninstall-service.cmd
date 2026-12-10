@echo off
rem Stop and remove the SkillLink Windows service (run as Administrator).
setlocal

where nssm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] nssm.exe not found in PATH.
  pause
  exit /b 1
)

nssm status SkillLink >nul 2>nul
if errorlevel 1 (
  echo Service "SkillLink" does not exist.
  pause
  exit /b 0
)

echo Stopping service ...
nssm stop SkillLink

echo Removing service ...
nssm remove SkillLink confirm

echo.
echo Done. Data in backend\data and backend\uploads is kept.
pause

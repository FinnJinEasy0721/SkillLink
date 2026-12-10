@echo off
rem One-click deployment for SkillLink (run as Administrator).
rem Double-click this file, or run it from an elevated command prompt.
setlocal

set "SCRIPT=%~dp0deploy-all.ps1"
if not exist "%SCRIPT%" (
  echo [ERROR] deploy-all.ps1 not found next to this file.
  pause
  exit /b 1
)

echo.
echo SkillLink one-click deployment
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" %*

set "RC=%ERRORLEVEL%"
echo.
if not "%RC%"=="0" (
  echo [FAILED] Deployment failed with exit code %RC%. See messages above.
) else (
  echo Done.
)
pause
exit /b %RC%

@echo off
rem Push SkillLink source code from this PC to the Windows server via WinRM.
setlocal

set "SCRIPT=%~dp0deploy-remote.ps1"
if not exist "%SCRIPT%" (
  echo [ERROR] deploy-remote.ps1 not found next to this file.
  pause
  exit /b 1
)

echo.
echo SkillLink - deploy to server (WinRM)
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" %*

set "RC=%ERRORLEVEL%"
echo.
if not "%RC%"=="0" (
  echo [FAILED] exit code %RC%. See messages above.
) else (
  echo Done.
)
pause
exit /b %RC%

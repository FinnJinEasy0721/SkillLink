@echo off
rem One-click: push SkillLink source code to the Windows server and restart the service.
setlocal

set "TARGET=%~dp0deploy\push\deploy-remote.cmd"
if not exist "%TARGET%" (
  echo [ERROR] deploy\push\deploy-remote.cmd not found.
  pause
  exit /b 1
)

call "%TARGET%" %*
exit /b %ERRORLEVEL%

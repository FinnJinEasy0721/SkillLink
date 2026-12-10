@echo off
rem Register SkillLink as a Windows service with NSSM (run as Administrator).
setlocal enabledelayedexpansion

set "ROOT=%~dp0..\.."
pushd "%ROOT%" || (echo [ERROR] cannot enter project root & pause & exit /b 1)
set "ROOT=%CD%"
popd

echo Project root: %ROOT%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] node.exe not found in PATH. Install Node.js LTS first.
  pause
  exit /b 1
)
for /f "delims=" %%i in ('where node') do if not defined NODE_EXE set "NODE_EXE=%%i"
echo Node: %NODE_EXE%

where nssm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] nssm.exe not found in PATH.
  echo         Download from https://nssm.cc/download, unzip, and add the win64 folder to PATH.
  pause
  exit /b 1
)

if not exist "%ROOT%\backend\.env" (
  echo [ERROR] backend\.env not found. Copy deploy\windows\skilllink.env.example to backend\.env and edit it.
  pause
  exit /b 1
)
if not exist "%ROOT%\frontend\dist\index.html" (
  echo [ERROR] frontend build not found. Run: cd frontend ^&^& npm run build
  pause
  exit /b 1
)
if not exist "%ROOT%\backend\node_modules" (
  echo [ERROR] backend dependencies missing. Run: cd backend ^&^& npm install --omit=dev
  pause
  exit /b 1
)

nssm status SkillLink >nul 2>nul
if not errorlevel 1 (
  echo [ERROR] Service "SkillLink" already exists. Use update-service.cmd or uninstall-service.cmd.
  pause
  exit /b 1
)

if not exist "%ROOT%\backend\logs" mkdir "%ROOT%\backend\logs"

echo.
echo Installing service SkillLink ...
nssm install SkillLink "%NODE_EXE%" "src\server.js"
nssm set SkillLink AppDirectory "%ROOT%\backend"
nssm set SkillLink DisplayName "SkillLink"
nssm set SkillLink Description "SkillLink campus skill community (Express API + static frontend)"
nssm set SkillLink Start SERVICE_AUTO_START
nssm set SkillLink AppStdout "%ROOT%\backend\logs\service-out.log"
nssm set SkillLink AppStderr "%ROOT%\backend\logs\service-error.log"
nssm set SkillLink AppRotateFiles 1
nssm set SkillLink AppRotateOnline 1
nssm set SkillLink AppRotateBytes 10485760

echo Starting service ...
nssm start SkillLink

echo.
echo Done. Check service status with: nssm status SkillLink
echo Logs: %ROOT%\backend\logs\service-out.log
echo Open http://localhost/ (or your public IP) to verify.
pause

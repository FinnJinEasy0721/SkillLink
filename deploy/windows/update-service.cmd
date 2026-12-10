@echo off
rem Pull latest code, rebuild frontend, reinstall backend deps, restart the service.
rem Run as Administrator. Adjust the git command if you deploy by copying files.
setlocal

set "ROOT=%~dp0..\.."
pushd "%ROOT%" || (echo [ERROR] cannot enter project root & pause & exit /b 1)
set "ROOT=%CD%"
popd

echo Project root: %ROOT%
echo.

echo [1/5] Stopping service ...
where nssm >nul 2>nul
if not errorlevel 1 (
  nssm stop SkillLink >nul 2>nul
)

echo [2/5] Updating source code ...
if exist "%ROOT%\.git" (
  pushd "%ROOT%"
  git pull --ff-only
  popd
) else (
  echo       No git repository found, skip. Copy new files manually before running this script.
)

echo [3/5] Installing backend production dependencies ...
pushd "%ROOT%\backend"
call npm.cmd install --omit=dev --no-audit --no-fund
if errorlevel 1 (echo [ERROR] backend install failed & popd & pause & exit /b 1)
popd

echo [4/5] Building frontend ...
pushd "%ROOT%\frontend"
call npm.cmd install --no-audit --no-fund
if errorlevel 1 (echo [ERROR] frontend install failed & popd & pause & exit /b 1)
call npm.cmd run build
if errorlevel 1 (echo [ERROR] frontend build failed & popd & pause & exit /b 1)
popd

echo [5/5] Starting service ...
where nssm >nul 2>nul
if not errorlevel 1 (
  nssm start SkillLink
  nssm status SkillLink
) else (
  echo       nssm not found, start manually: cd backend ^&^& set NODE_ENV=production ^&^& node src/server.js
)

echo.
echo Update finished. Check logs: %ROOT%\backend\logs\service-out.log
pause

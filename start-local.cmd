@echo off
rem Start SkillLink backend and frontend in two windows (local development).
setlocal
set "ROOT=%~dp0"

if not exist "%ROOT%backend\node_modules" (
  echo [ERROR] backend dependencies missing. Run: cd backend ^&^& npm install
  pause
  exit /b 1
)
if not exist "%ROOT%frontend\node_modules" (
  echo [ERROR] frontend dependencies missing. Run: cd frontend ^&^& npm install
  pause
  exit /b 1
)

echo Starting backend on http://localhost:3000 ...
start "SkillLink API" cmd /k "cd /d "%ROOT%backend" && npm.cmd start"

timeout /t 2 /nobreak >nul

echo Starting frontend on http://localhost:5173 ...
start "SkillLink Web" cmd /k "cd /d "%ROOT%frontend" && npm.cmd run dev"

echo.
echo Two windows opened:
echo   backend  http://localhost:3000/api
echo   frontend http://localhost:5173
echo Close both windows to stop the services.
endlocal

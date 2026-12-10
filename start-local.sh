#!/usr/bin/env bash
# Start SkillLink backend and frontend for local development (macOS / Linux / WSL).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -d "$ROOT/backend/node_modules" ]; then
  echo "[ERROR] backend dependencies missing. Run: cd backend && npm install" >&2
  exit 1
fi
if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo "[ERROR] frontend dependencies missing. Run: cd frontend && npm install" >&2
  exit 1
fi

echo "Starting backend on http://localhost:3000 ..."
(cd "$ROOT/backend" && npm start) &
API_PID=$!

cleanup() {
  echo
  echo "Stopping backend ..."
  kill "$API_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

sleep 2

echo "Starting frontend on http://localhost:5173 ..."
cd "$ROOT/frontend"
npm run dev

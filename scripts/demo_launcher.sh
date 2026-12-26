#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="sqlite"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode)
      MODE="${2:-sqlite}"
      shift 2
      ;;
    --stop)
      echo "Stopping ZestFlow 3.0 demo processes..."
      pkill -f "uvicorn main:app" 2>/dev/null || true
      pkill -f "vite" 2>/dev/null || true
      if command -v docker >/dev/null 2>&1; then
        (cd "$ROOT_DIR" && docker compose -f docker-compose.zestflow3.yml down >/dev/null 2>&1 || true)
      fi
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

echo "=== ZestFlow 3.0 Demo Launcher (Mode: $MODE) ==="
for cmd in python3 node npm curl; do
  command -v "$cmd" >/dev/null || { echo "Missing prerequisite: $cmd"; exit 1; }
done

# Stop stale ZestFlow processes on 8000/5173
pkill -f "uvicorn main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 1

PY_BIN="${ROOT_DIR}/backend/.venv/bin/python"
[[ -x "$PY_BIN" ]] || PY_BIN="python3"

if [[ "$MODE" == "postgres" ]]; then
  command -v docker >/dev/null || { echo "PostgreSQL mode requires Docker. Refusing to fall back to SQLite."; exit 1; }
  (cd "$ROOT_DIR" && docker compose -f docker-compose.zestflow3.yml up -d)
  export DATABASE_BACKEND=postgresql
  export DATABASE_URL="${DATABASE_URL:-postgresql+asyncpg://zestflow:zestflow_dev_only_change_me@127.0.0.1:5433/zestflow3}"
  (cd "$ROOT_DIR/backend" && "$PY_BIN" -m alembic upgrade head)
elif [[ "$MODE" == "sqlite" ]]; then
  export DATABASE_BACKEND=sqlite
else
  echo "Invalid mode '$MODE'. Use 'sqlite' or 'postgres'."
  exit 1
fi

(cd "$ROOT_DIR/backend" && "$PY_BIN" -m uvicorn main:app --host 127.0.0.1 --port 8000 >/tmp/zf_demo_be.log 2>&1 &)
(cd "$ROOT_DIR/frontend" && npm run dev -- --host 127.0.0.1 --port 5173 >/tmp/zf_demo_fe.log 2>&1 &)

for i in $(seq 1 30); do
  sleep 1
  if curl -sf http://127.0.0.1:8000/des/health >/dev/null && \
     curl -sf http://127.0.0.1:8000/openapi.json | grep -q '"/commerce/restaurants"' && \
     curl -sf http://127.0.0.1:8000/commerce/restaurants | grep -q '"total":30' && \
     curl -sf http://127.0.0.1:8000/commerce/categories | grep -q '"categories"' && \
     curl -sf http://127.0.0.1:5173/ >/dev/null; then
    echo "Backend & Frontend Ready (Mode: $MODE, 30 restaurants verified)"
    echo "Customer App:         http://127.0.0.1:5173/"
    echo "Fleet Command Centre: http://127.0.0.1:5173/command-centre"
    echo "To stop: ./scripts/demo_launcher.sh --stop"
    exit 0
  fi
done

echo "ZestFlow 3.0 failed readiness checks within 30s."
exit 1

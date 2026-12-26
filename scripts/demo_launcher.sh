#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ "${1:-}" == "--stop" ]]; then
  echo "Stopping ZestFlow 3.0 demo containers..."
  (cd "$ROOT_DIR" && docker compose -f docker-compose.zestflow3.yml down)
  pkill -f "uvicorn main:app" 2>/dev/null || true
  pkill -f "vite" 2>/dev/null || true
  exit 0
fi

echo "=== ZestFlow 3.0 Demo Launcher ==="
for cmd in python3 node npm docker; do
  command -v "$cmd" >/dev/null || { echo "Missing prerequisite: $cmd"; exit 1; }
done

cd "$ROOT_DIR"
docker compose -f docker-compose.zestflow3.yml up -d
sleep 3

PY_BIN="${ROOT_DIR}/backend/.venv/bin/python"
[[ -x "$PY_BIN" ]] || PY_BIN="python3"

(cd "$ROOT_DIR/backend" && "$PY_BIN" -m uvicorn main:app --host 127.0.0.1 --port 8000 >/tmp/zf_demo_be.log 2>&1 &)
(cd "$ROOT_DIR/frontend" && npm run dev -- --host 127.0.0.1 --port 5173 >/tmp/zf_demo_fe.log 2>&1 &)

sleep 5
curl -sf http://127.0.0.1:8000/des/health && echo ""
echo ""
echo "--- ZestFlow 3.0 URLs ---"
echo "Customer App:         http://127.0.0.1:5173/"
echo "Fleet Command Centre: http://127.0.0.1:5173/command-centre"
echo "Backend API Health:   http://127.0.0.1:8000/des/health"
echo "Grafana (if k3d):     http://127.0.0.1:3000"
echo "Jaeger (if k3d):      http://127.0.0.1:16686"
echo "To stop: ./scripts/demo_launcher.sh --stop"

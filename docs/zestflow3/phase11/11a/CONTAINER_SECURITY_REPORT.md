# Container Security Report

- **Backend (`backend/Dockerfile.zestflow3`):** Multi-stage `python:3.12-slim` build; runs as non-root `zestflow` (`uid=10001`, verified via `docker run --rm zestflow3-backend:p11a id`); `HEALTHCHECK` probes `/health/live`; `--timeout-graceful-shutdown 15`.
- **Frontend (`frontend/Dockerfile.zestflow3`):** Multi-stage `node:20-alpine` build + `nginxinc/nginx-unprivileged:1.27-alpine` runtime (`uid=101(nginx)`, verified via `docker run --rm zestflow3-frontend:p11a id`) on unprivileged port `8080`.
- **Build Context Hygiene:** `backend/.dockerignore` and `frontend/.dockerignore` exclude `.env`, `.git`, `.venv`, `node_modules`, `tests`, and local SQLite files.
- **Original Hackathon `backend/Dockerfile`:** Preserved untouched for Render compatibility.

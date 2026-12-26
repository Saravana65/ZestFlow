# Phase 11C Acceptance Fixes & Remediation

## 1. GitHub Actions CI Fix (`redis_enabled`)
- **Defect:** `backend/tests/test_phase9_command_centre.py:74` asserted `assert h.json()["redis_enabled"] is False`, while `.github/workflows/zestflow3-ci.yml` sets `REDIS_ENABLED: "true"`.
- **Fix:** Updated the assertion to `assert h.json()["redis_enabled"] == main.settings.redis_enabled` and added explicit tests for both `redis_enabled=False` and `redis_enabled=True` in `backend/tests/test_phase11d_observability.py`.

## 2. Global WebSocket & API URL Configuration
- **Defect:** `frontend/src/services/env.ts` defaulted `VITE_WS_URL` to `ws://localhost:8000/ws/simulation`, causing 12 browser console errors when served behind Kubernetes Ingress on `:8080`.
- **Fix:** Derived same-origin defaults (`window.location.origin` and `${wsProto}//${window.location.host}/ws/simulation`) when running on non-`5173` origins while keeping `http://localhost:8000` for Vite dev (`:5173`) and Vitest.
- **Verification:** Playwright console audit across `1920x1080`, `1440x900`, `768x1024`, `390x844`, and `/` recorded `0` console errors (`artifacts/phase11d/console_errors.json`).

## 3. Sustained WebSocket Delivery (50/50 Clients)
- **Phase 11C Baseline:** 50 connected, 45 received single event.
- **Phase 11D Result:** 50/50 concurrent clients received 5/5 events (`250/250`, `1.0` delivery ratio, `0` duplicate ticks, `0` ordering errors, `0` failures).

## 4. Container Base Image Hardening
- Upgraded `frontend/Dockerfile.zestflow3` from `nginxinc/nginx-unprivileged:1.27-alpine` (Alpine 3.21.3 EOS, 78 HIGH/CRITICAL CVEs) to `nginxinc/nginx-unprivileged:1.29-alpine` (Alpine 3.23.4) with `apk upgrade --no-cache` -> `0` HIGH/CRITICAL CVEs.
- Patched `backend/Dockerfile.zestflow3` with `apt-get upgrade -y` -> `0` fixable HIGH/CRITICAL CVEs and `0` Python CVEs.

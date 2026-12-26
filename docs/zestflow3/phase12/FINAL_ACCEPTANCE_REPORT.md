# ZestFlow 3.0 — Final Corrective Acceptance Report

**Branch:** `engineering/zestflow-3`  
**Worktree:** `ZestFlow-3`  
**Additional Expenditure:** ₹0

## 1. Corrective Defects Resolved
1. **Kubernetes Ingress SPA vs. API Routing:**
   - Updated `frontend/src/services/env.ts` to default `VITE_API_BASE_URL` to `${window.location.origin}/api` on non-5173 container/Ingress origins.
   - Added `"/api"` to `infrastructure/helm/zestflow3/templates/ingress.yaml` and an outermost `_strip_api_prefix_middleware` in `backend/main.py` so `/api/*` requests strip `/api` before rate-limiting and routing, preserving direct backend compatibility (`GET /restaurants` and `GET /api/restaurants` both return `200 OK` JSON).
   - Verified `http://127.0.0.1:8080/` (Customer App) and `/command-centre` on live `k3d` Traefik Ingress with real restaurant catalogue loaded and `0` browser console errors (`p12_customer_ingress_1440.png`).
2. **16-Step Connected Customer Delivery Lifecycle:**
   - Implemented `backend/core/order_lifecycle.py` (`CustomerLifecycleOrchestrator`) and 5 FastAPI endpoints (`/orders/lifecycle/create`, `/orders/lifecycle/{order_id}/advance`, `/orders/lifecycle/{order_id}/cancel`, `/orders/lifecycle/{order_id}`, `/orders/lifecycle`).
   - Connects customer JWT auth, `catalogue_service`, `ml_inference_service.predict_single` (prep + ETA with rule-based fallback), Campus Pooling eligibility, conditional `dbscan_cluster_orders` + `optimize_batches(OR_TOOLS_VRP)` vs `allocate_riders(HUNGARIAN)` with rider lock protection, `assess_order_quality` freshness constraints, `bidirectional_astar` road-network routing, `manager.broadcast` WebSocket tracking (`simulated: true`), PostgreSQL `customer_lifecycle_orders` persistence, Prometheus metrics, and OpenTelemetry spans.
   - Automated regression coverage in `backend/tests/test_phase12_customer_lifecycle.py` (`2` passed).

## 2. Mobile Application Compatibility (`frontend-mobile/`)
- `npm ci --prefix frontend-mobile`: Installed dependencies cleanly in Codespace.
- `npx tsc --noEmit`: Passed (`0` errors).
- `npm test -- --watchAll=false`: **46 passed, 46 total test suites; 248 passed, 248 total tests** (`33.463s`).
- `npx expo export --platform web`: Exported `43` web bundles cleanly; Playwright mobile web capture verified (`p12_mobile_web.png`).
- `npx expo-doctor`: Flagged 1 check (6 patch-level Expo SDK 58 packages slightly behind minor patch; preserved lockfile compatibility without forcing upgrades).

## 3. Security Review (53 Debian OS CVEs)
- Compared `python:3.12-slim` (Debian 13.8 Trixie: `53` HIGH, `0` CRITICAL, `0` fixable with `--ignore-unfixed`, `0` Python CVEs) against `python:3.12-slim-bookworm` (Debian 12.15: `89` HIGH/CRITICAL including `2` CRITICAL, `0` Python CVEs). Retained `python:3.12-slim` with `apt-get upgrade -y`.
- `zestflow3-frontend:p11d` / `p12` (`nginxinc/nginx-unprivileged:1.29-alpine`, Alpine 3.23.4): `0` HIGH/CRITICAL CVEs, `0` npm CVEs.
- PostgreSQL, Redis, Prometheus, Grafana, and Jaeger remain ClusterIP-only inside `zestflow3` namespace (never publicly exposed).

## 4. Regression & CI Summary
- **Backend `pytest`:** `247 passed, 16 skipped` (`82.44s`, 0 failures). Skipped tests are conditional PostgreSQL/external-network integration tests when run in default SQLite unit mode.
- **Frontend Vitest:** `88 passed` (`15` files, `33.40s`); `tsc --noEmit` & `npm run build` passed.
- **Helm Lint:** `1 chart(s) linted, 0 chart(s) failed`.
- **Original Hackathon Deployments:** All 3 Vercel frontends (`zestflow-frontend-lovat.vercel.app`, `frontend-mobile-ten.vercel.app`, `zestflow-campus-web-18d.vercel.app`) returned `200 OK`; `zestflow-backend-cz6m.onrender.com/health` (`200 OK`) and `zestflow-customer-18d.onrender.com/restaurants` (`200 OK`, `4333` bytes) responded after Render cold-start wake-up.

## 5. Demonstration Launcher & Final Videos
- **Launchers:** `scripts/demo_launcher.ps1` (Windows) and `scripts/demo_launcher.sh` (Linux/macOS).
- **Videos (Local Only in `video_deliverables/final_out/`):**
  - `ZestFlow_3_Before_vs_After_Final.mp4`: `1920x1080`, `30 FPS`, `369.36s` (`6m 09s`), `16.32 MB`.
  - `ZestFlow_3_Portfolio_Showcase_Final.mp4`: `1920x1080`, `30 FPS`, `70.13s`, `2.78 MB`.
  - Earlier recordings (`ZestFlow_3_Before_vs_After.mp4`, `ZestFlow_3_Portfolio_Showcase.mp4`) preserved untouched in `video_deliverables/out/`.

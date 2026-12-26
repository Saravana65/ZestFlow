# Phase 11A Baseline Audit

- **Starting Commit:** `c949d99a722b6990cac27945fa574123055b6389` (`engineering/zestflow-3`)
- **Codespace:** `shiny-halibut-x5qpjw9j57jv296q6` (2 vCPUs, 24 GB free on `/workspaces`, PostgreSQL `16.4`, PostGIS `3.4.3`, Python `3.12.11`, Node `20.20.2`)
- **Protected Branch SHAs Verified:**
  - `origin/main`: `f57091d468b0e2ecf7d9a2e0dfe5e2571f510c34`
  - `origin/release/zestflow-final`: `bd3822034cd55c4efb662f7825709cf5427e01db`
  - `origin/integration/production`: `e0f1aa2c10ae83264d8b3fba224fe1970d5a3dbd`
- **Original Hackathon Deployments Verified (HTTP 200 GET):**
  - `https://zestflow-frontend-lovat.vercel.app/` (200)
  - `https://frontend-mobile-ten.vercel.app/` (200)
  - `https://zestflow-campus-web-18d.vercel.app/` (200)
  - `https://zestflow-backend-cz6m.onrender.com/health` (200)
  - `https://zestflow-customer-18d.onrender.com/health` (200)
- **Baseline Regression:** `242` backend tests passed (`85%` coverage), `88` frontend Vitest tests passed, Alembic `0008_phase9_shared_locks (head)`.

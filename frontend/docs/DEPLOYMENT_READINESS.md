# ZestFlow — Final Deployment Readiness Report

- **Frontend Branch / Commit:** `feat/frontend` (`f6bad33`+)
- **Backend Branch / Commit:** `origin/feat/backend` (`c655038`)
- **Main Branch:** `f57091d` (Phase 1 baseline; `feat/frontend` and `feat/backend` not yet merged)

## 1. Environment Variables

- **Frontend (`frontend/.env`):**
  - `VITE_API_BASE_URL` — Public HTTPS URL of FastAPI backend (e.g. `https://zestflow-api.onrender.com`)
  - `VITE_WS_URL` — Public WSS URL of simulation stream (e.g. `wss://zestflow-api.onrender.com/ws/simulation`)
- **Backend (`backend/.env`):**
  - `CORS_ORIGINS` — Must include the deployed frontend origin (no wildcard `*` in production).
  - `GEMINI_API_KEY` — Optional if AI grounding is enabled; never expose in frontend.

## 2. Recommended Hosting Architecture (Free-Tier Hackathon)

- **Frontend (Static SPA):** Vercel, Netlify, or Cloudflare Pages (`npm run build` in `frontend/`, output `frontend/dist/`, SPA fallback rewrite `/* -> /index.html`).
- **Backend (Persistent FastAPI + WebSocket):** Render Web Service or Railway/Fly.io running **1 worker** (`uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`) to preserve in-memory simulation state and WebSocket broadcast consistency, with a persistent disk mounted for the SQLite review database.

## 3. Audit Classifications

- **VERIFIED:**
  - Frontend build (`496.20 kB` / `151.64 kB` gzip, 0 Vite chunk-size warnings), `85/85` automated tests, `0` ESLint errors/warnings, TypeScript strict mode, Prettier formatting.
  - No committed secrets or `.env` files in Git.
  - Human-readable status labels (`formatOrderStateLabel`, `formatRiderStateLabel`, `formatAlgorithmLabel`) and traffic legend (`<1.5x`, `1.5x–2.99x`, `>=3.0x`) aligned with `mapUtils.ts`.
- **WARNING:**
  - Free-tier backend hosting may sleep after inactivity (cold start) and requires single-worker mode for in-memory `SimulationEngine` state.
  - Public `/chaos/*` and `WS RESET` endpoints should be gated or documented as hackathon demo controls before public production launch.
  - Automated Playwright headless Chromium binary is unavailable in this local environment; manual browser verification at `1440×900` and `390×844` is recommended.
- **BLOCKER:**
  - None for hackathon deployment once `VITE_API_BASE_URL`, `VITE_WS_URL`, and backend `CORS_ORIGINS` are configured for the target hosting URLs.

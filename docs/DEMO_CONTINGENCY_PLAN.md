# ZestFlow — Demonstration Contingency Plan

Use this runbook if any external or free-tier issue occurs during the live hackathon presentation.

---

### 1. Render Free Cold Start (30–35s Delay)
- **Prevention:** Hit `https://zestflow-backend-cz6m.onrender.com/health` **2 minutes before** presenting to wake the container.
- **If it happens live:** Point out the UI's loading/reconnecting indicator and explain Render Free's 15-minute spin-down behavior; wait ~30s or click retry without refreshing away from the page.

### 2. Internet Connectivity Failure
- **Fallback:** Run the local stack with `OFFLINE_DEMO_MODE=true` (backend uses local SQLite cache + deterministic campus fallback routes; frontend connects to `http://localhost:8000` / `ws://localhost:8000/ws/simulation`).

### 3. WebSocket Disconnection
- **Behavior:** `SimulationSocket` automatically attempts exponential-backoff reconnection and shows `"Live updates are temporarily interrupted. Reconnecting automatically."`
- **Action:** Refresh `/orders` or `/tracking` once reconnected to pull the latest REST snapshot (`GET /orders/{id}`).

### 4. Ephemeral Database Reset (Render Spin-Down / Redeploy)
- **Impact:** In-memory orders/riders and SQLite reviews reset if Render spun down since your last test.
- **Recovery (60 seconds):** Place 1 quick immediate order (`Mehfil Biryani` → `Boys Hostel Gate 2`) during warm-up so live tracking & reviews are ready before judges arrive.

### 5. External Routing / Geocoding Failure (OSRM / Nominatim)
- **Impact:** Cold `POST /orders/create` falls back cleanly if `OFFLINE_DEMO_MODE=true` or uses cached SQLite routes (`zestflow_cache.db`) for previously queried campus pairs (`Mehfil Biryani`, `Pista House`, `Cream Stone` → `Boys Hostel Gate 2`).
- **Action:** Stick to catalogue restaurants and gates (`REST_MEHFIL`, `LOC_HOSTEL_GATE_2`) during the live demo.

### 6. Insufficient Reviews on Kitchen Pulse (`/pulse`)
- **Behavior:** `/pulse` honestly displays `INSUFFICIENT_DATA` (`Not enough recent review data.`).
- **Recovery:** Submit 1 `FOOD_ITEM` + 1 `RESTAURANT` review from the delivered warm-up order on `/orders`, then open `/pulse` to show `Eligible reviews: 2` and `5.00/5`.

### 7. Food Pooling Conditions Not Satisfied
- **Cause:** Only 1 active order exists, or orders have incompatible freshness/routes.
- **Recovery:** Place 2 immediate orders from `Mehfil Biryani` → `Boys Hostel Gate 2` back-to-back; `SimulationEngine` batches both onto `R1`/`R2` on `/pooling`.

### 8. Disabled Production Chaos Controls & Local Surge Switching Demo
- **Production Behavior:** `CHAOS_ENABLED=false` on Render intentionally rejects `/simulation/pause|reset` and `/chaos/*` with `HTTP 403`. **Never** expose `ADMIN_API_KEY` or enable public chaos on Render during judging.
- **Controlled Local Surge / Chaos Demo:**
  1. Start local backend (`cd backend && uvicorn main:app --port 8000 --workers 1` with `CHAOS_ENABLED=true` and `ADMIN_API_KEY=` in local `.env` only).
  2. Start local frontend (`cd frontend && npm run dev`).
  3. On `/simulation-lab`, inject traffic (`3.0x`) or place 4 simultaneous orders in `Boys Hostel Gate 2` to demonstrate live `A_STAR` → `GREEDY_BEST_FIRST` surge switching.

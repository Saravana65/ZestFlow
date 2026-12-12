# ZestFlow — Frontend Integration Guide (For Person 2)

> **Verified Against `origin/feat/frontend` (`99a6acc`)**: Every frozen Phase 1–4 REST endpoint and `WS /ws/simulation` snapshot was verified live against Person 2's strict TypeScript/Zod schemas (`z.strictObject`) in `frontend/src/schemas/simulation.ts` and interactively in the browser (`http://localhost:5173` <-> `http://localhost:8000`).

---

## 1. Environment Variables (`frontend/.env.example`)
Person 2's `frontend/src/services/env.ts` reads:
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_WS_URL=ws://localhost:8000/ws/simulation
```
*(Note: `frontend/src/services/env.ts` does not define `VITE_USE_MOCK_SERVER`; instead, run `npm run dev` to connect directly to the FastAPI backend instead of `npm run dev:mock`. Do **not** put `GEMINI_API_KEY` or `TOMTOM_API_KEY` in Vite env files.)*

### Switching Off the Mock Server
Do **not** run `npm run mock` / `npm run dev:mock` alongside the real FastAPI server on port `8000`.
```bash
# Terminal 1 — Real FastAPI Backend (on branch feat/backend)
cd backend
uvicorn main:app --reload --port 8000

# Terminal 2 — React Frontend (on branch feat/frontend)
cd frontend
npm run dev
```
Swagger UI is available at `http://localhost:8000/docs`.

---

## 2. LAN & HTTPS/WSS Connectivity
When running backend and frontend on two machines on the same Wi-Fi/LAN (say backend host is `192.168.1.42`):
1. **Backend (`backend/.env`):** Set `FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://192.168.1.50:5173` (include Person 2's exact Vite URL) and start `uvicorn main:app --host 0.0.0.0 --port 8000`. Note that `WS /ws/simulation` enforces `Origin` validation against `FRONTEND_ORIGINS` (`HTTP/WS 1008` for disallowed origins).
2. **Frontend (`frontend/.env.local`):**
   ```env
   VITE_API_BASE_URL=http://192.168.1.42:8000
   VITE_WS_URL=ws://192.168.1.42:8000/ws/simulation
   ```
3. **Future HTTPS Deployment:** Use `https://<domain>` for `VITE_API_BASE_URL` and `wss://<domain>/ws/simulation` for `VITE_WS_URL`.

---

## 3. Map & Telemetry Notes Verified Against Frontend Phase 3B / Phase 4
- **Coordinates:** All `restaurant_coords`, `drop_coords`, `route_coords`, and rider `[lat, lon]` are `[latitude, longitude]`.
- **Bearing:** Strictly `0.0 <= bearing < 360.0` (matching Zod `z.number().min(0).lt(360)`).
- **Idle Riders:** When `state === "IDLE"`, `route_coords` and `segment_traffic_multipliers` are `[]`.
- **Route Versioning & Segments:** `segment_traffic_multipliers.length === route_coords.length - 1` when active; `current_segment_idx` is zero-based and `< segment_traffic_multipliers.length`; `route_version` increments only when geometry changes.
- **KOT Countdown:** Always compute countdowns relative to `snapshot.sim_time`, **not** local wall-clock `Date.now()` (because default `SIMULATION_TIME_SCALE=10.0` advances simulation time 10x faster than real seconds).
- **Idempotency (Optional Non-Breaking Header):** `POST /orders/create` and `POST /chaos/spawn-pool-order` accept an optional `X-Idempotency-Key` header to prevent accidental duplicate submissions on retries.
- **Note on `MapViewportPanel` (`99a6acc`):** In `origin/feat/frontend` (`99a6acc`), `MapViewportPanel.tsx` displays `"Leaflet Map Viewport Reserved (Phase 4)"` while already receiving live riders and active routes over WebSocket. Ready for Person 2's Phase 4 React-Leaflet polyline/marker rendering using the exact coordinates verified above.

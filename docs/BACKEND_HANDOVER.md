# ZestFlow — Complete Backend API Handover (Phase 9)

Authoritative handover summary of **frozen endpoints** (already wired to `origin/feat/frontend`), **implemented optional/proposed endpoints**, and **contract invariants**.

---

## 1. Frozen Core APIs (Active & Verified with `origin/feat/frontend`)

| Endpoint | Method | Purpose | Status Codes | Contract Notes |
| :--- | :---: | :--- | :---: | :--- |
| `/health` | `GET` | Health & sim status | `200` | `{status, running, demo_mode, sim_time, active_algorithm, active_orders, riders}` |
| `/simulation/state` | `GET` | Full snapshot pull | `200` | Matches `contracts/simulation.schema.json` (`z.strictObject`) |
| `/simulation/start` | `POST` | Start/resume loop | `200` | Idempotent single-task guarantee |
| `/simulation/pause` | `POST` | Pause loop | `200` | Halts sim ticks without killing background task |
| `/simulation/reset` | `POST` | Reset simulation | `200` | Resets orders/riders/idempotency cache & broadcasts |
| `/orders/create` | `POST` | Place immediate/scheduled order | `201`, `404`, `409`, `422`, `503` | Optional `X-Idempotency-Key` header prevents duplicate retries |
| `/chaos/traffic` | `POST` | Inject segment traffic jam | `200`, `404`, `409`, `422` | Enforces matching `route_version` (`409` on stale) |
| `/chaos/kitchen-delay` | `POST` | Add restaurant KPT delay | `200`, `404`, `409`, `422` | Allowed in `KOT_FIRED_PREPARING` / `RIDER_WAITING_AT_RESTAURANT` |
| `/chaos/spawn-pool-order` | `POST` | Spawn pool candidate order | `200`, `404`, `409`, `422`, `503` | Optional `X-Idempotency-Key` header; genuine freshness checks |
| `/ws/simulation` | `WS` | 1000ms snapshot stream | `101` / `1008` | Rejects unauthorized `Origin` (`1008`); supports `"RESET"` text frame |

---

## 2. Implemented Optional / Proposed Endpoints (Non-Breaking Extensions)
> **Status:** Fully implemented in `backend/main.py` and tested in backend `pytest` suites. These do **not** alter `contracts/simulation.schema.json` or require frontend changes until Person 2 opts in.

### A. Live-Pulse Reviews ([reviews API](API_CONTRACT.md#proposed-phase-6-review-endpoints-awaiting-frontend-coordination))
- `GET /reviews/pulse?restaurant=...&food_item=...` (`200`) — Exponential time-decayed rating (`live_pulse_score: null` when unavailable), evidence `review_tags`, and `operational_reliability`.
- `GET /reviews/restaurant?restaurant=...` (`200`) — Branch-isolated review records with provenance (`VERIFIED_SIM_ORDER`, `EXTERNAL_PUBLIC`, `DEMO_FIXTURE`).
- `POST /reviews/submit` (`201`, `401`, `403`, `404`, `409`, `422`, `429`) — Requires `X-Review-Token` HMAC token issued on order delivery; prevents duplicate/unauthorized submissions.

### B. Timely Ordering & Capacity Slots ([TIMELY_ORDERING_API.md](TIMELY_ORDERING_API.md))
- `GET /scheduling/slots` (`200`) — Available 15-minute campus delivery slots & lunch/dinner break windows.
- `GET /scheduling/kitchen-capacity` (`200`) — Simulated concurrent kitchen capacity usage (`12` default per 15m slot).
- `GET /scheduling/orders/{order_id}` (`200`, `404`) — Detailed KOT schedule, delivery prediction risk, and revision audit trail.
- `POST /scheduling/estimate` (`200`, `422`) — Pre-submit feasibility check with alternative slots when infeasible.
- `POST /scheduling/reschedule` (`200`, `404`, `409`, `422`) — Pre-KOT deadline reschedule.
- `POST /scheduling/cancel` (`200`, `404`, `409`) — Pre-KOT cancellation releasing slot reservations.

### C. Environment & Telemetry ([ENVIRONMENT_API.md](ENVIRONMENT_API.md))
- `GET /environment/status` (`200`) — TomTom/Open-Meteo flags, budget usage, circuit breaker status, and SQLite cache stats.
- `GET /environment/traffic?lat=...&lon=...` (`200`) — Bounded flow multiplier & category (`UNAVAILABLE` safely when key absent/disabled).
- `GET /environment/weather?lat=...&lon=...&target_time=...` (`200`, `422`) — Open-Meteo current observation or future hourly forecast + simulated delay factor.

---

## 3. Data Provenance & Transparency
- **Real-World Telemetry:** Nominatim geocoding, OSRM road routes/matrices, and Open-Meteo current/hourly weather models.
- **Simulated Operations:** Rider GPS interpolation, `24 km/h` base speeds, kitchen capacity slots, KPT/freshness heuristics, rain slowdowns (`1.10x`/`1.20x`/`1.40x`), and `/chaos/*` events.
- **No Fake Telemetry:** Unavailable external reviews return `live_pulse_score: null` and `review_tags: []`; failed external geocoding/routing returns `404`/`503` instead of invented coordinates.

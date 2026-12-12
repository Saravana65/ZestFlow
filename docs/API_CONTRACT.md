# ZestFlow Shared API Contract (Phase 1)

Authoritative REST and WebSocket specification shared between Backend (Person 1) and Frontend / Mock Server (Person 2).

- **Backend Base URL:** `http://localhost:8000`
- **Allowed Frontend Origins (CORS):** `http://localhost:5173`, `http://127.0.0.1:5173`
- **WebSocket Stream:** `ws://localhost:8000/ws/simulation` (broadcasts every `1000 ms` while simulation is running)
- **JSON Schema:** [contracts/simulation.schema.json](../contracts/simulation.schema.json)

---

## Global Conventions

1. **Coordinates:** Always `[latitude, longitude]` (`-90 <= lat <= 90`, `-180 <= lon <= 180`).
2. **Timestamps:** Always timezone-aware ISO 8601. All server-emitted timestamps use `Asia/Kolkata` (`+05:30`). Naive timestamps on input are rejected with `HTTP 422`.
3. **Units:** ETA, KPT, delay, and freshness limits are in **minutes**; rider speed is in **km/h**; bearings are in **degrees** `[0, 360)`.
4. **Nullable & Unavailable Fields:**
   - Immediate orders MUST have `target_time: null`.
   - Unassigned orders MUST have `rider_id: null`.
   - Unavailable review scores MUST be `live_pulse_score: null`.
   - Unavailable review tags MUST be `review_tags: []`.
5. **Route & Segment Invariants:**
   - `IDLE` riders MUST have `route_coords: []` and `segment_traffic_multipliers: []`.
   - Active routes MUST have `len(route_coords) >= 2` and `len(segment_traffic_multipliers) == len(route_coords) - 1`.
   - `segment_index` is **zero-based** (`0 <= segment_index < len(segment_traffic_multipliers)`). Invalid indices are rejected (`HTTP 422`), never silently clamped.
   - `segment_progress` satisfies `0.0 <= segment_progress <= 1.0`.
   - `route_version` starts at `0` for newly seeded idle riders and increments whenever a rider's route geometry changes. Stale `route_version` mutations return `HTTP 409`.
6. **Enums:**
   - `OrderState`: `SCHEDULED_HOLD`, `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, `DELIVERED`
   - `RiderState`: `IDLE`, `EN_ROUTE_TO_PICKUP`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`
   - `AlgorithmMode`: `A_STAR`, `GREEDY_BEST_FIRST` *(Note: Phase 1 mode enum only; genuine A* and GBFS graph searches are planned for Phase 2/3).*

---

## REST Endpoints

### 1. `GET /health`
- **Status Codes:** `200 OK`
- **Response:**
```json
{
  "status": "ok",
  "running": true,
  "demo_mode": true,
  "sim_time": "2026-12-11T13:05:12+05:30",
  "active_algorithm": "A_STAR",
  "active_orders": 0,
  "riders": 2
}
```

### 2. `GET /simulation/state`
- **Status Codes:** `200 OK`
- **Response:** Full `SimulationSnapshot` matching `contracts/simulation.schema.json`.

### 3. `POST /simulation/start`
- Starts or resumes the simulation loop without duplicating background tasks.
- **Status Codes:** `200 OK`
- **Response:**
```json
{
  "success": true,
  "running": true,
  "sim_time": "2026-12-11T13:05:12+05:30"
}
```

### 4. `POST /simulation/pause`
- Pauses simulation progression without killing the single loop task.
- **Status Codes:** `200 OK`
- **Response:**
```json
{
  "success": true,
  "running": false,
  "sim_time": "2026-12-11T13:05:12+05:30"
}
```

### 5. `POST /simulation/reset`
- Resets simulation clock, orders, riders, and algorithm state, and broadcasts the clean snapshot.
- **Status Codes:** `200 OK`
- **Response:**
```json
{
  "success": true,
  "running": true,
  "sim_time": "2026-12-11T13:05:12+05:30"
}
```

### 6. `POST /orders/create`
- Creates an immediate (`target_time: null`) or reverse-scheduled (`target_time` ISO 8601) order.
- Optional overrides: `restaurant_coords`, `drop_coords`, `route_coords`, `kpt_mins`, `freshness_limit_mins`. Invalid coordinates or naive timestamps return `422`.
- **Status Codes:** `201 Created`, `422 Unprocessable Entity`
- **Request:**
```json
{
  "restaurant": "Mehfil Biryani",
  "food_item": "Chicken Dum Biryani",
  "location": "Hostel Gate 2",
  "target_time": null
}
```
- **Response (`201 Created`):**
```json
{
  "success": true,
  "order_id": "ORD_101",
  "state": "KOT_FIRED_PREPARING"
}
```
*(Scheduled orders whose KOT trigger is in the future return `"state": "SCHEDULED_HOLD"`.)*

### 7. `POST /chaos/traffic`
- Applies a traffic multiplier to a specific active rider segment.
- **Status Codes:**
  - `200 OK` — Traffic multiplier applied
  - `404 Not Found` — Unknown `rider_id`
  - `409 Conflict` — Rider is `IDLE` or `route_version` is stale
  - `422 Unprocessable Entity` — Out-of-bounds `segment_index`, `traffic_multiplier < 1.0`, or invalid body
- **Request:**
```json
{
  "rider_id": "R1",
  "route_version": 1,
  "segment_index": 1,
  "traffic_multiplier": 3.0
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Applied 3.0x traffic multiplier to R1 segment 1 (route_version 1)"
}
```

### 8. `POST /chaos/kitchen-delay`
- Adds preparation delay (`delay_minutes > 0`) to an eligible kitchen-stage order (`KOT_FIRED_PREPARING` or `RIDER_WAITING_AT_RESTAURANT`).
- **Status Codes:**
  - `200 OK` — Delay applied
  - `404 Not Found` — Unknown `order_id`
  - `409 Conflict` — Order is not in an eligible kitchen stage (`SCHEDULED_HOLD`, `OUT_FOR_DELIVERY`, or `DELIVERED`)
  - `422 Unprocessable Entity` — Invalid body or `delay_minutes <= 0`
- **Request:**
```json
{
  "order_id": "ORD_101",
  "delay_minutes": 12
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Added 12.0m kitchen delay to ORD_101 (kpt_remaining=20.0m)"
}
```

### 9. `POST /chaos/spawn-pool-order`
- Spawns a pool-eligible order (`freshness_limit_mins >= 20.0` by default). Provisional Phase 1 pooling only batches compatible pickup and drop-off routes.
- **Status Codes:** `200 OK`, `422 Unprocessable Entity`
- **Request:**
```json
{
  "restaurant": "Mehfil Biryani",
  "food_item": "Chicken Dum Biryani",
  "location": "Hostel Gate 2",
  "target_time": null
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "order_id": "ORD_102",
  "state": "KOT_FIRED_PREPARING",
  "rider_id": "R1",
  "is_pooled": true
}
```

---

## WebSocket Contract: `WS /ws/simulation`

- Sends an initial `SimulationSnapshot` immediately on connect.
- Broadcasts an updated `SimulationSnapshot` every `1000 ms` while `running == true`.
- Accepts `"RESET"` text frames from connected clients to reset simulation state and broadcast the fresh snapshot.

### Snapshot Example

```json
{
  "sim_time": "2026-12-11T13:05:12+05:30",
  "active_algorithm": "A_STAR",
  "riders": [
    {
      "rider_id": "R1",
      "lat": 17.5204,
      "lon": 78.6311,
      "bearing": 45.0,
      "speed_kmh": 24.0,
      "state": "OUT_FOR_DELIVERY",
      "route_version": 1,
      "route_coords": [
        [17.519, 78.630],
        [17.521, 78.632]
      ],
      "segment_traffic_multipliers": [1.0],
      "current_segment_idx": 0,
      "segment_progress": 0.7,
      "pooled_order_ids": ["ORD_101"],
      "live_eta_mins": 9.4,
      "g_cost": 4.2,
      "h_cost": 5.2
    }
  ],
  "orders": [
    {
      "order_id": "ORD_101",
      "rider_id": "R1",
      "restaurant": "Mehfil Biryani",
      "food_item": "Chicken Dum Biryani",
      "location": "Hostel Gate 2",
      "restaurant_coords": [17.519, 78.630],
      "drop_coords": [17.521, 78.632],
      "state": "OUT_FOR_DELIVERY",
      "created_at": "2026-12-11T12:45:00+05:30",
      "target_time": null,
      "kot_trigger_time": "2026-12-11T12:45:00+05:30",
      "kot_fired": true,
      "kpt_remaining_mins": 0.0,
      "live_eta_mins": 9.4,
      "freshness_limit_mins": 25.0,
      "freshness_remaining_mins": 22.0,
      "live_pulse_score": null,
      "review_tags": [],
      "is_pooled": false
    }
  ]
}
```

---

## Mock Server Compatibility Checklist (For Person 2)

1. Point the React-Leaflet mock server or client parser at `contracts/simulation.schema.json`.
2. Handle `rider_id: null`, `target_time: null`, `live_pulse_score: null`, and `review_tags: []` gracefully.
3. Track `route_version` from each rider snapshot and include it in `POST /chaos/traffic` requests.
4. Keep `segment_index` zero-based and within `[0, route_coords.length - 2]`.

---

## Proposed Phase 6 Review Endpoints (Awaiting Frontend Coordination)

> **Non-Breaking Additions**: These endpoints extend the backend without modifying any frozen Phase 1–5 endpoint or `contracts/simulation.schema.json`. Once coordinated with Person 2, they can be promoted to the frozen contract.

### A. `GET /reviews/pulse`
- **Query Params:** `restaurant` (required), `food_item` (optional), `location` or `restaurant_branch_id` (optional), `include_demo` (default `false`).
- **Response (`200 OK`):** Returns `dish_pulse`, `restaurant_pulse`, top-level `live_pulse_score` (`null` when unavailable), evidence-backed `review_tags` (`[]` when unavailable), and strictly separated `operational_reliability` (`data_source: "SIMULATION_OPERATIONAL_TELEMETRY"`).

### B. `GET /reviews/restaurant`
- **Query Params:** `restaurant` (required), `food_item` (optional), `location` or `restaurant_branch_id` (optional), `include_demo` (default `false`).
- **Response (`200 OK`):** Returns branch metadata, `pulse` aggregation, and individual `StoredReviewRecord` items with provenance (`VERIFIED_SIM_ORDER`, `EXTERNAL_PUBLIC`, or `DEMO_FIXTURE`).

### C. `POST /reviews/submit`
- **Headers:** `X-Review-Token` (HMAC-SHA256 order-scoped token issued when the order transitions to `DELIVERED`; alternatively accepted via optional `review_token` body field).
- **Request Body:**
```json
{
  "order_id": "ORD_101",
  "rating": 4,
  "review_text": "Good quantity and packaging, but preparation was delayed."
}
```
- **Status Codes:**
  - `201 Created` — Verified review saved, aspect sentiment extracted, pulse cache invalidated, and snapshot updated
  - `401 Unauthorized` — Missing authorization token
  - `403 Forbidden` — Invalid authorization token for `order_id`
  - `404 Not Found` — Unknown `order_id`
  - `409 Conflict` — Order not yet in `DELIVERED` state or duplicate review for `order_id`
  - `422 Unprocessable Entity` — Invalid rating, future timestamp, or spam/length violation
  - `429 Too Many Requests` — Rate limit exceeded

---

## Proposed Phase 8 Environment Endpoints (Awaiting Frontend Coordination)

> **Non-Breaking Additions**: Read-only telemetry endpoints documented in full in [ENVIRONMENT_API.md](ENVIRONMENT_API.md). Frozen Phase 1–4 endpoints and `contracts/simulation.schema.json` remain unchanged.

- `GET /environment/status` — TomTom/Open-Meteo flags, budget counters, circuit breaker status, and SQLite cache stats.
- `GET /environment/traffic?lat=...&lon=...` — Traffic flow assessment & congestion multiplier around a point (`UNAVAILABLE` safely when key disabled/offline).
- `GET /environment/weather?lat=...&lon=...&target_time=...` — Open-Meteo current observation or future hourly forecast + simulated delay multiplier.

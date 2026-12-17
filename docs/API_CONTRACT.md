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

---

## Customer Storefront & Catalogue Extensions (Non-Breaking)

> **Backward Compatibility**: All frozen Phase 1–4 endpoints and `WS /ws/simulation` (`contracts/simulation.schema.json`) remain **100% unchanged**. The extensions below support the DoorDash-inspired customer storefront while executing all routing, ETA, pooling, and reverse KOT scheduling through the live `SimulationEngine`. Formal JSON Schemas are published in [`contracts/catalogue.schema.json`](../contracts/catalogue.schema.json) and served live in FastAPI's `/openapi.json`.
>
> **Data & Media Conventions**:
> - **Images**: Restaurant and food images are served via external HTTPS URLs (`https://images.unsplash.com/...`), not local static assets.
> - **Demo Catalogue**: Restaurants and menu items represent a documented hackathon campus demo catalogue (`is_demo_catalogue: true`, `is_catalogue_estimate: true`), not live Swiggy merchant feeds.
> - **Currency & Units**: All menu/order prices (`price_inr`) are in Indian Rupees (`INR`, `float > 0`); all durations (`estimated_kpt_mins`, `freshness_limit_mins`, `live_eta_mins`) are in minutes; all coordinates are `[latitude, longitude]`.
> - **Enums**: `dietary_type` ∈ `{"VEG", "NON_VEG"}`; `location_type` ∈ `{"HOSTEL", "ACADEMIC", "GATE"}`; `state` ∈ `{"SCHEDULED_HOLD", "KOT_FIRED_PREPARING", "RIDER_WAITING_AT_RESTAURANT", "OUT_FOR_DELIVERY", "DELIVERED"}`; `active_algorithm` / `executed_algorithm` ∈ `{"A_STAR", "GREEDY_BEST_FIRST"}`; `confidence` ∈ `{"INSUFFICIENT_DATA", "LOW", "MEDIUM", "HIGH"}`.
> - **Standard Error Formats**:
>   - Domain/business errors (`404 Not Found`, `409 Conflict`, custom `422 Unprocessable Entity`): `{ "detail": "Unknown restaurant_id: REST_BAD" }`
>   - Pydantic request/query validation errors (`422 Unprocessable Entity`): `{ "detail": [{ "type": "...", "loc": ["body" | "query", "..."], "msg": "...", "input": ... }] }`

### Backward-Compatible `POST /orders/create` & `POST /chaos/spawn-pool-order`

Existing string-based requests (`restaurant`, `food_item`, `location`, `target_time`) continue to work identically. Storefront clients may optionally pass catalogue IDs (`restaurant_id`, `menu_item_id`, `location_id`) alongside or instead of raw strings:

**Request (`application/json`)**:
```json
{
  "restaurant_id": "REST_MEHFIL",
  "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
  "location_id": "LOC_HOSTEL_GATE_2",
  "target_time": null
}
```

**Response (`201 Created`)**:
```json
{
  "success": true,
  "order_id": "ORD_101",
  "state": "KOT_FIRED_PREPARING"
}
```
*(Returns `"state": "SCHEDULED_HOLD"` when `target_time` triggers reverse KOT scheduling in the future.)*

**Validation & Error Rules**:
- Request body forbids extra unknown fields (`extra="forbid"`, `422`).
- At least one of `restaurant` or `restaurant_id`, `food_item` or `menu_item_id`, and `location` or `location_id` must be provided (`422`).
- Unknown `restaurant_id`, `menu_item_id`, or `location_id` → `404 Not Found`: `{ "detail": "Unknown restaurant_id: REST_BAD" }`.
- `menu_item_id` not belonging to `restaurant_id` → `422 Unprocessable Entity`: `{ "detail": "menu_item_id 'ITEM_CREAM_BELGIAN_CHOC' does not belong to restaurant_id 'REST_MEHFIL'" }`.
- Unavailable restaurant or menu item (`available: false`) → `409 Conflict`: `{ "detail": "Restaurant 'REST_MEHFIL' is currently unavailable" }`.

---

### `GET /restaurants`

List campus-area demo restaurants with coordinates, availability, estimated KPT, and Live-Pulse summary.

**Query Parameters**:
- `cuisine` (`string`, optional, max length `64`): Case-insensitive substring filter across `cuisine_categories`.
- `available_only` (`boolean`, default `true`): Filter to currently available restaurants.
- `include_demo_pulse` (`boolean`, default `false`): Include demo review fixtures in `live_pulse_score`; defaults to `false` so unreviewed restaurants return `null`.

**Response (`200 OK` — `RestaurantsListResponse`)**:
```json
{
  "restaurants": [
    {
      "restaurant_id": "REST_MEHFIL",
      "name": "Mehfil Biryani",
      "cuisine_categories": ["Biryani", "Hyderabadi", "North Indian"],
      "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
      "coords": [17.5165, 78.6272],
      "available": true,
      "estimated_kpt_mins": 14.0,
      "campus_zone_id": "ZONE_KEESARA_HUB",
      "address": "Mehfil Biryani, Keesara Main Road, Hyderabad, Telangana",
      "live_pulse_score": null,
      "review_tags": [],
      "is_demo_catalogue": true
    }
  ],
  "total": 5
}
```

---

### `GET /restaurants/{restaurant_id}`

Fetch full restaurant details, menu items, and Live-Pulse kitchen summary.

**Path / Query Parameters**:
- `restaurant_id` (`string`, required): e.g. `REST_MEHFIL`.
- `include_demo_pulse` (`boolean`, default `false`).

**Response (`200 OK` — `RestaurantDetailResponse`)**:
```json
{
  "restaurant": {
    "restaurant_id": "REST_MEHFIL",
    "name": "Mehfil Biryani",
    "cuisine_categories": ["Biryani", "Hyderabadi", "North Indian"],
    "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
    "coords": [17.5165, 78.6272],
    "available": true,
    "estimated_kpt_mins": 14.0,
    "campus_zone_id": "ZONE_KEESARA_HUB",
    "address": "Mehfil Biryani, Keesara Main Road, Hyderabad, Telangana",
    "live_pulse_score": null,
    "review_tags": [],
    "is_demo_catalogue": true
  },
  "menu": [
    {
      "item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
      "restaurant_id": "REST_MEHFIL",
      "name": "Chicken Dum Biryani",
      "description": "Slow-cooked Hyderabadi basmati rice with spiced chicken, mirchi ka salan, and raita.",
      "category": "Biryani",
      "price_inr": 249.0,
      "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80",
      "estimated_kpt_mins": 14.0,
      "freshness_limit_mins": 30.0,
      "available": true,
      "dietary_type": "NON_VEG",
      "is_catalogue_estimate": true
    }
  ],
  "pulse": {
    "restaurant_id": "REST_MEHFIL",
    "restaurant_name": "Mehfil Biryani",
    "live_pulse_score": null,
    "lifetime_avg_rating": null,
    "review_tags": [],
    "eligible_count": 0,
    "confidence": "INSUFFICIENT_DATA",
    "preparation_performance": {
      "avg_kpt_mins": null,
      "sample_size": 0
    },
    "contains_demo_data": false
  }
}
```

**Errors**:
- `404 Not Found`: `{ "detail": "Unknown restaurant_id: REST_UNKNOWN" }`

---

### `GET /restaurants/{restaurant_id}/menu`

Fetch menu items for a restaurant.

**Query Parameters**:
- `category` (`string`, optional, max length `64`): Case-insensitive category filter.
- `dietary_type` (`"VEG" | "NON_VEG"`, optional): Filter by dietary classification (`422` for other values).
- `available_only` (`boolean`, default `true`).

**Response (`200 OK` — `RestaurantMenuResponse`)**:
```json
{
  "restaurant_id": "REST_MEHFIL",
  "restaurant_name": "Mehfil Biryani",
  "items": [
    {
      "item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
      "restaurant_id": "REST_MEHFIL",
      "name": "Chicken Dum Biryani",
      "description": "Slow-cooked Hyderabadi basmati rice with spiced chicken, mirchi ka salan, and raita.",
      "category": "Biryani",
      "price_inr": 249.0,
      "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80",
      "estimated_kpt_mins": 14.0,
      "freshness_limit_mins": 30.0,
      "available": true,
      "dietary_type": "NON_VEG",
      "is_catalogue_estimate": true
    }
  ],
  "total": 3
}
```

**Errors**:
- `404 Not Found`: `{ "detail": "Unknown restaurant_id: REST_UNKNOWN" }`
- `422 Unprocessable Entity`: Invalid `dietary_type` query value.

---

### `GET /categories`

List aggregated food categories across the catalogue.

**Query Parameters**:
- `available_only` (`boolean`, default `true`)

**Response (`200 OK` — `CategoriesListResponse`)**:
```json
{
  "categories": [
    {
      "category_id": "CAT_BIRYANI",
      "name": "Biryani",
      "item_count": 3,
      "restaurant_count": 1,
      "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80"
    }
  ],
  "total": 9
}
```

---

### `GET /search`

Search restaurants and food items by keyword, cuisine, or category.

**Query Parameters**:
- `q` (`string`, default `""`, max length `120`): Case-insensitive substring query across restaurant names, cuisines, dish names, descriptions, and categories.
- `cuisine` (`string`, optional, max length `64`)
- `category` (`string`, optional, max length `64`)
- `available_only` (`boolean`, default `true`)

**Response (`200 OK` — `SearchResponse`)**:
```json
{
  "query": "biryani",
  "restaurants": [
    {
      "restaurant_id": "REST_MEHFIL",
      "name": "Mehfil Biryani",
      "cuisine_categories": ["Biryani", "Hyderabadi", "North Indian"],
      "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
      "coords": [17.5165, 78.6272],
      "available": true,
      "estimated_kpt_mins": 14.0,
      "campus_zone_id": "ZONE_KEESARA_HUB",
      "address": "Mehfil Biryani, Keesara Main Road, Hyderabad, Telangana",
      "live_pulse_score": null,
      "review_tags": [],
      "is_demo_catalogue": true
    }
  ],
  "items": [
    {
      "item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
      "restaurant_id": "REST_MEHFIL",
      "name": "Chicken Dum Biryani",
      "description": "Slow-cooked Hyderabadi basmati rice with spiced chicken, mirchi ka salan, and raita.",
      "category": "Biryani",
      "price_inr": 249.0,
      "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80",
      "estimated_kpt_mins": 14.0,
      "freshness_limit_mins": 30.0,
      "available": true,
      "dietary_type": "NON_VEG",
      "is_catalogue_estimate": true
    }
  ],
  "total_restaurants": 1,
  "total_items": 3
}
```

---

### `GET /locations`

List campus hostel and gate drop-off locations with coordinates and pooling zones.

**Query Parameters**:
- `zone_id` (`string`, optional, max length `64`): Filter by `campus_zone_id`.

**Response (`200 OK` — `CampusLocationsResponse`)**:
```json
{
  "locations": [
    {
      "location_id": "LOC_HOSTEL_GATE_2",
      "name": "Boys Hostel Gate 2",
      "gate_name": "Hostel Gate 2",
      "location_type": "HOSTEL",
      "display_address": "Hostel Gate 2, Campus Zone, Cheeryal, Keesara, Telangana, India",
      "coords": [17.5230, 78.6338],
      "campus_zone_id": "ZONE_NORTH_HOSTELS",
      "aliases": ["hostel gate 2", "boys hostel gate 2", "bh2 gate", "bh2"]
    }
  ],
  "total": 5
}
```

---

### `GET /orders`

List customer orders from the live in-memory `SimulationEngine` with full tracking, scheduling, and pooling metadata. Completed (`DELIVERED`) orders are retained in memory during the active simulation session, and are cleared upon `POST /simulation/reset` or server restart.

**Query Parameters**:
- `status_group` (`"all" | "active" | "scheduled" | "completed" | "cancelled"`, default `"all"`).
- `state` (`string`, optional): Exact state filter (`SCHEDULED_HOLD`, `KOT_FIRED_PREPARING`, `RIDER_WAITING_AT_RESTAURANT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`). Invalid values return `422`.

**Response (`200 OK` — `OrderListResponse`)**:
```json
{
  "orders": [
    {
      "order_id": "ORD_101",
      "rider_id": "R1",
      "restaurant": "Mehfil Biryani",
      "food_item": "Chicken Dum Biryani",
      "location": "Hostel Gate 2",
      "restaurant_coords": [17.5165, 78.6272],
      "drop_coords": [17.5230, 78.6338],
      "state": "OUT_FOR_DELIVERY",
      "created_at": "2026-12-12T16:00:00+05:30",
      "target_time": null,
      "kot_trigger_time": "2026-12-12T16:00:00+05:30",
      "kot_fired": true,
      "kpt_remaining_mins": 0.0,
      "kpt_total_mins": 14.0,
      "live_eta_mins": 6.4,
      "freshness_limit_mins": 30.0,
      "freshness_remaining_mins": 26.2,
      "freshness_violated": false,
      "live_pulse_score": null,
      "review_tags": [],
      "is_pooled": false,
      "pool_id": null,
      "executed_algorithm": "A_STAR",
      "rider_coords": [17.5204, 78.6311],
      "route_coords": [[17.5165, 78.6272], [17.5230, 78.6338]],
      "restaurant_id": "REST_MEHFIL",
      "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
      "location_id": "LOC_HOSTEL_GATE_2",
      "campus_zone_id": "ZONE_NORTH_HOSTELS",
      "price_inr": 249.0,
      "dietary_type": "NON_VEG"
    }
  ],
  "total": 1,
  "counts": {
    "total": 1,
    "active": 1,
    "scheduled": 0,
    "completed": 0,
    "cancelled": 0
  }
}
```

---

### `GET /orders/{order_id}`

Fetch live tracking details for a single order (`OrderDetailView`), matching each item in `GET /orders`.

**Response (`200 OK` — `OrderDetailView`)**: Same object schema as an element of `GET /orders -> orders[]` (nullable fields: `rider_id`, `target_time`, `live_pulse_score`, `pool_id`, `rider_coords`, `restaurant_id`, `menu_item_id`, `location_id`, `campus_zone_id`, `price_inr`, `dietary_type`).

**Errors**:
- `404 Not Found`: `{ "detail": "Unknown order_id: ORD_DOES_NOT_EXIST" }`

---

### `GET /restaurants/{restaurant_id}/pulse`

Fetch rolling 48-hour exponential time-decayed Live-Pulse scores and preparation performance for a restaurant.

**Query Parameters**:
- `include_demo` (`boolean`, default `false`): Whether to include explicitly labelled demo fixtures. Without verified/eligible reviews, `live_pulse_score` and `lifetime_avg_rating` are strictly `null`.

**Response (`200 OK` — `RestaurantPulseResponse`)**:
```json
{
  "restaurant_id": "REST_MEHFIL",
  "restaurant_name": "Mehfil Biryani",
  "live_pulse_score": null,
  "lifetime_avg_rating": null,
  "review_tags": [],
  "eligible_count": 0,
  "confidence": "INSUFFICIENT_DATA",
  "preparation_performance": {
    "avg_kpt_mins": null,
    "sample_size": 0
  },
  "contains_demo_data": false
}
```

**Errors**:
- `404 Not Found`: `{ "detail": "Unknown restaurant_id: REST_UNKNOWN" }`

---

### `GET /pooling/eligible`

Expose backend-authoritative active pooling opportunities across riders, respecting carrying capacity, freshness deadlines, and campus zone clustering.

> **Frontend Interpretation**: When `eligible_for_pooling` is `true`, a live rider already has an active batch with remaining carrying capacity (`>= 1`), at least `10.0` minutes of minimum freshness headroom across its batch, and (when `restaurant_id` + `location_id` are supplied) satisfies campus geographic clustering constraints (`find_geographic_pool_candidates`). This is a real-time advisory signal for UI badges/tooltips — final multi-order pooling assignment remains backend-authoritative inside `SimulationEngine` when `POST /orders/create` executes.

**Query Parameters**:
- `restaurant_id` (`string`, optional, max length `64`): Validate against catalogue (`404` if unknown) and evaluate compatibility with that restaurant.
- `location_id` (`string`, optional, max length `64`): Validate against catalogue (`404` if unknown) and evaluate compatibility with that drop-off zone.

**Response (`200 OK` — `EligiblePoolingResponse`)**:
```json
{
  "active_algorithm": "A_STAR",
  "opportunities": [
    {
      "rider_id": "R1",
      "pool_id": "POOL_1",
      "rider_state": "EN_ROUTE_TO_PICKUP",
      "current_order_ids": ["ORD_101"],
      "restaurants": ["Mehfil Biryani"],
      "drop_locations": ["Boys Hostel Gate 2"],
      "campus_zone_ids": ["ZONE_NORTH_HOSTELS"],
      "remaining_capacity": 2,
      "min_freshness_remaining_mins": 28.5,
      "eligible_for_pooling": true,
      "reason": "2 slot(s) open with min freshness 28.5m"
    }
  ],
  "total_eligible_riders": 1
}
```

**Errors**:
- `404 Not Found`: `{ "detail": "Unknown restaurant_id: REST_BAD" }` or `{ "detail": "Unknown location_id: LOC_BAD" }`

---

## 9. Phase 8 Additions — Scheduled Cancellation & Scheduling Estimate IDs

### `POST /orders/{order_id}/cancel` (Canonical)

Cancel an eligible scheduled order prior to KOT dispatch (`state == "SCHEDULED_HOLD"`, `kot_fired == false`, and `sim_time < kot_trigger_time`). Repeated cancellation of an already `CANCELLED` order is idempotent and returns the original `cancelled_at` timestamp.

**Request**: No request body required.

**Response (`200 OK` — `CancelOrderResponse`)**:
```json
{
  "success": true,
  "order_id": "ORD_111",
  "state": "CANCELLED",
  "cancelled_at": "2026-12-13T10:30:00+05:30",
  "message": "Cancelled scheduled order ORD_111 and released slot reservations"
}
```

**Errors**:
- `404 Not Found`: `{ "detail": "Unknown order_id: ORD_UNKNOWN" }`
- `409 Conflict`: `{ "detail": "Immediate order ORD_101 cannot be cancelled" }` or `{ "detail": "Order ORD_102 can no longer be cancelled because kitchen preparation or KOT deadline has passed" }`

### `POST /scheduling/cancel` (Backward-Compatible Alias)

Invokes the same atomic `SimulationEngine.cancel_order(order_id)` service as `POST /orders/{order_id}/cancel`.

**Request (`CancelScheduledOrderRequest`)**:
```json
{
  "order_id": "ORD_111",
  "reason": "Optional note"
}
```

### Cancellation Metadata on `OrderSnapshot` & `OrderDetailView`

- `state`: Includes `"CANCELLED"` (terminal; excluded from `active`, `scheduled`, `completed`, surge demand, pooling, and KOT dispatch).
- `cancelled_at` (`string | null`): ISO 8601 timestamp when cancelled, or `null`.
- `can_cancel` (`boolean`): `true` only when `target_time != null`, `state == "SCHEDULED_HOLD"`, `kot_fired == false`, and `sim_time < kot_trigger_time`.
- `cancellation_deadline` (`string | null`): Authoritative `kot_trigger_time` for scheduled orders, or `null` for immediate orders.
- `cancellation_block_reason` (`string | null`): Human-readable reason when `can_cancel` is `false`.

### `POST /scheduling/estimate` (Name & Catalogue-ID Support)

Accepts either name-based fields (`restaurant`, `food_item`, `location`) or catalogue identifiers (`restaurant_id`, `menu_item_id`, `location_id`), or both (validating consistency with `404`/`422`). Uses `T_KOT = T_target - (KPT + Transit + OperationalBuffer + HandoverBuffer)`.

---

## 10. Phase 8G.1 Additions — Live Customer Reviews & Kitchen Pulse Intelligence

### Order Ownership & Authorization

- Pass an optional `X-Customer-Session: <session_id>` header when calling `POST /orders/create`. The backend binds `customer_session_id` to the created order (never exposed publicly).
- When an order reaches `DELIVERED`, the backend also issues an HMAC-SHA256 order-scoped `review_token`.
- Both `GET /orders/{order_id}/review-eligibility` and `POST /orders/{order_id}/reviews` require either `X-Customer-Session` matching the order's session OR `X-Review-Token` (`401` if missing, `403` if invalid).

### `GET /orders/{order_id}/review-eligibility`

Requires `X-Customer-Session` or `X-Review-Token`. Returns `200 OK` (`404` if unknown order):
```json
{
  "order_id": "ORD_101",
  "order_state": "DELIVERED",
  "can_review_restaurant": true,
  "can_review_food_item": true,
  "restaurant_review_submitted": false,
  "food_item_review_submitted": false,
  "eligibility_block_reason": null,
  "restaurant_review_id": null,
  "food_item_review_id": null
}
```

### `POST /orders/{order_id}/reviews`

Submit one `RESTAURANT` review and/or one `FOOD_ITEM` review for a `DELIVERED` order (`201 Created`, `401`/`403` unauthorized, `404` unknown order, `409` non-`DELIVERED` or duplicate `(order_id, review_scope)`, `422` invalid rating/text/tag).

- **Quality Tags Enum (`QualityTag`)**:
  - Positive: `FRESH_FOOD`, `GOOD_TASTE`, `HOT_FOOD`, `GOOD_PACKAGING`, `GOOD_PORTION`, `WELL_PREPARED`
  - Critical: `FOOD_ARRIVED_COLD`, `POOR_TASTE`, `POOR_PACKAGING`, `SMALL_PORTION`, `INCORRECT_ITEM`, `POOR_PREPARATION`, `CUSTOMER_REPORTED_STALE_FOOD`

**Request**:
```json
{
  "review_scope": "FOOD_ITEM",
  "rating": 4,
  "review_text": "The biryani was fresh and tasted good.",
  "quality_tags": ["FRESH_FOOD", "GOOD_TASTE"],
  "structured_ratings": { "taste": 4, "freshness": 5, "packaging": 4, "portion_size": 4 }
}
```

**Response (`201 Created`)**:
```json
{
  "success": true,
  "review_id": "REV_101",
  "order_id": "ORD_101",
  "restaurant_id": "REST_MEHFIL",
  "menu_item_id": "ITEM_MEHFIL_CHICKEN_BIRYANI",
  "review_scope": "FOOD_ITEM",
  "rating": 4,
  "quality_tags": ["FRESH_FOOD", "GOOD_TASTE"],
  "verified_order": true,
  "is_demo_review": false,
  "created_at": "2026-12-13T12:30:00+05:30",
  "updated_live_pulse_score": 4.0
}
```

### `GET /restaurants/{restaurant_id}/reviews` & `GET /restaurants/{restaurant_id}/menu/{menu_item_id}/reviews`

Query parameters: `sort` (`latest`, `oldest`, `highest_rated`, `lowest_rated`), `rating` (`1..5`), `sentiment` (`all`, `positive`, `neutral`, `critical`), `window_hours` (`> 0`), `review_scope` (`RESTAURANT | FOOD_ITEM`, restaurant endpoint only), `verified_only` (default `true`), `include_demo` (default `false`), `limit` (`1..100`, default `20`), `offset` (`>= 0`, default `0`).

### `GET /restaurants/{restaurant_id}/reviews/summary` & `GET /restaurants/{restaurant_id}/menu/{menu_item_id}/reviews/summary`

Lightweight summary returning `average_rating`, `total_review_count`, `recent_average_rating`, `recent_review_count`, `recent_window_hours` (`48.0`), `live_pulse_score` (exponential decay `exp(-ln(2)/6 * delta_hours)`), `rating_distribution`, `positive_tags`, `critical_tags`, `latest_review_at`, `confidence` (`INSUFFICIENT_DATA | LOW | MEDIUM | HIGH`), and `data_status` (`AVAILABLE | INSUFFICIENT_DATA`). Also embedded as optional `review_summary` on `GET /restaurants`, `GET /restaurants/{id}`, and `GET /restaurants/{id}/menu`.




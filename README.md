# ZestFlow

**ZestFlow** is an event-driven, real-time campus food delivery and logistics simulator built with **FastAPI**, **OpenStreetMap (OSRM & Nominatim)**, **Gemini Search Grounding**, and **React-Leaflet**. It models end-to-end kitchen preparation, rider batch pooling, traffic disruptions, and dynamic ETA prediction across a campus road network over a live 1-second WebSocket simulation loop.

---

## Core Innovations

### 1. Freshness-Constrained A\* & GBFS Pooling
ZestFlow scores and pools orders (up to 3 compatible orders per rider where `freshness_limit_mins >= 20.0`) using a freshness-penalized heuristic:

$$h(n) = w_1 \cdot \text{Dist}(n, \text{goal}) + w_2 \cdot \max(0, \text{ETA}(n) - \text{FreshnessLimit})$$

- Under normal load (`active orders < 4`), the dispatcher runs **Freshness-Constrained A\*** (`"A_STAR"`, balancing traveled path cost $g(n)$ and freshness heuristic $h(n)$).
- When zone congestion rises (`active orders >= 4`), the engine automatically switches to **Greedy Best-First Search** (`"GREEDY_BEST_FIRST"`) to prioritize immediate heuristic minimization and throughput.

### 2. Piecewise Dynamic ETA State Machine
Unlike naive static ETAs that freeze during kitchen delays, ZestFlow evaluates a continuous piecewise ETA over a **1-second WebSocket simulation loop** across five explicit order states:

`SCHEDULED_HOLD` $\rightarrow$ `KOT_FIRED_PREPARING` $\rightarrow$ `RIDER_WAITING_AT_RESTAURANT` $\rightarrow$ `OUT_FOR_DELIVERY` $\rightarrow$ `DELIVERED`

- While preparing or waiting at the restaurant, `live_eta_mins` continuously incorporates remaining Kitchen Preparation Time (`kpt_remaining_mins`) plus traffic-adjusted transit time.
- Once out for delivery, `live_eta_mins` integrates remaining partial-segment distance (`seg_km * (1 - prog)`) divided by live `segment_traffic_multipliers`.

### 3. Reverse-Scheduled Timely Ordering & Rolling 48-Hour Live-Pulse Reviews
- **Reverse-Scheduled Timely Ordering:** Pre-scheduled campus orders are held in `SCHEDULED_HOLD` until the exact Kitchen Order Ticket (KOT) trigger timestamp:

$$T_{\text{trigger}} = T_{\text{target}} - (\text{KPT} + \text{Transit} + \text{Buffer})$$

- **Rolling 48-Hour Live-Pulse Exponential Decay Reviews:** Merchant reliability and kitchen speed signals weight recent fulfillment telemetry over a rolling 48-hour exponential decay window so sudden kitchen bottlenecks surface immediately.

---

## Repository Structure

```text
ZestFlow/
├── backend/
│   ├── main.py                 # FastAPI app, lifespan 1s simulation loop, REST & WS endpoints
│   ├── requirements.txt        # Python dependencies (FastAPI, Uvicorn, Pydantic)
│   └── sim/
│       ├── __init__.py         # Simulation package initializer
│       └── state_machine.py    # SimulationEngine, A*/GBFS pooling, piecewise ETA, chaos hooks
├── frontend/                   # React + React-Leaflet live campus logistics UI (upcoming)
└── README.md
```

---

## Local Setup & Running the Backend

1. **Install dependencies:**
   ```bash
   pip install -r backend/requirements.txt
   ```

2. **Start the FastAPI simulation server** (from inside `backend/`):
   ```bash
   cd backend
   uvicorn main:app --reload --port 8000
   ```

3. **Verify health check:**
   ```bash
   curl http://127.0.0.1:8000/health
   ```

---

## API & WebSocket Contract Reference

| Endpoint / Channel | Method | Description |
| :--- | :--- | :--- |
| `/health` | `GET` | Returns service health and current simulation clock/algorithm status. |
| `/orders/create` | `POST` | Creates an immediate or reverse-scheduled order (`route_coords` defaults to the campus route when omitted). |
| `/ws/simulation` | `WS` | Streams 1-second JSON snapshots (`sim_time`, `active_algorithm`, `riders`, `orders`). Accepts `"RESET"` text frames to reset state. |
| `/chaos/traffic` | `POST` | Injects a traffic multiplier on an active route segment to test live ETA & rider slowdown. |
| `/chaos/kitchen-delay` | `POST` | Adds extra preparation minutes to an active kitchen order to trigger/extend `RIDER_WAITING_AT_RESTAURANT`. |
| `/chaos/spawn-pool-order` | `POST` | Spawns a pool-eligible order (`freshness_limit_mins >= 20.0`) to demonstrate batching and `A_STAR` $\rightarrow$ `GREEDY_BEST_FIRST` switching at 4+ active orders. |

### WebSocket Snapshot Schema (`WS /ws/simulation`)

```json
{
  "sim_time": "2026-12-11T12:00:10+00:00",
  "active_algorithm": "A_STAR",
  "riders": [
    {
      "rider_id": "RDR-1",
      "lat": 17.5182,
      "lon": 78.6289,
      "bearing": 44.8,
      "speed_kmh": 24.0,
      "status": "DELIVERING",
      "assigned_orders": ["ORD-1"],
      "current_segment_idx": 1,
      "segment_progress": 0.42,
      "segment_traffic_multipliers": [1.0, 1.0, 1.0, 1.0]
    }
  ],
  "orders": [
    {
      "order_id": "ORD-1",
      "state": "OUT_FOR_DELIVERY",
      "rider_id": "RDR-1",
      "live_eta_mins": 2.4,
      "g_cost": 0.35,
      "h_cost": 0.68,
      "kpt_remaining_mins": 0.0,
      "freshness_remaining_mins": 24.1
    }
  ]
}
```

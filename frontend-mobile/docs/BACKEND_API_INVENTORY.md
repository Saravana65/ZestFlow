# Original ZestFlow Backend API Inventory (Read-Only Audit)

Verified against `ZestFlow/backend/main.py` (`HEAD`: `e0f1aa2c10ae83264d8b3fba224fe1970d5a3dbd`) and `https://zestflow-backend-cz6m.onrender.com`.

## Health & Simulation
- `GET /health` -> `{ status, running, demo_mode, sim_time, active_algorithm, active_orders, riders }`
- `GET /simulation/state` -> `SimulationSnapshot`
- `POST /simulation/start`, `/simulation/pause`, `/simulation/reset`
- `WS /ws/simulation`

## Catalogue & Discovery
- `GET /restaurants` -> `{ restaurants: RestaurantSummary[], total }` (5 Keesara/Hyderabad demo restaurants: `REST_MEHFIL`, `REST_PISTA`, `REST_CREAM`, `REST_TANDOOR`, `REST_NIGHT`)
- `GET /restaurants/{restaurant_id}` -> `{ restaurant, menu, pulse }`
- `GET /restaurants/{restaurant_id}/menu` -> `{ restaurant_id, restaurant_name, items, total }`
- `GET /categories` -> `{ categories, total }`
- `GET /search?q=...&dietary=...` -> `{ query, restaurants, items, total_restaurants, total_items }`
- `GET /locations` -> `{ locations, total }` (5 Keesara/Hyderabad campus locations: `LOC_HOSTEL_GATE_2`, `LOC_GIRLS_HOSTEL_GATE`, `LOC_ACADEMIC_MAIN`, `LOC_CAMPUS_MAIN_GATE`, `LOC_SPORTS_COMPLEX`)

## Orders, Pooling, Scheduling & Reviews (Prepared for Phases 17C–17G)
- `POST /orders/create`, `GET /orders`, `GET /orders/{order_id}`, `POST /orders/{order_id}/cancel`
- `GET /pooling/eligible`
- `GET /scheduling/slots`, `GET /scheduling/kitchen-capacity`, `GET /scheduling/orders/{order_id}`, `POST /scheduling/estimate`, `POST /scheduling/reschedule`, `POST /scheduling/cancel`
- `GET /restaurants/{restaurant_id}/pulse`, `GET /reviews/pulse`, `GET /reviews/restaurant`, `GET /restaurants/{restaurant_id}/reviews`, `POST /orders/{order_id}/review`

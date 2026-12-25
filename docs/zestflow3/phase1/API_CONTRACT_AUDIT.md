# ZestFlow 3.0 — API Contract Audit

Total routes registered in `backend/main.py`: **38 HTTP endpoints** and **1 WebSocket endpoint** (`/ws/simulation`).

## Endpoint Groups

| Group | Endpoints |
|---|---|
| Health | `GET /health` |
| Simulation | `GET /simulation/state`, `POST /simulation/start`, `POST /simulation/pause`, `POST /simulation/reset` |
| Orders & Checkout | `POST /orders` (checkout), `GET /orders`, `GET /orders/{order_id}`, `POST /orders/{order_id}/cancel` |
| Chaos / Demo | `POST /chaos/traffic`, `POST /chaos/kitchen-delay`, `POST /chaos/spawn-pool-order` |
| Reviews & Live-Pulse | `GET /reviews/pulse`, `GET /reviews/restaurant`, `POST /reviews/...`, `GET /restaurants/{restaurant_id}/reviews`, `GET /restaurants/{restaurant_id}/pulse` |
| Scheduling | `GET /scheduling/slots`, `GET /scheduling/kitchen-capacity`, `GET /scheduling/orders/{order_id}`, `POST /scheduling/estimate`, `POST /scheduling/reschedule`, `POST /scheduling/cancel` |
| Environment | `GET /environment/status`, `GET /environment/traffic`, `GET /environment/weather` |
| Catalogue & Search | `GET /restaurants`, `GET /restaurants/{restaurant_id}`, `GET /restaurants/{restaurant_id}/menu`, `GET /categories`, `GET /search`, `GET /locations` |
| Pooling | `GET /pooling/eligible` |
| WebSocket | `WS /ws/simulation` |

## Compatibility

All existing paths, request schemas, response models, and WebSocket snapshot contracts were preserved unchanged in Phase 1. Request body size limiting middleware (`MAX_REQUEST_BODY_BYTES`, default `262144`) is active in `main.py`.

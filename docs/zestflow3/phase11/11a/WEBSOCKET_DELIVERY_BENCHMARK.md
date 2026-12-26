# WebSocket Delivery Benchmark

Measured against live `uvicorn` `/ws/simulation` (`phase11a_summary.json`, `ws_sustained_delivery`):

| Target Clients | Connected & Received Initial Snapshot | Errors | Connect + Initial Delivery (ms) |
|---:|---:|---:|---:|
| 10 | 10 (100%) | 0 | 26.78 |
| 25 | 25 (100%) | 0 | 43.88 |
| 50 | 50 (100%) | 0 | 118.03 |
| 100 | 100 (100%) | 0 | 184.40 |

- `ConnectionManager` enforces `max_connections=200`, `send_timeout_seconds=0.5`, per-socket `asyncio.Lock`, and slow-client eviction (`evicted_slow_clients` counter).

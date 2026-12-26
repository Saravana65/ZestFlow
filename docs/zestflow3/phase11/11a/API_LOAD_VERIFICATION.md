# API Load Verification

Measured against live `uvicorn` backed by PostgreSQL `16.4` + PostGIS `3.4.3` (`phase11a_summary.json`, `api_scalability`):

| Category | Endpoint | Concurrency | Requests | RPS | Errors | Median (ms) | P95 (ms) | P99 (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `lightweight_read` | `/health/live` | 20 | 60 | 356.7 | 0 | 37.282 | 88.166 | 99.944 |
| `postgres_query` | `/des/runs?limit=10` | 10 | 30 | 170.4 | 0 | 47.965 | 93.733 | 101.891 |
| `routing_compute` | `POST /routing/compute` | 5 | 15 | 302.4 | 0 | 11.376 | 25.580 | 25.580 |
| `ml_inference` | `POST /ml/predict-eta` | 5 | 15 | 7.9 | 14 | 267.126 | 1,895.645 | 1,895.645 |
| `allocation_preview` | `POST /allocation/preview` | 5 | 15 | 244.9 | 0 | 9.777 | 41.159 | 41.159 |
| `batching_preview` | `POST /batching/preview` | 5 | 15 | 309.7 | 0 | 13.317 | 23.672 | 23.672 |

## Findings
- Read, PostgreSQL, routing, allocation, and batching endpoints sustained `170.4–356.7 RPS` with `0` errors.
- `/ml/predict-eta` returned `200 OK` on single steady-state calls (`ML_SINGLE: 200`) but experienced `14/15` errors under initial concurrent burst due to lazy model loading; pre-warming `ml_inference_service` at startup is recommended before production load.

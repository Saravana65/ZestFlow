# Kubernetes Performance Benchmark

Measured through live Traefik Ingress (`http://127.0.0.1:8080`, `phase11c_summary.json`, git `36e85a085f7e9195a8139057521e8fa60f3dd1f7`):

| Category | Endpoint | Concurrency | Requests | RPS | Errors | Median (ms) | P95 (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| `lightweight_read` | `/health/live` | 15 | 45 | 300.7 | 0 | 37.940 | 72.810 |
| `postgres_query` | `/des/runs?limit=10` | 10 | 30 | 188.6 | 0 | 39.561 | 98.892 |
| `routing_compute` | `POST /routing/compute` | 5 | 15 | 211.6 | 0 | 17.126 | 36.556 |
| `ml_inference` | `POST /ml/predict-eta` | 5 | 15 | 295.9 | 0 | 14.960 | 28.185 |
| `allocation_preview` | `POST /allocation/preview` | 5 | 15 | 182.4 | 0 | 26.703 | 38.603 |
| `batching_preview` | `POST /batching/preview` | 5 | 15 | 213.6 | 0 | 23.483 | 34.512 |

- **Sustained WebSocket (`ws_sustained_50`):** `50/50` connected, `45/50` events received (`487.85 ms`, `0` connection errors).
- **Note:** On a fixed 2-vCPU host, multiple Kubernetes pods share the same 2 physical vCPUs; throughput matches Docker Compose without super-linear gains.

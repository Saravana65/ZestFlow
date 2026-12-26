# API Load Test Report

Measured against live `uvicorn` (`http://127.0.0.1:8000`) backed by PostgreSQL `16.4` + PostGIS `3.4.3` using async `httpx` (`docs/zestflow3/phase10/results/phase10_summary.json`, `api_and_ws.api_load`):

| Concurrency | Requests | Throughput (RPS) | Errors | Min (ms) | Mean (ms) | Median (ms) | Std (ms) | P95 (ms) | P99 (ms) | Max (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `1` | 20 | 181.4 | 0 | 1.424 | 5.492 | 1.737 | 8.361 | 27.241 | 27.508 | 27.508 |
| `10` | 30 | 294.4 | 0 | 3.397 | 31.358 | 15.199 | 31.498 | 90.898 | 94.551 | 94.551 |
| `25` | 75 | 399.2 | 0 | 8.822 | 53.509 | 48.636 | 33.614 | 106.011 | 185.514 | 185.514 |
| `50` | 150 | **421.3** | 0 | 9.146 | 98.106 | 92.966 | 66.827 | 216.229 | 305.927 | 336.527 |
| `100` | 300 | 365.0 | 0 | 14.754 | 231.660 | 186.133 | 195.067 | 660.684 | 762.616 | 793.392 |

## Findings
- **Peak measured throughput:** **421.3 RPS** at concurrency `50` (`0` errors across all `575` total requests).
- At concurrency `100`, single-worker Uvicorn on 2 vCPUs saturates, lowering throughput to `365.0 RPS` and raising P95 latency to `660.684 ms` while maintaining `0` HTTP errors.

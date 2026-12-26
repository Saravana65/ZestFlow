# Redis Performance Benchmark

Measured against `redis:7.4.2-alpine` in Codespace `shiny-halibut-x5qpjw9j57jv296q6` (`phase11b_summary.json`, `redis_used_memory_human: 3.54M`):

## 1. Pipeline Scaling
| Operations | Pipeline SET (ms) | SET Throughput (ops/s) | Pipeline GET (ms) | GET Throughput (ops/s) |
|---:|---:|---:|---:|---:|
| `100` | 4.30 | 23,277.4 | 1.61 | 62,282.9 |
| `1,000` | 21.51 | 46,480.8 | 13.67 | 73,175.0 |
| `10,000` | 206.98 | 48,313.0 | 140.90 | 70,972.8 |

## 2. Concurrent GET+SET Pairs
| Concurrency | Requests | Throughput (RPS) | Median (ms) | P95 (ms) |
|---:|---:|---:|---:|---:|
| `1` | 50 | 1,808.5 | 0.518 | 0.614 |
| `10` | 100 | 2,325.3 | 3.027 | 13.241 |
| `25` | 250 | 2,820.9 | 6.659 | 21.514 |
| `50` | 500 | **3,023.0** | 12.924 | 41.807 |

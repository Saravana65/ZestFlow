# ML Performance Report

## 1. Vectorized Batch Inference Scaling
Source: `docs/zestflow3/phase10/results/phase10_summary.json` (`ml`).

| Batch Size | Median Latency (ms) | P95 Latency (ms) | Throughput (pred/s) | Peak Memory (KiB) |
|---:|---:|---:|---:|---:|
| `100` | 70.349 | — | 1,421.5 | 208.34 |
| `1,000` | 183.590 | — | 5,446.9 | 1,232.05 |
| `5,000` | 784.795 | 831.084 | 6,371.1 | 5,705.51 |

## 2. Before vs After Optimization (Phase 7 -> Phase 8/10)
- **Phase 7 per-row baseline (`1,000` records):** `30,647.66 ms` (`~32.6` pred/s)
- **Phase 10 vectorized batch (`1,000` records):** `183.590 ms` (`5,446.9` pred/s) -> **166.9x faster**.
- At `5,000` records, median latency remains sub-second (`784.795 ms`, P95 `831.084 ms`) with `5,705.51 KiB` peak memory.

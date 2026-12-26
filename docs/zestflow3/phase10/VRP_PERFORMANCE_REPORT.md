# VRP Performance Report

## 1. Batching & VRP Benchmark (`100` Orders / `20` Riders)
Source: `docs/zestflow3/phase10/results/phase10_summary.json` (`vrp`).

| Strategy | Assigned Orders | Latency (ms) | Total Distance (m) |
|---|---:|---:|---:|
| `INDEPENDENT` | 20 | 6.16 | — |
| `GREEDY_BATCHING` | 63 | 63.10 | — |
| `OR_TOOLS_VRP` (`budget=0.25s`) | 32 | 344.47 | — |
| `OR_TOOLS_VRP` (`budget=1.0s`) | 72 | 1,109.40 | 76,744.2 |
| `HYBRID_DBSCAN_VRP` (`budget=0.5s`) | 72 | 612.22 | 76,878.1 |

## 2. Analysis
- `HYBRID_DBSCAN_VRP` (`budget=0.5s`) matches `OR_TOOLS_VRP` (`budget=1.0s`) in assigned orders (`72 / 100`) with nearly identical total route distance (`76,878.1 m` vs `76,744.2 m`, `+0.17%`) while running **1.81x faster** (`612.22 ms` vs `1,109.40 ms`).
- Constraining `OR_TOOLS_VRP` to `0.25s` drops assigned orders from `72` to `32`, confirming solver time budget sensitivity.

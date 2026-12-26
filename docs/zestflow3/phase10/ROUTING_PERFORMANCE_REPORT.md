# Routing Performance Report

## 1. Large Graph Benchmark (`49,729` Nodes)
Source: `docs/zestflow3/phase10/results/phase10_summary.json` (`routing`).

| Algorithm | Wall Time (ms) | Path Cost (m) | Optimality Gap | Peak Memory (KiB) |
|---|---:|---:|---:|---:|
| `dijkstra` | 1,315.022 | 53,009.76 | 0.0% | 8,001.98 |
| `astar` | 3,357.713 | 53,009.76 | 0.0% | — |
| `gbfs` | 228.156 | — | 8.574% | — |
| `bidir_dijkstra` | 1,959.836 | 53,009.76 | 0.0% | — |
| `bidir_astar` | 4,314.727 | 53,009.76 | 0.0% | — |

- `gbfs` expanded `445` nodes with an `8.574%` optimality gap.
- `dijkstra`, `astar`, `bidir_dijkstra`, and `bidir_astar` all returned exact optimal paths (`0.0%` gap).

## 2. Landmark ALT Benchmark (`10,000` Nodes)
- **`dijkstra`:** `213.007 ms`
- **`alt` (A* + Landmarks + Triangle Inequality):** `12.987 ms` query time (`199` nodes expanded, `0.0%` gap), with `393.64 ms` one-time preprocessing (`prep_ms`).
- Query speedup vs `dijkstra` at `10,000` nodes: **16.40x**.

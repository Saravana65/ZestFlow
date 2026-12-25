# ZestFlow 3.0 — Phase 3 Routing Benchmark Report

**Environment:** GitHub Codespaces `shiny-halibut-x5qpjw9j57jv296q6` (`Debian 12`, `2` vCPUs, `7.8 GiB` RAM, `Python 3.12.11`, `seed=42`, `12` random source–destination pairs per graph).

## Measured Results (`backend/scripts/benchmark_routing.py`)

| Graph | Algorithm | Median (ms) | P95 (ms) | Mean Nodes | Max Gap vs Dijkstra | Peak Mem (KiB) |
|---|---|---:|---:|---:|---:|---:|
| Campus (`V=13, E=26`) | `DIJKSTRA` | 0.064 | 0.093 | 7.8 | 0.00% | 2.8 |
| Campus (`V=13, E=26`) | `BI_DIJKSTRA` | 0.050 | 0.098 | 5.8 | 0.00% | 3.0 |
| Campus (`V=13, E=26`) | `ALT` (0.36ms pre) | 0.070 | 0.118 | 5.0 | 0.00% | 2.1 |
| `N=100, E=360` | `DIJKSTRA` | 0.275 | 0.762 | 44.3 | 0.00% | 9.3 |
| `N=100, E=360` | `ALT` (3.56ms pre) | 0.118 | 0.326 | 7.3 | 0.00% | 4.3 |
| `N=1,000, E=3,872` | `DIJKSTRA` | 9.679 | 13.248 | 580.6 | 0.00% | 82.1 |
| `N=1,000, E=3,872` | `GBFS` | 3.560 | 4.007 | 22.5 | 26.69% | 8.4 |
| `N=1,000, E=3,872` | `ALT` (39.17ms pre) | 1.026 | 3.725 | 40.8 | 0.00% | 22.4 |
| `N=10,000, E=39,600` | `DIJKSTRA` | 80.327 | 189.890 | 4662.8 | 0.00% | 1038.7 |
| `N=10,000, E=39,600` | `A_STAR` | 186.012 | 673.403 | 2563.6 | 0.00% | 955.5 |
| `N=10,000, E=39,600` | `BI_A_STAR` | 195.506 | 659.072 | 2029.9 | 0.00% | 964.0 |
| `N=10,000, E=39,600` | `GBFS` | 51.572 | 102.166 | 61.8 | 25.21% | 35.4 |
| `N=10,000, E=39,600` | `ALT` (604.34ms pre) | **5.183** | 53.507 | **252.2** | **0.00%** | 249.7 |
| `N=50,000, E=199,104` | `DIJKSTRA` | 296.126 | 1224.446 | 15474.2 | 0.00% | 5000.1 |
| `N=50,000, E=199,104` | `BI_DIJKSTRA` | **231.731** | 1364.688 | 10464.2 | **0.00%** | 4245.1 |
| `N=50,000, E=199,104` | `A_STAR` | 758.579 | 2106.837 | 8530.7 | 0.00% | 4136.8 |
| `N=50,000, E=199,104` | `BI_A_STAR` | 726.147 | 2406.092 | 6854.2 | 0.00% | 3140.7 |
| `N=50,000, E=199,104` | `GBFS` | 382.764 | 447.833 | 110.5 | 27.03% | 66.6 |

*Key Observation:* On `10,000` nodes, `ALT` (`604.34ms` one-time preprocessing) achieves `5.183ms` median query latency (`15.5x` faster than Dijkstra) with `0.00%` optimality gap. In pure Python, Haversine `A*` and `BI_A_STAR` expand fewer nodes than Dijkstra/Bi-Dijkstra (`2,029.9` vs `4,662.8` on 10k nodes) but incur per-edge trigonometric overhead.

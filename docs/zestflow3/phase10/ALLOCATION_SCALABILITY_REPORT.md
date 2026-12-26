# Allocation Scalability Report

## 1. Solver Comparison (`docs/zestflow3/phase10/results/phase10_summary.json`)
| Matrix Size | Solver | Latency (ms) | Peak Memory (KiB) |
|---|---|---:|---:|
| `250 x 250` | Educational pure-Python Hungarian | 1,743.399 | 542.95 |
| `250 x 250` | SciPy `linear_sum_assignment` | 2.233 | 4.16 |
| `500 x 500` | SciPy `linear_sum_assignment` | 10.732 | 8.07 |
| `500 x 250` | SciPy `linear_sum_assignment` | 1.176 | — |

## 2. Conclusions
- At `250 x 250`, SciPy `linear_sum_assignment` is **~780.7x faster** (`2.233 ms` vs `1,743.399 ms`) and uses **~130x less memory** (`4.16 KiB` vs `542.95 KiB`) than the educational pure-Python implementation while matching optimal assignment costs.
- Switching large-scale `STRATEGY_C_HUNGARIAN` simulation runs to SciPy `linear_sum_assignment` eliminates the $O(N^3)$ pure-Python bottleneck observed at `5,000` orders.

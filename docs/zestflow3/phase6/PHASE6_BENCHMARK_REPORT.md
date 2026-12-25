# ZestFlow 3.0 — Phase 6 Benchmark Report

## 1. Environment & Methodology
- **Execution Environment:** GitHub Codespace `shiny-halibut-x5qpjw9j57jv296q6` (Debian 12, 2 vCPUs, 7.8 GiB RAM, Python 3.12.11, PostgreSQL 16.4, PostGIS 3.4.3, OR-Tools 9.15.6755, SciPy 1.18.1).
- **Command:** `.venv/bin/python -m scripts.benchmark_freshness --trials 3`
- **Trials:** 3 repeated trials per workload (`10/3`, `25/5`, `50/10`, `100/20` orders/riders), reporting median and P95 latency, peak Python `tracemalloc` memory (`KiB`), mean delivery quality (`mean_Q`), quality threshold violations (`viol`), and total route distance (`dist`).
- **Disclaimer:** Synthetic campus/urban workloads with hypothetical quality profiles (`hypothetical_simulation_v1`). Results measure algorithm behavior on synthetic inputs and do not represent production throughput.

## 2. Hungarian Solver Comparison (Educational Python vs SciPy C++)

| Matrix Size | Educational Python | SciPy `linear_sum_assignment` |
|---:|---:|---:|
| 50 x 50 | 2.41 ms | 0.18 ms |
| 100 x 100 | 12.94 ms | 0.68 ms |
| 250 x 250 | 154.27 ms | 4.21 ms |

## 3. Quality-Aware Workload Benchmarks (`trials=3`)

### 10 Orders / 3 Riders
| Objective Mode | Mean Q | Violations | Total Distance | Median Latency | P95 Latency | Peak Memory |
|---|---:|---:|---:|---:|---:|---:|
| `distance` | 0.8061 | 0.7 | 9,162.5 m | 1,018.6 ms | 1,120.3 ms | 2,702.7 KiB |
| `time` | 0.8273 | 0.3 | 16,989.1 m | 4.8 ms | 4.8 ms | 20.0 KiB |
| `quality` | 0.8823 | 0.0 | 2,817.0 m | 1,009.8 ms | 1,012.8 ms | 37.8 KiB |

### 25 Orders / 5 Riders
| Objective Mode | Mean Q | Violations | Total Distance | Median Latency | P95 Latency | Peak Memory |
|---|---:|---:|---:|---:|---:|---:|
| `distance` | 0.7922 | 0.7 | 7,207.1 m | 1,058.0 ms | 1,062.8 ms | 185.4 KiB |
| `time` | 0.7955 | 2.3 | 29,772.3 m | 22.5 ms | 24.7 ms | 33.4 KiB |
| `quality` | 0.8794 | 0.0 | 8,568.4 m | 1.8 ms | 1.9 ms | 22.9 KiB |

### 50 Orders / 10 Riders
| Objective Mode | Mean Q | Violations | Total Distance | Median Latency | P95 Latency | Peak Memory |
|---|---:|---:|---:|---:|---:|---:|
| `distance` | 0.7913 | 3.0 | 20,215.4 m | 1,221.4 ms | 1,232.8 ms | 631.3 KiB |
| `time` | 0.8108 | 3.0 | 61,019.3 m | 101.3 ms | 113.4 ms | 64.2 KiB |
| `quality` | 0.8809 | 0.0 | 15,975.7 m | 7.1 ms | 7.3 ms | 46.5 KiB |

### 100 Orders / 20 Riders
| Objective Mode | Mean Q | Violations | Total Distance | Median Latency | P95 Latency | Peak Memory |
|---|---:|---:|---:|---:|---:|---:|
| `distance` | 0.8157 | 0.3 | 18,395.4 m | 1,822.2 ms | 1,922.9 ms | 2,310.5 KiB |
| `time` | 0.7943 | 8.7 | 128,376.3 m | 338.9 ms | 362.2 ms | 124.8 KiB |
| `quality` | 0.8711 | 0.0 | 35,581.4 m | 25.4 ms | 30.6 ms | 91.6 KiB |

## 4. Observations & Limitations
- Across all four synthetic workload sizes (`10/3`, `25/5`, `50/10`, `100/20`), the `quality` mode achieved `0.0` mean quality violations and the highest `mean_Q` (`0.8711` to `0.8823`), compared with `0.3–8.7` violations in `distance` and `time` modes.
- SciPy `linear_sum_assignment` reduced `250x250` assignment solve time from `154.27 ms` (educational Python) to `4.21 ms`.
- Limitations: 3-trial synthetic benchmark on 2 vCPUs; quality parameters are hypothetical simulation constants (`hypothetical_simulation_v1`) rather than empirically calibrated restaurant telemetry.

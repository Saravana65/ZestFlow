# Observability Overhead Benchmark

Executed via `backend/scripts/phase11d_benchmark.py` (`300` samples per configuration).

| Mode | Median Latency (ms) | P95 Latency (ms) | Added Overhead / Request |
| :--- | :--- | :--- | :--- |
| Disabled (`otel_enabled=False`, no metric/log formatting) | `0.0001` | `0.0002` | Baseline |
| Enabled (`MetricsRegistry` + `StructuredJsonFormatter` + `OTel`) | `0.0289` | `0.0615` | `+0.0288 ms` |

Conclusion: In-process metrics collection, JSON log formatting, and OTel span creation add `< 0.03 ms` median overhead per request.

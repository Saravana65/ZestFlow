# ZestFlow — Phase 8 Environmental Routing Benchmarks

Recorded by running `python -m core.environment_benchmark` from `ZestFlow/backend/`. Scenarios B, D, and G use deterministic `httpx.MockTransport` fixtures; Scenario A, C, E, and F run directly against `SimulationEngine`.

| Scenario | Baseline Transit | Adjusted Transit | ETA Before -> After | Rerouted | API Requests | Cache Hits | Exec Time (ms) | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **A. Normal Delivery (Baseline)** | 2.52m | 2.52m | 13.02m -> 13.02m | No | 0 | 0 | 1.57 ms | Neutral `1.0x` baseline |
| **B. Live Traffic Congestion (TomTom fixture)** | 2.52m | 7.55m | 13.02m -> 18.05m | No | 2 | 0 | 9.93 ms | `mults=[3.0, 3.0]` |
| **C. Manual Traffic Jam (3.0x chaos)** | 2.52m | 5.05m | 13.02m -> 15.55m | No | 0 | 0 | 1.02 ms | Manual chaos layer enforced |
| **D. Rainy Weather (Open-Meteo fixture)** | 2.52m | 3.53m | 13.02m -> 14.03m | No | 0 | 0 | 3.21 ms | `severity=HEAVY_RAIN`, `mult=1.4x` |
| **E. Alternative Route Selection (A*)** | 4.00m | 5.00m | 11.50m -> 12.50m | **Yes** | 0 | 0 | 1.31 ms | `route_version` `1 -> 2`, path `['R', 'M2', 'G']` |
| **F. Scheduled Lunch Order Recalculation** | 2.52m | 10.08m | 40.00m -> 40.00m | No | 0 | 0 | 1.57 ms | `kot_shifted_earlier_mins=7.56` |
| **G. Provider Outage Fallback** | 2.52m | 2.52m | 13.02m -> 13.02m | No | 2 | 0 | 1.84 ms | `safe_fallback_mults=[1.0, 1.0]` |

## Separate Live External Weather Smoke Check
- **Open-Meteo (`https://api.open-meteo.com/v1/forecast` at `17.5205, 78.6312`):** Reached live with HTTP 200 OK (`28.9°C`, rain `0.0 mm`, WMO `0`, wind `7.8 km/h`, `2026-12-12T12:45:00+05:30`).
- **TomTom Traffic:** Live API calls **unverified** in this environment because `TOMTOM_API_KEY` is not configured (`HAS_TOMTOM_KEY: False`); all TomTom client, budget guard, mapping, and outage-fallback paths were verified via `pytest` mocked HTTP suites.

# Phase 10 Corrective Performance Report

Source: [phase11a_summary.json](file:///C:/Users/ssana/Desktop/Swiggy%20Hackathon/ZestFlow-3/docs/zestflow3/phase11/11a/results/phase11a_summary.json) (git `59ca0414f4d167a46596697da7b9aa02b038c619`).

## Summary of Fixes
1. **5,000-Order Hungarian DES:** Reduced from `8,819,886.662 ms` (~2.45h) in Phase 10 to **`13,767.156 ms`** (**13.77s**, **640.7x** faster) via workload-aware `solve_assignment(..., solver_backend="auto")` selecting SciPy `linear_sum_assignment`.
2. **Medium-500 Adaptive OR-Tools DES:** Reduced from `36,381.698 ms` in Phase 10 to **`18,415.851 ms`** (**1.98x** faster) while increasing delivered orders from `408` (`0.8111`) to **`476`** (`0.8623`).
3. **Expanded API Benchmark:** Separated lightweight reads (`356.7 RPS`), PostgreSQL queries (`170.4 RPS`), routing (`302.4 RPS`), allocation (`244.9 RPS`), batching (`309.7 RPS`), and ML inference (surfaced cold-start lazy-load contention under concurrent burst: `14/15` errors vs `200 OK` on single steady-state calls).
4. **WebSocket Delivery:** Verified `10`, `25`, `50`, and `100` concurrent clients connecting and receiving the initial snapshot with `0` errors (`184.4 ms` total at `100` clients).

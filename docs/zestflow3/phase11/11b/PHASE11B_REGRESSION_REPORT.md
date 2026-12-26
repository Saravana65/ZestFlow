# Phase 11B Regression Report

- **Backend (`pytest -q --cov=core --cov=database`):** **`251 passed, 1 skipped in 174.43s (0:02:54)`**, `0` failures, **`85%` coverage** (`8,367` statements, `1,294` missed). (The 1 skipped test `test_pg_persistent_auth_across_service_restarts` was separately verified live against PostgreSQL across `backend-a` and `backend-b` via `phase11b_benchmark.py`.)
- **Frontend (`vitest run --run` + `tsc --noEmit` + `vite build`):** **`15` test files, `88 passed in 41.37s`**; `vite build` transformed `2,824` modules in `1.25s`.
- **Playwright Browser Verification:** `PLAYWRIGHT_P11B_ERRORS: 0 []` across `1920x1080`, `1440x900`, `768x1024`, and `390x844`.

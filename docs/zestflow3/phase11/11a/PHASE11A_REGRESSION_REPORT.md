# Phase 11A Regression Report

- **Backend (`pytest -q --cov=core --cov=database` with PostgreSQL `16.4` + PostGIS `3.4.3`):**
  - **`248 passed in 171.00s (0:02:51)`**, `0` failures.
  - **Coverage:** **`85%`** (`8,310` statements, `1,262` missed; `core/allocation.py` `97%`, `core/des_simulator.py` `93%`).
- **Frontend (`vitest run --run` + `tsc --noEmit` + `vite build`):**
  - **`15` test files, `88 passed in 32.34s`**.
  - **`tsc --noEmit && vite build`:** `2,824` modules transformed, built in `1.13s`.
- **Playwright Browser Verification (`/command-centre` via `vite preview` + live PostgreSQL `uvicorn`):**
  - **`PLAYWRIGHT_P11A_ERRORS: 0 []`** across `1920x1080`, `1440x900`, `768x1024`, `390x844`.

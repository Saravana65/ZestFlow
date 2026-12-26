# Methodology and Reproducibility

## 1. Execution Environment
- **Host:** GitHub Codespace `shiny-halibut-x5qpjw9j57jv296q6` (2 vCPUs, Linux `6.8.0-1073-azure-x86_64`)
- **Database:** PostgreSQL `16.4` + PostGIS `3.4.3` running in isolated Docker Compose
- **Runtime:** Python `3.12.11`, FastAPI + Uvicorn (`http://127.0.0.1:8000`)

## 2. Reproducible Commands
```bash
# Run unified Phase 10 benchmark suite against live PostgreSQL + Uvicorn
PYTHONPATH=backend DATABASE_BACKEND=postgresql python backend/scripts/phase10_benchmark_suite.py

# Run backend test suite with coverage
PYTHONPATH=backend pytest -q --cov=core --cov=database

# Run frontend checks and production build
cd frontend && npm run test && npx tsc --noEmit && npm run build
```

## 3. Measurement Discipline
- **No fabricated numbers:** All metrics in `phase10_summary.json` are directly measured outputs.
- **Sample-size transparency:** Microbenchmarks report `min`, `mean`, `median`, `std`, `p95`, `p99`, `max`, and exact request/trial counts; small-sample runs are not extrapolated into city-scale claims.
- **Separate startup vs steady-state:** Preprocessing (`alt` `prep_ms=393.64`), index build (`887.31 ms` at `100k` rows), and query execution are reported separately.
- **Peak memory:** Tracked via Python `tracemalloc` (`KiB`) per benchmark workload.

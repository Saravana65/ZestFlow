# Reproducing Phase 19A

Baseline [3d18363](https://github.com/Saravana65/ZestFlow/commit/3d1836341b6527088628940f0bfc6e9f222fccaa) on integration/zestflow2. All benchmark code, raw outputs and figures live here. Use a disposable checkout to regenerate outputs. [Summary](HACKATHON_IMPACT_SUMMARY.md) links the analysis pages.

## Recorded evidence

Run from the repository root in PowerShell. The recorded host used Python 3.14.4, Matplotlib 3.10.9, HTTPX 0.29.0, websockets 16.0, Node 24.15.0, Playwright 1.66.0 and Edge. Use the backend requirements and the two existing frontend lockfiles. Install Matplotlib separately if needed. No API keys are required. Use a clean shell with no production database, provider or admin variables.

```powershell
python docs/benchmarks/verify.py
python docs/benchmarks/charts.py
```

The first command checks recorded data, not live services. The second renders seven 2800 × 1575 PNG files plus algorithm.csv and pooling.csv from JSON. Changing data requires refreshing the analysis prose separately.

## Isolated simulation

```powershell
python docs/benchmarks/run.py
python docs/benchmarks/charts.py
```

lab.py copies backend and contract files to a temporary directory, omits databases and local environment files, changes working directory and selects offline demo mode. The engine, heuristics, original UI and algorithm weights are untouched.

- Routing uses the existing 12 × 12 east/north grid, fixed per-edge traffic and speed corridors. The first pair is corner to corner. The next 99 use seed 1901, starting in rows and columns 0–5 and ending in 6–11. Smaller workloads are prefixes. Each function runs all routes once before timing. Rotate execution order for nine repeats. Measure perf_counter_ns around the batch. Report median batch milliseconds, summed explorations, distance and time cost. Divide summed cost by queries for travel ETA. Search has no kitchen model. The paths files expose each query metric.
- Simulations start at noon IST on 12 December 2026. Use the existing scheduling fixture route, time scale 60 and 0.25-second steps, equivalent to 15 simulated seconds. Recreate engines for each case. Repeat three times with seed 1901. [Hashes](repeat.json) compare the resulting traces. Generated IDs are omitted. Each order's times are elapsed minutes since noon.
- Independent delivery isolates each order at the same starting time. The pooled arm creates all orders before the first tick and leaves matching to dispatch. Sum route segment lengths on first active observation per rider. Use the engine's freshness flag. Percentage reduction equals 100 times (independent minus shared) divided by independent.
- The performance run gathers concurrent create calls in one event loop. Each batch uses a fresh engine. Memory tracing stops before tick sampling. To measure lookup cost, repeat 30 groups of 1,000 identical calls. Rating fixtures and window assumptions appear in [Live-Pulse](LIVE_PULSE_ANALYSIS.md).

## Browser replay

Use separate terminals in a checkout with installed dependencies. Only loopback ports are used. Run one instance per frontend directory. The recorded trial used separate copies with the same sources to avoid existing development-server locks.

```powershell
python docs/benchmarks/lab.py
```

```powershell
Set-Location frontend
$env:VITE_API_BASE_URL='http://localhost:8194'
$env:VITE_WS_URL='ws://localhost:8194/ws/simulation'
node node_modules/vite/bin/vite.js --host localhost --port 5194 --strictPort
```

```powershell
Set-Location frontend-mobile
$env:CI='1'
$env:EXPO_OFFLINE='1'
$env:EXPO_PUBLIC_ZESTFLOW_BACKEND_URL='http://localhost:8193'
node node_modules/expo/bin/cli start --localhost --web --port 8091 --max-workers 1
```

```powershell
node docs/benchmarks/web.cjs
python docs/benchmarks/system.py
python docs/benchmarks/verify.py
```

Allow up to eight minutes for delivery. Use DASHBOARD_DIR if Playwright is installed in a separate dashboard copy. Only the original laptop with the matching Phase 18B server running should additionally run `python docs/benchmarks/staging.py`. This makes four read-only local HTTPS probes. It is independent of the isolated chaos tests. The archived staging.json remains available elsewhere. Stop the three temporary listeners after the run.

## Regression selection

```powershell
Set-Location docs/benchmarks
python -c "import lab,pytest;raise SystemExit(pytest.main(['-q','-k','benchmark or graph or dispatcher or pooling or dynamic_eta or chaos or scheduling_integration or test_reviews or checkout_v1']))"
Set-Location ../../frontend
node node_modules/vitest/vitest.mjs run tests/chaosAnalytics.test.tsx tests/dashboard.test.tsx tests/scheduling.test.tsx --maxWorkers=1 --testTimeout=30000
Set-Location ../frontend-mobile
node node_modules/jest/bin/jest --runInBand --testTimeout=30000 --ci customerOrders connectedStatus
```

The first temporary copy omitted the contracts sibling directory and failed test collection. Including it restored the existing schema fixtures. The final targeted run passed. No tests or product files were patched.

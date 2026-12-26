# ZestFlow 3.0 — delivery optimization and fleet management

Baseline: GitHub `release/zestflow-final` at `bd3822034cd55c4efb662f7825709cf5427e01db` (checked 2026-12-25).
Keep the hackathon release, customer UI, engineering dashboard and previous APKs intact.
Develop on an isolated engineering branch. No paid APIs or hosting are assumed.

## Scope and honest baseline

The pasted 158-task checklist shows 0% checked for planning, not evidence of 0% implementation.
Only Phase 1 was expanded in the supplied checklist; the detailed subtasks for Phases 2–12 were not supplied.
This document defines proposed measurable phase gates, not a fabricated reconstruction of those 158 tasks.

Observed in the existing backend source: FastAPI, environment-based settings, explicit origin allowlist,
coordinate validators, SQLite repositories, graph search, graph building, OSRM interface, geographic
clustering, rider assignment, pooling, multi-stop optimization, food profiles, KOT scheduling,
dynamic ETA, prediction rules, simulation state machine and multiple benchmark/test modules.
There are two frontends, including a React engineering dashboard and an Expo customer interface.
Presence of code does not prove deployment, algorithm correctness, scale or measured performance.
The existing OnTimeDeliveryPredictor is not evidence of a trained and evaluated ML model.

## Architecture

- Existing customer application (React Native/Expo) and existing engineering dashboard (React/TS):
  separate consumers of authenticated FastAPI contracts, no UI rewrite required.
- API boundary: validated commands, scoped customer and operator access, versioned events.
- Application services: order lifecycle, fleet dispatch, ETA, route provider, metrics and experiments.
- Optimization engine: normalized objective and explicit feasibility constraints; preserve baseline
  A*, GBFS and Dijkstra as baselines and compare candidate algorithms.
- Persistent data: PostgreSQL/PostGIS when the local migration and rollback are proven; initially
  retain existing SQLite compatibility. Add Redis only if measured contention warrants it.
- Routing: OSM-derived road network and OSRM via documented public limits or local self-hosted
  data; cached versioned routes; provider failure explicitly labeled, not fictional road geometry.
- ML: train on real authorized or clearly labeled synthetic simulation datasets, split by time
  and restaurant/campus, assess leakage, compare to simple baselines, save versioned artifacts.
- Observability: structured logs, health/readiness, queue depth, metrics and reproducibility.

## Proposed 12-phase engineering gates

| Phase | Deliverable and acceptance criteria |
|---|---|
| 1 Foundation | **Completed.** Inventory, secure defaults, input/error contracts, bounded WebSocket fan-out, dependency/config checks, 14 Phase 1 reports. |
| 2 Persistence | **Completed (Phase 2A + 2B).** PostgreSQL 16.4 + PostGIS 3.4.3 (`docker-compose.zestflow3.yml`), SQLAlchemy 2.x + `asyncpg` + `GeoAlchemy2`, Alembic `0001_phase2_initial_postgis`, 56-row SQLite migration, GiST spatial queries, live integration tests, 100–100k `EXPLAIN (ANALYZE, BUFFERS)` benchmarks, and `pg_dump`/`pg_restore` verified in Codespaces. |
| 3 Routing | **Completed.** `RoadNetworkGraph`, Hyderabad campus fixture, Bidirectional Dijkstra/A*, Yen's K-shortest, ALT (6 landmarks), FIFO time-dependent & multi-objective cost model, Alembic `0002_phase3_road_network` + PostGIS node snapping, `/routing/compute` API, and 100–50k node benchmarks. |
| 4 Rider allocation | **Completed.** Global $O(n^3)$ Hungarian optimizer (`core/allocation.py`), 4 baseline strategies, 4 cost profiles, Jain/Gini fairness, Alembic `0003_phase4_allocation` with concurrent duplicate-assignment protection, `/allocation/*` APIs + WS events, and `5x5`–`250x250` benchmarks. |
| 5 Order batching | **Completed.** Haversine DBSCAN (`core/dbscan.py`), hard feasibility validator, TSP/2-opt, Google OR-Tools `9.15.6755` CVRPTW-PDP (`core/batching_vrp.py`), Alembic `0004_phase5_batching_vrp`, `/batching/*` non-blocking APIs + WS events, and `10/3`–`100/20` benchmarks. |
| 6 Freshness | Completed on `engineering/zestflow-3`: 11 configurable quality profiles (`hypothetical_simulation_v1`, `is_food_safety_certified=False`), Linear/Exponential/Piecewise freshness models, Newton cooling/warming proxy + measured override, +/-20% sensitivity, prep synchronization, quality-aware allocation & batching, Alembic `0005_phase6_quality_assessments`, and `QualityRepository` PostgreSQL persistence (`222` backend tests passing). |
| 7 ML | Completed on `engineering/zestflow-3`: deterministic synthetic dataset generator (`10,000` records, `synthetic_zestflow_v1`), leakage-free chronological splits & `ColumnTransformer`, baselines vs Random Forest vs XGBoost (`MAE=3.016m`, `R2=0.8826`), split-conformal 90% intervals, SHA-256 artifact registry, `/ml/*` APIs, Alembic `0006_phase7_ml_registry`, and `MLRepository` (`228` backend tests passing). |
| 8 Simulation | Completed on `engineering/zestflow-3`: vectorized ML batch inference (`175.02 ms` at 1,000 rows, 175.1x speedup), feasibility-based freshness rider protection, `heapq` discrete-event simulator (`core/des_simulator.py`) with 10 scenarios, finite kitchen queueing, 6 dispatch strategies (A–F), paired Monte Carlo runner, Alembic `0007_phase8_des_runs`, `DESRepository`, and `/des/*` APIs (`233` backend tests passing). |
| 9 Dashboard | Completed on `engineering/zestflow-3`: Alembic `0008_phase9_shared_locks` cross-table assignment concurrency, resumable pause/resume/cancel DES lifecycle, full paginated replay & `/ws/simulation` streaming, optimizer stop-order execution, 10-seed A–G + ML ablation benchmarks (`phase9_raw_runs.csv`), customer `RestaurantSummarySchema` Zod fix, and `/command-centre` Playwright verified at `1920x1080`/`1440x900`/`768x1024`/`390x844` (`0` errors, `238` backend + `88` frontend tests passing). |
| 10 Testing and benchmarking | **Completed** (`engineering/zestflow-3`): Unified benchmark framework (`phase10_benchmark_suite.py`), fleet scaling up to 10,000 orders (`BASELINE_B_NEAREST`: 38,622 events in 6.27s) and 5,000 orders (`STRATEGY_C_HUNGARIAN`), 10 operational stress scenarios, routing/allocation/VRP/ML/PostGIS/API (421.3 RPS at c=50)/WS (100 clients) benchmarks, cProfile bottleneck analysis, property-based & fault-injection tests (242 backend tests, 85% coverage; 88 frontend Vitest tests), CI workflow, and Fleet Command Centre Benchmarks tab. |
| 11 Security and release | **Phases 11A, 11B, 11C & 11D Completed** (`engineering/zestflow-3`): Persistent PostgreSQL auth (`0009`/`0010`), operational RBAC, single-flight ML loading, Redis `7.4.2`, cross-replica simulation lifecycle & idempotency, `k3d` (`v5.9.0` / `k3s v1.35.5`) Kubernetes cluster (`zestflow3` namespace), reusable Helm chart (`infrastructure/helm/zestflow3/`), Prometheus (`v2.55.1`, 6 alert rules), Grafana (`v11.3.0`, 8 declarative dashboards), OpenTelemetry + Jaeger (`v1.62.0`, OTLP HTTP), structured JSON logging with redaction, 50/50 sustained WebSocket delivery (`1.0` ratio), Trivy hardened images (`0` fixable HIGH/CRITICAL CVEs; frontend Alpine 3.23.4 `0` CVEs), 8 fault-injection experiments passed, and `245` passed (`16` skipped) backend + `88` frontend tests passing. |
| 12 Portfolio | **Completed** (`engineering/zestflow-3`): Final engineering audit & PostgreSQL review repository fix (`374deb3`), 12 Mermaid architecture diagrams, consolidated benchmark report, CV/LinkedIn/interview guides, portfolio `README.md`, 18 Phase 12 docs (`docs/zestflow3/phase12/`), and real `1920x1080` `30 FPS` screen-recorded videos (`ZestFlow_3_Before_vs_After.mp4`, `ZestFlow_3_Portfolio_Showcase.mp4`) stored locally. |

## Multi-objective experimental framework

Minimize normalized delivery time, distance, freshness exposure penalty, and lateness:
`Z = w1*T_norm + w2*D_norm + w3*F_norm + w4*L_norm`.
Weights must be finite and nonnegative; normalize with documented fixed reference scales rather
than mixing minutes, kilometers and arbitrary scores. Hard constraints are checked separately:
pickup before drop-off, rider capacity, feasible graph route and food-specific freshness/deadline
constraints. Rider efficiency is also an explicit reported KPI (idle time, utilization and workload
distribution); decide whether it warrants a separate objective or constraint after baseline analysis.
Measure p50/p95 delivery time, total distance, on-time rate, freshness violations, rider utilization,
assignment latency, CPU time and throughput. All experimental data must be labeled real or synthetic.

## Phase 1 initial audit

| Checklist item | Starting observation / next action |
|---|---|
| README/source consistency | Audit claims, including deployed vs offline features, in Phase 1. |
| Remove unimplemented claims | Mark planned integrations and trained models as targets, not achievements. |
| Hardcoded routes and coordinates | OSRM and campus fixtures coexist; keep deterministic fixtures isolated and labeled; audit production route provenance. |
| CORS | Explicit allowlist exists and wildcard origin is filtered; retain and test invalid/approved origin behavior. |
| Input validation | Existing coordinate/route validators in models; add boundary and malformed-route tests after audit. |
| API status codes | Audit customer vs engineering endpoint error semantics and contract compatibility. |
| WebSocket connections | Extract manager and ensure cleanup, serial per-peer sends and bounded failure handling. |
| Slow clients | Concurrent fan-out and bounded timeout; test slow and disconnected subscribers. |
| Central configuration | Existing settings dataclass; use it for the WebSocket deadline; audit remaining hardcoded configuration separately. |
| Exception handling/logging | Add WebSocket failure context with no credentials; audit other services separately. |
| Dead code | Identify legacy code and consumers before deletion; preserve supported demo mode. |
| Modularity | Extract focused transport service; further split API routes incrementally with contract tests. |

## Delivery rules

Each phase is separately reviewed and committed. Do not overwrite main or the hackathon release.
Before migration or deployment, create a verified rollback checkpoint. Do not use paid cloud services.
Use existing local tooling and free services where suitable; self-host PostgreSQL/PostGIS locally first.
No claim of production readiness, pilot effectiveness or ML accuracy until corresponding evidence exists.

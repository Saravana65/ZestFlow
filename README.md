# ZestFlow

ZestFlow simulates campus food delivery with a student ordering experience and an engineering dashboard. It addresses costly duplicate trips, class-time handover windows, changing ETAs, and ratings that can hide recent changes in food quality.

**Release status** · The synchronized local customer-to-dashboard checkout passed. HOLD for the complete scripted hackathon recording until the remaining Connected Mode rehearsal and dashboard test gate are addressed. [Release recheck](docs/final-submission/benchmarks/RELEASE_RECHECK.md) · [Known limitations](docs/final-submission/KNOWN_LIMITATIONS.md)

## Product and system

- Campus Food Pooling compares eligible shared trips with dedicated plans; ZestFlow 3.0 Phases 3–11D (`engineering/zestflow-3`) add Bidirectional/Yen/ALT routing, workload-aware SciPy/educational Hungarian allocation, Haversine DBSCAN clustering, debounced Google OR-Tools CVRPTW-PDP batching, quality-aware freshness/thermal optimization, synthetic-trained Random Forest/XGBoost ETA & delay-risk prediction, a discrete-event logistics simulator, `/command-centre` Fleet Command Centre on PostgreSQL 16.4 + PostGIS 3.4.3, persistent PostgreSQL scrypt/JWT RBAC (`0009`/`0010`), Redis `7.4.2` distributed rate limiting/caching/Pub/Sub/simulation lifecycle, Kubernetes (`k3d` / Helm chart `infrastructure/helm/zestflow3/`) orchestration, and Prometheus/Grafana/OpenTelemetry-Jaeger observability (`245` passed, `16` skipped backend + `88` frontend tests passing).
- Timely Ordering uses Reverse KOT to calculate kitchen release from the requested arrival.
- Dynamic ETA recomputes remaining work using preparation, travel and stop state.
- Adaptive routing chooses A* or GBFS by active zone load, with Dijkstra as a reference; ZestFlow 3.0 Phase 3 (`engineering/zestflow-3`) adds Bidirectional Dijkstra/A*, Yen's K-shortest paths, ALT landmark routing, multi-objective/FIFO time-dependent cost models, and PostGIS road-network snapping.
- Live-Pulse weights eligible reviews over a rolling 48-hour window.

The customer app uses Expo, React Native Web and TypeScript. The engineering interface uses React and Vite. FastAPI supports the simulation and customer APIs, with SQLite compatibility retained and PostgreSQL 16.4 + PostGIS 3.4.3 persistence, Alembic migrations, and GiST spatial queries verified in ZestFlow 3.0 Phase 2 (`engineering/zestflow-3`). MapLibre, OpenStreetMap and OpenFreeMap are used for browser mapping where available.

![Local shared simulation architecture](docs/final-submission/diagrams/01-system.png)

[Architecture and editable diagrams](docs/final-submission/SYSTEM_ARCHITECTURE.md) · [Technical implementation and formulas](docs/final-submission/TECHNICAL_DOCUMENTATION.md) · [API compatibility matrix](API_COMPATIBILITY_MATRIX.md)

## Try the release

The synchronized demo runs locally. Install the locked dependencies, start the single engine with its two listeners, and start both UIs as shown in the [recording checklist](docs/final-submission/DEMO_CHECKLIST.md).

```powershell
python -m pip install -r backend/requirements.txt
npm.cmd ci --prefix frontend-mobile
npm.cmd ci --prefix frontend
python docs/benchmarks/shared_demo.py
```

Once the local UIs are running, use [Connected Mode](http://localhost:8092/connected), [Simulation Lab](http://localhost:5173/) and [backend health](http://localhost:8293/health). The public [Connected customer](https://frontend-mobile-ten.vercel.app/), [static Demo](https://zestflow-campus-web-18d.vercel.app/) and [original engineering site](https://zestflow-frontend-lovat.vercel.app/) are available as independent previews. Their hosted backends do not share an engine.

## Benchmark highlights

| Controlled result | Measurement |
|---|---|
| A* against Dijkstra | Same measured path cost with 10.0% fewer explored nodes in the paired 100-query batch |
| GBFS | 1,255 explored nodes against Dijkstra’s 6,545, with 13.9% higher total path cost |
| Three hot meals at one gate | 3 → 1 dispatched riders, ₹39.05 → ₹16.85 modeled cost per student, 12 → 13.5 minutes mean delivery |
| Reverse KOT and delay | Normal arrival 2.75 minutes early, delayed arrival 5.25 minutes late |
| Live-Pulse fixtures | Synthetic decline scored 1.33 and recovery scored 4.67 |

These are simulation results. [Complete results and evidence](docs/final-submission/ENGINEERING_RESULTS.md) · [Business impact and feasibility](docs/final-submission/BUSINESS_IMPACT.md)

## Submission and team

[Abstract](docs/final-submission/PROJECT_ABSTRACT.md) · [Innovation summary](docs/final-submission/INNOVATION_SUMMARY.md) · [Team contributions](docs/final-submission/TEAM_CONTRIBUTIONS.md) · [Final submission checklist](docs/final-submission/FINAL_SUBMISSION_CHECKLIST.md)

Historical release and benchmark reports are retained. Read [Phase 18G verification](RELEASE_18G_RESULTS.md) for test details and browser evidence.

# ZestFlow — Architecture Overview (Phase 4)

## End-to-End Pooling, Routing & Simulation Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create or /chaos/spawn-pool-order
   │      │
   │      ▼
   │   AutonomousGroundingAgent (Nominatim + OSRM + aiosqlite Cache)
   │      │
   │      ▼
   │   RiderAssignmentEngine ──▶ PoolingEngine
   │      ├── Geographic Clustering (backend/core/clustering.py)
   │      ├── MultiStopRouteOptimizer (A* / GBFS state search + OSRM Table Matrix)
   │      ├── Multi-Stop Freshness Evaluator (backend/core/heuristics.py)
   │      ├── Cost Model & Savings Comparison (backend/core/cost_model.py)
   │      └── Internal Pool Lifecycle (backend/core/pool_manager.py)
   │      │
   │      ▼
   │   SimulationEngine (backend/sim/state_machine.py)
   │      ├── Multi-pickup & multi-drop stop_schedule
   │      ├── Per-order KPT, food_ready_dt, freshness_remaining_mins & individual drops
   │      ├── Traffic & kitchen-delay reoptimization (preserves travelled segments)
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   └── WS /ws/simulation ◀── Snapshot JSON (contracts/simulation.schema.json)
```

## Documentation Index
- [API Contract](API_CONTRACT.md)
- [Pooling Engine](POOLING_ENGINE.md)
- [Routing Optimization](ROUTING_OPTIMIZATION.md)
- [Benchmark Results](BENCHMARK_RESULTS.md)
- [Development Phases](DEVELOPMENT_PHASES.md)

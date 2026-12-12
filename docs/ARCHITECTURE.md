# ZestFlow — Architecture Overview (Phase 5)

## End-to-End AI, Map Grounding, Pooling & Simulation Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create or /chaos/spawn-pool-order
   │      │
   │      ▼
   │   AutonomousGroundingAgent (backend/agents/grounding.py)
   │      ├── NominatimGeocoder + OSRMRoutingProvider (cached in SQLite)
   │      ├── FoodIntelligenceAgent ──▶ food_intelligence_cache (schema-versioned SQLite)
   │      │      ├── AIBudgetGuard (RPM/RPD, concurrency semaphore, circuit breaker)
   │      │      ├── Optional WebGroundingAgent (Google Search Grounding, sanitized)
   │      │      ├── GeminiClientWrapper (google-genai structured Pydantic output)
   │      │      └── Deterministic Rule-Based Profile Fallback (core/food_profile.py)
   │      └── PrepTimeEstimator (queue depth, quantity, peak hours, chaos delays)
   │      │
   │      ▼
   │   RiderAssignmentEngine ──▶ PoolingEngine (Deterministic Graph & Cost Evaluation)
   │      ├── Geographic Clustering (backend/core/clustering.py)
   │      ├── MultiStopRouteOptimizer (A* / GBFS state search + OSRM Table Matrix)
   │      ├── Multi-Stop Freshness Evaluator (backend/core/heuristics.py)
   │      └── Cost Model & Savings Comparison (backend/core/cost_model.py)
   │      │
   │      ▼
   │   SimulationEngine (backend/sim/state_machine.py)
   │      ├── Freezes accepted FoodIntelligenceResult & PrepTimeEstimate per order
   │      ├── Reverse-scheduled KOT trigger + multi-pickup/multi-drop execution
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   └── WS /ws/simulation ◀── Snapshot JSON (contracts/simulation.schema.json)
```

## Documentation Index
- [API Contract](API_CONTRACT.md)
- [AI Integration](AI_INTEGRATION.md)
- [Food Intelligence](FOOD_INTELLIGENCE.md)
- [AI Configuration & Budget](AI_CONFIGURATION.md)
- [Pooling Engine](POOLING_ENGINE.md)
- [Routing Optimization](ROUTING_OPTIMIZATION.md)
- [Benchmark Results](BENCHMARK_RESULTS.md)
- [Development Phases](DEVELOPMENT_PHASES.md)

# ZestFlow — Architecture Overview (Phase 6)

## End-to-End Live-Pulse, AI, Pooling & Simulation Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create or /chaos/spawn-pool-order
   │      │
   │      ▼
   │   AutonomousGroundingAgent (backend/agents/grounding.py)
   │      ├── NominatimGeocoder + OSRMRoutingProvider (cached in SQLite)
   │      ├── FoodIntelligenceAgent ──▶ food_intelligence_cache
   │      ├── LivePulseReviewEngine ──▶ review_pulse_cache + ReviewRepository
   │      │      ├── Rolling 48h Exponential Decay (half-life = 6h, lambda = ln(2)/6)
   │      │      ├── Branch & Dish Isolation (SIM_CLOCK vs WALL_CLOCK)
   │      │      ├── AspectSentimentAnalyzer (10 aspects + negation + optional Gemini)
   │      │      └── Preserves live_pulse_score=null, review_tags=[] when empty
   │      └── PrepTimeEstimator (queue depth, quantity, peak hours, chaos delays)
   │      │
   │      ▼
   │   RiderAssignmentEngine ──▶ PoolingEngine ──▶ SimulationEngine
   │      ├── Multi-pickup / multi-drop stop execution & reverse-scheduled KOT
   │      ├── Issues HMAC X-Review-Token & records order_telemetry on DELIVERED
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   ├── POST /reviews/submit (HMAC token + DELIVERED check) ──▶ ReviewRepository & Cache Invalidation
   └── GET /reviews/pulse & /reviews/restaurant ──▶ LivePulseAggregation + operational_reliability
```

## Documentation Index
- [API Contract](API_CONTRACT.md)
- [Live-Pulse Review Engine](LIVE_PULSE_ENGINE.md)
- [Review Data Sources](REVIEW_DATA_SOURCES.md)
- [Sentiment Analysis](SENTIMENT_ANALYSIS.md)
- [AI Integration](AI_INTEGRATION.md)
- [Food Intelligence](FOOD_INTELLIGENCE.md)
- [AI Configuration & Budget](AI_CONFIGURATION.md)
- [Pooling Engine](POOLING_ENGINE.md)
- [Routing Optimization](ROUTING_OPTIMIZATION.md)
- [Benchmark Results](BENCHMARK_RESULTS.md)
- [Development Phases](DEVELOPMENT_PHASES.md)

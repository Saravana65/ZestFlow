# ZestFlow — Architecture Overview (Phase 8)

## End-to-End Timely Ordering, Environmental Routing, Live-Pulse, AI, Pooling & Dynamic ETA Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create or /chaos/spawn-pool-order
   │      │
   │      ▼
   │   AutonomousGroundingAgent (Nominatim + OSRM + FoodIntelligence + LivePulse + PrepTime)
   │      │
   │      ▼
   │   EnvironmentManager (backend/core/environment_manager.py)
   │      ├── TomTomTrafficProvider (opt-in bounded flow & incidents + SQLite environment_cache)
   │      ├── OpenMeteoWeatherProvider (current observations & future hourly forecast)
   │      ├── TrafficRouteMapper (bearing/distance match + manual /chaos/traffic precedence)
   │      └── WeatherIntelligenceEngine (clear/rain/storm simulation factors, no double counting)
   │      │
   │      ▼
   │   TimelyOrderingEngine (backend/core/timely_ordering.py)
   │      ├── Validates target_time & physical minimum lead deadlines
   │      ├── KitchenCapacityManager & DeliverySlotManager (atomic lock reservation)
   │      ├── KOTScheduler priority queue (single-fire T_KOT & T_dispatch with overlap)
   │      ├── Pre-KOT Scheduled Pooling + RiderDispatchScheduler
   │      └── ScheduledOrderRepository (zestflow_schedules.db revisions & KOT audit)
   │      │
   │      ▼
   │   SimulationEngine (backend/sim/state_machine.py)
   │      ├── Releases SCHEDULED_HOLD orders at sim_clock >= kot_trigger_dt
   │      ├── DynamicReroutingEngine (cooldown-guarded A* / GBFS prefix-preserving reroutes)
   │      ├── Routes & pools via A* / GBFS + MultiStopRouteOptimizer
   │      ├── DynamicETAEngine (5-state piecewise ETA + weather uncertainty propagation)
   │      ├── OnTimeDeliveryPredictor (slack, uncertainty, risk categories)
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   ├── Proposed /environment/* endpoints (status, traffic, weather)
   ├── Proposed /scheduling/* endpoints (slots, capacity, estimate, reschedule, cancel)
   └── Proposed /reviews/* endpoints (submit, pulse, restaurant)
```

## Documentation Index
- [API Contract](API_CONTRACT.md), [Timely Ordering API](TIMELY_ORDERING_API.md) & [Environment API](ENVIRONMENT_API.md)
- [Traffic Integration](TRAFFIC_INTEGRATION.md), [Weather Integration](WEATHER_INTEGRATION.md), [Dynamic Rerouting](DYNAMIC_REROUTING.md) & [Environment Benchmarks](ENVIRONMENT_BENCHMARKS.md)
- [Timely Ordering](TIMELY_ORDERING.md), [KOT Scheduler](KOT_SCHEDULER.md), [Kitchen Capacity](KITCHEN_CAPACITY.md)
- [Dynamic ETA](DYNAMIC_ETA.md) & [Scheduling Benchmarks](SCHEDULING_BENCHMARKS.md)
- [Live-Pulse Review Engine](LIVE_PULSE_ENGINE.md) & [Sentiment Analysis](SENTIMENT_ANALYSIS.md)
- [AI Integration](AI_INTEGRATION.md) & [Food Intelligence](FOOD_INTELLIGENCE.md)
- [Pooling Engine](POOLING_ENGINE.md) & [Routing Optimization](ROUTING_OPTIMIZATION.md)
- [Development Phases](DEVELOPMENT_PHASES.md)

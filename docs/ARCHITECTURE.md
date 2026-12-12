# ZestFlow — Architecture Overview (Phase 7)

## End-to-End Timely Ordering, Live-Pulse, AI, Pooling & Dynamic ETA Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create or /chaos/spawn-pool-order
   │      │
   │      ▼
   │   AutonomousGroundingAgent (Nominatim + OSRM + FoodIntelligence + LivePulse + PrepTime)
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
   │      ├── Routes & pools via A* / GBFS + MultiStopRouteOptimizer
   │      ├── DynamicETAEngine (5-state piecewise ETA recalculation on every tick & chaos)
   │      ├── OnTimeDeliveryPredictor (slack, uncertainty, risk categories)
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   ├── Proposed /scheduling/* endpoints (slots, capacity, estimate, reschedule, cancel)
   └── Proposed /reviews/* endpoints (submit, pulse, restaurant)
```

## Documentation Index
- [API Contract](API_CONTRACT.md) & [Timely Ordering API](TIMELY_ORDERING_API.md)
- [Timely Ordering](TIMELY_ORDERING.md), [KOT Scheduler](KOT_SCHEDULER.md), [Kitchen Capacity](KITCHEN_CAPACITY.md)
- [Dynamic ETA](DYNAMIC_ETA.md) & [Scheduling Benchmarks](SCHEDULING_BENCHMARKS.md)
- [Live-Pulse Review Engine](LIVE_PULSE_ENGINE.md) & [Sentiment Analysis](SENTIMENT_ANALYSIS.md)
- [AI Integration](AI_INTEGRATION.md) & [Food Intelligence](FOOD_INTELLIGENCE.md)
- [Pooling Engine](POOLING_ENGINE.md) & [Routing Optimization](ROUTING_OPTIMIZATION.md)
- [Development Phases](DEVELOPMENT_PHASES.md)
